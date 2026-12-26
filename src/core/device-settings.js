/* What this phone is set to, whichever career is open. It is kept beside the careers and not in them: a career that goes on
   on another phone does not take it along. */
import { batterySaver, setBatterySaver } from './state.js';
import { storedName } from './storage-names.js';

const BATTERY_SAVER_KEY = storedName('footsteps-battery-saver'), ON = '1';

export function rememberBatterySaver(on) {
  setBatterySaver(on);
  try {
    if (on) localStorage.setItem(BATTERY_SAVER_KEY, ON);
    else localStorage.removeItem(BATTERY_SAVER_KEY);
  } catch (error) { console.warn('The battery saver is set for this visit only.', error); }
}

export function recallDeviceSettings() {
  try { setBatterySaver(localStorage.getItem(BATTERY_SAVER_KEY) === ON); }
  catch (error) { console.warn('The settings of this phone cannot be read.', error); }
  return batterySaver;
}
