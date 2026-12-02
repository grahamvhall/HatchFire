import { describe, expect, it } from 'vitest';
import { circleHitsCircle, circleHitsRect } from '../../src/sim/systems/collision';

describe('collision tests', () => {
  it('finds a circle that touches the side of a rectangle', () => {
    expect(circleHitsRect(1.4, 0, 0.5, 0, 0, 1, 1)).toBe(true);
    expect(circleHitsRect(1.6, 0, 0.5, 0, 0, 1, 1)).toBe(false);
  });

  it('uses the true distance at a rectangle corner', () => {
    // The circle is inside the square around the corner but not inside the corner radius.
    expect(circleHitsRect(1.4, 1.4, 0.5, 0, 0, 1, 1)).toBe(false);
    expect(circleHitsRect(1.3, 1.3, 0.5, 0, 0, 1, 1)).toBe(true);
  });

  it('finds a circle with its centre inside the rectangle', () => {
    expect(circleHitsRect(0.2, -0.3, 0.1, 0, 0, 1, 1)).toBe(true);
  });

  it('finds two circles that touch', () => {
    expect(circleHitsCircle(0, 0, 0.5, 0.9, 0, 0.5)).toBe(true);
    expect(circleHitsCircle(0, 0, 0.5, 1.1, 0, 0.5)).toBe(false);
  });
});
