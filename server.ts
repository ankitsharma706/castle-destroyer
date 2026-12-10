import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function createDecisionsClient() {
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
  });
}

interface SiegeAssessmentPayload {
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

const MASTERY_RUBRIC = [
  'Novice Besieger: minimal structural damage or failed breach.',
  'Field Artillerist: achieved outer wall breach with heavy ammunition use.',
  'Tactical Engineer: steady structural dismantling with balanced precision.',
  'Master Siege Commander: high destruction driven by chain reactions and conserved ammo.',
  'Grand Architect of Ruin: near-total fortress collapse with clinical efficiency.',
];

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Calibrated Siege Commander Assessment powered by Gemini Decision 1 (ai.decisions.create)
  app.post('/api/siege-assessment', async (req, res) => {
    const decisionsAi = createDecisionsClient();
    if (!decisionsAi) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server for calibrated siege rubric evaluation.',
      });
    }

    const body = req.body as Partial<SiegeAssessmentPayload> | undefined;
    if (
      !body ||
      typeof body.chapterTitle !== 'string' ||
      typeof body.destructionPercent !== 'number' ||
      typeof body.projectilesUsed !== 'number'
    ) {
      return res.status(400).json({
        error: 'Invalid siege telemetry payload for tactical assessment.',
      });
    }

    const summaryRecord = {
      dynasty: String(body.dynastyName || '').slice(0, 80),
      chapter_number: Number(body.chapterNumber || 1),
      chapter_title: String(body.chapterTitle).slice(0, 120),
      difficulty: String(body.difficulty || 'Standard').slice(0, 40),
      outcome: body.victory ? 'victory' : 'defeat',
      destruction_percent: Math.round(body.destructionPercent * 10) / 10,
      required_destruction_percent: Number(body.targetPercent || 60),
      stars_earned: Number(body.starsEarned || 0),
      final_score: Number(body.score || 0),
      projectiles_used: Number(body.projectilesUsed || 0),
      total_projectiles_available: Number(body.totalProjectilesAvailable || 1),
      ammo_remaining: Math.max(
        0,
        Number(body.totalProjectilesAvailable || 0) - Number(body.projectilesUsed || 0),
      ),
      chain_reactions: Number(body.chainReactions || 0),
      completion_seconds: Math.round(Number(body.completionSeconds || 0)),
      materials_destroyed: body.materialsDestroyed || {},
      projectiles_fired_by_type: body.projectilesFiredByType || {},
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
        return res.status(422).json({
          error: 'Siege evaluation returned no decision answers.',
          feedback: result.prompt_feedback ?? null,
        });
      }

      const mastery = result.answers.tactical_mastery;
      const style = result.answers.siege_style;
      const cascade = result.answers.structural_cascade;
      const focus = result.answers.recommended_focus;

      const masteryScore = mastery?.type === 'score' ? mastery.score : 0;
      const masteryNormalized = masteryScore / (MASTERY_RUBRIC.length - 1);
      const topMasteryIndex =
        mastery?.type === 'score'
          ? Object.entries(mastery.probabilities).sort(([, a], [, b]) => b - a)[0]?.[0]
          : '0';

      return res.json({
        model: 'gemini-decision-1',
        tacticalMastery: {
          score: masteryScore,
          maxScore: MASTERY_RUBRIC.length - 1,
          normalized: masteryNormalized,
          rankLabel:
            mastery?.type === 'score' && topMasteryIndex !== undefined
              ? mastery.legend[topMasteryIndex]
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
      });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Failed to evaluate siege rubric with Gemini Decision 1.';
      return res.status(502).json({ error: message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Castle Destroyer server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
