import { vibration } from '../../state.js';

/* The phone trembles for an instant, if it can and the player has not turned that off. A browser refuses it, and says so, until the player has touched the page. */
export function buzz(milliseconds) {
  const { navigator } = globalThis;
  if (!vibration || !navigator?.vibrate || navigator.userActivation?.hasBeenActive === false) return;
  navigator.vibrate(milliseconds);
}
