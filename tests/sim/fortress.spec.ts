import { describe, expect, it } from 'vitest';
import { STAGES } from '../../src/config/stages';
import {
  CYCLE_DIFFICULTY_FACTOR,
  FORTRESS_BAND_CELLS,
  FORTRESS_BAND_SPEED,
  FORTRESS_DESCENT_SPEED,
  FORTRESS_ESCORT_COUNT,
  FORTRESS_ESCORT_RESPAWN,
  FORTRESS_HULL_COLS,
  FORTRESS_HULL_ROWS,
  FORTRESS_PILOT_OFFSET_Y,
  FORTRESS_RETREAT_DISTANCE,
  FORTRESS_START_Y,
  SCORE_FORTRESS_CELL,
  SCORE_PILOT_MAX,
  SCORE_PILOT_MIN,
  START_LIVES,
} from '../../src/config/tuning';
import { bandCellAt, FORTRESS_BOTTOM_OFFSET, hullCellX } from '../../src/sim/entities/fortress';
import { countAliveBirds } from '../../src/sim/entities/smallBird';
import { GameState } from '../../src/sim/stateMachine';
import { FORTRESS_REACH_Y, pilotBonus } from '../../src/sim/systems/fortress';
import { stepWorld, type World } from '../../src/sim/world';
import { IDLE, playingStage, runSeconds, runUntil } from './helpers';

const CENTRE_COL = FORTRESS_HULL_COLS / 2;

/** Stage 5 with the fortress at its start height, no escorts and no attacks. */
function fortressWorld(cycle = 0): World {
  const world = playingStage(4, cycle);
  world.player.invulnerable = 99999;
  for (const bird of world.birds) bird.alive = false;
  world.fortress.escortTimer = 99999;
  world.fortress.fireTimer = 99999;
  while (world.fortress.y > FORTRESS_START_Y) stepWorld(world, IDLE);
  return world;
}

/** Fire one bullet straight up at x from below the fortress, and step until it is gone. */
function fireAt(world: World, x: number): void {
  const bullet = world.playerBullets[0]!;
  bullet.alive = true;
  bullet.x = x;
  bullet.y = world.fortress.y - FORTRESS_BOTTOM_OFFSET - 1;
  bullet.prevY = bullet.y;
  bullet.vx = 0;
  bullet.vy = 30;
  for (let i = 0; i < 60 && bullet.alive && world.fortress.alive; i++) stepWorld(world, IDLE);
}

function hullCount(world: World): number {
  return world.fortress.hull.reduce((a, b) => a + b, 0);
}

function bandCount(world: World): number {
  return world.fortress.band.reduce((a, b) => a + b, 0);
}

function clearHullColumn(world: World, col: number): void {
  for (let row = 0; row < FORTRESS_HULL_ROWS; row++) {
    world.fortress.hull[row * FORTRESS_HULL_COLS + col] = 0;
  }
}

describe('fortress', () => {
  it('enters at the top with a full hull, a full band and an escort squad', () => {
    const world = playingStage(4);
    expect(world.fortress.alive).toBe(true);
    expect(hullCount(world)).toBe(FORTRESS_HULL_COLS * FORTRESS_HULL_ROWS);
    expect(bandCount(world)).toBe(FORTRESS_BAND_CELLS);
    expect(countAliveBirds(world.birds)).toBe(FORTRESS_ESCORT_COUNT);
  });

  it('moves down at FORTRESS_DESCENT_SPEED', () => {
    const world = fortressWorld();
    const y = world.fortress.y;
    runSeconds(world, IDLE, 4);
    expect(y - world.fortress.y).toBeCloseTo(FORTRESS_DESCENT_SPEED * 4, 1);
  });

  it('loses one hull cell for each bullet, from the lowest row up', () => {
    const world = fortressWorld();
    const x = hullCellX(world.fortress, 3);
    for (let n = 1; n <= FORTRESS_HULL_ROWS; n++) {
      fireAt(world, x);
      expect(hullCount(world)).toBe(FORTRESS_HULL_COLS * FORTRESS_HULL_ROWS - n);
      const row = FORTRESS_HULL_ROWS - n;
      expect(world.fortress.hull[row * FORTRESS_HULL_COLS + 3]).toBe(0);
    }
    expect(world.score).toBe(FORTRESS_HULL_ROWS * SCORE_FORTRESS_CELL);
  });

  it('protects the pilot with the band after the hull is open', () => {
    const world = fortressWorld();
    clearHullColumn(world, CENTRE_COL);
    const x = hullCellX(world.fortress, CENTRE_COL);
    expect(bandCellAt(world.fortress, x, 0.08)).toBeGreaterThanOrEqual(0);
    fireAt(world, x);
    expect(world.fortress.alive).toBe(true);
    expect(bandCount(world)).toBe(FORTRESS_BAND_CELLS - 1);
  });

  it('lets a bullet hit the pilot only through a gap in the hull and the band', () => {
    // Full hull: no hit.
    const closed = fortressWorld();
    closed.fortress.band.fill(0);
    fireAt(closed, 0);
    expect(closed.fortress.alive).toBe(true);

    // Open hull and full band: no hit.
    const banded = fortressWorld();
    clearHullColumn(banded, CENTRE_COL - 1);
    clearHullColumn(banded, CENTRE_COL);
    fireAt(banded, 0);
    expect(banded.fortress.alive).toBe(true);

    // Open hull and open band: the pilot is hit.
    const open = fortressWorld();
    clearHullColumn(open, CENTRE_COL - 1);
    clearHullColumn(open, CENTRE_COL);
    open.fortress.band.fill(0);
    fireAt(open, 0);
    expect(open.fortress.alive).toBe(false);
    expect(open.state).toBe(GameState.StageClear);
  });

  it('stops a bullet that goes through a gap but misses the pilot', () => {
    const world = fortressWorld();
    clearHullColumn(world, 1);
    world.fortress.band.fill(0);
    fireAt(world, hullCellX(world.fortress, 1));
    expect(world.fortress.alive).toBe(true);
    expect(world.playerBullets[0]!.alive).toBe(false);
    expect(world.playerBullets[0]!.y).toBeLessThan(world.fortress.y + FORTRESS_PILOT_OFFSET_Y + 1);
  });

  it('moves a gap in the band with the rotation', () => {
    const world = fortressWorld();
    world.fortress.band[0] = 0;
    world.fortress.bandAngle = 0;
    const seen: boolean[] = [];
    for (let i = 0; i < Math.round(60 / FORTRESS_BAND_SPEED); i++) {
      seen.push(bandCellAt(world.fortress, world.fortress.x, 0.08) < 0);
      stepWorld(world, IDLE);
    }
    // The gap is at the front centre at the start, moves away, and comes back after one turn.
    expect(seen[0]).toBe(true);
    expect(seen[Math.floor(seen.length / 2)]).toBe(false);
    expect(seen[seen.length - 1]).toBe(true);
    const openSteps = seen.filter(Boolean).length;
    expect(openSteps).toBeGreaterThan(2);
    expect(openSteps).toBeLessThan(seen.length / 4);
  });

  it('gives a larger pilot bonus when the fortress is higher', () => {
    expect(pilotBonus(FORTRESS_START_Y)).toBe(SCORE_PILOT_MAX);
    expect(pilotBonus(FORTRESS_START_Y + 5)).toBe(SCORE_PILOT_MAX);
    expect(pilotBonus(FORTRESS_REACH_Y)).toBe(SCORE_PILOT_MIN);
    const mid = pilotBonus((FORTRESS_START_Y + FORTRESS_REACH_Y) / 2);
    expect(mid).toBeGreaterThan(SCORE_PILOT_MIN);
    expect(mid).toBeLessThan(SCORE_PILOT_MAX);

    const world = fortressWorld();
    clearHullColumn(world, CENTRE_COL - 1);
    clearHullColumn(world, CENTRE_COL);
    world.fortress.band.fill(0);
    const expected = pilotBonus(world.fortress.y);
    fireAt(world, 0);
    expect(world.score).toBeGreaterThanOrEqual(expected - 20);
    expect(world.score).toBeLessThanOrEqual(expected);
  });

  it('takes a life when it reaches the ship height, then moves back up', () => {
    const world = fortressWorld();
    world.player.invulnerable = 0;
    world.fortress.y = FORTRESS_REACH_Y + 0.05;
    runUntil(world, GameState.PlayerDeath, IDLE, 600);
    expect(world.state).toBe(GameState.PlayerDeath);
    expect(world.lives).toBe(START_LIVES - 1);
    runUntil(world, GameState.Playing, IDLE, 600);
    expect(world.fortress.y).toBeGreaterThan(FORTRESS_REACH_Y + FORTRESS_RETREAT_DISTANCE - 0.5);
    expect(world.fortress.alive).toBe(true);
  });

  it('replaces a dead escort bird after a delay, until the fortress is dead', () => {
    const world = playingStage(4);
    world.player.invulnerable = 99999;
    runSeconds(world, IDLE, 3);
    world.birds[2]!.alive = false;
    world.birds[4]!.alive = false;
    runSeconds(world, IDLE, FORTRESS_ESCORT_RESPAWN - 0.5);
    expect(countAliveBirds(world.birds)).toBe(FORTRESS_ESCORT_COUNT - 2);
    runSeconds(world, IDLE, 1);
    expect(countAliveBirds(world.birds)).toBe(FORTRESS_ESCORT_COUNT - 1);
    runSeconds(world, IDLE, FORTRESS_ESCORT_RESPAWN);
    expect(countAliveBirds(world.birds)).toBe(FORTRESS_ESCORT_COUNT);
  });

  it('removes the escort squad when the pilot dies', () => {
    const world = playingStage(4);
    world.player.invulnerable = 99999;
    while (world.fortress.y > FORTRESS_START_Y) stepWorld(world, IDLE);
    clearHullColumn(world, CENTRE_COL - 1);
    clearHullColumn(world, CENTRE_COL);
    world.fortress.band.fill(0);
    for (const bird of world.birds) bird.x = 8;
    fireAt(world, 0);
    expect(world.fortress.alive).toBe(false);
    expect(countAliveBirds(world.birds)).toBe(0);
  });
});

describe('cycle', () => {
  it('starts the second cycle at stage 1 with scaled values', () => {
    const world = fortressWorld();
    clearHullColumn(world, CENTRE_COL - 1);
    clearHullColumn(world, CENTRE_COL);
    world.fortress.band.fill(0);
    fireAt(world, 0);
    expect(world.state).toBe(GameState.StageClear);
    runUntil(world, GameState.StageIntro);
    expect(world.cycle).toBe(1);
    expect(world.stage).toBe(0);
    expect(world.stageNumber).toBe(6);
    expect(world.difficulty).toBeCloseTo(CYCLE_DIFFICULTY_FACTOR);

    runUntil(world, GameState.Playing);
    const stage1 = STAGES[0]!;
    if (stage1.kind !== 'smallBirds') throw new Error('Stage 1 must be a small bird stage');
    expect(countAliveBirds(world.birds)).toBe(16);
    // The dive interval is divided by the difficulty factor.
    world.diveTimer = 0;
    world.player.invulnerable = 99999;
    for (const bird of world.birds) bird.state = 1;
    stepWorld(world, IDLE);
    expect(world.diveTimer).toBeCloseTo(stage1.diveInterval / CYCLE_DIFFICULTY_FACTOR);
  });

  it('decreases the egg hatch time and increases the fortress speed in a later cycle', () => {
    const stage3 = STAGES[2]!;
    if (stage3.kind !== 'eggs') throw new Error('Stage 3 must be an egg stage');
    const eggs = playingStage(2, 2);
    const factor = CYCLE_DIFFICULTY_FACTOR ** 2;
    for (const egg of eggs.eggs) {
      expect(egg.hatchTimer).toBeLessThan(stage3.hatchTimeMax / factor);
    }

    const world = fortressWorld(2);
    const y = world.fortress.y;
    runSeconds(world, IDLE, 4);
    expect(y - world.fortress.y).toBeCloseTo(FORTRESS_DESCENT_SPEED * factor * 4, 1);
  });
});
