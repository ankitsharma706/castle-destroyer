import { DynastyKey } from '../assets/manifest';
import { MaterialId } from './materials';
import { ProjectileId } from './projectiles';

export interface CastleBlockBlueprint {
  /** Center X offset in arena coordinates relative to castleAnchorX (typically 840) */
  dx: number;
  /** Bottom Y offset upward from ground surface (0 = resting directly on ground) */
  bottomY: number;
  w: number;
  h: number;
  material: MaterialId;
  shape?: 'rect' | 'roof';
  role?: 'pillar' | 'beam' | 'wall' | 'tower' | 'gate' | 'roof' | 'keystone';
  /** Depth offset in 3D viewer for authentic architectural volume */
  z?: number;
  depth?: number;
}

export interface StructuralTieBlueprint {
  /** Index into blocks array */
  bodyA: number;
  bodyB: number;
  stiffness: number;
}

export interface ChapterDefinition {
  id: number;
  code: string;
  roman: string;
  dynastyId: DynastyKey;
  title: string;
  subtitle: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced' | 'Expert' | 'Final Boss';
  objectiveText: string;
  starThresholds: [number, number, number]; // 1-star, 2-star, 3-star destruction %
  mapPosition: { x: number; y: number }; // Percentage coordinates on campaign map
  markerVariant: 'outpost' | 'keep' | 'palace' | 'tower' | 'bridge' | 'citadel';
  windForce: number; // Horizontal atmospheric acceleration in Matter units (0 = calm)
  ammo: Partial<Record<ProjectileId, number>>;
  blocks: CastleBlockBlueprint[];
  ties?: StructuralTieBlueprint[];
}

export interface DynastyDefinition {
  id: DynastyKey;
  numeral: string;
  name: string;
  epithet: string;
  narrative: string;
  chapterRangeLabel: string;
  difficultySummary: string;
  environmentSummary: string;
  chapterIds: [number, number, number];
  audioProfile: 'princess' | 'dragon' | 'river' | 'shadow';
  mapRegionLabelPos: { x: number; y: number };
}

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
}

export const ACHIEVEMENTS: AchievementDefinition[] = [
  {
    id: 'first_breach',
    title: 'First Foundation Fallen',
    description: 'Complete Chapter 01 and breach the Forgotten Outpost.',
  },
  {
    id: 'chain_architect',
    title: 'Cascade Architect',
    description: 'Trigger 4 or more structural chain reactions in a single siege.',
  },
  {
    id: 'perfectionist',
    title: 'Sovereign Precision',
    description: 'Earn 3 Stars on any chapter by reaching 95% or greater destruction.',
  },
  {
    id: 'princess_conquered',
    title: 'Bloom Extinguished',
    description: 'Complete all three chapters of The Princess Dynasty.',
  },
  {
    id: 'dragon_conquered',
    title: 'Mountain Shattered',
    description: 'Complete all three chapters of The Dragon Dynasty.',
  },
  {
    id: 'river_conquered',
    title: 'Bridges Claimed',
    description: 'Complete all three chapters of The River Dynasty.',
  },
  {
    id: 'shadow_conquered',
    title: 'End of Dynasties',
    description: 'Complete all twelve chapters and bring down The Last Dynasty.',
  },
  {
    id: 'star_collector',
    title: 'Chronicler of Ruin',
    description: 'Earn at least 24 cumulative campaign stars across the realm.',
  },
];

export const DYNASTIES: DynastyDefinition[] = [
  {
    id: 'princess',
    numeral: 'DYNASTY I',
    name: 'THE PRINCESS DYNASTY',
    epithet: 'The Kingdom of Eternal Bloom',
    narrative:
      'Beyond the mountains lies a kingdom of magnificent limestone palaces, blue-spired pavilions, ancient canal bridges, and royal gardens. Your siege begins here.',
    chapterRangeLabel: 'CHAPTERS I — III',
    difficultySummary: 'Beginner to Intermediate',
    environmentSummary: 'Royal palaces, terraced flower gardens, slate-blue rooftops, canals, and valley waterfalls.',
    chapterIds: [1, 2, 3],
    audioProfile: 'princess',
    mapRegionLabelPos: { x: 22, y: 84 },
  },
  {
    id: 'dragon',
    numeral: 'DYNASTY II',
    name: 'THE DRAGON DYNASTY',
    epithet: 'The Citadel of Highland Stone',
    narrative:
      'High above the pine valleys rise granite keeps and watchtowers carved into sheer mountain peaks, guarded by waterfalls and iron-braced battlements.',
    chapterRangeLabel: 'CHAPTERS IV — VI',
    difficultySummary: 'Intermediate to Advanced',
    environmentSummary: 'Mountain fortresses, ancient stone beacon towers, dragon banners, and twin waterfalls.',
    chapterIds: [4, 5, 6],
    audioProfile: 'dragon',
    mapRegionLabelPos: { x: 24, y: 20 },
  },
  {
    id: 'river',
    numeral: 'DYNASTY III',
    name: 'THE RIVER DYNASTY',
    epithet: 'The Bastions of the Emerald Current',
    narrative:
      'Built upon fortified river islands and arched stone crossings, these timber-braced watermill strongholds command every bridge through the misty delta.',
    chapterRangeLabel: 'CHAPTERS VII — IX',
    difficultySummary: 'Advanced',
    environmentSummary: 'Emerald rivers, fortified islands, multi-arch stone bridges, conifer forests, and watermills.',
    chapterIds: [7, 8, 9],
    audioProfile: 'river',
    mapRegionLabelPos: { x: 64, y: 25 },
  },
  {
    id: 'shadow',
    numeral: 'DYNASTY IV',
    name: 'THE SHADOW DYNASTY',
    epithet: 'The Strongholds of the Storm Coast',
    narrative:
      'Where sheer basalt cliffs meet turbulent northern seas, the last dynasty stands behind reinforced granite viaducts beneath gathering storm clouds.',
    chapterRangeLabel: 'CHAPTERS X — XII',
    difficultySummary: 'Expert to Final Boss',
    environmentSummary: 'Dark basalt castles, coastal sea cliffs, storm clouds, driving rain, and turbulent seas.',
    chapterIds: [10, 11, 12],
    audioProfile: 'shadow',
    mapRegionLabelPos: { x: 77, y: 86 },
  },
];

// Helper to construct cleanly stacked, statically stable structural bays with zero initial overlap
function bay(
  centerX: number,
  baseY: number,
  spanWidth: number,
  pillarH: number,
  pillarW: number,
  pillarMat: MaterialId,
  lintelH: number,
  lintelMat: MaterialId,
  z = 0,
): CastleBlockBlueprint[] {
  const halfOffset = spanWidth / 2 - pillarW / 2;
  return [
    {
      dx: centerX - halfOffset,
      bottomY: baseY,
      w: pillarW,
      h: pillarH,
      material: pillarMat,
      role: 'pillar',
      z,
    },
    {
      dx: centerX + halfOffset,
      bottomY: baseY,
      w: pillarW,
      h: pillarH,
      material: pillarMat,
      role: 'pillar',
      z,
    },
    {
      dx: centerX,
      bottomY: baseY + pillarH,
      w: spanWidth + 6,
      h: lintelH,
      material: lintelMat,
      role: 'beam',
      z,
    },
  ];
}

export const CHAPTERS: ChapterDefinition[] = [
  // ================= DYNASTY I — THE PRINCESS DYNASTY =================
  {
    id: 1,
    code: '01',
    roman: 'I',
    dynastyId: 'princess',
    title: 'The Forgotten Outpost',
    subtitle: 'Outer Watch of the Valley Canals',
    difficulty: 'Beginner',
    objectiveText:
      'Collapse the limestone watchtower and timber bridgehead. Aim for lower support columns to trigger a clean chain collapse.',
    starThresholds: [60, 80, 95],
    mapPosition: { x: 13, y: 74 },
    markerVariant: 'outpost',
    windForce: 0,
    ammo: { standard_stone: 5 },
    blocks: [
      // Left outer timber gate arch
      ...bay(-95, 0, 74, 72, 16, 'wood', 16, 'wood'),
      { dx: -95, bottomY: 88, w: 68, h: 36, material: 'roof_slate', shape: 'roof', role: 'roof' },
      // Central dressed limestone keep
      ...bay(12, 0, 96, 86, 20, 'limestone', 18, 'wood'),
      ...bay(12, 104, 78, 72, 18, 'limestone', 16, 'limestone'),
      { dx: 12, bottomY: 192, w: 84, h: 46, material: 'roof_slate', shape: 'roof', role: 'roof' },
      // Interior fragile timber core
      { dx: 12, bottomY: 0, w: 20, h: 60, material: 'wood', role: 'keystone' },
      // Right garden wall
      { dx: 96, bottomY: 0, w: 22, h: 78, material: 'limestone', role: 'wall' },
      { dx: 96, bottomY: 78, w: 28, h: 20, material: 'limestone', role: 'tower' },
    ],
  },
  {
    id: 2,
    code: '02',
    roman: 'II',
    dynastyId: 'princess',
    title: 'The Royal Garden Fortress',
    subtitle: 'Terraced Pavilion & Swan Colonnade',
    difficulty: 'Beginner',
    objectiveText:
      'Dismantle the twin limestone colonnades and central fountain hall. Heavy Iron shot is now available to shatter stone piers.',
    starThresholds: [60, 80, 95],
    mapPosition: { x: 26, y: 72 },
    markerVariant: 'keep',
    windForce: 0,
    ammo: { standard_stone: 4, heavy_iron: 2 },
    blocks: [
      // Left garden colonnade
      ...bay(-112, 0, 84, 82, 18, 'limestone', 16, 'limestone'),
      ...bay(-112, 98, 66, 62, 16, 'wood', 14, 'wood'),
      { dx: -112, bottomY: 174, w: 72, h: 40, material: 'roof_slate', shape: 'roof', role: 'roof' },
      // Center arched gallery
      ...bay(0, 0, 108, 82, 20, 'stone', 18, 'limestone'),
      { dx: 0, bottomY: 0, w: 24, h: 64, material: 'wood', role: 'gate' },
      ...bay(0, 100, 86, 74, 18, 'limestone', 16, 'limestone'),
      { dx: 0, bottomY: 190, w: 94, h: 48, material: 'roof_slate', shape: 'roof', role: 'roof' },
      // Right spire pavilion
      ...bay(112, 0, 84, 82, 18, 'limestone', 16, 'limestone'),
      ...bay(112, 98, 64, 62, 16, 'brick', 14, 'wood'),
      { dx: 112, bottomY: 174, w: 70, h: 40, material: 'roof_slate', shape: 'roof', role: 'roof' },
    ],
  },
  {
    id: 3,
    code: '03',
    roman: 'III',
    dynastyId: 'princess',
    title: 'The Palace of Eternal Bloom',
    subtitle: 'Grand Royal Spire of the Princess Dynasty',
    difficulty: 'Intermediate',
    objectiveText:
      'Bring down the multi-tiered royal palace and its three slate-blue spires to claim Dynasty I.',
    starThresholds: [60, 80, 95],
    mapPosition: { x: 35, y: 63 },
    markerVariant: 'palace',
    windForce: 0.00001,
    ammo: { standard_stone: 4, heavy_iron: 3 },
    blocks: [
      // Left terrace wing
      ...bay(-130, 0, 84, 84, 18, 'stone', 16, 'limestone'),
      ...bay(-130, 100, 68, 66, 16, 'limestone', 16, 'wood'),
      { dx: -130, bottomY: 182, w: 74, h: 44, material: 'roof_slate', shape: 'roof', role: 'roof' },
      // Central grand throne spire (3 tiers)
      ...bay(0, 0, 126, 92, 22, 'stone', 18, 'stone'),
      { dx: -20, bottomY: 0, w: 18, h: 74, material: 'wood', role: 'pillar' },
      { dx: 20, bottomY: 0, w: 18, h: 74, material: 'wood', role: 'pillar' },
      ...bay(0, 110, 98, 80, 20, 'limestone', 18, 'limestone'),
      ...bay(0, 208, 72, 66, 16, 'limestone', 16, 'wood'),
      { dx: 0, bottomY: 290, w: 80, h: 56, material: 'roof_slate', shape: 'roof', role: 'roof' },
      // Right canal wing
      ...bay(130, 0, 84, 84, 18, 'stone', 16, 'limestone'),
      ...bay(130, 100, 68, 66, 16, 'brick', 16, 'wood'),
      { dx: 130, bottomY: 182, w: 74, h: 44, material: 'roof_slate', shape: 'roof', role: 'roof' },
    ],
  },

  // ================= DYNASTY II — THE DRAGON DYNASTY =================
  {
    id: 4,
    code: '04',
    roman: 'IV',
    dynastyId: 'dragon',
    title: 'The Mountain Keep',
    subtitle: 'Granite Bastion Above the Pine Gorge',
    difficulty: 'Intermediate',
    objectiveText:
      'Shatter the outer granite curtain wall and topple the central keep. Reinforced Stone boulders unlock for heavy masonry walls.',
    starThresholds: [60, 80, 95],
    mapPosition: { x: 29, y: 47 },
    markerVariant: 'keep',
    windForce: -0.000018,
    ammo: { standard_stone: 3, heavy_iron: 2, reinforced_stone: 2 },
    blocks: [
      // Outer granite shield wall
      { dx: -146, bottomY: 0, w: 26, h: 98, material: 'reinforced_stone', role: 'wall' },
      { dx: -146, bottomY: 98, w: 32, h: 20, material: 'stone', role: 'tower' },
      // Timber barracks bay
      ...bay(-72, 0, 86, 78, 18, 'stone', 16, 'wood'),
      { dx: -72, bottomY: 94, w: 80, h: 36, material: 'brick', role: 'wall' },
      // Main Mountain Towerhouse (Clegane / highland keep silhouette)
      ...bay(34, 0, 108, 94, 22, 'stone', 18, 'stone'),
      ...bay(34, 112, 92, 82, 20, 'stone', 18, 'stone'),
      ...bay(34, 212, 76, 68, 18, 'brick', 16, 'wood'),
      { dx: 34, bottomY: 296, w: 84, h: 44, material: 'roof_slate', shape: 'roof', role: 'roof' },
      // Rear bastion
      ...bay(134, 0, 68, 86, 18, 'stone', 16, 'stone'),
      { dx: 134, bottomY: 102, w: 62, h: 34, material: 'stone', role: 'tower' },
    ],
  },
  {
    id: 5,
    code: '05',
    roman: 'V',
    dynastyId: 'dragon',
    title: 'The Sentinel Tower',
    subtitle: 'Highland Beacon Watch of the Peaks',
    difficulty: 'Intermediate',
    objectiveText:
      'Topple the towering stone beacon spire protected by dual courtyard ramparts. Use Elastic Projectiles to ricochet inside the bailey.',
    starThresholds: [60, 80, 95],
    mapPosition: { x: 22, y: 31 },
    markerVariant: 'tower',
    windForce: -0.000024,
    ammo: { standard_stone: 2, heavy_iron: 2, reinforced_stone: 2, elastic_sphere: 2 },
    blocks: [
      // Outer gatehouse rampart
      ...bay(-128, 0, 74, 96, 20, 'stone', 18, 'stone'),
      { dx: -128, bottomY: 114, w: 72, h: 24, material: 'reinforced_stone', role: 'tower' },
      // Courtyard timber hall
      ...bay(-34, 0, 82, 70, 16, 'wood', 14, 'wood'),
      { dx: -34, bottomY: 84, w: 76, h: 34, material: 'brick', shape: 'roof', role: 'roof' },
      // Towering Sentinel Beacon (4 tiers tall!)
      ...bay(66, 0, 96, 86, 22, 'reinforced_stone', 18, 'stone'),
      ...bay(66, 104, 84, 78, 20, 'stone', 18, 'stone'),
      ...bay(66, 200, 72, 72, 18, 'stone', 16, 'wood'),
      ...bay(66, 288, 60, 56, 16, 'stone', 14, 'iron'),
      { dx: 66, bottomY: 358, w: 40, h: 28, material: 'brick', role: 'keystone' },
      // Flanking watch turret
      { dx: 146, bottomY: 0, w: 26, h: 110, material: 'stone', role: 'wall' },
      { dx: 146, bottomY: 110, w: 34, h: 22, material: 'stone', role: 'tower' },
    ],
  },
  {
    id: 6,
    code: '06',
    roman: 'VI',
    dynastyId: 'dragon',
    title: 'The Dragon Citadel',
    subtitle: 'Fortified Twin-Waterfall Grand Palace',
    difficulty: 'Advanced',
    objectiveText:
      'Destroy the grand iron-braced Dragon Citadel and its twin flanking towers to complete Dynasty II.',
    starThresholds: [62, 82, 95],
    mapPosition: { x: 37, y: 24 },
    markerVariant: 'citadel',
    windForce: -0.000028,
    ammo: { standard_stone: 2, heavy_iron: 2, reinforced_stone: 3, elastic_sphere: 2 },
    blocks: [
      // Left Dragon Banner Tower
      ...bay(-134, 0, 82, 92, 20, 'reinforced_stone', 18, 'stone'),
      ...bay(-134, 110, 72, 76, 18, 'stone', 16, 'stone'),
      { dx: -134, bottomY: 202, w: 78, h: 46, material: 'roof_slate', shape: 'roof', role: 'roof' },
      // Central Grand Arch Hall
      ...bay(0, 0, 140, 102, 24, 'reinforced_stone', 20, 'iron'),
      { dx: 0, bottomY: 0, w: 22, h: 86, material: 'wood', role: 'gate' },
      ...bay(0, 122, 112, 86, 20, 'stone', 18, 'stone'),
      ...bay(0, 226, 86, 72, 18, 'limestone', 16, 'wood'),
      { dx: 0, bottomY: 314, w: 94, h: 52, material: 'roof_slate', shape: 'roof', role: 'roof' },
      // Right Dragon Banner Tower
      ...bay(134, 0, 82, 92, 20, 'reinforced_stone', 18, 'stone'),
      ...bay(134, 110, 72, 76, 18, 'stone', 16, 'stone'),
      { dx: 134, bottomY: 202, w: 78, h: 46, material: 'roof_slate', shape: 'roof', role: 'roof' },
    ],
  },

  // ================= DYNASTY III — THE RIVER DYNASTY =================
  {
    id: 7,
    code: '07',
    roman: 'VII',
    dynastyId: 'river',
    title: 'The River Gate',
    subtitle: 'Watermill Bastion & Portcullis Lock',
    difficulty: 'Advanced',
    objectiveText:
      'Breach the timber watermill and fortified river gatehouse. Fire Projectiles unlock to ignite wooden frameworks and rafters.',
    starThresholds: [62, 82, 95],
    mapPosition: { x: 52, y: 41 },
    markerVariant: 'bridge',
    windForce: 0.000018,
    ammo: { heavy_iron: 2, reinforced_stone: 2, elastic_sphere: 2, fire_orb: 3 },
    blocks: [
      // Timber watermill wing
      ...bay(-126, 0, 84, 84, 18, 'wood', 16, 'wood'),
      ...bay(-126, 100, 70, 64, 16, 'wood', 14, 'wood'),
      { dx: -126, bottomY: 178, w: 76, h: 42, material: 'roof_slate', shape: 'roof', role: 'roof' },
      // Stone River Gatehouse
      ...bay(-4, 0, 114, 96, 22, 'stone', 18, 'stone'),
      { dx: -4, bottomY: 0, w: 28, h: 78, material: 'wood', role: 'gate' },
      ...bay(-4, 114, 92, 78, 18, 'brick', 16, 'wood'),
      { dx: -4, bottomY: 208, w: 98, h: 46, material: 'roof_slate', shape: 'roof', role: 'roof' },
      // Eastern dock watchtower
      ...bay(118, 0, 80, 92, 20, 'stone', 18, 'stone'),
      ...bay(118, 110, 66, 68, 16, 'stone', 16, 'wood'),
      { dx: 118, bottomY: 194, w: 72, h: 40, material: 'roof_slate', shape: 'roof', role: 'roof' },
    ],
  },
  {
    id: 8,
    code: '08',
    roman: 'VIII',
    dynastyId: 'river',
    title: 'The Fortress of Bridges',
    subtitle: 'Spanning Stone Viaduct & Twin Keep',
    difficulty: 'Advanced',
    objectiveText:
      'Sever the elevated bridge spans connecting the twin river towers so the upper roadway collapses into the delta.',
    starThresholds: [64, 82, 95],
    mapPosition: { x: 65, y: 35 },
    markerVariant: 'bridge',
    windForce: 0.000022,
    ammo: { heavy_iron: 2, reinforced_stone: 2, elastic_sphere: 2, fire_orb: 3 },
    blocks: [
      // Western bridge pier & tower
      ...bay(-144, 0, 78, 104, 20, 'reinforced_stone', 18, 'stone'),
      ...bay(-144, 122, 66, 76, 18, 'stone', 16, 'wood'),
      { dx: -144, bottomY: 214, w: 72, h: 42, material: 'roof_slate', shape: 'roof', role: 'roof' },
      // Central river pier + upper bridge deck
      ...bay(-14, 0, 118, 104, 22, 'stone', 20, 'wood'),
      ...bay(-14, 124, 96, 76, 18, 'wood', 16, 'brick'),
      { dx: -14, bottomY: 216, w: 92, h: 40, material: 'roof_slate', shape: 'roof', role: 'roof' },
      // Eastern island bastion
      ...bay(126, 0, 94, 104, 22, 'reinforced_stone', 18, 'stone'),
      ...bay(126, 122, 80, 82, 18, 'stone', 16, 'stone'),
      ...bay(126, 220, 66, 62, 16, 'brick', 14, 'wood'),
      { dx: 126, bottomY: 296, w: 72, h: 42, material: 'roof_slate', shape: 'roof', role: 'roof' },
    ],
  },
  {
    id: 9,
    code: '09',
    roman: 'IX',
    dynastyId: 'river',
    title: 'The Kingdom Beneath the Mist',
    subtitle: 'Fortified Island Sanctuary of the River Lords',
    difficulty: 'Advanced',
    objectiveText:
      'Overcome the multi-walled island citadel shrouded in valley mist to unlock the final Storm Coast dynasty.',
    starThresholds: [65, 83, 95],
    mapPosition: { x: 76, y: 46 },
    markerVariant: 'citadel',
    windForce: -0.000025,
    ammo: { heavy_iron: 2, reinforced_stone: 3, elastic_sphere: 2, fire_orb: 3 },
    blocks: [
      // Outer island curtain wall
      { dx: -162, bottomY: 0, w: 24, h: 108, material: 'reinforced_stone', role: 'wall' },
      { dx: -162, bottomY: 108, w: 30, h: 20, material: 'stone', role: 'tower' },
      // Timber inner court
      ...bay(-94, 0, 80, 88, 18, 'wood', 16, 'wood'),
      ...bay(-94, 104, 68, 70, 16, 'brick', 14, 'wood'),
      { dx: -94, bottomY: 188, w: 74, h: 40, material: 'roof_slate', shape: 'roof', role: 'roof' },
      // Grand Mist Keep
      ...bay(16, 0, 114, 98, 22, 'reinforced_stone', 20, 'iron'),
      ...bay(16, 118, 96, 86, 20, 'stone', 18, 'stone'),
      ...bay(16, 222, 76, 74, 18, 'stone', 16, 'wood'),
      { dx: 16, bottomY: 312, w: 84, h: 52, material: 'roof_slate', shape: 'roof', role: 'roof' },
      // Rear mill tower
      ...bay(134, 0, 84, 96, 20, 'stone', 18, 'wood'),
      ...bay(134, 114, 70, 74, 16, 'wood', 16, 'wood'),
      { dx: 134, bottomY: 204, w: 76, h: 42, material: 'roof_slate', shape: 'roof', role: 'roof' },
    ],
  },

  // ================= DYNASTY IV — THE SHADOW DYNASTY =================
  {
    id: 10,
    code: '10',
    roman: 'X',
    dynastyId: 'shadow',
    title: 'The Silent Stronghold',
    subtitle: 'Basalt Sea-Cliff Garrison',
    difficulty: 'Expert',
    objectiveText:
      'Fracture the heavy basalt foundations using newly unlocked Frost Projectiles to weaken reinforced stone and iron supports.',
    starThresholds: [65, 83, 95],
    mapPosition: { x: 68, y: 66 },
    markerVariant: 'keep',
    windForce: -0.000038,
    ammo: { heavy_iron: 2, reinforced_stone: 2, fire_orb: 2, frost_orb: 3 },
    blocks: [
      // Cliffside basalt breakwater tower
      ...bay(-138, 0, 84, 102, 22, 'reinforced_stone', 18, 'iron'),
      ...bay(-138, 120, 70, 76, 18, 'reinforced_stone', 16, 'stone'),
      { dx: -138, bottomY: 212, w: 74, h: 42, material: 'roof_slate', shape: 'roof', role: 'roof' },
      // Iron-bound central stronghold
      ...bay(-10, 0, 122, 102, 24, 'iron', 20, 'reinforced_stone'),
      { dx: -10, bottomY: 0, w: 22, h: 80, material: 'stone', role: 'keystone' },
      ...bay(-10, 122, 102, 86, 20, 'reinforced_stone', 18, 'stone'),
      ...bay(-10, 226, 78, 68, 18, 'stone', 16, 'iron'),
      { dx: -10, bottomY: 310, w: 84, h: 46, material: 'roof_slate', shape: 'roof', role: 'roof' },
      // East garrison
      ...bay(122, 0, 88, 102, 20, 'reinforced_stone', 18, 'stone'),
      ...bay(122, 120, 74, 76, 18, 'stone', 16, 'wood'),
      { dx: 122, bottomY: 212, w: 80, h: 42, material: 'roof_slate', shape: 'roof', role: 'roof' },
    ],
  },
  {
    id: 11,
    code: '11',
    roman: 'XI',
    dynastyId: 'shadow',
    title: 'The Fortress of Storms',
    subtitle: 'Sea-Arch Viaduct & Twin Bastions',
    difficulty: 'Expert',
    objectiveText:
      'Compensate for strong coastal headwinds and shatter the iron-ribbed storm bastions spanning the sea cliffs.',
    starThresholds: [65, 84, 95],
    mapPosition: { x: 81, y: 69 },
    markerVariant: 'tower',
    windForce: -0.000046,
    ammo: { heavy_iron: 2, reinforced_stone: 2, elastic_sphere: 2, fire_orb: 2, frost_orb: 3 },
    blocks: [
      // Seaward round-tower bastion
      ...bay(-152, 0, 82, 108, 22, 'reinforced_stone', 18, 'iron'),
      ...bay(-152, 126, 70, 82, 18, 'reinforced_stone', 16, 'stone'),
      { dx: -152, bottomY: 224, w: 72, h: 28, material: 'iron', role: 'tower' },
      // Arched sea viaduct gallery
      ...bay(-32, 0, 114, 108, 22, 'stone', 20, 'reinforced_stone'),
      ...bay(-32, 128, 94, 78, 18, 'wood', 16, 'stone'),
      { dx: -32, bottomY: 222, w: 92, h: 44, material: 'roof_slate', shape: 'roof', role: 'roof' },
      // Storm Spire Keep
      ...bay(104, 0, 114, 108, 24, 'iron', 20, 'iron'),
      ...bay(104, 128, 96, 88, 20, 'reinforced_stone', 18, 'stone'),
      ...bay(104, 234, 76, 74, 18, 'stone', 16, 'wood'),
      { dx: 104, bottomY: 324, w: 84, h: 52, material: 'roof_slate', shape: 'roof', role: 'roof' },
    ],
  },
  {
    id: 12,
    code: '12',
    roman: 'XII',
    dynastyId: 'shadow',
    title: 'The Last Dynasty',
    subtitle: 'Grand Obsidian Citadel of the Storm Coast',
    difficulty: 'Final Boss',
    objectiveText:
      'Combine Frost shockwaves, Fire ignition, and Heavy Iron momentum to bring down the monumental final citadel and end the era of dynasties.',
    starThresholds: [68, 85, 95],
    mapPosition: { x: 88, y: 78 },
    markerVariant: 'citadel',
    windForce: -0.000052,
    ammo: {
      heavy_iron: 2,
      reinforced_stone: 3,
      elastic_sphere: 2,
      fire_orb: 3,
      frost_orb: 3,
    },
    blocks: [
      // Outer coastal barbican wall
      { dx: -178, bottomY: 0, w: 26, h: 118, material: 'reinforced_stone', role: 'wall' },
      { dx: -178, bottomY: 118, w: 34, h: 24, material: 'iron', role: 'tower' },
      // West Shadow Bastion
      ...bay(-112, 0, 84, 104, 22, 'reinforced_stone', 18, 'iron'),
      ...bay(-112, 122, 72, 82, 18, 'stone', 16, 'wood'),
      ...bay(-112, 220, 60, 62, 16, 'stone', 14, 'stone'),
      { dx: -112, bottomY: 296, w: 66, h: 42, material: 'roof_slate', shape: 'roof', role: 'roof' },
      // Grand Obsidian Citadel Core (4 tiers)
      ...bay(6, 0, 128, 108, 24, 'iron', 22, 'iron'),
      { dx: -22, bottomY: 0, w: 20, h: 86, material: 'wood', role: 'pillar' },
      { dx: 34, bottomY: 0, w: 20, h: 86, material: 'wood', role: 'pillar' },
      ...bay(6, 130, 108, 92, 22, 'reinforced_stone', 18, 'reinforced_stone'),
      ...bay(6, 240, 88, 78, 18, 'stone', 16, 'iron'),
      ...bay(6, 334, 68, 62, 16, 'reinforced_stone', 14, 'wood'),
      { dx: 6, bottomY: 410, w: 78, h: 56, material: 'roof_slate', shape: 'roof', role: 'roof' },
      // East Storm Keep
      ...bay(130, 0, 92, 104, 22, 'reinforced_stone', 18, 'iron'),
      ...bay(130, 122, 76, 84, 18, 'reinforced_stone', 16, 'stone'),
      ...bay(130, 222, 64, 62, 16, 'brick', 14, 'wood'),
      { dx: 130, bottomY: 298, w: 70, h: 44, material: 'roof_slate', shape: 'roof', role: 'roof' },
    ],
  },
];

export function getDynastyById(id: string | undefined): DynastyDefinition {
  return DYNASTIES.find((d) => d.id === id) ?? DYNASTIES[0];
}

export function getChapterById(id: number): ChapterDefinition {
  return CHAPTERS.find((c) => c.id === id) ?? CHAPTERS[0];
}
