import { describe, expect, it } from 'vitest';
import { STAGES } from '../../src/config/stages';
import {
  BIRD_ENTER_STAGGER,
  BIRD_ENTER_TIME,
  ENEMY_MAX_BULLETS,
  FORMATION_SWAY_AMPLITUDE,
  PLAYER_Y,
  PLAYFIELD_H,
  PLAYFIELD_W,
  SIM_STEP,
} from '../../src/config/tuning';
import { countAlive } from '../../src/sim/entities/bullet';
import { BirdState, countAliveBirds } from '../../src/sim/entities/smallBird';
import { GameState } from '../../src/sim/stateMachine';
import { startDive } from '../../src/sim/systems/dive';
import { stepWorld } from '../../src/sim/world';
import { IDLE, playingWorld, runSeconds } from './helpers';

const stage1 = STAGES[0]!;
if (stage1.kind !== 'smallBirds') throw new Error('Stage 1 must be a small bird stage');
const BIRD_COUNT = stage1.rows.reduce((a, b) => a + b, 0);
const ENTER_SECONDS = BIRD_ENTER_TIME + BIRD_COUNT * BIRD_ENTER_STAGGER;

describe('small bird formation', () => {
  it('has 16 birds in stage 1', () => {
    const world = playingWorld();
    expect(BIRD_COUNT).toBe(16);
    expect(countAliveBirds(world.birds)).toBe(16);
  });

  it('starts all birds above the playfield in the Entering state', () => {
    const world = playingWorld();
    for (const bird of world.birds.filter((b) => b.alive)) {
      expect(bird.state).toBe(BirdState.Entering);
      expect(bird.y).toBeGreaterThan(PLAYFIELD_H / 2);
    }
  });

  it('brings all birds to the grid before the first dive', () => {
    const world = playingWorld();
    world.diveTimer = 999;
    world.enemyFireTimer = 999;
    runSeconds(world, IDLE, ENTER_SECONDS + 0.1);
    for (const bird of world.birds.filter((b) => b.alive)) {
      expect(bird.state).toBe(BirdState.InFormation);
      expect(bird.x).toBeCloseTo(world.formationX + bird.slotX);
      expect(bird.y).toBeCloseTo(bird.slotY);
    }
  });

  it('moves the grid from side to side inside the playfield', () => {
    const world = playingWorld();
    world.diveTimer = 999;
    world.enemyFireTimer = 999;
    runSeconds(world, IDLE, ENTER_SECONDS);
    let min = 0;
    let max = 0;
    for (let i = 0; i < 600; i++) {
      stepWorld(world, IDLE);
      min = Math.min(min, world.formationX);
      max = Math.max(max, world.formationX);
      for (const bird of world.birds) {
        expect(Math.abs(bird.x)).toBeLessThan(PLAYFIELD_W / 2 - bird.radius);
      }
    }
    expect(max).toBeCloseTo(FORMATION_SWAY_AMPLITUDE, 1);
    expect(min).toBeCloseTo(-FORMATION_SWAY_AMPLITUDE, 1);
  });
});

describe('small bird dives', () => {
  function worldInFormation() {
    const world = playingWorld();
    world.diveTimer = 999;
    world.enemyFireTimer = 999;
    runSeconds(world, IDLE, ENTER_SECONDS + 0.1);
    // The ship cannot be hit, so the dive can be followed to its end.
    world.player.invulnerable = 999;
    return world;
  }

  it('passes the position of the ship and returns to the same grid position', () => {
    const world = worldInFormation();
    world.player.x = 4;
    const bird = world.birds[0]!;
    startDive(world, bird);
    expect(bird.state).toBe(BirdState.Diving);

    let nearest = Infinity;
    let lowest = Infinity;
    let returned = false;
    for (let i = 0; i < 1200; i++) {
      stepWorld(world, { ...IDLE, moveAxis: 0 });
      world.player.x = 4;
      if (bird.state === BirdState.Diving) {
        nearest = Math.min(nearest, Math.hypot(bird.x - 4, bird.y - PLAYER_Y));
        lowest = Math.min(lowest, bird.y);
        expect(Math.abs(bird.x)).toBeLessThanOrEqual(PLAYFIELD_W / 2);
      }
      if (bird.state === BirdState.Returning) returned = true;
      if (returned && bird.state === BirdState.InFormation) break;
    }
    expect(nearest).toBeLessThan(1);
    expect(lowest).toBeLessThan(-PLAYFIELD_H / 2);
    expect(returned).toBe(true);
    expect(bird.state).toBe(BirdState.InFormation);
    expect(bird.x).toBeCloseTo(world.formationX + bird.slotX);
    expect(bird.y).toBeCloseTo(bird.slotY);
  });

  it('flies the dive at the dive speed of the stage', () => {
    const world = worldInFormation();
    const bird = world.birds[3]!;
    startDive(world, bird);
    for (let i = 0; i < 60; i++) {
      stepWorld(world, IDLE);
      if (bird.state !== BirdState.Diving) break;
      const speed = Math.hypot(bird.vx, bird.vy);
      expect(speed).toBeGreaterThan(stage1.diveSpeed * 0.8);
      expect(speed).toBeLessThan(stage1.diveSpeed * 1.2);
    }
  });

  it('never has more divers than the maximum of the stage', () => {
    const world = worldInFormation();
    world.diveTimer = 0;
    let most = 0;
    for (let i = 0; i < 60 * 30; i++) {
      stepWorld(world, IDLE);
      const divers = world.birds.filter((b) => b.alive && b.state === BirdState.Diving).length;
      most = Math.max(most, divers);
    }
    expect(most).toBe(stage1.maxDivers);
  });

  it('starts dives at the dive interval', () => {
    const world = worldInFormation();
    world.diveTimer = SIM_STEP;
    stepWorld(world, IDLE);
    expect(world.birds.filter((b) => b.state === BirdState.Diving).length).toBe(1);
    runSeconds(world, IDLE, stage1.diveInterval - 0.1);
    expect(world.birds.filter((b) => b.state === BirdState.Diving).length).toBe(1);
    runSeconds(world, IDLE, 0.2);
    expect(world.birds.filter((b) => b.state === BirdState.Diving).length).toBe(2);
  });
});

describe('enemy bullets', () => {
  it('never has more than ENEMY_MAX_BULLETS on the screen, and they move down', () => {
    const world = playingWorld();
    world.player.invulnerable = 999;
    let most = 0;
    for (let i = 0; i < 60 * 30; i++) {
      stepWorld(world, IDLE);
      most = Math.max(most, countAlive(world.enemyBullets));
      for (const bullet of world.enemyBullets) {
        if (bullet.alive) expect(bullet.vy).toBeLessThan(0);
      }
    }
    expect(world.state).toBe(GameState.Playing);
    expect(most).toBeGreaterThan(0);
    expect(most).toBeLessThanOrEqual(ENEMY_MAX_BULLETS);
  });
});
