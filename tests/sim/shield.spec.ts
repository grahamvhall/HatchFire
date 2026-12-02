import { describe, expect, it } from 'vitest';
import { STAGES } from '../../src/config/stages';
import {
  SCORE_SMALL_BIRD_DIVE,
  SHIELD_COOLDOWN,
  SHIELD_DURATION,
  SHIELD_RADIUS,
  SIM_STEP,
  START_LIVES,
} from '../../src/config/tuning';
import { countAlive } from '../../src/sim/entities/bullet';
import { BirdState, countAliveBirds } from '../../src/sim/entities/smallBird';
import { GameState } from '../../src/sim/stateMachine';
import { stepWorld, type World } from '../../src/sim/world';
import { IDLE, playingWorld, run, runSeconds, runUntil } from './helpers';

const SHIELD = { ...IDLE, shield: true };

function quietWorld(): World {
  const world = playingWorld();
  world.diveTimer = 9999;
  world.enemyFireTimer = 9999;
  runSeconds(world, IDLE, 4);
  return world;
}

function enemyBulletOnShip(world: World): void {
  const bullet = world.enemyBullets[0]!;
  bullet.alive = true;
  bullet.x = world.player.x;
  bullet.y = world.player.y + 0.5;
  bullet.prevY = bullet.y;
  bullet.vy = 0;
}

describe('shield', () => {
  it('stays on for SHIELD_DURATION, then has a cooldown of SHIELD_COOLDOWN', () => {
    const world = quietWorld();
    stepWorld(world, SHIELD);
    expect(world.player.shieldTime).toBeCloseTo(SHIELD_DURATION);
    runSeconds(world, IDLE, SHIELD_DURATION - 0.1);
    expect(world.player.shieldTime).toBeGreaterThan(0);
    runSeconds(world, IDLE, 0.2);
    expect(world.player.shieldTime).toBe(0);
    expect(world.player.shieldCooldown).toBeGreaterThan(SHIELD_COOLDOWN - 0.2);

    // A press during the cooldown has no effect.
    stepWorld(world, SHIELD);
    stepWorld(world, IDLE);
    expect(world.player.shieldTime).toBe(0);
    runSeconds(world, IDLE, SHIELD_COOLDOWN);
    expect(world.player.shieldCooldown).toBe(0);
    stepWorld(world, SHIELD);
    expect(world.player.shieldTime).toBeCloseTo(SHIELD_DURATION);
  });

  it('needs a new press: a held control does not start the shield again', () => {
    const world = quietWorld();
    runSeconds(world, SHIELD, SHIELD_DURATION + SHIELD_COOLDOWN + 1);
    expect(world.player.shieldTime).toBe(0);
    expect(world.player.shieldCooldown).toBe(0);
  });

  it('stops movement and fire while it is on', () => {
    const world = quietWorld();
    stepWorld(world, SHIELD);
    const x = world.player.x;
    run(world, { moveAxis: 1, fire: true, shield: false, pause: false }, 30);
    expect(world.player.x).toBe(x);
    expect(countAlive(world.playerBullets)).toBe(0);
    runSeconds(world, IDLE, SHIELD_DURATION);
    run(world, { moveAxis: 1, fire: true, shield: false, pause: false }, 5);
    expect(world.player.x).toBeGreaterThan(x);
    expect(countAlive(world.playerBullets)).toBe(1);
  });

  it('blocks an enemy bullet: the bullet is destroyed and no life is lost', () => {
    const world = quietWorld();
    stepWorld(world, SHIELD);
    enemyBulletOnShip(world);
    stepWorld(world, IDLE);
    expect(world.state).toBe(GameState.Playing);
    expect(world.lives).toBe(START_LIVES);
    expect(countAlive(world.enemyBullets)).toBe(0);
  });

  it('destroys a bird that touches it, and gives the points', () => {
    const world = quietWorld();
    stepWorld(world, SHIELD);
    const bird = world.birds[0]!;
    bird.state = BirdState.Diving;
    bird.pathX.fill(world.player.x + SHIELD_RADIUS);
    bird.pathY.fill(world.player.y);
    bird.pathT = 0;
    const before = countAliveBirds(world.birds);
    stepWorld(world, IDLE);
    expect(bird.alive).toBe(false);
    expect(countAliveBirds(world.birds)).toBe(before - 1);
    expect(world.score).toBe(SCORE_SMALL_BIRD_DIVE);
    expect(world.state).toBe(GameState.Playing);
  });

  it('does not protect the ship after it goes off', () => {
    const world = quietWorld();
    stepWorld(world, SHIELD);
    runSeconds(world, IDLE, SHIELD_DURATION + SIM_STEP);
    enemyBulletOnShip(world);
    stepWorld(world, IDLE);
    expect(world.state).toBe(GameState.PlayerDeath);
  });

  it('is ready again after the ship is destroyed', () => {
    const world = quietWorld();
    stepWorld(world, SHIELD);
    runSeconds(world, IDLE, SHIELD_DURATION + SIM_STEP);
    expect(world.player.shieldCooldown).toBeGreaterThan(0);
    enemyBulletOnShip(world);
    stepWorld(world, IDLE);
    runUntil(world, GameState.Playing);
    expect(world.player.shieldCooldown).toBe(0);
  });
});

describe('stage 2', () => {
  it('starts after stage 1 with its own values', () => {
    const world = quietWorld();
    for (const bird of world.birds) bird.alive = false;
    stepWorld(world, IDLE);
    expect(world.state).toBe(GameState.StageClear);
    runUntil(world, GameState.StageIntro);
    expect(world.stage).toBe(1);
    expect(world.stageNumber).toBe(2);
    runUntil(world, GameState.Playing);

    const stage2 = STAGES[1]!;
    if (stage2.kind !== 'smallBirds') throw new Error('Stage 2 must be a small bird stage');
    expect(countAliveBirds(world.birds)).toBe(18);
    expect(world.birdDiveSpeed).toBe(stage2.diveSpeed);
    expect(world.birdDiveInterval).toBe(stage2.diveInterval);
    expect(world.birdMaxDivers).toBe(3);
  });
});
