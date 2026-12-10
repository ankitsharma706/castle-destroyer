import Matter from 'matter-js';
import {
  CastleBlockBlueprint,
  createWallComponent,
  WallComponentState,
} from './wallFactory';

export interface DecorativeBanner {
  dx: number;
  bottomY: number;
  color: string;
  emblem: 'princess' | 'dragon' | 'river' | 'shadow';
  attachedBodyId: number;
}

export interface BuiltCastleAssembly {
  bodies: Matter.Body[];
  componentsByBodyId: Map<number, WallComponentState>;
  banners: DecorativeBanner[];
  totalStructuralWeight: number;
}

/**
 * Instantiates a chapter's modular medieval fortress from individual structural components,
 * runs silent pre-launch settling so towers stand at 0% damage before gameplay, and separates
 * decorative banners from structural weight and collision bodies.
 */
export function buildCastleAssembly(
  chapterId: number,
  blocks: CastleBlockBlueprint[],
  engine: Matter.Engine,
  anchorX: number,
  groundY: number,
): BuiltCastleAssembly {
  const bodies: Matter.Body[] = [];
  const componentsByBodyId = new Map<number, WallComponentState>();
  const banners: DecorativeBanner[] = [];
  let totalStructuralWeight = 0;

  blocks.forEach((bp, idx) => {
    const { body, state } = createWallComponent(chapterId, idx, bp, anchorX, groundY);
    bodies.push(body);
    componentsByBodyId.set(body.id, state);
    totalStructuralWeight += state.structuralWeight;

    if (bp.banner) {
      banners.push({
        dx: bp.dx,
        bottomY: bp.bottomY + bp.h,
        color: bp.banner.color,
        emblem: bp.banner.emblem,
        attachedBodyId: body.id,
      });
    }
  });

  Matter.World.add(engine.world, bodies);

  // Silent pre-launch stabilization pass (24 substeps at 120Hz)
  for (let i = 0; i < 24; i++) {
    Matter.Engine.update(engine, 1000 / 120);
  }

  for (const body of bodies) {
    Matter.Body.setVelocity(body, { x: 0, y: 0 });
    Matter.Body.setAngularVelocity(body, 0);
    const state = componentsByBodyId.get(body.id);
    if (state) {
      state.initialX = body.position.x;
      state.initialY = body.position.y;
    }
  }

  return {
    bodies,
    componentsByBodyId,
    banners,
    totalStructuralWeight: Math.max(1, totalStructuralWeight),
  };
}
