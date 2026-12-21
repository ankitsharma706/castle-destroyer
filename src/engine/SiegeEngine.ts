import Matter from 'matter-js';
import { getChapterBackdrop } from '../assets/manifest';
import { soundEngine } from '../audio/soundEngine';
import { ChapterDefinition } from '../data/chapters';
import { LAUNCHERS, LauncherId } from '../data/launchers';
import { MATERIALS, MaterialId } from '../data/materials';
import { PROJECTILES, PROJECTILE_ORDER, ProjectileId } from '../data/projectiles';
import {
  COLLISION_DAMAGE_CONFIG,
  calculateCollisionDamage,
} from '../game/physics/collisionDamage';
import {
  buildCastleAssembly,
  DecorativeBanner,
} from '../game/structures/castleFactory';
import {
  DamageStage,
  getDamageStage,
  WallComponentState,
} from '../game/structures/wallFactory';
import { DestructionManager } from '../game/destruction/destructionManager';
import { ScoreManager } from '../game/scoring/scoreManager';
import {
  evaluateChapterObjectives,
  ObjectiveStatusItem,
} from '../game/progression/chapterObjectives';
import { PlayerSettings } from '../store/useGameStore';

export const WORLD_WIDTH = 1280;
export const WORLD_HEIGHT = 720;
export const GROUND_Y = 636;
export const LAUNCH_ORIGIN_X = 212;
export const LAUNCH_ORIGIN_Y = GROUND_Y - 86;
export const CASTLE_ANCHOR_X = 885;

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
  shape: 'chunk' | 'splinter' | 'dust' | 'spark' | 'frost';
}

interface FloatingScore {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  major?: boolean;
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
  requiredScore: number;
  destructionPercent: number;
  requiredDestructionPercent: number;
  structuralDamagePercent: number;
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
  wallsDestroyed: number;
  towersDestroyed: number;
  allObjectivesMet: boolean;
  objectives: ObjectiveStatusItem[];
  isPaused: boolean;
  isFinished: boolean;
  activeFlight: boolean;
}

export interface SiegeCompletionPayload {
  victory: boolean;
  score: number;
  gameplayScore: number;
  completionBonus: number;
  unusedProjectileBonus: number;
  requiredScore: number;
  stars: 0 | 1 | 2 | 3;
  destructionPercent: number;
  requiredDestructionPercent: number;
  projectilesUsed: number;
  remainingProjectiles: number;
  totalProjectilesAvailable: number;
  chainReactions: number;
  wallsDestroyed: number;
  towersDestroyed: number;
  gatesDestroyed: number;
  completionSeconds: number;
  objectives: ObjectiveStatusItem[];
  incompleteReasons: string[];
  materialsDestroyed: Record<string, number>;
  projectilesFiredByType: Record<string, number>;
}

function readCssVar(name: string, fallback: string): string {
  if (typeof window === 'undefined' || !document?.documentElement) return fallback;
  const val = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return val || fallback;
}

interface CanvasThemeColors {
  bg: string;
  bgTop: string;
  bgBottom: string;
  panel: string;
  panelBorder: string;
  text: string;
  textMuted: string;
  accent: string;
  accentHover: string;
  accent2: string;
  accent2Ink: string;
  danger: string;
}

function getCanvasTheme(): CanvasThemeColors {
  return {
    bg: readCssVar('--bg', '#F3E9D2'),
    bgTop: readCssVar('--bg-top', '#F8F0DC'),
    bgBottom: readCssVar('--bg-bottom', '#E3D0A5'),
    panel: readCssVar('--panel', '#E8D9B5'),
    panelBorder: readCssVar('--panel-border', '#C8923A'),
    text: readCssVar('--text', '#2B1D14'),
    textMuted: readCssVar('--text-muted', '#6B5440'),
    accent: readCssVar('--accent', '#B3282D'),
    accentHover: readCssVar('--accent-hover', '#8E1F23'),
    accent2: readCssVar('--accent-2', '#C8923A'),
    accent2Ink: readCssVar('--accent-2-ink', '#7D5214'),
    danger: readCssVar('--danger', '#D9532B'),
  };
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
  private componentMap = new Map<number, WallComponentState>();
  private banners: DecorativeBanner[] = [];
  private projMetaMap = new Map<number, ProjectileMetadata>();
  private destructionManager!: DestructionManager;
  private scoreManager = new ScoreManager();

  private particles: Particle[] = [];
  private floatingScores: FloatingScore[] = [];
  private ambientMotes: AmbientMote[] = [];

  private bgImage: HTMLImageElement | null = null;
  private bgReady = false;
  private bgCropY = 0.5;
  private bgBrightness = 0.96;
  private bgContrast = 1.04;
  private bgSaturate = 0.88;
  private bgOpacity = 0.46;
  private bgVeilTop = 'rgba(248, 240, 220, 0.48)';
  private bgVeilMid = 'rgba(243, 233, 210, 0.34)';
  private bgVeilBottom = 'rgba(227, 208, 165, 0.68)';
  private theme: CanvasThemeColors = getCanvasTheme();
  private backdropOverride?: string;
  private launcherId: LauncherId = 'siege_carriage';

  // Timing & simulation loop
  private rafId = 0;
  private lastTimestamp = 0;
  private accumulator = 0;
  private elapsedSeconds = 0;
  private startedAtMs = 0;
  private paused = false;
  private finished = false;
  private destroyed = false;

  // Game feel & targeting state
  private hitstopMs = 0;
  private slowMoRemainingMs = 0;
  private shakeIntensity = 0;
  private armRecoil = 0;
  private lightningAlpha = 0;
  private hoveredBodyId: number | null = null;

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

  // Timing & collision anti-spam
  private lastShotTimeMs = 0;
  private lastDamageTimeMs = 0;
  private settleTimerSec = 0;
  private pairCooldowns = new Map<string, number>();

  // Viewport transform for pointer mapping
  private viewScale = 1;
  private viewOffsetX = 0;
  private viewOffsetY = 0;
  private resizeObserver: ResizeObserver | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    chapter: ChapterDefinition,
    settings: PlayerSettings,
    onHudUpdate: (snapshot: SiegeHudSnapshot) => void,
    onComplete: (result: SiegeCompletionPayload) => void,
    backdropOverride?: string,
    launcherId: LauncherId = 'siege_carriage',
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
    this.launcherId = launcherId;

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
    this.bgBrightness = Math.max(0.92, (spec.brightness ?? 0.85) + 0.1);
    this.bgContrast = spec.contrast ?? 1.04;
    this.bgSaturate = Math.min(0.92, spec.saturate ?? 0.88);
    this.bgOpacity = Math.min(0.52, (spec.canvasOpacity ?? 0.64) * 0.75);
    this.bgVeilTop = spec.veilTop ?? 'rgba(248, 240, 220, 0.48)';
    this.bgVeilMid = spec.veilMid ?? 'rgba(243, 233, 210, 0.34)';
    this.bgVeilBottom = spec.veilBottom ?? 'rgba(227, 208, 165, 0.68)';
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
          ? 34
          : 50;
    this.ambientMotes = [];
    for (let i = 0; i < count; i++) {
      const isStorm = this.chapter.dynastyId === 'shadow';
      this.ambientMotes.push({
        x: Math.random() * WORLD_WIDTH,
        y: Math.random() * GROUND_Y,
        vx: isStorm ? -6.5 - Math.random() * 3.5 : 0.3 + Math.random() * 0.6,
        vy: isStorm ? 14 + Math.random() * 7 : -0.15 + Math.random() * 0.4,
        size: isStorm ? 1.5 : 1.5 + Math.random() * 2.2,
        alpha: 0.2 + Math.random() * 0.4,
      });
    }
  }

  private buildArena(): void {
    const ground = Matter.Bodies.rectangle(WORLD_WIDTH / 2, GROUND_Y + 45, WORLD_WIDTH + 600, 90, {
      isStatic: true,
      friction: 0.92,
      restitution: 0.08,
      label: 'ground',
    });

    const embankment = Matter.Bodies.rectangle(195, GROUND_Y - 12, 160, 24, {
      isStatic: true,
      friction: 0.85,
      label: 'embankment',
    });

    const farWall = Matter.Bodies.rectangle(WORLD_WIDTH + 180, WORLD_HEIGHT / 2, 100, WORLD_HEIGHT * 2, {
      isStatic: true,
      label: 'far_boundary',
    });

    Matter.World.add(this.world, [ground, embankment, farWall]);

    const assembly = buildCastleAssembly(
      this.chapter.id,
      this.chapter.blocks,
      this.engine,
      CASTLE_ANCHOR_X,
      GROUND_Y,
    );

    this.castleBodies = assembly.bodies;
    this.componentMap = assembly.componentsByBodyId;
    this.banners = assembly.banners;
    this.destructionManager = new DestructionManager(this.castleBodies, this.componentMap);
  }

  private bindCollisions(): void {
    Matter.Events.on(this.engine, 'collisionStart', (event) => {
      // Zero pre-launch contact damage so structures stay 100% intact before player fires
      if (this.projectilesUsed === 0 || this.finished) return;

      const now = performance.now();

      for (const pair of event.pairs) {
        const bodyA = pair.bodyA;
        const bodyB = pair.bodyB;
        const pairKey = bodyA.id < bodyB.id ? `${bodyA.id}-${bodyB.id}` : `${bodyB.id}-${bodyA.id}`;
        const lastPairHit = this.pairCooldowns.get(pairKey) ?? 0;

        if (now - lastPairHit < COLLISION_DAMAGE_CONFIG.pairCooldownMs) continue;

        const compA = this.componentMap.get(bodyA.id);
        const compB = this.componentMap.get(bodyB.id);
        const projA = this.projMetaMap.get(bodyA.id);
        const projB = this.projMetaMap.get(bodyB.id);

        if (projA && !projA.specialTriggered) {
          const velA = Matter.Body.getVelocity(bodyA);
          const velB = Matter.Body.getVelocity(bodyB);
          const speedA = Math.hypot(velA.x - velB.x, velA.y - velB.y);
          if (speedA > 3.0) {
            projA.specialTriggered = true;
            this.triggerProjectileSpecial(bodyA, projA);
          }
        }
        if (projB && !projB.specialTriggered) {
          const velA = Matter.Body.getVelocity(bodyA);
          const velB = Matter.Body.getVelocity(bodyB);
          const speedB = Math.hypot(velA.x - velB.x, velA.y - velB.y);
          if (speedB > 3.0) {
            projB.specialTriggered = true;
            this.triggerProjectileSpecial(bodyB, projB);
          }
        }

        const normal = pair.collision?.normal;
        let hitRegistered = false;

        // Snapshot pre-impact projectile velocity so shattering a block allows realistic punch-through momentum
        const preProjAVel = projA ? { ...Matter.Body.getVelocity(bodyA) } : null;
        const preProjBVel = projB ? { ...Matter.Body.getVelocity(bodyB) } : null;

        if (compA && !compA.destroyed) {
          const res = calculateCollisionDamage({
            bodyA,
            bodyB,
            normal,
            projectileId: projB?.projectileId,
            targetResistance: compA.damageResistance,
            targetMaterial: compA.material,
            frosted: compA.frostedUntil > now,
          });
          if (res.netDamage > 0) {
            hitRegistered = true;
            const damageAmt = this.applyToppleAndFrostBoost(bodyA, compA, res.netDamage, now, !projB);
            this.recordBlockDamage(bodyA, compA, damageAmt, !projB, now);
            if (compA.destroyed && projB && preProjBVel && projB.projectileId !== 'elastic_sphere') {
              const carry = projB.projectileId === 'heavy_iron' || projB.projectileId === 'reinforced_stone' ? 0.88 : 0.82;
              Matter.Body.setVelocity(bodyB, { x: preProjBVel.x * carry, y: preProjBVel.y * carry });
            }
          }
        }

        if (compB && !compB.destroyed) {
          const res = calculateCollisionDamage({
            bodyA,
            bodyB,
            normal,
            projectileId: projA?.projectileId,
            targetResistance: compB.damageResistance,
            targetMaterial: compB.material,
            frosted: compB.frostedUntil > now,
          });
          if (res.netDamage > 0) {
            hitRegistered = true;
            const damageAmt = this.applyToppleAndFrostBoost(bodyB, compB, res.netDamage, now, !projA);
            this.recordBlockDamage(bodyB, compB, damageAmt, !projA, now);
            if (compB.destroyed && projA && preProjAVel && projA.projectileId !== 'elastic_sphere') {
              const carry = projA.projectileId === 'heavy_iron' || projA.projectileId === 'reinforced_stone' ? 0.88 : 0.82;
              Matter.Body.setVelocity(bodyA, { x: preProjAVel.x * carry, y: preProjAVel.y * carry });
            }
          }
        }

        if (hitRegistered) {
          this.pairCooldowns.set(pairKey, now);
        }
      }
    });
  }

  private applyToppleAndFrostBoost(
    body: Matter.Body,
    comp: WallComponentState,
    baseDamage: number,
    now: number,
    isSecondary: boolean,
  ): number {
    let mult = 1.0;
    if (comp.frostedUntil > now) {
      mult *= 2.0;
    }
    let dmg = baseDamage * mult;
    if (isSecondary) {
      const dispY = body.position.y - comp.initialY;
      const tilt = Math.abs(body.angle);
      if (dispY > 34 || tilt > 0.42) {
        // Catastrophic structural shear when an unsupported wall/tower topples or falls from height
        const collapseShare = Math.min(0.95, 0.46 + Math.max(0, dispY) / 150 + tilt * 0.42);
        dmg = Math.max(dmg * 1.8, comp.maxHp * collapseShare);
      }
    }
    return Math.min(COLLISION_DAMAGE_CONFIG.maxSingleHitDamage, dmg);
  }

  private triggerProjectileSpecial(body: Matter.Body, meta: ProjectileMetadata): void {
    const now = performance.now();
    const { x, y } = body.position;

    if (meta.projectileId === 'fire_orb') {
      soundEngine.playSpecialEffect('fire');
      this.spawnBurst(x, y, '#D88D55', 22, 'spark');
      this.shakeIntensity = Math.max(this.shakeIntensity, 7.5);

      const radius = 170;
      for (const block of this.castleBodies) {
        const comp = this.componentMap.get(block.id);
        if (!comp || comp.destroyed) continue;
        const dist = Math.hypot(block.position.x - x, block.position.y - y);
        if (dist <= radius) {
          const falloff = 1 - dist / radius;
          const mat = MATERIALS[comp.material];
          if (mat.flammable) {
            comp.burningUntil = now + 4200;
            this.damageDirectly(block, comp, 260 * falloff, false, now);
          } else {
            this.damageDirectly(block, comp, 195 * falloff, false, now);
          }
          const angle = Math.atan2(block.position.y - y, block.position.x - x);
          Matter.Body.applyForce(block, block.position, {
            x: Math.cos(angle) * 0.048 * falloff,
            y: Math.sin(angle) * 0.048 * falloff,
          });
        }
      }
    } else if (meta.projectileId === 'frost_orb') {
      soundEngine.playSpecialEffect('frost');
      this.spawnBurst(x, y, '#9FD8EC', 26, 'frost');
      this.shakeIntensity = Math.max(this.shakeIntensity, 7);

      const radius = 210;
      for (const block of this.castleBodies) {
        const comp = this.componentMap.get(block.id);
        if (!comp || comp.destroyed) continue;
        const dist = Math.hypot(block.position.x - x, block.position.y - y);
        if (dist <= radius) {
          const falloff = 1 - dist / radius;
          const mat = MATERIALS[comp.material];
          comp.frostedUntil = now + 14000;
          const burstDmg = mat.cryoVulnerable ? 640 * falloff : 280 * falloff;
          this.damageDirectly(block, comp, burstDmg, false, now);
        }
      }
    }
  }

  private recordBlockDamage(
    body: Matter.Body,
    comp: WallComponentState,
    netDamage: number,
    isSecondaryCollision: boolean,
    now: number,
  ): void {
    this.lastDamageTimeMs = now;
    comp.hitFlashUntil = now + 90;
    comp.lastDamagedAt = now;

    const normalizedImpact = Math.min(1, netDamage / 160);
    soundEngine.playImpact(comp.material, normalizedImpact);

    if (normalizedImpact > 0.55) {
      this.hitstopMs = Math.max(this.hitstopMs, 36);
      this.shakeIntensity = Math.max(this.shakeIntensity, normalizedImpact * 9);
    }

    // Spawn minor chips when transitioning into deep or critical damage
    const prevStage = getDamageStage(comp.hp, comp.maxHp);
    this.damageDirectly(body, comp, netDamage, isSecondaryCollision, now);
    const nextStage = getDamageStage(comp.hp, comp.maxHp);

    if (!comp.destroyed && nextStage !== prevStage && (nextStage === 'deep' || nextStage === 'critical')) {
      const mat = MATERIALS[comp.material];
      this.spawnBurst(
        body.position.x,
        body.position.y,
        mat.colors.debris,
        4,
        comp.material === 'wood' ? 'splinter' : 'chunk',
      );
    }
  }

  private damageDirectly(
    body: Matter.Body,
    comp: WallComponentState,
    amount: number,
    isChainCandidate: boolean,
    now: number,
  ): void {
    if (comp.destroyed) return;
    comp.lastDamagedAt = now;
    comp.hp = Math.max(0, comp.hp - amount);
    if (comp.hp <= 0) {
      this.destroyBlock(body, comp, isChainCandidate);
    }
  }

  private destroyBlock(
    body: Matter.Body,
    comp: WallComponentState,
    isChainCandidate: boolean,
  ): void {
    if (comp.destroyed) return;
    comp.destroyed = true;
    comp.hp = 0;

    const now = performance.now();
    // Allow sufficient time for Fire Orb sustained burns & cascading collapses to count cleanly
    const isChain = isChainCandidate && now - this.lastShotTimeMs < 6500;
    const award = this.scoreManager.awardComponentDestruction(comp, isChain);

    const mat = MATERIALS[comp.material];
    this.materialsDestroyed[comp.material] = (this.materialsDestroyed[comp.material] ?? 0) + 1;

    const isMajor =
      comp.role === 'main_tower' ||
      comp.role === 'tower' ||
      comp.role === 'gate' ||
      comp.material === 'basalt' ||
      comp.material === 'obsidian';

    soundEngine.playBlockBreak(comp.material, isMajor);

    if (isMajor && !this.settings.reducedMotion) {
      this.slowMoRemainingMs = Math.max(this.slowMoRemainingMs, 380);
      this.shakeIntensity = Math.max(this.shakeIntensity, 10);
    } else {
      this.shakeIntensity = Math.max(this.shakeIntensity, 4.2);
    }

    const fragmentShape: Particle['shape'] = comp.material === 'wood' ? 'splinter' : 'chunk';
    this.spawnBurst(body.position.x, body.position.y, mat.colors.debris, isMajor ? 16 : 10, fragmentShape);
    this.spawnBurst(body.position.x, body.position.y, 'rgba(107, 84, 64, 0.46)', isMajor ? 9 : 5, 'dust');

    if (award) {
      this.floatingScores.push({
        x: body.position.x,
        y: body.position.y - 14,
        text: award.label,
        color: award.isChainReaction ? this.theme.danger : award.isMajorCallout ? this.theme.accent : this.theme.text,
        life: award.isMajorCallout ? 1.45 : 1.15,
        maxLife: award.isMajorCallout ? 1.45 : 1.15,
        major: award.isMajorCallout,
      });
    }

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
    const scale =
      this.settings.graphicsQuality === 'low'
        ? 0.45
        : this.settings.graphicsQuality === 'medium'
          ? 0.75
          : 1;
    const finalCount = Math.max(2, Math.round(count * scale));

    for (let i = 0; i < finalCount; i++) {
      if (this.particles.length > 240) {
        this.particles.shift();
      }
      const angle = Math.random() * Math.PI * 2;
      const speed =
        shape === 'dust'
          ? 0.5 + Math.random() * 2.0
          : shape === 'spark'
            ? 2.2 + Math.random() * 5.2
            : 1.4 + Math.random() * 4.4;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 18,
        y: y + (Math.random() - 0.5) * 18,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (shape === 'dust' ? 0.7 : 2.0),
        size:
          shape === 'dust'
            ? 10 + Math.random() * 14
            : shape === 'splinter'
              ? 6 + Math.random() * 7
              : shape === 'chunk'
                ? 4 + Math.random() * 6
                : 2.5 + Math.random() * 4,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.25,
        life: shape === 'dust' ? 0.9 : 0.75 + Math.random() * 0.45,
        maxLife: shape === 'dust' ? 0.9 : 1.1,
        color,
        shape,
      });
    }
  }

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

  public setLauncher(launcherId: LauncherId): void {
    if (this.projectilesUsed > 0 || this.finished) return;
    this.launcherId = launcherId;
    this.emitHud();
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
    return performance.now() - this.lastShotTimeMs > 900;
  }

  private computeLaunchVelocity(projId: ProjectileId): { vx: number; vy: number } {
    const spec = PROJECTILES[projId];
    const launcherSpec = LAUNCHERS[this.launcherId];
    const rad = (this.angleDeg * Math.PI) / 180;
    const baseSpeed = 9.8 + (this.powerPercent / 100) * 19.2;
    const speed = baseSpeed * spec.powerMultiplier * launcherSpec.velocityMultiplier;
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
    if (this.launcherId === 'siege_carriage') {
      this.spawnBurst(LAUNCH_ORIGIN_X + 12, LAUNCH_ORIGIN_Y - 4, this.theme.danger, 10, 'spark');
      this.spawnBurst(LAUNCH_ORIGIN_X + 10, LAUNCH_ORIGIN_Y - 4, 'rgba(107, 84, 64, 0.52)', 10, 'dust');
    } else {
      this.spawnBurst(LAUNCH_ORIGIN_X, LAUNCH_ORIGIN_Y, 'rgba(107, 84, 64, 0.48)', 8, 'dust');
    }

    if (this.ammo[projId] <= 0) {
      const nextAvailable = PROJECTILE_ORDER.find((id) => this.ammo[id] > 0);
      if (nextAvailable) {
        this.selectedProjectile = nextAvailable;
      }
    }

    this.emitHud();
    return true;
  }

  private evaluateProgress() {
    const metrics = this.destructionManager.getMetrics();
    const totalRemaining = Object.values(this.ammo).reduce((a, b) => a + b, 0);
    const bothLayersBreached =
      this.destructionManager.isLayerBreached('outer') &&
      this.destructionManager.isLayerBreached('inner');

    const evaluation = evaluateChapterObjectives({
      requiredScore: this.chapter.requiredScore,
      requiredDestructionPercent: this.chapter.requiredDestructionPercent,
      advancedScoreTarget: this.chapter.advancedScoreTarget,
      starThresholds: this.chapter.starThresholds,
      specialObjectives: this.chapter.specialObjectives,
      gameplayScore: this.scoreManager.getGameplayScore(),
      metrics,
      chainReactions: this.scoreManager.getChainReactions(),
      remainingProjectiles: totalRemaining,
      bothLayersBreached,
    });

    return { metrics, evaluation, totalRemaining };
  }

  public concludeSiegeEarly(): void {
    if (this.finished) return;
    const { evaluation } = this.evaluateProgress();
    if (!evaluation.allMandatoryMet) return;
    this.finalizeChapter();
  }

  private finalizeChapter(): void {
    if (this.finished) return;
    this.finished = true;

    const { metrics, evaluation, totalRemaining } = this.evaluateProgress();
    const victory = evaluation.allMandatoryMet;
    const gameplayScore = this.scoreManager.getGameplayScore();

    let completionBonus = 0;
    let unusedProjectileBonus = 0;
    let finalScore = gameplayScore;

    if (victory) {
      const bonuses = this.scoreManager.finalizeVictoryBonuses(totalRemaining);
      completionBonus = bonuses.completionBonus;
      unusedProjectileBonus = bonuses.unusedProjectileBonus;
      finalScore = bonuses.totalScore;
    }

    soundEngine.playOutcome(victory);
    this.emitHud();

    this.onComplete({
      victory,
      score: finalScore,
      gameplayScore,
      completionBonus,
      unusedProjectileBonus,
      requiredScore: this.chapter.requiredScore,
      stars: evaluation.stars,
      destructionPercent: metrics.destructionPercent,
      requiredDestructionPercent: this.chapter.requiredDestructionPercent,
      projectilesUsed: this.projectilesUsed,
      remainingProjectiles: totalRemaining,
      totalProjectilesAvailable: this.totalAmmoInitial,
      chainReactions: this.scoreManager.getChainReactions(),
      wallsDestroyed: metrics.wallsDestroyed,
      towersDestroyed: metrics.towersDestroyed,
      gatesDestroyed: metrics.gatesDestroyed,
      completionSeconds: Math.max(1, this.elapsedSeconds),
      objectives: evaluation.objectives,
      incompleteReasons: evaluation.incompleteReasons,
      materialsDestroyed: { ...this.materialsDestroyed },
      projectilesFiredByType: { ...this.projectilesFiredByType },
    });
  }

  private emitHud(): void {
    const { metrics, evaluation, totalRemaining } = this.evaluateProgress();
    const activeFlight = this.activeProjectiles.some((p) => {
      const speed = Math.hypot(p.velocity.x, p.velocity.y);
      return speed > 0.6 && p.position.x < WORLD_WIDTH + 60 && p.position.y < WORLD_HEIGHT + 40;
    });

    this.onHudUpdate({
      score: this.scoreManager.getTotalScore(),
      requiredScore: this.chapter.requiredScore,
      destructionPercent: metrics.destructionPercent,
      requiredDestructionPercent: this.chapter.requiredDestructionPercent,
      structuralDamagePercent: metrics.structuralDamagePercent,
      ammoRemaining: { ...this.ammo },
      totalAmmoRemaining: totalRemaining,
      selectedProjectile: this.selectedProjectile,
      angleDeg: Math.round(this.angleDeg),
      powerPercent: Math.round(this.powerPercent),
      canFire: this.canFireNow(),
      hasFiredFirstShot: this.projectilesUsed > 0,
      projectilesUsed: this.projectilesUsed,
      chainReactions: this.scoreManager.getChainReactions(),
      blocksRemaining: metrics.componentsTotal - metrics.componentsDestroyed,
      blocksTotal: metrics.componentsTotal,
      wallsDestroyed: metrics.wallsDestroyed,
      towersDestroyed: metrics.towersDestroyed,
      allObjectivesMet: evaluation.allMandatoryMet,
      objectives: evaluation.objectives,
      isPaused: this.paused,
      isFinished: this.finished,
      activeFlight,
    });
  }

  private clientToWorld(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    return {
      x: (px - this.viewOffsetX) / this.viewScale,
      y: (py - this.viewOffsetY) / this.viewScale,
    };
  }

  private updateHoveredBlock(wx: number, wy: number): void {
    let foundId: number | null = null;
    for (const body of this.castleBodies) {
      const comp = this.componentMap.get(body.id);
      if (!comp || comp.destroyed) continue;
      if (Matter.Bounds.contains(body.bounds, { x: wx, y: wy }) && Matter.Vertices.contains(body.vertices, { x: wx, y: wy })) {
        foundId = body.id;
        break;
      }
    }
    this.hoveredBodyId = foundId;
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
    const pt = this.clientToWorld(e.clientX, e.clientY);
    this.updateHoveredBlock(pt.x, pt.y);
    if (!this.isDraggingAim) return;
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
    if (typeof ResizeObserver !== 'undefined' && this.canvas.parentElement) {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.canvas.parentElement);
    }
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

      if (!this.paused && !this.finished) {
        this.stepSimulation(clampedDt, now);
      }
      this.render(now);
      if (!this.finished && !this.destroyed) {
        this.rafId = requestAnimationFrame(tick);
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private stepSimulation(dt: number, now: number): void {
    this.elapsedSeconds += dt;

    if (this.hitstopMs > 0) {
      this.hitstopMs = Math.max(0, this.hitstopMs - dt * 1000);
      return;
    }

    let timeScale = 1;
    if (this.slowMoRemainingMs > 0) {
      this.slowMoRemainingMs = Math.max(0, this.slowMoRemainingMs - dt * 1000);
      timeScale = 0.52;
    }

    const fixedStep = 1 / 60;
    this.accumulator += dt * timeScale;

    while (this.accumulator >= fixedStep) {
      for (let sub = 0; sub < 2; sub++) {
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

    if (this.armRecoil > 0) {
      const decay = LAUNCHERS[this.launcherId].recoilDecayRate;
      this.armRecoil = Math.max(0, this.armRecoil - dt * decay);
    }

    if (this.shakeIntensity > 0) {
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 26);
    }

    if (this.chapter.dynastyId === 'shadow') {
      if (this.lightningAlpha > 0) {
        this.lightningAlpha = Math.max(0, this.lightningAlpha - dt * 2.4);
      } else if (Math.random() < dt * 0.08 && !this.settings.reducedMotion) {
        this.lightningAlpha = 0.36;
      }
    }

    // Update burning blocks & out-of-bounds structural components
    let hasActiveBurn = false;
    for (const block of this.castleBodies) {
      const comp = this.componentMap.get(block.id);
      if (!comp || comp.destroyed) continue;
      if (comp.burningUntil > now) {
        hasActiveBurn = true;
        this.lastDamageTimeMs = now;
        this.damageDirectly(block, comp, dt * 42, false, now);
        if (!comp.destroyed && Math.random() < 0.25) {
          this.spawnBurst(block.position.x, block.position.y - 6, '#DF8B4D', 1, 'spark');
        }
      }
      if (
        block.position.y > WORLD_HEIGHT + 90 ||
        block.position.x > WORLD_WIDTH + 160 ||
        block.position.x < -160
      ) {
        this.destroyBlock(block, comp, true);
      }
    }

    // Record projectile trails
    for (const proj of this.activeProjectiles) {
      const meta = this.projMetaMap.get(proj.id);
      if (!meta) continue;
      const lastPt = meta.trail[meta.trail.length - 1];
      if (!lastPt || Math.hypot(proj.position.x - lastPt.x, proj.position.y - lastPt.y) > 9) {
        meta.trail.push({ x: proj.position.x, y: proj.position.y });
        if (meta.trail.length > 32) meta.trail.shift();
      }
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx;
      p.y += p.vy;
      if (p.shape === 'chunk' || p.shape === 'splinter') {
        p.vy += 0.22;
        if (p.y > GROUND_Y - 2) {
          p.y = GROUND_Y - 2;
          p.vy *= -0.28;
          p.vx *= 0.65;
        }
      } else if (p.shape === 'dust') {
        p.vx *= 0.96;
        p.vy *= 0.96;
        p.size += dt * 7;
      }
      p.rotation += p.vRot;
    }

    // Update floating score indicators
    for (let i = this.floatingScores.length - 1; i >= 0; i--) {
      const f = this.floatingScores[i];
      f.life -= dt;
      f.y -= dt * 34;
      if (f.life <= 0) this.floatingScores.splice(i, 1);
    }

    // Update ambient weather motes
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

    // Evaluate completion/failure only after projectiles, burns, and structures settle
    if (!this.finished && this.projectilesUsed > 0) {
      const { metrics, evaluation, totalRemaining } = this.evaluateProgress();
      const kineticQuiet = this.isSceneSettled();

      if (evaluation.allMandatoryMet && metrics.destructionPercent >= 98 && kineticQuiet && !hasActiveBurn) {
        this.settleTimerSec += dt;
        if (this.settleTimerSec >= 1.2) {
          this.finalizeChapter();
        }
      } else if (totalRemaining === 0) {
        const timeSinceShot = (now - this.lastShotTimeMs) / 1000;
        const timeSinceDamage = (now - this.lastDamageTimeMs) / 1000;

        if (
          (kineticQuiet && !hasActiveBurn && timeSinceShot > 1.8 && timeSinceDamage > 1.1) ||
          (!hasActiveBurn && timeSinceShot > 8.5) ||
          timeSinceShot > 12.5
        ) {
          this.settleTimerSec += dt;
          if (this.settleTimerSec >= 0.9) {
            this.finalizeChapter();
          }
        } else {
          this.settleTimerSec = 0;
        }
      } else {
        this.settleTimerSec = 0;
      }
    }

    if (Math.floor(this.elapsedSeconds * 10) !== Math.floor((this.elapsedSeconds - dt) * 10)) {
      this.emitHud();
    }
  }

  private isSceneSettled(): boolean {
    for (const p of this.activeProjectiles) {
      if (
        p.position.x > -40 &&
        p.position.x < WORLD_WIDTH + 40 &&
        Math.hypot(p.velocity.x, p.velocity.y) > 0.7
      ) {
        return false;
      }
    }
    for (const b of this.castleBodies) {
      const comp = this.componentMap.get(b.id);
      if (comp && !comp.destroyed && Math.hypot(b.velocity.x, b.velocity.y) > 0.6) {
        return false;
      }
    }
    return true;
  }

  private computeTrajectoryPoints(): Array<{ x: number; y: number }> {
    const spec = PROJECTILES[this.selectedProjectile];
    const { vx: initVx, vy: initVy } = this.computeLaunchVelocity(this.selectedProjectile);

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

    // Full-bleed warm parchment sky & packed-earth ground outside the 1280x720 bounds
    const horizonY = this.viewOffsetY + GROUND_Y * this.viewScale;
    const skyFill = ctx.createLinearGradient(0, 0, 0, Math.max(1, horizonY));
    skyFill.addColorStop(0, this.theme.bgTop);
    skyFill.addColorStop(0.6, this.theme.bg);
    skyFill.addColorStop(1, this.theme.bgBottom);
    ctx.fillStyle = skyFill;
    ctx.fillRect(0, 0, rect.width, rect.height);
    ctx.fillStyle = '#7C5D39';
    ctx.fillRect(0, Math.max(0, horizonY), rect.width, Math.max(0, rect.height - horizonY));

    ctx.save();
    ctx.translate(this.viewOffsetX, this.viewOffsetY);
    ctx.scale(this.viewScale, this.viewScale);

    ctx.beginPath();
    ctx.rect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    ctx.clip();

    if (this.shakeIntensity > 0.1 && this.settings.cameraShake && !this.settings.reducedMotion) {
      const sx = (Math.random() - 0.5) * this.shakeIntensity;
      const sy = (Math.random() - 0.5) * this.shakeIntensity;
      ctx.translate(sx, sy);
    }

    this.drawEnvironment(ctx);
    this.drawGroundTerrain(ctx);
    this.drawLauncher(ctx, now);
    if (this.showTrajectory && this.ammo[this.selectedProjectile] > 0 && !this.finished) {
      this.drawTrajectoryArc(ctx);
    }
    this.drawCastleBlocks(ctx, now);
    this.drawDecorativeBanners(ctx);
    this.drawSelectiveHealthBars(ctx, now);
    this.drawProjectiles(ctx);
    this.drawParticles(ctx);
    this.drawFloatingScores(ctx);

    ctx.restore();
  }

  private drawEnvironment(ctx: CanvasRenderingContext2D): void {
    const palette =
      this.chapter.dynastyId === 'princess'
        ? { skyTop: this.theme.bgTop, skyBottom: this.theme.bgBottom }
        : this.chapter.dynastyId === 'dragon'
          ? { skyTop: '#F4EAD2', skyBottom: '#DCC597' }
          : this.chapter.dynastyId === 'river'
            ? { skyTop: '#F6EEDF', skyBottom: '#DECBA1' }
            : { skyTop: '#EBE0C8', skyBottom: '#D2BC92' };

    const skyGrad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    skyGrad.addColorStop(0, palette.skyTop);
    skyGrad.addColorStop(0.55, this.theme.bg);
    skyGrad.addColorStop(1, palette.skyBottom);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, WORLD_WIDTH, GROUND_Y);

    if (this.bgReady && this.bgImage) {
      ctx.save();
      ctx.globalAlpha = this.bgOpacity;
      if ('filter' in ctx) {
        ctx.filter = `brightness(${this.bgBrightness}) contrast(${this.bgContrast}) saturate(${this.bgSaturate})`;
      }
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

      const veil = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
      veil.addColorStop(0, this.bgVeilTop);
      veil.addColorStop(0.56, this.bgVeilMid);
      veil.addColorStop(1, this.bgVeilBottom);
      ctx.fillStyle = veil;
      ctx.fillRect(0, 0, WORLD_WIDTH, GROUND_Y);

      // Gentle warm parchment edge vignette keeps launcher & castle masonry crisp
      const sideVig = ctx.createRadialGradient(
        WORLD_WIDTH * 0.52,
        GROUND_Y * 0.48,
        WORLD_WIDTH * 0.18,
        WORLD_WIDTH * 0.52,
        GROUND_Y * 0.48,
        WORLD_WIDTH * 0.65,
      );
      sideVig.addColorStop(0, 'rgba(243, 233, 210, 0)');
      sideVig.addColorStop(1, 'rgba(227, 208, 165, 0.32)');
      ctx.fillStyle = sideVig;
      ctx.fillRect(0, 0, WORLD_WIDTH, GROUND_Y);
    }

    if (this.lightningAlpha > 0.01) {
      ctx.fillStyle = `rgba(255, 248, 232, ${this.lightningAlpha})`;
      ctx.fillRect(0, 0, WORLD_WIDTH, GROUND_Y);
    }

    const isStorm = this.chapter.dynastyId === 'shadow';
    ctx.save();
    for (const m of this.ambientMotes) {
      if (isStorm) {
        ctx.strokeStyle = `rgba(107, 84, 64, ${m.alpha * 0.55})`;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(m.x, m.y);
        ctx.lineTo(m.x + m.vx * 1.1, m.y + m.vy * 1.1);
        ctx.stroke();
      } else {
        ctx.fillStyle = `rgba(200, 146, 58, ${m.alpha * 0.52})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawGroundTerrain(ctx: CanvasRenderingContext2D): void {
    const groundTop =
      this.chapter.dynastyId === 'shadow'
        ? '#9C7E54'
        : this.chapter.dynastyId === 'dragon'
          ? '#AE8D5E'
          : '#BA9868';

    ctx.fillStyle = 'rgba(200, 146, 58, 0.28)';
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    ctx.quadraticCurveTo(320, GROUND_Y - 26, 620, GROUND_Y - 6);
    ctx.quadraticCurveTo(960, GROUND_Y - 30, WORLD_WIDTH, GROUND_Y - 12);
    ctx.lineTo(WORLD_WIDTH, GROUND_Y);
    ctx.closePath();
    ctx.fill();

    const grad = ctx.createLinearGradient(0, GROUND_Y, 0, WORLD_HEIGHT);
    grad.addColorStop(0, groundTop);
    grad.addColorStop(0.32, '#8F6D42');
    grad.addColorStop(1, '#7C5D39');
    ctx.fillStyle = grad;
    ctx.fillRect(0, GROUND_Y, WORLD_WIDTH, WORLD_HEIGHT - GROUND_Y);

    ctx.fillStyle = this.theme.panelBorder;
    ctx.fillRect(0, GROUND_Y, WORLD_WIDTH, 5);

    // Castle stone plinth foundation beneath the fortress
    ctx.fillStyle = '#6A543E';
    ctx.fillRect(CASTLE_ANCHOR_X - 220, GROUND_Y, 440, 14);
    ctx.strokeStyle = this.theme.panelBorder;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(CASTLE_ANCHOR_X - 220, GROUND_Y, 440, 14);

    // Left trebuchet timber & stone platform
    ctx.fillStyle = '#5D442C';
    ctx.fillRect(118, GROUND_Y - 24, 154, 24);
    ctx.strokeStyle = this.theme.panelBorder;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(118, GROUND_Y - 24, 154, 24);
  }

  private drawLauncher(ctx: CanvasRenderingContext2D, now: number): void {
    if (this.launcherId === 'siege_carriage') {
      this.drawSiegeCarriage(ctx, now);
    } else if (this.launcherId === 'torsion_catapult') {
      this.drawTorsionCatapult(ctx);
    } else {
      this.drawTrebuchet(ctx);
    }
  }

  /**
   * Renders the Iron War Carriage inspired by `/public/launcher.jpg`:
   * heavy timber/iron chassis, ember-spoked siege wheels, spiked A-frame gantry,
   * chains, crimson war banner, and elevating iron-banded barrel.
   */
  private drawSiegeCarriage(ctx: CanvasRenderingContext2D, now: number): void {
    const baseX = 195;
    const baseY = GROUND_Y - 24;
    const recoilShift = this.armRecoil * 14;
    const cx = baseX - recoilShift;

    ctx.save();

    // Rear crimson war banner pole & tattered pennant
    const poleX = cx - 48;
    const poleTop = baseY - 102;
    ctx.strokeStyle = '#3C3530';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(poleX, baseY - 24);
    ctx.lineTo(poleX, poleTop);
    ctx.stroke();

    const wave = Math.sin(now * 0.004) * 3;
    ctx.fillStyle = '#7C2B25';
    ctx.beginPath();
    ctx.moveTo(poleX, poleTop + 2);
    ctx.lineTo(poleX - 30, poleTop + 7 + wave);
    ctx.lineTo(poleX - 22, poleTop + 14 + wave * 0.6);
    ctx.lineTo(poleX - 32, poleTop + 21 + wave);
    ctx.lineTo(poleX, poleTop + 23);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#3F1613';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Heavy iron-rimmed carriage deck
    ctx.fillStyle = '#4B392B';
    ctx.fillRect(cx - 52, baseY - 30, 108, 13);
    ctx.strokeStyle = '#25292B';
    ctx.lineWidth = 2;
    ctx.strokeRect(cx - 52, baseY - 30, 108, 13);

    // Spiked A-frame timber & iron gantry
    ctx.strokeStyle = '#604530';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 34, baseY - 28);
    ctx.lineTo(cx - 10, baseY - 82);
    ctx.lineTo(cx + 26, baseY - 82);
    ctx.lineTo(cx + 42, baseY - 28);
    ctx.stroke();

    // Iron top cap & forward ram spikes on gantry
    ctx.fillStyle = '#2F363A';
    ctx.fillRect(cx - 16, baseY - 88, 48, 11);
    ctx.strokeStyle = '#6C7A82';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(cx - 16, baseY - 88, 48, 11);

    ctx.fillStyle = '#4E585E';
    ctx.beginPath();
    ctx.moveTo(cx + 32, baseY - 86);
    ctx.lineTo(cx + 44, baseY - 82);
    ctx.lineTo(cx + 32, baseY - 78);
    ctx.closePath();
    ctx.fill();

    // Elevating heavy iron-banded barrel / bombard
    const rad = (this.angleDeg * Math.PI) / 180;
    const pivotX = cx + 6;
    const pivotY = baseY - 48;

    ctx.save();
    ctx.translate(pivotX, pivotY);
    ctx.rotate(-rad);

    // Timber & iron-plated barrel body
    ctx.fillStyle = '#5B402A';
    ctx.beginPath();
    ctx.moveTo(-30, -13);
    ctx.lineTo(38, -9);
    ctx.lineTo(42, 9);
    ctx.lineTo(-30, 13);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#23282A';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Heavy iron barrel bands + conical iron breech spike
    ctx.fillStyle = '#333B3F';
    ctx.fillRect(-16, -12, 8, 24);
    ctx.fillRect(10, -10.5, 8, 21);
    ctx.fillRect(34, -10, 8, 20);

    ctx.beginPath();
    ctx.moveTo(-30, -13);
    ctx.lineTo(-50, 0);
    ctx.lineTo(-30, 13);
    ctx.closePath();
    ctx.fillStyle = '#3F484D';
    ctx.fill();
    ctx.strokeStyle = '#738189';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Suspension chain from gantry top to barrel
    ctx.restore();
    ctx.strokeStyle = '#7C888F';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([3, 2]);
    ctx.beginPath();
    ctx.moveTo(cx + 12, baseY - 78);
    ctx.lineTo(pivotX + Math.cos(rad) * 18, pivotY - Math.sin(rad) * 18);
    ctx.stroke();
    ctx.setLineDash([]);

    // Three forge-ember spoked wheels (matching launcher.jpg)
    const drawEmberWheel = (wx: number, wy: number, r: number) => {
      ctx.save();
      ctx.translate(wx, wy);

      // Subtle warm forge glow
      const glow = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.25);
      glow.addColorStop(0, 'rgba(224, 122, 63, 0.28)');
      glow.addColorStop(1, 'rgba(224, 122, 63, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.25, 0, Math.PI * 2);
      ctx.fill();

      // Glowing ember spokes
      ctx.strokeStyle = '#D97B3E';
      ctx.lineWidth = 2.2;
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 - recoilShift * 0.12;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * (r - 2), Math.sin(a) * (r - 2));
        ctx.stroke();
      }

      // Outer iron rim + inner ember ring
      ctx.strokeStyle = '#2B3134';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#E08C4B';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, r - 2.5, 0, Math.PI * 2);
      ctx.stroke();

      // Iron axle hub
      ctx.fillStyle = '#B9A47A';
      ctx.beginPath();
      ctx.arc(0, 0, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    drawEmberWheel(cx - 32, baseY - 17, 17);
    drawEmberWheel(cx + 4, baseY - 12, 11);
    drawEmberWheel(cx + 38, baseY - 17, 17);

    // Loaded projectile & aim guide at muzzle origin
    if (this.ammo[this.selectedProjectile] > 0 && this.armRecoil < 0.25 && !this.finished) {
      const spec = PROJECTILES[this.selectedProjectile];
      this.drawProjectileOrb(ctx, LAUNCH_ORIGIN_X, LAUNCH_ORIGIN_Y, spec.radius * 0.9, this.selectedProjectile);

      const len = 36 + (this.powerPercent / 100) * 44;
      const tipX = LAUNCH_ORIGIN_X + Math.cos(rad) * len;
      const tipY = LAUNCH_ORIGIN_Y - Math.sin(rad) * len;
      ctx.strokeStyle = 'rgba(43, 29, 20, 0.72)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(LAUNCH_ORIGIN_X, LAUNCH_ORIGIN_Y);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawTorsionCatapult(ctx: CanvasRenderingContext2D): void {
    const baseX = 195;
    const baseY = GROUND_Y - 24;
    const pivotX = baseX + 6;
    const pivotY = baseY - 30;

    ctx.save();

    // Heavy wheeled timber chassis
    ctx.fillStyle = '#5B402A';
    ctx.fillRect(baseX - 46, baseY - 24, 92, 12);
    ctx.strokeStyle = '#2B1D12';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(baseX - 46, baseY - 24, 92, 12);

    // Uprights & crossbar stop
    ctx.strokeStyle = '#6D4C32';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(baseX + 18, baseY - 22);
    ctx.lineTo(baseX + 18, baseY - 68);
    ctx.lineTo(baseX - 6, baseY - 68);
    ctx.lineTo(baseX - 18, baseY - 22);
    ctx.stroke();

    // Torsion throwing spoon arm
    const aimRad = (this.angleDeg * Math.PI) / 180;
    const armAngle = -Math.PI * 0.78 + (aimRad - 0.5) * 0.36 + this.armRecoil * 1.45;
    ctx.save();
    ctx.translate(pivotX, pivotY);
    ctx.rotate(armAngle);
    ctx.fillStyle = '#825B3B';
    ctx.fillRect(-10, -4, 78, 8);
    ctx.fillStyle = '#3A4246';
    ctx.beginPath();
    ctx.arc(68, 0, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Torsion rope skein coil
    ctx.fillStyle = '#B9A47A';
    ctx.beginPath();
    ctx.arc(pivotX, pivotY, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3B2D1F';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Iron-rimmed timber wheels
    [-30, 30].forEach((ox) => {
      ctx.fillStyle = '#4B3624';
      ctx.beginPath();
      ctx.arc(baseX + ox, baseY - 12, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#2F363A';
      ctx.lineWidth = 3;
      ctx.stroke();
    });

    if (this.ammo[this.selectedProjectile] > 0 && this.armRecoil < 0.25 && !this.finished) {
      const spec = PROJECTILES[this.selectedProjectile];
      this.drawProjectileOrb(ctx, LAUNCH_ORIGIN_X, LAUNCH_ORIGIN_Y, spec.radius * 0.92, this.selectedProjectile);

      const len = 36 + (this.powerPercent / 100) * 44;
      const tipX = LAUNCH_ORIGIN_X + Math.cos(aimRad) * len;
      const tipY = LAUNCH_ORIGIN_Y - Math.sin(aimRad) * len;
      ctx.strokeStyle = 'rgba(43, 29, 20, 0.72)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(LAUNCH_ORIGIN_X, LAUNCH_ORIGIN_Y);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawTrebuchet(ctx: CanvasRenderingContext2D): void {
    const baseX = 195;
    const baseY = GROUND_Y - 24;
    const pivotX = baseX + 8;
    const pivotY = baseY - 56;

    ctx.save();
    ctx.strokeStyle = '#5D4029';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(baseX - 42, baseY);
    ctx.lineTo(pivotX, pivotY);
    ctx.lineTo(baseX + 46, baseY);
    ctx.stroke();

    ctx.strokeStyle = '#795538';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(baseX - 26, baseY - 24);
    ctx.lineTo(baseX + 30, baseY - 24);
    ctx.stroke();

    const aimRad = (this.angleDeg * Math.PI) / 180;
    const armAngle = -Math.PI * 0.72 + (aimRad - 0.5) * 0.4 + this.armRecoil * 1.65;

    ctx.save();
    ctx.translate(pivotX, pivotY);
    ctx.rotate(armAngle);

    ctx.fillStyle = '#825B3B';
    ctx.fillRect(-26, -4.5, 96, 9);
    ctx.strokeStyle = '#3D2919';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-26, -4.5, 96, 9);

    ctx.fillStyle = '#363E42';
    ctx.fillRect(-38, -12, 22, 24);
    ctx.strokeStyle = '#B9A47A';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(-38, -12, 22, 24);

    ctx.fillStyle = '#4B3624';
    ctx.beginPath();
    ctx.arc(70, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = this.theme.accent2;
    ctx.beginPath();
    ctx.arc(pivotX, pivotY, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = this.theme.text;
    ctx.lineWidth = 2;
    ctx.stroke();

    if (this.ammo[this.selectedProjectile] > 0 && this.armRecoil < 0.25 && !this.finished) {
      const spec = PROJECTILES[this.selectedProjectile];
      this.drawProjectileOrb(ctx, LAUNCH_ORIGIN_X, LAUNCH_ORIGIN_Y, spec.radius * 0.92, this.selectedProjectile);

      const rad = (this.angleDeg * Math.PI) / 180;
      const len = 36 + (this.powerPercent / 100) * 44;
      const tipX = LAUNCH_ORIGIN_X + Math.cos(rad) * len;
      const tipY = LAUNCH_ORIGIN_Y - Math.sin(rad) * len;
      ctx.strokeStyle = 'rgba(43, 29, 20, 0.72)';
      ctx.lineWidth = 1.8;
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
      const fade = Math.max(0.14, 1 - idx / pts.length);
      const r = Math.max(2.0, 3.8 - idx * 0.06);
      ctx.globalAlpha = fade * 0.88;
      ctx.fillStyle = spec.accentHex;
      ctx.strokeStyle = this.theme.bgTop;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
    ctx.restore();
  }

  private drawCastleBlocks(ctx: CanvasRenderingContext2D, now: number): void {
    for (const body of this.castleBodies) {
      const comp = this.componentMap.get(body.id);
      if (!comp || comp.destroyed) continue;
      const mat = MATERIALS[comp.material];
      const stage: DamageStage = getDamageStage(comp.hp, comp.maxHp);

      ctx.save();
      const jitterX =
        stage === 'critical' && !this.settings.reducedMotion ? (Math.random() - 0.5) * 0.9 : 0;
      ctx.translate(body.position.x + jitterX, body.position.y);
      ctx.rotate(body.angle);

      let fill = mat.colors.base;
      if (stage === 'critical') fill = mat.colors.critical;
      else if (stage === 'deep') fill = mat.colors.damaged;

      if (comp.hitFlashUntil > now) {
        fill = this.theme.bgTop;
      }

      if (comp.shape === 'roof') {
        ctx.beginPath();
        ctx.moveTo(-comp.w / 2, comp.h / 3);
        ctx.lineTo(comp.w / 2, comp.h / 3);
        ctx.lineTo(0, (-2 * comp.h) / 3);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.strokeStyle = mat.colors.mortar;
        ctx.lineWidth = 1.6;
        ctx.stroke();

        ctx.strokeStyle = 'rgba(248, 240, 220, 0.22)';
        ctx.lineWidth = 1;
        for (let r = -1; r <= 1; r++) {
          const ry = r * (comp.h * 0.22);
          const halfSpan = ((ry + (2 * comp.h) / 3) / comp.h) * (comp.w / 2);
          ctx.beginPath();
          ctx.moveTo(-halfSpan * 0.85, ry);
          ctx.lineTo(halfSpan * 0.85, ry);
          ctx.stroke();
        }
      } else {
        const hw = comp.w / 2;
        const hh = comp.h / 2;

        ctx.fillStyle = fill;
        ctx.fillRect(-hw, -hh, comp.w, comp.h);

        // Top bevel highlight
        ctx.fillStyle = mat.colors.highlight;
        ctx.globalAlpha = 0.26;
        ctx.fillRect(-hw + 1, -hh + 1, comp.w - 2, Math.min(4, comp.h * 0.22));
        ctx.globalAlpha = 1;

        this.drawMaterialTexture(ctx, comp, hw, hh, mat.colors.mortar);
        this.drawRoleArchitecturalDetails(ctx, comp, hw, hh, mat.colors.mortar);

        if (comp.frostedUntil > now) {
          ctx.fillStyle = 'rgba(159, 216, 236, 0.28)';
          ctx.fillRect(-hw, -hh, comp.w, comp.h);
        }

        if (comp.burningUntil > now) {
          ctx.fillStyle = 'rgba(224, 122, 63, 0.34)';
          ctx.fillRect(-hw, -hh, comp.w, comp.h);
        }

        this.drawProgressiveCracks(ctx, stage, hw, hh);

        // Hovered target highlight border
        if (this.hoveredBodyId === body.id) {
          ctx.strokeStyle = this.theme.accent;
          ctx.lineWidth = 2.4;
          ctx.strokeRect(-hw, -hh, comp.w, comp.h);
        } else {
          ctx.strokeStyle = stage === 'critical' ? this.theme.danger : mat.colors.mortar;
          ctx.lineWidth = 1.5;
          ctx.strokeRect(-hw, -hh, comp.w, comp.h);
        }
      }

      ctx.restore();
    }
  }

  private drawMaterialTexture(
    ctx: CanvasRenderingContext2D,
    comp: WallComponentState,
    hw: number,
    hh: number,
    mortarColor: string,
  ): void {
    const kind = MATERIALS[comp.material].textureKind;

    if (kind === 'timber') {
      ctx.strokeStyle = 'rgba(34, 20, 10, 0.42)';
      ctx.lineWidth = 1;
      if (comp.w > comp.h) {
        for (let y = -hh + 6; y < hh; y += 6) {
          ctx.beginPath();
          ctx.moveTo(-hw + 2, y);
          ctx.lineTo(hw - 2, y);
          ctx.stroke();
        }
      } else {
        for (let x = -hw + 6; x < hw; x += 6) {
          ctx.beginPath();
          ctx.moveTo(x, -hh + 2);
          ctx.lineTo(x, hh - 2);
          ctx.stroke();
        }
      }
      // Cross timber brace on palisades
      if (comp.role === 'palisade' || comp.role === 'support') {
        ctx.fillStyle = 'rgba(38, 24, 14, 0.4)';
        ctx.fillRect(-hw + 2, -3, comp.w - 4, 6);
      }
    } else if (kind === 'brick') {
      ctx.strokeStyle = mortarColor;
      ctx.lineWidth = 1;
      const rowH = 9;
      let row = 0;
      for (let y = -hh + rowH; y < hh; y += rowH) {
        ctx.beginPath();
        ctx.moveTo(-hw, y);
        ctx.lineTo(hw, y);
        ctx.stroke();
        const offset = (row % 2) * 9;
        for (let x = -hw + offset + 9; x < hw; x += 18) {
          ctx.beginPath();
          ctx.moveTo(x, y - rowH);
          ctx.lineTo(x, y);
          ctx.stroke();
        }
        row++;
      }
    } else if (kind === 'iron') {
      // Diagonal structural rib + forged rivets
      ctx.strokeStyle = 'rgba(20, 26, 30, 0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-hw + 4, -hh + 4);
      ctx.lineTo(hw - 4, hh - 4);
      ctx.stroke();

      ctx.fillStyle = '#8FA1AA';
      const rx = Math.max(2, hw - 5);
      const ry = Math.max(2, hh - 5);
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
    } else if (kind === 'obsidian') {
      // Dark crystalline bevel facets
      ctx.strokeStyle = 'rgba(145, 163, 166, 0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-hw + 4, -hh + 4);
      ctx.lineTo(0, 0);
      ctx.lineTo(hw - 4, -hh + 4);
      ctx.stroke();
    } else {
      // Ashlar / granite / limestone / moss_stone / basalt courses
      ctx.strokeStyle = mortarColor;
      ctx.lineWidth = 1;
      const rows = Math.max(2, Math.floor(comp.h / 18));
      for (let r = 1; r < rows; r++) {
        const ry = -hh + (comp.h / rows) * r;
        ctx.beginPath();
        ctx.moveTo(-hw, ry);
        ctx.lineTo(hw, ry);
        ctx.stroke();
      }
      if (comp.w > 34) {
        ctx.beginPath();
        ctx.moveTo(0, -hh);
        ctx.lineTo(0, hh);
        ctx.stroke();
      }

      if (kind === 'moss_stone') {
        ctx.fillStyle = 'rgba(139, 108, 66, 0.36)';
        ctx.fillRect(-hw + 2, -hh + 2, Math.min(14, comp.w * 0.35), 4);
        ctx.fillRect(hw - Math.min(16, comp.w * 0.35), hh - 6, Math.min(14, comp.w * 0.35), 4);
      }
    }
  }

  private drawRoleArchitecturalDetails(
    ctx: CanvasRenderingContext2D,
    comp: WallComponentState,
    hw: number,
    hh: number,
    mortarColor: string,
  ): void {
    if (comp.role === 'gate') {
      // Arched medieval timber gate with iron portcullis bars
      ctx.fillStyle = 'rgba(20, 14, 10, 0.55)';
      ctx.beginPath();
      ctx.arc(0, -hh + hw * 0.75, hw * 0.55, Math.PI, 0);
      ctx.lineTo(hw * 0.55, hh);
      ctx.lineTo(-hw * 0.55, hh);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#6A757A';
      ctx.lineWidth = 1.5;
      for (let x = -hw * 0.35; x <= hw * 0.35; x += hw * 0.35) {
        ctx.beginPath();
        ctx.moveTo(x, -hh + 8);
        ctx.lineTo(x, hh - 2);
        ctx.stroke();
      }
    } else if (comp.role === 'tower' || comp.role === 'main_tower') {
      // Arrow-slit / arched embrasure window
      ctx.fillStyle = this.theme.text;
      ctx.fillRect(-3.5, -10, 7, 18);
      ctx.beginPath();
      ctx.arc(0, -10, 3.5, Math.PI, 0);
      ctx.fill();

      // Top parapet trim
      ctx.fillStyle = mortarColor;
      ctx.fillRect(-hw, -hh, comp.w, 4);
    } else if (comp.role === 'battlement') {
      ctx.fillStyle = '#4B3624';
      ctx.fillRect(-hw * 0.35, -hh, comp.w * 0.22, 5);
      ctx.fillRect(hw * 0.13, -hh, comp.w * 0.22, 5);
    }
  }

  private drawProgressiveCracks(
    ctx: CanvasRenderingContext2D,
    stage: DamageStage,
    hw: number,
    hh: number,
  ): void {
    if (stage === 'intact') return;

    ctx.save();
    ctx.strokeStyle = this.theme.text;
    ctx.lineCap = 'round';

    // Stage: light (51-75%) — hairline cracks
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-hw * 0.42, -hh * 0.55);
    ctx.lineTo(-hw * 0.12, -hh * 0.12);
    ctx.lineTo(hw * 0.18, hh * 0.25);
    ctx.stroke();

    if (stage === 'deep' || stage === 'critical') {
      // Stage: deep (26-50%) — wider secondary branching cracks + chipped corner
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(hw * 0.46, -hh * 0.45);
      ctx.lineTo(hw * 0.05, hh * 0.08);
      ctx.lineTo(-hw * 0.38, hh * 0.58);
      ctx.stroke();

      ctx.fillStyle = 'rgba(43, 29, 20, 0.52)';
      ctx.beginPath();
      ctx.moveTo(hw, -hh);
      ctx.lineTo(hw - 7, -hh);
      ctx.lineTo(hw, -hh + 7);
      ctx.closePath();
      ctx.fill();
    }

    if (stage === 'critical') {
      // Stage: critical (1-25%) — heavy structural split & danger warning fissure
      ctx.strokeStyle = this.theme.danger;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-hw * 0.65, hh * 0.1);
      ctx.lineTo(0, -hh * 0.05);
      ctx.lineTo(hw * 0.65, hh * 0.32);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawDecorativeBanners(ctx: CanvasRenderingContext2D): void {
    for (const banner of this.banners) {
      const parent = this.castleBodies.find((b) => b.id === banner.attachedBodyId);
      const comp = this.componentMap.get(banner.attachedBodyId);
      if (!parent || !comp || comp.destroyed) continue;

      ctx.save();
      ctx.translate(parent.position.x, parent.position.y);
      ctx.rotate(parent.angle);

      const poleX = 0;
      const poleBottom = -comp.h / 2;
      const poleTop = poleBottom - 26;

      ctx.strokeStyle = this.theme.panelBorder;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(poleX, poleBottom);
      ctx.lineTo(poleX, poleTop);
      ctx.stroke();

      ctx.fillStyle = banner.color;
      ctx.beginPath();
      ctx.moveTo(poleX, poleTop + 1);
      ctx.lineTo(poleX + 22, poleTop + 5);
      ctx.lineTo(poleX + 16, poleTop + 10);
      ctx.lineTo(poleX + 22, poleTop + 15);
      ctx.lineTo(poleX, poleTop + 17);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(43, 29, 20, 0.42)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.restore();
    }
  }

  /**
   * Displays wall health bars ONLY when the player hovers/targets a structure
   * or shortly after the structure receives damage (never clutters the whole castle).
   */
  private drawSelectiveHealthBars(ctx: CanvasRenderingContext2D, now: number): void {
    for (const body of this.castleBodies) {
      const comp = this.componentMap.get(body.id);
      if (!comp || comp.destroyed) continue;

      const isHovered = this.hoveredBodyId === body.id;
      const recentlyHit = comp.lastDamagedAt > 0 && now - comp.lastDamagedAt < 2800;
      if (!isHovered && !recentlyHit) continue;

      const ratio = Math.max(0, Math.min(1, comp.hp / comp.maxHp));
      const stage = getDamageStage(comp.hp, comp.maxHp);
      const barColor =
        stage === 'intact'
          ? '#7E5A2B'
          : stage === 'light'
            ? this.theme.accent2
            : stage === 'deep'
              ? this.theme.danger
              : this.theme.accent;

      const barW = Math.max(38, Math.min(72, comp.w));
      const barH = 5;
      const bx = body.position.x - barW / 2;
      const by = body.bounds.min.y - 12;

      ctx.save();
      ctx.fillStyle = this.theme.panel;
      ctx.strokeStyle = this.theme.text;
      ctx.lineWidth = 1;
      ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
      ctx.strokeRect(bx - 1, by - 1, barW + 2, barH + 2);

      ctx.fillStyle = barColor;
      ctx.fillRect(bx, by, barW * ratio, barH);

      if (isHovered) {
        const label = `${comp.wallTypeName} · ${Math.ceil(comp.hp)}/${comp.maxHp} HP`;
        ctx.font = '600 10px Inter, sans-serif';
        ctx.textAlign = 'center';
        const tw = ctx.measureText(label).width + 12;
        ctx.fillStyle = this.theme.bgTop;
        ctx.strokeStyle = this.theme.panelBorder;
        ctx.fillRect(body.position.x - tw / 2, by - 19, tw, 15);
        ctx.strokeRect(body.position.x - tw / 2, by - 19, tw, 15);
        ctx.fillStyle = this.theme.text;
        ctx.fillText(label, body.position.x, by - 8);
      }
      ctx.restore();
    }
  }

  private drawProjectiles(ctx: CanvasRenderingContext2D): void {
    for (const proj of this.activeProjectiles) {
      const meta = this.projMetaMap.get(proj.id);
      if (!meta) continue;
      const spec = PROJECTILES[meta.projectileId];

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

    ctx.strokeStyle = 'rgba(43, 29, 20, 0.85)';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    if (id === 'reinforced_stone') {
      ctx.strokeStyle = this.theme.accent2;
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
      if (p.shape === 'splinter') {
        ctx.fillRect(-p.size / 2, -1.6, p.size, 3.2);
      } else if (p.shape === 'chunk') {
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
    ctx.textAlign = 'center';
    for (const f of this.floatingScores) {
      ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
      ctx.font = f.major ? '700 13px Manrope, sans-serif' : '600 12px Manrope, sans-serif';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(248, 240, 220, 0.92)';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.restore();
  }

  public destroy(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.rafId);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('pointerup', this.handlePointerUp);
    this.canvas.removeEventListener('pointercancel', this.handlePointerUp);
    Matter.Events.off(this.engine, 'collisionStart');
    Matter.World.clear(this.world, false);
    Matter.Engine.clear(this.engine);
  }
}
