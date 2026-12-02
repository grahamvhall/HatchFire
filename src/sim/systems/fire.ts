import {
  PLAYER_BULLET_SPAWN_OFFSET,
  PLAYER_BULLET_SPEED,
  PLAYER_FIRE_INTERVAL,
  SIM_STEP,
} from '../../config/tuning';
import type { Actions } from '../actions';
import { EventType } from '../events';
import type { World } from '../world';

/**
 * The ship fires up while fire is held. The bullet pool has
 * PLAYER_MAX_BULLETS bullets, so a shot is possible only when one is free.
 */
export function firePlayerBullets(world: World, actions: Actions): void {
  const player = world.player;
  if (player.fireCooldown > 0) player.fireCooldown -= SIM_STEP;
  // While the shield is on, the ship cannot fire.
  if (!actions.fire || !player.alive || player.fireCooldown > 0 || player.shieldTime > 0) return;

  const bullets = world.playerBullets;
  for (let i = 0; i < bullets.length; i++) {
    const bullet = bullets[i]!;
    if (bullet.alive) continue;
    bullet.alive = true;
    bullet.x = player.x;
    bullet.y = player.y + PLAYER_BULLET_SPAWN_OFFSET;
    bullet.prevY = bullet.y;
    bullet.vx = 0;
    bullet.vy = PLAYER_BULLET_SPEED;
    player.fireCooldown = PLAYER_FIRE_INTERVAL;
    world.events.emit(EventType.PlayerFired, bullet.x, bullet.y);
    return;
  }
}
