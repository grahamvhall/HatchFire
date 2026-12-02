/**
 * World state and the fixed-step update (design document, section 4).
 * Pure game logic: no three.js, no DOM, no browser API.
 */
import { difficultyFactor, STAGES, STAGES_PER_CYCLE } from '../config/stages';
import {
  DIVE_FIRST_DELAY,
  EGG_COUNT,
  ENEMY_BULLET_HALF_H,
  ENEMY_BULLET_HALF_W,
  ENEMY_FIRE_INTERVAL,
  ENEMY_MAX_BULLETS,
  EXTRA_LIFE_FIRST,
  GAME_OVER_LOCK_TIME,
  MAX_SMALL_BIRDS,
  PLAYER_BULLET_HALF_H,
  PLAYER_BULLET_HALF_W,
  PLAYER_DEATH_TIME,
  PLAYER_MAX_BULLETS,
  RESPAWN_INVULNERABLE,
  SIM_STEP,
  STAGE_CLEAR_TIME,
  STAGE_INTRO_TIME,
  START_LIVES,
} from '../config/tuning';
import type { Actions } from './actions';
import { clearBullets, createBulletPool, type Bullet } from './entities/bullet';
import { createEggPool, type Egg } from './entities/egg';
import { createFortress, type Fortress } from './entities/fortress';
import { createLargeBirdPool, type LargeBird } from './entities/largeBird';
import { createPlayer, resetPlayer, type Player } from './entities/player';
import { countAliveBirds, createSmallBirdPool, type SmallBird } from './entities/smallBird';
import { EventQueue, EventType } from './events';
import { Rng } from './rng';
import { GameState } from './stateMachine';
import { collidePlayer, collidePlayerBullets } from './systems/collision';
import { scheduleDives } from './systems/dive';
import { spawnEggs, updateEggs } from './systems/eggs';
import { updateShield } from './systems/shield';
import { fireEnemyBullets } from './systems/enemyFire';
import { firePlayerBullets } from './systems/fire';
import { spawnFormation, updateFormation } from './systems/formation';
import { collideFortress, spawnFortress, updateFortress } from './systems/fortress';
import { updateLargeBirds } from './systems/largeBirds';
import { moveEnemyBullets, movePlayer, movePlayerBullets } from './systems/movement';

export interface World {
  /** Number of steps since the start. */
  tick: number;
  /** Simulation time in seconds. */
  time: number;
  rng: Rng;
  events: EventQueue;

  state: GameState;
  /** Time in the current state. */
  stateTime: number;
  /** True if fire was held in the last step, to find the press. */
  fireHeld: boolean;
  shieldHeld: boolean;

  /** Index of the stage in the cycle (0 to 4). */
  stage: number;
  /** Number of completed cycles. */
  cycle: number;
  /** Stage number for the HUD. It starts at 1 and does not go back. */
  stageNumber: number;
  /** Difficulty multiplier for the current cycle. */
  difficulty: number;

  score: number;
  highScore: number;
  lives: number;
  nextExtraLife: number;

  player: Player;
  playerBullets: Bullet[];
  enemyBullets: Bullet[];
  birds: SmallBird[];
  eggs: Egg[];
  largeBirds: LargeBird[];
  /** Large bird speed of the current stage. */
  largeBirdSpeed: number;
  fortress: Fortress;

  /** Small-bird values of the current stage. */
  birdDiveSpeed: number;
  birdDiveInterval: number;
  birdMaxDivers: number;
  formationX: number;
  /** Height offset of the grid. It is zero except for the escort row of the fortress. */
  formationY: number;
  formationTime: number;
  diveTimer: number;
  enemyFireTimer: number;
}

export function createWorld(seed: number, highScore = 0): World {
  return {
    tick: 0,
    time: 0,
    rng: new Rng(seed),
    events: new EventQueue(),
    state: GameState.Title,
    stateTime: 0,
    fireHeld: false,
    shieldHeld: false,
    stage: 0,
    cycle: 0,
    stageNumber: 1,
    difficulty: 1,
    score: 0,
    highScore,
    lives: START_LIVES,
    nextExtraLife: EXTRA_LIFE_FIRST,
    player: createPlayer(),
    playerBullets: createBulletPool(PLAYER_MAX_BULLETS, PLAYER_BULLET_HALF_W, PLAYER_BULLET_HALF_H),
    enemyBullets: createBulletPool(ENEMY_MAX_BULLETS, ENEMY_BULLET_HALF_W, ENEMY_BULLET_HALF_H),
    birds: createSmallBirdPool(MAX_SMALL_BIRDS),
    eggs: createEggPool(EGG_COUNT),
    largeBirds: createLargeBirdPool(EGG_COUNT),
    largeBirdSpeed: 0,
    fortress: createFortress(),
    birdDiveSpeed: 0,
    birdDiveInterval: 1,
    birdMaxDivers: 0,
    formationX: 0,
    formationY: 0,
    formationTime: 0,
    diveTimer: 0,
    enemyFireTimer: 0,
  };
}

export function setState(world: World, state: GameState): void {
  world.state = state;
  world.stateTime = 0;
}

function clearEnemies(world: World): void {
  for (let i = 0; i < world.birds.length; i++) world.birds[i]!.alive = false;
  for (let i = 0; i < world.eggs.length; i++) world.eggs[i]!.alive = false;
  for (let i = 0; i < world.largeBirds.length; i++) world.largeBirds[i]!.alive = false;
  world.fortress.alive = false;
  clearBullets(world.enemyBullets);
}

/** Number of enemies that must be dead for a stage clear. */
export function countEnemies(world: World): number {
  let n = countAliveBirds(world.birds);
  for (let i = 0; i < world.eggs.length; i++) if (world.eggs[i]!.alive) n++;
  for (let i = 0; i < world.largeBirds.length; i++) if (world.largeBirds[i]!.alive) n++;
  if (world.fortress.alive) n++;
  return n;
}

function enterStageIntro(world: World): void {
  clearEnemies(world);
  world.difficulty = difficultyFactor(world.cycle);
  setState(world, GameState.StageIntro);
  world.events.emit(EventType.StageIntro, 0, 0, world.stageNumber);
}

/**
 * Start a new game from the title screen or the game over screen.
 * The debug menu and the tests can start at a later stage or cycle.
 */
export function startGame(world: World, stage = 0, cycle = 0): void {
  world.score = 0;
  world.lives = START_LIVES;
  world.nextExtraLife = EXTRA_LIFE_FIRST;
  world.stage = Math.max(0, Math.min(STAGES_PER_CYCLE - 1, Math.floor(stage)));
  world.cycle = Math.max(0, Math.floor(cycle));
  world.stageNumber = world.cycle * STAGES_PER_CYCLE + world.stage + 1;
  clearBullets(world.playerBullets);
  resetPlayer(world.player, 0);
  world.shieldHeld = true;
  world.events.emit(EventType.GameStarted);
  enterStageIntro(world);
}

/** Stop the game and go back to the title screen (Quit in the pause menu). */
export function quitToTitle(world: World): void {
  clearEnemies(world);
  clearBullets(world.playerBullets);
  world.player.alive = false;
  setState(world, GameState.Title);
}

/** Put the enemies of the current stage on the playfield. */
function spawnStage(world: World): void {
  const def = STAGES[world.stage]!;
  if (def.kind === 'smallBirds') {
    world.birdDiveSpeed = def.diveSpeed;
    world.birdDiveInterval = def.diveInterval;
    world.birdMaxDivers = def.maxDivers;
    world.diveTimer = DIVE_FIRST_DELAY;
    world.enemyFireTimer = DIVE_FIRST_DELAY + ENEMY_FIRE_INTERVAL / 2;
    spawnFormation(world, def.rows);
  } else if (def.kind === 'eggs') {
    world.largeBirdSpeed = def.largeBirdSpeed;
    world.enemyFireTimer = ENEMY_FIRE_INTERVAL;
    spawnEggs(world, def.hatchTimeMin, def.hatchTimeMax);
  } else {
    world.birdDiveSpeed = def.diveSpeed;
    world.birdDiveInterval = def.diveInterval;
    world.birdMaxDivers = def.maxDivers;
    world.diveTimer = DIVE_FIRST_DELAY * 2;
    world.enemyFireTimer = DIVE_FIRST_DELAY * 2;
    spawnFortress(world);
  }
}

function nextStage(world: World): void {
  world.stageNumber++;
  world.stage++;
  if (world.stage >= STAGES_PER_CYCLE) {
    world.stage = 0;
    world.cycle++;
  }
  enterStageIntro(world);
}

/**
 * The fortress came down to the ship height: the player loses a life, and
 * the fortress moves back up. The shield does not stop the fortress.
 */
function fortressReachedShip(world: World): void {
  const player = world.player;
  if (!player.alive || world.state !== GameState.Playing) return;
  player.alive = false;
  world.lives--;
  clearBullets(world.enemyBullets);
  world.events.emit(EventType.PlayerHit, player.x, player.y);
  setState(world, GameState.PlayerDeath);
}

function stepPlayer(world: World, actions: Actions): void {
  movePlayerBullets(world);
  updateShield(world, actions);
  movePlayer(world, actions);
  firePlayerBullets(world, actions);
}

/** Enemies move in all states in which they are visible. They attack only during Playing. */
function stepEnemies(world: World, attack: boolean): void {
  moveEnemyBullets(world);
  if (updateFortress(world, attack)) fortressReachedShip(world);
  updateFormation(world);
  updateEggs(world);
  updateLargeBirds(world);
  if (attack) {
    scheduleDives(world);
    fireEnemyBullets(world);
  }
}

/** Advance the world by one fixed step of SIM_STEP seconds. */
export function stepWorld(world: World, actions: Actions): void {
  const firePressed = actions.fire && !world.fireHeld;
  world.fireHeld = actions.fire;
  world.stateTime += SIM_STEP;
  // In states with no ship in play, a held shield control is not a new press later.
  if (!world.player.alive) world.shieldHeld = actions.shield;

  switch (world.state) {
    case GameState.Title:
      if (firePressed) startGame(world);
      break;

    case GameState.StageIntro:
      stepPlayer(world, actions);
      if (world.stateTime >= STAGE_INTRO_TIME) {
        spawnStage(world);
        setState(world, GameState.Playing);
      }
      break;

    case GameState.Playing:
      stepPlayer(world, actions);
      stepEnemies(world, true);
      collidePlayerBullets(world);
      collideFortress(world);
      collidePlayer(world);
      // A hit in this step has priority: the stage clear comes after the ship appears again.
      if (world.state === GameState.Playing && countEnemies(world) === 0) {
        world.events.emit(EventType.StageCleared);
        setState(world, GameState.StageClear);
      }
      break;

    case GameState.PlayerDeath:
      movePlayerBullets(world);
      world.player.prevX = world.player.x;
      stepEnemies(world, false);
      collidePlayerBullets(world);
      collideFortress(world);
      if (world.stateTime >= PLAYER_DEATH_TIME) {
        if (world.lives > 0) {
          resetPlayer(world.player, RESPAWN_INVULNERABLE);
          world.events.emit(EventType.PlayerRespawned, world.player.x, world.player.y);
          setState(world, GameState.Playing);
        } else {
          world.events.emit(EventType.GameOver);
          setState(world, GameState.GameOver);
        }
      }
      break;

    case GameState.StageClear:
      stepPlayer(world, actions);
      moveEnemyBullets(world);
      if (world.stateTime >= STAGE_CLEAR_TIME) nextStage(world);
      break;

    case GameState.GameOver:
      movePlayerBullets(world);
      stepEnemies(world, false);
      if (firePressed && world.stateTime >= GAME_OVER_LOCK_TIME) startGame(world);
      break;
  }

  world.tick++;
  world.time = world.tick * SIM_STEP;
}
