export type LauncherId = 'siege_carriage' | 'trebuchet' | 'torsion_catapult';

export interface LauncherSpec {
  id: LauncherId;
  name: string;
  shortName: string;
  subtitle: string;
  velocityMultiplier: number;
  recoilDecayRate: number;
  previewImage: string | null;
  previewAlt: string;
  mechanicalProfile: string;
  tacticalStrength: string;
}

export const LAUNCHERS: Record<LauncherId, LauncherSpec> = {
  siege_carriage: {
    id: 'siege_carriage',
    name: 'Iron War Carriage',
    shortName: 'War Carriage',
    subtitle: 'Wheeled A-Frame Bombard & Ember Chassis',
    velocityMultiplier: 1.04,
    recoilDecayRate: 1.35,
    previewImage: '/launcher.jpg',
    previewAlt:
      'Wheeled iron-clad medieval siege carriage with ember-spoked wheels, heavy timber A-frame gantry, and war banner',
    mechanicalProfile:
      'Heavy wheeled timber-and-iron siege carriage mounting an elevating iron-banded barrel, ember-forged spoked wheels, and chain-braced A-frame gantry.',
    tacticalStrength: '+4% muzzle velocity for flatter, high-momentum wall breaches.',
  },
  trebuchet: {
    id: 'trebuchet',
    name: 'Royal Trebuchet',
    shortName: 'Trebuchet',
    subtitle: 'Counterweight Timber Throwing Arm',
    velocityMultiplier: 1.0,
    recoilDecayRate: 1.45,
    previewImage: null,
    previewAlt: 'Classical counterweight timber trebuchet on stone embankment',
    mechanicalProfile:
      'Traditional counterweight-driven A-frame trebuchet converting gravitational potential energy into a balanced parabolic arc.',
    tacticalStrength: '1.00× balanced reference velocity for predictable high-arc lobs.',
  },
  torsion_catapult: {
    id: 'torsion_catapult',
    name: 'Highland Onager',
    shortName: 'Onager',
    subtitle: 'Torsion-Skein Field Catapult',
    velocityMultiplier: 0.98,
    recoilDecayRate: 1.75,
    previewImage: null,
    previewAlt: 'Heavy wheeled torsion catapult with rope tension skein and timber throwing arm',
    mechanicalProfile:
      'Wheeled field catapult storing elastic energy in twisted sinew rope skeins with a reinforced crossbar stop.',
    tacticalStrength: 'Rapid arm reset and compact low-to-mid arc trajectory control.',
  },
};

export const LAUNCHER_ORDER: LauncherId[] = ['siege_carriage', 'trebuchet', 'torsion_catapult'];
