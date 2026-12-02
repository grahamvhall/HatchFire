/**
 * Seeded random number generator (mulberry32).
 * All random numbers in the simulation come from here, so that the same seed
 * and the same input record give the same result.
 */
export class Rng {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0;
  }

  /** Next value in the range 0 (inclusive) to 1 (exclusive). */
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Value in the range min (inclusive) to max (exclusive). */
  range(min: number, max: number): number {
    return min + (max - min) * this.next();
  }

  /** Integer in the range 0 (inclusive) to n (exclusive). */
  int(n: number): number {
    return Math.floor(this.next() * n);
  }
}
