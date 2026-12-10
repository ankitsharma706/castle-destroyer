/**
 * Organized visual asset registry for Castle Destroyer — The Fall of Dynasties.
 * Maps cleanly named fortress & dynasty images from `public/` (and fallback realm assets)
 * to their corresponding Dynasty and Castle/Chapter.
 */

export interface ChapterBackdropSpec {
  backdrop: string;
  dynastyName: string;
  castleName: string;
  alt: string;
  /** Vertical focal anchor (0 = top, 0.5 = center, 1 = bottom) when cover-cropping */
  cropY?: number;
}

export interface DynastyGalleryItem {
  src: string;
  dynastyName: string;
  castleName: string;
  alt: string;
  cropY?: number;
}

export const ASSET_MANIFEST = {
  homepage: {
    heroBackdrop: '/princess-dynasty-palace-of-eternal-bloom.jpg',
    heroAlt:
      'The Princess Dynasty — The Palace of Eternal Bloom amidst canals, swan ponds, flower gardens, and snow-capped peaks',
  },
  auth: {
    courtyardBackdrop: '/src/assets/images/auth_palace_courtyard_1796856840861.jpg',
    courtyardAlt: 'Medieval stone palace colonnade overlooking a misty twilight pine forest',
  },
  howToPlay: {
    backdrop: '/kingdom-siege-bailey-fortress.jpg',
    dynastyName: 'Siege Field Manual',
    castleName: 'Royal Bailey Fortress',
    alt: 'Fortified stone bailey and keep overlooking sunlit valley farmlands',
    cropY: 0.24,
  },
  launcher: {
    siegeCarriage: '/launcher.jpg',
    siegeCarriageAlt:
      'Wheeled iron-clad medieval siege carriage with glowing ember wheels and heavy timber A-frame assaulting a cliffside fortress',
  },
  campaign: {
    realmMap: '/src/assets/images/campaign_map_realm_1796856836951.jpg',
    realmMapAlt:
      'Painterly medieval campaign map spanning four kingdoms from flower valleys to stormy coastal cliffs',
  },
  dynasties: {
    princess: {
      backdrop: '/princess-dynasty-forgotten-outpost.jpg',
      alt: 'The Princess Dynasty — Blue-domed canal palace amidst royal flower gardens and waterfalls',
      gallery: [
        {
          src: '/princess-dynasty-forgotten-outpost.jpg',
          dynastyName: 'The Princess Dynasty',
          castleName: 'The Forgotten Outpost',
          alt: 'The Princess Dynasty — The Forgotten Outpost canal bridge and blue-domed pavilion',
        },
        {
          src: '/princess-dynasty-royal-garden-fortress.jpg',
          dynastyName: 'The Princess Dynasty',
          castleName: 'The Royal Garden Fortress',
          alt: 'The Princess Dynasty — The Royal Garden Fortress terraced swan colonnade and harbor',
        },
        {
          src: '/princess-dynasty-palace-of-eternal-bloom.jpg',
          dynastyName: 'The Princess Dynasty',
          castleName: 'The Palace of Eternal Bloom',
          alt: 'The Princess Dynasty — The Palace of Eternal Bloom overlooking mountain valleys and canals',
        },
      ] as readonly DynastyGalleryItem[],
      palette: {
        skyTop: '#243C38',
        skyBottom: '#6D8C81',
        groundTop: '#284534',
        groundDeep: '#102119',
        fogHex: 0x3b584d,
        accent: '#7CA3B8',
      },
    },
    dragon: {
      backdrop: '/dragon-dynasty-citadel.jpg',
      alt: 'The Dragon Dynasty — Fortified granite mountain citadel with sculpted dragon arch and twin waterfalls',
      gallery: [
        {
          src: '/dragon-dynasty-mountain-keep.jpg',
          dynastyName: 'The Dragon Dynasty',
          castleName: 'The Mountain Keep',
          alt: 'The Dragon Dynasty — The Mountain Keep and arched stone river crossing',
        },
        {
          src: '/dragon-dynasty-sentinel-tower.jpg',
          dynastyName: 'The Dragon Dynasty',
          castleName: 'The Sentinel Tower',
          alt: 'The Dragon Dynasty — The Sentinel Tower beacon spire above mountain ridges',
          cropY: 0.22,
        },
        {
          src: '/dragon-dynasty-citadel.jpg',
          dynastyName: 'The Dragon Dynasty',
          castleName: 'The Dragon Citadel',
          alt: 'The Dragon Dynasty — The Dragon Citadel with twin mountain waterfalls and dragon arch',
        },
      ] as readonly DynastyGalleryItem[],
      palette: {
        skyTop: '#1D2824',
        skyBottom: '#576258',
        groundTop: '#2D3731',
        groundDeep: '#111714',
        fogHex: 0x3a433d,
        accent: '#B9A47A',
      },
    },
    river: {
      backdrop: '/river-dynasty-river-gate.jpg',
      alt: 'The River Dynasty — Fortified island castle with giant waterwheel, river portcullis, and docks',
      gallery: [
        {
          src: '/river-dynasty-river-gate.jpg',
          dynastyName: 'The River Dynasty',
          castleName: 'The River Gate',
          alt: 'The River Dynasty — The River Gate watermill bastion and fortified island docks',
        },
        {
          src: '/src/assets/images/river_dynasty_fortress_1796856842131.jpg',
          dynastyName: 'The River Dynasty',
          castleName: 'The Fortress of Bridges',
          alt: 'The River Dynasty — The Fortress of Bridges linked by twin arched stone crossings',
        },
      ] as readonly DynastyGalleryItem[],
      palette: {
        skyTop: '#1E3430',
        skyBottom: '#6B8880',
        groundTop: '#213B32',
        groundDeep: '#0C1C17',
        fogHex: 0x45635b,
        accent: '#6FA394',
      },
    },
    shadow: {
      backdrop: '/shadow-dynasty-fortress-of-storms.jpg',
      alt: 'The Shadow Dynasty — Dark basalt stronghold perched on storm-swept coastal cliffs with sea viaduct',
      gallery: [
        {
          src: '/shadow-dynasty-fortress-of-storms.jpg',
          dynastyName: 'The Shadow Dynasty',
          castleName: 'The Fortress of Storms',
          alt: 'The Shadow Dynasty — Coastal basalt fortress and sea-arch viaduct amid crashing waves',
        },
        {
          src: '/src/assets/images/shadow_dynasty_stronghold_1796856837046.jpg',
          dynastyName: 'The Shadow Dynasty',
          castleName: 'The Last Dynasty',
          alt: 'The Shadow Dynasty — Grand Obsidian Citadel perched on sheer northern storm cliffs',
        },
      ] as readonly DynastyGalleryItem[],
      palette: {
        skyTop: '#0D1415',
        skyBottom: '#2B383B',
        groundTop: '#1A2322',
        groundDeep: '#070C0B',
        fogHex: 0x1b2526,
        accent: '#91A3A6',
      },
    },
  },
  chapters: {
    1: {
      backdrop: '/princess-dynasty-forgotten-outpost.jpg',
      dynastyName: 'The Princess Dynasty',
      castleName: 'The Forgotten Outpost',
      alt: 'The Princess Dynasty — Chapter 01: The Forgotten Outpost canal watchtower and stone bridge',
    },
    2: {
      backdrop: '/princess-dynasty-royal-garden-fortress.jpg',
      dynastyName: 'The Princess Dynasty',
      castleName: 'The Royal Garden Fortress',
      alt: 'The Princess Dynasty — Chapter 02: The Royal Garden Fortress terraced pavilion and swan colonnade',
    },
    3: {
      backdrop: '/princess-dynasty-palace-of-eternal-bloom.jpg',
      dynastyName: 'The Princess Dynasty',
      castleName: 'The Palace of Eternal Bloom',
      alt: 'The Princess Dynasty — Chapter 03: The Palace of Eternal Bloom grand royal spire',
    },
    4: {
      backdrop: '/dragon-dynasty-mountain-keep.jpg',
      dynastyName: 'The Dragon Dynasty',
      castleName: 'The Mountain Keep',
      alt: 'The Dragon Dynasty — Chapter 04: The Mountain Keep granite bastion and river bridge',
    },
    5: {
      backdrop: '/dragon-dynasty-sentinel-tower.jpg',
      dynastyName: 'The Dragon Dynasty',
      castleName: 'The Sentinel Tower',
      alt: 'The Dragon Dynasty — Chapter 05: The Sentinel Tower stone beacon crowned with signal fire',
      cropY: 0.22,
    },
    6: {
      backdrop: '/dragon-dynasty-citadel.jpg',
      dynastyName: 'The Dragon Dynasty',
      castleName: 'The Dragon Citadel',
      alt: 'The Dragon Dynasty — Chapter 06: The Dragon Citadel beneath twin mountain waterfalls',
    },
    7: {
      backdrop: '/river-dynasty-river-gate.jpg',
      dynastyName: 'The River Dynasty',
      castleName: 'The River Gate',
      alt: 'The River Dynasty — Chapter 07: The River Gate watermill bastion and portcullis lock',
    },
    8: {
      backdrop: '/src/assets/images/river_dynasty_fortress_1796856842131.jpg',
      dynastyName: 'The River Dynasty',
      castleName: 'The Fortress of Bridges',
      alt: 'The River Dynasty — Chapter 08: The Fortress of Bridges spanning the emerald current',
    },
    9: {
      backdrop: '/river-dynasty-river-gate.jpg',
      dynastyName: 'The River Dynasty',
      castleName: 'The Kingdom Beneath the Mist',
      alt: 'The River Dynasty — Chapter 09: The Kingdom Beneath the Mist island sanctuary',
    },
    10: {
      backdrop: '/shadow-dynasty-fortress-of-storms.jpg',
      dynastyName: 'The Shadow Dynasty',
      castleName: 'The Silent Stronghold',
      alt: 'The Shadow Dynasty — Chapter 10: The Silent Stronghold basalt sea-cliff garrison',
    },
    11: {
      backdrop: '/shadow-dynasty-fortress-of-storms.jpg',
      dynastyName: 'The Shadow Dynasty',
      castleName: 'The Fortress of Storms',
      alt: 'The Shadow Dynasty — Chapter 11: The Fortress of Storms arched sea viaduct and bastions',
    },
    12: {
      backdrop: '/src/assets/images/shadow_dynasty_stronghold_1796856837046.jpg',
      dynastyName: 'The Shadow Dynasty',
      castleName: 'The Last Dynasty',
      alt: 'The Shadow Dynasty — Chapter 12: The Last Dynasty grand obsidian citadel',
    },
  } as Record<number, ChapterBackdropSpec>,
} as const;

export type DynastyKey = keyof typeof ASSET_MANIFEST.dynasties;

export function getDynastyGallery(dynastyId: DynastyKey): readonly DynastyGalleryItem[] {
  return ASSET_MANIFEST.dynasties[dynastyId].gallery;
}

export function getChapterBackdrop(
  chapterId: number,
  dynastyId: DynastyKey,
  overrideSrc?: string,
): ChapterBackdropSpec {
  if (overrideSrc) {
    const galleryMatch = ASSET_MANIFEST.dynasties[dynastyId].gallery.find(
      (g) => g.src === overrideSrc,
    );
    if (galleryMatch) {
      return {
        backdrop: galleryMatch.src,
        dynastyName: galleryMatch.dynastyName,
        castleName: galleryMatch.castleName,
        alt: galleryMatch.alt,
        cropY: galleryMatch.cropY,
      };
    }
    const chapterMatch = Object.values(ASSET_MANIFEST.chapters).find(
      (c) => c.backdrop === overrideSrc,
    );
    if (chapterMatch) return chapterMatch;
  }

  const entry = ASSET_MANIFEST.chapters[chapterId];
  if (entry) return entry;
  const dyn = ASSET_MANIFEST.dynasties[dynastyId];
  return {
    backdrop: dyn.backdrop,
    dynastyName: dynastyId,
    castleName: 'Fortress',
    alt: dyn.alt,
    cropY: 0.5,
  };
}
