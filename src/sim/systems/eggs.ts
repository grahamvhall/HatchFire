import {
  BIRD_TOP_MARGIN,
  EGG_COUNT,
  EGG_CRACK_TIME,
  EGG_DESCENT_SPEED,
  EGG_DRIFT_SPEED,
  EGG_ENTER_SPEED,
  EGG_FLOOR_Y,
  EGG_START_Y_MAX,
  EGG_START_Y_MIN,
  EGG_SWAY_AMPLITUDE,
  EGG_SWAY_PERIOD,
  PLAYFIELD_H,
  PLAYFIELD_W,
  SIM_STEP,
} from '../../config/tuning';
import { EggState } from '../entities/egg';
import { EventType } from '../events';
import type { World } from '../world';
import { spawnLargeBird } from './largeBirds';

/** Put the eggs above the playfield. Each egg has its own height, direction and hatch time. */
export function spawnEggs(world: World, hatchMin: number, hatchMax: number): void {
  const eggs = world.eggs;
  const count = Math.min(EGG_COUNT, eggs.length);
  const top = PLAYFIELD_H / 2 + BIRD_TOP_MARGIN;
  for (let i = 0; i < eggs.length; i++) {
    const egg = eggs[i]!;
    egg.alive = i < count;
    if (!egg.alive) continue;
    egg.state = EggState.Swaying;
    egg.dir = i % 2 === 0 ? 1 : -1;
    egg.x = egg.prevX = ((i + 0.5) / count - 0.5) * PLAYFIELD_W;
    // The eggs come in at different times: each one starts higher than the one before.
    egg.baseY = top + i * 1.5;
    egg.y = egg.prevY = egg.baseY;
    egg.startY = world.rng.range(EGG_START_Y_MIN, EGG_START_Y_MAX);
    egg.swayPhase = world.rng.range(0, Math.PI * 2);
    // The hatch time decreases with the difficulty.
    egg.hatchTimer = world.rng.range(hatchMin, hatchMax) / world.difficulty;
    egg.vx = 0;
    egg.vy = 0;
  }
}

/**
 * Eggs move across the playfield on a sine path with a slow descent, and
 * wrap at the sides. After its hatch time, an egg becomes a large bird.
 */
export function updateEggs(world: World): void {
  const eggs = world.eggs;
  const wrap = PLAYFIELD_W / 2 + eggs[0]!.radius;
  for (let i = 0; i < eggs.length; i++) {
    const egg = eggs[i]!;
    if (!egg.alive) continue;
    egg.prevX = egg.x;
    egg.prevY = egg.y;

    if (egg.baseY > egg.startY) {
      egg.baseY = Math.max(egg.startY, egg.baseY - EGG_ENTER_SPEED * SIM_STEP);
      // After the entry, the egg starts its slow descent from this height.
      if (egg.baseY === egg.startY) egg.startY = Infinity;
    } else if (egg.baseY > EGG_FLOOR_Y) {
      egg.baseY = Math.max(EGG_FLOOR_Y, egg.baseY - EGG_DESCENT_SPEED * SIM_STEP);
    }

    egg.swayPhase += (SIM_STEP * 2 * Math.PI) / EGG_SWAY_PERIOD;
    egg.x += egg.dir * EGG_DRIFT_SPEED * world.difficulty * SIM_STEP;
    egg.y = egg.baseY + EGG_SWAY_AMPLITUDE * Math.sin(egg.swayPhase);
    if (egg.x > wrap) {
      egg.x -= 2 * wrap;
      egg.prevX = egg.x;
    } else if (egg.x < -wrap) {
      egg.x += 2 * wrap;
      egg.prevX = egg.x;
    }
    egg.vx = (egg.x - egg.prevX) / SIM_STEP;
    egg.vy = (egg.y - egg.prevY) / SIM_STEP;

    // The hatch timer starts when the egg is on the playfield.
    if (egg.y > PLAYFIELD_H / 2) continue;
    egg.hatchTimer -= SIM_STEP;
    if (egg.hatchTimer <= 0) {
      egg.alive = false;
      spawnLargeBird(world, egg.x, egg.y);
      world.events.emit(EventType.EggHatched, egg.x, egg.y);
    } else if (egg.hatchTimer <= EGG_CRACK_TIME) {
      egg.state = EggState.Cracking;
    }
  }
}
