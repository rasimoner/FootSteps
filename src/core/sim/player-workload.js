import { careerPressMovementProfile, careerPressMovementScale } from './career-press-workload.js';
import { careerTempoProfile } from './career-tempo.js';
import { careerAgeFatigueFactor } from './career-attributes.js';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { playerMovementLimits } from './player-movement.js';
import { drawSimulationRandom } from './simulation-runtime.js';
import { injureSimulationPlayer } from './player-injuries.js';
import { simulationExposureRate, usesNaturalMatchClock } from './simulation-clock.js';

export function consumeSimulationFitness(simulation) {
  if (!simulation.workload.enabled) return;
  const exposureRate = simulationExposureRate(simulation);
  for (const team of simulation.teams) {
    const tempo = careerTempoProfile(simulation, team);
    const press = careerPressMovementProfile(simulation, team);
    if (press) for (const player of team.players) consumePlayerFitness(player, exposureRate, tempo.movement * careerPressMovementScale(press, player));
    else for (const player of team.players) consumePlayerFitness(player, exposureRate, tempo.movement);
  }
  consumeSimulationContacts(simulation);
  checkSimulationFatigueInjuries(simulation);
}

function consumePlayerFitness(player, exposureRate, tempoMovement) {
  if (player.sentOff) return;
  const settings = MATCH_SIM_DATA.workload, seconds = MATCH_SIM_DATA.clock.stepSeconds;
  const distance = Math.hypot(player.velocity.x, player.velocity.y) * seconds;
  const sprint = player.gait === 'sprint' ? distance : 0;
  player.workload.playedSeconds += seconds;
  player.workload.distanceMetres += distance;
  player.workload.sprintMetres += sprint;
  const stamina = player.attributes.stamina ?? MATCH_SIM_DATA.ball.defaultAttribute;
  const keeper = player.slot === 'GK';
  const movement = keeper ? 1 : tempoMovement;
  const drain = seconds * (keeper ? settings.keeperPerSecond : settings.perSecond) + distance * settings.perMetre * movement + sprint * settings.sprintPerMetre * movement;
  drainPlayerFitness(player, drain * careerAgeFatigueFactor(player.attributes) * exposureRate * (settings.staminaBase + (1 - stamina / MATCH_SIM_DATA.attributes.maximum) * settings.staminaRange));
}

function drainPlayerFitness(player, drain) {
  player.attributes.fitness = Math.max(MATCH_SIM_DATA.workload.minimumFitness, player.attributes.fitness - drain);
  player.limits = playerMovementLimits(player.attributes);
}

function consumeSimulationContacts(simulation) {
  const events = simulation.events.slice(simulation.workload.eventCursor);
  simulation.workload.eventCursor = simulation.events.length;
  for (const event of events) {
    if (event.type !== 'tackle' && event.type !== 'duel') continue;
    const players = simulation.teams.flatMap(team => team.players).filter(player => player.id === event.fromId || player.id === event.toId);
    for (const player of players) { player.workload.contacts++; drainPlayerFitness(player, MATCH_SIM_DATA.workload.perContact); }
    checkSimulationContactInjury(simulation, event);
  }
}

function checkSimulationContactInjury(simulation, event) {
  const settings = MATCH_SIM_DATA.injuries;
  if (event.type !== 'tackle' || event.speed < settings.hardContactSpeed || (event.contact !== 'player' && !event.bodyContact)) return;
  if (drawSimulationRandom(simulation) >= settings.hardContactRisk) return;
  injureSimulationPlayer(simulation, { playerId: event.toId, cause: 'contact' });
}

function checkSimulationFatigueInjuries(simulation) {
  if (usesNaturalMatchClock(simulation)) { checkNaturalMatchInjuries(simulation); return; }
  if (simulation.paused || simulation.tick < simulation.workload.nextInjuryTick) return;
  const settings = MATCH_SIM_DATA.injuries;
  simulation.workload.nextInjuryTick = simulation.tick + Math.ceil(settings.checkSeconds / MATCH_SIM_DATA.clock.stepSeconds);
  const players = simulation.teams.flatMap(team => team.players).filter(player => !player.sentOff);
  for (const player of players) {
    const fatigue = 1 - player.attributes.fitness / MATCH_SIM_DATA.attributes.maximum;
    const risk = settings.perPlayerSecond * settings.checkSeconds * (1 + fatigue * settings.fatigueMultiplier);
    if (drawSimulationRandom(simulation) < risk) { injureSimulationPlayer(simulation, { playerId: player.id, cause: 'fatigue' }); return; }
  }
}

function checkNaturalMatchInjuries(simulation) {
  const settings = MATCH_SIM_DATA.injuries, workload = simulation.workload;
  if (simulation.paused || simulation.match.phase === 'ended' || simulation.matchTime < (workload.nextInjuryMatchTime ?? settings.checkSeconds)) return;
  const exposure = simulation.matchTime - (workload.lastInjuryMatchTime ?? 0);
  workload.lastInjuryMatchTime = simulation.matchTime;
  workload.nextInjuryMatchTime = (Math.floor(simulation.matchTime / settings.checkSeconds) + 1) * settings.checkSeconds;
  const players = simulation.teams.flatMap(team => team.players).filter(player => !player.sentOff);
  for (const player of players) {
    const fatigue = 1 - player.attributes.fitness / MATCH_SIM_DATA.attributes.maximum;
    const risk = settings.perPlayerSecond * exposure * (1 + fatigue * settings.fatigueMultiplier);
    if (drawSimulationRandom(simulation) < risk) { injureSimulationPlayer(simulation, { playerId: player.id, cause: 'fatigue' }); return; }
  }
}
