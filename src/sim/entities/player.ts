import { PLAYER_RADIUS, PLAYER_Y } from '../../config/tuning';

export interface Player {
  x: number;
  y: number;
  /** Position at the start of the last step, for interpolation in the view. */
  prevX: number;
  vx: number;
  vy: number;
  radius: number;
  alive: boolean;
  /** Time until the next shot is possible. */
  fireCooldown: number;
  /** Time for which hits have no effect, after the ship appears again. */
  invulnerable: number;
  /** Time for which the shield stays on. Zero when the shield is off. */
  shieldTime: number;
  /** Time until the shield is ready again. It starts when the shield goes off. */
  shieldCooldown: number;
}

export function createPlayer(): Player {
  return {
    x: 0,
    y: PLAYER_Y,
    prevX: 0,
    vx: 0,
    vy: 0,
    radius: PLAYER_RADIUS,
    alive: true,
    fireCooldown: 0,
    invulnerable: 0,
    shieldTime: 0,
    shieldCooldown: 0,
  };
}

/** Put the ship back in the centre. */
export function resetPlayer(player: Player, invulnerable: number): void {
  player.x = 0;
  player.prevX = 0;
  player.y = PLAYER_Y;
  player.vx = 0;
  player.alive = true;
  player.fireCooldown = 0;
  player.invulnerable = invulnerable;
  player.shieldTime = 0;
  player.shieldCooldown = 0;
}
