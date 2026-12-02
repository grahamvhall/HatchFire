import { describe, expect, it } from 'vitest';
import { followAnchor, stickAxis } from '../../src/input/touch';

describe('touch stick', () => {
  it('gives moveAxis in proportion to the drag distance', () => {
    expect(stickAxis(100, 100, 40)).toBe(0);
    expect(stickAxis(120, 100, 40)).toBeCloseTo(0.5);
    expect(stickAxis(80, 100, 40)).toBeCloseTo(-0.5);
  });

  it('clamps moveAxis to the range -1 to +1', () => {
    expect(stickAxis(300, 100, 40)).toBe(1);
    expect(stickAxis(-300, 100, 40)).toBe(-1);
    expect(stickAxis(300, 100, 0)).toBe(0);
  });

  it('moves the stick centre with a finger that goes past the full range', () => {
    expect(followAnchor(120, 100, 40)).toBe(100);
    expect(followAnchor(180, 100, 40)).toBe(140);
    expect(followAnchor(20, 100, 40)).toBe(60);
    // After the centre follows, a small move back changes the direction immediately.
    const anchor = followAnchor(180, 100, 40);
    expect(stickAxis(170, anchor, 40)).toBeLessThan(1);
  });
});
