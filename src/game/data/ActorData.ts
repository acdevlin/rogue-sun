import { ActorPosition } from "../../constants";

/**
 * Shared shape for player and enemy actor class data.
 * Player- and enemy-specific fields belong on PlayerActorData / EnemyActorData.
 */
export interface ActorData {
  name: string;
  alias?: string;
  speed: number;
  health: number;
  stamina: number;
  energy: number;
  position: ActorPosition;
  description: string;
}
