import Matter from 'matter-js';
import { DefensiveLayer, WallComponentState } from '../structures/wallFactory';

export interface DestructionMetrics {
  /** Weighted percentage (0..100) of destroyed original structural components */
  destructionPercent: number;
  /** Separate aggregate HP loss across intact + destroyed blocks (0..100) for telemetry */
  structuralDamagePercent: number;
  componentsTotal: number;
  componentsDestroyed: number;
  wallsDestroyed: number;
  towersDestroyed: number;
  gatesDestroyed: number;
  mainTowerDestroyed: boolean;
  outerLayerDestroyedCount: number;
  outerLayerTotalCount: number;
  innerLayerDestroyedCount: number;
  innerLayerTotalCount: number;
}

/**
 * Tracks weighted structural destruction relative to the fixed original castle denominator.
 * Excludes decorative banners, dust particles, visual debris, and projectiles.
 */
export class DestructionManager {
  private readonly totalOriginalWeight: number;
  private readonly totalOriginalHp: number;
  private readonly components: WallComponentState[];
  private readonly bodies: Matter.Body[];

  constructor(bodies: Matter.Body[], componentsByBodyId: Map<number, WallComponentState>) {
    this.bodies = bodies;
    this.components = [];
    let weightSum = 0;
    let hpSum = 0;

    for (const body of bodies) {
      const state = componentsByBodyId.get(body.id);
      if (!state) continue;
      this.components.push(state);
      weightSum += state.structuralWeight;
      hpSum += state.maxHp;
    }

    this.totalOriginalWeight = Math.max(1, weightSum);
    this.totalOriginalHp = Math.max(1, hpSum);
  }

  public getMetrics(): DestructionMetrics {
    let destroyedWeight = 0;
    let totalDamageTaken = 0;
    let componentsDestroyed = 0;
    let wallsDestroyed = 0;
    let towersDestroyed = 0;
    let gatesDestroyed = 0;
    let mainTowerDestroyed = false;

    let outerLayerTotalCount = 0;
    let outerLayerDestroyedCount = 0;
    let innerLayerTotalCount = 0;
    let innerLayerDestroyedCount = 0;

    for (let i = 0; i < this.components.length; i++) {
      const comp = this.components[i];
      const body = this.bodies[i];

      if (comp.layer === 'outer') {
        outerLayerTotalCount += 1;
        if (comp.destroyed) outerLayerDestroyedCount += 1;
      } else if (comp.layer === 'inner') {
        innerLayerTotalCount += 1;
        if (comp.destroyed) innerLayerDestroyedCount += 1;
      }

      if (comp.destroyed) {
        destroyedWeight += comp.structuralWeight;
        totalDamageTaken += comp.maxHp;
        componentsDestroyed += 1;

        if (comp.role === 'tower' || comp.role === 'main_tower') {
          towersDestroyed += 1;
          if (comp.role === 'main_tower') mainTowerDestroyed = true;
        } else if (comp.role === 'gate') {
          gatesDestroyed += 1;
        } else {
          wallsDestroyed += 1;
        }
      } else {
        totalDamageTaken += comp.maxHp - comp.hp;
        // If a non-destroyed structural component has toppled severely (>110px displacement),
        // credit partial collapse weight up to 40% while keeping full 100% reserved for destruction.
        if (body) {
          const disp = Math.hypot(body.position.x - comp.initialX, body.position.y - comp.initialY);
          if (disp > 110) {
            const collapseFactor = Math.min(0.4, (disp - 110) / 360);
            destroyedWeight += comp.structuralWeight * collapseFactor;
          }
        }
      }
    }

    const destructionPercent = Math.min(
      100,
      Math.round((destroyedWeight / this.totalOriginalWeight) * 1000) / 10,
    );
    const structuralDamagePercent = Math.min(
      100,
      Math.round((totalDamageTaken / this.totalOriginalHp) * 1000) / 10,
    );

    return {
      destructionPercent,
      structuralDamagePercent,
      componentsTotal: this.components.length,
      componentsDestroyed,
      wallsDestroyed,
      towersDestroyed,
      gatesDestroyed,
      mainTowerDestroyed,
      outerLayerDestroyedCount,
      outerLayerTotalCount,
      innerLayerDestroyedCount,
      innerLayerTotalCount,
    };
  }

  public isLayerBreached(layer: DefensiveLayer): boolean {
    const items = this.components.filter((c) => c.layer === layer);
    if (items.length === 0) return false;
    const destroyed = items.filter((c) => c.destroyed).length;
    return destroyed >= Math.ceil(items.length * 0.6);
  }
}
