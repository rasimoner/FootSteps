const { clock } = require('../../src/data/match-sim.json');
const { takeHand, stickTo } = require('./hand.cjs');
const { MEN, metres, theOthers, usersTeam } = require('./moments.cjs');

const WATCHED_SECONDS = 3, RUN_AT_HIM_SECONDS = 2.5, SEEN_METRES = [2, 9], AHEAD_COSINE = 0.7, PAST_METRES = 0.5, STRIDE_METRES = 0.7;
const MOVES = { none: null, stepover: { action: 'skill', kind: 'stepover' }, roulette: { action: 'skill', kind: 'roulette' }, cruyff: { action: 'skill', kind: 'cruyff' }, rainbow: { action: 'skill', kind: 'rainbow' }, dash: { action: 'dash', kind: 'dash' } };
// How near the man has come when the button is let go.
const DISTANCES = [3.1, 2.4, 1.7];

/* From one moment: he runs at the defender ahead of him, and lets a move go when that one has come so near. Whether he is past him with
   the ball afterwards, or has lost it. */
function moveFrom(game, { checkpoint }) {
  return Object.keys(MOVES).flatMap(kind => DISTANCES.map(distance => moveOnce(game, checkpoint, { kind, distance }))).filter(Boolean);
}

function moveOnce(game, checkpoint, { kind, distance }) {
  const hand = takeHand(game, checkpoint), { simulation } = hand, man = MEN.holding(simulation), rival = rivalAhead(simulation, man, usersTeam(simulation).direction);
  if (!rival || !hasRunAt(hand, { man, rival, distance })) return null;
  const course = wayTo(man, rival), before = { gap: metres(man.position, rival.position), closing: closingSpeed(man, rival, course), isTackling: !!rival.duel.tackle, speed: Math.hypot(man.velocity.x, man.velocity.y), skill: (man.attributes.dribbling + man.attributes.technique) / 2, state: rival.duel.state };
  const since = simulation.events.length, start = { ...man.position }, steps = [];
  hand.play({ stick: stickTo(course), button: MOVES[kind] ?? {}, seconds: WATCHED_SECONDS, until: () => !!simulation.ball.restart || !!simulation.referee.stoppage }, () => steps.push(lookAt(simulation, { man, rival, course, start })));
  const events = simulation.events.slice(since);
  return { kind, distance, ...before, ...read(steps), isFouled: events.some(({ type, toId }) => type === 'foul' && toId === man.id), isDone: ['none', 'dash'].includes(kind) || events.some(event => event.type === 'skill' && event.kind === kind) };
}

const wayTo = (man, rival) => Math.atan2(rival.position.y - man.position.y, rival.position.x - man.position.x);

// Runs at him until he is that near; not so when the ball is lost on the way or they have come nearer than that in one stride.
function hasRunAt({ simulation, step }, { man, rival, distance }) {
  const gap = () => metres(man.position, rival.position), has = () => holderOf(simulation) === man.id;
  for (let tick = 0; tick < RUN_AT_HIM_SECONDS / clock.stepSeconds && has() && gap() > distance; tick++) step(stickTo(wayTo(man, rival)));
  return has() && gap() <= distance && gap() >= distance - STRIDE_METRES;
}

const holderOf = ({ ball }) => ball.ownerId ?? ball.carry?.playerId;

// The nearest one between him and the goal he plays at.
function rivalAhead(simulation, man, direction) {
  const [least, most] = SEEN_METRES;
  return theOthers(simulation).players.filter(({ slot, sentOff }) => slot !== 'GK' && !sentOff).map(player => ({ player, gap: metres(player.position, man.position), ahead: (player.position.x - man.position.x) * direction }))
    .filter(({ gap, ahead }) => gap >= least && gap <= most && ahead >= gap * AHEAD_COSINE).toSorted((left, right) => left.gap - right.gap)[0]?.player;
}

const closingSpeed = (man, rival, course) => (man.velocity.x - rival.velocity.x) * Math.cos(course) + (man.velocity.y - rival.velocity.y) * Math.sin(course);

function lookAt(simulation, { man, rival, course, start }) {
  const ahead = ({ position }) => (position.x - start.x) * Math.cos(course) + (position.y - start.y) * Math.sin(course), holder = holderOf(simulation);
  return { hasIt: holder === man.id, isLost: holder != null && !usersTeam(simulation).players.some(({ id }) => id === holder), isPast: ahead(man) - ahead(rival) > PAST_METRES };
}

function read(steps) {
  const past = steps.findIndex(({ hasIt, isPast }) => hasIt && isPast), lost = steps.findIndex(({ isLost }) => isLost);
  const became = past >= 0 && (lost < 0 || past < lost) ? 'past' : lost >= 0 ? 'lost' : 'neither';
  return { became, seconds: became === 'past' ? (past + 1) * clock.stepSeconds : null, isKept: lost < 0 };
}

module.exports = { moveFrom, MOVES };
