import {
  ENEMY_BULLET_SPEED,
  ENEMY_FIRE_INTERVAL,
  ENEMY_FIRE_MIN_HEIGHT,
  PLAYER_Y,
  SIM_STEP,
} from '../../config/tuning';
import type { Bullet } from '../entities/bullet';
import { BirdState, type SmallBird } from '../entities/smallBird';
import { EventType } from '../events';
import type { World } from '../world';

function canFire(bird: SmallBird): boolean {
  return (
    bird.alive &&
    (bird.state === BirdState.InFormation || bird.state === BirdState.Diving) &&
    bird.y >= PLAYER_Y + ENEMY_FIRE_MIN_HEIGHT
  );
}

function freeBullet(pool: readonly Bullet[]): Bullet | null {
  for (let i = 0; i < pool.length; i++) {
    if (!pool[i]!.alive) return pool[i]!;
  }
  return null;
}

/**
 * At intervals, one random bird in the grid or in a dive drops a bullet.
 * The bullet pool has ENEMY_MAX_BULLETS bullets.
 */
export function fireEnemyBullets(world: World): void {
  world.enemyFireTimer -= SIM_STEP;
  if (world.enemyFireTimer > 0) return;

  const bullet = freeBullet(world.enemyBullets);
  if (!bullet) return;

  const birds = world.birds;
  let candidates = 0;
  for (let i = 0; i < birds.length; i++) {
    if (canFire(birds[i]!)) candidates++;
  }
  if (candidates === 0) return;

  let pick = world.rng.int(candidates);
  for (let i = 0; i < birds.length; i++) {
    const bird = birds[i]!;
    if (!canFire(bird)) continue;
    if (pick === 0) {
      bullet.alive = true;
      bullet.x = bird.x;
      bullet.y = bird.y - bird.radius;
      bullet.prevY = bullet.y;
      bullet.vx = 0;
      bullet.vy = -ENEMY_BULLET_SPEED;
      world.events.emit(EventType.EnemyFired, bullet.x, bullet.y);
      break;
    }
    pick--;
  }
  world.enemyFireTimer = ENEMY_FIRE_INTERVAL / world.difficulty;
}
