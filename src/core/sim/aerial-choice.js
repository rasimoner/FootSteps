import MATCH_SIM_DATA from '../../data/match-sim.json';
import RESTART_DATA from '../../data/match-sim-restarts.json';
import AERIAL from '../../data/aerial-play.json';
import { evaluateSimulationShot } from './shot-evaluation.js';
import { preparedBicycleChoice } from './bicycle.js';
import { evaluateSimulationPass } from './pass-evaluation.js';
import { isAnybodysBall } from './ball-in-the-air.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { pointDistance } from './geometry.js';
import { isSteeredMan } from './steered-man.js';

const { volley: VOLLEY } = AERIAL, { volleyTechnique, volleyMinimumHeight, volleyMaximumHeight } = RESTART_DATA.aerial;
const HISTORICAL_VOLLEY = { leastTechnique: volleyTechnique, lowestMetres: volleyMinimumHeight, highestMetres: volleyMaximumHeight };

/* A cross is played as it comes, by whoever it comes to. In a career match any other ball out of the air is as well, when it drops before the goal to a man
   who is good enough to strike it, but for the one whom the player steers: he strikes when he is told to. */
export function isPlayedAsItComes(simulation, player) {
  const { ball } = simulation;
  if (player.slot === 'GK' || isSteeredMan(simulation, player)) return false;
  return !!ball.flight?.cross || usesCareerGameplayRules(simulation) && isAnybodysBall(simulation) && isInVolleyRange(simulation, player);
}

const isInVolleyRange = ({ teams }, { teamId, position }) => pointDistance(position, { x: teams.find(({ id }) => id === teamId).direction * MATCH_SIM_DATA.pitch.length / 2, y: 0 }) <= VOLLEY.farthestMetres;

export function chooseSimulationAerial(simulation, player, { touching, time }) {
  const kind = aerialStrikeKind(player, touching, volleyRules(simulation));
  if (!kind) return null;
  return simulation.ball.flight?.cross ? chooseOffCross(simulation, player, { kind, touching, time }) : kind === 'header' ? null : volleyAtGoal(simulation, player, kind);
}

function volleyAtGoal(simulation, player, kind) {
  const shot = evaluateSimulationShot(simulation, player);
  return shot.body.turn <= VOLLEY.widestTurn ? { kind, result: 'shot', option: { ...shot, style: kind, power: shot.power * RESTART_DATA.aerial.powerFactors[kind] } } : null;
}

function chooseOffCross(simulation, player, { kind, touching, time }) {
  const shot = evaluateSimulationShot(simulation, player), settings = RESTART_DATA.aerial;
  const bicycle = preparedBicycleChoice(simulation, player, { touching, time, shot });
  if (bicycle) return bicycle;
  if (shot.distance <= settings.maximumShotDistance && shot.body.turn <= settings.maximumTurn) {
    return { kind, result: 'shot', option: { ...shot, style: kind, power: shot.power * settings.powerFactors[kind] } };
  }
  if (kind === 'halfVolley') return null;
  const outlet = aerialPassOutlet(simulation, player, touching);
  return { kind, result: outlet ? 'pass' : 'clearance', option: outlet };
}

export const volleyRules = simulation => usesCareerGameplayRules(simulation) ? VOLLEY : HISTORICAL_VOLLEY;

// How he plays a cross that is this high when it gets to him, null when he does not strike it as it comes.
export function aerialStrikeKind(player, ball, volley = HISTORICAL_VOLLEY) {
  const settings = RESTART_DATA.aerial;
  if (ball.height >= settings.headHeight && ball.height <= MATCH_SIM_DATA.ball.reachableHeight) return 'header';
  if (player.attributes.technique < volley.leastTechnique) return null;
  if (comesOffTheGrass(ball)) return 'halfVolley';
  return ball.height >= volley.lowestMetres && ball.height <= volley.highestMetres ? 'volley' : null;
}

/* He who is told to strike it meets a ball that has bounced on its way up, right off the grass on the half volley and a little higher on the volley, and in
   a career match one that comes down as well. */
export const strikeAsAsked = (ball, volley = HISTORICAL_VOLLEY) => comesOffTheGrass(ball) ? 'halfVolley' : (rises(ball) || volley === VOLLEY && ball.height >= volley.lowestMetres) && ball.height <= volley.highestMetres ? 'volley' : null;

const rises = ({ verticalVelocity }) => verticalVelocity >= RESTART_DATA.aerial.halfVolley.leastRiseMetresPerSecond;
const comesOffTheGrass = ball => rises(ball) && ball.height <= RESTART_DATA.aerial.halfVolley.highestMetres;

function aerialPassOutlet(simulation, player, touching) {
  const team = simulation.teams.find(team => team.id === player.teamId), settings = RESTART_DATA.aerial;
  let best = null;
  for (const mate of team.players) {
    if (mate.id === player.id || mate.sentOff || mate.slot === 'GK') continue;
    const option = evaluateSimulationPass(simulation, { fromId: player.id, toId: mate.id, target: mate.position, lofted: true, startHeight: touching.height });
    if (!usableAerialOutlet(option, settings)) continue;
    if (option.target.x * team.direction <= player.position.x * team.direction) continue;
    if (!best || option.score > best.score) best = option;
  }
  return best;
}

function usableAerialOutlet(option, settings) {
  return option.visible && option.safe && option.reachable && option.distance <= settings.maximumPassDistance;
}
