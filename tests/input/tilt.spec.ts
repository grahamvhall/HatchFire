import { describe, expect, it } from 'vitest';
import {
  HAPTIC_LONG,
  HAPTIC_SHORT,
  TILT_DEAD_ZONE,
  TILT_FULL_ANGLE,
  TILT_SMOOTHING,
} from '../../src/config/tuning';
import { hapticPattern } from '../../src/input/haptics';
import {
  lowPass,
  parallaxFromAngle,
  rollFromOrientation,
  TiltInput,
  tiltToAxis,
} from '../../src/input/tilt';
import { createActions } from '../../src/sim/actions';
import { EventType } from '../../src/sim/events';
import { defaultSettings, parseSettings } from '../../src/settings';

describe('tilt mathematics', () => {
  it('gives zero inside the dead zone', () => {
    expect(tiltToAxis(0, 0, 1)).toBe(0);
    expect(tiltToAxis(TILT_DEAD_ZONE, 0, 1)).toBe(0);
    expect(tiltToAxis(-TILT_DEAD_ZONE, 0, 1)).toBe(0);
  });

  it('gives full speed at TILT_FULL_ANGLE with sensitivity 1.0', () => {
    expect(tiltToAxis(TILT_FULL_ANGLE, 0, 1)).toBeCloseTo(1);
    expect(tiltToAxis(-TILT_FULL_ANGLE, 0, 1)).toBeCloseTo(-1);
    expect(tiltToAxis(60, 0, 1)).toBe(1);
  });

  it('is linear between the dead zone and the full angle', () => {
    const mid = (TILT_DEAD_ZONE + TILT_FULL_ANGLE) / 2;
    expect(tiltToAxis(mid, 0, 1)).toBeCloseTo(0.5);
    expect(tiltToAxis(-mid, 0, 1)).toBeCloseTo(-0.5);
  });

  it('subtracts the neutral angle from the calibration', () => {
    expect(tiltToAxis(12, 12, 1)).toBe(0);
    expect(tiltToAxis(12 + TILT_FULL_ANGLE, 12, 1)).toBeCloseTo(1);
    expect(tiltToAxis(12 - TILT_FULL_ANGLE, 12, 1)).toBeCloseTo(-1);
  });

  it('needs a smaller angle at a higher sensitivity', () => {
    const mid = (TILT_DEAD_ZONE + TILT_FULL_ANGLE) / 2;
    expect(tiltToAxis(mid, 0, 2)).toBeCloseTo(1);
    expect(tiltToAxis(TILT_FULL_ANGLE, 0, 0.5)).toBeCloseTo(0.5);
    expect(tiltToAxis(TILT_FULL_ANGLE, 0, 0)).toBe(0);
  });

  it('filters the samples with a low-pass filter', () => {
    expect(lowPass(0, 10, TILT_SMOOTHING)).toBeCloseTo(10 * TILT_SMOOTHING);
    let value = 0;
    for (let i = 0; i < 40; i++) value = lowPass(value, 10, TILT_SMOOTHING);
    expect(value).toBeCloseTo(10, 2);
    // One sample of noise moves the value by a part of the noise only.
    expect(Math.abs(lowPass(10, 18, TILT_SMOOTHING) - 10)).toBeLessThan(8 * 0.3);
  });

  it('uses gamma in portrait and beta in landscape', () => {
    expect(rollFromOrientation(40, 7, 0)).toBe(7);
    expect(rollFromOrientation(40, 7, 180)).toBe(7);
    expect(rollFromOrientation(40, 7, 90)).toBe(40);
    expect(rollFromOrientation(40, 7, 270)).toBe(-40);
  });

  it('limits the parallax offset', () => {
    expect(parallaxFromAngle(0)).toBe(0);
    expect(parallaxFromAngle(15)).toBeCloseTo(0.5);
    expect(parallaxFromAngle(90)).toBe(1);
    expect(parallaxFromAngle(-90)).toBe(-1);
  });
});

describe('TiltInput', () => {
  it('gives no input when the sensor has no data, so touch control is used', () => {
    const tilt = new TiltInput();
    tilt.enabled = true;
    tilt.autoFire = true;
    const actions = createActions();
    tilt.read(actions);
    expect(tilt.active).toBe(false);
    expect(actions.moveAxis).toBe(0);
    expect(actions.fire).toBe(false);
    expect(tilt.parallaxX()).toBe(0);
  });
});

describe('haptics', () => {
  it('uses a short pulse for a kill and the shield, and a long pulse for a death', () => {
    expect(hapticPattern(EventType.ShieldOn)).toBe(HAPTIC_SHORT);
    expect(hapticPattern(EventType.LargeBirdKilled)).toBe(HAPTIC_SHORT);
    expect(hapticPattern(EventType.PlayerHit)).toBe(HAPTIC_LONG);
    expect(Array.isArray(hapticPattern(EventType.FortressDestroyed))).toBe(true);
    expect(hapticPattern(EventType.PlayerFired)).toBeNull();
  });
});

describe('settings', () => {
  it('has touch control as the default', () => {
    expect(defaultSettings().control).toBe('touch');
  });

  it('repairs saved values that are not correct', () => {
    expect(parseSettings(null)).toEqual(defaultSettings());
    expect(parseSettings('x')).toEqual(defaultSettings());
    const parsed = parseSettings({ control: 'wheel', tiltSensitivity: 99, haptics: 'yes' });
    expect(parsed.control).toBe('touch');
    expect(parsed.tiltSensitivity).toBe(2);
    expect(parsed.haptics).toBe(true);
    expect(parseSettings({ control: 'tilt', sound: false })).toMatchObject({
      control: 'tilt',
      sound: false,
    });
  });
});
