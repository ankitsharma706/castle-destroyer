export type ProjectileId =
  | 'standard_stone'
  | 'heavy_iron'
  | 'reinforced_stone'
  | 'elastic_sphere'
  | 'fire_orb'
  | 'frost_orb';

export interface ProjectileSpec {
  id: ProjectileId;
  name: string;
  shortName: string;
  unlockChapter: number;
  radius: number;
  density: number;
  restitution: number;
  friction: number;
  frictionAir: number;
  powerMultiplier: number; // Launch velocity scaling reflecting real mass/inertia
  impactMultiplier: number;
  physicalProfile: string;
  specialAbility: string | null; // Explicitly distinguishes fictional siege mechanics from pure physics
  colorPrimary: string;
  colorRim: string;
  trailColor: string;
  accentHex: string;
}

export const PROJECTILES: Record<ProjectileId, ProjectileSpec> = {
  standard_stone: {
    id: 'standard_stone',
    name: 'Standard Stone',
    shortName: 'Stone',
    unlockChapter: 1,
    radius: 15,
    density: 0.0055,
    restitution: 0.24,
    friction: 0.6,
    frictionAir: 0.0022,
    powerMultiplier: 1.0,
    impactMultiplier: 1.0,
    physicalProfile: 'Balanced granite sphere with predictable parabolic trajectory and steady momentum transfer.',
    specialAbility: null,
    colorPrimary: '#949C96',
    colorRim: '#D3DED6',
    trailColor: 'rgba(211, 222, 214, 0.55)',
    accentHex: '#A8C5B2',
  },
  heavy_iron: {
    id: 'heavy_iron',
    name: 'Heavy Iron',
    shortName: 'Iron',
    unlockChapter: 2,
    radius: 17,
    density: 0.0115,
    restitution: 0.12,
    friction: 0.55,
    frictionAir: 0.0016,
    powerMultiplier: 0.87,
    impactMultiplier: 1.65,
    physicalProfile: 'High-density forged iron shot. Lower launch speed due to greater inertia, delivering deep crushing momentum.',
    specialAbility: null,
    colorPrimary: '#3A4348',
    colorRim: '#8C9BA3',
    trailColor: 'rgba(140, 155, 163, 0.6)',
    accentHex: '#8C9BA3',
  },
  reinforced_stone: {
    id: 'reinforced_stone',
    name: 'Reinforced Stone',
    shortName: 'Banded',
    unlockChapter: 4,
    radius: 18,
    density: 0.0085,
    restitution: 0.2,
    friction: 0.65,
    frictionAir: 0.0019,
    powerMultiplier: 0.94,
    impactMultiplier: 1.4,
    physicalProfile: 'Iron-banded siege boulder engineered to resist rebound and drive through heavy load-bearing stone walls.',
    specialAbility: null,
    colorPrimary: '#5D6660',
    colorRim: '#B9A47A',
    trailColor: 'rgba(185, 164, 122, 0.6)',
    accentHex: '#B9A47A',
  },
  elastic_sphere: {
    id: 'elastic_sphere',
    name: 'Elastic Projectile',
    shortName: 'Elastic',
    unlockChapter: 5,
    radius: 14,
    density: 0.0046,
    restitution: 0.84,
    friction: 0.18,
    frictionAir: 0.002,
    powerMultiplier: 1.07,
    impactMultiplier: 0.95,
    physicalProfile: 'High-restitution composite sphere (e = 0.84) that rebounds through narrow courtyards for multi-point impacts.',
    specialAbility: null,
    colorPrimary: '#4A7B68',
    colorRim: '#A8C5B2',
    trailColor: 'rgba(168, 197, 178, 0.68)',
    accentHex: '#7BC4A4',
  },
  fire_orb: {
    id: 'fire_orb',
    name: 'Fire Projectile',
    shortName: 'Fire',
    unlockChapter: 7,
    radius: 15,
    density: 0.0052,
    restitution: 0.18,
    friction: 0.55,
    frictionAir: 0.0023,
    powerMultiplier: 1.01,
    impactMultiplier: 1.15,
    physicalProfile: 'Hollow ceramic pitch vessel with medium mass and standard ballistic arc.',
    specialAbility: 'Fictional Siege Effect: Ignites timber and roof structures on impact and applies thermal shock damage to adjacent blocks.',
    colorPrimary: '#9B4828',
    colorRim: '#D88D55',
    trailColor: 'rgba(216, 141, 85, 0.72)',
    accentHex: '#D88D55',
  },
  frost_orb: {
    id: 'frost_orb',
    name: 'Frost Projectile',
    shortName: 'Frost',
    unlockChapter: 10,
    radius: 16,
    density: 0.0068,
    restitution: 0.15,
    friction: 0.45,
    frictionAir: 0.0018,
    powerMultiplier: 0.96,
    impactMultiplier: 1.25,
    physicalProfile: 'Dense crystalline canister with steady flight stability in storm winds.',
    specialAbility: 'Fictional Siege Effect: Releases a brittle shockwave on impact that lowers stone and iron durability resistance in a wide radius.',
    colorPrimary: '#477688',
    colorRim: '#B5DCE8',
    trailColor: 'rgba(165, 214, 232, 0.72)',
    accentHex: '#8EC6DA',
  },
};

export const PROJECTILE_ORDER: ProjectileId[] = [
  'standard_stone',
  'heavy_iron',
  'reinforced_stone',
  'elastic_sphere',
  'fire_orb',
  'frost_orb',
];
