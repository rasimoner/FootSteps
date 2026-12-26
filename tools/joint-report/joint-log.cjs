/* How far a joint of a leg goes before it looks broken, in degrees. The view keeps its own, narrower limits; these are the
   ones a picture is judged by. */
const LIMITS = {
  ankleTilted: { most: 35, of: ({ ankle }) => Math.abs(ankle.tilted) },
  ankleUp: { most: 40, of: ({ ankle }) => ankle.up },
  footAgainstKnee: { most: 45, of: ({ ankle }) => Math.abs(ankle.turnedOut) },
  kneeFolded: { most: 160, of: ({ knee }) => knee.bent },
  legCrossed: { most: 30, of: ({ hip }) => -hip.outward },
};
const FLUNG_DEGREES = 40, GAP_SECONDS = 0.05, PICTURE_SECONDS = 1 / 60, SEATED_DEGREES = 35, OFF_GRASS_METRES = 0.045;

// Both his legs are out in front of him and neither stands on the grass: he looks as if he sat in the air.
const isSeated = legs => legs.every(({ hip, height }) => hip.forward > SEATED_DEGREES && height > OFF_GRASS_METRES);

/* Keeps count of what the pictures show of somebody's legs: in how many of them a joint is over its limit, for how long at
   a stretch, in how many he sits in the air, and how often a part of a leg is flung round from one picture to the next. */
function createJointLog() {
  const counts = Object.fromEntries(Object.keys(LIMITS).map(name => [name, 0])), last = new Map(), all = { pictures: 0, over: 0, seated: 0, longest: 0, flung: 0, seconds: 0 };
  return {
    add(id, { time, legs }) {
      const before = last.get(id), passed = secondsSince(before, time), names = Object.keys(LIMITS).filter(name => legs.some(leg => LIMITS[name].of(leg) > LIMITS[name].most));
      const runs = Object.fromEntries(names.map(name => [name, (passed ? before.runs[name] ?? 0 : 0) + (passed || PICTURE_SECONDS)]));
      for (const name of names) counts[name]++;
      all.pictures++;
      all.seconds += passed;
      all.over += names.length > 0;
      all.seated += isSeated(legs);
      all.longest = Math.max(all.longest, ...Object.values(runs));
      all.flung += passed > 0 && isFlung(before.legs, legs);
      last.set(id, { time, legs, runs });
    },
    read: () => ({ seconds: round(all.seconds), ...Object.fromEntries(Object.entries(counts).map(([name, count]) => [`${name}Percent`, round(100 * count / all.pictures)])), overPercent: round(100 * all.over / all.pictures), longestSeconds: round(all.longest), seatedPercent: round(100 * all.seated / all.pictures), flungPerMinute: round(60 * all.flung / all.seconds) }),
  };
}

// Nothing for the first picture of him, or after a gap.
const secondsSince = (before, time) => before && time > before.time && time - before.time < GAP_SECONDS ? time - before.time : 0;

const isFlung = (before, legs) => legs.some((leg, index) => Math.max(...turnsBetween(before[index], leg)) > FLUNG_DEGREES);

const turnsBetween = (before, after) => before.turns.map((turn, index) => turn.angleTo(after.turns[index]) * 180 / Math.PI);

const round = value => Math.round(value * 100) / 100;

module.exports = { createJointLog, LIMITS };
