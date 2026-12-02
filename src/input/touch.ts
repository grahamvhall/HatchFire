/**
 * Touch (and mouse) control on the playfield.
 *
 * - Move: drag. The first finger is a floating stick: the point where it
 *   goes down is the centre, and the distance to the side gives moveAxis.
 * - Fire: automatic while a finger is on the screen.
 * - Shield: the shield button, or a tap with a second finger.
 */
import type { Actions } from '../sim/actions';

/** Drag distance that gives moveAxis = 1, as a part of the playfield width. */
export const TOUCH_STICK_RANGE = 0.11;

/** moveAxis for a finger at x with the stick centre at anchor. */
export function stickAxis(x: number, anchor: number, range: number): number {
  if (range <= 0) return 0;
  return Math.max(-1, Math.min(1, (x - anchor) / range));
}

/**
 * The stick centre follows a finger that goes past the full range, so a
 * change of direction has an effect immediately.
 */
export function followAnchor(x: number, anchor: number, range: number): number {
  if (x - anchor > range) return x - range;
  if (anchor - x > range) return x + range;
  return anchor;
}

export class TouchInput {
  private readonly pointers = new Map<number, number>();
  private moveId = -1;
  private anchor = 0;
  private shieldButtonHeld = false;

  constructor(private readonly surface: HTMLElement) {
    surface.addEventListener('pointerdown', (event) => {
      // Buttons and menus are not part of the control surface.
      if ((event.target as Element).closest('button, input, .screen')) return;
      this.pointers.set(event.pointerId, event.clientX);
      if (this.moveId === -1) {
        this.moveId = event.pointerId;
        this.anchor = event.clientX;
      }
      event.preventDefault();
    });
    const move = (event: PointerEvent): void => {
      if (!this.pointers.has(event.pointerId)) return;
      this.pointers.set(event.pointerId, event.clientX);
      if (event.pointerId === this.moveId) {
        this.anchor = followAnchor(event.clientX, this.anchor, this.range());
      }
    };
    const up = (event: PointerEvent): void => {
      if (!this.pointers.delete(event.pointerId)) return;
      if (event.pointerId !== this.moveId) return;
      // If another finger is down, it becomes the move finger.
      this.moveId = -1;
      for (const [id, x] of this.pointers) {
        this.moveId = id;
        this.anchor = x;
        break;
      }
    };
    // The window gets the events, so a drag that leaves the playfield continues.
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    window.addEventListener('blur', () => this.reset());
  }

  /** Connect the on-screen shield button. */
  bindShieldButton(button: HTMLElement): void {
    button.addEventListener('pointerdown', (event) => {
      this.shieldButtonHeld = true;
      event.preventDefault();
    });
    const release = (): void => {
      this.shieldButtonHeld = false;
    };
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('pointerleave', release);
  }

  reset(): void {
    this.pointers.clear();
    this.moveId = -1;
    this.shieldButtonHeld = false;
  }

  private range(): number {
    return this.surface.clientWidth * TOUCH_STICK_RANGE;
  }

  read(out: Actions): void {
    const x = this.pointers.get(this.moveId);
    out.moveAxis = x === undefined ? 0 : stickAxis(x, this.anchor, this.range());
    out.fire = this.pointers.size > 0;
    out.shield = this.shieldButtonHeld || this.pointers.size > 1;
    out.pause = false;
  }
}
