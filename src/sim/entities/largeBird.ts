import {
  LARGE_BIRD_BODY_RADIUS,
  LARGE_BIRD_WING_HALF_H,
  LARGE_BIRD_WING_HALF_W,
  LARGE_BIRD_WING_OFFSET_X,
} from '../../config/tuning';

/** Large bird states: Swooping <-> Climbing. */
export const enum LargeBirdState {
  Swooping,
  Climbing,
}

/** The three hit zones of a large bird. */
export const enum HitZone {
  None,
  Body,
  LeftWing,
  RightWing,
}

export interface LargeBird {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  /** Radius of the body. */
  radius: number;
  alive: boolean;
  state: LargeBirdState;
  /** Direction of the movement to the side: -1 or +1. */
  dir: number;
  /** The current swoop or climb goes from fromY to toY. segT is from 0 to 1. */
  fromY: number;
  toY: number;
  segT: number;
  /** Time until a wing that was shot off is back. Zero when the wing is there. */
  leftWingTimer: number;
  rightWingTimer: number;
}

export function createLargeBirdPool(size: number): LargeBird[] {
  const pool: LargeBird[] = [];
  for (let i = 0; i < size; i++) {
    pool.push({
      x: 0,
      y: 0,
      prevX: 0,
      prevY: 0,
      vx: 0,
      vy: 0,
      radius: LARGE_BIRD_BODY_RADIUS,
      alive: false,
      state: LargeBirdState.Swooping,
      dir: 1,
      fromY: 0,
      toY: 0,
      segT: 0,
      leftWingTimer: 0,
      rightWingTimer: 0,
    });
  }
  return pool;
}

function overlap(
  ax: number,
  ay: number,
  ahw: number,
  ahh: number,
  bx: number,
  by: number,
  bhw: number,
  bhh: number,
): boolean {
  return Math.abs(ax - bx) <= ahw + bhw && Math.abs(ay - by) <= ahh + bhh;
}

/**
 * Find the zone of a large bird that a rectangle (a bullet) touches.
 * The body has priority. A wing that was shot off is not a zone until it is back.
 */
export function largeBirdHitZone(
  bird: LargeBird,
  x: number,
  y: number,
  halfW: number,
  halfH: number,
): HitZone {
  const dx = Math.max(Math.abs(x - bird.x) - halfW, 0);
  const dy = Math.max(Math.abs(y - bird.y) - halfH, 0);
  if (dx * dx + dy * dy <= bird.radius * bird.radius) return HitZone.Body;

  const W = LARGE_BIRD_WING_HALF_W;
  const H = LARGE_BIRD_WING_HALF_H;
  if (
    bird.leftWingTimer <= 0 &&
    overlap(x, y, halfW, halfH, bird.x - LARGE_BIRD_WING_OFFSET_X, bird.y, W, H)
  ) {
    return HitZone.LeftWing;
  }
  if (
    bird.rightWingTimer <= 0 &&
    overlap(x, y, halfW, halfH, bird.x + LARGE_BIRD_WING_OFFSET_X, bird.y, W, H)
  ) {
    return HitZone.RightWing;
  }
  return HitZone.None;
}
