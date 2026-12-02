import { SMALL_BIRD_RADIUS } from '../../config/tuning';

/** Small bird states: Entering -> InFormation -> Diving -> Returning -> InFormation. */
export const enum BirdState {
  Entering,
  InFormation,
  Diving,
  Returning,
}

/** Number of control points in a dive path. */
export const DIVE_PATH_POINTS = 5;

export interface SmallBird {
  x: number;
  y: number;
  /** Position at the start of the last step, for interpolation in the view. */
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  radius: number;
  alive: boolean;
  state: BirdState;
  /** Grid position relative to the centre of the formation. */
  slotX: number;
  slotY: number;
  /** Glide (Entering and Returning): a curve from a start point to the grid position. */
  glideDelay: number;
  glideT: number;
  glideDuration: number;
  startX: number;
  startY: number;
  ctrlX: number;
  ctrlY: number;
  /** Dive: control points of the path and the position on it. */
  pathX: number[];
  pathY: number[];
  pathT: number;
}

export function createSmallBirdPool(size: number): SmallBird[] {
  const pool: SmallBird[] = [];
  for (let i = 0; i < size; i++) {
    pool.push({
      x: 0,
      y: 0,
      prevX: 0,
      prevY: 0,
      vx: 0,
      vy: 0,
      radius: SMALL_BIRD_RADIUS,
      alive: false,
      state: BirdState.Entering,
      slotX: 0,
      slotY: 0,
      glideDelay: 0,
      glideT: 0,
      glideDuration: 1,
      startX: 0,
      startY: 0,
      ctrlX: 0,
      ctrlY: 0,
      pathX: new Array<number>(DIVE_PATH_POINTS).fill(0),
      pathY: new Array<number>(DIVE_PATH_POINTS).fill(0),
      pathT: 0,
    });
  }
  return pool;
}

export function countAliveBirds(pool: readonly SmallBird[]): number {
  let n = 0;
  for (let i = 0; i < pool.length; i++) {
    if (pool[i]!.alive) n++;
  }
  return n;
}
