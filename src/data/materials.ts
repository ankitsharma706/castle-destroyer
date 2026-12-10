export type MaterialId =
  | 'wood'
  | 'brick'
  | 'limestone'
  | 'granite'
  | 'stone'
  | 'reinforced_stone'
  | 'iron'
  | 'river_stone'
  | 'basalt'
  | 'obsidian'
  | 'roof_slate';

export interface MaterialSpec {
  id: MaterialId;
  name: string;
  shortLabel: string;
  density: number; // Matter.js density
  friction: number;
  restitution: number;
  damageResistance: number; // Baseline kinetic impact threshold
  flammable: boolean;
  cryoVulnerable: boolean;
  textureKind:
    | 'timber'
    | 'brick'
    | 'limestone'
    | 'granite'
    | 'masonry'
    | 'iron'
    | 'moss_stone'
    | 'basalt'
    | 'obsidian'
    | 'slate';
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
    name: 'Seasoned Timber',
    shortLabel: 'Timber',
    density: 0.0014,
    friction: 0.68,
    restitution: 0.14,
    damageResistance: 1.0,
    flammable: true,
    cryoVulnerable: false,
    textureKind: 'timber',
    colors: {
      base: '#755338',
      highlight: '#966E4C',
      mortar: '#442D1B',
      damaged: '#5E412A',
      critical: '#3E291A',
      debris: '#8B6544',
      threeHex: 0x6f4e34,
      threeRoughness: 0.86,
      threeMetalness: 0.04,
    },
  },
  brick: {
    id: 'brick',
    name: 'Weathered Brick',
    shortLabel: 'Brick',
    density: 0.0022,
    friction: 0.76,
    restitution: 0.1,
    damageResistance: 1.55,
    flammable: false,
    cryoVulnerable: true,
    textureKind: 'brick',
    colors: {
      base: '#8D5848',
      highlight: '#AA725F',
      mortar: '#57372D',
      damaged: '#744537',
      critical: '#512E24',
      debris: '#9A6352',
      threeHex: 0x875243,
      threeRoughness: 0.86,
      threeMetalness: 0.02,
    },
  },
  limestone: {
    id: 'limestone',
    name: 'Royal Limestone',
    shortLabel: 'Limestone',
    density: 0.0024,
    friction: 0.78,
    restitution: 0.08,
    damageResistance: 1.9,
    flammable: false,
    cryoVulnerable: true,
    textureKind: 'limestone',
    colors: {
      base: '#CFC8B4',
      highlight: '#E5DFCE',
      mortar: '#968F7E',
      damaged: '#B2AB97',
      critical: '#878070',
      debris: '#D6CFC0',
      threeHex: 0xc9c2ae,
      threeRoughness: 0.82,
      threeMetalness: 0.03,
    },
  },
  granite: {
    id: 'granite',
    name: 'Highland Granite',
    shortLabel: 'Granite',
    density: 0.0031,
    friction: 0.84,
    restitution: 0.06,
    damageResistance: 2.4,
    flammable: false,
    cryoVulnerable: true,
    textureKind: 'granite',
    colors: {
      base: '#828783',
      highlight: '#A0A6A1',
      mortar: '#4E5350',
      damaged: '#6B706C',
      critical: '#494E4A',
      debris: '#8E9490',
      threeHex: 0x7e837f,
      threeRoughness: 0.88,
      threeMetalness: 0.05,
    },
  },
  stone: {
    id: 'stone',
    name: 'Cut Fortress Stone',
    shortLabel: 'Cut Stone',
    density: 0.0033,
    friction: 0.85,
    restitution: 0.06,
    damageResistance: 2.75,
    flammable: false,
    cryoVulnerable: true,
    textureKind: 'masonry',
    colors: {
      base: '#757D78',
      highlight: '#959E98',
      mortar: '#454C48',
      damaged: '#5D6560',
      critical: '#3F4541',
      debris: '#838C86',
      threeHex: 0x727a75,
      threeRoughness: 0.88,
      threeMetalness: 0.05,
    },
  },
  reinforced_stone: {
    id: 'reinforced_stone',
    name: 'Reinforced Stone',
    shortLabel: 'Reinforced',
    density: 0.0038,
    friction: 0.88,
    restitution: 0.05,
    damageResistance: 3.3,
    flammable: false,
    cryoVulnerable: true,
    textureKind: 'masonry',
    colors: {
      base: '#5C6460',
      highlight: '#79837E',
      mortar: '#333936',
      damaged: '#48504C',
      critical: '#313734',
      debris: '#69726D',
      threeHex: 0x59615d,
      threeRoughness: 0.82,
      threeMetalness: 0.12,
    },
  },
  iron: {
    id: 'iron',
    name: 'Forged Iron & Timber',
    shortLabel: 'Iron',
    density: 0.0049,
    friction: 0.74,
    restitution: 0.16,
    damageResistance: 4.1,
    flammable: false,
    cryoVulnerable: true,
    textureKind: 'iron',
    colors: {
      base: '#3D464B',
      highlight: '#64727A',
      mortar: '#1F2529',
      damaged: '#31393D',
      critical: '#21272A',
      debris: '#525E65',
      threeHex: 0x3b4449,
      threeRoughness: 0.38,
      threeMetalness: 0.82,
    },
  },
  river_stone: {
    id: 'river_stone',
    name: 'Mossy River Stone',
    shortLabel: 'River Stone',
    density: 0.0034,
    friction: 0.82,
    restitution: 0.06,
    damageResistance: 3.5,
    flammable: false,
    cryoVulnerable: true,
    textureKind: 'moss_stone',
    colors: {
      base: '#6C786F',
      highlight: '#8B988E',
      mortar: '#3D483F',
      damaged: '#576259',
      critical: '#3B443D',
      debris: '#79857C',
      threeHex: 0x67746a,
      threeRoughness: 0.86,
      threeMetalness: 0.04,
    },
  },
  basalt: {
    id: 'basalt',
    name: 'Volcanic Black Basalt',
    shortLabel: 'Basalt',
    density: 0.0046,
    friction: 0.9,
    restitution: 0.05,
    damageResistance: 4.5,
    flammable: false,
    cryoVulnerable: true,
    textureKind: 'basalt',
    colors: {
      base: '#343A3B',
      highlight: '#4D5557',
      mortar: '#1B1F20',
      damaged: '#282D2E',
      critical: '#1B1E1F',
      debris: '#41494A',
      threeHex: 0x323839,
      threeRoughness: 0.8,
      threeMetalness: 0.1,
    },
  },
  obsidian: {
    id: 'obsidian',
    name: 'Obsidian Composite',
    shortLabel: 'Obsidian',
    density: 0.0052,
    friction: 0.88,
    restitution: 0.08,
    damageResistance: 5.2,
    flammable: false,
    cryoVulnerable: true,
    textureKind: 'obsidian',
    colors: {
      base: '#24272D',
      highlight: '#404652',
      mortar: '#111317',
      damaged: '#1B1E23',
      critical: '#121418',
      debris: '#333842',
      threeHex: 0x22252b,
      threeRoughness: 0.48,
      threeMetalness: 0.36,
    },
  },
  roof_slate: {
    id: 'roof_slate',
    name: 'Royal Slate Roof',
    shortLabel: 'Slate Roof',
    density: 0.0018,
    friction: 0.65,
    restitution: 0.12,
    damageResistance: 1.3,
    flammable: true,
    cryoVulnerable: false,
    textureKind: 'slate',
    colors: {
      base: '#3D546B',
      highlight: '#57738F',
      mortar: '#223140',
      damaged: '#314457',
      critical: '#202E3B',
      debris: '#49637D',
      threeHex: 0x3a5168,
      threeRoughness: 0.58,
      threeMetalness: 0.18,
    },
  },
};

export const MATERIAL_LIST: MaterialSpec[] = Object.values(MATERIALS);
