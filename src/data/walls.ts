import { MaterialId } from './materials';

export type WallTypeId =
  | 'wooden_palisade'
  | 'brick_wall'
  | 'royal_limestone'
  | 'granite_fortress'
  | 'reinforced_stone'
  | 'iron_defensive'
  | 'ancient_river'
  | 'double_layer'
  | 'black_basalt'
  | 'obsidian_royal'
  | 'storm_fortress'
  | 'imperial_dynasty';

export interface WallTypeSpec {
  id: WallTypeId;
  tier: number;
  name: string;
  material: MaterialId;
  maxHealth: number;
  destructionReward: number;
  density: number;
  friction: number;
  restitution: number;
  damageResistance: number;
  description: string;
  structuralNotes: string;
}

export const WALL_TYPES: Record<WallTypeId, WallTypeSpec> = {
  wooden_palisade: {
    id: 'wooden_palisade',
    tier: 1,
    name: 'Wooden Palisade',
    material: 'wood',
    maxHealth: 100,
    destructionReward: 50,
    density: 0.0014,
    friction: 0.68,
    restitution: 0.14,
    damageResistance: 1.0,
    description: 'Low-density seasoned timber stakes and cross-braces vulnerable to direct stone strikes and fire.',
    structuralNotes: 'Breaks into wooden fragments',
  },
  brick_wall: {
    id: 'brick_wall',
    tier: 2,
    name: 'Brick Wall',
    material: 'brick',
    maxHealth: 180,
    destructionReward: 100,
    density: 0.0022,
    friction: 0.76,
    restitution: 0.1,
    damageResistance: 1.45,
    description: 'Weathered kiln-fired masonry with visible mortar joints and progressive fracture cracks.',
    structuralNotes: 'Shatters into falling brick fragments',
  },
  royal_limestone: {
    id: 'royal_limestone',
    tier: 3,
    name: 'Royal Limestone Wall',
    material: 'limestone',
    maxHealth: 250,
    destructionReward: 150,
    density: 0.0024,
    friction: 0.78,
    restitution: 0.08,
    damageResistance: 1.85,
    description: 'Ivory-colored dressed limestone courses used in palace colonnades and royal pavilions.',
    structuralNotes: 'Medium structural durability',
  },
  granite_fortress: {
    id: 'granite_fortress',
    tier: 4,
    name: 'Granite Fortress Wall',
    material: 'granite',
    maxHealth: 350,
    destructionReward: 250,
    density: 0.0031,
    friction: 0.84,
    restitution: 0.06,
    damageResistance: 2.35,
    description: 'Heavy grey highland granite blocks engineered to withstand standard siege rounds.',
    structuralNotes: 'Heavy structural components with high mass',
  },
  reinforced_stone: {
    id: 'reinforced_stone',
    tier: 5,
    name: 'Reinforced Stone Wall',
    material: 'reinforced_stone',
    maxHealth: 500,
    destructionReward: 350,
    density: 0.0036,
    friction: 0.88,
    restitution: 0.05,
    damageResistance: 2.85,
    description: 'Cut fortress masonry bound by iron brackets and braced interior pillars.',
    structuralNotes: 'Supported by load-bearing piers',
  },
  iron_defensive: {
    id: 'iron_defensive',
    tier: 6,
    name: 'Iron Defensive Wall',
    material: 'iron',
    maxHealth: 650,
    destructionReward: 450,
    density: 0.0048,
    friction: 0.74,
    restitution: 0.16,
    damageResistance: 3.4,
    description: 'Riveted iron plating backed by heavy timber beams that buckle under extreme momentum.',
    structuralNotes: 'High impact resistance with visible buckling',
  },
  ancient_river: {
    id: 'ancient_river',
    tier: 7,
    name: 'Ancient River Wall',
    material: 'river_stone',
    maxHealth: 750,
    destructionReward: 550,
    density: 0.0034,
    friction: 0.82,
    restitution: 0.06,
    damageResistance: 3.65,
    description: 'Moss-covered weathered river stone linking bridge piers and watermill bastions.',
    structuralNotes: 'Connected river-delta masonry sections',
  },
  double_layer: {
    id: 'double_layer',
    tier: 8,
    name: 'Double-Layer Fortress Wall',
    material: 'stone',
    maxHealth: 900,
    destructionReward: 700,
    density: 0.0037,
    friction: 0.86,
    restitution: 0.06,
    damageResistance: 3.9,
    description: 'Dual concentric masonry curtain combining an outer shield wall and an inner structural tier.',
    structuralNotes: 'Two independently destructible defensive layers',
  },
  black_basalt: {
    id: 'black_basalt',
    tier: 9,
    name: 'Black Basalt Wall',
    material: 'basalt',
    maxHealth: 1100,
    destructionReward: 850,
    density: 0.0046,
    friction: 0.9,
    restitution: 0.05,
    damageResistance: 4.35,
    description: 'Dense charcoal volcanic rock quarried from northern coastal cliffs.',
    structuralNotes: 'High density and structural impact resistance',
  },
  obsidian_royal: {
    id: 'obsidian_royal',
    tier: 10,
    name: 'Obsidian Royal Defense',
    material: 'obsidian',
    maxHealth: 1400,
    destructionReward: 1000,
    density: 0.0051,
    friction: 0.88,
    restitution: 0.08,
    damageResistance: 4.85,
    description: 'Fictional reinforced obsidian composite set in dark medieval royal battlements.',
    structuralNotes: 'Vulnerable to Frost brittle shockwaves',
  },
  storm_fortress: {
    id: 'storm_fortress',
    tier: 11,
    name: 'Storm Fortress Wall',
    material: 'basalt',
    maxHealth: 1800,
    destructionReward: 1500,
    density: 0.0049,
    friction: 0.9,
    restitution: 0.05,
    damageResistance: 5.2,
    description: 'Reinforced multilayer coastal sea-cliff stonework anchoring twin storm towers.',
    structuralNotes: 'Multiple connected defensive towers & layers',
  },
  imperial_dynasty: {
    id: 'imperial_dynasty',
    tier: 12,
    name: 'Imperial Dynasty Wall',
    material: 'obsidian',
    maxHealth: 2500,
    destructionReward: 2000,
    density: 0.0054,
    friction: 0.92,
    restitution: 0.05,
    damageResistance: 5.6,
    description: 'Monumental final boss fortification combining multilayer obsidian walls, iron supports, gates, and towers.',
    structuralNotes: 'Complex progressive multi-tier structural collapse',
  },
};

export const WALL_TYPE_LIST: WallTypeSpec[] = Object.values(WALL_TYPES);
