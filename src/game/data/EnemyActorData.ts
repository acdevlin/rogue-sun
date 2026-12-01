import type { ActorData } from "./ActorData";

/**
 * Enemy-specific actor class data.
 * Currently identical to ActorData; reserved for enemy-only fields
 * without touching shared or player code.
 */
export interface EnemyActorData extends ActorData {}
