import Matter from 'matter-js';
import { MaterialId, MATERIALS } from '../../data/materials';
import { PROJECTILES, ProjectileId } from '../../data/projectiles';

export interface CollisionDamageConfig {
  /** Scales kinetic energy (0.5 * m_eff * v_n^2) into gameplay HP damage */
  energyScale: number;
  /** Linear relative normal velocity term */
  velocityScale: number;
  /** Multiplier converting material/wall resistance into threshold subtraction */
  resistanceThresholdScale: number;
  /** Minimum relative normal speed (Matter units/substep) before damage registers */
  minNormalImpactSpeed: number;
  /** Minimum time (ms) between consecutive collision damage events for the same body pair */
  pairCooldownMs: number;
  /** Damage multiplier applied to secondary (block-to-block / falling debris) impacts */
  secondaryImpactMultiplier: number;
  /** Minimum net damage required to register a hit */
  minNetDamage: number;
  /** Upper bound for a single collision event to prevent numerical spikes */
  maxSingleHitDamage: number;
}

export const COLLISION_DAMAGE_CONFIG: CollisionDamageConfig = {
  energyScale: 0.56,
  velocityScale: 2.3,
  resistanceThresholdScale: 1.65,
  minNormalImpactSpeed: 3.0,
  pairCooldownMs: 180,
  secondaryImpactMultiplier: 0.96,
  minNetDamage: 3.0,
  maxSingleHitDamage: 1800,
};

export interface CollisionDamageInput {
  bodyA: Matter.Body;
  bodyB: Matter.Body;
  normal?: { x: number; y: number };
  projectileId?: ProjectileId;
  targetResistance: number;
  targetMaterial: MaterialId;
  frosted: boolean;
  config?: CollisionDamageConfig;
}

export interface CollisionDamageResult {
  relativeNormalSpeed: number;
  effectiveMass: number;
  kineticEnergy: number;
  directionFactor: number;
  rawDamage: number;
  netDamage: number;
}

/**
 * Deterministic impact-energy-based gameplay damage model.
 * Computes reduced effective mass and relative normal velocity along the collision
 * manifold normal, then converts kinetic energy into clamped HP damage.
 */
function normalizedVelocity(body: Matter.Body): { x: number; y: number } {
  // Matter.js stores body.velocity as displacement per body.deltaTime; normalize to 60Hz base delta (16.6667ms)
  const dt = (body as unknown as { deltaTime?: number }).deltaTime;
  const scale = dt && dt > 1 ? (1000 / 60) / dt : 1;
  return {
    x: body.velocity.x * scale,
    y: body.velocity.y * scale,
  };
}

export function calculateCollisionDamage(input: CollisionDamageInput): CollisionDamageResult {
  const cfg = input.config ?? COLLISION_DAMAGE_CONFIG;
  const { bodyA, bodyB } = input;

  const velA = normalizedVelocity(bodyA);
  const velB = normalizedVelocity(bodyB);
  const rvx = velA.x - velB.x;
  const rvy = velA.y - velB.y;
  const totalSpeed = Math.hypot(rvx, rvy);

  let normalSpeed = totalSpeed;
  let directionFactor = 1.0;

  if (input.normal && (input.normal.x !== 0 || input.normal.y !== 0) && totalSpeed > 0.0001) {
    const nLen = Math.hypot(input.normal.x, input.normal.y) || 1;
    const nx = input.normal.x / nLen;
    const ny = input.normal.y / nLen;
    const projected = Math.abs(rvx * nx + rvy * ny);
    // Blend normal projection with glancing contact component so edge hits still transfer realistic shear
    normalSpeed = projected * 0.8 + totalSpeed * 0.2;
    const alignment = Math.min(1, projected / totalSpeed);
    directionFactor = 0.78 + alignment * 0.34;
  }

  if (normalSpeed < cfg.minNormalImpactSpeed) {
    return {
      relativeNormalSpeed: normalSpeed,
      effectiveMass: 0,
      kineticEnergy: 0,
      directionFactor,
      rawDamage: 0,
      netDamage: 0,
    };
  }

  const invMassA = bodyA.isStatic ? 0 : 1 / Math.max(0.25, bodyA.mass);
  const invMassB = bodyB.isStatic ? 0 : 1 / Math.max(0.25, bodyB.mass);
  const effectiveMass = invMassA + invMassB > 0 ? 1 / (invMassA + invMassB) : 1;

  const kineticEnergy = 0.5 * effectiveMass * normalSpeed * normalSpeed;

  const projMultiplier = input.projectileId
    ? PROJECTILES[input.projectileId].impactMultiplier
    : cfg.secondaryImpactMultiplier;

  const matSpec = MATERIALS[input.targetMaterial];
  const baseResistance = Math.max(input.targetResistance, matSpec.damageResistance);
  // Fictional Frost weakening reduces stone/obsidian impact resistance temporarily
  const effectiveResistance = input.frosted ? baseResistance * 0.42 : baseResistance;

  const rawDamage =
    (kineticEnergy * cfg.energyScale + normalSpeed * cfg.velocityScale) *
    projMultiplier *
    directionFactor;

  const thresholdReduction = effectiveResistance * cfg.resistanceThresholdScale;
  const unclampedNet = Math.max(0, rawDamage - thresholdReduction);
  const netDamage =
    unclampedNet < cfg.minNetDamage
      ? 0
      : Math.min(cfg.maxSingleHitDamage, Math.round(unclampedNet * 10) / 10);

  return {
    relativeNormalSpeed: normalSpeed,
    effectiveMass,
    kineticEnergy,
    directionFactor,
    rawDamage,
    netDamage,
  };
}
