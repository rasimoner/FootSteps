import { careerTempoProfile } from './career-tempo.js';
import { effectiveCareerSkill } from './career-attributes.js';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { simulationDeliveryFlight, recordSimulationCross } from './cross-delivery.js';
import { pointDistance } from './geometry.js';
import { drawSimulationRandom, simulationRuntime } from './simulation-runtime.js';
import { simulationOwnerPressure } from './pass-evaluation.js';
import { emitSimulationEvent } from './ball-events.js';
import { captureSimulationOffside } from './offside.js';
import { simulationNoLookPass } from './no-look-pass.js';
import { simulationPassTechniqueCue } from './pass-technique.js';
import { simulationPassPace, capGroundPassSpeed } from './pass-pace.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';

const { cos, sin } = Math;

export function releaseSimulationPass(simulation, owner, { autonomous, ...option }) {
  captureSimulationOffside(simulation, owner, option.restartKind);
  const ball = simulation.ball, fromPos = { ...ball.position };
  const flight = simulationDeliveryFlight(simulation, owner, option), pace = simulationPassPace(simulation, option);
  if (option.powerFactor) {
    flight.velocity.x *= option.powerFactor;
    flight.velocity.y *= option.powerFactor;
    if (option.lofted) flight.verticalVelocity /= option.powerFactor;
  }
  applyPassError(simulation, owner, { flight, speedLimit: pace.speedLimit, autonomous });
  Object.assign(ball, flight, { ownerId: null, excludedId: owner.id, controlAfterTick: simulation.tick + owner.limits.reactionTicks });
  if (ball.control) ball.control = null;
  const eventIndex = emitSimulationEvent(simulation, { type: 'pass', fromId: owner.id, toId: option.toId, fromPos,
    ...(simulationPassTechniqueCue(simulation, owner) ?? simulationNoLookPass(simulation, owner, option)),
    ...strikeContactFields(option, ball),
    ...(option.restartKind ? { restartKind: option.restartKind, temporaryRestart: false } : {}),
    ...(usesCareerGameplayRules(simulation) ? { direction: simulation.teams.find(team => team.id === owner.teamId).direction } : {}),
    toPos: { ...option.target }, teamId: owner.teamId, lofted: option.lofted, leadDistance: pointDistance(option.target, simulationRuntime(simulation).byId.get(option.toId).position), distance: pointDistance(fromPos, option.target) });
  ball.backpassTeamId = owner.teamId;
  ball.shot = null;
  ball.flight = { eventIndex, teamId: owner.teamId, fromId: owner.id, toId: option.toId, fromPos, target: { ...option.target }, launchTick: simulation.tick,
    ...(pace.landingSpeedFactor != null ? { landingSpeedFactor: pace.landingSpeedFactor } : {}) };
  simulation.statistics.teams[owner.teamId].passes++;
  simulation.passing.selected = { ...option, fromPos };
  simulation.passing.requested = null;
  if (simulation.passing.technique) simulation.passing.technique = null;
  recordSimulationCross(simulation, owner, option);
  return eventIndex;
}

// A ground strike names its technique; an aerial contact names its style and the height of the ball.
export function strikeContactFields({ contactTime, strike, style }, ball) {
  if (contactTime == null) return {};
  return strike ? { time: contactTime, strike } : { time: contactTime, ...(style ? { style } : {}), height: ball.height };
}

function applyPassError(simulation, owner, { flight, speedLimit, autonomous }) {
  const settings = MATCH_SIM_DATA.passing;
  const team = autonomous ? simulation.teams.find(candidate => candidate.id === owner.teamId) : null;
  const tempo = careerTempoProfile(simulation, team).pressure;
  const error = (1 - effectiveCareerSkill(owner, 'passing') / MATCH_SIM_DATA.attributes.maximum) * (1 + simulationOwnerPressure(simulation, owner) * settings.pressureErrorFactor * tempo);
  const angle = (drawSimulationRandom(simulation) * 2 - 1) * settings.angleError * error;
  const speed = 1 + (drawSimulationRandom(simulation) * 2 - 1) * settings.speedError * error;
  const { x, y } = flight.velocity;
  flight.velocity.x = (x * cos(angle) - y * sin(angle)) * speed;
  flight.velocity.y = (x * sin(angle) + y * cos(angle)) * speed;
  if (speedLimit != null) capGroundPassSpeed(flight.velocity, speedLimit);
}
