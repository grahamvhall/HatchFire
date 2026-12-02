import {
  LARGE_BIRD_WING_HALF_H,
  LARGE_BIRD_WING_HALF_W,
  LARGE_BIRD_WING_OFFSET_X,
  SCORE_EGG,
  SCORE_LARGE_BIRD_WING,
  SHIELD_RADIUS,
  WING_REGROW_TIME,
} from '../../config/tuning';
import { clearBullets } from '../entities/bullet';
import { HitZone, largeBirdHitZone, type LargeBird } from '../entities/largeBird';
import { EventType } from '../events';
import { GameState } from '../stateMachine';
import type { World } from '../world';
import { setState } from '../world';
import { addScore, largeBirdScore, smallBirdScore } from './score';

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

function killLargeBird(world: World, bird: LargeBird): void {
  const points = largeBirdScore(bird);
  bird.alive = false;
  world.events.emit(EventType.LargeBirdKilled, bird.x, bird.y, points);
  addScore(world, points);
}

/**
 * Player bullets against eggs and large birds. One bullet destroys an egg.
 * Only a body hit kills a large bird. A wing hit removes that wing for
 * WING_REGROW_TIME and gives a small score.
 */
function collidePlayerBulletsWithHatchers(world: World): void {
  const bullets = world.playerBullets;
  const eggs = world.eggs;
  const largeBirds = world.largeBirds;
  for (let i = 0; i < bullets.length; i++) {
    const bullet = bullets[i]!;
    if (!bullet.alive) continue;

    for (let j = 0; j < eggs.length; j++) {
      const egg = eggs[j]!;
      if (!egg.alive) continue;
      if (
        !circleHitsRect(egg.x, egg.y, egg.radius, bullet.x, bullet.y, bullet.halfW, bullet.halfH)
      ) {
        continue;
      }
      egg.alive = false;
      bullet.alive = false;
      world.events.emit(EventType.EnemyKilled, egg.x, egg.y, SCORE_EGG);
      addScore(world, SCORE_EGG);
      break;
    }
    if (!bullet.alive) continue;

    for (let j = 0; j < largeBirds.length; j++) {
      const bird = largeBirds[j]!;
      if (!bird.alive) continue;
      const zone = largeBirdHitZone(bird, bullet.x, bullet.y, bullet.halfW, bullet.halfH);
      if (zone === HitZone.None) continue;
      bullet.alive = false;
      if (zone === HitZone.Body) {
        killLargeBird(world, bird);
      } else {
        const side = zone === HitZone.LeftWing ? -1 : 1;
        if (side < 0) bird.leftWingTimer = WING_REGROW_TIME;
        else bird.rightWingTimer = WING_REGROW_TIME;
        world.events.emit(
          EventType.WingHit,
          bird.x + side * LARGE_BIRD_WING_OFFSET_X,
          bird.y,
          SCORE_LARGE_BIRD_WING,
        );
        addScore(world, SCORE_LARGE_BIRD_WING);
      }
      break;
    }
  }
}

/** True if the ship circle (or the shield circle) touches the body or a wing of a large bird. */
function largeBirdTouchesCircle(bird: LargeBird, x: number, y: number, radius: number): boolean {
  if (circleHitsCircle(x, y, radius, bird.x, bird.y, bird.radius)) return true;
  const W = LARGE_BIRD_WING_HALF_W;
  const H = LARGE_BIRD_WING_HALF_H;
  if (
    bird.leftWingTimer <= 0 &&
    circleHitsRect(x, y, radius, bird.x - LARGE_BIRD_WING_OFFSET_X, bird.y, W, H)
  ) {
    return true;
  }
  return (
    bird.rightWingTimer <= 0 &&
    circleHitsRect(x, y, radius, bird.x + LARGE_BIRD_WING_OFFSET_X, bird.y, W, H)
  );
}

/** Player bullets against all enemies. One player bullet kills one small bird. */
export function collidePlayerBullets(world: World): void {
  collidePlayerBulletsWithHatchers(world);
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

  const largeBirds = world.largeBirds;
  for (let i = 0; i < largeBirds.length; i++) {
    const bird = largeBirds[i]!;
    if (bird.alive && largeBirdTouchesCircle(bird, player.x, player.y, SHIELD_RADIUS)) {
      killLargeBird(world, bird);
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

  // A large bird is not destroyed when it hits the ship.
  const largeBirds = world.largeBirds;
  for (let i = 0; i < largeBirds.length; i++) {
    const bird = largeBirds[i]!;
    if (bird.alive && largeBirdTouchesCircle(bird, player.x, player.y, player.radius)) {
      hitPlayer(world);
      return;
    }
  }
}
