// Re-export modular chapter & dynasty definitions from src/data/chapters.ts
// so existing imports remain compatible while keeping data cleanly separated.
export * from './chapters';
export type { CastleBlockBlueprint, ComponentRole, DefensiveLayer } from '../game/structures/wallFactory';
