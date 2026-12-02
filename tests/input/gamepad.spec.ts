import { describe, expect, it } from 'vitest';
import { applyStickDeadZone } from '../../src/input/gamepad';

describe('applyStickDeadZone', () => {
  it('gives zero inside the dead zone', () => {
    expect(applyStickDeadZone(0.1, 0.2)).toBe(0);
    expect(applyStickDeadZone(-0.2, 0.2)).toBe(0);
  });

  it('scales the rest of the travel to the full range', () => {
    expect(applyStickDeadZone(1, 0.2)).toBeCloseTo(1);
    expect(applyStickDeadZone(-1, 0.2)).toBeCloseTo(-1);
    expect(applyStickDeadZone(0.6, 0.2)).toBeCloseTo(0.5);
  });
});
