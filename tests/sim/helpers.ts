import { SIM_STEP } from '../../src/config/tuning';
import { createActions, type Actions } from '../../src/sim/actions';
import { GameState } from '../../src/sim/stateMachine';
import { createWorld, startGame, stepWorld, type World } from '../../src/sim/world';

export const IDLE: Readonly<Actions> = createActions();
export const FIRE: Readonly<Actions> = { ...createActions(), fire: true };

export function run(world: World, actions: Actions, steps: number): void {
  for (let i = 0; i < steps; i++) stepWorld(world, actions);
}

export function runSeconds(world: World, actions: Actions, seconds: number): void {
  run(world, actions, Math.round(seconds / SIM_STEP));
}

/** Step until the world is in the given state. Returns false if the limit is reached first. */
export function runUntil(
  world: World,
  state: GameState,
  actions: Actions = IDLE,
  maxSteps = 3600,
): boolean {
  for (let i = 0; i < maxSteps; i++) {
    if (world.state === state) return true;
    stepWorld(world, actions);
  }
  return world.state === state;
}

/** A world in the Playing state of stage 1, at the step in which the birds appear. */
export function playingWorld(seed = 1): World {
  const world = createWorld(seed);
  stepWorld(world, FIRE);
  stepWorld(world, IDLE);
  if (!runUntil(world, GameState.Playing)) throw new Error('The stage did not start');
  return world;
}

/** A world in the Playing state of a stage (0 to 4) and a cycle, with attacks off. */
export function playingStage(stage: number, cycle = 0, seed = 1): World {
  const world = createWorld(seed);
  startGame(world, stage, cycle);
  if (!runUntil(world, GameState.Playing)) throw new Error('The stage did not start');
  world.diveTimer = 99999;
  world.enemyFireTimer = 99999;
  return world;
}
