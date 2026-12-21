import { create } from 'zustand';
import { DynastyKey } from '../assets/manifest';
import { ACHIEVEMENTS, CHAPTERS, DYNASTIES } from '../data/chapters';
import { LAUNCHERS, LauncherId } from '../data/launchers';
import { getUnlockedProjectilesAtChapter, ProjectileId } from '../data/projectiles';
import {
  isChapterSequentiallyUnlocked,
  sanitizeSequentialUnlockedChapters as computeSequentialUnlocked,
} from '../game/progression/chapterObjectives';
import {
  LocalSession,
  clearSession,
  createGuestSession,
  restoreSession,
} from '../utils/cryptoAuth';

export type GraphicsQuality = 'low' | 'medium' | 'high';
export type MusicThemeId = 'miami_sunshine' | 'here_it_comes_again' | 'medieval_ambient';

export const PROGRESS_SCHEMA_VERSION = 2;

const VALID_DYNASTIES = new Set<DynastyKey>(['princess', 'dragon', 'river', 'shadow']);
const VALID_GRAPHICS_QUALITIES = new Set<GraphicsQuality>(['low', 'medium', 'high']);
const VALID_MUSIC_THEMES = new Set<MusicThemeId>([
  'miami_sunshine',
  'here_it_comes_again',
  'medieval_ambient',
]);
const VALID_ACHIEVEMENT_IDS = new Set(ACHIEVEMENTS.map((a) => a.id));
const VALID_CHAPTER_IDS = new Set(CHAPTERS.map((c) => c.id));
const CHAPTER_BY_ID = new Map(CHAPTERS.map((c) => [c.id, c]));

const PROGRESS_PREFIX = 'cd_dynasties_progress_v1_';
const CORRUPTED_BACKUP_PREFIX = 'cd_dynasties_corrupted_v1_';

export interface PlayerSettings {
  masterVolume: number; // 0..1
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  muted: boolean;
  musicTheme: MusicThemeId;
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
  wallsDestroyed?: number;
  towersDestroyed?: number;
  completionSeconds: number;
  playedAt: string;
}

export interface StorageNotice {
  id: string;
  kind: 'corrupted' | 'save_failed' | 'warning';
  message: string;
}

export interface PlayerProgress {
  schemaVersion: number;
  revision?: number;
  accountId: string;
  username: string;
  currentDynasty: DynastyKey;
  currentChapter: number;
  completedChapters: number[];
  unlockedChapters: number[];
  seenDynastyIntros: DynastyKey[];
  starsByChapter: Record<number, number>;
  bestScoresByChapter: Record<number, number>;
  bestDestructionByChapter: Record<number, number>;
  selectedBackdropByChapter: Record<number, string>;
  selectedLauncher: LauncherId;
  unlockedProjectiles: ProjectileId[];
  totalWallsDestroyed: number;
  totalTowersDestroyed: number;
  attemptHistory: AttemptRecord[];
  totalProjectilesLaunched: number;
  achievements: string[];
  settings: PlayerSettings;
  lastPlayedDate: string;
}

export const DEFAULT_SETTINGS: PlayerSettings = {
  masterVolume: 0.72,
  musicVolume: 0.48,
  sfxVolume: 0.8,
  muted: false,
  musicTheme: 'miami_sunshine',
  graphicsQuality: 'high',
  particleEffects: true,
  cameraShake: true,
  reducedMotion: false,
};

function sanitizeSelectedLauncher(raw: unknown, fallback: LauncherId): LauncherId {
  if (typeof raw === 'string' && Object.prototype.hasOwnProperty.call(LAUNCHERS, raw)) {
    return raw as LauncherId;
  }
  return fallback;
}

function sanitizeDynastyKey(raw: unknown, fallback: DynastyKey): DynastyKey {
  if (typeof raw === 'string' && VALID_DYNASTIES.has(raw as DynastyKey)) {
    return raw as DynastyKey;
  }
  return fallback;
}

function sanitizeUnitVolume(raw: unknown, fallback: number): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return Math.max(0, Math.min(1, raw));
  }
  return fallback;
}

export function sanitizeSettings(
  raw: unknown,
  fallback: PlayerSettings = DEFAULT_SETTINGS,
): PlayerSettings {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...fallback };
  }
  const src = raw as Record<string, unknown>;
  return {
    masterVolume: sanitizeUnitVolume(src.masterVolume, fallback.masterVolume),
    musicVolume: sanitizeUnitVolume(src.musicVolume, fallback.musicVolume),
    sfxVolume: sanitizeUnitVolume(src.sfxVolume, fallback.sfxVolume),
    muted: typeof src.muted === 'boolean' ? src.muted : fallback.muted,
    musicTheme:
      typeof src.musicTheme === 'string' &&
      VALID_MUSIC_THEMES.has(src.musicTheme as MusicThemeId)
        ? (src.musicTheme as MusicThemeId)
        : fallback.musicTheme,
    graphicsQuality:
      typeof src.graphicsQuality === 'string' &&
      VALID_GRAPHICS_QUALITIES.has(src.graphicsQuality as GraphicsQuality)
        ? (src.graphicsQuality as GraphicsQuality)
        : fallback.graphicsQuality,
    particleEffects:
      typeof src.particleEffects === 'boolean' ? src.particleEffects : fallback.particleEffects,
    cameraShake: typeof src.cameraShake === 'boolean' ? src.cameraShake : fallback.cameraShake,
    reducedMotion:
      typeof src.reducedMotion === 'boolean' ? src.reducedMotion : fallback.reducedMotion,
  };
}

function sanitizeFiniteCounter(raw: unknown, fallback: number, maxVal = 1_000_000): number {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 0) {
    return Math.min(maxVal, Math.round(raw));
  }
  return fallback;
}

function sanitizeAchievements(raw: unknown, fallback: string[] = []): string[] {
  if (!Array.isArray(raw)) return [...fallback];
  return Array.from(
    new Set(
      raw.filter((id): id is string => typeof id === 'string' && VALID_ACHIEVEMENT_IDS.has(id)),
    ),
  );
}

function sanitizeSeenDynastyIntros(raw: unknown): DynastyKey[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(
    new Set(
      raw.filter((d): d is DynastyKey => typeof d === 'string' && VALID_DYNASTIES.has(d as DynastyKey)),
    ),
  );
}

export function sanitizeAttemptHistory(raw: unknown): {
  valid: AttemptRecord[];
  droppedCount: number;
} {
  if (!Array.isArray(raw)) {
    return { valid: [], droppedCount: raw !== undefined ? 1 : 0 };
  }

  const valid: AttemptRecord[] = [];
  let droppedCount = 0;

  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      droppedCount += 1;
      continue;
    }
    const rec = item as Record<string, unknown>;
    const chapterId = rec.chapterId;
    if (
      typeof rec.id !== 'string' ||
      rec.id.trim().length === 0 ||
      typeof chapterId !== 'number' ||
      !Number.isInteger(chapterId) ||
      !VALID_CHAPTER_IDS.has(chapterId) ||
      typeof rec.victory !== 'boolean' ||
      typeof rec.score !== 'number' ||
      !Number.isFinite(rec.score) ||
      rec.score < 0 ||
      typeof rec.stars !== 'number' ||
      !Number.isInteger(rec.stars) ||
      rec.stars < 0 ||
      rec.stars > 3 ||
      typeof rec.destructionPercent !== 'number' ||
      !Number.isFinite(rec.destructionPercent) ||
      rec.destructionPercent < 0 ||
      rec.destructionPercent > 100 ||
      typeof rec.projectilesUsed !== 'number' ||
      !Number.isInteger(rec.projectilesUsed) ||
      rec.projectilesUsed < 0 ||
      typeof rec.chainReactions !== 'number' ||
      !Number.isInteger(rec.chainReactions) ||
      rec.chainReactions < 0 ||
      typeof rec.completionSeconds !== 'number' ||
      !Number.isFinite(rec.completionSeconds) ||
      rec.completionSeconds < 0 ||
      typeof rec.playedAt !== 'string'
    ) {
      droppedCount += 1;
      continue;
    }

    const chapter = CHAPTER_BY_ID.get(chapterId) ?? CHAPTERS[0];
    valid.push({
      id: rec.id.slice(0, 64),
      chapterId,
      chapterTitle:
        typeof rec.chapterTitle === 'string' && rec.chapterTitle.trim().length > 0
          ? rec.chapterTitle.slice(0, 120)
          : chapter.title,
      dynastyId: sanitizeDynastyKey(rec.dynastyId, chapter.dynastyId),
      victory: rec.victory,
      score: Math.min(10_000_000, Math.round(rec.score)),
      stars: rec.victory ? Math.max(1, Math.min(3, rec.stars)) : 0,
      destructionPercent: Math.round(Math.min(100, rec.destructionPercent) * 10) / 10,
      projectilesUsed: Math.min(100, rec.projectilesUsed),
      chainReactions: Math.min(1_000, rec.chainReactions),
      wallsDestroyed:
        typeof rec.wallsDestroyed === 'number' &&
        Number.isFinite(rec.wallsDestroyed) &&
        rec.wallsDestroyed >= 0
          ? Math.min(10_000, Math.round(rec.wallsDestroyed))
          : 0,
      towersDestroyed:
        typeof rec.towersDestroyed === 'number' &&
        Number.isFinite(rec.towersDestroyed) &&
        rec.towersDestroyed >= 0
          ? Math.min(1_000, Math.round(rec.towersDestroyed))
          : 0,
      completionSeconds: Math.min(86_400, Math.round(rec.completionSeconds)),
      playedAt: rec.playedAt.slice(0, 64),
    });

    if (valid.length >= 80) break;
  }

  return { valid, droppedCount };
}

function sanitizeNumberRecord(
  raw: unknown,
  minVal: number,
  maxVal: number,
  decimals = 0,
): Record<number, number> {
  const out: Record<number, number> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    const id = Number(key);
    const num = Number(val);
    if (
      Number.isInteger(id) &&
      VALID_CHAPTER_IDS.has(id) &&
      typeof val === 'number' &&
      Number.isFinite(num) &&
      num >= minVal
    ) {
      const clamped = Math.min(maxVal, num);
      const factor = Math.pow(10, decimals);
      out[id] = decimals > 0 ? Math.round(clamped * factor) / factor : Math.round(clamped);
    }
  }
  return out;
}

function sanitizeBackdropsRecord(raw: unknown): Record<number, string> {
  const out: Record<number, string> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    const id = Number(key);
    if (
      Number.isInteger(id) &&
      VALID_CHAPTER_IDS.has(id) &&
      typeof val === 'string' &&
      val.startsWith('/') &&
      val.length <= 240
    ) {
      out[id] = val;
    }
  }
  return out;
}

export function createInitialProgress(accountId: string, username: string): PlayerProgress {
  return {
    schemaVersion: PROGRESS_SCHEMA_VERSION,
    revision: 1,
    accountId,
    username,
    currentDynasty: 'princess',
    currentChapter: 1,
    completedChapters: [],
    unlockedChapters: [1],
    seenDynastyIntros: [],
    starsByChapter: {},
    bestScoresByChapter: {},
    bestDestructionByChapter: {},
    selectedBackdropByChapter: {},
    selectedLauncher: 'siege_carriage',
    unlockedProjectiles: getUnlockedProjectilesAtChapter(1),
    totalWallsDestroyed: 0,
    totalTowersDestroyed: 0,
    attemptHistory: [],
    totalProjectilesLaunched: 0,
    achievements: [],
    settings: { ...DEFAULT_SETTINGS },
    lastPlayedDate: new Date().toISOString(),
  };
}

/**
 * Enforces strict sequential chapter unlocking:
 * Chapter 1 is always unlocked; Chapter N (N > 1) is unlocked ONLY when
 * every prior chapter 1..(N-1) is present in completedChapters.
 */
export function sanitizeSequentialUnlockedChapters(completedChapters: Iterable<number>): number[] {
  return computeSequentialUnlocked(completedChapters, CHAPTERS.length);
}

/**
 * Normalizes a completed chapter list to a valid contiguous prefix 1..K
 * so corrupted or hand-edited completion arrays cannot create unreachable gaps.
 */
function normalizeSequentialCompletedChapters(rawCompleted: number[]): number[] {
  const set = new Set(rawCompleted.filter((n) => Number.isInteger(n) && VALID_CHAPTER_IDS.has(n)));
  const sequential: number[] = [];
  for (let ch = 1; ch <= CHAPTERS.length; ch += 1) {
    if (!set.has(ch)) break;
    sequential.push(ch);
  }
  return sequential;
}

/**
 * Versioned migration preserving existing player accounts and compatible v1 saved progress
 * while enforcing strict sequential progression locks and validating every persisted field.
 */
export function migrateProgressData(
  parsed: Partial<PlayerProgress>,
  accountId: string,
  username: string,
): PlayerProgress {
  const base = createInitialProgress(accountId, username);
  const rawCompleted = Array.isArray(parsed.completedChapters)
    ? parsed.completedChapters.filter(
        (n): n is number => typeof n === 'number' && Number.isInteger(n) && VALID_CHAPTER_IDS.has(n),
      )
    : [];
  const completedChapters = normalizeSequentialCompletedChapters(rawCompleted);
  const unlockedChapters = sanitizeSequentialUnlockedChapters(completedChapters);
  const highestUnlocked = unlockedChapters[unlockedChapters.length - 1] ?? 1;
  const activeChapterObj = CHAPTER_BY_ID.get(highestUnlocked) ?? CHAPTERS[0];

  const { valid: attemptHistory } = sanitizeAttemptHistory(parsed.attemptHistory);
  const migratedBestDestruction = sanitizeNumberRecord(parsed.bestDestructionByChapter, 0, 100, 1);

  for (const att of attemptHistory) {
    if (att.destructionPercent > (migratedBestDestruction[att.chapterId] ?? 0)) {
      migratedBestDestruction[att.chapterId] = Math.min(100, att.destructionPercent);
    }
  }

  return {
    schemaVersion: PROGRESS_SCHEMA_VERSION,
    revision: sanitizeFiniteCounter(parsed.revision, 1, 1_000_000_000),
    accountId,
    username:
      typeof parsed.username === 'string' && parsed.username.trim().length > 0
        ? parsed.username.trim().slice(0, 32)
        : username,
    currentChapter: activeChapterObj.id,
    currentDynasty: sanitizeDynastyKey(parsed.currentDynasty, activeChapterObj.dynastyId),
    completedChapters,
    unlockedChapters,
    seenDynastyIntros: sanitizeSeenDynastyIntros(parsed.seenDynastyIntros),
    starsByChapter: sanitizeNumberRecord(parsed.starsByChapter, 0, 3, 0),
    bestScoresByChapter: sanitizeNumberRecord(parsed.bestScoresByChapter, 0, 10_000_000, 0),
    bestDestructionByChapter: migratedBestDestruction,
    selectedBackdropByChapter: sanitizeBackdropsRecord(parsed.selectedBackdropByChapter),
    selectedLauncher: sanitizeSelectedLauncher(parsed.selectedLauncher, base.selectedLauncher),
    unlockedProjectiles: getUnlockedProjectilesAtChapter(highestUnlocked),
    totalWallsDestroyed: sanitizeFiniteCounter(parsed.totalWallsDestroyed, 0),
    totalTowersDestroyed: sanitizeFiniteCounter(parsed.totalTowersDestroyed, 0),
    totalProjectilesLaunched: sanitizeFiniteCounter(parsed.totalProjectilesLaunched, 0),
    attemptHistory,
    achievements: sanitizeAchievements(parsed.achievements),
    settings: sanitizeSettings(parsed.settings, DEFAULT_SETTINGS),
    lastPlayedDate:
      typeof parsed.lastPlayedDate === 'string' && parsed.lastPlayedDate.length > 0
        ? parsed.lastPlayedDate.slice(0, 64)
        : base.lastPlayedDate,
  };
}

function getStorageSafe(): Storage | null {
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch {
    return null;
  }
  return null;
}

function loadProgressFromStorage(
  accountId: string,
  username: string,
): { progress: PlayerProgress; notice: StorageNotice | null } {
  const storage = getStorageSafe();
  if (!storage) {
    return {
      progress: createInitialProgress(accountId, username),
      notice: {
        id: `notice_${Date.now()}`,
        kind: 'warning',
        message: 'Browser local storage is unavailable; campaign progress exists only in memory for this session.',
      },
    };
  }

  let raw: string | null = null;
  try {
    raw = storage.getItem(`${PROGRESS_PREFIX}${accountId}`);
    if (!raw) {
      const fresh = createInitialProgress(accountId, username);
      saveProgressToStorage(fresh);
      return { progress: fresh, notice: null };
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Corrupted progress object');
    }
    const migrated = migrateProgressData(parsed as Partial<PlayerProgress>, accountId, username);
    if (((parsed as Partial<PlayerProgress>).schemaVersion ?? 1) < PROGRESS_SCHEMA_VERSION) {
      saveProgressToStorage(migrated);
    }
    return { progress: migrated, notice: null };
  } catch {
    // Preserve corrupted payload before initializing fresh state so player data isn't silently destroyed.
    if (raw) {
      try {
        storage.setItem(`${CORRUPTED_BACKUP_PREFIX}${accountId}_${Date.now()}`, raw);
      } catch {
        // Ignore backup quota failure.
      }
    }
    return {
      progress: createInitialProgress(accountId, username),
      notice: {
        id: `corrupted_${Date.now()}`,
        kind: 'corrupted',
        message:
          'Saved campaign progress could not be read and was backed up for recovery. Export or restore a backup if needed.',
      },
    };
  }
}

function saveProgressToStorage(progress: PlayerProgress): { ok: true } | { ok: false; notice: StorageNotice } {
  const storage = getStorageSafe();
  if (!storage) {
    return {
      ok: false,
      notice: {
        id: `save_err_${Date.now()}`,
        kind: 'save_failed',
        message: 'Browser storage is unavailable. Export your JSON progress before closing this tab.',
      },
    };
  }
  try {
    storage.setItem(`${PROGRESS_PREFIX}${progress.accountId}`, JSON.stringify(progress));
    return { ok: true };
  } catch {
    return {
      ok: false,
      notice: {
        id: `save_err_${Date.now()}`,
        kind: 'save_failed',
        message:
          'Unable to save progress to browser storage (storage quota full or blocked). Export JSON to avoid losing progress.',
      },
    };
  }
}

/**
 * Reconciles in-memory state with any newer writes committed by another open tab
 * for the same commander account so concurrent tabs do not clobber progress.
 */
function mergeProgressSnapshots(local: PlayerProgress, remote: PlayerProgress): PlayerProgress {
  const remoteRev = remote.revision ?? 0;
  const localRev = local.revision ?? 0;
  if (remoteRev <= localRev) return local;

  const mergedCompleted = normalizeSequentialCompletedChapters([
    ...local.completedChapters,
    ...remote.completedChapters,
  ]);
  const mergedUnlocked = sanitizeSequentialUnlockedChapters(mergedCompleted);
  const highestUnlocked = mergedUnlocked[mergedUnlocked.length - 1] ?? 1;
  const targetChapter = CHAPTER_BY_ID.get(highestUnlocked) ?? CHAPTERS[0];

  const starsByChapter: Record<number, number> = { ...remote.starsByChapter };
  for (const [k, v] of Object.entries(local.starsByChapter)) {
    const id = Number(k);
    starsByChapter[id] = Math.max(starsByChapter[id] ?? 0, v);
  }

  const bestScoresByChapter: Record<number, number> = { ...remote.bestScoresByChapter };
  for (const [k, v] of Object.entries(local.bestScoresByChapter)) {
    const id = Number(k);
    bestScoresByChapter[id] = Math.max(bestScoresByChapter[id] ?? 0, v);
  }

  const bestDestructionByChapter: Record<number, number> = { ...remote.bestDestructionByChapter };
  for (const [k, v] of Object.entries(local.bestDestructionByChapter)) {
    const id = Number(k);
    bestDestructionByChapter[id] = Math.max(bestDestructionByChapter[id] ?? 0, v);
  }

  const attemptById = new Map<string, AttemptRecord>();
  for (const att of [...remote.attemptHistory, ...local.attemptHistory]) {
    if (!attemptById.has(att.id)) {
      attemptById.set(att.id, att);
    }
  }
  const attemptHistory = Array.from(attemptById.values())
    .sort((a, b) => b.playedAt.localeCompare(a.playedAt))
    .slice(0, 80);

  return {
    ...remote,
    revision: Math.max(localRev, remoteRev),
    currentChapter: targetChapter.id,
    currentDynasty: targetChapter.dynastyId,
    completedChapters: mergedCompleted,
    unlockedChapters: mergedUnlocked,
    seenDynastyIntros: Array.from(
      new Set([...remote.seenDynastyIntros, ...local.seenDynastyIntros]),
    ),
    starsByChapter,
    bestScoresByChapter,
    bestDestructionByChapter,
    unlockedProjectiles: getUnlockedProjectilesAtChapter(highestUnlocked),
    totalWallsDestroyed: Math.max(local.totalWallsDestroyed, remote.totalWallsDestroyed),
    totalTowersDestroyed: Math.max(local.totalTowersDestroyed, remote.totalTowersDestroyed),
    totalProjectilesLaunched: Math.max(
      local.totalProjectilesLaunched,
      remote.totalProjectilesLaunched,
    ),
    achievements: Array.from(new Set([...remote.achievements, ...local.achievements])),
    attemptHistory,
  };
}

function readLatestStoredSnapshot(current: PlayerProgress): PlayerProgress {
  const storage = getStorageSafe();
  if (!storage) return current;
  try {
    const raw = storage.getItem(`${PROGRESS_PREFIX}${current.accountId}`);
    if (!raw) return current;
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return current;
    const migrated = migrateProgressData(parsed, current.accountId, current.username);
    return mergeProgressSnapshots(current, migrated);
  } catch {
    return current;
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

export function isChapterUnlocked(progress: PlayerProgress, chapterId: number): boolean {
  return isChapterSequentiallyUnlocked(
    chapterId,
    progress.unlockedChapters,
    progress.completedChapters,
    CHAPTERS.length,
  );
}

export function isDynastyUnlocked(progress: PlayerProgress, dynastyId: DynastyKey): boolean {
  const dynasty = DYNASTIES.find((d) => d.id === dynastyId);
  if (!dynasty) return false;
  return isChapterUnlocked(progress, dynasty.chapterIds[0]);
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
  wallsDestroyed?: number;
  towersDestroyed?: number;
  completionSeconds: number;
}

export type ImportProgressResult =
  | { ok: true; warning?: string }
  | { ok: false; error: string };

interface GameStoreState {
  session: LocalSession | null;
  progress: PlayerProgress;
  storageNotice: StorageNotice | null;
  dismissStorageNotice: () => void;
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
  setSelectedLauncher: (launcherId: LauncherId) => void;
  resetProgress: () => void;
  exportProgressJson: () => string;
  importProgressJson: (jsonText: string) => ImportProgressResult;
}

const initialSession = restoreSession();
const initialLoaded = initialSession
  ? loadProgressFromStorage(initialSession.accountId, initialSession.username)
  : loadProgressFromStorage('guest_commander', 'Guest Commander');

export const useGameStore = create<GameStoreState>((set, get) => ({
  session: initialSession,
  progress: initialLoaded.progress,
  storageNotice: initialLoaded.notice,

  dismissStorageNotice: () => set({ storageNotice: null }),

  setSession: (session) => {
    const loaded = loadProgressFromStorage(session.accountId, session.username);
    set({ session, progress: loaded.progress, storageNotice: loaded.notice });
  },

  enterGuestMode: () => {
    const guest = createGuestSession();
    const loaded = loadProgressFromStorage(guest.accountId, guest.username);
    set({ session: guest, progress: loaded.progress, storageNotice: loaded.notice });
  },

  logout: () => {
    clearSession();
    const guestFallback = loadProgressFromStorage('guest_commander', 'Guest Commander');
    set({ session: null, progress: guestFallback.progress, storageNotice: guestFallback.notice });
  },

  markDynastyIntroSeen: (dynastyId) => {
    if (!VALID_DYNASTIES.has(dynastyId)) return;
    const current = readLatestStoredSnapshot(get().progress);
    if (current.seenDynastyIntros.includes(dynastyId)) return;
    const updated: PlayerProgress = {
      ...current,
      revision: (current.revision ?? 0) + 1,
      seenDynastyIntros: [...current.seenDynastyIntros, dynastyId],
      lastPlayedDate: new Date().toISOString(),
    };
    const saveRes = saveProgressToStorage(updated);
    set({
      progress: updated,
      ...(saveRes.ok ? {} : { storageNotice: saveRes.notice }),
    });
  },

  recordChapterAttempt: (input) => {
    const current = readLatestStoredSnapshot(get().progress);
    const chapter = CHAPTER_BY_ID.get(input.chapterId) ?? CHAPTERS[0];

    const attempt: AttemptRecord = {
      id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      chapterId: input.chapterId,
      chapterTitle: chapter.title,
      dynastyId: chapter.dynastyId,
      victory: input.victory,
      score: Math.max(0, Math.round(Number.isFinite(input.score) ? input.score : 0)),
      stars: input.victory ? Math.max(1, Math.min(3, Math.round(input.stars))) : 0,
      destructionPercent:
        Math.round(
          Math.max(0, Math.min(100, Number.isFinite(input.destructionPercent) ? input.destructionPercent : 0)) * 10,
        ) / 10,
      projectilesUsed: Math.max(0, Math.round(input.projectilesUsed)),
      chainReactions: Math.max(0, Math.round(input.chainReactions)),
      wallsDestroyed: Math.max(0, Math.round(input.wallsDestroyed ?? 0)),
      towersDestroyed: Math.max(0, Math.round(input.towersDestroyed ?? 0)),
      completionSeconds: Math.max(1, Math.round(input.completionSeconds)),
      playedAt: new Date().toISOString(),
    };

    const prevBest = current.bestScoresByChapter[input.chapterId] ?? 0;
    const prevBestDestruction = current.bestDestructionByChapter[input.chapterId] ?? 0;
    const prevStars = current.starsByChapter[input.chapterId] ?? 0;
    const newBestScore = input.victory && attempt.score > prevBest;

    const completedSet = new Set(current.completedChapters);
    const prevUnlockedArr = sanitizeSequentialUnlockedChapters(completedSet);
    const prevUnlockedSet = new Set(prevUnlockedArr);

    let newlyUnlockedChapter: number | null = null;
    let newlyUnlockedDynasty: DynastyKey | null = null;

    if (input.victory) {
      completedSet.add(input.chapterId);
    }

    const completedArr = normalizeSequentialCompletedChapters(Array.from(completedSet));
    const unlockedArr = sanitizeSequentialUnlockedChapters(completedArr);

    if (input.victory) {
      const nextChapterId = input.chapterId + 1;
      if (
        nextChapterId <= CHAPTERS.length &&
        unlockedArr.includes(nextChapterId) &&
        !prevUnlockedSet.has(nextChapterId)
      ) {
        newlyUnlockedChapter = nextChapterId;
        const nextChapter = CHAPTER_BY_ID.get(nextChapterId);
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

    const updatedBestDestruction = {
      ...current.bestDestructionByChapter,
      [input.chapterId]: Math.max(prevBestDestruction, attempt.destructionPercent),
    };

    const achSet = new Set(sanitizeAchievements(current.achievements));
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
    const nextCurrentChapter = CHAPTER_BY_ID.get(highestUnlocked) ?? chapter;

    const updated: PlayerProgress = {
      ...current,
      schemaVersion: PROGRESS_SCHEMA_VERSION,
      revision: (current.revision ?? 0) + 1,
      currentChapter: nextCurrentChapter.id,
      currentDynasty: nextCurrentChapter.dynastyId,
      completedChapters: completedArr,
      unlockedChapters: unlockedArr,
      starsByChapter: updatedStars,
      bestScoresByChapter: updatedBestScores,
      bestDestructionByChapter: updatedBestDestruction,
      unlockedProjectiles: getUnlockedProjectilesAtChapter(highestUnlocked),
      totalWallsDestroyed: current.totalWallsDestroyed + (attempt.wallsDestroyed ?? 0),
      totalTowersDestroyed: current.totalTowersDestroyed + (attempt.towersDestroyed ?? 0),
      attemptHistory: [attempt, ...current.attemptHistory].slice(0, 80),
      totalProjectilesLaunched: current.totalProjectilesLaunched + attempt.projectilesUsed,
      achievements: Array.from(achSet),
      lastPlayedDate: new Date().toISOString(),
    };

    const saveRes = saveProgressToStorage(updated);
    set({
      progress: updated,
      ...(saveRes.ok ? {} : { storageNotice: saveRes.notice }),
    });

    return {
      newlyUnlockedChapter,
      newlyUnlockedDynasty,
      newBestScore,
      earnedNewAchievements,
    };
  },

  updateSettings: (partial) => {
    const current = readLatestStoredSnapshot(get().progress);
    const mergedSettings = sanitizeSettings({ ...current.settings, ...partial }, current.settings);
    const updated: PlayerProgress = {
      ...current,
      revision: (current.revision ?? 0) + 1,
      settings: mergedSettings,
    };
    const saveRes = saveProgressToStorage(updated);
    set({
      progress: updated,
      ...(saveRes.ok ? {} : { storageNotice: saveRes.notice }),
    });
  },

  setChapterBackdrop: (chapterId, backdropSrc) => {
    if (!VALID_CHAPTER_IDS.has(chapterId) || !backdropSrc.startsWith('/')) return;
    const current = readLatestStoredSnapshot(get().progress);
    const updated: PlayerProgress = {
      ...current,
      revision: (current.revision ?? 0) + 1,
      selectedBackdropByChapter: {
        ...current.selectedBackdropByChapter,
        [chapterId]: backdropSrc,
      },
    };
    const saveRes = saveProgressToStorage(updated);
    set({
      progress: updated,
      ...(saveRes.ok ? {} : { storageNotice: saveRes.notice }),
    });
  },

  setSelectedLauncher: (launcherId) => {
    const current = readLatestStoredSnapshot(get().progress);
    const safeLauncher = sanitizeSelectedLauncher(launcherId, current.selectedLauncher);
    const updated: PlayerProgress = {
      ...current,
      revision: (current.revision ?? 0) + 1,
      selectedLauncher: safeLauncher,
    };
    const saveRes = saveProgressToStorage(updated);
    set({
      progress: updated,
      ...(saveRes.ok ? {} : { storageNotice: saveRes.notice }),
    });
  },

  resetProgress: () => {
    const current = get().progress;
    const fresh = createInitialProgress(current.accountId, current.username);
    fresh.revision = (current.revision ?? 0) + 1;
    fresh.settings = { ...current.settings };
    const saveRes = saveProgressToStorage(fresh);
    set({
      progress: fresh,
      storageNotice: saveRes.ok ? null : saveRes.notice,
    });
  },

  exportProgressJson: () => {
    const payload = {
      schemaVersion: PROGRESS_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      project: 'Castle Destroyer — The Fall of Dynasties',
      progress: get().progress,
    };
    return JSON.stringify(payload, null, 2);
  },

  importProgressJson: (jsonText) => {
    try {
      const parsed = JSON.parse(jsonText) as Record<string, unknown> | null;
      const data = ((parsed && typeof parsed === 'object' && !Array.isArray(parsed) && parsed.progress) ||
        parsed) as Record<string, unknown> | null;
      if (!data || typeof data !== 'object' || Array.isArray(data)) {
        return { ok: false, error: 'Invalid progress file structure.' };
      }
      if (!Array.isArray(data.unlockedChapters) || !Array.isArray(data.completedChapters)) {
        return { ok: false, error: 'Missing required campaign chapter progression fields.' };
      }

      const rawCompleted = data.completedChapters.filter(
        (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && VALID_CHAPTER_IDS.has(n),
      );
      const uniqueCompleted = Array.from(new Set<number>(rawCompleted)).sort((a, b) => a - b);

      // Reject saves that claim completion or unlock skipping mandatory sequential prerequisites.
      for (let i = 0; i < uniqueCompleted.length; i += 1) {
        if (uniqueCompleted[i] !== i + 1) {
          return {
            ok: false,
            error: `Import rejected: chapter ${uniqueCompleted[i]} cannot be completed before completing all prior chapters in order.`,
          };
        }
      }

      const sanitizedUnlocked = sanitizeSequentialUnlockedChapters(uniqueCompleted);
      const allowedUnlockedSet = new Set(sanitizedUnlocked);
      const declaredUnlocked = data.unlockedChapters.filter(
        (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n),
      );
      if (declaredUnlocked.some((id) => !allowedUnlockedSet.has(id))) {
        return {
          ok: false,
          error:
            'Import rejected: unlockedChapters includes locked future chapters without completed prerequisites.',
        };
      }

      const { valid: sanitizedAttempts, droppedCount } = sanitizeAttemptHistory(data.attemptHistory);

      const current = readLatestStoredSnapshot(get().progress);
      const highestUnlocked = sanitizedUnlocked[sanitizedUnlocked.length - 1] ?? 1;
      const targetChapter = CHAPTER_BY_ID.get(highestUnlocked) ?? CHAPTERS[0];

      const merged: PlayerProgress = {
        ...current,
        schemaVersion: PROGRESS_SCHEMA_VERSION,
        revision: (current.revision ?? 0) + 1,
        currentChapter: targetChapter.id,
        currentDynasty: targetChapter.dynastyId,
        completedChapters: uniqueCompleted,
        unlockedChapters: sanitizedUnlocked,
        seenDynastyIntros: sanitizeSeenDynastyIntros(data.seenDynastyIntros),
        starsByChapter: sanitizeNumberRecord(data.starsByChapter, 0, 3, 0),
        bestScoresByChapter: sanitizeNumberRecord(data.bestScoresByChapter, 0, 10_000_000, 0),
        bestDestructionByChapter: sanitizeNumberRecord(data.bestDestructionByChapter, 0, 100, 1),
        selectedBackdropByChapter: sanitizeBackdropsRecord(data.selectedBackdropByChapter),
        selectedLauncher: sanitizeSelectedLauncher(data.selectedLauncher, current.selectedLauncher),
        unlockedProjectiles: getUnlockedProjectilesAtChapter(highestUnlocked),
        totalWallsDestroyed: sanitizeFiniteCounter(data.totalWallsDestroyed, current.totalWallsDestroyed),
        totalTowersDestroyed: sanitizeFiniteCounter(data.totalTowersDestroyed, current.totalTowersDestroyed),
        totalProjectilesLaunched: sanitizeFiniteCounter(
          data.totalProjectilesLaunched,
          current.totalProjectilesLaunched,
        ),
        achievements: sanitizeAchievements(data.achievements, current.achievements),
        attemptHistory: sanitizedAttempts.length > 0 || Array.isArray(data.attemptHistory)
          ? sanitizedAttempts
          : current.attemptHistory,
        settings:
          data.settings !== undefined
            ? sanitizeSettings(data.settings, current.settings)
            : current.settings,
        lastPlayedDate: new Date().toISOString(),
      };

      const saveRes = saveProgressToStorage(merged);
      set({
        progress: merged,
        ...(saveRes.ok ? {} : { storageNotice: saveRes.notice }),
      });

      if (droppedCount > 0) {
        return {
          ok: true,
          warning: `Progress imported, but ${droppedCount} malformed battle history ${
            droppedCount === 1 ? 'entry was' : 'entries were'
          } skipped.`,
        };
      }

      return { ok: true };
    } catch {
      return { ok: false, error: 'Could not parse JSON file. Please select a valid export.' };
    }
  },
}));

// Keep active tab progress reconciled whenever another tab writes progress or session changes.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event: StorageEvent) => {
    if (!event.key) return;
    const state = useGameStore.getState();
    const expectedKey = `${PROGRESS_PREFIX}${state.progress.accountId}`;
    if (event.key === expectedKey && event.newValue) {
      try {
        const parsed = JSON.parse(event.newValue) as Partial<PlayerProgress>;
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          const remote = migrateProgressData(
            parsed,
            state.progress.accountId,
            state.progress.username,
          );
          const merged = mergeProgressSnapshots(state.progress, remote);
          if (merged !== state.progress) {
            useGameStore.setState({ progress: merged });
          }
        }
      } catch {
        // Ignore invalid cross-tab storage event payloads.
      }
    }
  });
}
