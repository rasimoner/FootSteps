import MATCH_SIM_DATA from '../../data/match-sim.json';
import { effectiveCareerSkill } from './career-attributes.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { clampSimValue } from './geometry.js';
import { simulationOwnerPressure } from './pass-evaluation.js';
import { drawSimulationRandom, simulationRuntime } from './simulation-runtime.js';

const { ball: { firstTouch: settings }, attributes: { maximum }, passing: { pressureDistance } } = MATCH_SIM_DATA;
const missing = (player, skill) => 1 - effectiveCareerSkill(player, skill) / maximum;

// How likely the ball gets away from him: the harder it comes and the closer an opponent is, the more a poor touch shows.
export function firstTouchRisk(simulation, player, { velocity, verticalVelocity }) {
  const speed = Math.hypot(velocity.x, velocity.y, verticalVelocity), pressed = usesCareerGameplayRules(simulation) ? settings.pressureRisk * pressureAt(simulation, player) : 0;
  return clampSimValue(missing(player, 'firstTouch') * (settings.baseRisk + settings.speedRisk * speed / settings.referenceSpeed + pressed) + missing(player, 'technique') * settings.techniqueRisk, 0, settings.maximumRisk);
}

// 1 with an opponent on top of him, 0 with nobody within `pressedMetres`.
function pressureAt(simulation, player) {
  const metres = (1 - simulationOwnerPressure(simulation, player)) * pressureDistance;
  return Math.max(0, 1 - metres / settings.pressedMetres);
}

/* Which way the player shows with his stick while the ball is on its way to one of his men, in radians; null while the stick rests, and
   for everybody he does not play. */
export function shownWay(simulation, player, control) {
  const stick = control?.stick, holder = simulationRuntime(simulation).byId.get(control?.playerId);
  return stick?.strength && holder?.teamId === player.teamId && usesCareerGameplayRules(simulation) ? Math.atan2(stick.y, stick.x) : null;
}

/* The velocity of a ball that gets away from him: on the way it came, or roughly the way he meant to take it along. */
export function strayTouch(simulation, { velocity }, way) {
  const [meant, spread] = way == null ? [Math.atan2(velocity.y, velocity.x), settings.deflectionAngle] : [way, settings.shownSpread];
  const angle = meant + (drawSimulationRandom(simulation) * 2 - 1) * spread, speed = Math.max(settings.minimumDeflectionSpeed, Math.hypot(velocity.x, velocity.y) * settings.deflectionSpeedFactor);
  return { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed };
}
