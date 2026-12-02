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

const MIN_FIRE_Y = PLAYER_Y + ENEMY_FIRE_MIN_HEIGHT;

function smallBirdCanFire(bird: SmallBird): boolean {
  return (
    bird.alive &&
    (bird.state === BirdState.InFormation || bird.state === BirdState.Diving) &&
    bird.y >= MIN_FIRE_Y
  );
}

export function freeBullet(pool: readonly Bullet[]): Bullet | null {
  for (let i = 0; i < pool.length; i++) {
    if (!pool[i]!.alive) return pool[i]!;
  }
  return null;
}

/** Drop an enemy bullet straight down from a point. */
export function dropBullet(world: World, bullet: Bullet, x: number, y: number): void {
  bullet.alive = true;
  bullet.x = x;
  bullet.y = y;
  bullet.prevY = y;
  bullet.vx = 0;
  bullet.vy = -ENEMY_BULLET_SPEED;
  world.events.emit(EventType.EnemyFired, x, y);
}

/**
 * At intervals, one random enemy drops a bullet: a small bird in the grid or
 * in a dive, or a large bird. The bullet pool has ENEMY_MAX_BULLETS bullets.
 */
export function fireEnemyBullets(world: World): void {
  world.enemyFireTimer -= SIM_STEP;
  if (world.enemyFireTimer > 0) return;

  const bullet = freeBullet(world.enemyBullets);
  if (!bullet) return;

  const birds = world.birds;
  const largeBirds = world.largeBirds;
  let candidates = 0;
  for (let i = 0; i < birds.length; i++) {
    if (smallBirdCanFire(birds[i]!)) candidates++;
  }
  for (let i = 0; i < largeBirds.length; i++) {
    if (largeBirds[i]!.alive && largeBirds[i]!.y >= MIN_FIRE_Y) candidates++;
  }
  if (candidates === 0) return;

  let pick = world.rng.int(candidates);
  let fired = false;
  for (let i = 0; i < birds.length && !fired; i++) {
    const bird = birds[i]!;
    if (!smallBirdCanFire(bird)) continue;
    if (pick === 0) {
      dropBullet(world, bullet, bird.x, bird.y - bird.radius);
      fired = true;
    }
    pick--;
  }
  for (let i = 0; i < largeBirds.length && !fired; i++) {
    const bird = largeBirds[i]!;
    if (!bird.alive || bird.y < MIN_FIRE_Y) continue;
    if (pick === 0) {
      dropBullet(world, bullet, bird.x, bird.y - bird.radius);
      fired = true;
    }
    pick--;
  }
  world.enemyFireTimer = ENEMY_FIRE_INTERVAL / world.difficulty;
}
