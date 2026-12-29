// Between what two steps of the simulation say: at `alpha` 0 the first, at 1 the second.
export function interpolateSceneValue(from, to, alpha) { return from + (to - from) * alpha; }

export function interpolateScenePoint(from, to, alpha) {
  return { x: interpolateSceneValue(from.x, to.x, alpha), y: interpolateSceneValue(from.y, to.y, alpha) };
}
