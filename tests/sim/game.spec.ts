import { describe, expect, it } from 'vitest';
import {
  EXTRA_LIFE_EVERY,
  EXTRA_LIFE_FIRST,
  GAME_OVER_LOCK_TIME,
  PLAYER_DEATH_TIME,
  RESPAWN_INVULNERABLE,
  SCORE_SMALL_BIRD_DIVE,
  SCORE_SMALL_BIRD_FORMATION,
  STAGE_INTRO_TIME,
  START_LIVES,
} from '../../src/config/tuning';
import { countAlive } from '../../src/sim/entities/bullet';
import { BirdState, countAliveBirds, type SmallBird } from '../../src/sim/entities/smallBird';
import { EventType } from '../../src/sim/events';
import { GameState } from '../../src/sim/stateMachine';
import { startDive } from '../../src/sim/systems/dive';
import { addScore } from '../../src/sim/systems/score';
import { createWorld, stepWorld, type World } from '../../src/sim/world';
import { FIRE, IDLE, playingWorld, run, runSeconds, runUntil } from './helpers';

function hasEvent(world: World, type: EventType): boolean {
  for (let i = 0; i < world.events.length; i++) {
    if (world.events.at(i)?.type === type) return true;
  }
  return false;
}

/** Put a player bullet on a bird, so that the next step is a hit. */
function shoot(world: World, bird: SmallBird): void {
  const bullet = world.playerBullets[0]!;
  bullet.alive = true;
  bullet.x = bird.x;
  bullet.y = bird.y;
  bullet.prevY = bullet.y;
  bullet.vy = 0;
  stepWorld(world, IDLE);
}

/** Put an enemy bullet on the ship, so that the next step is a hit. */
function hitShip(world: World): void {
  const bullet = world.enemyBullets[0]!;
  bullet.alive = true;
  bullet.x = world.player.x;
  bullet.y = world.player.y;
  bullet.prevY = bullet.y;
  bullet.vy = 0;
  stepWorld(world, IDLE);
}

/** A world in Playing with all birds in the grid and no attacks. */
function quietWorld(): World {
  const world = playingWorld();
  world.diveTimer = 999;
  world.enemyFireTimer = 999;
  runSeconds(world, IDLE, 4);
  return world;
}

describe('game states', () => {
  it('starts on the title screen and waits for fire', () => {
    const world = createWorld(1);
    run(world, IDLE, 300);
    expect(world.state).toBe(GameState.Title);
  });

  it('goes from Title to StageIntro to Playing', () => {
    const world = createWorld(1);
    stepWorld(world, FIRE);
    expect(world.state).toBe(GameState.StageIntro);
    expect(world.lives).toBe(START_LIVES);
    expect(world.stageNumber).toBe(1);
    runSeconds(world, IDLE, STAGE_INTRO_TIME - 0.1);
    expect(world.state).toBe(GameState.StageIntro);
    expect(countAliveBirds(world.birds)).toBe(0);
    runSeconds(world, IDLE, 0.2);
    expect(world.state).toBe(GameState.Playing);
    expect(countAliveBirds(world.birds)).toBeGreaterThan(0);
  });

  it('wins stage 1: all birds dead gives StageClear, then the next stage', () => {
    const world = quietWorld();
    const birds = world.birds.filter((b) => b.alive);
    world.events.clear();
    for (const bird of birds) shoot(world, bird);
    expect(countAliveBirds(world.birds)).toBe(0);
    expect(world.state).toBe(GameState.StageClear);
    expect(hasEvent(world, EventType.StageCleared)).toBe(true);
    expect(world.score).toBe(birds.length * SCORE_SMALL_BIRD_FORMATION);

    expect(runUntil(world, GameState.StageIntro)).toBe(true);
    expect(world.stageNumber).toBe(2);
    expect(runUntil(world, GameState.Playing)).toBe(true);
    expect(countAliveBirds(world.birds)).toBeGreaterThan(0);
  });

  it('loses a life on a hit, removes enemy bullets, and gives the ship back', () => {
    const world = quietWorld();
    world.enemyBullets[1]!.alive = true;
    world.enemyBullets[1]!.y = 5;
    hitShip(world);
    expect(world.state).toBe(GameState.PlayerDeath);
    expect(world.lives).toBe(START_LIVES - 1);
    expect(world.player.alive).toBe(false);
    expect(countAlive(world.enemyBullets)).toBe(0);

    world.player.x = 5;
    runSeconds(world, IDLE, PLAYER_DEATH_TIME + 0.05);
    expect(world.state).toBe(GameState.Playing);
    expect(world.player.alive).toBe(true);
    expect(world.player.x).toBe(0);
    expect(world.player.invulnerable).toBeGreaterThan(RESPAWN_INVULNERABLE - 0.1);
  });

  it('ignores hits while the ship is invulnerable', () => {
    const world = quietWorld();
    hitShip(world);
    runUntil(world, GameState.Playing);
    hitShip(world);
    expect(world.state).toBe(GameState.Playing);
    expect(world.lives).toBe(START_LIVES - 1);
    world.diveTimer = 999;
    world.enemyFireTimer = 999;
    runSeconds(world, IDLE, RESPAWN_INVULNERABLE);
    hitShip(world);
    expect(world.state).toBe(GameState.PlayerDeath);
  });

  it('loses the game: the last life gives GameOver, and fire starts a new game', () => {
    const world = quietWorld();
    world.score = 120;
    for (let life = 0; life < START_LIVES; life++) {
      world.player.invulnerable = 0;
      world.diveTimer = 999;
      world.enemyFireTimer = 999;
      hitShip(world);
      expect(world.state).toBe(GameState.PlayerDeath);
      runSeconds(world, IDLE, PLAYER_DEATH_TIME + 0.05);
    }
    expect(world.lives).toBe(0);
    expect(world.state).toBe(GameState.GameOver);

    // Fire has no effect until the lock time is complete.
    stepWorld(world, FIRE);
    stepWorld(world, IDLE);
    expect(world.state).toBe(GameState.GameOver);
    runSeconds(world, IDLE, GAME_OVER_LOCK_TIME);
    stepWorld(world, FIRE);
    expect(world.state).toBe(GameState.StageIntro);
    expect(world.score).toBe(0);
    expect(world.lives).toBe(START_LIVES);
  });

  it('destroys the ship and the bird when they touch', () => {
    const world = quietWorld();
    const bird = world.birds[0]!;
    bird.state = BirdState.Diving;
    bird.pathX.fill(world.player.x);
    bird.pathY.fill(world.player.y);
    bird.pathT = 0;
    const scoreBefore = world.score;
    stepWorld(world, IDLE);
    expect(world.state).toBe(GameState.PlayerDeath);
    expect(bird.alive).toBe(false);
    expect(world.score).toBe(scoreBefore);
  });
});

describe('score', () => {
  it('gives 20 for a bird in formation and 60 for a bird in a dive', () => {
    const world = quietWorld();
    world.player.invulnerable = 999;
    shoot(world, world.birds[0]!);
    expect(world.score).toBe(SCORE_SMALL_BIRD_FORMATION);

    const diver = world.birds[1]!;
    startDive(world, diver);
    run(world, IDLE, 10);
    expect(diver.state).toBe(BirdState.Diving);
    shoot(world, diver);
    expect(diver.alive).toBe(false);
    expect(world.score).toBe(SCORE_SMALL_BIRD_FORMATION + SCORE_SMALL_BIRD_DIVE);
  });

  it('keeps the high score', () => {
    const world = createWorld(1, 500);
    addScore(world, 300);
    expect(world.highScore).toBe(500);
    addScore(world, 300);
    expect(world.highScore).toBe(600);
  });

  it('gives an extra life at the first threshold, then at each multiple of the second', () => {
    const world = createWorld(1);
    addScore(world, EXTRA_LIFE_FIRST - 10);
    expect(world.lives).toBe(START_LIVES);
    addScore(world, 10);
    expect(world.lives).toBe(START_LIVES + 1);
    addScore(world, EXTRA_LIFE_EVERY - EXTRA_LIFE_FIRST - 10);
    expect(world.lives).toBe(START_LIVES + 1);
    addScore(world, 10);
    expect(world.lives).toBe(START_LIVES + 2);
    addScore(world, EXTRA_LIFE_EVERY);
    expect(world.lives).toBe(START_LIVES + 3);
    expect(world.score).toBe(2 * EXTRA_LIFE_EVERY);
  });
});
