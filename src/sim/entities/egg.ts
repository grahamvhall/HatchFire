import { EGG_RADIUS } from '../../config/tuning';

/** Egg states: Swaying -> Cracking -> hatched (the egg is replaced by a large bird). */
export const enum EggState {
  Swaying,
  Cracking,
}

export interface Egg {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  radius: number;
  alive: boolean;
  state: EggState;
  /** Centre height of the sine path. */
  baseY: number;
  /** Height at which the entry ends and the slow descent starts. */
  startY: number;
  /** Direction of the movement to the side: -1 or +1. */
  dir: number;
  swayPhase: number;
  /** Time until the hatch. It is different for each egg. */
  hatchTimer: number;
}

export function createEggPool(size: number): Egg[] {
  const pool: Egg[] = [];
  for (let i = 0; i < size; i++) {
    pool.push({
      x: 0,
      y: 0,
      prevX: 0,
      prevY: 0,
      vx: 0,
      vy: 0,
      radius: EGG_RADIUS,
      alive: false,
      state: EggState.Swaying,
      baseY: 0,
      startY: 0,
      dir: 1,
      swayPhase: 0,
      hatchTimer: 0,
    });
  }
  return pool;
}
