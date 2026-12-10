import { DynastyKey } from '../assets/manifest';
import { SpecialObjectiveSpec } from '../game/progression/chapterObjectives';
import { CastleBlockBlueprint, ComponentRole, DefensiveLayer } from '../game/structures/wallFactory';
import { WallTypeId } from './walls';
import { ProjectileId } from './projectiles';
import { MaterialId } from './materials';

export interface ChapterDefinition {
  id: number;
  code: string;
  roman: string;
  dynastyId: DynastyKey;
  title: string;
  subtitle: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced' | 'Expert' | 'Final Boss';
  objectiveText: string;
  requiredScore: number;
  requiredDestructionPercent: number;
  advancedScoreTarget: number;
  starThresholds: [number, number, number]; // [1-star %, 2-star %, 3-star %]
  specialObjectives: SpecialObjectiveSpec[];
  mapPosition: { x: number; y: number };
  markerVariant: 'outpost' | 'keep' | 'palace' | 'tower' | 'bridge' | 'citadel';
  windForce: number;
  ammo: Partial<Record<ProjectileId, number>>;
  blocks: CastleBlockBlueprint[];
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
    description: 'Complete Chapter 01 and breach the Wooden Palisade outpost.',
  },
  {
    id: 'chain_architect',
    title: 'Cascade Architect',
    description: 'Trigger 4 or more structural chain reactions in a single siege.',
  },
  {
    id: 'perfectionist',
    title: 'Sovereign Precision',
    description: 'Earn 3 Stars on any chapter by reaching 95% destruction and its advanced score target.',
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
    description: 'Complete all twelve chapters and topple the Imperial Dynasty Wall.',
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
      'Beyond the valley canals rise timber outposts, brick gatehouses, and ivory limestone palaces crowned with slate spires. Your siege begins at their outer walls.',
    chapterRangeLabel: 'CHAPTERS I — III',
    difficultySummary: 'Beginner to Intermediate',
    environmentSummary: 'Timber palisades, weathered brick gatehouses, royal limestone colonnades, and terraced gardens.',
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
      'High above the pine valleys stand granite mountain keeps, braced sentinel beacons, and iron-plated citadels guarded by twin waterfalls and mountain winds.',
    chapterRangeLabel: 'CHAPTERS IV — VI',
    difficultySummary: 'Intermediate to Advanced',
    environmentSummary: 'Granite fortresses, reinforced stone piers, iron-clad towers, and highland gorges.',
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
      'Anchored in mossy river deltas, double-layered island castles and elevated arched crossings defend every waterway through the mist.',
    chapterRangeLabel: 'CHAPTERS VII — IX',
    difficultySummary: 'Advanced',
    environmentSummary: 'Moss-covered river walls, portcullis bridges, double-layer curtains, and elevated platforms.',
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
      'Upon dark volcanic sea cliffs, black basalt towers and obsidian imperial battlements endure coastal gales—awaiting your heaviest frost, fire, and iron ordnance.',
    chapterRangeLabel: 'CHAPTERS X — XII',
    difficultySummary: 'Expert to Final Boss',
    environmentSummary: 'Volcanic black basalt, obsidian composite bastions, sea-arch storm walls, and driving rain.',
    chapterIds: [10, 11, 12],
    audioProfile: 'shadow',
    mapRegionLabelPos: { x: 77, y: 86 },
  },
];

interface BayOptions {
  wallType: WallTypeId;
  pillarMat?: MaterialId;
  beamMat?: MaterialId;
  pillarRole?: ComponentRole;
  beamRole?: ComponentRole;
  layer?: DefensiveLayer;
  pillarHp?: number;
  beamHp?: number;
  pillarReward?: number;
  beamReward?: number;
  z?: number;
}

/** Constructs a cleanly stacked, statically stable structural bay with zero initial overlap */
function bay(
  centerX: number,
  baseY: number,
  spanWidth: number,
  pillarH: number,
  pillarW: number,
  lintelH: number,
  opts: BayOptions,
): CastleBlockBlueprint[] {
  const halfOffset = spanWidth / 2 - pillarW / 2;
  return [
    {
      dx: centerX - halfOffset,
      bottomY: baseY,
      w: pillarW,
      h: pillarH,
      wallType: opts.wallType,
      material: opts.pillarMat,
      role: opts.pillarRole ?? 'pillar',
      layer: opts.layer ?? 'core',
      healthOverride: opts.pillarHp,
      rewardOverride: opts.pillarReward,
      z: opts.z ?? 0,
    },
    {
      dx: centerX + halfOffset,
      bottomY: baseY,
      w: pillarW,
      h: pillarH,
      wallType: opts.wallType,
      material: opts.pillarMat,
      role: opts.pillarRole ?? 'pillar',
      layer: opts.layer ?? 'core',
      healthOverride: opts.pillarHp,
      rewardOverride: opts.pillarReward,
      z: opts.z ?? 0,
    },
    {
      dx: centerX,
      bottomY: baseY + pillarH,
      w: spanWidth + 6,
      h: lintelH,
      wallType: opts.wallType,
      material: opts.beamMat,
      role: opts.beamRole ?? 'beam',
      layer: opts.layer ?? 'core',
      healthOverride: opts.beamHp,
      rewardOverride: opts.beamReward,
      z: opts.z ?? 0,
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
    subtitle: 'Simple Wooden Defensive Wall',
    difficulty: 'Beginner',
    objectiveText:
      'Breach the Wooden Palisade line and collapse the timber watchtower. Target lower palisade posts to drop the upper planking.',
    requiredScore: 500,
    requiredDestructionPercent: 60,
    advancedScoreTarget: 1000,
    starThresholds: [60, 85, 95],
    specialObjectives: [
      {
        id: 'ch01_components',
        type: 'destroy_components',
        label: 'Destroy 6 Wooden Palisade Sections',
        targetCount: 6,
      },
    ],
    mapPosition: { x: 13, y: 74 },
    markerVariant: 'outpost',
    windForce: 0,
    ammo: { standard_stone: 8 },
    blocks: [
      // Outer low timber palisade stakes
      { dx: -128, bottomY: 0, w: 22, h: 72, wallType: 'wooden_palisade', role: 'palisade', layer: 'outer' },
      { dx: -102, bottomY: 0, w: 22, h: 82, wallType: 'wooden_palisade', role: 'palisade', layer: 'outer' },
      // Central timber palisade wall & crossbeam (2 tiers)
      ...bay(-22, 0, 92, 78, 20, 18, {
        wallType: 'wooden_palisade',
        pillarRole: 'support',
        beamRole: 'wall',
        pillarReward: 50,
        beamReward: 100,
      }),
      { dx: -22, bottomY: 96, w: 86, h: 36, wallType: 'wooden_palisade', material: 'roof_slate', shape: 'roof', role: 'roof' },
      // Rear small wooden watchtower
      ...bay(84, 0, 74, 80, 18, 16, {
        wallType: 'wooden_palisade',
        pillarRole: 'support',
        beamRole: 'beam',
        pillarReward: 50,
      }),
      {
        dx: 84,
        bottomY: 96,
        w: 64,
        h: 56,
        wallType: 'wooden_palisade',
        role: 'tower',
        rewardOverride: 500,
        banner: { color: '#4A6E8C', emblem: 'princess' },
      },
      { dx: 84, bottomY: 152, w: 72, h: 38, wallType: 'wooden_palisade', material: 'roof_slate', shape: 'roof', role: 'roof' },
    ],
  },
  {
    id: 2,
    code: '02',
    roman: 'II',
    dynastyId: 'princess',
    title: 'The Royal Garden Fortress',
    subtitle: 'Brick Wall with a Wooden Gate',
    difficulty: 'Beginner',
    objectiveText:
      'Shatter the weathered Brick Wall and breach its central Wooden Gate to collapse the guardhouse above.',
    requiredScore: 800,
    requiredDestructionPercent: 60,
    advancedScoreTarget: 1400,
    starThresholds: [60, 85, 95],
    specialObjectives: [
      {
        id: 'ch02_gate',
        type: 'destroy_gate',
        label: 'Destroy the Wooden Defensive Gate',
        targetCount: 1,
      },
    ],
    mapPosition: { x: 26, y: 72 },
    markerVariant: 'keep',
    windForce: 0,
    ammo: { standard_stone: 8 },
    blocks: [
      // Front Wooden Defensive Gate flanked by Brick Guardhouse
      {
        dx: -136,
        bottomY: 0,
        w: 36,
        h: 82,
        wallType: 'wooden_palisade',
        role: 'gate',
        healthOverride: 100,
        rewardOverride: 300,
      },
      ...bay(-64, 0, 88, 86, 20, 18, {
        wallType: 'brick_wall',
        pillarRole: 'pillar',
        beamRole: 'arch',
        pillarReward: 150,
      }),
      { dx: -64, bottomY: 104, w: 72, h: 24, wallType: 'brick_wall', role: 'battlement' },
      // Central Brick Keep & Watchtower
      ...bay(34, 0, 96, 88, 20, 18, {
        wallType: 'brick_wall',
        pillarRole: 'wall',
        beamRole: 'beam',
      }),
      {
        dx: 34,
        bottomY: 106,
        w: 82,
        h: 58,
        wallType: 'brick_wall',
        role: 'tower',
        rewardOverride: 500,
        banner: { color: '#4A6E8C', emblem: 'princess' },
      },
      { dx: 34, bottomY: 164, w: 90, h: 42, wallType: 'brick_wall', material: 'roof_slate', shape: 'roof', role: 'roof' },
      // Rear brick wing
      ...bay(134, 0, 72, 78, 18, 16, {
        wallType: 'brick_wall',
        pillarRole: 'wall',
        beamRole: 'beam',
      }),
      { dx: 134, bottomY: 94, w: 68, h: 36, wallType: 'brick_wall', material: 'roof_slate', shape: 'roof', role: 'roof' },
    ],
  },
  {
    id: 3,
    code: '03',
    roman: 'III',
    dynastyId: 'princess',
    title: 'The Palace of Eternal Bloom',
    subtitle: 'Royal Limestone Palace with Two Towers',
    difficulty: 'Intermediate',
    objectiveText:
      'Use newly unlocked Heavy Iron shot to shatter the ivory Royal Limestone piers and collapse both flanking palace towers.',
    requiredScore: 1200,
    requiredDestructionPercent: 65,
    advancedScoreTarget: 2200,
    starThresholds: [65, 85, 95],
    specialObjectives: [
      {
        id: 'ch03_towers',
        type: 'collapse_towers',
        label: 'Collapse Both Palace Towers',
        targetCount: 2,
      },
    ],
    mapPosition: { x: 35, y: 63 },
    markerVariant: 'palace',
    windForce: 0.00001,
    ammo: { standard_stone: 5, heavy_iron: 3 },
    blocks: [
      // Left Royal Limestone Tower
      ...bay(-124, 0, 82, 86, 20, 18, {
        wallType: 'royal_limestone',
        pillarRole: 'pillar',
        pillarReward: 150,
      }),
      {
        dx: -124,
        bottomY: 104,
        w: 72,
        h: 64,
        wallType: 'royal_limestone',
        role: 'tower',
        rewardOverride: 500,
        banner: { color: '#4A6E8C', emblem: 'princess' },
      },
      { dx: -124, bottomY: 168, w: 80, h: 46, wallType: 'royal_limestone', material: 'roof_slate', shape: 'roof', role: 'roof' },
      // Central Palace Colonnade + Throne Arch
      ...bay(0, 0, 118, 92, 22, 20, {
        wallType: 'royal_limestone',
        pillarRole: 'pillar',
        beamRole: 'arch',
        pillarReward: 150,
      }),
      { dx: 0, bottomY: 0, w: 28, h: 74, wallType: 'wooden_palisade', role: 'gate', rewardOverride: 300 },
      ...bay(0, 112, 92, 70, 18, 16, {
        wallType: 'royal_limestone',
        pillarRole: 'wall',
      }),
      { dx: 0, bottomY: 198, w: 96, h: 52, wallType: 'royal_limestone', material: 'roof_slate', shape: 'roof', role: 'roof' },
      // Right Royal Limestone Tower
      ...bay(124, 0, 82, 86, 20, 18, {
        wallType: 'royal_limestone',
        pillarRole: 'pillar',
        pillarReward: 150,
      }),
      {
        dx: 124,
        bottomY: 104,
        w: 72,
        h: 64,
        wallType: 'royal_limestone',
        role: 'tower',
        rewardOverride: 500,
        banner: { color: '#4A6E8C', emblem: 'princess' },
      },
      { dx: 124, bottomY: 168, w: 80, h: 46, wallType: 'royal_limestone', material: 'roof_slate', shape: 'roof', role: 'roof' },
    ],
  },

  // ================= DYNASTY II — THE DRAGON DYNASTY =================
  {
    id: 4,
    code: '04',
    roman: 'IV',
    dynastyId: 'dragon',
    title: 'The Mountain Keep',
    subtitle: 'Mountain Fortress with a Central Stone Tower',
    difficulty: 'Intermediate',
    objectiveText:
      'Break through the outer Granite curtain and topple the towering Central Keep above the pine gorge.',
    requiredScore: 1800,
    requiredDestructionPercent: 65,
    advancedScoreTarget: 2800,
    starThresholds: [65, 85, 95],
    specialObjectives: [
      {
        id: 'ch04_main_tower',
        type: 'destroy_main_tower',
        label: 'Destroy the Central Stone Tower',
        targetCount: 1,
      },
    ],
    mapPosition: { x: 29, y: 47 },
    markerVariant: 'keep',
    windForce: -0.000018,
    ammo: { standard_stone: 4, heavy_iron: 3 },
    blocks: [
      // Outer granite shield wall
      { dx: -146, bottomY: 0, w: 28, h: 102, wallType: 'granite_fortress', role: 'wall', layer: 'outer' },
      { dx: -146, bottomY: 102, w: 34, h: 22, wallType: 'granite_fortress', role: 'battlement', layer: 'outer' },
      // Timber/granite courtyard wing
      ...bay(-72, 0, 82, 76, 18, 16, {
        wallType: 'granite_fortress',
        pillarMat: 'wood',
        pillarRole: 'support',
        pillarHp: 130,
        pillarReward: 150,
      }),
      { dx: -72, bottomY: 92, w: 74, h: 36, wallType: 'brick_wall', role: 'wall' },
      // Central Granite Main Tower (3 tiers)
      ...bay(34, 0, 108, 92, 22, 18, {
        wallType: 'granite_fortress',
        pillarRole: 'pillar',
        pillarHp: 260,
        pillarReward: 250,
      }),
      ...bay(34, 110, 90, 80, 20, 18, {
        wallType: 'granite_fortress',
        pillarRole: 'wall',
        pillarHp: 280,
      }),
      {
        dx: 34,
        bottomY: 208,
        w: 80,
        h: 72,
        wallType: 'granite_fortress',
        role: 'main_tower',
        healthOverride: 350,
        rewardOverride: 1000,
        banner: { color: '#7D3B2C', emblem: 'dragon' },
      },
      { dx: 34, bottomY: 280, w: 88, h: 44, wallType: 'granite_fortress', material: 'roof_slate', shape: 'roof', role: 'roof' },
      // Rear granite buttress
      ...bay(134, 0, 68, 86, 18, 16, {
        wallType: 'granite_fortress',
        pillarRole: 'wall',
        pillarHp: 240,
      }),
    ],
  },
  {
    id: 5,
    code: '05',
    roman: 'V',
    dynastyId: 'dragon',
    title: 'The Sentinel Tower',
    subtitle: 'Reinforced Castle with Connected Supporting Pillars',
    difficulty: 'Intermediate',
    objectiveText:
      'Reinforced Stone boulders unlock. Shatter the lower load-bearing pillars beneath the Sentinel Beacon to trigger a structural chain collapse.',
    requiredScore: 2500,
    requiredDestructionPercent: 70,
    advancedScoreTarget: 3800,
    starThresholds: [70, 85, 95],
    specialObjectives: [
      {
        id: 'ch05_chain',
        type: 'achieve_chain_reaction',
        label: 'Trigger a Structural Chain Reaction',
        targetCount: 1,
      },
    ],
    mapPosition: { x: 22, y: 31 },
    markerVariant: 'tower',
    windForce: -0.000024,
    ammo: { standard_stone: 2, heavy_iron: 2, reinforced_stone: 3 },
    blocks: [
      // Outer reinforced rampart
      ...bay(-126, 0, 76, 92, 20, 18, {
        wallType: 'reinforced_stone',
        pillarHp: 320,
        beamHp: 260,
        layer: 'outer',
      }),
      { dx: -126, bottomY: 110, w: 70, h: 28, wallType: 'reinforced_stone', role: 'battlement', healthOverride: 240 },
      // Connecting braced bridge hall (timber + stone pillars)
      ...bay(-32, 0, 82, 72, 18, 16, {
        wallType: 'reinforced_stone',
        pillarMat: 'wood',
        pillarHp: 140,
        pillarRole: 'support',
        pillarReward: 150,
      }),
      { dx: -32, bottomY: 88, w: 78, h: 36, wallType: 'granite_fortress', shape: 'roof', role: 'roof', healthOverride: 240 },
      // Towering Sentinel Beacon (4 tiers on connected stone pillars)
      ...bay(68, 0, 98, 86, 22, 18, {
        wallType: 'reinforced_stone',
        pillarRole: 'pillar',
        pillarHp: 300,
        beamHp: 320,
        pillarReward: 350,
      }),
      ...bay(68, 104, 86, 76, 20, 18, {
        wallType: 'reinforced_stone',
        pillarRole: 'pillar',
        pillarHp: 320,
        beamHp: 320,
      }),
      ...bay(68, 198, 72, 68, 18, 16, {
        wallType: 'reinforced_stone',
        pillarHp: 320,
        beamHp: 300,
      }),
      {
        dx: 68,
        bottomY: 282,
        w: 64,
        h: 64,
        wallType: 'reinforced_stone',
        role: 'main_tower',
        healthOverride: 450,
        rewardOverride: 1000,
        banner: { color: '#7D3B2C', emblem: 'dragon' },
      },
      // Rear support buttress
      { dx: 146, bottomY: 0, w: 26, h: 104, wallType: 'reinforced_stone', role: 'wall', healthOverride: 340 },
    ],
  },
  {
    id: 6,
    code: '06',
    roman: 'VI',
    dynastyId: 'dragon',
    title: 'The Dragon Citadel',
    subtitle: 'Dragon Citadel with Iron Defenses & Twin Towers',
    difficulty: 'Advanced',
    objectiveText:
      'Break through the Iron Defensive plates and collapse at least two fortified towers to conquer the Dragon Dynasty.',
    requiredScore: 3500,
    requiredDestructionPercent: 70,
    advancedScoreTarget: 5000,
    starThresholds: [70, 85, 95],
    specialObjectives: [
      {
        id: 'ch06_towers',
        type: 'collapse_towers',
        label: 'Collapse 2 Dragon Citadel Towers',
        targetCount: 2,
      },
    ],
    mapPosition: { x: 37, y: 24 },
    markerVariant: 'citadel',
    windForce: -0.000028,
    ammo: { standard_stone: 2, heavy_iron: 2, reinforced_stone: 3 },
    blocks: [
      // Left Iron-Braced Dragon Tower
      ...bay(-126, 0, 82, 90, 20, 18, {
        wallType: 'iron_defensive',
        pillarHp: 260,
        beamHp: 320,
      }),
      {
        dx: -126,
        bottomY: 108,
        w: 72,
        h: 70,
        wallType: 'iron_defensive',
        role: 'tower',
        healthOverride: 420,
        rewardOverride: 500,
        banner: { color: '#7D3B2C', emblem: 'dragon' },
      },
      { dx: -126, bottomY: 178, w: 78, h: 44, wallType: 'iron_defensive', material: 'roof_slate', shape: 'roof', role: 'roof', healthOverride: 180 },
      // Central Iron Citadel & Gate
      ...bay(0, 0, 126, 98, 22, 20, {
        wallType: 'iron_defensive',
        pillarHp: 290,
        beamHp: 380,
      }),
      { dx: 0, bottomY: 0, w: 34, h: 80, wallType: 'iron_defensive', material: 'wood', role: 'gate', healthOverride: 190, rewardOverride: 300 },
      ...bay(0, 118, 100, 78, 18, 18, {
        wallType: 'reinforced_stone',
        pillarHp: 280,
        beamHp: 320,
      }),
      {
        dx: 0,
        bottomY: 214,
        w: 82,
        h: 70,
        wallType: 'iron_defensive',
        role: 'main_tower',
        healthOverride: 520,
        rewardOverride: 1000,
        banner: { color: '#7D3B2C', emblem: 'dragon' },
      },
      { dx: 0, bottomY: 284, w: 90, h: 48, wallType: 'iron_defensive', material: 'roof_slate', shape: 'roof', role: 'roof', healthOverride: 200 },
      // Right Iron-Braced Dragon Tower
      ...bay(126, 0, 82, 90, 20, 18, {
        wallType: 'iron_defensive',
        pillarHp: 260,
        beamHp: 320,
      }),
      {
        dx: 126,
        bottomY: 108,
        w: 72,
        h: 70,
        wallType: 'iron_defensive',
        role: 'tower',
        healthOverride: 420,
        rewardOverride: 500,
        banner: { color: '#7D3B2C', emblem: 'dragon' },
      },
      { dx: 126, bottomY: 178, w: 78, h: 44, wallType: 'iron_defensive', material: 'roof_slate', shape: 'roof', role: 'roof', healthOverride: 180 },
    ],
  },

  // ================= DYNASTY III — THE RIVER DYNASTY =================
  {
    id: 7,
    code: '07',
    roman: 'VII',
    dynastyId: 'river',
    title: 'The River Gate',
    subtitle: 'River Fortress with Connected Walls & Bridge',
    difficulty: 'Advanced',
    objectiveText:
      'Use Elastic Projectiles to rebound beneath the moss-covered Ancient River arches, smash the portcullis gate, and drop the bridge.',
    requiredScore: 4500,
    requiredDestructionPercent: 75,
    advancedScoreTarget: 6200,
    starThresholds: [75, 85, 95],
    specialObjectives: [
      {
        id: 'ch07_gate',
        type: 'destroy_gate',
        label: 'Breach the River Portcullis Gate',
        targetCount: 1,
      },
    ],
    mapPosition: { x: 52, y: 41 },
    markerVariant: 'bridge',
    windForce: 0.000018,
    ammo: { heavy_iron: 2, reinforced_stone: 2, elastic_sphere: 2 },
    blocks: [
      // Front River Portcullis Gate flanked by Watermill Wing
      { dx: -158, bottomY: 0, w: 34, h: 82, wallType: 'ancient_river', material: 'wood', role: 'gate', healthOverride: 150, rewardOverride: 550 },
      ...bay(-94, 0, 86, 86, 20, 18, {
        wallType: 'ancient_river',
        pillarMat: 'wood',
        pillarHp: 190,
        beamHp: 340,
      }),
      {
        dx: -94,
        bottomY: 104,
        w: 74,
        h: 60,
        wallType: 'ancient_river',
        role: 'tower',
        healthOverride: 380,
        rewardOverride: 550,
      },
      // Central River Bridge Span & Main Keep
      ...bay(12, 0, 108, 94, 22, 20, {
        wallType: 'ancient_river',
        pillarHp: 280,
        beamHp: 420,
      }),
      ...bay(12, 114, 88, 72, 18, 18, {
        wallType: 'ancient_river',
        pillarHp: 320,
        beamHp: 400,
      }),
      {
        dx: 12,
        bottomY: 204,
        w: 82,
        h: 58,
        wallType: 'ancient_river',
        role: 'main_tower',
        healthOverride: 480,
        rewardOverride: 1000,
        banner: { color: '#2F6560', emblem: 'river' },
      },
      // Eastern dock watchtower
      ...bay(124, 0, 82, 90, 20, 18, {
        wallType: 'ancient_river',
        pillarHp: 280,
        beamHp: 380,
      }),
      {
        dx: 124,
        bottomY: 108,
        w: 70,
        h: 60,
        wallType: 'ancient_river',
        role: 'tower',
        healthOverride: 400,
        rewardOverride: 550,
        banner: { color: '#2F6560', emblem: 'river' },
      },
      { dx: 124, bottomY: 168, w: 76, h: 40, wallType: 'ancient_river', material: 'roof_slate', shape: 'roof', role: 'roof', healthOverride: 200 },
    ],
  },
  {
    id: 8,
    code: '08',
    roman: 'VIII',
    dynastyId: 'river',
    title: 'The Fortress of Bridges',
    subtitle: 'Double-Layer Defensive Castle',
    difficulty: 'Advanced',
    objectiveText:
      'Break through the outer Double-Layer curtain wall first, then bounce shots into the inner river citadel to breach both defensive layers.',
    requiredScore: 6000,
    requiredDestructionPercent: 75,
    advancedScoreTarget: 7800,
    starThresholds: [75, 85, 95],
    specialObjectives: [
      {
        id: 'ch08_layers',
        type: 'destroy_both_layers',
        label: 'Breach Outer & Inner Defensive Layers',
        targetCount: 2,
      },
    ],
    mapPosition: { x: 65, y: 35 },
    markerVariant: 'bridge',
    windForce: 0.000022,
    ammo: { heavy_iron: 2, reinforced_stone: 2, elastic_sphere: 2 },
    blocks: [
      // OUTER DEFENSIVE LAYER (shield bastion + outer gatehouse)
      { dx: -148, bottomY: 0, w: 26, h: 98, wallType: 'double_layer', role: 'wall', layer: 'outer', healthOverride: 300 },
      ...bay(-82, 0, 78, 92, 20, 18, {
        wallType: 'double_layer',
        layer: 'outer',
        pillarHp: 300,
        beamHp: 380,
      }),
      {
        dx: -82,
        bottomY: 110,
        w: 70,
        h: 62,
        wallType: 'double_layer',
        role: 'tower',
        layer: 'outer',
        healthOverride: 440,
        rewardOverride: 700,
        banner: { color: '#2F6560', emblem: 'river' },
      },
      // INNER DEFENSIVE LAYER (multi-tier river citadel & rear keep)
      ...bay(28, 0, 108, 98, 22, 20, {
        wallType: 'double_layer',
        layer: 'inner',
        pillarHp: 320,
        beamHp: 440,
      }),
      ...bay(28, 118, 88, 76, 18, 18, {
        wallType: 'double_layer',
        layer: 'inner',
        pillarHp: 360,
        beamHp: 420,
      }),
      {
        dx: 28,
        bottomY: 212,
        w: 80,
        h: 68,
        wallType: 'double_layer',
        role: 'main_tower',
        layer: 'inner',
        healthOverride: 560,
        rewardOverride: 1000,
        banner: { color: '#2F6560', emblem: 'river' },
      },
      ...bay(134, 0, 78, 92, 20, 18, {
        wallType: 'double_layer',
        layer: 'inner',
        pillarHp: 300,
        beamHp: 380,
      }),
      {
        dx: 134,
        bottomY: 110,
        w: 70,
        h: 60,
        wallType: 'double_layer',
        role: 'tower',
        layer: 'inner',
        healthOverride: 440,
        rewardOverride: 700,
      },
    ],
  },
  {
    id: 9,
    code: '09',
    roman: 'IX',
    dynastyId: 'river',
    title: 'The Kingdom Beneath the Mist',
    subtitle: 'Ancient Fortress with Elevated Platforms',
    difficulty: 'Advanced',
    objectiveText:
      'Fire Projectiles unlock. Ignite the timber piers beneath the elevated river platforms to trigger cascading structural collapses.',
    requiredScore: 8000,
    requiredDestructionPercent: 80,
    advancedScoreTarget: 10500,
    starThresholds: [80, 85, 95],
    specialObjectives: [
      {
        id: 'ch09_chain',
        type: 'achieve_chain_reaction',
        label: 'Trigger 2 Structural Chain Reactions',
        targetCount: 2,
      },
    ],
    mapPosition: { x: 76, y: 46 },
    markerVariant: 'citadel',
    windForce: -0.000025,
    ammo: { heavy_iron: 1, reinforced_stone: 2, elastic_sphere: 1, fire_orb: 2 },
    blocks: [
      // Elevated West Platform (timber piers supporting heavy river stone)
      ...bay(-124, 0, 86, 88, 20, 18, {
        wallType: 'ancient_river',
        pillarMat: 'wood',
        pillarHp: 210,
        beamHp: 520,
        pillarRole: 'support',
      }),
      ...bay(-124, 106, 74, 72, 18, 16, {
        wallType: 'double_layer',
        pillarHp: 480,
        beamHp: 500,
      }),
      {
        dx: -124,
        bottomY: 194,
        w: 78,
        h: 44,
        wallType: 'double_layer',
        material: 'roof_slate',
        shape: 'roof',
        role: 'roof',
        healthOverride: 240,
      },
      // Central Elevated Citadel Platform (3 tiers)
      ...bay(2, 0, 118, 98, 22, 20, {
        wallType: 'double_layer',
        pillarMat: 'wood',
        pillarHp: 240,
        beamHp: 620,
        pillarRole: 'support',
      }),
      ...bay(2, 118, 98, 84, 20, 18, {
        wallType: 'double_layer',
        pillarHp: 560,
        beamHp: 580,
      }),
      {
        dx: 2,
        bottomY: 220,
        w: 84,
        h: 72,
        wallType: 'double_layer',
        role: 'main_tower',
        healthOverride: 750,
        rewardOverride: 1000,
        banner: { color: '#2F6560', emblem: 'river' },
      },
      { dx: 2, bottomY: 292, w: 92, h: 48, wallType: 'double_layer', material: 'roof_slate', shape: 'roof', role: 'roof', healthOverride: 260 },
      // East Elevated Watermill Tower
      ...bay(128, 0, 86, 94, 20, 18, {
        wallType: 'ancient_river',
        pillarMat: 'wood',
        pillarHp: 210,
        beamHp: 520,
        pillarRole: 'support',
      }),
      {
        dx: 128,
        bottomY: 112,
        w: 76,
        h: 68,
        wallType: 'double_layer',
        role: 'tower',
        healthOverride: 580,
        rewardOverride: 750,
        banner: { color: '#2F6560', emblem: 'river' },
      },
      { dx: 128, bottomY: 180, w: 82, h: 44, wallType: 'double_layer', material: 'roof_slate', shape: 'roof', role: 'roof', healthOverride: 240 },
    ],
  },

  // ================= DYNASTY IV — THE SHADOW DYNASTY =================
  {
    id: 10,
    code: '10',
    roman: 'X',
    dynastyId: 'shadow',
    title: 'The Silent Stronghold',
    subtitle: 'Dark Medieval Castle with Reinforced Towers',
    difficulty: 'Expert',
    objectiveText:
      'Compensate for strong coastal headwinds and fracture the Black Basalt piers to bring down two reinforced Shadow towers.',
    requiredScore: 10000,
    requiredDestructionPercent: 80,
    advancedScoreTarget: 12500,
    starThresholds: [80, 85, 95],
    specialObjectives: [
      {
        id: 'ch10_towers',
        type: 'collapse_towers',
        label: 'Collapse 2 Reinforced Basalt Towers',
        targetCount: 2,
      },
    ],
    mapPosition: { x: 68, y: 66 },
    markerVariant: 'keep',
    windForce: -0.000036,
    ammo: { heavy_iron: 1, reinforced_stone: 1, elastic_sphere: 1, fire_orb: 2 },
    blocks: [
      // West Black Basalt Tower
      ...bay(-134, 0, 86, 98, 22, 18, {
        wallType: 'black_basalt',
        pillarMat: 'wood',
        pillarHp: 260,
        beamHp: 700,
        pillarRole: 'support',
      }),
      {
        dx: -134,
        bottomY: 116,
        w: 74,
        h: 72,
        wallType: 'black_basalt',
        role: 'tower',
        healthOverride: 820,
        rewardOverride: 850,
        banner: { color: '#2B3A3B', emblem: 'shadow' },
      },
      { dx: -134, bottomY: 188, w: 80, h: 44, wallType: 'black_basalt', material: 'roof_slate', shape: 'roof', role: 'roof', healthOverride: 280 },
      // Central Basalt Keep
      ...bay(-4, 0, 122, 102, 24, 20, {
        wallType: 'black_basalt',
        pillarHp: 740,
        beamHp: 850,
      }),
      { dx: -4, bottomY: 0, w: 32, h: 80, wallType: 'black_basalt', material: 'wood', role: 'gate', healthOverride: 240, rewardOverride: 500 },
      ...bay(-4, 122, 100, 84, 20, 18, {
        wallType: 'black_basalt',
        pillarHp: 780,
        beamHp: 820,
      }),
      {
        dx: -4,
        bottomY: 224,
        w: 86,
        h: 74,
        wallType: 'black_basalt',
        role: 'main_tower',
        healthOverride: 950,
        rewardOverride: 1000,
        banner: { color: '#2B3A3B', emblem: 'shadow' },
      },
      { dx: -4, bottomY: 298, w: 94, h: 48, wallType: 'black_basalt', material: 'roof_slate', shape: 'roof', role: 'roof', healthOverride: 300 },
      // East Reinforced Basalt Tower
      ...bay(128, 0, 88, 98, 22, 18, {
        wallType: 'black_basalt',
        pillarMat: 'wood',
        pillarHp: 260,
        beamHp: 700,
        pillarRole: 'support',
      }),
      {
        dx: 128,
        bottomY: 116,
        w: 76,
        h: 72,
        wallType: 'black_basalt',
        role: 'tower',
        healthOverride: 820,
        rewardOverride: 850,
        banner: { color: '#2B3A3B', emblem: 'shadow' },
      },
      { dx: 128, bottomY: 188, w: 82, h: 44, wallType: 'black_basalt', material: 'roof_slate', shape: 'roof', role: 'roof', healthOverride: 280 },
    ],
  },
  {
    id: 11,
    code: '11',
    roman: 'XI',
    dynastyId: 'shadow',
    title: 'The Fortress of Storms',
    subtitle: 'Coastal Storm Fortress with Multiple Defensive Layers',
    difficulty: 'Expert',
    objectiveText:
      'Frost Projectiles unlock. Unleash brittle frost shockwaves on the Obsidian Royal & Storm Fortress walls to shatter both coastal layers.',
    requiredScore: 12500,
    requiredDestructionPercent: 85,
    advancedScoreTarget: 15500,
    starThresholds: [85, 90, 95],
    specialObjectives: [
      {
        id: 'ch11_layers',
        type: 'destroy_both_layers',
        label: 'Shatter Both Coastal Defensive Layers',
        targetCount: 2,
      },
    ],
    mapPosition: { x: 81, y: 69 },
    markerVariant: 'tower',
    windForce: -0.000044,
    ammo: { reinforced_stone: 1, elastic_sphere: 1, fire_orb: 1, frost_orb: 2 },
    blocks: [
      // OUTER SEA-CLIFF LAYER (Obsidian Royal Breakwater)
      ...bay(-134, 0, 82, 96, 20, 18, {
        wallType: 'obsidian_royal',
        layer: 'outer',
        pillarMat: 'wood',
        pillarHp: 280,
        beamHp: 680,
        pillarRole: 'support',
      }),
      {
        dx: -134,
        bottomY: 114,
        w: 74,
        h: 68,
        wallType: 'obsidian_royal',
        role: 'tower',
        layer: 'outer',
        healthOverride: 880,
        rewardOverride: 1000,
        banner: { color: '#2B3A3B', emblem: 'shadow' },
      },
      // CENTRAL SEA-ARCH VIADUCT (Inner Layer)
      ...bay(-18, 0, 110, 98, 22, 20, {
        wallType: 'storm_fortress',
        layer: 'inner',
        pillarMat: 'wood',
        pillarHp: 280,
        beamHp: 920,
        pillarRole: 'support',
      }),
      ...bay(-18, 118, 88, 78, 18, 18, {
        wallType: 'storm_fortress',
        layer: 'inner',
        pillarHp: 680,
        beamHp: 920,
      }),
      {
        dx: -18,
        bottomY: 214,
        w: 80,
        h: 62,
        wallType: 'storm_fortress',
        role: 'tower',
        layer: 'inner',
        healthOverride: 980,
        rewardOverride: 1500,
      },
      // EASTERN STORM SPIRE KEEP (Inner Layer)
      ...bay(108, 0, 102, 98, 22, 20, {
        wallType: 'storm_fortress',
        layer: 'inner',
        pillarMat: 'wood',
        pillarHp: 300,
        beamHp: 980,
        pillarRole: 'support',
      }),
      ...bay(108, 118, 84, 80, 18, 18, {
        wallType: 'storm_fortress',
        layer: 'inner',
        pillarHp: 720,
        beamHp: 980,
      }),
      {
        dx: 108,
        bottomY: 216,
        w: 80,
        h: 72,
        wallType: 'storm_fortress',
        role: 'main_tower',
        layer: 'inner',
        healthOverride: 1200,
        rewardOverride: 1500,
        banner: { color: '#2B3A3B', emblem: 'shadow' },
      },
      { dx: 108, bottomY: 288, w: 88, h: 46, wallType: 'storm_fortress', material: 'roof_slate', shape: 'roof', role: 'roof', layer: 'inner', healthOverride: 300 },
    ],
  },
  {
    id: 12,
    code: '12',
    roman: 'XII',
    dynastyId: 'shadow',
    title: 'The Last Dynasty',
    subtitle: 'Massive Imperial Castle — Final Boss Fortification',
    difficulty: 'Final Boss',
    objectiveText:
      'Combine Frost shockwaves, Fire ignition, and Heavy Iron momentum to shatter the Imperial Dynasty Wall and collapse the Grand Citadel.',
    requiredScore: 15000,
    requiredDestructionPercent: 90,
    advancedScoreTarget: 19000,
    starThresholds: [90, 93, 95],
    specialObjectives: [
      {
        id: 'ch12_main_tower',
        type: 'destroy_main_tower',
        label: 'Topple the Imperial Citadel Tower',
        targetCount: 1,
      },
      {
        id: 'ch12_gate',
        type: 'destroy_gate',
        label: 'Breach the Imperial Gate',
        targetCount: 1,
      },
    ],
    mapPosition: { x: 88, y: 78 },
    markerVariant: 'citadel',
    windForce: -0.000048,
    ammo: {
      heavy_iron: 1,
      reinforced_stone: 1,
      fire_orb: 1,
      frost_orb: 2,
    },
    blocks: [
      // Outer Imperial Barbican & Gate
      ...bay(-140, 0, 82, 90, 20, 18, {
        wallType: 'obsidian_royal',
        layer: 'outer',
        pillarMat: 'wood',
        pillarHp: 210,
        beamHp: 850,
        pillarRole: 'support',
      }),
      { dx: -140, bottomY: 0, w: 34, h: 76, wallType: 'imperial_dynasty', material: 'wood', role: 'gate', layer: 'outer', healthOverride: 190, rewardOverride: 500 },
      {
        dx: -140,
        bottomY: 108,
        w: 72,
        h: 66,
        wallType: 'storm_fortress',
        role: 'tower',
        layer: 'outer',
        healthOverride: 950,
        rewardOverride: 1500,
        banner: { color: '#2B3A3B', emblem: 'shadow' },
      },
      { dx: -140, bottomY: 174, w: 78, h: 40, wallType: 'storm_fortress', material: 'roof_slate', shape: 'roof', role: 'roof', layer: 'outer', healthOverride: 240 },
      // Central 4-Tier Imperial Dynasty Citadel (2,500 HP Imperial Wall monoliths on timber/obsidian supports)
      ...bay(-6, 0, 120, 100, 22, 20, {
        wallType: 'imperial_dynasty',
        layer: 'inner',
        pillarMat: 'wood',
        pillarHp: 230,
        beamHp: 1300,
        pillarRole: 'support',
      }),
      ...bay(-6, 120, 98, 80, 20, 18, {
        wallType: 'imperial_dynasty',
        layer: 'inner',
        pillarHp: 850,
        beamHp: 1400,
      }),
      ...bay(-6, 218, 82, 68, 18, 16, {
        wallType: 'imperial_dynasty',
        layer: 'inner',
        pillarHp: 900,
        beamHp: 1450,
      }),
      {
        dx: -6,
        bottomY: 302,
        w: 80,
        h: 72,
        wallType: 'imperial_dynasty',
        role: 'main_tower',
        layer: 'inner',
        healthOverride: 2500,
        rewardOverride: 2000,
        banner: { color: '#2B3A3B', emblem: 'shadow' },
      },
      { dx: -6, bottomY: 374, w: 88, h: 46, wallType: 'imperial_dynasty', material: 'roof_slate', shape: 'roof', role: 'roof', layer: 'inner', healthOverride: 280 },
      // East Imperial Storm Keep
      ...bay(118, 0, 88, 94, 20, 18, {
        wallType: 'imperial_dynasty',
        layer: 'inner',
        pillarMat: 'wood',
        pillarHp: 210,
        beamHp: 1100,
        pillarRole: 'support',
      }),
      {
        dx: 118,
        bottomY: 112,
        w: 76,
        h: 70,
        wallType: 'imperial_dynasty',
        role: 'tower',
        layer: 'inner',
        healthOverride: 1150,
        rewardOverride: 2000,
        banner: { color: '#2B3A3B', emblem: 'shadow' },
      },
      { dx: 118, bottomY: 182, w: 82, h: 42, wallType: 'imperial_dynasty', material: 'roof_slate', shape: 'roof', role: 'roof', layer: 'inner', healthOverride: 260 },
    ],
  },
];

export function getDynastyById(id: string | undefined): DynastyDefinition {
  return DYNASTIES.find((d) => d.id === id) ?? DYNASTIES[0];
}

export function getChapterById(id: number): ChapterDefinition {
  return CHAPTERS.find((c) => c.id === id) ?? CHAPTERS[0];
}
