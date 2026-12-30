const { pitch } = require('../../src/data/match-sim.json');

const AFTER_THROW_SECONDS = 12;
const ENDS_CROSS = ['keeperClaim', 'keeperPunch', 'firstTouch', 'aerialContact', 'save', 'ballOut', 'goal', 'foul', 'offside'], ENDS_SHOT = ['goal', 'save', 'wide', 'post', 'block', 'ballOut'];

const isKeeper = (simulation, id) => simulation.teams.some(({ players }) => players.some(player => player.id === id && player.slot === 'GK'));

// Who has a cross in the end: the keeper's hands, his fists, or somebody's head or foot while he stays.
function crossesOf(simulation) {
  const { events } = simulation;
  return events.flatMap((event, index) => {
    if (event.type !== 'cross') return [];
    const end = events.slice(index + 1).find(({ type }) => ENDS_CROSS.includes(type)), byKeeper = end && isKeeper(simulation, end.type === 'firstTouch' ? end.toId : end.fromId);
    return [{ end: byKeeper ? end.type === 'keeperPunch' ? 'punched' : 'taken' : whoHasIt(simulation, event, end) }];
  });
}

function whoHasIt(simulation, cross, end) {
  if (!end || ['ballOut', 'foul', 'offside'].includes(end.type)) return 'nobody';
  return attacks(simulation, { event: cross, end }) ? 'attacker' : 'defender';
}

function attacks({ teams }, { event, end }) {
  const id = end.type === 'firstTouch' ? end.toId : end.fromId, teamOf = player => teams.find(({ players }) => players.some(other => other.id === player))?.id;
  return teamOf(id) === teamOf(event.fromId);
}

// What becomes of a ball he throws or kicks out: does his team still have it, and does it get to a shot from it?
function deliveriesOf({ events, teams }) {
  return events.flatMap((event, index) => {
    if (event.type !== 'keeperDistribution') return [];
    const later = events.slice(index + 1).filter(({ time }) => time - event.time <= AFTER_THROW_SECONDS), claim = events.slice(0, index).findLast(({ type, fromId }) => type === 'keeperClaim' && fromId === event.fromId);
    const own = teams.find(({ players }) => players.some(({ id }) => id === event.fromId)), first = later.find(({ type }) => type === 'firstTouch');
    return [{ kind: event.kind, heldSeconds: claim ? event.time - claim.time : null, arrives: first?.toId === event.toId, shot: later.some(({ type, teamId }) => type === 'shot' && teamId === own.id) }];
  });
}

// Every shot of open play, with what the keeper made of it. An older version did not say how he saw it.
const SEEN = { early: null, hidden: 0, bent: 0 };

function shotsOf({ events }) {
  const isOpenPlay = ({ type, penalty, restartKind }) => type === 'shot' && !penalty && !restartKind;
  return events.flatMap((event, index) => isOpenPlay(event) ? [shotAt(event, events.slice(index + 1))] : []);
}

function shotAt({ fromPos, xg, keeper }, later) {
  const { early, hidden, bent } = { ...SEEN, ...keeper };
  return { metres: Math.hypot(pitch.length / 2 - Math.abs(fromPos.x), fromPos.y), xG: xg, outcome: later.find(({ type }) => ENDS_SHOT.includes(type))?.type ?? null, early, hidden, bent };
}

module.exports = { crossesOf, deliveriesOf, shotsOf };
