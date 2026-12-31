import ATTACK_DATA from '../../data/match-sim-attack.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { effectiveCareerSkill } from './career-attributes.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { standsOffside } from './offside-line.js';
import { metresOfPressure } from './pressing-distance.js';
import { evaluateSimulationShot } from './shot-evaluation.js';
import { drawSimulationRandom, simulationRuntime } from './simulation-runtime.js';

const { betterPlaced, patience, fromFar } = ATTACK_DATA.chance, { maximum } = MATCH_SIM_DATA.attributes;

/* What a man does with his sight of goal: he gives it to a team-mate who is clearly better placed, takes it nearer while nobody stops him, has a
   go from far out if he has the foot for it, or lets a poor chance go while he can still play it to somebody. Null when there is nothing to it
   but the shot itself. */
export function chooseWithChance(simulation, owner, { shot, dribble, passes }) {
  if (!usesCareerGameplayRules(simulation) || shot.distance > betterPlaced.withinMetres) return null;
  const mate = betterPlacedMate(simulation, owner, { shot, passes });
  if (mate) return { selected: 'pass', pass: mate };
  if (goesNearer(simulation, owner, { shot, dribble })) return { selected: 'dribble' };
  if (triesFromFar(simulation, owner, shot)) return { selected: 'shot' };
  return shot.xg < patience.poorXg && passes.some(isOn) ? { isTooPoor: true } : null;
}

const isOn = ({ visible, reachable, safe }) => visible && reachable && safe;

function betterPlacedMate(simulation, owner, { shot, passes }) {
  const least = shot.xg * betterPlaced.timesBetter + betterPlaced.betterBy;
  let best = null;
  for (const pass of passes) {
    const xg = isOn(pass) ? chanceAfter(simulation, pass) : 0;
    if (xg >= least && xg > (best?.xg ?? 0)) best = { ...pass, xg };
  }
  return best;
}

// What the shot of the one who gets it would be worth: nothing when the flag goes up.
function chanceAfter(simulation, { toId, target }) {
  const receiver = simulationRuntime(simulation).byId.get(toId);
  return standsOffside(simulation, receiver) ? 0 : evaluateSimulationShot(simulation, { ...receiver, position: target }).xg;
}

function goesNearer(simulation, owner, { shot, dribble }) {
  const isWorthIt = shot.distance > patience.nearestMetres && shot.xg < patience.enoughXg;
  return isWorthIt && dribble.progress > 0 && dribble.safeSeconds >= patience.openRoadSeconds && metresOfPressure(simulation, owner) >= patience.freeMetres;
}

// Now and then, with the goal in sight and nobody at his feet; the better he strikes a ball, the more often.
function triesFromFar(simulation, owner, { distance, blocked }) {
  if (distance < fromFar.nearestMetres || distance > fromFar.farthestMetres || blocked > fromFar.mostBlocked) return false;
  const skill = longShotSkill(owner);
  if (skill < fromFar.leastSkill || metresOfPressure(simulation, owner) < fromFar.freeMetres) return false;
  return drawSimulationRandom(simulation) < fromFar.share + (skill - fromFar.leastSkill) * fromFar.shareForSkill;
}

const longShotSkill = owner => (effectiveCareerSkill(owner, 'finishing') + effectiveCareerSkill(owner, 'technique') + effectiveCareerSkill(owner, 'strength')) / (3 * maximum);
