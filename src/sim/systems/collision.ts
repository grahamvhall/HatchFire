import { SHIELD_RADIUS } from '../../config/tuning';
import { clearBullets } from '../entities/bullet';
import { EventType } from '../events';
import { GameState } from '../stateMachine';
import type { World } from '../world';
import { setState } from '../world';
import { addScore, smallBirdScore } from './score';

/** Circle against an axis-aligned rectangle with centre (rx, ry) and half-sizes (hw, hh). */
export function circleHitsRect(
  cx: number,
  cy: number,
  radius: number,
  rx: number,
  ry: number,
  hw: number,
  hh: number,
): boolean {
  const dx = Math.max(Math.abs(cx - rx) - hw, 0);
  const dy = Math.max(Math.abs(cy - ry) - hh, 0);
  return dx * dx + dy * dy <= radius * radius;
}

export function circleHitsCircle(
  ax: number,
  ay: number,
  ar: number,
  bx: number,
  by: number,
  br: number,
): boolean {
  const dx = ax - bx;
  const dy = ay - by;
  const r = ar + br;
  return dx * dx + dy * dy <= r * r;
}

/** One player bullet kills one small bird. */
export function collidePlayerBullets(world: World): void {
  const bullets = world.playerBullets;
  const birds = world.birds;
  for (let i = 0; i < bullets.length; i++) {
    const bullet = bullets[i]!;
    if (!bullet.alive) continue;
    for (let j = 0; j < birds.length; j++) {
      const bird = birds[j]!;
      if (!bird.alive) continue;
      if (
        !circleHitsRect(bird.x, bird.y, bird.radius, bullet.x, bullet.y, bullet.halfW, bullet.halfH)
      ) {
        continue;
      }
      const points = smallBirdScore(bird);
      bird.alive = false;
      bullet.alive = false;
      world.events.emit(EventType.EnemyKilled, bird.x, bird.y, points);
      addScore(world, points);
      break;
    }
  }
}

/** One hit destroys the ship. Enemy bullets on the screen are removed. */
function hitPlayer(world: World): void {
  const player = world.player;
  player.alive = false;
  world.lives--;
  clearBullets(world.enemyBullets);
  world.events.emit(EventType.PlayerHit, player.x, player.y);
  setState(world, GameState.PlayerDeath);
}

/** While the shield is on, enemies and bullets that touch it are destroyed. */
function collideShield(world: World): void {
  const player = world.player;

  const bullets = world.enemyBullets;
  for (let i = 0; i < bullets.length; i++) {
    const bullet = bullets[i]!;
    if (!bullet.alive) continue;
    if (
      circleHitsRect(
        player.x,
        player.y,
        SHIELD_RADIUS,
        bullet.x,
        bullet.y,
        bullet.halfW,
        bullet.halfH,
      )
    ) {
      bullet.alive = false;
      world.events.emit(EventType.ShieldBlock, bullet.x, bullet.y);
    }
  }

  const birds = world.birds;
  for (let i = 0; i < birds.length; i++) {
    const bird = birds[i]!;
    if (!bird.alive) continue;
    if (circleHitsCircle(player.x, player.y, SHIELD_RADIUS, bird.x, bird.y, bird.radius)) {
      const points = smallBirdScore(bird);
      bird.alive = false;
      world.events.emit(EventType.EnemyKilled, bird.x, bird.y, points);
      addScore(world, points);
    }
  }
}

/** Enemy bullets and small birds against the ship. */
export function collidePlayer(world: World): void {
  const player = world.player;
  if (!player.alive) return;
  if (player.shieldTime > 0) {
    collideShield(world);
    return;
  }
  if (player.invulnerable > 0) return;

  const bullets = world.enemyBullets;
  for (let i = 0; i < bullets.length; i++) {
    const bullet = bullets[i]!;
    if (!bullet.alive) continue;
    if (
      circleHitsRect(
        player.x,
        player.y,
        player.radius,
        bullet.x,
        bullet.y,
        bullet.halfW,
        bullet.halfH,
      )
    ) {
      hitPlayer(world);
      return;
    }
  }

  const birds = world.birds;
  for (let i = 0; i < birds.length; i++) {
    const bird = birds[i]!;
    if (!bird.alive) continue;
    if (circleHitsCircle(player.x, player.y, player.radius, bird.x, bird.y, bird.radius)) {
      // The bird is destroyed with the ship. It gives no points.
      bird.alive = false;
      world.events.emit(EventType.EnemyKilled, bird.x, bird.y, 0);
      hitPlayer(world);
      return;
    }
  }
}
