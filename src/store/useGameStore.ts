import { create } from 'zustand';
import { CHAPTERS, DYNASTIES } from '../data/campaign';
import { DynastyKey } from '../assets/manifest';
import {
  LocalSession,
  clearSession,
  createGuestSession,
  restoreSession,
} from '../utils/cryptoAuth';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export interface PlayerSettings {
  masterVolume: number; // 0..1
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  muted: boolean;
  graphicsQuality: GraphicsQuality;
  particleEffects: boolean;
  cameraShake: boolean;
  reducedMotion: boolean;
}

export interface AttemptRecord {
  id: string;
  chapterId: number;
  chapterTitle: string;
  dynastyId: DynastyKey;
  victory: boolean;
  score: number;
  stars: number;
  destructionPercent: number;
  projectilesUsed: number;
  chainReactions: number;
  completionSeconds: number;
  playedAt: string;
}

export interface PlayerProgress {
  accountId: string;
  username: string;
  currentDynasty: DynastyKey;
  currentChapter: number;
  completedChapters: number[];
  unlockedChapters: number[];
  seenDynastyIntros: DynastyKey[];
  starsByChapter: Record<number, number>;
  bestScoresByChapter: Record<number, number>;
  selectedBackdropByChapter: Record<number, string>;
  attemptHistory: AttemptRecord[];
  totalProjectilesLaunched: number;
  achievements: string[];
  settings: PlayerSettings;
  lastPlayedDate: string;
}

export const DEFAULT_SETTINGS: PlayerSettings = {
  masterVolume: 0.72,
  musicVolume: 0.45,
  sfxVolume: 0.8,
  muted: false,
  graphicsQuality: 'high',
  particleEffects: true,
  cameraShake: true,
  reducedMotion: false,
};

const PROGRESS_PREFIX = 'cd_dynasties_progress_v1_';

export function createInitialProgress(accountId: string, username: string): PlayerProgress {
  return {
    accountId,
    username,
    currentDynasty: 'princess',
    currentChapter: 1,
    completedChapters: [],
    unlockedChapters: [1], // Initially unlock Chapter 01 only
    seenDynastyIntros: [],
    starsByChapter: {},
    bestScoresByChapter: {},
    selectedBackdropByChapter: {},
    attemptHistory: [],
    totalProjectilesLaunched: 0,
    achievements: [],
    settings: { ...DEFAULT_SETTINGS },
    lastPlayedDate: new Date().toISOString(),
  };
}

function loadProgressFromStorage(accountId: string, username: string): PlayerProgress {
  try {
    const raw = localStorage.getItem(`${PROGRESS_PREFIX}${accountId}`);
    if (!raw) {
      const fresh = createInitialProgress(accountId, username);
      saveProgressToStorage(fresh);
      return fresh;
    }
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    const base = createInitialProgress(accountId, username);
    return {
      ...base,
      ...parsed,
      accountId,
      username: parsed.username || username,
      unlockedChapters:
        Array.isArray(parsed.unlockedChapters) && parsed.unlockedChapters.length > 0
          ? Array.from(new Set([1, ...parsed.unlockedChapters])).sort((a, b) => a - b)
          : [1],
      completedChapters: Array.isArray(parsed.completedChapters) ? parsed.completedChapters : [],
      seenDynastyIntros: Array.isArray(parsed.seenDynastyIntros) ? parsed.seenDynastyIntros : [],
      starsByChapter: parsed.starsByChapter ?? {},
      bestScoresByChapter: parsed.bestScoresByChapter ?? {},
      selectedBackdropByChapter:
        parsed.selectedBackdropByChapter && typeof parsed.selectedBackdropByChapter === 'object'
          ? parsed.selectedBackdropByChapter
          : {},
      attemptHistory: Array.isArray(parsed.attemptHistory) ? parsed.attemptHistory : [],
      achievements: Array.isArray(parsed.achievements) ? parsed.achievements : [],
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
    };
  } catch {
    return createInitialProgress(accountId, username);
  }
}

function saveProgressToStorage(progress: PlayerProgress): void {
  try {
    localStorage.setItem(`${PROGRESS_PREFIX}${progress.accountId}`, JSON.stringify(progress));
  } catch {
    // Ignore storage quota issues safely
  }
}

export function getTotalStars(progress: PlayerProgress): number {
  return Object.values(progress.starsByChapter).reduce((sum, s) => sum + (Number(s) || 0), 0);
}

export function getTotalBestScore(progress: PlayerProgress): number {
  return Object.values(progress.bestScoresByChapter).reduce((sum, s) => sum + (Number(s) || 0), 0);
}

export function getCampaignCompletionPercent(progress: PlayerProgress): number {
  return Math.round((progress.completedChapters.length / CHAPTERS.length) * 100);
}

export function isDynastyUnlocked(progress: PlayerProgress, dynastyId: DynastyKey): boolean {
  const dynasty = DYNASTIES.find((d) => d.id === dynastyId);
  if (!dynasty) return false;
  return progress.unlockedChapters.includes(dynasty.chapterIds[0]);
}

export function isCampaignComplete(progress: PlayerProgress): boolean {
  return CHAPTERS.every((c) => progress.completedChapters.includes(c.id));
}

export interface ChapterResultInput {
  chapterId: number;
  victory: boolean;
  score: number;
  stars: number;
  destructionPercent: number;
  projectilesUsed: number;
  chainReactions: number;
  completionSeconds: number;
}

interface GameStoreState {
  session: LocalSession | null;
  progress: PlayerProgress;
  setSession: (session: LocalSession) => void;
  enterGuestMode: () => void;
  logout: () => void;
  markDynastyIntroSeen: (dynastyId: DynastyKey) => void;
  recordChapterAttempt: (result: ChapterResultInput) => {
    newlyUnlockedChapter: number | null;
    newlyUnlockedDynasty: DynastyKey | null;
    newBestScore: boolean;
    earnedNewAchievements: string[];
  };
  updateSettings: (partial: Partial<PlayerSettings>) => void;
  setChapterBackdrop: (chapterId: number, backdropSrc: string) => void;
  resetProgress: () => void;
  exportProgressJson: () => string;
  importProgressJson: (jsonText: string) => { ok: true } | { ok: false; error: string };
}

const initialSession = restoreSession();
const initialProgress = initialSession
  ? loadProgressFromStorage(initialSession.accountId, initialSession.username)
  : loadProgressFromStorage('guest_commander', 'Guest Commander');

export const useGameStore = create<GameStoreState>((set, get) => ({
  session: initialSession,
  progress: initialProgress,

  setSession: (session) => {
    const loaded = loadProgressFromStorage(session.accountId, session.username);
    set({ session, progress: loaded });
  },

  enterGuestMode: () => {
    const guest = createGuestSession();
    const loaded = loadProgressFromStorage(guest.accountId, guest.username);
    set({ session: guest, progress: loaded });
  },

  logout: () => {
    // Logging out NEVER deletes saved progress
    clearSession();
    const guestFallback = loadProgressFromStorage('guest_commander', 'Guest Commander');
    set({ session: null, progress: guestFallback });
  },

  markDynastyIntroSeen: (dynastyId) => {
    const current = get().progress;
    if (current.seenDynastyIntros.includes(dynastyId)) return;
    const updated: PlayerProgress = {
      ...current,
      seenDynastyIntros: [...current.seenDynastyIntros, dynastyId],
      lastPlayedDate: new Date().toISOString(),
    };
    saveProgressToStorage(updated);
    set({ progress: updated });
  },

  recordChapterAttempt: (input) => {
    const current = get().progress;
    const chapter = CHAPTERS.find((c) => c.id === input.chapterId) ?? CHAPTERS[0];

    const attempt: AttemptRecord = {
      id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      chapterId: input.chapterId,
      chapterTitle: chapter.title,
      dynastyId: chapter.dynastyId,
      victory: input.victory,
      score: Math.round(input.score),
      stars: input.victory ? Math.max(1, Math.min(3, input.stars)) : 0,
      destructionPercent: Math.round(input.destructionPercent * 10) / 10,
      projectilesUsed: input.projectilesUsed,
      chainReactions: input.chainReactions,
      completionSeconds: Math.round(input.completionSeconds),
      playedAt: new Date().toISOString(),
    };

    const prevBest = current.bestScoresByChapter[input.chapterId] ?? 0;
    const prevStars = current.starsByChapter[input.chapterId] ?? 0;
    const newBestScore = input.victory && attempt.score > prevBest;

    const completedSet = new Set(current.completedChapters);
    const unlockedSet = new Set(current.unlockedChapters);

    let newlyUnlockedChapter: number | null = null;
    let newlyUnlockedDynasty: DynastyKey | null = null;

    if (input.victory) {
      completedSet.add(input.chapterId);
      const nextChapterId = input.chapterId + 1;
      if (nextChapterId <= CHAPTERS.length && !unlockedSet.has(nextChapterId)) {
        unlockedSet.add(nextChapterId);
        newlyUnlockedChapter = nextChapterId;
        const nextChapter = CHAPTERS.find((c) => c.id === nextChapterId);
        if (nextChapter && nextChapter.dynastyId !== chapter.dynastyId) {
          newlyUnlockedDynasty = nextChapter.dynastyId;
        }
      }
    }

    const updatedStars = {
      ...current.starsByChapter,
      ...(input.victory ? { [input.chapterId]: Math.max(prevStars, attempt.stars) } : {}),
    };

    const updatedBestScores = {
      ...current.bestScoresByChapter,
      ...(input.victory ? { [input.chapterId]: Math.max(prevBest, attempt.score) } : {}),
    };

    const completedArr = Array.from(completedSet).sort((a, b) => a - b);
    const unlockedArr = Array.from(unlockedSet).sort((a, b) => a - b);

    // Compute newly unlocked achievements
    const achSet = new Set(current.achievements);
    const beforeCount = achSet.size;
    if (completedSet.has(1)) achSet.add('first_breach');
    if (input.chainReactions >= 4) achSet.add('chain_architect');
    if (input.victory && attempt.stars === 3) achSet.add('perfectionist');
    if ([1, 2, 3].every((id) => completedSet.has(id))) achSet.add('princess_conquered');
    if ([4, 5, 6].every((id) => completedSet.has(id))) achSet.add('dragon_conquered');
    if ([7, 8, 9].every((id) => completedSet.has(id))) achSet.add('river_conquered');
    if (CHAPTERS.every((c) => completedSet.has(c.id))) achSet.add('shadow_conquered');
    const cumulativeStars = Object.values(updatedStars).reduce((a, b) => a + b, 0);
    if (cumulativeStars >= 24) achSet.add('star_collector');

    const earnedNewAchievements =
      achSet.size > beforeCount
        ? Array.from(achSet).filter((a) => !current.achievements.includes(a))
        : [];

    const highestUnlocked = unlockedArr[unlockedArr.length - 1] ?? 1;
    const nextCurrentChapter = CHAPTERS.find((c) => c.id === highestUnlocked) ?? chapter;

    const updated: PlayerProgress = {
      ...current,
      currentChapter: nextCurrentChapter.id,
      currentDynasty: nextCurrentChapter.dynastyId,
      completedChapters: completedArr,
      unlockedChapters: unlockedArr,
      starsByChapter: updatedStars,
      bestScoresByChapter: updatedBestScores,
      attemptHistory: [attempt, ...current.attemptHistory].slice(0, 80),
      totalProjectilesLaunched: current.totalProjectilesLaunched + input.projectilesUsed,
      achievements: Array.from(achSet),
      lastPlayedDate: new Date().toISOString(),
    };

    saveProgressToStorage(updated);
    set({ progress: updated });

    return {
      newlyUnlockedChapter,
      newlyUnlockedDynasty,
      newBestScore,
      earnedNewAchievements,
    };
  },

  updateSettings: (partial) => {
    const current = get().progress;
    const updated: PlayerProgress = {
      ...current,
      settings: { ...current.settings, ...partial },
    };
    saveProgressToStorage(updated);
    set({ progress: updated });
  },

  setChapterBackdrop: (chapterId, backdropSrc) => {
    const current = get().progress;
    const updated: PlayerProgress = {
      ...current,
      selectedBackdropByChapter: {
        ...current.selectedBackdropByChapter,
        [chapterId]: backdropSrc,
      },
    };
    saveProgressToStorage(updated);
    set({ progress: updated });
  },

  resetProgress: () => {
    const current = get().progress;
    const fresh = createInitialProgress(current.accountId, current.username);
    fresh.settings = { ...current.settings };
    saveProgressToStorage(fresh);
    set({ progress: fresh });
  },

  exportProgressJson: () => {
    const payload = {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      project: 'Castle Destroyer — The Fall of Dynasties',
      progress: get().progress,
    };
    return JSON.stringify(payload, null, 2);
  },

  importProgressJson: (jsonText) => {
    try {
      const parsed = JSON.parse(jsonText);
      const data = parsed?.progress ?? parsed;
      if (!data || typeof data !== 'object') {
        return { ok: false, error: 'Invalid progress file structure.' };
      }
      if (!Array.isArray(data.unlockedChapters) || !Array.isArray(data.completedChapters)) {
        return { ok: false, error: 'Missing required campaign chapter progression fields.' };
      }

      const validChapterIds = new Set(CHAPTERS.map((c) => c.id));
      const sanitizedCompleted = Array.from(
        new Set<number>(
          data.completedChapters.filter(
            (n: unknown): n is number => typeof n === 'number' && validChapterIds.has(n),
          ),
        ),
      ).sort((a, b) => a - b);

      const sanitizedUnlocked = Array.from(
        new Set<number>([
          1,
          ...data.unlockedChapters.filter(
            (n: unknown): n is number => typeof n === 'number' && validChapterIds.has(n),
          ),
        ]),
      ).sort((a, b) => a - b);

      const sanitizedStars: Record<number, number> = {};
      if (data.starsByChapter && typeof data.starsByChapter === 'object') {
        for (const [k, v] of Object.entries(data.starsByChapter)) {
          const id = Number(k);
          const stars = Number(v);
          if (validChapterIds.has(id) && Number.isFinite(stars)) {
            sanitizedStars[id] = Math.max(0, Math.min(3, Math.round(stars)));
          }
        }
      }

      const sanitizedScores: Record<number, number> = {};
      if (data.bestScoresByChapter && typeof data.bestScoresByChapter === 'object') {
        for (const [k, v] of Object.entries(data.bestScoresByChapter)) {
          const id = Number(k);
          const score = Number(v);
          if (validChapterIds.has(id) && Number.isFinite(score) && score >= 0) {
            sanitizedScores[id] = Math.round(score);
          }
        }
      }

      const sanitizedBackdrops: Record<number, string> = {};
      if (data.selectedBackdropByChapter && typeof data.selectedBackdropByChapter === 'object') {
        for (const [k, v] of Object.entries(data.selectedBackdropByChapter)) {
          const id = Number(k);
          if (validChapterIds.has(id) && typeof v === 'string' && v.startsWith('/')) {
            sanitizedBackdrops[id] = v;
          }
        }
      }

      const current = get().progress;
      const highestUnlocked = sanitizedUnlocked[sanitizedUnlocked.length - 1] ?? 1;
      const targetChapter = CHAPTERS.find((c) => c.id === highestUnlocked) ?? CHAPTERS[0];

      const merged: PlayerProgress = {
        ...current,
        currentChapter: targetChapter.id,
        currentDynasty: targetChapter.dynastyId,
        completedChapters: sanitizedCompleted,
        unlockedChapters: sanitizedUnlocked,
        starsByChapter: sanitizedStars,
        bestScoresByChapter: sanitizedScores,
        selectedBackdropByChapter: sanitizedBackdrops,
        totalProjectilesLaunched:
          typeof data.totalProjectilesLaunched === 'number' && data.totalProjectilesLaunched >= 0
            ? Math.round(data.totalProjectilesLaunched)
            : current.totalProjectilesLaunched,
        achievements: Array.isArray(data.achievements)
          ? data.achievements.filter((a: unknown): a is string => typeof a === 'string')
          : current.achievements,
        attemptHistory: Array.isArray(data.attemptHistory)
          ? data.attemptHistory.slice(0, 80)
          : current.attemptHistory,
        lastPlayedDate: new Date().toISOString(),
      };

      saveProgressToStorage(merged);
      set({ progress: merged });
      return { ok: true };
    } catch {
      return { ok: false, error: 'Could not parse JSON file. Please select a valid export.' };
    }
  },
}));
