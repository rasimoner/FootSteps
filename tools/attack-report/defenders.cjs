// What the team without the ball does about it, for the attack report.
const { clock } = require('../../src/data/match-sim.json');
const { carrierId, defendingTeam, metres, onThePitch } = require('../defence-report/moments.cjs');

const EVERY_STEPS = Math.round(1 / clock.stepSeconds), WAITED_STEPS = Math.round(8 / clock.stepSeconds), FACES_WITHIN_METRES = 3;

/* How soon the team without the ball has it again: from every second in which a field player of the other one has it at his feet in open play,
   whether somebody of theirs has it within the next eight, before the referee gives it back or it goes out. */
function regainWatcher() {
  const moments = [];
  let open = [], steps = 0, seen = 0;
  return { moments, watch(simulation) {
    const { ball, events } = simulation, fouls = events.slice(seen).filter(({ type }) => type === 'foul');
    seen = events.length;
    const hasIt = simulation.teams.find(({ players }) => players.some(({ id }) => id === (ball.heldBy ?? carrierId(simulation))))?.id;
    const settled = open.filter(moment => settle(moment, { hasIt, fouls, restart: ball.restart, step: steps }));
    if (settled.length) open = open.filter(moment => !settled.includes(moment));
    const team = defendingTeam(simulation);
    if (steps++ % EVERY_STEPS || !team || hasIt == null || hasIt === team.id || isKeeper(simulation)) return;
    const moment = { teamId: team.id, since: steps - 1, end: null };
    open.push(moment);
    moments.push(moment);
  } };
}

const isKeeper = simulation => simulation.teams.some(({ players }) => players.some(({ id, slot }) => slot === 'GK' && id === carrierId(simulation)));

function settle(moment, { hasIt, fouls, restart, step }) {
  if (hasIt === moment.teamId) moment.end = 'won';
  else if (fouls.some(({ teamId }) => teamId !== moment.teamId)) moment.end = 'foul';
  else if (restart || fouls.length) moment.end = 'stopped';
  else if (step - moment.since >= WAITED_STEPS) moment.end = 'they keep it';
  return moment.end != null;
}

/* How near somebody of the other team is when a pass comes to its man. */
function receptionWatcher() {
  const receptions = [];
  let flight = null;
  return { receptions, watch(simulation) {
    const { ball, teams } = simulation, owner = ball.ownerId != null && flight && teams.find(({ id }) => id === flight.teamId).players.find(({ id }) => id === ball.ownerId);
    if (owner && owner.id !== flight.fromId && owner.slot !== 'GK') receptions.push({ metres: nearestRival(simulation, owner), passed: metres(flight.fromPos, owner.position) });
    flight = ball.flight;
  } };
}

const nearestRival = ({ teams }, { teamId, position }) => Math.min(...onThePitch(teams.find(({ id }) => id !== teamId)).map(rival => metres(rival.position, position)));

/* How long the defenders of every skill stand before the man with the ball: their tackles have to be counted against that. */
function facingWatcher() {
  const facing = [];
  let steps = 0;
  return { facing, watch(simulation) {
    const team = defendingTeam(simulation), carrier = simulation.teams.flatMap(({ players }) => players).find(({ id }) => id === carrierId(simulation));
    if (steps++ % EVERY_STEPS || !team || !carrier || carrier.teamId === team.id) return;
    for (const { slot, position, attributes } of onThePitch(team)) if (slot !== 'GK' && metres(position, carrier.position) <= FACES_WITHIN_METRES) facing.push(attributes.tackling);
  } };
}

/* Every tackle of a match, with what became of it and how good a tackler he was who made it. */
function tacklesOf({ events, teams, departed }) {
  const players = new Map([...teams.flatMap(team => team.players), ...departed].map(player => [player.id, player]));
  return events.filter(({ type }) => type === 'tackle').map(({ fromId, kind, result, contact }) => ({ kind, result, contact, skill: players.get(fromId).attributes.tackling }));
}

// `seen` has everything the watchers have written down by the end of the match.
function defenceWatcher() {
  const { moments: regains, ...regain } = regainWatcher(), { receptions, ...reception } = receptionWatcher(), { facing, ...face } = facingWatcher();
  return { seen: { regains, receptions, facing }, watch(simulation) { for (const watcher of [regain, reception, face]) watcher.watch(simulation); } };
}

module.exports = { defenceWatcher, facingWatcher, receptionWatcher, regainWatcher, tacklesOf };
