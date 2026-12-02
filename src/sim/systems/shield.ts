import { SHIELD_COOLDOWN, SHIELD_DURATION, SIM_STEP } from '../../config/tuning';
import type { Actions } from '../actions';
import { EventType } from '../events';
import type { World } from '../world';

/**
 * A press of the shield control starts a force field that stays on for
 * SHIELD_DURATION. When it goes off, a cooldown of SHIELD_COOLDOWN starts.
 * The shield values do not change with the difficulty.
 */
export function updateShield(world: World, actions: Actions): void {
  const player = world.player;
  const pressed = actions.shield && !world.shieldHeld;
  world.shieldHeld = actions.shield;
  if (!player.alive) return;

  if (player.shieldTime > 0) {
    player.shieldTime -= SIM_STEP;
    if (player.shieldTime <= 0) {
      player.shieldTime = 0;
      player.shieldCooldown = SHIELD_COOLDOWN;
      world.events.emit(EventType.ShieldOff, player.x, player.y);
    }
    return;
  }

  if (player.shieldCooldown > 0) {
    player.shieldCooldown = Math.max(0, player.shieldCooldown - SIM_STEP);
    return;
  }

  if (pressed) {
    player.shieldTime = SHIELD_DURATION;
    world.events.emit(EventType.ShieldOn, player.x, player.y);
  }
}
