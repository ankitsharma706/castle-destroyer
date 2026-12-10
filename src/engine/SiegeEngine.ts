import Matter from 'matter-js';
import { ASSET_MANIFEST, getChapterBackdrop } from '../assets/manifest';
import { soundEngine } from '../audio/soundEngine';
import { ChapterDefinition } from '../data/campaign';
import { MATERIALS, MaterialId } from '../data/materials';
import { PROJECTILES, PROJECTILE_ORDER, ProjectileId } from '../data/projectiles';
import { PlayerSettings } from '../store/useGameStore';

export const WORLD_WIDTH = 1280;
export const WORLD_HEIGHT = 720;
export const GROUND_Y = 636;
export const LAUNCH_ORIGIN_X = 212;
export const LAUNCH_ORIGIN_Y = GROUND_Y - 86;
export const CASTLE_ANCHOR_X = 885;

export interface BlockMetadata {
  kind: 'castle_block';
  blockId: number;
  material: MaterialId;
  shape: 'rect' | 'roof';
  role: string;
  w: number;
  h: number;
  maxHp: number;
  hp: number;
  destroyed: boolean;
  initialX: number;
  initialY: number;
  burningUntil: number;
  frosted: boolean;
  hitFlashUntil: number;
  scored: boolean;
}

export interface ProjectileMetadata {
  kind: 'projectile';
  projectileId: ProjectileId;
  launchedAt: number;
  specialTriggered: boolean;
  trail: Array<{ x: number; y: number }>;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  vRot: number;
  life: number;
  maxLife: number;
  color: string;
  shape: 'chunk' | 'dust' | 'spark' | 'frost';
}

interface FloatingScore {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface AmbientMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
}

export interface SiegeHudSnapshot {
  score: number;
  destructionPercent: number;
  ammoRemaining: Record<ProjectileId, number>;
  totalAmmoRemaining: number;
  selectedProjectile: ProjectileId;
  angleDeg: number;
  powerPercent: number;
  canFire: boolean;
  hasFiredFirstShot: boolean;
  projectilesUsed: number;
  chainReactions: number;
  blocksRemaining: number;
  blocksTotal: number;
  isPaused: boolean;
  isFinished: boolean;
  activeFlight: boolean;
}

export interface SiegeCompletionPayload {
  victory: boolean;
  score: number;
  stars: number;
  destructionPercent: number;
  projectilesUsed: number;
  totalProjectilesAvailable: number;
  chainReactions: number;
  completionSeconds: number;
  materialsDestroyed: Record<string, number>;
  projectilesFiredByType: Record<string, number>;
}

export class SiegeEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private chapter: ChapterDefinition;
  private settings: PlayerSettings;
  private onHudUpdate: (snapshot: SiegeHudSnapshot) => void;
  private onComplete: (result: SiegeCompletionPayload) => void;

  private engine: Matter.Engine;
  private world: Matter.World;
  private castleBodies: Matter.Body[] = [];
  private activeProjectiles: Matter.Body[] = [];
  private blockMetaMap = new Map<number, BlockMetadata>();
  private projMetaMap = new Map<number, ProjectileMetadata>();
  private particles: Particle[] = [];
  private floatingScores: FloatingScore[] = [];
  private ambientMotes: AmbientMote[] = [];

  private bgImage: HTMLImageElement | null = null;
  private bgReady = false;
  private bgCropY = 0.5;
  private backdropOverride?: string;

  // Timing & simulation loop
  private rafId = 0;
  private lastTimestamp = 0;
  private accumulator = 0;
  private elapsedSeconds = 0;
  private startedAtMs = 0;
  private paused = false;
  private finished = false;
  private destroyed = false;

  // Game feel state
  private hitstopMs = 0;
  private slowMoRemainingMs = 0;
  private shakeIntensity = 0;
  private armRecoil = 0; // 0 = loaded, 1 = fully swung forward
  private lightningAlpha = 0;

  // Aim & ordnance state
  private angleDeg = 38;
  private powerPercent = 68;
  private showTrajectory = true;
  private isDraggingAim = false;
  private ammo: Record<ProjectileId, number>;
  private totalAmmoInitial = 0;
  private selectedProjectile: ProjectileId = 'standard_stone';
  private projectilesUsed = 0;
  private projectilesFiredByType: Record<string, number> = {};
  private materialsDestroyed: Record<string, number> = {};

  // Scoring & collision anti-spam
  private score = 0;
  private totalInitialDurability = 1;
  private chainReactions = 0;
  private lastShotTimeMs = 0;
  private lastDamageTimeMs = 0;
  private settleTimerSec = 0;
  private pairCooldowns = new Map<string, number>();

  // Viewport transform for pointer mapping
  private viewScale = 1;
  private viewOffsetX = 0;
  private viewOffsetY = 0;

  constructor(
    canvas: HTMLCanvasElement,
    chapter: ChapterDefinition,
    settings: PlayerSettings,
    onHudUpdate: (snapshot: SiegeHudSnapshot) => void,
    onComplete: (result: SiegeCompletionPayload) => void,
    backdropOverride?: string,
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D canvas rendering context.');
    }
    this.ctx = context;
    this.chapter = chapter;
    this.settings = settings;
    this.onHudUpdate = onHudUpdate;
    this.onComplete = onComplete;
    this.backdropOverride = backdropOverride;

    this.ammo = {
      standard_stone: chapter.ammo.standard_stone ?? 0,
      heavy_iron: chapter.ammo.heavy_iron ?? 0,
      reinforced_stone: chapter.ammo.reinforced_stone ?? 0,
      elastic_sphere: chapter.ammo.elastic_sphere ?? 0,
      fire_orb: chapter.ammo.fire_orb ?? 0,
      frost_orb: chapter.ammo.frost_orb ?? 0,
    };

    this.totalAmmoInitial = Object.values(this.ammo).reduce((a, b) => a + b, 0);
    this.selectedProjectile =
      PROJECTILE_ORDER.find((id) => this.ammo[id] > 0) ?? 'standard_stone';

    this.engine = Matter.Engine.create({
      gravity: { x: 0, y: 1.0, scale: 0.001 },
      positionIterations: 10,
      velocityIterations: 8,
      constraintIterations: 4,
    });
    this.world = this.engine.world;

    this.loadBackground();
    this.initAmbientWeather();
    this.buildArena();
    this.bindCollisions();
    this.bindPointerEvents();
    this.resize();
    this.startedAtMs = performance.now();
    this.emitHud();
    this.startLoop();
  }

  private loadBackground(): void {
    const spec = getChapterBackdrop(this.chapter.id, this.chapter.dynastyId, this.backdropOverride);
    this.bgCropY = spec.cropY ?? 0.5;
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    img.src = spec.backdrop;
    img.onload = () => {
      this.bgImage = img;
      this.bgReady = true;
    };
  }

  private initAmbientWeather(): void {
    const count =
      this.settings.graphicsQuality === 'low'
        ? 18
        : this.settings.graphicsQuality === 'medium'
          ? 36
          : 55;
    this.ambientMotes = [];
    for (let i = 0; i < count; i++) {
      const isStorm = this.chapter.dynastyId === 'shadow';
      this.ambientMotes.push({
        x: Math.random() * WORLD_WIDTH,
        y: Math.random() * GROUND_Y,
        vx: isStorm ? -6.5 - Math.random() * 3.5 : 0.35 + Math.random() * 0.65,
        vy: isStorm ? 14 + Math.random() * 7 : -0.15 + Math.random() * 0.45,
        size: isStorm ? 1.5 : 1.5 + Math.random() * 2.5,
        alpha: 0.2 + Math.random() * 0.45,
      });
    }
  }

  private buildArena(): void {
    // Ground terrain + side retaining boundaries
    const ground = Matter.Bodies.rectangle(WORLD_WIDTH / 2, GROUND_Y + 45, WORLD_WIDTH + 600, 90, {
      isStatic: true,
      friction: 0.92,
      restitution: 0.08,
      label: 'ground',
    });

    // Left trebuchet masonry embankment
    const embankment = Matter.Bodies.rectangle(195, GROUND_Y - 12, 160, 24, {
      isStatic: true,
      friction: 0.85,
      label: 'embankment',
    });

    // Right retaining rock cliff wall beyond the castle
    const farWall = Matter.Bodies.rectangle(WORLD_WIDTH + 180, WORLD_HEIGHT / 2, 100, WORLD_HEIGHT * 2, {
      isStatic: true,
      label: 'far_boundary',
    });

    Matter.World.add(this.world, [ground, embankment, farWall]);

    // Build modular castle rigid bodies from chapter blueprint
    this.castleBodies = [];
    let durabilitySum = 0;

    this.chapter.blocks.forEach((bp, idx) => {
      const spec = MATERIALS[bp.material];
      const cx = CASTLE_ANCHOR_X + bp.dx;
      const cy = GROUND_Y - bp.bottomY - bp.h / 2;

      let body: Matter.Body;
      if (bp.shape === 'roof') {
        const vertices = [
          { x: -bp.w / 2, y: bp.h / 2 },
          { x: bp.w / 2, y: bp.h / 2 },
          { x: 0, y: -bp.h / 2 },
        ];
        body = Matter.Bodies.fromVertices(
          cx,
          cy + bp.h / 6,
          [vertices],
          {
            density: spec.density,
            friction: spec.friction,
            frictionStatic: 0.9,
            restitution: spec.restitution,
            slop: 0.01,
          },
          true,
        );
      } else {
        body = Matter.Bodies.rectangle(cx, cy, bp.w, bp.h, {
          density: spec.density,
          friction: spec.friction,
          frictionStatic: 0.92,
          restitution: spec.restitution,
          chamfer: { radius: 1.5 },
          slop: 0.01,
        });
      }

      const areaScale = Math.max(0.7, Math.min(1.65, (bp.w * bp.h) / 1400));
      const maxHp = Math.round(spec.durability * areaScale);
      durabilitySum += maxHp;

      const meta: BlockMetadata = {
        kind: 'castle_block',
        blockId: idx + 1,
        material: bp.material,
        shape: bp.shape ?? 'rect',
        role: bp.role ?? 'wall',
        w: bp.w,
        h: bp.h,
        maxHp,
        hp: maxHp,
        destroyed: false,
        initialX: body.position.x,
        initialY: body.position.y,
        burningUntil: 0,
        frosted: false,
        hitFlashUntil: 0,
        scored: false,
      };

      this.blockMetaMap.set(body.id, meta);
      this.castleBodies.push(body);
    });

    this.totalInitialDurability = Math.max(1, durabilitySum);
    Matter.World.add(this.world, this.castleBodies);

    // Silent pre-launch stabilization pass so castles sit rock-solid before the first shot
    for (let i = 0; i < 20; i++) {
      Matter.Engine.update(this.engine, 1000 / 120);
    }
    for (const body of this.castleBodies) {
      Matter.Body.setVelocity(body, { x: 0, y: 0 });
      Matter.Body.setAngularVelocity(body, 0);
      const meta = this.blockMetaMap.get(body.id);
      if (meta) {
        meta.initialX = body.position.x;
        meta.initialY = body.position.y;
      }
    }
  }

  private bindCollisions(): void {
    Matter.Events.on(this.engine, 'collisionStart', (event) => {
      // Strictly zero pre-launch damage so structures stay 100% intact before player fires
      if (this.projectilesUsed === 0 || this.finished) return;

      const now = performance.now();

      for (const pair of event.pairs) {
        const bodyA = pair.bodyA;
        const bodyB = pair.bodyB;
        const pairKey = bodyA.id < bodyB.id ? `${bodyA.id}-${bodyB.id}` : `${bodyB.id}-${bodyA.id}`;
        const lastPairHit = this.pairCooldowns.get(pairKey) ?? 0;

        // Prevent persistent resting-contact damage spam
        if (now - lastPairHit < 175) continue;

        const rvx = bodyA.velocity.x - bodyB.velocity.x;
        const rvy = bodyA.velocity.y - bodyB.velocity.y;
        const relSpeed = Math.hypot(rvx, rvy);
        if (relSpeed < 2.2) continue;

        this.pairCooldowns.set(pairKey, now);

        const blockA = this.blockMetaMap.get(bodyA.id);
        const blockB = this.blockMetaMap.get(bodyB.id);
        const projA = this.projMetaMap.get(bodyA.id);
        const projB = this.projMetaMap.get(bodyB.id);

        // Trigger special projectile abilities on first real impact
        if (projA && !projA.specialTriggered && relSpeed > 3.2) {
          projA.specialTriggered = true;
          this.triggerProjectileSpecial(bodyA, projA);
        }
        if (projB && !projB.specialTriggered && relSpeed > 3.2) {
          projB.specialTriggered = true;
          this.triggerProjectileSpecial(bodyB, projB);
        }

        // Effective reduced mass for physically accurate impulse & kinetic energy transfer
        const invMassA = bodyA.isStatic ? 0 : 1 / Math.max(0.2, bodyA.mass);
        const invMassB = bodyB.isStatic ? 0 : 1 / Math.max(0.2, bodyB.mass);
        const effMass = invMassA + invMassB > 0 ? 1 / (invMassA + invMassB) : 1;

        const kineticEnergy = 0.5 * effMass * relSpeed * relSpeed;
        const impactMult = projA
          ? PROJECTILES[projA.projectileId].impactMultiplier
          : projB
            ? PROJECTILES[projB.projectileId].impactMultiplier
            : 0.72;

        if (blockA && !blockA.destroyed) {
          this.applyBlockDamage(bodyA, blockA, kineticEnergy, relSpeed, impactMult, !projB, now);
        }
        if (blockB && !blockB.destroyed) {
          this.applyBlockDamage(bodyB, blockB, kineticEnergy, relSpeed, impactMult, !projA, now);
        }
      }
    });
  }

  private triggerProjectileSpecial(body: Matter.Body, meta: ProjectileMetadata): void {
    const now = performance.now();
    const { x, y } = body.position;

    if (meta.projectileId === 'fire_orb') {
      soundEngine.playSpecialEffect('fire');
      this.spawnBurst(x, y, '#E07A3F', 24, 'spark');
      this.shakeIntensity = Math.max(this.shakeIntensity, 7);

      const radius = 128;
      for (const block of this.castleBodies) {
        const bMeta = this.blockMetaMap.get(block.id);
        if (!bMeta || bMeta.destroyed) continue;
        const dist = Math.hypot(block.position.x - x, block.position.y - y);
        if (dist <= radius) {
          const falloff = 1 - dist / radius;
          const spec = MATERIALS[bMeta.material];
          if (spec.flammable) {
            bMeta.burningUntil = now + 3400;
            this.damageDirectly(block, bMeta, 28 * falloff, true);
          } else {
            this.damageDirectly(block, bMeta, 18 * falloff, true);
          }
          // Outward radial thermal impulse
          const angle = Math.atan2(block.position.y - y, block.position.x - x);
          Matter.Body.applyForce(block, block.position, {
            x: Math.cos(angle) * 0.03 * falloff,
            y: Math.sin(angle) * 0.03 * falloff,
          });
        }
      }
    } else if (meta.projectileId === 'frost_orb') {
      soundEngine.playSpecialEffect('frost');
      this.spawnBurst(x, y, '#9FD8EC', 28, 'frost');
      this.shakeIntensity = Math.max(this.shakeIntensity, 6.5);

      const radius = 152;
      for (const block of this.castleBodies) {
        const bMeta = this.blockMetaMap.get(block.id);
        if (!bMeta || bMeta.destroyed) continue;
        const dist = Math.hypot(block.position.x - x, block.position.y - y);
        if (dist <= radius) {
          const falloff = 1 - dist / radius;
          const spec = MATERIALS[bMeta.material];
          if (spec.cryoVulnerable) {
            bMeta.frosted = true;
            this.damageDirectly(block, bMeta, 34 * falloff, true);
          } else {
            this.damageDirectly(block, bMeta, 14 * falloff, true);
          }
        }
      }
    }
  }

  private applyBlockDamage(
    body: Matter.Body,
    meta: BlockMetadata,
    kineticEnergy: number,
    relSpeed: number,
    impactMult: number,
    isSecondaryCollision: boolean,
    now: number,
  ): void {
    const spec = MATERIALS[meta.material];
    const effectiveResistance = meta.frosted ? spec.damageResistance * 0.45 : spec.damageResistance;
    const rawDamage = (kineticEnergy * 0.24 + relSpeed * 2.2) * impactMult;
    const netDamage = rawDamage - effectiveResistance * 2.1;

    if (netDamage <= 1.2) return;

    this.lastDamageTimeMs = now;
    meta.hitFlashUntil = now + 95;

    const normalizedImpact = Math.min(1, netDamage / 55);
    soundEngine.playImpact(meta.material, normalizedImpact);

    if (normalizedImpact > 0.55) {
      this.hitstopMs = Math.max(this.hitstopMs, 40);
      this.shakeIntensity = Math.max(this.shakeIntensity, normalizedImpact * 9.5);
    }

    this.damageDirectly(body, meta, netDamage, isSecondaryCollision);
  }

  private damageDirectly(
    body: Matter.Body,
    meta: BlockMetadata,
    amount: number,
    isChainCandidate: boolean,
  ): void {
    if (meta.destroyed) return;
    meta.hp = Math.max(0, meta.hp - amount);

    if (meta.hp <= 0) {
      this.destroyBlock(body, meta, isChainCandidate);
    }
  }

  private destroyBlock(body: Matter.Body, meta: BlockMetadata, isChainCandidate: boolean): void {
    if (meta.destroyed || meta.scored) return;
    meta.destroyed = true;
    meta.scored = true;
    meta.hp = 0;

    const spec = MATERIALS[meta.material];
    const now = performance.now();
    const isChain = isChainCandidate && now - this.lastShotTimeMs < 3200;

    let awarded = spec.scoreValue;
    if (isChain) {
      this.chainReactions += 1;
      awarded += Math.min(250, 45 * this.chainReactions);
    }
    this.score += awarded;
    this.materialsDestroyed[meta.material] = (this.materialsDestroyed[meta.material] ?? 0) + 1;

    const isMajor = meta.role === 'keystone' || meta.role === 'tower' || meta.material === 'iron' || meta.material === 'reinforced_stone';
    soundEngine.playBlockBreak(meta.material, isMajor);

    if (isMajor && !this.settings.reducedMotion) {
      this.slowMoRemainingMs = Math.max(this.slowMoRemainingMs, 420);
      this.shakeIntensity = Math.max(this.shakeIntensity, 10.5);
    } else {
      this.shakeIntensity = Math.max(this.shakeIntensity, 4.2);
    }

    this.spawnBurst(body.position.x, body.position.y, spec.colors.debris, isMajor ? 18 : 11, 'chunk');
    this.spawnBurst(body.position.x, body.position.y, 'rgba(211, 222, 214, 0.45)', isMajor ? 10 : 6, 'dust');

    this.floatingScores.push({
      x: body.position.x,
      y: body.position.y - 12,
      text: isChain ? `+${awarded} CHAIN` : `+${awarded}`,
      color: isChain ? '#B9A47A' : '#F0F3ED',
      life: 1.15,
      maxLife: 1.15,
    });

    Matter.World.remove(this.world, body);
    this.emitHud();
  }

  private spawnBurst(
    x: number,
    y: number,
    color: string,
    count: number,
    shape: Particle['shape'],
  ): void {
    if (!this.settings.particleEffects) return;
    const scale = this.settings.graphicsQuality === 'low' ? 0.45 : this.settings.graphicsQuality === 'medium' ? 0.75 : 1;
    const finalCount = Math.max(2, Math.round(count * scale));

    for (let i = 0; i < finalCount; i++) {
      if (this.particles.length > 260) {
        this.particles.shift();
      }
      const angle = Math.random() * Math.PI * 2;
      const speed =
        shape === 'dust'
          ? 0.5 + Math.random() * 2.2
          : shape === 'spark'
            ? 2.2 + Math.random() * 5.6
            : 1.4 + Math.random() * 4.8;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 18,
        y: y + (Math.random() - 0.5) * 18,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (shape === 'dust' ? 0.8 : 2.1),
        size:
          shape === 'dust'
            ? 10 + Math.random() * 14
            : shape === 'chunk'
              ? 4 + Math.random() * 6
              : 2.5 + Math.random() * 4,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.25,
        life: shape === 'dust' ? 0.95 : 0.75 + Math.random() * 0.45,
        maxLife: shape === 'dust' ? 0.95 : 1.1,
        color,
        shape,
      });
    }
  }

  // Public Controls API
  public setAim(angleDeg: number, powerPercent: number): void {
    this.angleDeg = Math.max(8, Math.min(78, angleDeg));
    this.powerPercent = Math.max(20, Math.min(100, powerPercent));
    this.emitHud();
  }

  public adjustAim(deltaAngle: number, deltaPower: number): void {
    this.setAim(this.angleDeg + deltaAngle, this.powerPercent + deltaPower);
  }

  public selectProjectile(id: ProjectileId): void {
    if (this.ammo[id] > 0) {
      this.selectedProjectile = id;
      this.emitHud();
    }
  }

  public setShowTrajectory(show: boolean): void {
    this.showTrajectory = show;
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    this.emitHud();
  }

  public updateSettings(settings: PlayerSettings): void {
    this.settings = settings;
    this.resize();
  }

  public canFireNow(): boolean {
    if (this.paused || this.finished) return false;
    if (this.ammo[this.selectedProjectile] <= 0) return false;
    // Allow firing once previous projectile has landed/slowed or after 1.1s cooldown
    return performance.now() - this.lastShotTimeMs > 950;
  }

  private computeLaunchVelocity(projId: ProjectileId): { vx: number; vy: number } {
    const spec = PROJECTILES[projId];
    const rad = (this.angleDeg * Math.PI) / 180;
    const baseSpeed = 9.5 + (this.powerPercent / 100) * 18.8;
    const speed = baseSpeed * spec.powerMultiplier;
    return {
      vx: Math.cos(rad) * speed,
      vy: -Math.sin(rad) * speed,
    };
  }

  public launchProjectile(): boolean {
    if (!this.canFireNow()) return false;
    const projId = this.selectedProjectile;
    const spec = PROJECTILES[projId];

    this.ammo[projId] -= 1;
    this.projectilesUsed += 1;
    this.projectilesFiredByType[projId] = (this.projectilesFiredByType[projId] ?? 0) + 1;
    this.lastShotTimeMs = performance.now();
    this.settleTimerSec = 0;
    this.armRecoil = 1.0;

    const projectile = Matter.Bodies.circle(LAUNCH_ORIGIN_X, LAUNCH_ORIGIN_Y, spec.radius, {
      density: spec.density,
      restitution: spec.restitution,
      friction: spec.friction,
      frictionAir: spec.frictionAir,
      label: `projectile_${projId}`,
    });

    const { vx, vy } = this.computeLaunchVelocity(projId);
    Matter.Body.setVelocity(projectile, { x: vx, y: vy });

    const meta: ProjectileMetadata = {
      kind: 'projectile',
      projectileId: projId,
      launchedAt: performance.now(),
      specialTriggered: false,
      trail: [{ x: LAUNCH_ORIGIN_X, y: LAUNCH_ORIGIN_Y }],
    };
    this.projMetaMap.set(projectile.id, meta);

    this.activeProjectiles.push(projectile);
    Matter.World.add(this.world, projectile);

    soundEngine.playLaunch(this.powerPercent / 100);
    this.spawnBurst(LAUNCH_ORIGIN_X, LAUNCH_ORIGIN_Y, 'rgba(211, 222, 214, 0.5)', 8, 'dust');

    // Auto-switch to next available projectile if current type is depleted
    if (this.ammo[projId] <= 0) {
      const nextAvailable = PROJECTILE_ORDER.find((id) => this.ammo[id] > 0);
      if (nextAvailable) {
        this.selectedProjectile = nextAvailable;
      }
    }

    this.emitHud();
    return true;
  }

  public concludeSiegeEarly(): void {
    if (this.finished) return;
    this.finalizeChapter();
  }

  public getDestructionPercent(): number {
    let destroyedWeight = 0;
    for (const body of this.castleBodies) {
      const meta = this.blockMetaMap.get(body.id);
      if (!meta) continue;
      if (meta.destroyed) {
        destroyedWeight += meta.maxHp;
      } else {
        const damageCredit = meta.maxHp - meta.hp;
        // Award structural displacement credit if a block toppled far from its foundation
        const disp = Math.hypot(body.position.x - meta.initialX, body.position.y - meta.initialY);
        const toppleCredit = disp > 58 ? Math.min(meta.maxHp * 0.55, (disp - 58) * 0.5) : 0;
        destroyedWeight += Math.min(meta.maxHp, damageCredit + toppleCredit);
      }
    }
    return Math.min(100, (destroyedWeight / this.totalInitialDurability) * 100);
  }

  private finalizeChapter(): void {
    if (this.finished) return;
    this.finished = true;

    const destruction = this.getDestructionPercent();
    const [t1, t2, t3] = this.chapter.starThresholds;
    let stars = 0;
    if (destruction >= t3) stars = 3;
    else if (destruction >= t2) stars = 2;
    else if (destruction >= t1) stars = 1;

    const victory = stars >= 1;
    const totalRemaining = Object.values(this.ammo).reduce((a, b) => a + b, 0);

    // Final bonus: remaining ordnance + chapter completion bonus
    if (victory) {
      this.score += totalRemaining * 320 + 500 + stars * 250;
    }

    soundEngine.playOutcome(victory);
    this.emitHud();

    this.onComplete({
      victory,
      score: Math.round(this.score),
      stars,
      destructionPercent: Math.round(destruction * 10) / 10,
      projectilesUsed: this.projectilesUsed,
      totalProjectilesAvailable: this.totalAmmoInitial,
      chainReactions: this.chainReactions,
      completionSeconds: Math.max(1, (performance.now() - this.startedAtMs) / 1000),
      materialsDestroyed: { ...this.materialsDestroyed },
      projectilesFiredByType: { ...this.projectilesFiredByType },
    });
  }

  private emitHud(): void {
    const totalAmmoRemaining = Object.values(this.ammo).reduce((a, b) => a + b, 0);
    const blocksRemaining = this.castleBodies.filter(
      (b) => !this.blockMetaMap.get(b.id)?.destroyed,
    ).length;

    const activeFlight = this.activeProjectiles.some((p) => {
      const speed = Math.hypot(p.velocity.x, p.velocity.y);
      return speed > 0.6 && p.position.x < WORLD_WIDTH + 60 && p.position.y < WORLD_HEIGHT + 40;
    });

    this.onHudUpdate({
      score: Math.round(this.score),
      destructionPercent: Math.round(this.getDestructionPercent() * 10) / 10,
      ammoRemaining: { ...this.ammo },
      totalAmmoRemaining,
      selectedProjectile: this.selectedProjectile,
      angleDeg: Math.round(this.angleDeg),
      powerPercent: Math.round(this.powerPercent),
      canFire: this.canFireNow(),
      hasFiredFirstShot: this.projectilesUsed > 0,
      projectilesUsed: this.projectilesUsed,
      chainReactions: this.chainReactions,
      blocksRemaining,
      blocksTotal: this.castleBodies.length,
      isPaused: this.paused,
      isFinished: this.finished,
      activeFlight,
    });
  }

  // Pointer aim directly near the catapult
  private clientToWorld(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    return {
      x: (px - this.viewOffsetX) / this.viewScale,
      y: (py - this.viewOffsetY) / this.viewScale,
    };
  }

  private handlePointerDown = (e: PointerEvent) => {
    if (this.paused || this.finished) return;
    const pt = this.clientToWorld(e.clientX, e.clientY);
    const dist = Math.hypot(pt.x - LAUNCH_ORIGIN_X, pt.y - LAUNCH_ORIGIN_Y);
    if (dist < 150) {
      this.isDraggingAim = true;
      this.canvas.setPointerCapture(e.pointerId);
      this.updateAimFromDrag(pt.x, pt.y);
    }
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (!this.isDraggingAim) return;
    const pt = this.clientToWorld(e.clientX, e.clientY);
    this.updateAimFromDrag(pt.x, pt.y);
  };

  private handlePointerUp = (e: PointerEvent) => {
    if (!this.isDraggingAim) return;
    this.isDraggingAim = false;
    if (this.canvas.hasPointerCapture(e.pointerId)) {
      this.canvas.releasePointerCapture(e.pointerId);
    }
    if (this.canFireNow()) {
      this.launchProjectile();
    }
  };

  private updateAimFromDrag(wx: number, wy: number): void {
    // Slingshot pull-back vector behind launch origin
    const dx = LAUNCH_ORIGIN_X - wx;
    const dy = wy - LAUNCH_ORIGIN_Y;
    if (dx <= 8) return;
    const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    const dist = Math.hypot(dx, dy);
    const power = Math.max(20, Math.min(100, (dist / 135) * 100));
    this.setAim(angle, power);
  }

  private bindPointerEvents(): void {
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    this.canvas.addEventListener('pointerup', this.handlePointerUp);
    this.canvas.addEventListener('pointercancel', this.handlePointerUp);
  }

  public resize(): void {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    const maxDpr =
      this.settings.graphicsQuality === 'low'
        ? 1
        : this.settings.graphicsQuality === 'medium'
          ? 1.5
          : Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.max(1, Math.floor(rect.width * maxDpr));
    this.canvas.height = Math.max(1, Math.floor(rect.height * maxDpr));
    this.ctx.setTransform(maxDpr, 0, 0, maxDpr, 0, 0);

    // Fit world cleanly while preserving aspect ratio
    const scaleX = rect.width / WORLD_WIDTH;
    const scaleY = rect.height / WORLD_HEIGHT;
    this.viewScale = Math.min(scaleX, scaleY);
    this.viewOffsetX = (rect.width - WORLD_WIDTH * this.viewScale) / 2;
    this.viewOffsetY = (rect.height - WORLD_HEIGHT * this.viewScale) / 2;
  }

  private startLoop(): void {
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      if (this.destroyed) return;
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const clampedDt = Math.min(rawDt, 0.05);

      if (!this.paused) {
        this.stepSimulation(clampedDt, now);
      }
      this.render(now);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private stepSimulation(dt: number, now: number): void {
    this.elapsedSeconds += dt;

    // Brief hitstop freeze-frame on heavy impacts
    if (this.hitstopMs > 0) {
      this.hitstopMs = Math.max(0, this.hitstopMs - dt * 1000);
      return;
    }

    // Controlled slow-motion on major tower collapses
    let timeScale = 1;
    if (this.slowMoRemainingMs > 0) {
      this.slowMoRemainingMs = Math.max(0, this.slowMoRemainingMs - dt * 1000);
      timeScale = 0.48;
    }

    const fixedStep = 1 / 60;
    this.accumulator += dt * timeScale;

    while (this.accumulator >= fixedStep) {
      // Two physics substeps per 60Hz tick for crisp tower stability and zero tunneling
      for (let sub = 0; sub < 2; sub++) {
        // Apply chapter wind force to flying projectiles
        if (this.chapter.windForce !== 0) {
          for (const proj of this.activeProjectiles) {
            if (proj.position.y < GROUND_Y - 20) {
              Matter.Body.applyForce(proj, proj.position, {
                x: this.chapter.windForce * proj.mass,
                y: 0,
              });
            }
          }
        }
        Matter.Engine.update(this.engine, (fixedStep * 1000) / 2);
      }
      this.accumulator -= fixedStep;
    }

    // Smoothly return trebuchet throwing arm
    if (this.armRecoil > 0) {
      this.armRecoil = Math.max(0, this.armRecoil - dt * 1.45);
    }

    // Decay camera shake
    if (this.shakeIntensity > 0) {
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 26);
    }

    // Occasional storm lightning pulse in Shadow Dynasty
    if (this.chapter.dynastyId === 'shadow') {
      if (this.lightningAlpha > 0) {
        this.lightningAlpha = Math.max(0, this.lightningAlpha - dt * 2.4);
      } else if (Math.random() < dt * 0.09 && !this.settings.reducedMotion) {
        this.lightningAlpha = 0.42;
      }
    }

    // Update burning timber / roof blocks + check out-of-bounds castle blocks
    for (const block of this.castleBodies) {
      const meta = this.blockMetaMap.get(block.id);
      if (!meta || meta.destroyed) continue;
      if (meta.burningUntil > now) {
        this.damageDirectly(block, meta, dt * 19, true);
        if (Math.random() < 0.25) {
          this.spawnBurst(block.position.x, block.position.y - 6, '#DF8B4D', 1, 'spark');
        }
      }
      if (block.position.y > WORLD_HEIGHT + 90 || block.position.x > WORLD_WIDTH + 160) {
        this.destroyBlock(block, meta, true);
      }
    }

    // Record projectile trails & prune offscreen projectiles
    for (const proj of this.activeProjectiles) {
      const meta = this.projMetaMap.get(proj.id);
      if (!meta) continue;
      const lastPt = meta.trail[meta.trail.length - 1];
      if (!lastPt || Math.hypot(proj.position.x - lastPt.x, proj.position.y - lastPt.y) > 9) {
        meta.trail.push({ x: proj.position.x, y: proj.position.y });
        if (meta.trail.length > 32) meta.trail.shift();
      }
    }

    // Update debris & dust particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx;
      p.y += p.vy;
      if (p.shape === 'chunk') {
        p.vy += 0.22;
        if (p.y > GROUND_Y - 2) {
          p.y = GROUND_Y - 2;
          p.vy *= -0.3;
          p.vx *= 0.65;
        }
      } else if (p.shape === 'dust') {
        p.vx *= 0.96;
        p.vy *= 0.96;
        p.size += dt * 7;
      }
      p.rotation += p.vRot;
    }

    // Update floating score popups
    for (let i = this.floatingScores.length - 1; i >= 0; i--) {
      const f = this.floatingScores[i];
      f.life -= dt;
      f.y -= dt * 36;
      if (f.life <= 0) this.floatingScores.splice(i, 1);
    }

    // Update atmospheric motes / rain
    for (const m of this.ambientMotes) {
      m.x += m.vx;
      m.y += m.vy;
      if (m.x > WORLD_WIDTH + 20) m.x = -20;
      if (m.x < -20) m.x = WORLD_WIDTH + 20;
      if (m.y > GROUND_Y) {
        m.y = -10;
        m.x = Math.random() * WORLD_WIDTH;
      }
      if (m.y < -15) m.y = GROUND_Y - 10;
    }

    // Check automatic chapter completion
    if (!this.finished && this.projectilesUsed > 0) {
      const destruction = this.getDestructionPercent();
      const totalLeft = Object.values(this.ammo).reduce((a, b) => a + b, 0);

      if (destruction >= 97.5) {
        this.settleTimerSec += dt;
        if (this.settleTimerSec >= 1.25) {
          this.finalizeChapter();
        }
      } else if (totalLeft === 0) {
        const kineticQuiet = this.isSceneSettled();
        const timeSinceShot = (now - this.lastShotTimeMs) / 1000;
        const timeSinceDamage = (now - this.lastDamageTimeMs) / 1000;

        if ((kineticQuiet && timeSinceShot > 1.8 && timeSinceDamage > 1.0) || timeSinceShot > 7.5) {
          this.settleTimerSec += dt;
          if (this.settleTimerSec >= 0.85) {
            this.finalizeChapter();
          }
        } else {
          this.settleTimerSec = 0;
        }
      }
    }

    // Periodic HUD refresh for smooth destruction meter
    if (Math.floor(this.elapsedSeconds * 10) !== Math.floor((this.elapsedSeconds - dt) * 10)) {
      this.emitHud();
    }
  }

  private isSceneSettled(): boolean {
    for (const p of this.activeProjectiles) {
      if (
        p.position.x > -40 &&
        p.position.x < WORLD_WIDTH + 40 &&
        Math.hypot(p.velocity.x, p.velocity.y) > 0.75
      ) {
        return false;
      }
    }
    for (const b of this.castleBodies) {
      const meta = this.blockMetaMap.get(b.id);
      if (meta && !meta.destroyed && Math.hypot(b.velocity.x, b.velocity.y) > 0.65) {
        return false;
      }
    }
    return true;
  }

  // Exact Matter.js parameter-matched trajectory predictor
  private computeTrajectoryPoints(): Array<{ x: number; y: number }> {
    const spec = PROJECTILES[this.selectedProjectile];
    const { vx: initVx, vy: initVy } = this.computeLaunchVelocity(this.selectedProjectile);

    // Matter.js Body.setVelocity stores displacement relative to _baseDelta (1000/60ms),
    // and Body._timeCorrection scales the first substep (deltaTime = 1000/120ms) by 0.5.
    let x = LAUNCH_ORIGIN_X;
    let y = LAUNCH_ORIGIN_Y;
    let vxSub = initVx * 0.5;
    let vySub = initVy * 0.5;

    const points: Array<{ x: number; y: number }> = [];
    const subDelta = 1000 / 120;
    const airDampSub = 1 - spec.frictionAir * 0.5;
    const gravityPerSubstep = 0.001 * subDelta * subDelta;
    const windAccel = this.chapter.windForce * subDelta * subDelta;

    for (let step = 0; step < 110; step++) {
      // Each visual dot every 3 frames (6 substeps)
      for (let sub = 0; sub < 2; sub++) {
        vxSub = vxSub * airDampSub + windAccel;
        vySub = vySub * airDampSub + gravityPerSubstep;
        x += vxSub;
        y += vySub;
      }
      if (y > GROUND_Y || x > WORLD_WIDTH) break;
      if (step % 3 === 0) {
        points.push({ x, y });
      }
    }
    return points;
  }

  private render(now: number): void {
    const ctx = this.ctx;
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();

    // Clear outer letterbox in Deep Forest
    ctx.fillStyle = '#071510';
    ctx.fillRect(0, 0, rect.width, rect.height);

    ctx.save();
    ctx.translate(this.viewOffsetX, this.viewOffsetY);
    ctx.scale(this.viewScale, this.viewScale);

    // Clip to logical arena
    ctx.beginPath();
    ctx.rect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    ctx.clip();

    // Camera shake offset (honors cameraShake & reducedMotion settings)
    if (this.shakeIntensity > 0.1 && this.settings.cameraShake && !this.settings.reducedMotion) {
      const sx = (Math.random() - 0.5) * this.shakeIntensity;
      const sy = (Math.random() - 0.5) * this.shakeIntensity;
      ctx.translate(sx, sy);
    }

    this.drawEnvironment(ctx);
    this.drawGroundTerrain(ctx);
    this.drawTrebuchet(ctx);
    if (this.showTrajectory && this.ammo[this.selectedProjectile] > 0 && !this.finished) {
      this.drawTrajectoryArc(ctx);
    }
    this.drawCastleBlocks(ctx, now);
    this.drawProjectiles(ctx);
    this.drawParticles(ctx);
    this.drawFloatingScores(ctx);

    ctx.restore();
  }

  private drawEnvironment(ctx: CanvasRenderingContext2D): void {
    const palette = ASSET_MANIFEST.dynasties[this.chapter.dynastyId].palette;

    // Sky gradient base
    const skyGrad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    skyGrad.addColorStop(0, palette.skyTop);
    skyGrad.addColorStop(1, palette.skyBottom);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, WORLD_WIDTH, GROUND_Y);

    // Matte-painted dynasty backdrop with subtle atmospheric grading
    if (this.bgReady && this.bgImage) {
      ctx.save();
      ctx.globalAlpha = 0.64;
      const imgAspect = this.bgImage.width / this.bgImage.height;
      const targetAspect = WORLD_WIDTH / GROUND_Y;
      let drawW = WORLD_WIDTH;
      let drawH = GROUND_Y;
      let dx = 0;
      let dy = 0;
      if (imgAspect > targetAspect) {
        drawW = GROUND_Y * imgAspect;
        dx = -(drawW - WORLD_WIDTH) / 2;
      } else {
        drawH = WORLD_WIDTH / imgAspect;
        dy = -(drawH - GROUND_Y) * this.bgCropY;
      }
      ctx.drawImage(this.bgImage, dx, dy, drawW, drawH);
      ctx.restore();

      // Atmospheric depth veil so foreground masonry & trajectory stay razor legible
      const veil = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
      veil.addColorStop(0, 'rgba(7, 21, 16, 0.42)');
      veil.addColorStop(0.58, 'rgba(16, 37, 30, 0.34)');
      veil.addColorStop(1, 'rgba(7, 21, 16, 0.72)');
      ctx.fillStyle = veil;
      ctx.fillRect(0, 0, WORLD_WIDTH, GROUND_Y);
    }

    // Storm lightning flash
    if (this.lightningAlpha > 0.01) {
      ctx.fillStyle = `rgba(211, 222, 214, ${this.lightningAlpha})`;
      ctx.fillRect(0, 0, WORLD_WIDTH, GROUND_Y);
    }

    // Weather motes / storm rain
    const isStorm = this.chapter.dynastyId === 'shadow';
    ctx.save();
    for (const m of this.ambientMotes) {
      if (isStorm) {
        ctx.strokeStyle = `rgba(180, 204, 198, ${m.alpha * 0.65})`;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(m.x, m.y);
        ctx.lineTo(m.x + m.vx * 1.1, m.y + m.vy * 1.1);
        ctx.stroke();
      } else {
        ctx.fillStyle =
          this.chapter.dynastyId === 'princess'
            ? `rgba(240, 243, 237, ${m.alpha * 0.55})`
            : `rgba(168, 197, 178, ${m.alpha * 0.4})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawGroundTerrain(ctx: CanvasRenderingContext2D): void {
    const palette = ASSET_MANIFEST.dynasties[this.chapter.dynastyId].palette;

    // Distant stone horizon ridge
    ctx.fillStyle = 'rgba(16, 37, 30, 0.65)';
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    ctx.quadraticCurveTo(320, GROUND_Y - 26, 620, GROUND_Y - 6);
    ctx.quadraticCurveTo(960, GROUND_Y - 30, WORLD_WIDTH, GROUND_Y - 12);
    ctx.lineTo(WORLD_WIDTH, GROUND_Y);
    ctx.closePath();
    ctx.fill();

    // Primary soil & bedrock embankment
    const grad = ctx.createLinearGradient(0, GROUND_Y, 0, WORLD_HEIGHT);
    grad.addColorStop(0, palette.groundTop);
    grad.addColorStop(0.28, '#13261E');
    grad.addColorStop(1, palette.groundDeep);
    ctx.fillStyle = grad;
    ctx.fillRect(0, GROUND_Y, WORLD_WIDTH, WORLD_HEIGHT - GROUND_Y);

    // Grass / stone top edge highlight
    ctx.fillStyle =
      this.chapter.dynastyId === 'shadow'
        ? '#394644'
        : this.chapter.dynastyId === 'dragon'
          ? '#4D5C51'
          : '#3F6550';
    ctx.fillRect(0, GROUND_Y, WORLD_WIDTH, 6);

    // Castle stone plinth foundation beneath the right fortress
    ctx.fillStyle = '#2B3530';
    ctx.fillRect(CASTLE_ANCHOR_X - 215, GROUND_Y, 430, 14);
    ctx.strokeStyle = 'rgba(168, 197, 178, 0.2)';
    ctx.lineWidth = 1;
    ctx.strokeRect(CASTLE_ANCHOR_X - 215, GROUND_Y, 430, 14);

    // Left trebuchet timber & stone platform
    ctx.fillStyle = '#3B342B';
    ctx.fillRect(118, GROUND_Y - 24, 154, 24);
    ctx.strokeStyle = '#6B5C49';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(118, GROUND_Y - 24, 154, 24);
  }

  private drawTrebuchet(ctx: CanvasRenderingContext2D): void {
    const baseX = 195;
    const baseY = GROUND_Y - 24;
    const pivotX = baseX + 8;
    const pivotY = baseY - 56;

    ctx.save();

    // A-frame heavy timber trestle
    ctx.strokeStyle = '#5D4029';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(baseX - 42, baseY);
    ctx.lineTo(pivotX, pivotY);
    ctx.lineTo(baseX + 46, baseY);
    ctx.stroke();

    // Cross-brace & iron plates
    ctx.strokeStyle = '#795538';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(baseX - 26, baseY - 24);
    ctx.lineTo(baseX + 30, baseY - 24);
    ctx.stroke();

    // Throwing arm rotation driven by aim angle + launch swing recoil
    const aimRad = (this.angleDeg * Math.PI) / 180;
    const armAngle = -Math.PI * 0.72 + (aimRad - 0.5) * 0.4 + this.armRecoil * 1.65;

    ctx.save();
    ctx.translate(pivotX, pivotY);
    ctx.rotate(armAngle);

    // Main beam
    ctx.fillStyle = '#825B3B';
    ctx.fillRect(-26, -4.5, 96, 9);
    ctx.strokeStyle = '#3D2919';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-26, -4.5, 96, 9);

    // Heavy iron counterweight box at short end
    ctx.fillStyle = '#363E42';
    ctx.fillRect(-38, -12, 22, 24);
    ctx.strokeStyle = '#B9A47A';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(-38, -12, 22, 24);

    // Sling cup at long end
    ctx.fillStyle = '#4B3624';
    ctx.beginPath();
    ctx.arc(70, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Iron axle hub
    ctx.fillStyle = '#B9A47A';
    ctx.beginPath();
    ctx.arc(pivotX, pivotY, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1E2427';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Loaded projectile resting at launch origin when ready
    if (this.ammo[this.selectedProjectile] > 0 && this.armRecoil < 0.25 && !this.finished) {
      const spec = PROJECTILES[this.selectedProjectile];
      this.drawProjectileOrb(ctx, LAUNCH_ORIGIN_X, LAUNCH_ORIGIN_Y, spec.radius * 0.92, this.selectedProjectile);

      // Subtle aim vector arrow
      const rad = (this.angleDeg * Math.PI) / 180;
      const len = 36 + (this.powerPercent / 100) * 44;
      const tipX = LAUNCH_ORIGIN_X + Math.cos(rad) * len;
      const tipY = LAUNCH_ORIGIN_Y - Math.sin(rad) * len;
      ctx.strokeStyle = 'rgba(240, 243, 237, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(LAUNCH_ORIGIN_X, LAUNCH_ORIGIN_Y);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawTrajectoryArc(ctx: CanvasRenderingContext2D): void {
    const pts = this.computeTrajectoryPoints();
    const spec = PROJECTILES[this.selectedProjectile];
    ctx.save();
    pts.forEach((pt, idx) => {
      const fade = Math.max(0.08, 1 - idx / pts.length);
      ctx.fillStyle = spec.accentHex;
      ctx.globalAlpha = fade * 0.72;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, Math.max(1.8, 3.6 - idx * 0.06), 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  private drawCastleBlocks(ctx: CanvasRenderingContext2D, now: number): void {
    for (const body of this.castleBodies) {
      const meta = this.blockMetaMap.get(body.id);
      if (!meta || meta.destroyed) continue;
      const spec = MATERIALS[meta.material];
      const hpRatio = meta.hp / meta.maxHp;

      ctx.save();
      ctx.translate(body.position.x, body.position.y);
      ctx.rotate(body.angle);

      let fill = spec.colors.base;
      if (hpRatio < 0.38) fill = spec.colors.critical;
      else if (hpRatio < 0.72) fill = spec.colors.damaged;

      if (meta.hitFlashUntil > now) {
        fill = '#E8EFE9';
      }

      if (meta.shape === 'roof') {
        // Pitched medieval roof triangle
        ctx.beginPath();
        ctx.moveTo(-meta.w / 2, meta.h / 3);
        ctx.lineTo(meta.w / 2, meta.h / 3);
        ctx.lineTo(0, (-2 * meta.h) / 3);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.strokeStyle = spec.colors.mortar;
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Slate shingle rows
        ctx.strokeStyle = 'rgba(240, 243, 237, 0.16)';
        ctx.lineWidth = 1;
        for (let r = -1; r <= 1; r++) {
          const ry = r * (meta.h * 0.22);
          const halfSpan = ((ry + (2 * meta.h) / 3) / meta.h) * (meta.w / 2);
          ctx.beginPath();
          ctx.moveTo(-halfSpan * 0.85, ry);
          ctx.lineTo(halfSpan * 0.85, ry);
          ctx.stroke();
        }
      } else {
        const hw = meta.w / 2;
        const hh = meta.h / 2;

        ctx.fillStyle = fill;
        ctx.fillRect(-hw, -hh, meta.w, meta.h);

        // Top bevel highlight
        ctx.fillStyle = spec.colors.highlight;
        ctx.globalAlpha = 0.28;
        ctx.fillRect(-hw + 1, -hh + 1, meta.w - 2, Math.min(4, meta.h * 0.22));
        ctx.globalAlpha = 1;

        // Material-specific architectural detailing
        if (meta.material === 'stone' || meta.material === 'limestone' || meta.material === 'reinforced_stone') {
          ctx.strokeStyle = spec.colors.mortar;
          ctx.lineWidth = 1;
          const rows = Math.max(1, Math.floor(meta.h / 20));
          for (let r = 1; r < rows; r++) {
            const ry = -hh + (meta.h / rows) * r;
            ctx.beginPath();
            ctx.moveTo(-hw, ry);
            ctx.lineTo(hw, ry);
            ctx.stroke();
          }
          if (meta.w > 34) {
            ctx.beginPath();
            ctx.moveTo(0, -hh);
            ctx.lineTo(0, hh);
            ctx.stroke();
          }
        } else if (meta.material === 'brick') {
          ctx.strokeStyle = spec.colors.mortar;
          ctx.lineWidth = 1;
          for (let y = -hh + 8; y < hh; y += 8) {
            ctx.beginPath();
            ctx.moveTo(-hw, y);
            ctx.lineTo(hw, y);
            ctx.stroke();
          }
        } else if (meta.material === 'wood') {
          ctx.strokeStyle = 'rgba(40, 24, 12, 0.35)';
          ctx.lineWidth = 1;
          if (meta.w > meta.h) {
            ctx.beginPath();
            ctx.moveTo(-hw + 3, 0);
            ctx.lineTo(hw - 3, 0);
            ctx.stroke();
          } else {
            ctx.beginPath();
            ctx.moveTo(0, -hh + 3);
            ctx.lineTo(0, hh - 3);
            ctx.stroke();
          }
        } else if (meta.material === 'iron') {
          // Forged iron rivets
          ctx.fillStyle = '#8FA1AA';
          const rx = hw - 5;
          const ry = hh - 5;
          [
            [-rx, -ry],
            [rx, -ry],
            [-rx, ry],
            [rx, ry],
          ].forEach(([px, py]) => {
            ctx.beginPath();
            ctx.arc(px, py, 1.8, 0, Math.PI * 2);
            ctx.fill();
          });
        }

        // Frosted brittle glaze
        if (meta.frosted) {
          ctx.fillStyle = 'rgba(159, 216, 236, 0.26)';
          ctx.fillRect(-hw, -hh, meta.w, meta.h);
        }

        // Burning ember overlay
        if (meta.burningUntil > now) {
          ctx.fillStyle = 'rgba(224, 122, 63, 0.32)';
          ctx.fillRect(-hw, -hh, meta.w, meta.h);
        }

        // Progressive structural crack fractures
        if (hpRatio < 0.72) {
          ctx.strokeStyle = '#0B120E';
          ctx.lineWidth = hpRatio < 0.38 ? 1.8 : 1.1;
          ctx.beginPath();
          ctx.moveTo(-hw * 0.45, -hh * 0.6);
          ctx.lineTo(0, -hh * 0.1);
          ctx.lineTo(hw * 0.35, hh * 0.45);
          if (hpRatio < 0.38) {
            ctx.moveTo(hw * 0.4, -hh * 0.4);
            ctx.lineTo(-hw * 0.1, hh * 0.1);
            ctx.lineTo(-hw * 0.5, hh * 0.65);
          }
          ctx.stroke();
        }

        ctx.strokeStyle = spec.colors.mortar;
        ctx.lineWidth = 1.3;
        ctx.strokeRect(-hw, -hh, meta.w, meta.h);
      }

      ctx.restore();
    }
  }

  private drawProjectiles(ctx: CanvasRenderingContext2D): void {
    for (const proj of this.activeProjectiles) {
      const meta = this.projMetaMap.get(proj.id);
      if (!meta) continue;
      const spec = PROJECTILES[meta.projectileId];

      // Motion trail
      if (meta.trail.length > 2) {
        ctx.save();
        ctx.strokeStyle = spec.trailColor;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        meta.trail.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.stroke();
        ctx.restore();
      }

      this.drawProjectileOrb(ctx, proj.position.x, proj.position.y, spec.radius, meta.projectileId);
    }
  }

  private drawProjectileOrb(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    radius: number,
    id: ProjectileId,
  ): void {
    const spec = PROJECTILES[id];
    ctx.save();
    ctx.translate(x, y);

    const grad = ctx.createRadialGradient(-radius * 0.3, -radius * 0.3, 2, 0, 0, radius);
    grad.addColorStop(0, spec.colorRim);
    grad.addColorStop(1, spec.colorPrimary);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(7, 21, 16, 0.7)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Subtle visual band for reinforced stone
    if (id === 'reinforced_stone') {
      ctx.strokeStyle = '#B9A47A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-radius * 0.85, 0);
      ctx.lineTo(radius * 0.85, 0);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawParticles(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    for (const p of this.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.fillStyle = p.color;
      if (p.shape === 'chunk') {
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.78);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  private drawFloatingScores(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.font = '600 13px Manrope, sans-serif';
    ctx.textAlign = 'center';
    for (const f of this.floatingScores) {
      ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.restore();
  }

  public destroy(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.rafId);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('pointerup', this.handlePointerUp);
    this.canvas.removeEventListener('pointercancel', this.handlePointerUp);
    Matter.Events.off(this.engine, 'collisionStart');
    Matter.World.clear(this.world, false);
    Matter.Engine.clear(this.engine);
  }
}
