const { PICTURES_PER_SECOND } = require('../foot-report/drawn-match.cjs');

const LEAP_METRES = 0.04, RETURNS_SHARE = 0.6, PICTURES = 4, CENTIMETRES = 100;

/* A twitch is one picture in which a foot or a knee goes another way than in the pictures before and after it: of three steps in a
   row the middle one is more than 4 cm off what the two others make one expect, and those two are much alike. A joint that sets off,
   stops or turns round does not twitch: there the two others differ as well.
   `pictures` say for everybody where his joints are, whether he has the ball and whether he `runs`. */
function readTwitches(pictures) {
  const tracks = new Map(), tally = { carrier: emptyTally(), others: emptyTally() };
  for (const player of pictures.flat()) {
    const track = [...tracks.get(player.id) ?? [], player].slice(-PICTURES);
    tracks.set(player.id, track);
    if (player.runs) tallyOf(tally, player).seconds += 1 / PICTURES_PER_SECOND;
    if (track.length === PICTURES && track.every(({ runs }) => runs)) noteTwitches(tally, track);
  }
  return tally;
}

const emptyTally = () => ({ seconds: 0, foot: [], knee: [] });
const tallyOf = (tally, { hasBall }) => hasBall ? tally.carrier : tally.others;

function noteTwitches(tally, track) {
  const player = track[PICTURES / 2];
  for (const joint of Object.keys(player.joints)) {
    const metres = twitchOf(track.map(({ joints }) => joints[joint]));
    if (metres > 0) tallyOf(tally, player)[joint.split(' ')[1]].push(metres);
  }
}

// How far a joint leaps in the middle of four pictures, or nothing. One that is drawn nowhere is a fault, and not a still leg.
function twitchOf(places) {
  const [before, leap, after] = [0, 1, 2].map(index => minus(places[index + 1], places[index])), metres = length(minus(leap, halfWay(before, after)));
  if (!Number.isFinite(metres)) throw new Error('a joint is drawn nowhere');
  return metres > LEAP_METRES && length(minus(before, after)) < RETURNS_SHARE * metres ? metres : 0;
}

const minus = (left, right) => ({ x: left.x - right.x, y: left.y - right.y, z: left.z - right.z });
const halfWay = (left, right) => ({ x: (left.x + right.x) / 2, y: (left.y + right.y) / 2, z: (left.z + right.z) / 2 });
const length = ({ x, y, z }) => Math.hypot(x, y, z);

// What several stretches come to together.
const addTwitches = tallies => Object.fromEntries(['carrier', 'others'].map(who => [who, summaryOf(tallies.map(tally => tally[who]))]));

function summaryOf(tallies) {
  const seconds = tallies.reduce((sum, tally) => sum + tally.seconds, 0), leapsOf = joint => tallies.flatMap(tally => tally[joint]);
  return { seconds: round(seconds), ...describe('foot', leapsOf('foot'), seconds), ...describe('knee', leapsOf('knee'), seconds) };
}

const describe = (joint, leaps, seconds) => ({ [`${joint}PerSecond`]: round(leaps.length / seconds),
  [`${joint}MeanCentimetres`]: round(CENTIMETRES * leaps.reduce((sum, leap) => sum + leap, 0) / (leaps.length || 1)), [`${joint}MostCentimetres`]: round(CENTIMETRES * Math.max(0, ...leaps)) });

const round = value => Number(value.toFixed(2));

module.exports = { readTwitches, addTwitches };
