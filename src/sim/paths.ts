/**
 * Curves for enemy movement. Pure functions on number arrays, with no
 * allocation, so that the simulation can call them in each step.
 */

function catmullRom(p0: number, p1: number, p2: number, p3: number, u: number): number {
  const a = 2 * p1;
  const b = p2 - p0;
  const c = 2 * p0 - 5 * p1 + 4 * p2 - p3;
  const d = -p0 + 3 * p1 - 3 * p2 + p3;
  return 0.5 * (a + b * u + c * u * u + d * u * u * u);
}

function catmullRomDerivative(p0: number, p1: number, p2: number, p3: number, u: number): number {
  const b = p2 - p0;
  const c = 2 * p0 - 5 * p1 + 4 * p2 - p3;
  const d = -p0 + 3 * p1 - 3 * p2 + p3;
  return 0.5 * (b + 2 * c * u + 3 * d * u * u);
}

/**
 * One coordinate of a spline that goes through all the points.
 * @param points the x values or the y values of the control points
 * @param t path parameter from 0 (first point) to points.length - 1 (last point)
 */
export function pathValue(points: readonly number[], t: number): number {
  const last = points.length - 1;
  const clamped = Math.max(0, Math.min(last, t));
  const seg = Math.min(Math.floor(clamped), last - 1);
  return catmullRom(
    points[Math.max(seg - 1, 0)]!,
    points[seg]!,
    points[seg + 1]!,
    points[Math.min(seg + 2, last)]!,
    clamped - seg,
  );
}

/** Rate of change of pathValue for each unit of t. */
export function pathDerivative(points: readonly number[], t: number): number {
  const last = points.length - 1;
  const clamped = Math.max(0, Math.min(last, t));
  const seg = Math.min(Math.floor(clamped), last - 1);
  return catmullRomDerivative(
    points[Math.max(seg - 1, 0)]!,
    points[seg]!,
    points[seg + 1]!,
    points[Math.min(seg + 2, last)]!,
    clamped - seg,
  );
}

const ADVANCE_SUBSTEPS = 4;
const MIN_DERIVATIVE = 0.05;

/**
 * Move along a path by a distance, so that an entity can follow the path at
 * a constant speed. Returns the new path parameter.
 */
export function advancePath(
  xs: readonly number[],
  ys: readonly number[],
  t: number,
  distance: number,
): number {
  const last = xs.length - 1;
  const part = distance / ADVANCE_SUBSTEPS;
  let next = t;
  for (let i = 0; i < ADVANCE_SUBSTEPS && next < last; i++) {
    const dx = pathDerivative(xs, next);
    const dy = pathDerivative(ys, next);
    next += part / Math.max(MIN_DERIVATIVE, Math.hypot(dx, dy));
  }
  return Math.min(next, last);
}

/** One coordinate of a quadratic Bezier curve. u is from 0 to 1. */
export function bezier2(start: number, control: number, end: number, u: number): number {
  const v = 1 - u;
  return v * v * start + 2 * v * u * control + u * u * end;
}

/** Slow start and slow end. u is from 0 to 1. */
export function smoothstep(u: number): number {
  const c = Math.max(0, Math.min(1, u));
  return c * c * (3 - 2 * c);
}
