import Matter from 'matter-js';
import { MaterialId, MATERIALS } from '../../data/materials';
import { WALL_TYPES, WallTypeId } from '../../data/walls';

export type ComponentRole =
  | 'palisade'
  | 'wall'
  | 'pillar'
  | 'beam'
  | 'gate'
  | 'arch'
  | 'battlement'
  | 'tower'
  | 'main_tower'
  | 'support'
  | 'roof'
  | 'keystone';

export type DefensiveLayer = 'outer' | 'inner' | 'core';

export type DamageStage = 'intact' | 'light' | 'deep' | 'critical' | 'destroyed';

export interface CastleBlockBlueprint {
  /** Center X offset relative to castle anchor X */
  dx: number;
  /** Bottom Y offset upward from ground surface (0 = resting on ground) */
  bottomY: number;
  w: number;
  h: number;
  wallType: WallTypeId;
  /** Optional material override (e.g. timber gate inside brick wall, slate roof on tower) */
  material?: MaterialId;
  shape?: 'rect' | 'roof';
  role?: ComponentRole;
  layer?: DefensiveLayer;
  /** Optional explicit HP override when tuning sub-components */
  healthOverride?: number;
  /** Optional explicit destruction reward override */
  rewardOverride?: number;
  /** Optional structural weight override for weighted destruction % */
  structuralWeight?: number;
  /** Depth offset in 3D viewer */
  z?: number;
  /** Decorative banner rendered above/on this component (excluded from physics & destruction weight) */
  banner?: {
    color: string;
    emblem: 'princess' | 'dragon' | 'river' | 'shadow';
  };
}

export interface WallComponentState {
  componentId: string;
  blockIndex: number;
  wallTypeId: WallTypeId;
  wallTypeName: string;
  material: MaterialId;
  shape: 'rect' | 'roof';
  role: ComponentRole;
  layer: DefensiveLayer;
  w: number;
  h: number;
  maxHp: number;
  hp: number;
  damageResistance: number;
  rewardPoints: number;
  structuralWeight: number;
  destroyed: boolean;
  initialX: number;
  initialY: number;
  burningUntil: number;
  frostedUntil: number;
  hitFlashUntil: number;
  lastDamagedAt: number;
  scored: boolean;
}

export function getDamageStage(hp: number, maxHp: number): DamageStage {
  if (hp <= 0) return 'destroyed';
  const pct = (hp / Math.max(1, maxHp)) * 100;
  if (pct > 75) return 'intact';
  if (pct > 50) return 'light';
  if (pct > 25) return 'deep';
  return 'critical';
}

export function resolveComponentReward(
  wallTypeId: WallTypeId,
  role: ComponentRole,
  rewardOverride?: number,
): number {
  if (typeof rewardOverride === 'number') return rewardOverride;
  const wallReward = WALL_TYPES[wallTypeId].destructionReward;
  if (role === 'main_tower') return Math.max(1000, wallReward);
  if (role === 'tower') return Math.max(500, wallReward);
  if (role === 'gate') return Math.max(300, wallReward);
  if (role === 'pillar') return Math.max(150, wallReward);
  if (role === 'support') return Math.max(50, Math.round(wallReward * 0.5));
  return wallReward;
}

export function createWallComponent(
  chapterId: number,
  index: number,
  bp: CastleBlockBlueprint,
  anchorX: number,
  groundY: number,
): { body: Matter.Body; state: WallComponentState } {
  const wallSpec = WALL_TYPES[bp.wallType];
  const materialId = bp.material ?? wallSpec.material;
  const matSpec = MATERIALS[materialId];
  const role: ComponentRole = bp.role ?? 'wall';
  const layer: DefensiveLayer = bp.layer ?? 'core';

  const cx = anchorX + bp.dx;
  const cy = groundY - bp.bottomY - bp.h / 2;

  const density = bp.material ? matSpec.density : wallSpec.density;
  const friction = bp.material ? matSpec.friction : wallSpec.friction;
  const restitution = bp.material ? matSpec.restitution : wallSpec.restitution;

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
        density,
        friction,
        frictionStatic: 0.9,
        restitution,
        slop: 0.01,
      },
      true,
    );
  } else {
    body = Matter.Bodies.rectangle(cx, cy, bp.w, bp.h, {
      density,
      friction,
      frictionStatic: 0.92,
      restitution,
      chamfer: { radius: 1.5 },
      slop: 0.01,
    });
  }

  const maxHp = Math.max(40, Math.round(bp.healthOverride ?? wallSpec.maxHealth));
  const rewardPoints = resolveComponentReward(bp.wallType, role, bp.rewardOverride);
  const structuralWeight =
    bp.structuralWeight ??
    Math.max(1, Math.round((bp.w * bp.h) / 450 + (role === 'main_tower' ? 4 : role === 'tower' ? 2.5 : 0)));

  const componentId = `ch${String(chapterId).padStart(2, '0')}_comp_${String(index + 1).padStart(2, '0')}`;

  const state: WallComponentState = {
    componentId,
    blockIndex: index,
    wallTypeId: bp.wallType,
    wallTypeName: wallSpec.name,
    material: materialId,
    shape: bp.shape ?? 'rect',
    role,
    layer,
    w: bp.w,
    h: bp.h,
    maxHp,
    hp: maxHp,
    damageResistance: bp.material ? matSpec.damageResistance : wallSpec.damageResistance,
    rewardPoints,
    structuralWeight,
    destroyed: false,
    initialX: body.position.x,
    initialY: body.position.y,
    burningUntil: 0,
    frostedUntil: 0,
    hitFlashUntil: 0,
    lastDamagedAt: 0,
    scored: false,
  };

  return { body, state };
}
