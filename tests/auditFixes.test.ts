import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Install minimal browser globals before importing store/netlify modules in Node.
const memoryStorage = new Map<string, string>();
const tempSessionStorage = new Map<string, string>();

if (!(globalThis as Record<string, unknown>).localStorage) {
  (globalThis as Record<string, unknown>).localStorage = {
    get length() {
      return memoryStorage.size;
    },
    clear: () => memoryStorage.clear(),
    getItem: (key: string) => memoryStorage.get(key) ?? null,
    key: (index: number) => Array.from(memoryStorage.keys())[index] ?? null,
    removeItem: (key: string) => {
      memoryStorage.delete(key);
    },
    setItem: (key: string, value: string) => {
      memoryStorage.set(key, String(value));
    },
  };
}

if (!(globalThis as Record<string, unknown>).sessionStorage) {
  (globalThis as Record<string, unknown>).sessionStorage = {
    get length() {
      return tempSessionStorage.size;
    },
    clear: () => tempSessionStorage.clear(),
    getItem: (key: string) => tempSessionStorage.get(key) ?? null,
    key: (index: number) => Array.from(tempSessionStorage.keys())[index] ?? null,
    removeItem: (key: string) => {
      tempSessionStorage.delete(key);
    },
    setItem: (key: string, value: string) => {
      tempSessionStorage.set(key, String(value));
    },
  };
}

import { CHAPTERS } from '../src/data/chapters.ts';
import { evaluateChapterObjectives } from '../src/game/progression/chapterObjectives.ts';
import { SlidingWindowRateLimiter, SharedSlidingWindowStore } from '../server/rateLimiter.ts';
import {
  handleSiegeAssessment,
  validateSiegeAssessmentPayload,
} from '../server/siegeAssessment.ts';
import netlifyHandler from '../netlify/functions/siege-assessment.ts';

const VALID_ASSESSMENT_BODY = {
  dynastyName: 'Princess Dynasty',
  chapterNumber: 1,
  chapterTitle: 'Timber Outpost',
  difficulty: 'Initiate',
  victory: true,
  destructionPercent: 78.4,
  targetPercent: 60,
  starsEarned: 2,
  score: 1450,
  projectilesUsed: 4,
  totalProjectilesAvailable: 8,
  chainReactions: 2,
  completionSeconds: 32,
  materialsDestroyed: { wood: 4, brick: 2 },
  projectilesFiredByType: { standard_stone: 4 },
};

test('SlidingWindowRateLimiter blocks boundary-rollover double bursts and bounds key memory', () => {
  const limiter = new SlidingWindowRateLimiter({
    windowMs: 60_000,
    maxRequests: 3,
    maxKeys: 16,
  });

  // Requests at t = 59s still block t = 61s until t = 59s + 60s expires.
  assert.equal(limiter.consume('ip-1', 59_000).allowed, true);
  assert.equal(limiter.consume('ip-1', 59_200).allowed, true);
  assert.equal(limiter.consume('ip-1', 59_400).allowed, true);
  assert.equal(limiter.consume('ip-1', 61_000).allowed, false);
  // Once t = 119_500 passes all three t=59_xxx entries expire.
  assert.equal(limiter.consume('ip-1', 120_000).allowed, true);

  for (let i = 0; i < 40; i += 1) {
    limiter.consume(`spoof-ip-${i}`, 200_000 + i);
  }
  assert.ok(limiter.trackedKeyCount <= 16, 'tracked keys must remain bounded by maxKeys');
});

test('SharedSlidingWindowStore persists quota across separate store instances', async () => {
  const quotaFile = path.join(os.tmpdir(), `cd-quota-test-${Date.now()}.json`);
  try {
    const workerA = new SharedSlidingWindowStore({ filePath: quotaFile, maxKeys: 32 });
    const workerB = new SharedSlidingWindowStore({ filePath: quotaFile, maxKeys: 32 });

    const r1 = await workerA.consume('ip-min', '1.2.3.4', { windowMs: 60_000, maxRequests: 2 }, 10_000);
    const r2 = await workerB.consume('ip-min', '1.2.3.4', { windowMs: 60_000, maxRequests: 2 }, 10_500);
    const r3 = await workerA.consume('ip-min', '1.2.3.4', { windowMs: 60_000, maxRequests: 2 }, 11_000);

    assert.equal(r1.allowed, true);
    assert.equal(r2.allowed, true);
    assert.equal(r3.allowed, false);
    assert.ok(r3.retryAfterSeconds >= 1);
  } finally {
    fs.rmSync(quotaFile, { force: true });
  }
});

test('validateSiegeAssessmentPayload rejects spoofed or invalid telemetry fields', () => {
  assert.equal(validateSiegeAssessmentPayload(VALID_ASSESSMENT_BODY).ok, true);

  assert.equal(
    validateSiegeAssessmentPayload({
      ...VALID_ASSESSMENT_BODY,
      projectilesUsed: 12,
      totalProjectilesAvailable: 8,
    }).ok,
    false,
  );
  assert.equal(
    validateSiegeAssessmentPayload({
      ...VALID_ASSESSMENT_BODY,
      materialsDestroyed: { unobtainium: 3 },
    }).ok,
    false,
  );
  assert.equal(
    validateSiegeAssessmentPayload({
      ...VALID_ASSESSMENT_BODY,
      projectilesFiredByType: { plasma_cannon: 1 },
    }).ok,
    false,
  );
  assert.equal(
    validateSiegeAssessmentPayload({
      ...VALID_ASSESSMENT_BODY,
      destructionPercent: 140,
    }).ok,
    false,
  );
});

test('handleSiegeAssessment validates before burning AI quota and sanitizes 502 errors', async () => {
  const quotaFile = path.join(os.tmpdir(), `cd-handler-test-${Date.now()}.json`);
  try {
    const quotaStore = new SharedSlidingWindowStore({ filePath: quotaFile, maxKeys: 32 });
    const failingAi = {
      decisions: {
        create: async () => {
          throw new Error('SECRET_INTERNAL_UPSTREAM_TOKEN_LEAK');
        },
      },
    };

    // Repeated invalid requests return 400 without consuming valid client quota (max 1).
    const invalid1 = await handleSiegeAssessment(
      { chapterTitle: 'Bad', destructionPercent: -5, projectilesUsed: 0 },
      '10.0.0.5',
      { quotaStore, decisionsClient: failingAi, clientPerMinuteLimit: 1, globalPerDayLimit: 1 },
    );
    const invalid2 = await handleSiegeAssessment(
      { chapterTitle: 'Bad', destructionPercent: 999, projectilesUsed: 0 },
      '10.0.0.5',
      { quotaStore, decisionsClient: failingAi, clientPerMinuteLimit: 1, globalPerDayLimit: 1 },
    );
    assert.equal(invalid1.status, 400);
    assert.equal(invalid2.status, 400);

    // Valid payload still succeeds quota check and reaches AI client -> sanitized 502 without leaking raw message.
    const validAttempt = await handleSiegeAssessment(VALID_ASSESSMENT_BODY, '10.0.0.5', {
      quotaStore,
      decisionsClient: failingAi,
      clientPerMinuteLimit: 1,
      globalPerDayLimit: 1,
    });
    assert.equal(validAttempt.status, 502);
    assert.ok(!JSON.stringify(validAttempt.body).includes('SECRET_INTERNAL_UPSTREAM_TOKEN_LEAK'));
    assert.equal(typeof validAttempt.body.requestId, 'string');

    // Next valid attempt hits rate limit 429 with Retry-After header.
    const limited = await handleSiegeAssessment(VALID_ASSESSMENT_BODY, '10.0.0.5', {
      quotaStore,
      decisionsClient: failingAi,
      clientPerMinuteLimit: 1,
      globalPerDayLimit: 1,
    });
    assert.equal(limited.status, 429);
    assert.ok(limited.headers?.['Retry-After']);
  } finally {
    fs.rmSync(quotaFile, { force: true });
  }
});

test('Netlify siege-assessment function enforces POST and validates JSON cleanly', async () => {
  const getResp = await netlifyHandler(new Request('https://example.test/api/siege-assessment', { method: 'GET' }));
  assert.equal(getResp.status, 405);

  const badJsonResp = await netlifyHandler(
    new Request('https://example.test/api/siege-assessment', {
      method: 'POST',
      body: '{invalid-json',
    }),
  );
  assert.equal(badJsonResp.status, 400);
});

test('Chapter 12 honors authored starThresholds (2 stars at 93%)', () => {
  const ch12 = CHAPTERS.find((c) => c.id === 12)!;
  const eval93 = evaluateChapterObjectives({
    requiredScore: ch12.requiredScore,
    requiredDestructionPercent: ch12.requiredDestructionPercent,
    advancedScoreTarget: ch12.advancedScoreTarget,
    starThresholds: ch12.starThresholds,
    specialObjectives: ch12.specialObjectives,
    gameplayScore: ch12.requiredScore + 500,
    metrics: {
      componentsTotal: 40,
      componentsDestroyed: 37,
      destructionPercent: 93.2,
      structuralDamagePercent: 94,
      wallsDestroyed: 30,
      towersDestroyed: 4,
      gatesDestroyed: 2,
      mainTowerDestroyed: true,
      outerLayerDestroyedCount: 16,
      outerLayerTotalCount: 16,
      innerLayerDestroyedCount: 21,
      innerLayerTotalCount: 24,
    },
    chainReactions: 5,
    remainingProjectiles: 1,
    bothLayersBreached: true,
  });

  assert.equal(eval93.allMandatoryMet, true);
  assert.equal(eval93.stars, 2);
});

test('useGameStore validates launcher prototype names, corrupted settings, bad attempts, and sequential imports', async () => {
  const { migrateProgressData, sanitizeSettings, useGameStore } = await import(
    '../src/store/useGameStore.ts'
  );

  // Rejects prototype property names as launcher and validates fields
  const migrated = migrateProgressData(
    {
      selectedLauncher: 'toString' as never,
      currentDynasty: 'invalid_dynasty' as never,
      achievements: ['first_breach', 'fake_ach', 'first_breach'],
      totalWallsDestroyed: Number.NaN,
      completedChapters: [1, 2, 9],
      settings: {
        masterVolume: 99,
        musicVolume: -5,
        sfxVolume: Number.NaN,
        muted: 'yes' as never,
        graphicsQuality: 'ultra' as never,
        musicTheme: 'invalid_theme' as never,
      } as never,
    },
    'test_acct',
    'Tester',
  );

  assert.equal(migrated.selectedLauncher, 'siege_carriage');
  assert.equal(migrated.currentDynasty, 'princess');
  assert.deepEqual(migrated.achievements, ['first_breach']);
  assert.equal(migrated.totalWallsDestroyed, 0);
  // Sequential normalization drops Ch. 9 without predecessors 3..8
  assert.deepEqual(migrated.completedChapters, [1, 2]);
  assert.deepEqual(migrated.unlockedChapters, [1, 2, 3]);

  const safeSettings = sanitizeSettings(migrated.settings);
  assert.equal(safeSettings.masterVolume, 1);
  assert.equal(safeSettings.musicVolume, 0);
  assert.equal(safeSettings.sfxVolume, 0.8);
  assert.equal(safeSettings.muted, false);
  assert.equal(safeSettings.graphicsQuality, 'high');
  assert.equal(safeSettings.musicTheme, 'miami_sunshine');

  // Import rejects skipped unlocked chapters
  const skipRes = useGameStore.getState().importProgressJson(
    JSON.stringify({
      completedChapters: [1],
      unlockedChapters: [1, 2, 9],
    }),
  );
  assert.equal(skipRes.ok, false);

  // Valid sequential import warns when malformed attemptHistory records are skipped
  const okWithWarning = useGameStore.getState().importProgressJson(
    JSON.stringify({
      completedChapters: [1],
      unlockedChapters: [1, 2],
      attemptHistory: [
        {
          id: 'att_good',
          chapterId: 1,
          chapterTitle: 'Timber Outpost',
          dynastyId: 'princess',
          victory: true,
          score: 1200,
          stars: 2,
          destructionPercent: 80,
          projectilesUsed: 3,
          chainReactions: 1,
          completionSeconds: 20,
          playedAt: '2026-12-20T00:00:00.000Z',
        },
        { id: '', chapterId: 99, score: -5 },
      ],
    }),
  );
  assert.equal(okWithWarning.ok, true);
  if (okWithWarning.ok) {
    assert.ok(okWithWarning.warning?.includes('1 malformed'));
  }
});
