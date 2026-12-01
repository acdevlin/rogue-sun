import type { ActorData } from "./ActorData";

/**
 * Player-specific actor class data.
 * Currently identical to ActorData; reserved for player-only fields
 * (e.g. origin, affinity) without touching shared or enemy code.
 */
export interface PlayerActorData extends ActorData {}
