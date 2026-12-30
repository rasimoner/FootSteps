// Whether a match comes up over the whole screen: it opens so, and after half time, an injury or a panel it is as it was left.
const comesUpFull = new WeakMap();

export function takeFullscreenReturn(match) {
  if (match.finished || match.requiredSubstitution) return false;
  const isDue = comesUpFull.get(match) ?? true;
  comesUpFull.set(match, false);
  return isDue;
}

export function returnToFullscreen(match) { comesUpFull.set(match, true); }
