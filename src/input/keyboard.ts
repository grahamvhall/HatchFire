/**
 * Keyboard: left and right arrows or A and D to move, Space to fire,
 * Shift or the down arrow for the shield, Esc or P to pause.
 */
import type { Actions } from '../sim/actions';

const GAME_KEYS = new Set([
  'ArrowLeft',
  'ArrowRight',
  'ArrowDown',
  'KeyA',
  'KeyD',
  'Space',
  'ShiftLeft',
  'ShiftRight',
  'Escape',
  'KeyP',
]);

export class KeyboardInput {
  private readonly down = new Set<string>();

  constructor(target: Window) {
    target.addEventListener('keydown', (event) => {
      if (!GAME_KEYS.has(event.code)) return;
      this.down.add(event.code);
      // Stop the page scroll on Space and the arrow keys.
      event.preventDefault();
    });
    target.addEventListener('keyup', (event) => {
      this.down.delete(event.code);
    });
    // A key that is released while the window has no focus gives no keyup event.
    target.addEventListener('blur', () => this.down.clear());
  }

  read(out: Actions): void {
    const down = this.down;
    const left = down.has('ArrowLeft') || down.has('KeyA');
    const right = down.has('ArrowRight') || down.has('KeyD');
    out.moveAxis = (right ? 1 : 0) - (left ? 1 : 0);
    out.fire = down.has('Space');
    out.shield = down.has('ShiftLeft') || down.has('ShiftRight') || down.has('ArrowDown');
    out.pause = down.has('Escape') || down.has('KeyP');
  }
}
