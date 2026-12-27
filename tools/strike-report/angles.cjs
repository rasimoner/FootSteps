const { ball: { radius } } = require('../../src/data/match-sim.json');

const DEGREES = 180 / Math.PI;
const wrap = angle => Math.atan2(Math.sin(angle), Math.cos(angle));

/* Every pass and shot a match step has just released: which way the body faced at the contact and which way the
   ball was sent. The angle comes from the recorded headings and positions, never from a label on the event, so
   the same measurement holds before and after the strike rules change.
   before: the time and the headings at the end of the previous step; a contact inside the step reads between the two. */
function releasedStrikes(simulation, { cursor, before }) {
  const players = new Map(simulation.teams.flatMap(team => team.players).map(player => [player.id, player]));
  const strikes = [];
  for (let index = cursor; index < simulation.events.length; index++) {
    const event = simulation.events[index];
    // Somebody fouled as he plays the ball away may be hurt and off the field before the step is over.
    if (isGroundRelease(event) && players.has(event.fromId)) strikes.push(describeStrike(simulation, index, { player: players.get(event.fromId), before }));
  }
  return strikes;
}

function describeStrike(simulation, index, { player, before }) {
  const event = simulation.events[index], { technique = null, foot = null } = event.strike ?? {};
  const signed = wrap(Math.atan2(event.toPos.y - event.fromPos.y, event.toPos.x - event.fromPos.x) - headingAt(simulation, { event, player, before }));
  return { index, type: event.type, time: event.time, playerId: player.id, teamId: event.teamId, group: strikeGroup(simulation, index, player),
    style: event.style ?? null, technique, foot, degrees: Math.abs(signed) * DEGREES, side: Math.sign(signed) };
}

function isGroundRelease(event) {
  if (!['pass', 'shot'].includes(event.type) || event.restartKind || event.temporaryRestart) return false;
  return !['header', 'bicycle'].includes(event.style) && (event.height ?? 0) <= radius;
}

function headingAt(simulation, { event, player, before }) {
  const previous = before.headings.get(player.id);
  if (previous == null || event.time >= simulation.time) return player.heading;
  const share = (event.time - before.time) / (simulation.time - before.time);
  return previous + wrap(player.heading - previous) * share;
}

function rememberHeadings(simulation) {
  return { time: simulation.time, headings: new Map(simulation.teams.flatMap(team => team.players).map(player => [player.id, player.heading])) };
}

function strikeGroup(simulation, index, player) {
  const event = simulation.events[index];
  const neighbours = [simulation.events[index - 1], simulation.events[index + 1]].filter(other => other?.fromId === event.fromId);
  const beside = type => neighbours.find(other => other.type === type);
  if (beside('kickoff')) return 'kickoff';
  if (beside('keeperDistribution')) return beside('keeperDistribution').kind === 'throw' ? 'keeperThrow' : 'keeperPunt';
  if (player.slot === 'GK') return 'keeperPass';
  if (event.type === 'shot') return 'shot';
  if (event.cross || beside('cross')) return 'cross';
  return event.style ? 'styledPass' : 'pass';
}

function angleTable(strikes) {
  const table = {};
  for (const strike of strikes) {
    const row = table[strike.group] ??= { count: 0, over45: 0, over60: 0, over90: 0, unsuited: 0 };
    row.count++;
    row.over45 += strike.degrees > 45;
    row.over60 += strike.degrees > 60;
    row.over90 += strike.degrees > 90;
    row.unsuited += strike.group !== 'keeperThrow' && strike.degrees > 60 && !suitsAngle(strike);
  }
  return table;
}

/* A strike beyond sixty degrees is a football action only when a named technique reaches that way. */
const REACH = { front: [0, 60], inside: [0, 115], outside: [0, 90], heel: [110, 180], backheel: [90, 180] };
function suitsAngle({ technique, style, degrees }) {
  const [from, to] = REACH[style === 'backheel' ? 'backheel' : technique] ?? REACH.front;
  return degrees >= from && degrees <= to;
}

module.exports = { releasedStrikes, rememberHeadings, angleTable, suitsAngle, wrap, DEGREES };
