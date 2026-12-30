/* What this phone is set to, whichever career is open. It is kept beside the careers and not in them: a career that goes on
   on another phone does not take it along. */
import { batterySaver, setBatterySaver, setVibration, vibration } from './state.js';
import { storedName } from './storage-names.js';

const BATTERY_SAVER = 'footsteps-battery-saver', VIBRATION = 'footsteps-vibration', ON = '1', OFF = '0';

export function rememberBatterySaver(on) {
  setBatterySaver(on);
  remember(BATTERY_SAVER, on ? ON : null);
}

// It is on until somebody turns it off.
export function rememberVibration(on) {
  setVibration(on);
  remember(VIBRATION, on ? null : OFF);
}

// Only what differs from the usual is written down.
function remember(name, value) {
  try {
    if (value == null) localStorage.removeItem(storedName(name));
    else localStorage.setItem(storedName(name), value);
  } catch (error) { console.warn('This phone is set so for this visit only.', error); }
}

export function recallDeviceSettings() {
  try {
    setBatterySaver(localStorage.getItem(storedName(BATTERY_SAVER)) === ON);
    setVibration(localStorage.getItem(storedName(VIBRATION)) !== OFF);
  } catch (error) { console.warn('The settings of this phone cannot be read.', error); }
  return { batterySaver, vibration };
}
