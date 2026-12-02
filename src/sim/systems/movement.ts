import { PLAYER_SPEED, PLAYFIELD_H, PLAYFIELD_W, SIM_STEP } from '../../config/tuning';
import type { Actions } from '../actions';
import type { World } from '../world';

/** The ship moves left and right only and cannot leave the playfield. */
export function movePlayer(world: World, actions: Actions): void {
  const player = world.player;
  player.prevX = player.x;
  if (!player.alive) {
    player.vx = 0;
    return;
  }
  if (player.invulnerable > 0) player.invulnerable -= SIM_STEP;

  // While the shield is on, the ship cannot move.
  const axis = player.shieldTime > 0 ? 0 : Math.max(-1, Math.min(1, actions.moveAxis));
  const limit = PLAYFIELD_W / 2 - player.radius;
  const x = Math.max(-limit, Math.min(limit, player.x + axis * PLAYER_SPEED * SIM_STEP));
  player.vx = (x - player.x) / SIM_STEP;
  player.x = x;
}

/** Player bullets move up and are removed above the playfield. */
export function movePlayerBullets(world: World): void {
  const top = PLAYFIELD_H / 2;
  const bullets = world.playerBullets;
  for (let i = 0; i < bullets.length; i++) {
    const bullet = bullets[i]!;
    if (!bullet.alive) continue;
    bullet.prevY = bullet.y;
    bullet.x += bullet.vx * SIM_STEP;
    bullet.y += bullet.vy * SIM_STEP;
    if (bullet.y - bullet.halfH > top) bullet.alive = false;
  }
}

/** Enemy bullets move down and are removed below the playfield. */
export function moveEnemyBullets(world: World): void {
  const bottom = -PLAYFIELD_H / 2;
  const bullets = world.enemyBullets;
  for (let i = 0; i < bullets.length; i++) {
    const bullet = bullets[i]!;
    if (!bullet.alive) continue;
    bullet.prevY = bullet.y;
    bullet.x += bullet.vx * SIM_STEP;
    bullet.y += bullet.vy * SIM_STEP;
    if (bullet.y + bullet.halfH < bottom) bullet.alive = false;
  }
}
