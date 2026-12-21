import { DestructionMetrics } from '../destruction/destructionManager';

export type SpecialObjectiveType =
  | 'destroy_main_tower'
  | 'destroy_gate'
  | 'collapse_towers'
  | 'destroy_components'
  | 'destroy_both_layers'
  | 'achieve_chain_reaction'
  | 'conserve_projectiles';

export interface SpecialObjectiveSpec {
  id: string;
  type: SpecialObjectiveType;
  label: string;
  targetCount: number;
}

export interface ChapterObjectiveEvaluationInput {
  requiredScore: number;
  requiredDestructionPercent: number;
  advancedScoreTarget: number;
  starThresholds?: [number, number, number];
  specialObjectives: SpecialObjectiveSpec[];
  gameplayScore: number;
  metrics: DestructionMetrics;
  chainReactions: number;
  remainingProjectiles: number;
  bothLayersBreached: boolean;
}

export interface ObjectiveStatusItem {
  id: string;
  label: string;
  completed: boolean;
  progressText: string;
  mandatory: boolean;
}

export interface ChapterEvaluationResult {
  allMandatoryMet: boolean;
  scoreMet: boolean;
  destructionMet: boolean;
  objectives: ObjectiveStatusItem[];
  incompleteReasons: string[];
  stars: 0 | 1 | 2 | 3;
}

export function evaluateSpecialObjective(
  spec: SpecialObjectiveSpec,
  input: ChapterObjectiveEvaluationInput,
): ObjectiveStatusItem {
  switch (spec.type) {
    case 'destroy_main_tower': {
      const done = input.metrics.mainTowerDestroyed;
      return {
        id: spec.id,
        label: spec.label,
        completed: done,
        progressText: done ? 'Destroyed' : 'Standing',
        mandatory: true,
      };
    }
    case 'destroy_gate': {
      const done = input.metrics.gatesDestroyed >= spec.targetCount;
      return {
        id: spec.id,
        label: spec.label,
        completed: done,
        progressText: `${Math.min(input.metrics.gatesDestroyed, spec.targetCount)}/${spec.targetCount}`,
        mandatory: true,
      };
    }
    case 'collapse_towers': {
      const done = input.metrics.towersDestroyed >= spec.targetCount;
      return {
        id: spec.id,
        label: spec.label,
        completed: done,
        progressText: `${Math.min(input.metrics.towersDestroyed, spec.targetCount)}/${spec.targetCount}`,
        mandatory: true,
      };
    }
    case 'destroy_components': {
      const done = input.metrics.componentsDestroyed >= spec.targetCount;
      return {
        id: spec.id,
        label: spec.label,
        completed: done,
        progressText: `${Math.min(input.metrics.componentsDestroyed, spec.targetCount)}/${spec.targetCount}`,
        mandatory: true,
      };
    }
    case 'destroy_both_layers': {
      const done = input.bothLayersBreached;
      return {
        id: spec.id,
        label: spec.label,
        completed: done,
        progressText: done ? 'Breached' : 'Intact',
        mandatory: true,
      };
    }
    case 'achieve_chain_reaction': {
      const done = input.chainReactions >= spec.targetCount;
      return {
        id: spec.id,
        label: spec.label,
        completed: done,
        progressText: `${Math.min(input.chainReactions, spec.targetCount)}/${spec.targetCount}`,
        mandatory: true,
      };
    }
    case 'conserve_projectiles': {
      const done = input.remainingProjectiles >= spec.targetCount;
      return {
        id: spec.id,
        label: spec.label,
        completed: done,
        progressText: `${input.remainingProjectiles} left`,
        mandatory: true,
      };
    }
  }
}

/**
 * Evaluates mandatory chapter completion criteria (BOTH required gameplay score and
 * required destruction %, plus any chapter-specific mandatory objectives) and computes
 * 0–3 star mastery per specification.
 */
export function evaluateChapterObjectives(
  input: ChapterObjectiveEvaluationInput,
): ChapterEvaluationResult {
  const scoreMet = input.gameplayScore >= input.requiredScore;
  const destructionMet = input.metrics.destructionPercent >= input.requiredDestructionPercent;

  const specialStatuses = input.specialObjectives.map((spec) =>
    evaluateSpecialObjective(spec, input),
  );

  const coreObjectives: ObjectiveStatusItem[] = [
    {
      id: 'required_score',
      label: `Reach ${input.requiredScore.toLocaleString()} Siege Score`,
      completed: scoreMet,
      progressText: `${input.gameplayScore.toLocaleString()} / ${input.requiredScore.toLocaleString()}`,
      mandatory: true,
    },
    {
      id: 'required_destruction',
      label: `Achieve ${input.requiredDestructionPercent}% Structural Destruction`,
      completed: destructionMet,
      progressText: `${input.metrics.destructionPercent.toFixed(1)}% / ${input.requiredDestructionPercent}%`,
      mandatory: true,
    },
  ];

  const objectives = [...coreObjectives, ...specialStatuses];
  const allMandatoryMet = objectives.every((o) => o.completed);

  const incompleteReasons: string[] = [];
  if (!scoreMet) {
    incompleteReasons.push(
      `Required score: ${input.requiredScore.toLocaleString()} · Achieved score: ${input.gameplayScore.toLocaleString()}`,
    );
  }
  if (!destructionMet) {
    incompleteReasons.push(
      `Required destruction: ${input.requiredDestructionPercent}% · Achieved destruction: ${input.metrics.destructionPercent.toFixed(1)}%`,
    );
  }
  for (const s of specialStatuses) {
    if (!s.completed) {
      incompleteReasons.push(`Incomplete objective: ${s.label} (${s.progressText})`);
    }
  }

  let stars: 0 | 1 | 2 | 3 = 0;
  if (allMandatoryMet) {
    stars = 1;
    const twoStarThreshold =
      input.starThresholds?.[1] ?? Math.max(85, input.requiredDestructionPercent + 5);
    const threeStarThreshold = input.starThresholds?.[2] ?? 95;
    if (input.metrics.destructionPercent >= twoStarThreshold) {
      stars = 2;
    }
    if (
      input.metrics.destructionPercent >= threeStarThreshold &&
      input.gameplayScore >= input.advancedScoreTarget
    ) {
      stars = 3;
    }
  }

  return {
    allMandatoryMet,
    scoreMet,
    destructionMet,
    objectives,
    incompleteReasons,
    stars,
  };
}

/**
 * Computes sequentially unlocked chapter IDs: Chapter 1 is always unlocked, and
 * Chapter N (N > 1) unlocks ONLY when every chapter 1..(N-1) is completed.
 */
export function sanitizeSequentialUnlockedChapters(
  completedChapters: Iterable<number>,
  totalChapters = 12,
): number[] {
  const completed = new Set(completedChapters);
  const unlocked = [1];
  for (let id = 2; id <= totalChapters; id++) {
    if (completed.has(id - 1)) {
      unlocked.push(id);
    } else {
      break;
    }
  }
  return unlocked;
}

/**
 * Returns true only if chapterId is genuinely unlocked sequentially from completedChapters.
 */
export function isChapterSequentiallyUnlocked(
  chapterId: number,
  unlockedChapters: readonly number[],
  completedChapters: readonly number[],
  totalChapters = 12,
): boolean {
  if (chapterId === 1) return true;
  if (chapterId < 1 || chapterId > totalChapters) return false;
  if (!unlockedChapters.includes(chapterId)) return false;
  for (let req = 1; req < chapterId; req++) {
    if (!completedChapters.includes(req)) return false;
  }
  return true;
}
