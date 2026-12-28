const { clock } = require('../../src/data/match-sim.json');
const { running } = require('../../src/data/match-sim-skills.json');
const { takeHand, stickTo } = require('./hand.cjs');
const { MEN, metres, theOthers, usersTeam } = require('./moments.cjs');

const WATCHED_SECONDS = 3, RUN_AT_HIM_SECONDS = 2.5, SEEN_METRES = [2, 9], AHEAD_COSINE = 0.7, PAST_METRES = 0.5, STRIDE_METRES = 0.7;
const skill = kind => ({ action: 'skill', kind });
const MOVES = { none: null, stepover: skill('stepover'), roulette: skill('roulette'), cruyff: skill('cruyff'), rainbow: skill('rainbow'), dash: { action: 'dash', kind: 'dash' } };
// How near the man has come when the button is let go.
const DISTANCES = [5, 4, 3.1, 2.4, 1.7, 1.1];
/* How far the man is from the ball when he has to make up his mind, for a move that comes in time. Who turns away from him is rid of him
   rather than past him. */
const IN_TIME = { ...Object.fromEntries(Object.entries(running.moves).map(([kind, { fools }]) => [kind, fools])), none: running.moves.stepover.fools };
const TURNS_AWAY = { kind: 'cruyff', afterSeconds: 1, metres: 2.5 };

/* From one moment: he runs at the defender ahead of him, and lets a move go when that one has come so near. Whether he is past him with
   the ball afterwards, or has lost it, and whether the move came in time. */
function moveFrom(game, { checkpoint }) {
  return Object.keys(MOVES).flatMap(kind => DISTANCES.map(distance => moveOnce(game, checkpoint, { kind, distance }))).filter(Boolean);
}

function moveOnce(game, checkpoint, { kind, distance }) {
  const hand = takeHand(game, checkpoint), { simulation } = hand, man = MEN.holding(simulation), ahead = rivalAhead(simulation, man, usersTeam(simulation).direction);
  if (!ahead || !hasRunAt(hand, { man, rival: ahead, distance })) return null;
  const course = wayTo(man, ahead), since = simulation.events.length, start = { ...man.position }, gaps = gapsToBall(simulation);
  hand.step({ ...stickTo(course), ...MOVES[kind] });
  const rival = meantBy(simulation) ?? ahead, watched = { man, rival, course, start }, steps = [lookAt(simulation, watched)];
  hand.play({ stick: stickTo(course + turnedAway(simulation, kind)), seconds: WATCHED_SECONDS, until: () => !!simulation.ball.restart || !!simulation.referee.stoppage }, () => steps.push(lookAt(simulation, watched)));
  const events = simulation.events.slice(since), isDone = !MOVES[kind] || kind === 'dash' || events.some(event => event.type === 'skill' && event.kind === kind);
  return { kind, distance, ...read(steps, kind), timing: timingOf([gaps.get(rival.id), ...steps.map(({ gap }) => gap)], kind), isFouled: events.some(({ type, toId }) => type === 'foul' && toId === man.id), isDone };
}

// Whoever cuts the ball back behind him goes on that way, not at the man again.
function turnedAway({ ball: { carry } }, kind) {
  const { contacts } = running.moves[TURNS_AWAY.kind];
  return kind === TURNS_AWAY.kind && carry?.skill ? contacts.at(-1).angle * carry.skill.side : 0;
}

// The game says to whom he does it: the one who is in his way first.
const meantBy = simulation => theOthers(simulation).players.find(({ id }) => id === simulation.ball.carry?.skill?.defenderId);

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

function lookAt(simulation, { man, rival, course, start }) {
  const ahead = ({ position }) => (position.x - start.x) * Math.cos(course) + (position.y - start.y) * Math.sin(course), holder = holderOf(simulation);
  return { gap: metres(simulation.ball.position, rival.position), isFooled: rival.duel.unsteady?.kind === 'wrongFooted', hasIt: holder === man.id,
    isLost: holder != null && !usersTeam(simulation).players.some(({ id }) => id === holder), isPast: ahead(man) - ahead(rival) > PAST_METRES };
}

const stepAt = seconds => Math.round(seconds / clock.stepSeconds) - 1;

function read(steps, kind) {
  const isRid = ({ isPast, gap }, index) => isPast || kind === TURNS_AWAY.kind && index >= stepAt(TURNS_AWAY.afterSeconds) && gap >= TURNS_AWAY.metres;
  const past = steps.findIndex((step, index) => step.hasIt && isRid(step, index)), lost = steps.findIndex(({ isLost }) => isLost);
  const became = past >= 0 && (lost < 0 || past < lost) ? 'past' : lost >= 0 ? 'lost' : 'neither';
  return { became, seconds: became === 'past' ? (past + 1) * clock.stepSeconds : null, isKept: lost < 0, isFooled: steps.some(({ isFooled }) => isFooled) };
}

const gapsToBall = simulation => new Map(theOthers(simulation).players.map(({ id, position }) => [id, metres(position, simulation.ball.position)]));

// `gaps` holds how far he was from the ball when the button was let go, and after every step from then on.
function timingOf(gaps, kind) {
  const { at, nearest, farthest } = IN_TIME[kind], gap = gaps[Math.min(Math.round(at / clock.stepSeconds), gaps.length - 1)];
  return gap < nearest ? 'late' : gap > farthest ? 'early' : 'in time';
}

module.exports = { moveFrom, MOVES };
