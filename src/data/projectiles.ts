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
    colorPrimary: '#6D655C',
    colorRim: '#2B1D14',
    trailColor: 'rgba(107, 84, 64, 0.52)',
    accentHex: '#6B5440',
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
    colorRim: '#6B5440',
    trailColor: 'rgba(43, 29, 20, 0.55)',
    accentHex: '#2B1D14',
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
    colorPrimary: '#5D5146',
    colorRim: '#C8923A',
    trailColor: 'rgba(200, 146, 58, 0.68)',
    accentHex: '#C8923A',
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
    colorPrimary: '#B3282D',
    colorRim: '#C8923A',
    trailColor: 'rgba(179, 40, 45, 0.65)',
    accentHex: '#B3282D',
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
    colorPrimary: '#2D5D7B',
    colorRim: '#7AB3D4',
    trailColor: 'rgba(45, 93, 123, 0.65)',
    accentHex: '#2D5D7B',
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
