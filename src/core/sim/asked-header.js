import AERIAL from '../../data/aerial-play.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { pointDistance } from './geometry.js';
import { foreheadTurn, headerSpeed } from './header-flight.js';
import { goalAhead, headerAim, headerAtCorner, headerAway, headerAwayTo, headerToMate, headerToNearest, insidePitch } from './header-choice.js';
import { aimedLateral, isStickHeld } from './manual-shot-aim.js';
import { metresFromOwnGoal } from './own-goal.js';
import { simulationRuntime } from './simulation-runtime.js';
import { airRequestOf } from './steered-man.js';

const { asked: { shot: shotSettings, pass: passSettings }, shot: { insidePostMetres }, clear: { withinMetres } } = AERIAL, { goalWidth } = MATCH_SIM_DATA.pitch;
const WAYS = { shot: shootAsAsked, pass: passAsAsked, through: passAsAsked, clear: clearAsAsked };

const teamOf = ({ teams }, { teamId }) => teams.find(({ id }) => id === teamId);

/* What the man whom the player plays does with a ball that he has his head to. With nothing asked for he never shoots: he brings it down to a man of his,
   and gets it away when it was theirs or when it is before his own goal. */
export function chooseAskedHeader(simulation, player, met) {
  const asked = airRequestOf(simulation, player);
  return asked && WAYS[asked.action](simulation, player, { ...met, asked }) || safeHeader(simulation, player, met);
}

function safeHeader(simulation, player, met) {
  const team = teamOf(simulation, player), isOurs = simulation.ball.teamId === team.id && metresFromOwnGoal(met.place, team) > withinMetres;
  return isOurs && (headerToMate(simulation, player, { ...met, team, mustClear: false }) || headerToNearest(simulation, player, { ...met, team })) || headerAway(simulation, player, { ...met, team });
}

/* What he turns to before he leaves the ground: what he has been asked for, or else what any other man would turn to. */
export function askedAim(simulation, { player, team, place }) {
  const asked = airRequestOf(simulation, player);
  if (asked?.action === 'shot') return goalAhead(team);
  if (asked?.action === 'clear' && isStickHeld(asked)) return aheadOf(place, asked, withinMetres);
  return mateOf(simulation, asked)?.position ?? headerAim(simulation, { team, place });
}

const mateOf = (simulation, asked) => asked?.receiverId == null ? null : simulationRuntime(simulation).byId.get(asked.receiverId);
const aheadOf = (place, { x, y }, metres) => { const length = Math.hypot(x, y); return { x: place.x + x / length * metres, y: place.y + y / length * metres }; };

/* The corner his thumb shows, null when it shows none. */
export function askedCorner(simulation, player, { place, asked }) {
  const goal = goalAhead(teamOf(simulation, player)), corner = goalWidth / 2 - insidePostMetres;
  const lateral = asked && isStickHeld(asked) ? aimedLateral(place, { stick: asked, direction: Math.sign(goal.x), corner }) : null;
  return lateral == null ? null : { x: goal.x, y: lateral };
}

// Up goes over the keeper, right is hard, down is down on to the grass.
function shootAsAsked(simulation, player, { asked, ...met }) {
  if (pointDistance(met.place, goalAhead(teamOf(simulation, player))) > shotSettings.farthestMetres) return null;
  const { kind } = asked, shot = headerAtCorner(simulation, player, { ...met, corner: askedCorner(simulation, player, { place: met.place, asked }), isDown: kind === 'placed' });
  if (kind === 'chip') return { ...shot, manner: 'lob', option: { ...shot.option, power: shot.option.power * shotSettings.lobPower, target: { ...shot.option.target, height: shotSettings.lobHeight } } };
  return kind === 'hard' ? { ...shot, option: hardHit(shot.option) } : shot;
}

function hardHit({ power, errorShares: { angle, height }, ...option }) {
  return { ...option, power: power * shotSettings.hardPower, errorShares: { angle: angle * shotSettings.hardStrays, height: height * shotSettings.hardStrays } };
}

/* Down to the feet of the man he shows, or on ahead of one who runs. */
function passAsAsked(simulation, player, { asked, place, velocity, quality }) {
  const mate = mateOf(simulation, asked), isOnAhead = asked.action === 'through';
  if (!mate) return null;
  const seconds = isOnAhead ? passSettings.throughSeconds : passSettings.leadSeconds, ahead = isOnAhead ? teamOf(simulation, player).direction * passSettings.throughMetres : 0;
  const target = insidePitch({ x: mate.position.x + mate.velocity.x * seconds + ahead, y: mate.position.y + mate.velocity.y * seconds }), contact = { place, velocity };
  if (pointDistance(place, target) > passSettings.farthestMetres) return null;
  const strained = Math.max(0, 1 - foreheadTurn(player, contact, target) * passSettings.strainedPerTurn);
  return { kind: 'header', result: 'pass', manner: isOnAhead ? 'flickOn' : 'lay', option: { toId: mate.id, target, lofted: true, speed: headerSpeed(player, contact, { target, quality: quality * strained }) } };
}

// Where his thumb points, as far as it goes.
function clearAsAsked(simulation, player, { asked, ...met }) {
  return isStickHeld(asked) ? headerAwayTo(player, met, Math.atan2(asked.y, asked.x)) : null;
}
