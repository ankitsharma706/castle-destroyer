export type MaterialId =
  | 'wood'
  | 'limestone'
  | 'brick'
  | 'stone'
  | 'reinforced_stone'
  | 'iron'
  | 'roof_slate';

export interface MaterialSpec {
  id: MaterialId;
  name: string;
  shortLabel: string;
  density: number; // Matter.js density (kg/area scale)
  friction: number;
  restitution: number;
  durability: number; // Base structural integrity points
  damageResistance: number; // Minimum impact impulse threshold before damage accrues
  scoreValue: number; // Base score upon structural destruction
  flammable: boolean;
  cryoVulnerable: boolean;
  colors: {
    base: string;
    highlight: string;
    mortar: string;
    damaged: string;
    critical: string;
    debris: string;
    threeHex: number;
    threeRoughness: number;
    threeMetalness: number;
  };
}

export const MATERIALS: Record<MaterialId, MaterialSpec> = {
  wood: {
    id: 'wood',
    name: 'Seasoned Timber Beam',
    shortLabel: 'Timber',
    density: 0.0014,
    friction: 0.68,
    restitution: 0.14,
    durability: 42,
    damageResistance: 1.4,
    scoreValue: 110,
    flammable: true,
    cryoVulnerable: false,
    colors: {
      base: '#755338',
      highlight: '#916B4A',
      mortar: '#4B3321',
      damaged: '#5B3E28',
      critical: '#3B2617',
      debris: '#8B6544',
      threeHex: 0x6f4e34,
      threeRoughness: 0.85,
      threeMetalness: 0.04,
    },
  },
  limestone: {
    id: 'limestone',
    name: 'Dressed Limestone',
    shortLabel: 'Limestone',
    density: 0.0024,
    friction: 0.78,
    restitution: 0.08,
    durability: 68,
    damageResistance: 2.2,
    scoreValue: 150,
    flammable: false,
    cryoVulnerable: true,
    colors: {
      base: '#C6BFAB',
      highlight: '#DFD9C7',
      mortar: '#8E8877',
      damaged: '#A8A18E',
      critical: '#7B7567',
      debris: '#CFC8B4',
      threeHex: 0xc2baa6,
      threeRoughness: 0.82,
      threeMetalness: 0.03,
    },
  },
  brick: {
    id: 'brick',
    name: 'Kiln-Fired Masonry Brick',
    shortLabel: 'Brick',
    density: 0.0022,
    friction: 0.76,
    restitution: 0.1,
    durability: 60,
    damageResistance: 2.0,
    scoreValue: 135,
    flammable: false,
    cryoVulnerable: true,
    colors: {
      base: '#8D5848',
      highlight: '#A9715E',
      mortar: '#5B3A30',
      damaged: '#734436',
      critical: '#4F2D23',
      debris: '#9A6352',
      threeHex: 0x875243,
      threeRoughness: 0.86,
      threeMetalness: 0.02,
    },
  },
  stone: {
    id: 'stone',
    name: 'Cut Fortress Stone',
    shortLabel: 'Stone',
    density: 0.0032,
    friction: 0.84,
    restitution: 0.06,
    durability: 92,
    damageResistance: 3.0,
    scoreValue: 200,
    flammable: false,
    cryoVulnerable: true,
    colors: {
      base: '#7E8680',
      highlight: '#9EA7A0',
      mortar: '#4B524D',
      damaged: '#656D67',
      critical: '#454C47',
      debris: '#8B938D',
      threeHex: 0x7b837d,
      threeRoughness: 0.88,
      threeMetalness: 0.05,
    },
  },
  reinforced_stone: {
    id: 'reinforced_stone',
    name: 'Reinforced Basalt Granite',
    shortLabel: 'Reinforced',
    density: 0.0044,
    friction: 0.9,
    restitution: 0.05,
    durability: 145,
    damageResistance: 4.5,
    scoreValue: 310,
    flammable: false,
    cryoVulnerable: true,
    colors: {
      base: '#4C5552',
      highlight: '#687370',
      mortar: '#2A312F',
      damaged: '#3A4340',
      critical: '#242B29',
      debris: '#596360',
      threeHex: 0x4b5451,
      threeRoughness: 0.78,
      threeMetalness: 0.12,
    },
  },
  iron: {
    id: 'iron',
    name: 'Forged Iron Support',
    shortLabel: 'Iron',
    density: 0.0054,
    friction: 0.72,
    restitution: 0.18,
    durability: 185,
    damageResistance: 6.0,
    scoreValue: 380,
    flammable: false,
    cryoVulnerable: true,
    colors: {
      base: '#394246',
      highlight: '#627077',
      mortar: '#1E2427',
      damaged: '#2F373B',
      critical: '#1E2326',
      debris: '#525E64',
      threeHex: 0x3b4449,
      threeRoughness: 0.36,
      threeMetalness: 0.84,
    },
  },
  roof_slate: {
    id: 'roof_slate',
    name: 'Royal Slate Roof',
    shortLabel: 'Slate Roof',
    density: 0.0018,
    friction: 0.65,
    restitution: 0.12,
    durability: 50,
    damageResistance: 1.7,
    scoreValue: 165,
    flammable: true,
    cryoVulnerable: false,
    colors: {
      base: '#385472',
      highlight: '#527396',
      mortar: '#203347',
      damaged: '#2D435B',
      critical: '#1E2E40',
      debris: '#476585',
      threeHex: 0x344f6e,
      threeRoughness: 0.58,
      threeMetalness: 0.2,
    },
  },
};

export const MATERIAL_LIST: MaterialSpec[] = Object.values(MATERIALS);
