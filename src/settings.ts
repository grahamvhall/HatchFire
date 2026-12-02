/**
 * Player settings, saved in localStorage.
 */
export interface Settings {
  /** Steering on a phone. The default is touch, because tilt needs a permission step. */
  control: 'touch' | 'tilt';
  /** 0.5 to 2.0. At 1.0, TILT_FULL_ANGLE gives full speed. */
  tiltSensitivity: number;
  haptics: boolean;
  sound: boolean;
}

const SETTINGS_KEY = 'hatchfire.settings';
export const TILT_SENSITIVITY_MIN = 0.5;
export const TILT_SENSITIVITY_MAX = 2;

export function defaultSettings(): Settings {
  return { control: 'touch', tiltSensitivity: 1, haptics: true, sound: true };
}

/** Make a correct Settings object from a value of unknown shape. */
export function parseSettings(value: unknown): Settings {
  const settings = defaultSettings();
  if (typeof value !== 'object' || value === null) return settings;
  const data = value as Record<string, unknown>;
  if (data.control === 'touch' || data.control === 'tilt') settings.control = data.control;
  if (typeof data.tiltSensitivity === 'number' && Number.isFinite(data.tiltSensitivity)) {
    settings.tiltSensitivity = Math.max(
      TILT_SENSITIVITY_MIN,
      Math.min(TILT_SENSITIVITY_MAX, data.tiltSensitivity),
    );
  }
  if (typeof data.haptics === 'boolean') settings.haptics = data.haptics;
  if (typeof data.sound === 'boolean') settings.sound = data.sound;
  return settings;
}

export function loadSettings(): Settings {
  try {
    return parseSettings(JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? 'null'));
  } catch {
    // Storage is off or the saved text is not JSON: use the defaults.
    return defaultSettings();
  }
}

export function saveSettings(settings: Settings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Storage is off. The settings stay for this visit only.
  }
}
