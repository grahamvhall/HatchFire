/**
 * Gamepad (standard mapping): left stick or D-pad to move, button A to fire,
 * button B for the shield, Start to pause.
 */
import type { Actions } from '../sim/actions';

const STICK_DEAD_ZONE = 0.2;
const BUTTON_A = 0;
const BUTTON_B = 1;
const BUTTON_START = 9;
const BUTTON_DPAD_LEFT = 14;
const BUTTON_DPAD_RIGHT = 15;

/** Remove the dead zone and scale the rest of the stick travel to the range 0 to 1. */
export function applyStickDeadZone(value: number, deadZone: number): number {
  const size = Math.abs(value);
  if (size <= deadZone) return 0;
  return (Math.sign(value) * Math.min(1, size - deadZone)) / (1 - deadZone);
}

export class GamepadInput {
  private readonly supported =
    typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function';

  read(out: Actions): void {
    out.moveAxis = 0;
    out.fire = false;
    out.shield = false;
    out.pause = false;
    if (!this.supported) return;

    const pads = navigator.getGamepads();
    for (let i = 0; i < pads.length; i++) {
      const pad = pads[i];
      if (!pad || !pad.connected) continue;
      const pressed = (index: number): boolean => pad.buttons[index]?.pressed === true;

      let axis = applyStickDeadZone(pad.axes[0] ?? 0, STICK_DEAD_ZONE);
      if (pressed(BUTTON_DPAD_LEFT)) axis = -1;
      if (pressed(BUTTON_DPAD_RIGHT)) axis = 1;
      if (Math.abs(axis) > Math.abs(out.moveAxis)) out.moveAxis = axis;

      out.fire = out.fire || pressed(BUTTON_A);
      out.shield = out.shield || pressed(BUTTON_B);
      out.pause = out.pause || pressed(BUTTON_START);
    }
  }
}
