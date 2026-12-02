import {
  EXTRA_LIFE_EVERY,
  EXTRA_LIFE_FIRST,
  SCORE_LARGE_BIRD_BODY,
  SCORE_LARGE_BIRD_SWOOP,
  SCORE_SMALL_BIRD_DIVE,
  SCORE_SMALL_BIRD_FORMATION,
} from '../../config/tuning';
import { LargeBirdState, type LargeBird } from '../entities/largeBird';
import { BirdState, type SmallBird } from '../entities/smallBird';
import { EventType } from '../events';
import type { World } from '../world';

/** A bird in a dive gives more than a bird in formation. */
export function smallBirdScore(bird: SmallBird): number {
  return bird.state === BirdState.Diving ? SCORE_SMALL_BIRD_DIVE : SCORE_SMALL_BIRD_FORMATION;
}

/** A body hit during a swoop gives more than a body hit during a climb. */
export function largeBirdScore(bird: LargeBird): number {
  return bird.state === LargeBirdState.Swooping ? SCORE_LARGE_BIRD_SWOOP : SCORE_LARGE_BIRD_BODY;
}

/**
 * Add points. An extra life is given at EXTRA_LIFE_FIRST, then at each
 * multiple of EXTRA_LIFE_EVERY.
 */
export function addScore(world: World, points: number): void {
  world.score += points;
  if (world.score > world.highScore) world.highScore = world.score;
  while (world.score >= world.nextExtraLife) {
    world.lives++;
    world.events.emit(EventType.ExtraLife);
    world.nextExtraLife =
      world.nextExtraLife === EXTRA_LIFE_FIRST
        ? EXTRA_LIFE_EVERY
        : world.nextExtraLife + EXTRA_LIFE_EVERY;
  }
}
