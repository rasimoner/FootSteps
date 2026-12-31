const { isInTheBox, metres } = require('../defence-report/moments.cjs');
const { ball: { reachableHeight } } = require('../../src/data/match-sim.json');

const LAUNCHES = ['pass', 'clearance', 'keeperPunch'], HANDS = ['keeperClaim', 'keeperPunch', 'save'];
const PARTS = { header: 'head', divingHeader: 'head', volley: 'foot', halfVolley: 'foot', bicycle: 'foot', scissorVolley: 'foot' };
const LONG_METRES = 25, OVER_HEAD_METRES = 0.5, HIGHEST_JUMP_METRES = 2.8, SAMPLES_A_STEP = 4;

/* Every ball that is sent through the air: who sent it and how, whether it went over somebody's head, and what met it first: a part of a body, the
   keeper's hands, or nobody before it was on the grass. */
function highBallWatcher() {
  const highBalls = [];
  let current = null, before = null, seen = 0;
  const follow = (simulation, event) => {
    if (current && event.type === 'keeperDistribution') current.source = event.kind;
    const end = current && endOf(simulation, event);
    if (end) { Object.assign(current, end); current = null; }
    if (isHighLaunch(event)) highBalls.push(current = launchOf(event));
  };
  return { highBalls, watch(simulation) {
    const { events, ball } = simulation;
    if (current && passesOverSomebody(simulation, before)) current.overAHead = true;
    for (; seen < events.length; seen++) follow(simulation, events[seen]);
    if (current && hasBounced(before, ball)) { current.end = 'grass'; current = null; }
    before = { position: { ...ball.position }, height: ball.height, verticalVelocity: ball.verticalVelocity };
  } };
}

const hasBounced = (before, ball) => before?.verticalVelocity < 0 && ball.verticalVelocity >= 0;
const isHighLaunch = event => LAUNCHES.includes(event.type) && (event.type !== 'pass' || !!event.lofted);

// The engine writes on the pass itself whether it was a cross, in the same step in which it is struck.
function launchOf({ type, fromId, teamId, fromPos, toPos, restartKind, cross, style }) {
  return { source: sourceOf({ type, restartKind, cross, style, metres: metres(fromPos, toPos) }), fromId, teamId, overAHead: false, end: null };
}

function sourceOf({ type, restartKind, cross, style, metres: distance }) {
  if (type === 'clearance') return 'clearance';
  if (type === 'keeperPunch') return 'punch';
  if (restartKind) return restartKind;
  if (cross) return 'cross';
  if (style === 'header') return 'headed pass';
  return distance >= LONG_METRES ? 'long pass' : 'short lob';
}

function endOf(simulation, event) {
  if (event.type === 'ballOut') return { end: 'out' };
  if (event.type === 'firstTouch') return touchedBy(simulation, event, { id: event.toId, part: event.kind ?? 'foot' });
  if (event.type === 'aerialContact') return touchedBy(simulation, event, { id: event.fromId, part: PARTS[event.kind] });
  if (HANDS.includes(event.type)) return touchedBy(simulation, event, { id: event.fromId, part: 'hands' });
  return LAUNCHES.includes(event.type) || ['shot', 'block', 'post', 'goal', 'foul', 'offside'].includes(event.type) ? { end: event.type } : null;
}

function touchedBy({ teams, ball }, { fromPos, toPos, type, height = ball.height }, { id, part }) {
  const team = teams.find(({ players }) => players.some(player => player.id === id)), player = team?.players.find(one => one.id === id), place = type === 'firstTouch' ? toPos : fromPos;
  const rival = teams.find(({ id: teamId }) => teamId !== team?.id);
  return { end: part, height, byTeamId: team?.id, byKeeper: player?.slot === 'GK', inOwnBox: !!team && isInTheBox({ position: place }, team), inTheirBox: !!rival && isInTheBox({ position: place }, rival) };
}

// Whether the ball flew over a man in this step, out of his reach by no more than a good leap.
function passesOverSomebody({ teams, ball }, before) {
  if (!before) return false;
  const men = teams.flatMap(({ players }) => players.filter(({ sentOff }) => !sentOff));
  return Array.from({ length: SAMPLES_A_STEP }, (_, index) => between(before, ball, (index + 1) / SAMPLES_A_STEP))
    .some(({ position, height }) => height > reachableHeight && height <= HIGHEST_JUMP_METRES && men.some(man => metres(man.position, position) <= OVER_HEAD_METRES));
}

const mix = (from, to, share) => from + (to - from) * share;
const between = (from, to, share) => ({ height: mix(from.height, to.height, share), position: { x: mix(from.position.x, to.position.x, share), y: mix(from.position.y, to.position.y, share) } });

module.exports = { highBallWatcher };
