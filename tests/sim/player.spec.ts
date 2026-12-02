import { describe, expect, it } from 'vitest';
import {
  PLAYER_BULLET_SPEED,
  PLAYER_FIRE_INTERVAL,
  PLAYER_MAX_BULLETS,
  PLAYER_RADIUS,
  PLAYER_SPEED,
  PLAYER_Y,
  PLAYFIELD_H,
  PLAYFIELD_W,
  SIM_STEP,
} from '../../src/config/tuning';
import { createActions, type Actions } from '../../src/sim/actions';
import { countAlive } from '../../src/sim/entities/bullet';
import { EventType } from '../../src/sim/events';
import { firePlayerBullets } from '../../src/sim/systems/fire';
import { movePlayer, movePlayerBullets } from '../../src/sim/systems/movement';
import { createWorld, type World } from '../../src/sim/world';

/** The player systems of one step, with no game states and no enemies. */
function stepWorld(world: World, actions: Actions): void {
  movePlayerBullets(world);
  movePlayer(world, actions);
  firePlayerBullets(world, actions);
}

function run(world: World, actions: Actions, steps: number): void {
  for (let i = 0; i < steps; i++) stepWorld(world, actions);
}

const LIMIT = PLAYFIELD_W / 2 - PLAYER_RADIUS;

describe('player movement', () => {
  it('starts in the centre on the ship line', () => {
    const world = createWorld(1);
    expect(world.player.x).toBe(0);
    expect(world.player.y).toBe(PLAYER_Y);
  });

  it('moves at PLAYER_SPEED when moveAxis is 1', () => {
    const world = createWorld(1);
    run(world, { ...createActions(), moveAxis: 1 }, 30);
    expect(world.player.x).toBeCloseTo(PLAYER_SPEED * 0.5);
    expect(world.player.vx).toBeCloseTo(PLAYER_SPEED);
  });

  it('moves in proportion to moveAxis', () => {
    const world = createWorld(1);
    run(world, { ...createActions(), moveAxis: -0.5 }, 30);
    expect(world.player.x).toBeCloseTo(-PLAYER_SPEED * 0.25);
  });

  it('does not move faster when moveAxis is out of range', () => {
    const world = createWorld(1);
    run(world, { ...createActions(), moveAxis: 5 }, 30);
    expect(world.player.x).toBeCloseTo(PLAYER_SPEED * 0.5);
  });

  it('stops at the right limit of the playfield', () => {
    const world = createWorld(1);
    run(world, { ...createActions(), moveAxis: 1 }, 600);
    expect(world.player.x).toBeCloseTo(LIMIT);
    expect(world.player.vx).toBe(0);
  });

  it('stops at the left limit of the playfield', () => {
    const world = createWorld(1);
    run(world, { ...createActions(), moveAxis: -1 }, 600);
    expect(world.player.x).toBeCloseTo(-LIMIT);
  });

  it('never changes its height', () => {
    const world = createWorld(1);
    run(world, { ...createActions(), moveAxis: 1, fire: true }, 120);
    expect(world.player.y).toBe(PLAYER_Y);
  });

  it('keeps the position of the last step for interpolation', () => {
    const world = createWorld(1);
    const actions = { ...createActions(), moveAxis: 1 };
    run(world, actions, 5);
    const before = world.player.x;
    stepWorld(world, actions);
    expect(world.player.prevX).toBe(before);
  });
});

describe('player bullets', () => {
  it('does not fire when fire is not held', () => {
    const world = createWorld(1);
    run(world, createActions(), 60);
    expect(countAlive(world.playerBullets)).toBe(0);
  });

  it('fires a bullet up from the ship position', () => {
    const world = createWorld(1);
    world.player.x = 3;
    stepWorld(world, { ...createActions(), fire: true });
    const bullet = world.playerBullets.find((b) => b.alive);
    expect(bullet).toBeDefined();
    expect(bullet?.x).toBe(3);
    expect(bullet?.y).toBeGreaterThan(PLAYER_Y);
    expect(bullet?.vy).toBe(PLAYER_BULLET_SPEED);
  });

  it('never has more than PLAYER_MAX_BULLETS on the screen', () => {
    const world = createWorld(1);
    const actions = { ...createActions(), fire: true };
    let most = 0;
    for (let i = 0; i < 600; i++) {
      stepWorld(world, actions);
      most = Math.max(most, countAlive(world.playerBullets));
    }
    expect(most).toBe(PLAYER_MAX_BULLETS);
  });

  it('waits PLAYER_FIRE_INTERVAL between shots', () => {
    const world = createWorld(1);
    const actions = { ...createActions(), fire: true };
    stepWorld(world, actions);
    expect(countAlive(world.playerBullets)).toBe(1);
    const stepsToSecond = Math.ceil(PLAYER_FIRE_INTERVAL / SIM_STEP);
    run(world, actions, stepsToSecond - 1);
    expect(countAlive(world.playerBullets)).toBe(1);
    run(world, actions, 2);
    expect(countAlive(world.playerBullets)).toBe(2);
  });

  it('removes a bullet above the playfield, and then a new shot is possible', () => {
    const world = createWorld(1);
    const fire = { ...createActions(), fire: true };
    run(world, fire, 30);
    expect(countAlive(world.playerBullets)).toBe(PLAYER_MAX_BULLETS);

    // Time for the first bullet to go from the ship to the top edge.
    const flightSteps = Math.ceil(PLAYFIELD_H / PLAYER_BULLET_SPEED / SIM_STEP);
    let fewer = false;
    for (let i = 0; i < flightSteps; i++) {
      stepWorld(world, createActions());
      if (countAlive(world.playerBullets) < PLAYER_MAX_BULLETS) fewer = true;
    }
    expect(fewer).toBe(true);
    expect(countAlive(world.playerBullets)).toBe(0);

    stepWorld(world, fire);
    expect(countAlive(world.playerBullets)).toBe(1);
  });

  it('sends a PlayerFired event for each shot', () => {
    const world = createWorld(1);
    stepWorld(world, { ...createActions(), fire: true });
    expect(world.events.length).toBe(1);
    expect(world.events.at(0)?.type).toBe(EventType.PlayerFired);
    world.events.clear();
    expect(world.events.length).toBe(0);
  });
});

describe('determinism', () => {
  it('gives the same state for the same seed and the same input record', () => {
    const record: Actions[] = [];
    for (let i = 0; i < 400; i++) {
      record.push({
        moveAxis: Math.sin(i / 17),
        fire: i % 3 !== 0,
        shield: false,
        pause: false,
      });
    }
    const a = createWorld(42);
    const b = createWorld(42);
    for (const actions of record) stepWorld(a, actions);
    for (const actions of record) stepWorld(b, actions);
    expect(a.player.x).toBe(b.player.x);
    expect(a.playerBullets.map((x) => [x.alive, x.x, x.y])).toEqual(
      b.playerBullets.map((x) => [x.alive, x.x, x.y]),
    );
  });
});
