/**
 * Combines all input devices into one set of actions.
 * The Actions type is in src/sim/actions.ts, because the simulation reads it
 * and the simulation must not import from this folder.
 */
import { createActions, type Actions } from '../sim/actions';
import { GamepadInput } from './gamepad';
import { KeyboardInput } from './keyboard';
import { TouchInput } from './touch';

export type { Actions };

interface InputDevice {
  read(out: Actions): void;
}

export class InputManager {
  readonly touch: TouchInput;
  private readonly devices: InputDevice[];
  private readonly scratch = createActions();
  private readonly actions = createActions();

  /**
   * @param target receives the keyboard events
   * @param surface the playfield element, for touch control
   */
  constructor(target: Window, surface: HTMLElement) {
    this.touch = new TouchInput(surface);
    this.devices = [new KeyboardInput(target), new GamepadInput(), this.touch];
  }

  /** Add a device (tilt control). */
  add(device: InputDevice): void {
    this.devices.push(device);
  }

  /** Read all devices. The result object is used again on each call. */
  poll(): Actions {
    const actions = this.actions;
    actions.moveAxis = 0;
    actions.fire = false;
    actions.shield = false;
    actions.pause = false;

    for (const device of this.devices) {
      device.read(this.scratch);
      actions.moveAxis += this.scratch.moveAxis;
      actions.fire = actions.fire || this.scratch.fire;
      actions.shield = actions.shield || this.scratch.shield;
      actions.pause = actions.pause || this.scratch.pause;
    }
    actions.moveAxis = Math.max(-1, Math.min(1, actions.moveAxis));
    return actions;
  }
}
