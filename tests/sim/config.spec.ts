import { describe, expect, it } from 'vitest';
import { difficultyFactor, STAGES, STAGES_PER_CYCLE } from '../../src/config/stages';
import {
  CYCLE_DIFFICULTY_FACTOR,
  CYCLE_DIFFICULTY_MAX,
  PLAYER_Y,
  PLAYFIELD_H,
  PLAYFIELD_W,
} from '../../src/config/tuning';

describe('config', () => {
  it('has a 9:16 portrait playfield with the ship line inside it', () => {
    expect(PLAYFIELD_W / PLAYFIELD_H).toBeCloseTo(9 / 16);
    expect(Math.abs(PLAYER_Y)).toBeLessThan(PLAYFIELD_H / 2);
  });

  it('has five stages in a cycle', () => {
    expect(STAGES_PER_CYCLE).toBe(5);
    expect(STAGES.map((s) => s.kind)).toEqual([
      'smallBirds',
      'smallBirds',
      'eggs',
      'eggs',
      'fortress',
    ]);
  });

  it('scales difficulty by cycle up to the maximum', () => {
    expect(difficultyFactor(0)).toBe(1);
    expect(difficultyFactor(1)).toBeCloseTo(CYCLE_DIFFICULTY_FACTOR);
    expect(difficultyFactor(2)).toBeCloseTo(CYCLE_DIFFICULTY_FACTOR ** 2);
    expect(difficultyFactor(50)).toBe(CYCLE_DIFFICULTY_MAX);
  });
});
