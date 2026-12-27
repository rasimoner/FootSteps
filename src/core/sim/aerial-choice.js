import MATCH_SIM_DATA from '../../data/match-sim.json';
import RESTART_DATA from '../../data/match-sim-restarts.json';
import { evaluateSimulationShot } from './shot-evaluation.js';
import { preparedBicycleChoice } from './bicycle.js';
import { evaluateSimulationPass } from './pass-evaluation.js';

export function chooseSimulationAerial(simulation, player, { touching, time }) {
  const kind = aerialStrikeKind(player, touching);
  if (!kind) return null;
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

// How he plays a cross that is this high when it gets to him, null when he does not strike it as it comes.
export function aerialStrikeKind(player, ball) {
  const settings = RESTART_DATA.aerial;
  if (ball.height >= settings.headHeight && ball.height <= MATCH_SIM_DATA.ball.reachableHeight) return 'header';
  if (player.attributes.technique < settings.volleyTechnique) return null;
  if (comesOffTheGrass(ball)) return 'halfVolley';
  return ball.height >= settings.volleyMinimumHeight && ball.height <= settings.volleyMaximumHeight ? 'volley' : null;
}

// A ball that has bounced is met on its way up: right off the grass on the half volley, a little higher on the volley.
export const strikeOnTheRise = ball => comesOffTheGrass(ball) ? 'halfVolley' : rises(ball) && ball.height <= RESTART_DATA.aerial.volleyMaximumHeight ? 'volley' : null;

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
