/**
 * Settings controls on the title screen and in the pause menu:
 * control selection (Touch or Tilt), "Enable tilt control", tilt
 * sensitivity, recalibrate, haptics and sound.
 */
import { TILT_SENSITIVITY_MAX, TILT_SENSITIVITY_MIN, type Settings } from '../settings';

export interface MenuHandlers {
  /** A setting changed. The caller saves and applies the settings. */
  onChange: (settings: Settings) => void;
  /**
   * The player selected tilt control or pressed "Enable tilt control".
   * This runs in the click, so the sensor permission can be requested.
   * The result is true if tilt control is permitted.
   */
  onEnableTilt: () => Promise<boolean>;
  onRecalibrate: () => void;
}

export interface MenuFeatures {
  touchDevice: boolean;
  tiltSupported: boolean;
  hapticsSupported: boolean;
}

function element<T extends HTMLElement = HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Missing #${id} element`);
  return found as T;
}

export class Menus {
  private readonly controlRow = element('option-control');
  private readonly controlTouch = element('control-touch');
  private readonly controlTilt = element('control-tilt');
  private readonly enableTilt = element('button-enable-tilt');
  private readonly tiltNote = element('tilt-note');
  private readonly soundButtons = [element('toggle-sound'), element('pause-sound')];
  private readonly haptics = element('pause-haptics');
  private readonly recalibrate = element('button-recalibrate');
  private readonly sensitivityRow = element('option-sensitivity');
  private readonly sensitivity = element<HTMLInputElement>('tilt-sensitivity');
  private tiltReady = false;

  constructor(
    private readonly settings: Settings,
    private readonly features: MenuFeatures,
    private readonly handlers: MenuHandlers,
  ) {
    this.sensitivity.min = String(TILT_SENSITIVITY_MIN);
    this.sensitivity.max = String(TILT_SENSITIVITY_MAX);
    this.sensitivity.value = String(settings.tiltSensitivity);

    this.controlTouch.addEventListener('click', () => {
      settings.control = 'touch';
      this.tiltNote.hidden = true;
      this.changed();
    });
    this.controlTilt.addEventListener('click', () => void this.selectTilt());
    this.enableTilt.addEventListener('click', () => void this.selectTilt());
    for (const button of this.soundButtons) {
      button.addEventListener('click', () => {
        settings.sound = !settings.sound;
        this.changed();
      });
    }
    this.haptics.addEventListener('click', () => {
      settings.haptics = !settings.haptics;
      this.changed();
    });
    this.recalibrate.addEventListener('click', () => {
      handlers.onRecalibrate();
      this.recalibrate.textContent = 'CALIBRATED';
      setTimeout(() => (this.recalibrate.textContent = 'RECALIBRATE TILT'), 900);
    });
    this.sensitivity.addEventListener('input', () => {
      settings.tiltSensitivity = Number(this.sensitivity.value);
      this.changed();
    });
    this.render();
  }

  /** Tell the menus that the sensor is permitted and tilt control is on. */
  setTiltReady(ready: boolean): void {
    this.tiltReady = ready;
    this.render();
  }

  private async selectTilt(): Promise<void> {
    const granted = await this.handlers.onEnableTilt();
    this.tiltReady = granted;
    this.settings.control = granted ? 'tilt' : 'touch';
    // A refused permission is not an error: the game uses touch control.
    this.tiltNote.hidden = granted;
    if (!granted) this.tiltNote.textContent = 'Tilt is not available. Touch control is on.';
    this.changed();
  }

  private changed(): void {
    this.handlers.onChange(this.settings);
    this.render();
  }

  private render(): void {
    const { settings, features } = this;
    const tiltOffered = features.touchDevice && features.tiltSupported;
    const tilt = settings.control === 'tilt';
    this.controlRow.hidden = !tiltOffered;
    this.controlTouch.setAttribute('aria-pressed', String(!tilt));
    this.controlTilt.setAttribute('aria-pressed', String(tilt));
    // Tilt is selected from an earlier visit, but this visit has no permission yet.
    this.enableTilt.hidden = !(tiltOffered && tilt && !this.tiltReady);
    for (const button of this.soundButtons) {
      button.textContent = `SOUND: ${settings.sound ? 'ON' : 'OFF'}`;
      button.setAttribute('aria-pressed', String(settings.sound));
    }
    this.haptics.hidden = !features.hapticsSupported;
    this.haptics.textContent = `HAPTICS: ${settings.haptics ? 'ON' : 'OFF'}`;
    this.haptics.setAttribute('aria-pressed', String(settings.haptics));
    const tiltActive = tiltOffered && tilt && this.tiltReady;
    this.recalibrate.hidden = !tiltActive;
    this.sensitivityRow.hidden = !tiltActive;
  }
}
