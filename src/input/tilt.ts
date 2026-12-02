/**
 * Tilt steering from the deviceorientation sensor (iOS and Android).
 * The mathematics are pure functions with unit tests. The sensor events
 * themselves need tests on real devices.
 */
import {
  TILT_DEAD_ZONE,
  TILT_FULL_ANGLE,
  TILT_PARALLAX_MAX,
  TILT_SMOOTHING,
} from '../config/tuning';
import type { Actions } from '../sim/actions';

/** Low-pass filter: move a part of the distance from the last value to the new sample. */
export function lowPass(previous: number, sample: number, factor: number): number {
  return previous + (sample - previous) * factor;
}

/**
 * Convert a roll angle to moveAxis. The neutral angle is subtracted, a dead
 * zone is applied, and the rest is scaled so that fullAngle gives 1 at a
 * sensitivity of 1.0. A higher sensitivity needs a smaller angle.
 */
export function tiltToAxis(
  angle: number,
  neutral: number,
  sensitivity: number,
  deadZone = TILT_DEAD_ZONE,
  fullAngle = TILT_FULL_ANGLE,
): number {
  const offset = angle - neutral;
  const size = Math.abs(offset);
  if (size <= deadZone || fullAngle <= deadZone || sensitivity <= 0) return 0;
  const scaled = ((size - deadZone) / (fullAngle - deadZone)) * sensitivity;
  return Math.sign(offset) * Math.min(1, scaled);
}

/**
 * Roll angle of the device for the current screen orientation.
 * In portrait, the roll is gamma. In landscape, it is beta.
 */
export function rollFromOrientation(beta: number, gamma: number, screenAngle: number): number {
  if (screenAngle === 90) return beta;
  if (screenAngle === 270 || screenAngle === -90) return -beta;
  return gamma;
}

/** Parallax offset (-1 to +1) for an angle offset. It is full at 30 degrees. */
export function parallaxFromAngle(offset: number): number {
  return Math.max(-1, Math.min(1, offset / 30));
}

export class TiltInput {
  /** True when the player selected tilt control and the sensor is permitted. */
  enabled = false;
  /** Set by the game loop: fire is automatic during a game. */
  autoFire = false;
  sensitivity = 1;

  /** Values for the debug overlay. */
  rawRoll = 0;
  filteredRoll = 0;
  neutralRoll = 0;

  private filteredPitch = 0;
  private neutralPitch = 0;
  private listening = false;
  private samples = 0;
  private calibrateOnNextSample = false;

  /** True when the sensor gave one or more samples. */
  get available(): boolean {
    return this.samples > 0;
  }

  /** True when tilt steers the ship now. If not, touch control is used. */
  get active(): boolean {
    return this.enabled && this.available;
  }

  /** Start to listen to the sensor. On iOS, call this after the permission is granted. */
  start(): void {
    if (this.listening || typeof window === 'undefined') return;
    if (!('DeviceOrientationEvent' in window)) return;
    this.listening = true;
    window.addEventListener('deviceorientation', (event) => {
      if (event.beta === null || event.gamma === null) return;
      const angle = screen.orientation?.angle ?? 0;
      this.onSample(rollFromOrientation(event.beta, event.gamma, angle), event.beta);
    });
  }

  private onSample(roll: number, pitch: number): void {
    this.rawRoll = roll;
    if (this.samples === 0) {
      this.filteredRoll = roll;
      this.filteredPitch = pitch;
      this.calibrateOnNextSample = true;
    } else {
      this.filteredRoll = lowPass(this.filteredRoll, roll, TILT_SMOOTHING);
      this.filteredPitch = lowPass(this.filteredPitch, pitch, TILT_SMOOTHING);
    }
    this.samples++;
    if (this.calibrateOnNextSample) {
      this.calibrateOnNextSample = false;
      this.calibrate();
    }
  }

  /** Record the current angles as neutral (at the stage start, and from the pause menu). */
  calibrate(): void {
    if (!this.available) {
      this.calibrateOnNextSample = true;
      return;
    }
    this.neutralRoll = this.filteredRoll;
    this.neutralPitch = this.filteredPitch;
  }

  /** Camera offset from tilt, in playfield units. A view effect only. */
  parallaxX(): number {
    if (!this.available) return 0;
    return parallaxFromAngle(this.filteredRoll - this.neutralRoll) * TILT_PARALLAX_MAX;
  }

  parallaxY(): number {
    if (!this.available) return 0;
    return parallaxFromAngle(this.filteredPitch - this.neutralPitch) * TILT_PARALLAX_MAX;
  }

  read(out: Actions): void {
    out.moveAxis = 0;
    out.fire = false;
    out.shield = false;
    out.pause = false;
    if (!this.active) return;
    out.moveAxis = tiltToAxis(this.filteredRoll, this.neutralRoll, this.sensitivity);
    out.fire = this.autoFire;
  }
}
