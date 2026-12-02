import {
  BIRD_ENTER_STAGGER,
  BIRD_ENTER_TIME,
  BIRD_RETURN_TIME,
  BIRD_TOP_MARGIN,
  FORMATION_SPACING_X,
  FORMATION_SPACING_Y,
  FORMATION_SWAY_AMPLITUDE,
  FORMATION_SWAY_PERIOD,
  FORMATION_TOP_Y,
  PLAYFIELD_H,
  PLAYFIELD_W,
  SIM_STEP,
  SMALL_BIRD_RADIUS,
} from '../../config/tuning';
import { BirdState, type SmallBird } from '../entities/smallBird';
import { advancePath, bezier2, pathValue, smoothstep } from '../paths';
import type { World } from '../world';

const TOP_Y = PLAYFIELD_H / 2 + BIRD_TOP_MARGIN;

/**
 * Put a formation of small birds above the playfield. Each row is centred,
 * so rows with different counts are staggered. The birds enter one after the
 * other, from the left side and the right side in turn.
 */
export function spawnFormation(world: World, rows: readonly number[]): void {
  const birds = world.birds;
  for (let i = 0; i < birds.length; i++) birds[i]!.alive = false;

  world.formationTime = 0;
  world.formationX = 0;
  world.formationY = 0;

  let index = 0;
  for (let row = 0; row < rows.length; row++) {
    const count = rows[row]!;
    for (let col = 0; col < count && index < birds.length; col++) {
      const bird = birds[index]!;
      const side = index % 2 === 0 ? -1 : 1;
      bird.alive = true;
      bird.state = BirdState.Entering;
      bird.slotX = (col - (count - 1) / 2) * FORMATION_SPACING_X;
      bird.slotY = FORMATION_TOP_Y - row * FORMATION_SPACING_Y;
      // The bird starts above one side, sweeps across the centre, then goes up to its position.
      bird.startX = side * (PLAYFIELD_W / 2 - 2);
      bird.startY = TOP_Y;
      bird.ctrlX = -side * (PLAYFIELD_W / 2 - 3);
      bird.ctrlY = bird.slotY - 9;
      bird.glideDelay = index * BIRD_ENTER_STAGGER;
      bird.glideT = 0;
      bird.glideDuration = BIRD_ENTER_TIME;
      bird.x = bird.prevX = bird.startX;
      bird.y = bird.prevY = bird.startY;
      bird.vx = 0;
      bird.vy = 0;
      index++;
    }
  }
}

/** A bird that passed the bottom edge appears above the top edge and flies to its position. */
function startReturn(world: World, bird: SmallBird): void {
  bird.state = BirdState.Returning;
  bird.startX = world.formationX + bird.slotX;
  bird.startY = TOP_Y;
  bird.ctrlX = bird.startX;
  bird.ctrlY = (bird.startY + world.formationY + bird.slotY) / 2;
  bird.glideDelay = 0;
  bird.glideT = 0;
  bird.glideDuration = BIRD_RETURN_TIME;
  // No interpolation across the jump from the bottom to the top.
  bird.x = bird.prevX = bird.startX;
  bird.y = bird.prevY = bird.startY;
}

/**
 * Bring one dead bird of the first `count` grid positions back from the top
 * edge. The fortress stage uses this to replace its escort birds.
 */
export function respawnEscort(world: World, count: number): void {
  for (let i = 0; i < count && i < world.birds.length; i++) {
    const bird = world.birds[i]!;
    if (bird.alive) continue;
    bird.alive = true;
    bird.vx = 0;
    bird.vy = 0;
    startReturn(world, bird);
    bird.state = BirdState.Entering;
    return;
  }
}

/** Move the grid from side to side and move each bird by its state. */
export function updateFormation(world: World): void {
  world.formationTime += SIM_STEP;
  world.formationX =
    FORMATION_SWAY_AMPLITUDE *
    Math.sin((world.formationTime * 2 * Math.PI) / FORMATION_SWAY_PERIOD);

  const bottom = -PLAYFIELD_H / 2;
  const birds = world.birds;
  const sideLimit = PLAYFIELD_W / 2 - SMALL_BIRD_RADIUS;
  for (let i = 0; i < birds.length; i++) {
    const bird = birds[i]!;
    if (!bird.alive) continue;
    bird.prevX = bird.x;
    bird.prevY = bird.y;
    const slotX = world.formationX + bird.slotX;
    const slotY = world.formationY + bird.slotY;

    switch (bird.state) {
      case BirdState.InFormation:
        bird.x = slotX;
        bird.y = slotY;
        break;

      case BirdState.Entering:
      case BirdState.Returning: {
        if (bird.glideDelay > 0) {
          bird.glideDelay -= SIM_STEP;
          break;
        }
        bird.glideT += SIM_STEP / bird.glideDuration;
        const u = smoothstep(bird.glideT);
        bird.x = bezier2(bird.startX, bird.ctrlX, slotX, u);
        bird.y = bezier2(bird.startY, bird.ctrlY, slotY, u);
        if (bird.glideT >= 1) bird.state = BirdState.InFormation;
        break;
      }

      case BirdState.Diving: {
        const speed = world.birdDiveSpeed * world.difficulty;
        bird.pathT = advancePath(bird.pathX, bird.pathY, bird.pathT, speed * SIM_STEP);
        // The spline can go a small distance past its control points: keep the bird inside.
        bird.x = Math.max(-sideLimit, Math.min(sideLimit, pathValue(bird.pathX, bird.pathT)));
        bird.y = pathValue(bird.pathY, bird.pathT);
        if (bird.pathT >= bird.pathX.length - 1 || bird.y + bird.radius < bottom) {
          startReturn(world, bird);
        }
        break;
      }
    }

    bird.vx = (bird.x - bird.prevX) / SIM_STEP;
    bird.vy = (bird.y - bird.prevY) / SIM_STEP;
  }
}
