const SIDES = ['Left', 'Right'], ON_THE_GRASS = 0.015, SHORTEST_STAND = 0.04, HELD_METRES = 0.03, SLID_METRES = 0.3;
const PACE_SECONDS = 0.1, STANDING_SPEED = 0.4, WALKING_SPEED = 2.2, HARD_ACCELERATION = 2, TURNING_SPEED = 0.8;
const JUMP_METRES = 0.35, DEEP_METRES = 0.01, JERK_METRES = 0.02, ELSEWHERE_METRES = 1;

/* What the pictures of a stretch say about the feet. A stand is the time one boot is on the grass; how far it slides is
   how far it gets from where it came down. */
function readFeet(pictures) {
  const seconds = pictures[1].time - pictures[0].time, minutes = pictures.length * seconds / 60;
  const tracks = tracksOf(pictures).map(track => withPace(track, seconds)), onTheirFeet = tracks.flat().filter(player => !player.offHisFeet), soles = onTheirFeet.flatMap(({ boots }) => SIDES.map(side => boots[side].sole));
  const stands = tracks.flatMap(track => SIDES.flatMap(side => standsOf(track, side))).filter(stand => stand.pictures * seconds >= SHORTEST_STAND);
  return { stands: standTable(stands, minutes), slides: stands.filter(stand => stand.slide > HELD_METRES),
    picture: { deepestCentimetres: round(-100 * soles.reduce((least, sole) => Math.min(least, sole), 0)), deeperThanOneCentimetrePercent: percent(soles.filter(sole => sole < -DEEP_METRES).length, soles.length),
      jumps: jumpsOf(tracks, player => !player.offHisFeet), jumpsOffHisFeet: jumpsOf(tracks, player => player.offHisFeet), jerkyHipsPercent: jerkyHips(tracks) } };
}

// One list for each man, in the order of the pictures; a stretch he is taken elsewhere in begins a new one.
function tracksOf(pictures) {
  const tracks = [], current = new Map();
  for (const { time, players } of pictures) for (const player of players) {
    const key = `${player.id} ${player.keeper}`, before = current.get(key)?.at(-1);
    if (!before || player.relocated || Math.hypot(player.x - before.x, player.z - before.z) > ELSEWHERE_METRES) tracks.push(current.set(key, []).get(key));
    current.get(key).push({ time, ...player });
  }
  return tracks;
}

function withPace(track, seconds) {
  const window = Math.round(PACE_SECONDS / seconds), around = index => [track[Math.max(0, index - window)], track[Math.min(track.length - 1, index + window)]];
  track.forEach((player, index) => {
    const [before, after] = around(index), passed = after.time - before.time || 1;
    Object.assign(player, { pace: Math.hypot(after.x - before.x, after.z - before.z) / passed, turning: Math.abs(wrap(after.heading - before.heading)) / passed });
  });
  track.forEach((player, index) => { const [before, after] = around(index); player.acceleration = (after.pace - before.pace) / (after.time - before.time || 1); });
  return track;
}

function standsOf(track, side) {
  const stands = [];
  let stand = null;
  for (const player of track) {
    const boot = player.boots[side];
    if (boot.sole > ON_THE_GRASS) { stand = null; continue; }
    if (!stand) stands.push(stand = { id: player.id, side, from: player.time, start: boot, slide: 0, players: [] });
    stand.slide = Math.max(stand.slide, Math.hypot(boot.x - stand.start.x, boot.z - stand.start.z));
    stand.players.push(player);
  }
  return stands.map(({ players, id, from, slide }) => ({ id, side, from, slide, pictures: players.length, situation: situationOf(players) }));
}

function situationOf(players) {
  const mean = key => players.reduce((sum, player) => sum + player[key], 0) / players.length, pace = mean('pace'), acceleration = mean('acceleration');
  if (players.some(player => player.offHisFeet)) return 'off his feet';
  if (players[0].keeper) return 'keeper';
  if (pace < STANDING_SPEED) return mean('turning') > TURNING_SPEED ? 'turning' : 'standing';
  if (Math.abs(acceleration) > HARD_ACCELERATION) return acceleration < 0 ? 'braking' : 'accelerating';
  return pace < WALKING_SPEED ? 'walking' : 'running';
}

function standTable(stands, minutes) {
  const rowOf = chosen => ({ stands: chosen.length, heldPercent: percent(chosen.filter(({ slide }) => slide < HELD_METRES).length, chosen.length),
    slidesPerMinute: Math.round(chosen.filter(({ slide }) => slide > SLID_METRES).length / minutes), longestCentimetres: Math.round(100 * Math.max(0, ...chosen.map(({ slide }) => slide))) });
  const situations = [...new Set(stands.map(({ situation }) => situation))].toSorted();
  return { ...Object.fromEntries(situations.map(name => [name, rowOf(stands.filter(({ situation }) => situation === name))])),
    'all on their feet': rowOf(stands.filter(({ situation }) => situation !== 'off his feet')) };
}

// Who slides into a tackle or falls throws his legs forward, faster than he ever swings one on his feet.
function jumpsOf(tracks, isMeant) {
  return tracks.flatMap(track => SIDES.map(side => track.filter((player, index) => index > 0 && isMeant(player) && distance(player.boots[side], track[index - 1].boots[side]) > JUMP_METRES).length)).reduce((sum, count) => sum + count, 0);
}

// The hips of a man who runs go up and down softly: how often their pace changes at once from one picture to the next.
function jerkyHips(tracks) {
  let pictures = 0, jerky = 0;
  for (const track of tracks) for (let index = 2; index < track.length; index++) {
    const [first, second, third] = track.slice(index - 2, index + 1);
    if (first.offHisFeet || third.offHisFeet) continue;
    pictures++;
    if (Math.abs(third.hips - 2 * second.hips + first.hips) > JERK_METRES) jerky++;
  }
  return percent(jerky, pictures);
}

const distance = (one, other) => Math.hypot(one.x - other.x, one.y - other.y, one.z - other.z);
const round = value => Number(value.toFixed(1)), percent = (part, whole) => whole ? Number((100 * part / whole).toFixed(2)) : 0;
const wrap = angle => Math.atan2(Math.sin(angle), Math.cos(angle));

module.exports = { readFeet };
