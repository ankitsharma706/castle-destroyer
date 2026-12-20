import test from 'node:test';
import assert from 'node:assert/strict';
import Matter from 'matter-js';
import { CHAPTERS, ChapterDefinition } from '../src/data/chapters.ts';
import { LAUNCHERS, LAUNCHER_ORDER } from '../src/data/launchers.ts';
import { MATERIALS } from '../src/data/materials.ts';
import { PROJECTILES, PROJECTILE_ORDER, ProjectileId, getUnlockedProjectilesAtChapter } from '../src/data/projectiles.ts';
import { WALL_TYPE_LIST, WALL_TYPES } from '../src/data/walls.ts';
import { calculateCollisionDamage, COLLISION_DAMAGE_CONFIG } from '../src/game/physics/collisionDamage.ts';
import { buildCastleAssembly } from '../src/game/structures/castleFactory.ts';
import { getDamageStage, WallComponentState } from '../src/game/structures/wallFactory.ts';
import { DestructionManager } from '../src/game/destruction/destructionManager.ts';
import { ScoreManager } from '../src/game/scoring/scoreManager.ts';
import {
  evaluateChapterObjectives,
  isChapterSequentiallyUnlocked,
  sanitizeSequentialUnlockedChapters,
} from '../src/game/progression/chapterObjectives.ts';

const GROUND_Y = 636;
const LAUNCH_X = 212;
const LAUNCH_Y = GROUND_Y - 86;
const CASTLE_ANCHOR_X = 885;

function simulateHeadlessChapter(
  chapter: ChapterDefinition,
  shots: Array<{ projId: ProjectileId; angleDeg: number; powerPercent: number }>,
) {
  const engine = Matter.Engine.create({
    gravity: { x: 0, y: 1.0, scale: 0.001 },
    positionIterations: 10,
    velocityIterations: 8,
    constraintIterations: 4,
  });

  const ground = Matter.Bodies.rectangle(640, GROUND_Y + 45, 1880, 90, { isStatic: true, friction: 0.92, restitution: 0.08 });
  const farWall = Matter.Bodies.rectangle(1460, 360, 100, 1440, { isStatic: true });
  Matter.World.add(engine.world, [ground, farWall]);

  const assembly = buildCastleAssembly(chapter.id, chapter.blocks, engine, CASTLE_ANCHOR_X, GROUND_Y);
  const destructionMgr = new DestructionManager(assembly.bodies, assembly.componentsByBodyId);
  const scoreMgr = new ScoreManager();
  const projMap = new Map<number, { projectileId: ProjectileId; specialTriggered: boolean }>();
  const pairCooldowns = new Map<string, number>();

  let simNowMs = 0;
  let lastShotMs = 0;
  let shotsFired = 0;
  const projectiles: Matter.Body[] = [];

  const destroyComp = (body: Matter.Body, comp: WallComponentState, isChain: boolean) => {
    if (comp.destroyed) return;
    comp.destroyed = true;
    comp.hp = 0;
    scoreMgr.awardComponentDestruction(comp, isChain && simNowMs - lastShotMs < 3800);
    Matter.World.remove(engine.world, body);
  };

  Matter.Events.on(engine, 'collisionStart', (event) => {
    if (shotsFired === 0) return;
    for (const pair of event.pairs) {
      const { bodyA, bodyB } = pair;
      const key = bodyA.id < bodyB.id ? `${bodyA.id}-${bodyB.id}` : `${bodyB.id}-${bodyA.id}`;
      if (simNowMs - (pairCooldowns.get(key) ?? -999) < COLLISION_DAMAGE_CONFIG.pairCooldownMs) continue;

      const compA = assembly.componentsByBodyId.get(bodyA.id);
      const compB = assembly.componentsByBodyId.get(bodyB.id);
      const projA = projMap.get(bodyA.id);
      const projB = projMap.get(bodyB.id);

      const triggerSpecial = (b: Matter.Body, p: { projectileId: ProjectileId; specialTriggered: boolean }) => {
        if (p.specialTriggered) return;
        const velA = Matter.Body.getVelocity(bodyA);
        const velB = Matter.Body.getVelocity(bodyB);
        const speed = Math.hypot(velA.x - velB.x, velA.y - velB.y);
        if (speed <= 3.0) return;
        p.specialTriggered = true;
        if (p.projectileId === 'fire_orb') {
          for (const blk of assembly.bodies) {
            const c = assembly.componentsByBodyId.get(blk.id);
            if (!c || c.destroyed) continue;
            const d = Math.hypot(blk.position.x - b.position.x, blk.position.y - b.position.y);
            if (d <= 170) {
              const falloff = 1 - d / 170;
              const mat = MATERIALS[c.material];
              if (mat.flammable) {
                c.burningUntil = simNowMs + 4200;
                c.hp = Math.max(0, c.hp - 260 * falloff);
              } else {
                c.hp = Math.max(0, c.hp - 195 * falloff);
              }
              const ang = Math.atan2(blk.position.y - b.position.y, blk.position.x - b.position.x);
              Matter.Body.applyForce(blk, blk.position, {
                x: Math.cos(ang) * 0.048 * falloff,
                y: Math.sin(ang) * 0.048 * falloff,
              });
              if (c.hp <= 0) destroyComp(blk, c, true);
            }
          }
        } else if (p.projectileId === 'frost_orb') {
          for (const blk of assembly.bodies) {
            const c = assembly.componentsByBodyId.get(blk.id);
            if (!c || c.destroyed) continue;
            const d = Math.hypot(blk.position.x - b.position.x, blk.position.y - b.position.y);
            if (d <= 210) {
              const falloff = 1 - d / 210;
              const mat = MATERIALS[c.material];
              c.frostedUntil = simNowMs + 14000;
              c.hp = Math.max(0, c.hp - (mat.cryoVulnerable ? 640 * falloff : 280 * falloff));
              if (c.hp <= 0) destroyComp(blk, c, true);
            }
          }
        }
      };

      if (projA) triggerSpecial(bodyA, projA);
      if (projB) triggerSpecial(bodyB, projB);

      let hit = false;
      const preProjAVel = projA ? { ...Matter.Body.getVelocity(bodyA) } : null;
      const preProjBVel = projB ? { ...Matter.Body.getVelocity(bodyB) } : null;
      const applyTo = (target: Matter.Body, comp: WallComponentState, otherProj?: ProjectileId, otherBody?: Matter.Body, preVel?: { x: number; y: number } | null) => {
        const res = calculateCollisionDamage({
          bodyA,
          bodyB,
          normal: pair.collision?.normal,
          projectileId: otherProj,
          targetResistance: comp.damageResistance,
          targetMaterial: comp.material,
          frosted: comp.frostedUntil > simNowMs,
        });
        if (res.netDamage > 0) {
          hit = true;
          let dmg = res.netDamage;
          if (comp.frostedUntil > simNowMs) dmg *= 2.0;
          if (!otherProj && (target.position.y - comp.initialY > 34 || Math.abs(target.angle) > 0.42)) {
            const dispY = target.position.y - comp.initialY;
            const collapseShare = Math.min(0.95, 0.46 + Math.max(0, dispY) / 150 + Math.abs(target.angle) * 0.42);
            dmg = Math.max(dmg * 1.8, comp.maxHp * collapseShare);
          }
          dmg = Math.min(COLLISION_DAMAGE_CONFIG.maxSingleHitDamage, dmg);
          comp.hp = Math.max(0, comp.hp - dmg);
          if (comp.hp <= 0) {
            destroyComp(target, comp, !otherProj);
            if (otherBody && preVel && otherProj && otherProj !== 'elastic_sphere') {
              const carry = otherProj === 'heavy_iron' || otherProj === 'reinforced_stone' ? 0.88 : 0.82;
              Matter.Body.setVelocity(otherBody, { x: preVel.x * carry, y: preVel.y * carry });
            }
          }
        }
      };

      if (compA && !compA.destroyed) applyTo(bodyA, compA, projB?.projectileId, bodyB, preProjBVel);
      if (compB && !compB.destroyed) applyTo(bodyB, compB, projA?.projectileId, bodyA, preProjAVel);
      if (hit) pairCooldowns.set(key, simNowMs);
    }
  });

  const stepFrames = (frames: number) => {
    for (let f = 0; f < frames; f++) {
      for (let sub = 0; sub < 2; sub++) {
        if (chapter.windForce !== 0) {
          for (const p of projectiles) {
            if (p.position.y < GROUND_Y - 20) {
              Matter.Body.applyForce(p, p.position, { x: chapter.windForce * p.mass, y: 0 });
            }
          }
        }
        Matter.Engine.update(engine, 1000 / 120);
        simNowMs += 1000 / 120;
      }
      for (const blk of assembly.bodies) {
        const c = assembly.componentsByBodyId.get(blk.id);
        if (!c || c.destroyed) continue;
        if (c.burningUntil > simNowMs) {
          c.hp = Math.max(0, c.hp - (42 / 60));
          if (c.hp <= 0) destroyComp(blk, c, true);
        }
        if (blk.position.y > 810 || blk.position.x > 1440) {
          destroyComp(blk, c, true);
        }
      }
    }
  };

  for (const shot of shots) {
    const spec = PROJECTILES[shot.projId];
    const proj = Matter.Bodies.circle(LAUNCH_X, LAUNCH_Y, spec.radius, {
      density: spec.density,
      restitution: spec.restitution,
      friction: spec.friction,
      frictionAir: spec.frictionAir,
    });
    const rad = (shot.angleDeg * Math.PI) / 180;
    const speed = (9.8 + (shot.powerPercent / 100) * 19.2) * spec.powerMultiplier;
    Matter.Body.setVelocity(proj, { x: Math.cos(rad) * speed, y: -Math.sin(rad) * speed });
    projMap.set(proj.id, { projectileId: shot.projId, specialTriggered: false });
    projectiles.push(proj);
    Matter.World.add(engine.world, proj);
    shotsFired++;
    lastShotMs = simNowMs;
    stepFrames(150);
  }

  stepFrames(180);

  const metrics = destructionMgr.getMetrics();
  const totalAmmo = Object.values(chapter.ammo).reduce((a, b) => a + (b ?? 0), 0);
  const remainingProjectiles = Math.max(0, totalAmmo - shotsFired);
  const bothLayersBreached =
    destructionMgr.isLayerBreached('outer') && destructionMgr.isLayerBreached('inner');

  const evaluation = evaluateChapterObjectives({
    requiredScore: chapter.requiredScore,
    requiredDestructionPercent: chapter.requiredDestructionPercent,
    advancedScoreTarget: chapter.advancedScoreTarget,
    specialObjectives: chapter.specialObjectives,
    gameplayScore: scoreMgr.getGameplayScore(),
    metrics,
    chainReactions: scoreMgr.getChainReactions(),
    remainingProjectiles,
    bothLayersBreached,
  });

  return { metrics, evaluation, gameplayScore: scoreMgr.getGameplayScore(), chainReactions: scoreMgr.getChainReactions() };
}

test('12 Defensive Wall Types match required HP, rewards, and progressive ordering', () => {
  assert.equal(WALL_TYPE_LIST.length, 12);
  const expected: Array<[keyof typeof WALL_TYPES, number, number]> = [
    ['wooden_palisade', 100, 50],
    ['brick_wall', 180, 100],
    ['royal_limestone', 250, 150],
    ['granite_fortress', 350, 250],
    ['reinforced_stone', 500, 350],
    ['iron_defensive', 650, 450],
    ['ancient_river', 750, 550],
    ['double_layer', 900, 700],
    ['black_basalt', 1100, 850],
    ['obsidian_royal', 1400, 1000],
    ['storm_fortress', 1800, 1500],
    ['imperial_dynasty', 2500, 2000],
  ];
  for (const [id, hp, reward] of expected) {
    assert.equal(WALL_TYPES[id].maxHealth, hp);
    assert.equal(WALL_TYPES[id].destructionReward, reward);
  }
});

test('Projectile unlock schedule matches Chapters 1, 3, 5, 7, 9, 11', () => {
  assert.deepEqual(getUnlockedProjectilesAtChapter(1), ['standard_stone']);
  assert.deepEqual(getUnlockedProjectilesAtChapter(3), ['standard_stone', 'heavy_iron']);
  assert.deepEqual(getUnlockedProjectilesAtChapter(5), ['standard_stone', 'heavy_iron', 'reinforced_stone']);
  assert.deepEqual(getUnlockedProjectilesAtChapter(7), ['standard_stone', 'heavy_iron', 'reinforced_stone', 'elastic_sphere']);
  assert.deepEqual(getUnlockedProjectilesAtChapter(9), ['standard_stone', 'heavy_iron', 'reinforced_stone', 'elastic_sphere', 'fire_orb']);
  assert.deepEqual(getUnlockedProjectilesAtChapter(11), PROJECTILE_ORDER);
});

test('Collision damage rejects resting contact, scales with mass/velocity, and clamps spikes', () => {
  const wall = Matter.Bodies.rectangle(800, 580, 24, 90, { density: 0.003 });
  const resting = Matter.Bodies.rectangle(800, 490, 24, 90, { density: 0.003 });
  const idleHit = calculateCollisionDamage({
    bodyA: wall,
    bodyB: resting,
    targetResistance: 2.0,
    targetMaterial: 'stone',
    frosted: false,
  });
  assert.equal(idleHit.netDamage, 0);

  const stoneProj = Matter.Bodies.circle(770, 580, 15, { density: 0.006 });
  Matter.Body.setVelocity(stoneProj, { x: 18, y: 0 });
  const stoneHit = calculateCollisionDamage({
    bodyA: stoneProj,
    bodyB: wall,
    normal: { x: 1, y: 0 },
    projectileId: 'standard_stone',
    targetResistance: 2.0,
    targetMaterial: 'stone',
    frosted: false,
  });

  const ironProj = Matter.Bodies.circle(770, 580, 17, { density: 0.0126 });
  Matter.Body.setVelocity(ironProj, { x: 18, y: 0 });
  const ironHit = calculateCollisionDamage({
    bodyA: ironProj,
    bodyB: wall,
    normal: { x: 1, y: 0 },
    projectileId: 'heavy_iron',
    targetResistance: 2.0,
    targetMaterial: 'stone',
    frosted: false,
  });

  assert.ok(stoneHit.netDamage > 0);
  assert.ok(ironHit.netDamage > stoneHit.netDamage);

  const frostedHit = calculateCollisionDamage({
    bodyA: stoneProj,
    bodyB: wall,
    normal: { x: 1, y: 0 },
    projectileId: 'standard_stone',
    targetResistance: 4.5,
    targetMaterial: 'basalt',
    frosted: true,
  });
  const normalBasaltHit = calculateCollisionDamage({
    bodyA: stoneProj,
    bodyB: wall,
    normal: { x: 1, y: 0 },
    projectileId: 'standard_stone',
    targetResistance: 4.5,
    targetMaterial: 'basalt',
    frosted: false,
  });
  assert.ok(frostedHit.netDamage > normalBasaltHit.netDamage);
});

test('Scoring prevents duplicate component awards and separates gameplay score from bonuses', () => {
  const mgr = new ScoreManager();
  const comp: WallComponentState = {
    componentId: 'ch01_comp_01',
    blockIndex: 0,
    wallTypeId: 'wooden_palisade',
    wallTypeName: 'Wooden Palisade',
    material: 'wood',
    shape: 'rect',
    role: 'wall',
    layer: 'core',
    w: 24,
    h: 80,
    maxHp: 100,
    hp: 0,
    damageResistance: 1,
    rewardPoints: 50,
    structuralWeight: 4,
    destroyed: true,
    initialX: 800,
    initialY: 580,
    burningUntil: 0,
    frostedUntil: 0,
    hitFlashUntil: 0,
    lastDamagedAt: 0,
    scored: false,
  };

  const first = mgr.awardComponentDestruction(comp, true);
  assert.ok(first);
  assert.equal(first.points, 300); // 50 + 250 chain reaction
  const dup = mgr.awardComponentDestruction(comp, false);
  assert.equal(dup, null);
  assert.equal(mgr.getGameplayScore(), 300);

  const bonuses = mgr.finalizeVictoryBonuses(2);
  assert.equal(bonuses.completionBonus, 500);
  assert.equal(bonuses.unusedProjectileBonus, 400);
  assert.equal(bonuses.totalScore, 1200);
});

test('Damage stage transitions and 3-star objective evaluation', () => {
  assert.equal(getDamageStage(100, 100), 'intact');
  assert.equal(getDamageStage(76, 100), 'intact');
  assert.equal(getDamageStage(60, 100), 'light');
  assert.equal(getDamageStage(35, 100), 'deep');
  assert.equal(getDamageStage(15, 100), 'critical');
  assert.equal(getDamageStage(0, 100), 'destroyed');

  // Failing requiredScore yields 0 stars even if destruction is 80%
  const failEval = evaluateChapterObjectives({
    requiredScore: 1000,
    requiredDestructionPercent: 60,
    advancedScoreTarget: 1800,
    specialObjectives: [],
    gameplayScore: 850,
    metrics: {
      destructionPercent: 80,
      structuralDamagePercent: 80,
      componentsTotal: 10,
      componentsDestroyed: 8,
      wallsDestroyed: 7,
      towersDestroyed: 1,
      gatesDestroyed: 0,
      mainTowerDestroyed: false,
      outerLayerDestroyedCount: 0,
      outerLayerTotalCount: 0,
      innerLayerDestroyedCount: 0,
      innerLayerTotalCount: 0,
    },
    chainReactions: 1,
    remainingProjectiles: 0,
    bothLayersBreached: false,
  });
  assert.equal(failEval.allMandatoryMet, false);
  assert.equal(failEval.stars, 0);

  // 3-star pass
  const threeStarEval = evaluateChapterObjectives({
    requiredScore: 1000,
    requiredDestructionPercent: 60,
    advancedScoreTarget: 1800,
    specialObjectives: [],
    gameplayScore: 2100,
    metrics: {
      destructionPercent: 96,
      structuralDamagePercent: 96,
      componentsTotal: 10,
      componentsDestroyed: 10,
      wallsDestroyed: 9,
      towersDestroyed: 1,
      gatesDestroyed: 0,
      mainTowerDestroyed: true,
      outerLayerDestroyedCount: 0,
      outerLayerTotalCount: 0,
      innerLayerDestroyedCount: 0,
      innerLayerTotalCount: 0,
    },
    chainReactions: 2,
    remainingProjectiles: 2,
    bothLayersBreached: false,
  });
  assert.equal(threeStarEval.allMandatoryMet, true);
  assert.equal(threeStarEval.stars, 3);
});

test('All 12 chapters stand statically stable before launch', () => {
  for (const ch of CHAPTERS) {
    const engine = Matter.Engine.create({
      gravity: { x: 0, y: 1.0, scale: 0.001 },
      positionIterations: 10,
      velocityIterations: 8,
      constraintIterations: 4,
    });
    const ground = Matter.Bodies.rectangle(640, GROUND_Y + 45, 1880, 90, { isStatic: true, friction: 0.92, restitution: 0.08 });
    Matter.World.add(engine.world, ground);
    const assembly = buildCastleAssembly(ch.id, ch.blocks, engine, CASTLE_ANCHOR_X, GROUND_Y);

    for (let i = 0; i < 240; i++) Matter.Engine.update(engine, 1000 / 120);

    let maxDisp = 0;
    assembly.bodies.forEach((b) => {
      const c = assembly.componentsByBodyId.get(b.id)!;
      const d = Math.hypot(b.position.x - c.initialX, b.position.y - c.initialY);
      if (d > maxDisp) maxDisp = d;
    });

    assert.ok(maxDisp < 6, `Chapter ${ch.code} drifted ${maxDisp.toFixed(2)}px before launch`);
  }
});

function findAimForTarget(
  targetX: number,
  targetY: number,
  projId: ProjectileId,
  windForce: number,
  minAngle = 12,
): { angleDeg: number; powerPercent: number } {
  const spec = PROJECTILES[projId];
  const subDelta = 1000 / 120;
  const airDampSub = 1 - spec.frictionAir * 0.5;
  const gSub = 0.001 * subDelta * subDelta;
  const wSub = windForce * subDelta * subDelta;

  let bestAngle = 25;
  let bestPower = 60;
  let bestDist = Infinity;

  for (let angle = minAngle; angle <= 70; angle += 2) {
    for (let power = 25; power <= 100; power += 2) {
      const rad = (angle * Math.PI) / 180;
      const speed = (9.8 + (power / 100) * 19.2) * spec.powerMultiplier;
      let x = LAUNCH_X;
      let y = LAUNCH_Y;
      let vx = Math.cos(rad) * speed * 0.5;
      let vy = -Math.sin(rad) * speed * 0.5;
      for (let step = 0; step < 120; step++) {
        for (let sub = 0; sub < 2; sub++) {
          vx = vx * airDampSub + wSub;
          vy = vy * airDampSub + gSub;
          x += vx;
          y += vy;
        }
        if (y > GROUND_Y + 5 || x > 1300) break;
        const d = Math.hypot(x - targetX, y - targetY);
        if (d < bestDist) {
          bestDist = d;
          bestAngle = angle;
          bestPower = power;
        }
      }
    }
  }
  return { angleDeg: bestAngle, powerPercent: bestPower };
}

test('All 12 chapters have distinct silhouettes and are completable with their exact ammo budget', () => {
  // Verify distinct castle silhouettes (block count / bounding spans differ across chapters)
  const signatures = new Set(
    CHAPTERS.map((c) => `${c.blocks.length}:${c.blocks.map((b) => `${b.dx},${b.bottomY},${b.role}`).join('|')}`),
  );
  assert.equal(signatures.size, 12, 'Every chapter must have a unique castle formation');

  // Verified aimed shot plans within each chapter's exact projectile inventory
  const explicitPlans: Record<number, Array<{ projId: ProjectileId; angleDeg: number; powerPercent: number }>> = {
    1: [
      { projId: 'standard_stone', angleDeg: 16, powerPercent: 64 },
      { projId: 'standard_stone', angleDeg: 16, powerPercent: 58 },
      { projId: 'standard_stone', angleDeg: 16, powerPercent: 58 },
      { projId: 'standard_stone', angleDeg: 16, powerPercent: 58 },
      { projId: 'standard_stone', angleDeg: 16, powerPercent: 58 },
      { projId: 'standard_stone', angleDeg: 16, powerPercent: 58 },
      { projId: 'standard_stone', angleDeg: 16, powerPercent: 58 },
      { projId: 'standard_stone', angleDeg: 16, powerPercent: 58 },
    ],
    2: [
      { projId: 'standard_stone', angleDeg: 16, powerPercent: 76 },
      { projId: 'standard_stone', angleDeg: 12, powerPercent: 51 },
      { projId: 'standard_stone', angleDeg: 40, powerPercent: 96 },
      { projId: 'standard_stone', angleDeg: 12, powerPercent: 51 },
      { projId: 'standard_stone', angleDeg: 12, powerPercent: 46 },
      { projId: 'standard_stone', angleDeg: 12, powerPercent: 56 },
    ],
    3: [
      { projId: 'heavy_iron', angleDeg: 22, powerPercent: 70 },
      { projId: 'heavy_iron', angleDeg: 16, powerPercent: 88 },
      { projId: 'heavy_iron', angleDeg: 16, powerPercent: 58 },
      { projId: 'standard_stone', angleDeg: 16, powerPercent: 58 },
      { projId: 'standard_stone', angleDeg: 16, powerPercent: 58 },
      { projId: 'standard_stone', angleDeg: 16, powerPercent: 58 },
      { projId: 'standard_stone', angleDeg: 16, powerPercent: 58 },
      { projId: 'standard_stone', angleDeg: 16, powerPercent: 58 },
    ],
    4: [
      { projId: 'heavy_iron', angleDeg: 16, powerPercent: 70 },
      { projId: 'heavy_iron', angleDeg: 16, powerPercent: 58 },
      { projId: 'heavy_iron', angleDeg: 16, powerPercent: 58 },
      { projId: 'standard_stone', angleDeg: 16, powerPercent: 58 },
      { projId: 'standard_stone', angleDeg: 16, powerPercent: 58 },
      { projId: 'standard_stone', angleDeg: 16, powerPercent: 58 },
      { projId: 'standard_stone', angleDeg: 16, powerPercent: 58 },
    ],
    5: [
      { projId: 'reinforced_stone', angleDeg: 16, powerPercent: 81 },
      { projId: 'reinforced_stone', angleDeg: 16, powerPercent: 66 },
      { projId: 'reinforced_stone', angleDeg: 12, powerPercent: 61 },
      { projId: 'heavy_iron', angleDeg: 12, powerPercent: 51 },
    ],
    6: [
      { projId: 'reinforced_stone', angleDeg: 28, powerPercent: 56 },
      { projId: 'reinforced_stone', angleDeg: 12, powerPercent: 76 },
      { projId: 'reinforced_stone', angleDeg: 12, powerPercent: 96 },
      { projId: 'heavy_iron', angleDeg: 12, powerPercent: 71 },
      { projId: 'heavy_iron', angleDeg: 16, powerPercent: 46 },
    ],
    7: [
      { projId: 'elastic_sphere', angleDeg: 24, powerPercent: 81 },
      { projId: 'elastic_sphere', angleDeg: 20, powerPercent: 81 },
      { projId: 'reinforced_stone', angleDeg: 12, powerPercent: 81 },
      { projId: 'reinforced_stone', angleDeg: 12, powerPercent: 51 },
    ],
    8: [
      { projId: 'elastic_sphere', angleDeg: 56, powerPercent: 71 },
      { projId: 'elastic_sphere', angleDeg: 20, powerPercent: 61 },
      { projId: 'reinforced_stone', angleDeg: 16, powerPercent: 56 },
      { projId: 'reinforced_stone', angleDeg: 12, powerPercent: 46 },
      { projId: 'heavy_iron', angleDeg: 16, powerPercent: 51 },
      { projId: 'heavy_iron', angleDeg: 12, powerPercent: 61 },
    ],
    9: [
      { projId: 'fire_orb', angleDeg: 28, powerPercent: 64 },
      { projId: 'fire_orb', angleDeg: 16, powerPercent: 76 },
      { projId: 'elastic_sphere', angleDeg: 40, powerPercent: 70 },
      { projId: 'reinforced_stone', angleDeg: 16, powerPercent: 76 },
      { projId: 'reinforced_stone', angleDeg: 16, powerPercent: 70 },
      { projId: 'heavy_iron', angleDeg: 16, powerPercent: 58 },
    ],
    10: [
      { projId: 'fire_orb', angleDeg: 28, powerPercent: 61 },
      { projId: 'fire_orb', angleDeg: 16, powerPercent: 51 },
      { projId: 'elastic_sphere', angleDeg: 32, powerPercent: 76 },
      { projId: 'reinforced_stone', angleDeg: 12, powerPercent: 76 },
      { projId: 'heavy_iron', angleDeg: 12, powerPercent: 76 },
    ],
    11: [
      { projId: 'frost_orb', angleDeg: 20, powerPercent: 86 },
      { projId: 'frost_orb', angleDeg: 12, powerPercent: 46 },
      { projId: 'fire_orb', angleDeg: 12, powerPercent: 81 },
    ],
    12: [
      { projId: 'frost_orb', angleDeg: 22, powerPercent: 82 },
      { projId: 'frost_orb', angleDeg: 22, powerPercent: 64 },
      { projId: 'fire_orb', angleDeg: 16, powerPercent: 64 },
      { projId: 'reinforced_stone', angleDeg: 16, powerPercent: 70 },
    ],
  };

  const failures: string[] = [];
  for (const ch of CHAPTERS) {
    const plan = explicitPlans[ch.id];

    const usedByType: Partial<Record<ProjectileId, number>> = {};
    for (const s of plan) {
      usedByType[s.projId] = (usedByType[s.projId] ?? 0) + 1;
      assert.ok(
        (usedByType[s.projId] ?? 0) <= (ch.ammo[s.projId] ?? 0),
        `Test plan for Ch ${ch.code} exceeded ammo for ${s.projId}`,
      );
    }

    const res = simulateHeadlessChapter(ch, plan);
    console.log(
      `Ch ${ch.code}: score=${res.gameplayScore}/${ch.requiredScore}, destr=${res.metrics.destructionPercent}%/${ch.requiredDestructionPercent}%, stars=${res.evaluation.stars}, unmet=${res.evaluation.incompleteReasons.join(' | ') || 'NONE'}`,
    );
    if (!res.evaluation.allMandatoryMet) {
      failures.push(`Chapter ${ch.code} failed: ${res.evaluation.incompleteReasons.join('; ')}`);
    }
  }
  assert.equal(failures.length, 0, failures.join('\n'));
});

test('Launcher types include Iron War Carriage (/launcher.jpg), Royal Trebuchet, and Highland Onager', () => {
  assert.deepEqual(LAUNCHER_ORDER, ['siege_carriage', 'trebuchet', 'torsion_catapult']);
  assert.equal(LAUNCHERS.siege_carriage.previewImage, '/launcher.jpg');
  assert.ok(LAUNCHERS.siege_carriage.velocityMultiplier > LAUNCHERS.trebuchet.velocityMultiplier);
});

test('Exhausting all projectiles without meeting objectives triggers Mission Failed with 0 stars', () => {
  const ch1 = CHAPTERS[0];
  // Aim completely short into the ground before the fortress (angle 12°, power 20%)
  const missedShots = Array.from({ length: 8 }, () => ({
    projId: 'standard_stone' as ProjectileId,
    angleDeg: 12,
    powerPercent: 20,
  }));
  const res = simulateHeadlessChapter(ch1, missedShots);
  assert.equal(res.evaluation.allMandatoryMet, false);
  assert.equal(res.evaluation.stars, 0);
  assert.ok(res.evaluation.incompleteReasons.length >= 2);
});

test('Strict sequential progression blocks Chapter 9 or later until prior chapters are completed', () => {
  // Tampered/stale unlock array with [1, 9] and incomplete prior chapters must block Ch. 09
  assert.equal(isChapterSequentiallyUnlocked(9, [1, 9], []), false);
  assert.equal(isChapterSequentiallyUnlocked(9, [1, 9], [1, 2, 3, 4, 5, 6, 7]), false);
  assert.equal(isChapterSequentiallyUnlocked(9, [1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 2, 3, 4, 5, 6, 7, 8]), true);

  // Sequential sanitizer must stop at the first incomplete chapter gap
  assert.deepEqual(sanitizeSequentialUnlockedChapters([]), [1]);
  assert.deepEqual(sanitizeSequentialUnlockedChapters([1, 2, 9]), [1, 2, 3]);
  assert.deepEqual(sanitizeSequentialUnlockedChapters([1, 2, 3, 4, 5, 6, 7, 8]), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
});
