import { describe, expect, it } from 'vitest';
import { advancePath, bezier2, pathValue, smoothstep } from '../../src/sim/paths';

const XS = [0, 2, 5, 1, -2];
const YS = [10, 11, 0, -13, -18];

describe('paths', () => {
  it('goes through each control point', () => {
    for (let i = 0; i < XS.length; i++) {
      expect(pathValue(XS, i)).toBeCloseTo(XS[i]!);
      expect(pathValue(YS, i)).toBeCloseTo(YS[i]!);
    }
  });

  it('clamps the parameter to the ends of the path', () => {
    expect(pathValue(XS, -3)).toBeCloseTo(XS[0]!);
    expect(pathValue(XS, 99)).toBeCloseTo(XS[XS.length - 1]!);
  });

  it('moves along the path at a constant speed', () => {
    const step = 0.15;
    let t = 0;
    let x = pathValue(XS, t);
    let y = pathValue(YS, t);
    for (let i = 0; i < 1000 && t < XS.length - 1.05; i++) {
      t = advancePath(XS, YS, t, step);
      const nx = pathValue(XS, t);
      const ny = pathValue(YS, t);
      const moved = Math.hypot(nx - x, ny - y);
      expect(moved).toBeGreaterThan(step * 0.8);
      expect(moved).toBeLessThan(step * 1.2);
      x = nx;
      y = ny;
    }
    expect(t).toBeGreaterThan(XS.length - 1.5);
  });

  it('stops at the end of the path', () => {
    expect(advancePath(XS, YS, XS.length - 1.001, 50)).toBe(XS.length - 1);
  });

  it('has Bezier and smoothstep end values', () => {
    expect(bezier2(1, 9, 5, 0)).toBe(1);
    expect(bezier2(1, 9, 5, 1)).toBe(5);
    expect(smoothstep(0)).toBe(0);
    expect(smoothstep(1)).toBe(1);
    expect(smoothstep(0.5)).toBeCloseTo(0.5);
  });
});
