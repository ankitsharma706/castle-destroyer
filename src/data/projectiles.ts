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
  relativeMassLabel: string;
  radius: number;
  density: number;
  restitution: number;
  friction: number;
  frictionAir: number;
  powerMultiplier: number;
  impactMultiplier: number;
  physicalProfile: string;
  specialAbility: string | null;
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
    relativeMassLabel: '1.0× Mass',
    radius: 15,
    density: 0.006,
    restitution: 0.22,
    friction: 0.6,
    frictionAir: 0.0021,
    powerMultiplier: 1.0,
    impactMultiplier: 1.0,
    physicalProfile:
      'Balanced quarried granite sphere with predictable parabolic trajectory and steady momentum transfer.',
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
    unlockChapter: 3,
    relativeMassLabel: '2.1× Mass',
    radius: 17,
    density: 0.0126,
    restitution: 0.12,
    friction: 0.56,
    frictionAir: 0.0016,
    powerMultiplier: 0.9,
    impactMultiplier: 1.65,
    physicalProfile:
      'High-density forged iron shot. Slightly slower initial launch due to greater inertia, delivering deep crushing impact energy.',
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
    unlockChapter: 5,
    relativeMassLabel: '1.7× Mass',
    radius: 18,
    density: 0.0102,
    restitution: 0.18,
    friction: 0.64,
    frictionAir: 0.0018,
    powerMultiplier: 0.95,
    impactMultiplier: 1.45,
    physicalProfile:
      'Iron-banded siege boulder engineered for sustained momentum through heavy stone masonry piers.',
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
    unlockChapter: 7,
    relativeMassLabel: '0.9× Mass',
    radius: 15,
    density: 0.0054,
    restitution: 0.86,
    friction: 0.16,
    frictionAir: 0.0019,
    powerMultiplier: 1.06,
    impactMultiplier: 1.15,
    physicalProfile:
      'High-restitution composite sphere (e = 0.86) that rebounds cleanly across double-layer walls and narrow courtyards.',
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
    unlockChapter: 9,
    relativeMassLabel: '1.1× Mass',
    radius: 16,
    density: 0.0066,
    restitution: 0.18,
    friction: 0.55,
    frictionAir: 0.0021,
    powerMultiplier: 1.01,
    impactMultiplier: 1.35,
    physicalProfile:
      'Hollow ceramic pitch vessel delivering standard ballistic impact momentum on collision.',
    specialAbility:
      'Fictional Siege Effect: Ignites timber & slate roofs for sustained burn damage and imparts radial thermal blast impulse to nearby blocks.',
    colorPrimary: '#9B4828',
    colorRim: '#D88D55',
    trailColor: 'rgba(216, 141, 85, 0.72)',
    accentHex: '#D88D55',
  },
  frost_orb: {
    id: 'frost_orb',
    name: 'Frost Projectile',
    shortName: 'Frost',
    unlockChapter: 11,
    relativeMassLabel: '1.4× Mass',
    radius: 16,
    density: 0.0084,
    restitution: 0.15,
    friction: 0.45,
    frictionAir: 0.0017,
    powerMultiplier: 0.97,
    impactMultiplier: 1.5,
    physicalProfile:
      'Dense crystalline canister with steady aerodynamic flight stability in strong coastal winds.',
    specialAbility:
      'Fictional Siege Effect: Releases a brittle shockwave that temporarily weakens masonry & obsidian resistance across a wide radius.',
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

export function getUnlockedProjectilesAtChapter(highestUnlockedChapter: number): ProjectileId[] {
  return PROJECTILE_ORDER.filter((id) => PROJECTILES[id].unlockChapter <= highestUnlockedChapter);
}
