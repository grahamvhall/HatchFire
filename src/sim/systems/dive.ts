import {
  DIVE_EXIT_X,
  DIVE_PASS_HEIGHT,
  DIVE_PEEL_X,
  DIVE_PEEL_Y,
  DIVE_SWING_X,
  PLAYER_Y,
  PLAYFIELD_H,
  PLAYFIELD_W,
  SIM_STEP,
} from '../../config/tuning';
import { BirdState, type SmallBird } from '../entities/smallBird';
import { EventType } from '../events';
import type { World } from '../world';

/**
 * Start a dive at the ship along a curved path with five control points:
 *
 *   0. the position of the bird in the grid
 *   1. a short move up and to the side, away from the ship
 *   2. the widest point of the curve, half-way down
 *   3. the position of the ship at the time the dive starts
 *   4. a point below the bottom edge, on the other side of the ship
 *
 * The bird goes away from the ship first and then curves back across it.
 */
export function startDive(world: World, bird: SmallBird): void {
  const limit = PLAYFIELD_W / 2 - bird.radius;
  const clampX = (x: number): number => Math.max(-limit, Math.min(limit, x));
  const targetX = world.player.x;
  // Direction of the first move: away from the ship. A bird above the ship uses its grid side.
  let dir = Math.sign(bird.x - targetX);
  if (dir === 0) dir = bird.slotX >= 0 ? 1 : -1;
  const passY = PLAYER_Y + DIVE_PASS_HEIGHT;

  bird.pathX[0] = bird.x;
  bird.pathY[0] = bird.y;
  bird.pathX[1] = clampX(bird.x + dir * DIVE_PEEL_X);
  bird.pathY[1] = bird.y + DIVE_PEEL_Y;
  bird.pathX[2] = clampX(bird.x + dir * DIVE_SWING_X);
  bird.pathY[2] = (bird.y + passY) / 2;
  bird.pathX[3] = targetX;
  bird.pathY[3] = passY;
  bird.pathX[4] = clampX(targetX - dir * DIVE_EXIT_X);
  bird.pathY[4] = -PLAYFIELD_H / 2 - bird.radius - 1;
  bird.pathT = 0;
  bird.state = BirdState.Diving;
  world.events.emit(EventType.DiveStarted, bird.x, bird.y);
}

/** At intervals, one bird leaves the grid and dives, up to the maximum number of divers. */
export function scheduleDives(world: World): void {
  world.diveTimer -= SIM_STEP;
  if (world.diveTimer > 0) return;

  const birds = world.birds;
  let divers = 0;
  let candidates = 0;
  for (let i = 0; i < birds.length; i++) {
    const bird = birds[i]!;
    if (!bird.alive) continue;
    if (bird.state === BirdState.Diving) divers++;
    else if (bird.state === BirdState.InFormation) candidates++;
  }
  // If no dive is possible now, the timer stays at zero and the next step tries again.
  if (divers >= world.birdMaxDivers || candidates === 0) return;

  let pick = world.rng.int(candidates);
  for (let i = 0; i < birds.length; i++) {
    const bird = birds[i]!;
    if (!bird.alive || bird.state !== BirdState.InFormation) continue;
    if (pick === 0) {
      startDive(world, bird);
      break;
    }
    pick--;
  }
  world.diveTimer = world.birdDiveInterval / world.difficulty;
}
