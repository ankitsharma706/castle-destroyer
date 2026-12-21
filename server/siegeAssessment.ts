import crypto from 'node:crypto';
import { GoogleGenAI } from '@google/genai';
import { SharedSlidingWindowStore } from './rateLimiter.ts';

export interface SiegeAssessmentPayload {
  dynastyName: string;
  chapterNumber: number;
  chapterTitle: string;
  difficulty: string;
  victory: boolean;
  destructionPercent: number;
  targetPercent: number;
  starsEarned: number;
  score: number;
  projectilesUsed: number;
  totalProjectilesAvailable: number;
  chainReactions: number;
  completionSeconds: number;
  materialsDestroyed: Record<string, number>;
  projectilesFiredByType: Record<string, number>;
}

const CANONICAL_MATERIAL_IDS = new Set([
  'wood',
  'brick',
  'limestone',
  'granite',
  'stone',
  'reinforced_stone',
  'iron',
  'river_stone',
  'basalt',
  'obsidian',
  'roof_slate',
]);

const CANONICAL_PROJECTILE_IDS = new Set([
  'standard_stone',
  'heavy_iron',
  'reinforced_stone',
  'elastic_sphere',
  'fire_orb',
  'frost_orb',
]);

export const MASTERY_RUBRIC = [
  'Novice Besieger: minimal structural damage or failed breach.',
  'Field Artillerist: achieved outer wall breach with heavy ammunition use.',
  'Tactical Engineer: steady structural dismantling with balanced precision.',
  'Master Siege Commander: high destruction driven by chain reactions and conserved ammo.',
  'Grand Architect of Ruin: near-total fortress collapse with clinical efficiency.',
];

function isFiniteIntInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}

function isFiniteNumInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

function validateCountRecord(
  value: unknown,
  allowedKeys: Set<string>,
  maxCountValue: number,
): Record<string, number> | null {
  if (value === undefined) return {};
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return null;
  }
  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length > allowedKeys.size) {
    return null;
  }
  const sanitized: Record<string, number> = {};
  for (const [key, rawCount] of entries) {
    if (!allowedKeys.has(key)) {
      return null;
    }
    if (!isFiniteIntInRange(rawCount, 0, maxCountValue)) {
      return null;
    }
    sanitized[key] = rawCount;
  }
  return sanitized;
}

export type PayloadValidationResult =
  | { ok: true; payload: SiegeAssessmentPayload }
  | { ok: false; error: string };

/**
 * Strictly validates incoming siege telemetry before any AI quota is consumed.
 */
export function validateSiegeAssessmentPayload(raw: unknown): PayloadValidationResult {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }

  const body = raw as Record<string, unknown>;

  if (typeof body.chapterTitle !== 'string' || body.chapterTitle.trim().length === 0) {
    return { ok: false, error: 'chapterTitle must be a non-empty string.' };
  }
  if (body.chapterTitle.length > 120) {
    return { ok: false, error: 'chapterTitle exceeds maximum allowed length.' };
  }

  const dynastyName =
    typeof body.dynastyName === 'string' ? body.dynastyName.trim().slice(0, 80) : '';
  const difficulty =
    typeof body.difficulty === 'string' ? body.difficulty.trim().slice(0, 40) : 'Standard';

  if (!isFiniteIntInRange(body.chapterNumber, 1, 12)) {
    return { ok: false, error: 'chapterNumber must be an integer between 1 and 12.' };
  }
  if (typeof body.victory !== 'boolean') {
    return { ok: false, error: 'victory must be a boolean.' };
  }
  if (!isFiniteNumInRange(body.destructionPercent, 0, 100)) {
    return { ok: false, error: 'destructionPercent must be between 0 and 100.' };
  }
  if (!isFiniteNumInRange(body.targetPercent, 0, 100)) {
    return { ok: false, error: 'targetPercent must be between 0 and 100.' };
  }
  if (!isFiniteIntInRange(body.starsEarned, 0, 3)) {
    return { ok: false, error: 'starsEarned must be an integer between 0 and 3.' };
  }
  if (!isFiniteIntInRange(body.score, 0, 10_000_000)) {
    return { ok: false, error: 'score must be a finite integer between 0 and 10,000,000.' };
  }
  if (!isFiniteIntInRange(body.totalProjectilesAvailable, 1, 100)) {
    return { ok: false, error: 'totalProjectilesAvailable must be an integer between 1 and 100.' };
  }
  if (!isFiniteIntInRange(body.projectilesUsed, 0, body.totalProjectilesAvailable)) {
    return {
      ok: false,
      error: 'projectilesUsed must be an integer between 0 and totalProjectilesAvailable.',
    };
  }
  if (!isFiniteIntInRange(body.chainReactions, 0, 1_000)) {
    return { ok: false, error: 'chainReactions must be an integer between 0 and 1,000.' };
  }
  if (!isFiniteNumInRange(body.completionSeconds, 0, 86_400)) {
    return { ok: false, error: 'completionSeconds must be between 0 and 86,400.' };
  }

  const materialsDestroyed = validateCountRecord(
    body.materialsDestroyed,
    CANONICAL_MATERIAL_IDS,
    5_000,
  );
  if (!materialsDestroyed) {
    return {
      ok: false,
      error: 'materialsDestroyed contains unrecognized material keys or invalid counts.',
    };
  }

  const projectilesFiredByType = validateCountRecord(
    body.projectilesFiredByType,
    CANONICAL_PROJECTILE_IDS,
    100,
  );
  if (!projectilesFiredByType) {
    return {
      ok: false,
      error: 'projectilesFiredByType contains unrecognized projectile keys or invalid counts.',
    };
  }

  return {
    ok: true,
    payload: {
      dynastyName,
      chapterNumber: body.chapterNumber,
      chapterTitle: body.chapterTitle.trim(),
      difficulty: difficulty || 'Standard',
      victory: body.victory,
      destructionPercent: body.destructionPercent,
      targetPercent: body.targetPercent,
      starsEarned: body.starsEarned,
      score: body.score,
      projectilesUsed: body.projectilesUsed,
      totalProjectilesAvailable: body.totalProjectilesAvailable,
      chainReactions: body.chainReactions,
      completionSeconds: body.completionSeconds,
      materialsDestroyed,
      projectilesFiredByType,
    },
  };
}

export interface DecisionsClientLike {
  decisions: {
    create(params: Record<string, unknown>): Promise<{
      answers?: Record<string, any>;
      prompt_feedback?: unknown;
    }>;
  };
}

export function createDecisionsClient(): DecisionsClientLike | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  }) as unknown as DecisionsClientLike;
}

export interface AssessmentHttpResult {
  status: number;
  headers?: Record<string, string>;
  body: Record<string, unknown>;
}

const DEFAULT_QUOTA_STORE = new SharedSlidingWindowStore({
  namespace: 'castle-destroyer-assessment-v1',
  maxKeys: 1024,
});

export interface AssessmentHandlerDeps {
  quotaStore?: SharedSlidingWindowStore;
  decisionsClient?: DecisionsClientLike | null;
  clientPerMinuteLimit?: number;
  globalPerDayLimit?: number;
  malformedPerMinuteLimit?: number;
  nowMs?: number;
}

export async function handleSiegeAssessment(
  rawBody: unknown,
  clientIp: string,
  deps: AssessmentHandlerDeps = {},
): Promise<AssessmentHttpResult> {
  const quotaStore = deps.quotaStore ?? DEFAULT_QUOTA_STORE;
  const nowMs = deps.nowMs ?? Date.now();
  const safeIp = (clientIp || 'unknown').trim().slice(0, 96) || 'unknown';

  // Step 1: Validate payload BEFORE touching shared/global AI evaluation quotas.
  const validated = validateSiegeAssessmentPayload(rawBody);
  if (!validated.ok) {
    const malformedCheck = await quotaStore.consume(
      'malformed-ip',
      safeIp,
      { windowMs: 60_000, maxRequests: deps.malformedPerMinuteLimit ?? 30 },
      nowMs,
    );
    if (!malformedCheck.allowed) {
      return {
        status: 429,
        headers: { 'Retry-After': String(malformedCheck.retryAfterSeconds) },
        body: { error: 'Too many invalid assessment requests. Please slow down.' },
      };
    }
    return {
      status: 400,
      body: { error: validated.error },
    };
  }

  // Step 2: Check configured Gemini client availability before spending user quota.
  const decisionsAi =
    deps.decisionsClient !== undefined ? deps.decisionsClient : createDecisionsClient();
  if (!decisionsAi) {
    return {
      status: 503,
      body: {
        error: 'GEMINI_API_KEY is not configured on the server for calibrated siege rubric evaluation.',
      },
    };
  }

  // Step 3: Enforce sliding-window client + shared daily quota.
  const ipRate = await quotaStore.consume(
    'assessment-ip-minute',
    safeIp,
    { windowMs: 60_000, maxRequests: deps.clientPerMinuteLimit ?? 12 },
    nowMs,
  );
  if (!ipRate.allowed) {
    return {
      status: 429,
      headers: { 'Retry-After': String(ipRate.retryAfterSeconds) },
      body: {
        error: 'Rate limit exceeded for tactical assessments. Please wait before requesting another rubric.',
      },
    };
  }

  const globalRate = await quotaStore.consume(
    'assessment-global-daily',
    'global',
    { windowMs: 86_400_000, maxRequests: deps.globalPerDayLimit ?? 400 },
    nowMs,
  );
  if (!globalRate.allowed) {
    return {
      status: 429,
      headers: { 'Retry-After': String(globalRate.retryAfterSeconds) },
      body: {
        error: 'Daily shared tactical evaluation quota reached. Please try again later.',
      },
    };
  }

  const body = validated.payload;
  const summaryRecord = {
    dynasty: body.dynastyName,
    chapter_number: body.chapterNumber,
    chapter_title: body.chapterTitle,
    difficulty: body.difficulty,
    outcome: body.victory ? 'victory' : 'defeat',
    destruction_percent: Math.round(body.destructionPercent * 10) / 10,
    required_destruction_percent: body.targetPercent,
    stars_earned: body.starsEarned,
    final_score: body.score,
    projectiles_used: body.projectilesUsed,
    total_projectiles_available: body.totalProjectilesAvailable,
    ammo_remaining: Math.max(0, body.totalProjectilesAvailable - body.projectilesUsed),
    chain_reactions: body.chainReactions,
    completion_seconds: Math.round(body.completionSeconds),
    materials_destroyed: body.materialsDestroyed,
    projectiles_fired_by_type: body.projectilesFiredByType,
  };

  try {
    const result = await decisionsAi.decisions.create({
      model: 'gemini-decision-1',
      input: [
        {
          type: 'text',
          text:
            'Physics-based medieval castle siege attempt summary (JSON):\n' +
            JSON.stringify(summaryRecord),
        },
      ],
      questions: {
        tactical_mastery: {
          type: 'score',
          instructions:
            'Rate the player siege mastery on the ordered rubric based on destruction percentage, chain reactions, difficulty, and conserved ammunition.',
          criteria: MASTERY_RUBRIC,
        },
        siege_style: {
          type: 'choice',
          instructions:
            'Classify the tactical siege approach demonstrated in this chapter attempt.',
          criteria: {
            attrition_siege:
              'Used almost all available projectiles to wear down the fortress gradually.',
            balanced_assault:
              'Combined moderate destruction with steady ammunition expenditure.',
            overwhelming_force:
              'Achieved very high destruction using heavy or special ordnance across multiple impacts.',
            surgical_strike:
              'Triggered major structural collapse or chain reactions while conserving significant ammunition.',
          },
        },
        structural_cascade: {
          type: 'noul',
          instructions:
            'Did load-bearing chain reactions or structural collapses significantly contribute to the siege outcome?',
          criteria: {
            true_description:
              'Multiple chain reactions occurred or high destruction was achieved with few projectiles.',
            false_description:
              'Damage came mostly from isolated direct hits without notable chain-reaction collapses.',
          },
        },
        recommended_focus: {
          type: 'choice',
          instructions:
            'Select the single most actionable next tactical recommendation for this player.',
          criteria: {
            advance_dynasty:
              'Performance is strong enough to advance directly to the next fortress.',
            conserve_ordnance:
              'Focus on achieving higher destruction with fewer projectiles for a better star rating.',
            target_foundations:
              'Aim lower at load-bearing pillars, timber beams, and archways to trigger chain collapses.',
            tune_trajectory:
              'Refine launch angle and velocity to land consistent direct hits on core masonry.',
          },
        },
      },
    });

    if (!result.answers) {
      return {
        status: 422,
        body: {
          error: 'Siege evaluation returned no decision answers.',
          feedback: result.prompt_feedback ?? null,
        },
      };
    }

    const mastery = result.answers.tactical_mastery;
    const style = result.answers.siege_style;
    const cascade = result.answers.structural_cascade;
    const focus = result.answers.recommended_focus;

    const masteryScore = mastery?.type === 'score' ? mastery.score : 0;
    const masteryNormalized = masteryScore / (MASTERY_RUBRIC.length - 1);
    const topMasteryIndex =
      mastery?.type === 'score'
        ? Object.entries(mastery.probabilities ?? {}).sort(
            ([, a], [, b]) => Number(b) - Number(a),
          )[0]?.[0]
        : '0';

    return {
      status: 200,
      body: {
        model: 'gemini-decision-1',
        tacticalMastery: {
          score: masteryScore,
          maxScore: MASTERY_RUBRIC.length - 1,
          normalized: masteryNormalized,
          rankLabel:
            mastery?.type === 'score' && topMasteryIndex !== undefined
              ? mastery.legend?.[topMasteryIndex] ?? MASTERY_RUBRIC[0]
              : MASTERY_RUBRIC[0],
          confidence: mastery?.type === 'score' ? mastery.confidence : 0,
        },
        siegeStyle:
          style?.type === 'choice'
            ? {
                choice: style.choice,
                confidence: style.confidence,
                probabilities: style.probabilities,
              }
            : null,
        structuralCascade:
          cascade?.type === 'noul'
            ? {
                probability: cascade.noul,
                confidence: cascade.confidence,
                detected: cascade.noul >= 0.55,
              }
            : null,
        recommendedFocus:
          focus?.type === 'choice'
            ? {
                choice: focus.choice,
                confidence: focus.confidence,
              }
            : null,
      },
    };
  } catch (err: unknown) {
    const requestId = crypto.randomUUID();
    console.error(`[siege-assessment] requestId=${requestId} Upstream evaluation error:`, err);
    return {
      status: 502,
      body: {
        error: 'Unable to evaluate siege rubric at this time.',
        requestId,
      },
    };
  }
}

