/**
 * World state and the fixed-step update (design document, section 4).
 * Pure game logic: no three.js, no DOM, no browser API.
 */
import {
  PLAYER_BULLET_HALF_H,
  PLAYER_BULLET_HALF_W,
  PLAYER_MAX_BULLETS,
  SIM_STEP,
} from '../config/tuning';
import type { Actions } from './actions';
import { createBulletPool, type Bullet } from './entities/bullet';
import { createPlayer, type Player } from './entities/player';
import { EventQueue } from './events';
import { Rng } from './rng';
import { firePlayerBullets } from './systems/fire';
import { movePlayer, movePlayerBullets } from './systems/movement';

export interface World {
  /** Number of steps since the start. */
  tick: number;
  /** Simulation time in seconds. */
  time: number;
  rng: Rng;
  events: EventQueue;
  player: Player;
  playerBullets: Bullet[];
}

export function createWorld(seed: number): World {
  return {
    tick: 0,
    time: 0,
    rng: new Rng(seed),
    events: new EventQueue(),
    player: createPlayer(),
    playerBullets: createBulletPool(PLAYER_MAX_BULLETS, PLAYER_BULLET_HALF_W, PLAYER_BULLET_HALF_H),
  };
}

/** Advance the world by one fixed step of SIM_STEP seconds. */
export function stepWorld(world: World, actions: Actions): void {
  movePlayerBullets(world);
  movePlayer(world, actions);
  firePlayerBullets(world, actions);
  world.tick++;
  world.time = world.tick * SIM_STEP;
}
