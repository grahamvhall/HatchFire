/**
 * Haptics: a short pulse for a kill and for the shield, and a long pulse
 * for a player death and for the fortress.
 */
import { HAPTIC_LONG, HAPTIC_SHORT } from '../config/tuning';
import { EventType, type GameEvent } from '../sim/events';
import { vibrate } from './device';

/** Pulse pattern for an event, or null if the event has no haptic effect. */
export function hapticPattern(type: EventType): number | number[] | null {
  switch (type) {
    case EventType.ShieldOn:
    case EventType.LargeBirdKilled:
    case EventType.FortressCellDestroyed:
      return HAPTIC_SHORT;
    case EventType.PlayerHit:
    case EventType.FortressReached:
      return HAPTIC_LONG;
    case EventType.FortressDestroyed:
      // A strong pulse: three long pulses with short gaps.
      return [HAPTIC_LONG, 60, HAPTIC_LONG, 60, HAPTIC_LONG * 2];
    default:
      return null;
  }
}

export function playHaptic(event: GameEvent): void {
  const pattern = hapticPattern(event.type);
  if (pattern !== null) vibrate(pattern);
}
