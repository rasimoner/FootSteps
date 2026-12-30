/* Refactor C3: the state every part of the game shares, in one place.
     S          the career (what is saved)
     M          the live match, or null
     modal      which main screen is open (squad, plan, formation, settings) or null
     loadError  why the saved career could not be opened, or ""
     batterySaver  whether this phone is to draw a match less often (core/device-settings.js keeps it)
     vibration  whether it may tremble in the hand (kept there too)
   Code reads them by name and changes them only through the setters below (an ES module cannot assign
   another module's variable; one place to change them is also one place to look). A setter returns the
   new value, so it stands wherever the assignment stood. */
export let S = null, M = null, modal = null, loadError = "", batterySaver = false, vibration = true;

export function setCareer(career) { return S = career; }
export function setMatch(match) { return M = match; }
export function setModal(screen) { return modal = screen; }
export function setLoadError(message) { return loadError = message; }
export function setBatterySaver(on) { return batterySaver = on; }
export function setVibration(on) { return vibration = on; }
