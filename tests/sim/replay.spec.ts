import { describe, expect, it } from 'vitest';
import type { Actions } from '../../src/sim/actions';
import { Rng } from '../../src/sim/rng';
import { createWorld, stepWorld } from '../../src/sim/world';

const REPLAY_SEED = 20261202;
const REPLAY_STEPS = 60 * 120;

/**
 * An input record: one Actions object for each step. The record does not
 * read the world. It moves the ship from side to side with fire held, and
 * presses fire again at intervals to start a game.
 */
function makeRecord(steps: number, seed: number): Actions[] {
  const rng = new Rng(seed);
  const record: Actions[] = [];
  let axis = 0;
  for (let i = 0; i < steps; i++) {
    if (i % 20 === 0) axis = rng.range(-1, 1);
    record.push({ moveAxis: axis, fire: i % 90 !== 0, shield: false, pause: false });
  }
  return record;
}

function play(seed: number, record: readonly Actions[]) {
  const world = createWorld(seed);
  for (const actions of record) stepWorld(world, actions);
  return {
    score: world.score,
    highScore: world.highScore,
    stageNumber: world.stageNumber,
    lives: world.lives,
    state: world.state,
    tick: world.tick,
  };
}

describe('replay', () => {
  const record = makeRecord(REPLAY_STEPS, 7);

  it('gives the same final score and stage for the same seed and input record', () => {
    const first = play(REPLAY_SEED, record);
    const second = play(REPLAY_SEED, record);
    const third = play(REPLAY_SEED, record);
    expect(second).toEqual(first);
    expect(third).toEqual(first);
  });

  it('plays a real game: the record scores points', () => {
    const result = play(REPLAY_SEED, record);
    expect(result.highScore).toBeGreaterThan(0);
  });

  it('gives a different game for a different seed', () => {
    const results = [1, 2, 3, 4, 5].map((seed) => play(seed, record).highScore);
    expect(new Set(results).size).toBeGreaterThan(1);
  });
});
