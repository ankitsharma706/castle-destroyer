import { WallComponentState } from '../structures/wallFactory';

export interface ScoreConfig {
  chainReactionBonus: number;
  remainingProjectileBonus: number;
  chapterCompletionBonus: number;
}

export const SCORE_CONFIG: ScoreConfig = {
  chainReactionBonus: 250,
  remainingProjectileBonus: 200,
  chapterCompletionBonus: 500,
};

export interface ScoreAwardEvent {
  points: number;
  label: string;
  isChainReaction: boolean;
  isMajorCallout: boolean;
}

/**
 * Event-based scoring manager enforcing unique per-component reward attribution
 * and separating gameplay qualification score from completion/unused-ammo bonuses.
 */
export class ScoreManager {
  private readonly scoredComponentIds = new Set<string>();
  private gameplayScore = 0;
  private chainReactions = 0;
  private completionBonusAwarded = 0;
  private unusedAmmoBonusAwarded = 0;

  public awardComponentDestruction(
    component: WallComponentState,
    isChainCandidate: boolean,
  ): ScoreAwardEvent | null {
    if (this.scoredComponentIds.has(component.componentId) || component.scored) {
      return null;
    }

    this.scoredComponentIds.add(component.componentId);
    component.scored = true;

    let points = component.rewardPoints;
    let label = `+${points}`;
    let isChainReaction = false;
    let isMajorCallout = false;

    if (component.role === 'main_tower') {
      label = `TOWER DESTROYED +${points}`;
      isMajorCallout = true;
    } else if (component.role === 'tower') {
      label = `TOWER +${points}`;
      isMajorCallout = true;
    } else if (component.role === 'gate') {
      label = `GATE +${points}`;
      isMajorCallout = true;
    }

    if (isChainCandidate) {
      this.chainReactions += 1;
      points += SCORE_CONFIG.chainReactionBonus;
      isChainReaction = true;
      label = `CHAIN REACTION +${points}`;
      isMajorCallout = true;
    }

    this.gameplayScore += points;

    return {
      points,
      label,
      isChainReaction,
      isMajorCallout,
    };
  }

  public finalizeVictoryBonuses(remainingProjectiles: number): {
    completionBonus: number;
    unusedProjectileBonus: number;
    totalScore: number;
  } {
    const completionBonus = SCORE_CONFIG.chapterCompletionBonus;
    const unusedProjectileBonus = Math.max(0, remainingProjectiles) * SCORE_CONFIG.remainingProjectileBonus;
    this.completionBonusAwarded = completionBonus;
    this.unusedAmmoBonusAwarded = unusedProjectileBonus;
    return {
      completionBonus,
      unusedProjectileBonus,
      totalScore: this.getTotalScore(),
    };
  }

  public getGameplayScore(): number {
    return Math.round(this.gameplayScore);
  }

  public getTotalScore(): number {
    return Math.round(
      this.gameplayScore + this.completionBonusAwarded + this.unusedAmmoBonusAwarded,
    );
  }

  public getChainReactions(): number {
    return this.chainReactions;
  }

  public hasScored(componentId: string): boolean {
    return this.scoredComponentIds.has(componentId);
  }
}
