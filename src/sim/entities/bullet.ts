export interface Bullet {
  x: number;
  y: number;
  /** Position at the start of the last step, for interpolation in the view. */
  prevY: number;
  vx: number;
  vy: number;
  halfW: number;
  halfH: number;
  alive: boolean;
}

/** A pool of fixed size. Bullets are made once and used again. */
export function createBulletPool(size: number, halfW: number, halfH: number): Bullet[] {
  const pool: Bullet[] = [];
  for (let i = 0; i < size; i++) {
    pool.push({ x: 0, y: 0, prevY: 0, vx: 0, vy: 0, halfW, halfH, alive: false });
  }
  return pool;
}

export function countAlive(pool: readonly Bullet[]): number {
  let n = 0;
  for (let i = 0; i < pool.length; i++) {
    if (pool[i]!.alive) n++;
  }
  return n;
}

export function clearBullets(pool: readonly Bullet[]): void {
  for (let i = 0; i < pool.length; i++) pool[i]!.alive = false;
}
