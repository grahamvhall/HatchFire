import {
  LARGE_BIRD_SIDE_FACTOR,
  LARGE_BIRD_SWOOP_CLEARANCE,
  LARGE_BIRD_TOP_MAX,
  LARGE_BIRD_TOP_MIN,
  LARGE_BIRD_VERTICAL_FACTOR,
  LARGE_BIRD_WING_HALF_W,
  LARGE_BIRD_WING_OFFSET_X,
  PLAYER_Y,
  PLAYFIELD_W,
  SIM_STEP,
} from '../../config/tuning';
import { LargeBirdState } from '../entities/largeBird';
import type { World } from '../world';

const SWOOP_BOTTOM_Y = PLAYER_Y + LARGE_BIRD_SWOOP_CLEARANCE;

/** A large bird appears at the position of an egg and starts its first swoop. */
export function spawnLargeBird(world: World, x: number, y: number): void {
  const birds = world.largeBirds;
  for (let i = 0; i < birds.length; i++) {
    const bird = birds[i]!;
    if (bird.alive) continue;
    bird.alive = true;
    bird.x = bird.prevX = x;
    bird.y = bird.prevY = y;
    bird.vx = 0;
    bird.vy = 0;
    bird.state = LargeBirdState.Swooping;
    bird.dir = world.player.x >= x ? 1 : -1;
    bird.fromY = y;
    bird.toY = SWOOP_BOTTOM_Y;
    bird.segT = 0;
    bird.leftWingTimer = 0;
    bird.rightWingTimer = 0;
    return;
  }
}

/**
 * A large bird flies in wide swoops that reach down to the ship height, then
 * climbs to a random height. A bird with a missing wing turns to the side of
 * that wing. The wing grows back after WING_REGROW_TIME.
 */
export function updateLargeBirds(world: World): void {
  const birds = world.largeBirds;
  const speed = world.largeBirdSpeed * world.difficulty;
  // The wings stay inside the playfield.
  const limit = PLAYFIELD_W / 2 - LARGE_BIRD_WING_OFFSET_X - LARGE_BIRD_WING_HALF_W;

  for (let i = 0; i < birds.length; i++) {
    const bird = birds[i]!;
    if (!bird.alive) continue;
    bird.prevX = bird.x;
    bird.prevY = bird.y;

    if (bird.leftWingTimer > 0) bird.leftWingTimer = Math.max(0, bird.leftWingTimer - SIM_STEP);
    if (bird.rightWingTimer > 0) bird.rightWingTimer = Math.max(0, bird.rightWingTimer - SIM_STEP);
    const leftGone = bird.leftWingTimer > 0;
    const rightGone = bird.rightWingTimer > 0;
    if (leftGone && !rightGone) bird.dir = -1;
    else if (rightGone && !leftGone) bird.dir = 1;

    bird.x += bird.dir * speed * LARGE_BIRD_SIDE_FACTOR * SIM_STEP;
    if (bird.x > limit) {
      bird.x = limit;
      // A bird with one wing cannot turn away from the side of the missing wing.
      if (leftGone === rightGone) bird.dir = -1;
    } else if (bird.x < -limit) {
      bird.x = -limit;
      if (leftGone === rightGone) bird.dir = 1;
    }

    // Up and down: a smooth move from fromY to toY.
    const distance = Math.max(1, Math.abs(bird.toY - bird.fromY));
    bird.segT += (speed * LARGE_BIRD_VERTICAL_FACTOR * SIM_STEP) / distance;
    if (bird.segT >= 1) {
      bird.y = bird.toY;
      bird.fromY = bird.toY;
      bird.segT = 0;
      if (bird.state === LargeBirdState.Swooping) {
        bird.state = LargeBirdState.Climbing;
        bird.toY = world.rng.range(LARGE_BIRD_TOP_MIN, LARGE_BIRD_TOP_MAX);
      } else {
        bird.state = LargeBirdState.Swooping;
        bird.toY = SWOOP_BOTTOM_Y;
      }
    } else {
      const ease = 0.5 - 0.5 * Math.cos(Math.PI * bird.segT);
      bird.y = bird.fromY + (bird.toY - bird.fromY) * ease;
    }

    bird.vx = (bird.x - bird.prevX) / SIM_STEP;
    bird.vy = (bird.y - bird.prevY) / SIM_STEP;
  }
}
