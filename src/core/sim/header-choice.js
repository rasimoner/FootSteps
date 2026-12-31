import AERIAL from '../../data/aerial-play.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { simulationPlayerAvailable } from './duel-state.js';
import { clampSimValue, pointDistance } from './geometry.js';
import { deflectionOf, foreheadTurn, headerSpeed } from './header-flight.js';
import { aerialSkill } from './leap-body.js';
import { metresFromOwnGoal, ownGoal } from './own-goal.js';
import { standsOffside } from './offside-line.js';
import { evaluateSimulationShot } from './shot-evaluation.js';
import { drawSimulationRandom } from './simulation-runtime.js';

const { shot: shotSettings, pass: passSettings, clear: clearSettings } = AERIAL, { pitch } = MATCH_SIM_DATA, RADIANS = Math.PI / 180;

export const goalAhead = ({ direction }) => ({ x: direction * pitch.length / 2, y: 0 });
const cornersOf = team => [-1, 1].map(side => ({ x: goalAhead(team).x, y: side * (pitch.goalWidth / 2 - shotSettings.insidePostMetres) }));
export const insidePitch = ({ x, y }) => ({ x: clampSimValue(x, -pitch.length / 2, pitch.length / 2), y: clampSimValue(y, -pitch.width / 2, pitch.width / 2) });

const isInRange = (team, place) => pointDistance(place, goalAhead(team)) <= shotSettings.farthestMetres && Math.abs(place.x - goalAhead(team).x) >= Math.abs(place.y) * shotSettings.leastDepthShare;

// What he gets his body round to before he leaves the ground: the goal when he is near enough to it, and otherwise the way his team plays.
export function headerAim({ ball }, { team, place }) {
  if (ball.teamId === team.id && isInRange(team, place)) return goalAhead(team);
  const goal = ownGoal(team), away = pointDistance(place, goal) || 1;
  return ball.teamId === team.id ? goalAhead(team) : { x: place.x + (place.x - goal.x) / away * clearSettings.farthestMetres, y: place.y + (place.y - goal.y) / away * clearSettings.farthestMetres };
}

/* What he does with a ball that he has his head to, as far as his neck turns that way and as far as he has met it well: at goal when he is near it, out
   of the way before his own, and otherwise to a man of his. */
export function chooseHeader(simulation, player, met) {
  const team = simulation.teams.find(({ id }) => id === player.teamId), { place } = met;
  const atGoal = isInRange(team, place) ? headerAtGoal(simulation, player, met) : null;
  if (atGoal) return atGoal;
  const mustClear = metresFromOwnGoal(place, team) <= clearSettings.withinMetres, pass = headerToMate(simulation, player, { ...met, team, mustClear });
  return pass ?? (mustClear || simulation.ball.teamId !== team.id ? null : headerToNearest(simulation, player, { ...met, team })) ?? headerAway(simulation, player, { ...met, team });
}

function headerAtGoal(simulation, player, met) {
  const { corner, turn, isGlanced } = cornerFor(simulation, player, met), metres = pointDistance(met.place, corner);
  if (turn > shotSettings.widestTurnDegrees * RADIANS) return null;
  const isDown = !isGlanced && met.height >= shotSettings.down.fromHeight && metres >= shotSettings.down.fromMetres && drawSimulationRandom(simulation) < shotSettings.down.share * aerialSkill(player);
  return { ...towardsCorner(simulation, player, { ...met, corner, turn, isDown }), manner: isGlanced ? 'glance' : isDown ? 'down' : 'goal' };
}

/* At goal, whatever else he could do with it: at the `corner` he is shown, or else at the one that suits him best. */
export function headerAtCorner(simulation, player, { corner, isDown = false, ...met }) {
  const aim = corner ? aimAt(player, met, corner) : cornerFor(simulation, player, met);
  return { ...towardsCorner(simulation, player, { ...met, ...aim, isDown }), manner: isDown ? 'down' : aim.isGlanced ? 'glance' : 'goal' };
}

const aimAt = (player, contact, corner) => ({ corner, turn: foreheadTurn(player, contact, corner), isGlanced: deflectionOf(contact, corner) <= shotSettings.glancedBelowDegrees * RADIANS });

// The corner that is easy for his neck and far from the keeper.
function cornerFor(simulation, player, contact) {
  const team = simulation.teams.find(({ id }) => id === player.teamId), keeper = simulation.teams.find(({ id }) => id !== team.id).players.find(({ slot, sentOff }) => slot === 'GK' && !sentOff);
  const costOf = corner => foreheadTurn(player, contact, corner) - Math.abs(corner.y - (keeper?.position.y ?? 0)) * shotSettings.awayFromKeeperWeight;
  return aimAt(player, contact, cornersOf(team).toSorted((left, right) => costOf(left) - costOf(right))[0]);
}

// From up there most of it goes over those who stand in the way of a foot.
const headedOver = seen => ({ ...seen, blocked: seen.blocked * shotSettings.blockedShare });

function towardsCorner(simulation, player, { corner, turn, isDown, quality, ...contact }) {
  const seen = headedOver(evaluateSimulationShot(simulation, player));
  return { kind: 'header', result: 'shot', option: { ...seen, style: 'header', power: headerSpeed(player, contact, { target: corner, quality }),
    target: targetOf(simulation, corner, { place: contact.place, isDown }), body: { ...seen.body, turn: turn / Math.PI }, errorShares: strayShares(quality) } };
}

function targetOf(simulation, corner, { place, isDown }) {
  if (!isDown) return { ...corner, height: shotSettings.lowest + drawSimulationRandom(simulation) * (shotSettings.highest - shotSettings.lowest) };
  const share = 1 - shotSettings.down.bouncesBeforeMetres / pointDistance(place, corner);
  return { x: place.x + (corner.x - place.x) * share, y: place.y + (corner.y - place.y) * share, height: 0 };
}

// Whoever meets it badly has less of an idea where it goes.
const strayShares = quality => ({ angle: shotSettings.straysAngle * (1 + (1 - quality) * shotSettings.straysMore), height: shotSettings.straysHeight * (1 + (1 - quality) * shotSettings.straysMore) });

/* To a man of his who has room: down to one who is near, or on into the run of one who is farther ahead. Before his own goal only a man who has a lot of
   room is worth it. */
export function headerToMate(simulation, player, { team, place, velocity, quality, mustClear }) {
  const rivals = simulation.teams.find(({ id }) => id !== team.id).players.filter(simulationPlayerAvailable), contact = { place, velocity }, leastRoom = mustClear ? passSettings.roomBeforeOwnGoal : passSettings.leastRoom;
  const mates = team.players.filter(mate => mate.id !== player.id && mate.slot !== 'GK' && simulationPlayerAvailable(mate) && !standsOffside(simulation, mate)).map(mate => {
    const target = insidePitch({ x: mate.position.x + mate.velocity.x * passSettings.leadSeconds, y: mate.position.y + mate.velocity.y * passSettings.leadSeconds }), metres = pointDistance(place, target), ahead = (target.x - place.x) * team.direction;
    const room = Math.min(...rivals.map(rival => pointDistance(rival.position, target))), turn = foreheadTurn(player, contact, target);
    return { mate, target, metres, ahead, room, worth: Math.min(room, passSettings.mostRoom) + ahead * passSettings.aheadWeight - turn * passSettings.turnCost };
  }).filter(({ metres, room, target, ahead }) => metres >= passSettings.nearestMetres && metres <= passSettings.farthestMetres && room >= leastRoom && (!mustClear || ahead > 0) && foreheadTurn(player, contact, target) <= passSettings.widestTurnDegrees * RADIANS);
  const best = mates.reduce((chosen, next) => !chosen || next.worth > chosen.worth ? next : chosen, null);
  if (!best) return null;
  const isFlickedOn = best.ahead >= passSettings.flickedOnFromMetres;
  return { kind: 'header', result: 'pass', manner: isFlickedOn ? 'flickOn' : 'lay', option: { toId: best.mate.id, target: best.target, lofted: true, speed: headerSpeed(player, contact, { target: best.target, quality }) } };
}

/* Far from his own goal nobody heads the ball away for nothing: with no man of his in much room the nearest gets it, if one is near enough. */
export function headerToNearest(simulation, player, { team, place, velocity, quality }) {
  const metresTo = ({ position }) => pointDistance(position, place), mates = team.players.filter(mate => mate.id !== player.id && mate.slot !== 'GK' && simulationPlayerAvailable(mate) && !standsOffside(simulation, mate));
  const nearest = mates.reduce((best, next) => !best || metresTo(next) < metresTo(best) ? next : best, null);
  if (!nearest || metresTo(nearest) > passSettings.farthestMetres) return null;
  const { id: toId, position, velocity: runs } = nearest, target = insidePitch({ x: position.x + runs.x * passSettings.leadSeconds, y: position.y + runs.y * passSettings.leadSeconds });
  return { kind: 'header', result: 'pass', manner: 'lay', option: { toId, target, lofted: true, speed: headerSpeed(player, { place, velocity }, { target, quality }) } };
}

/* Away from the goal, as far as it goes and where the fewest of them wait for it: rather out to the side than through the middle. */
export function headerAway(simulation, player, { team, ...met }) {
  const { place } = met, goal = ownGoal(team), upfield = Math.atan2(place.y - goal.y, place.x - goal.x);
  const ways = clearSettings.waysDegrees.map(degrees => headedAway(player, met, upfield + degrees * RADIANS));
  const rivals = simulation.teams.find(({ id }) => id !== team.id).players.filter(simulationPlayerAvailable);
  const worthOf = ({ target, turn }) => Math.min(clearSettings.mostRoom, ...rivals.map(({ position }) => pointDistance(position, target))) + metresFromOwnGoal(target, team) * clearSettings.outWeight
    + Math.abs(target.y) * clearSettings.wideWeight - Math.max(0, turn - clearSettings.easyTurnDegrees * RADIANS) * clearSettings.turnCost;
  return asClearance(ways.reduce((best, next) => worthOf(next) > worthOf(best) ? next : best));
}

const asClearance = option => ({ kind: 'header', result: 'clearance', manner: 'clear', option });

// That way, wherever it comes down.
export const headerAwayTo = (player, met, way) => asClearance(headedAway(player, met, way));

function headedAway(player, { place, velocity, quality }, way) {
  const contact = { place, velocity }, far = { x: place.x + Math.cos(way) * clearSettings.farthestMetres, y: place.y + Math.sin(way) * clearSettings.farthestMetres };
  const speed = headerSpeed(player, contact, { target: far, quality }), metres = Math.min(clearSettings.farthestMetres, speed ** 2 * clearSettings.metresPerSpeedSquared);
  return { speed, target: insidePitch({ x: place.x + Math.cos(way) * metres, y: place.y + Math.sin(way) * metres }), turn: foreheadTurn(player, contact, far) };
}
