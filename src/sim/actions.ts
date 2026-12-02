/**
 * The four actions that the simulation reads (design document, section 4).
 * Each input device converts its signals to these actions. A list of Actions,
 * one for each step, is an input record for a replay.
 */
export interface Actions {
  /** -1 (full left) to +1 (full right). */
  moveAxis: number;
  /** True while fire is held. */
  fire: boolean;
  /** True while the shield control is held. The simulation acts on the press. */
  shield: boolean;
  /** True while the pause control is held. The game loop acts on the press. */
  pause: boolean;
}

export function createActions(): Actions {
  return { moveAxis: 0, fire: false, shield: false, pause: false };
}
