// The optional cut only modifies the visible jersey; bones and skin weights are unchanged.
export function tailorShirt(rings, parts) {
  const tailored = [];
  for (const [index, ring] of rings.entries()) {
    const next = rings[index + 1];
    tailored.push(softenShirtRing(ring, parts));
    if (next && ring.part === parts.shirt && next.part === parts.shirt) {
      tailored.push(softenShirtRing({ ...ring, c: ring.c.clone().lerp(next.c, .5),
        ru: (ring.ru + next.ru) * .5, rv: (ring.rv + next.rv) * .5, w: mergeWeights(ring.w, next.w) }, parts));
    }
  }
  return tailored;
}

function softenShirtRing(ring, parts) {
  if (ring.part !== parts.shirt || ring.c.y >= 1.455) return ring;
  return { ...ring, contour: angle => shirtContour(ring, angle) };
}

function shirtContour(ring, angle) {
  const y = ring.c.y;
  const foldZone = Math.max(0, 1 - Math.abs(y - 1.10) / .18);
  const radial = foldZone * (.0048 * Math.sin(angle * 3.0 + 48 * y) + .0032 * Math.sin(angle * 5 - 27 * y));
  return { vertical: 0, radial };
}

function mergeWeights(first, second) {
  const weights = new Map();
  for (const [name, weight] of [...first, ...second]) weights.set(name, (weights.get(name) ?? 0) + weight * .5);
  return [...weights];
}
