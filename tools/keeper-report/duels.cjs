const { metres, onThePitch, carrierId, defendingTeam, depthOf, placeAt } = require('../defence-report/moments.cjs');

const NEAR_GOAL_METRES = 25, COVERS_WITHIN_METRES = 2.5, LASTS_SECONDS = 0.5, OVER_AFTER_SECONDS = 3, TURNS_ABOVE_SPEED = 1;
const ENDS = { goal: 'goal', save: 'saved', post: 'post', wide: 'wide', keeperClaim: 'taken by the keeper', tackle: 'a defender', block: 'a defender', foul: 'foul' };

/* Every time a man with the ball comes at the keeper with no defender between him and the goal: how it ends, how far out the keeper is when
   he shoots, and how often the keeper changes between coming and going back on the way. */
function duelWatcher() {
  const duels = [];
  let open = null;
  return { duels, watch(simulation) {
    if (open) open = follow(open, simulation, duels);
    open ??= begin(simulation);
  } };
}

function begin(simulation) {
  const team = defendingTeam(simulation);
  if (!team || !isAlone(simulation, team)) return null;
  return { team, attackerId: carrierId(simulation), since: simulation.time, lastAlone: simulation.time, turns: 0, way: 0, fromIndex: simulation.events.length, shotAt: null };
}

function isAlone(simulation, team) {
  const { ball: { position } } = simulation, goal = placeAt(0, 0, team);
  return carrierId(simulation) != null && metres(position, goal) <= NEAR_GOAL_METRES && onThePitch(team).every(player => !stands(player.position, position, goal));
}

// Whether he stands between the ball and the goal, or as good as.
function stands(place, ball, goal) {
  const x = goal.x - ball.x, y = goal.y - ball.y, share = ((place.x - ball.x) * x + (place.y - ball.y) * y) / (x * x + y * y);
  return share > 0 && metres(place, { x: ball.x + x * Math.min(1, share), y: ball.y + y * Math.min(1, share) }) <= COVERS_WITHIN_METRES;
}

function follow(duel, simulation, duels) {
  const { time } = simulation, since = simulation.events.slice(duel.fromIndex), end = since.find(event => ENDS[event.type] && (event.type !== 'tackle' || event.success));
  noteKeeper(duel, { shot: since.find(({ type, fromId }) => type === 'shot' && fromId === duel.attackerId) });
  if (isAlone(simulation, duel.team)) duel.lastAlone = time;
  if (!end && time - duel.lastAlone < OVER_AFTER_SECONDS) return duel;
  if (duel.lastAlone - duel.since >= LASTS_SECONDS || duel.shotAt) duels.push({ end: end ? ENDS[end.type] : 'nothing', threw: since.some(({ type }) => type === 'keeperSmother'), turns: duel.turns, shot: duel.shotAt });
  return null;
}

// Until the shot: which way he goes, and where he is when it comes.
function noteKeeper(duel, { shot }) {
  if (duel.shotAt) return;
  const { team } = duel, { position, velocity } = team.players.find(({ slot }) => slot === 'GK'), way = Math.abs(velocity.x) < TURNS_ABOVE_SPEED ? duel.way : Math.sign(velocity.x * team.direction);
  if (way !== duel.way && duel.way) duel.turns++;
  duel.way = way;
  if (shot) duel.shotAt = { metres: metres(shot.fromPos, placeAt(0, 0, team)), out: depthOf(position, team) };
}

module.exports = { duelWatcher, isAlone };
