const SIDES = ['Left', 'Right'];

// What is asked of either leg, a dozen times for every man in every picture: here without a list of them each time.
export const onBothSides = read => ({ Left: read('Left'), Right: read('Right') });

/* A boot that has something to do is not the run's for that time: it goes to the ball, or stands where a kick, a poke
   or a trick needs it. `share` says how far it is on its way there. */
export function claimBoot(actor, side, share) {
  actor.sceneClaims[side] = Math.max(actor.sceneClaims[side] ?? 0, share);
}

export const freeBoots = actor => { actor.sceneClaims = {}; actor.sceneLunge = null; };

/* The claims of this picture. A new one begins with a step of its own. One that grows less is over: the boot goes on
   from where it is, as in any other step, and is not led back. */
export function takeClaims(actor) {
  for (const side of SIDES) if (actor.feet?.[side]) claimBoot(actor, side, actor.feet[side].share);
  const before = actor.sceneClaimed, now = { Left: 0, Right: 0, ...actor.sceneClaims }, isOver = side => now[side] < (before[side] ?? 0);
  actor.sceneClaimed = now;
  return { claims: onBothSides(side => isOver(side) ? 0 : now[side]), ended: SIDES.filter(isOver), begun: SIDES.filter(side => now[side] > 0 && !before[side]) };
}
