import AERIAL from '../../data/aerial-play.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { emitSimulationEvent } from './ball-events.js';
import { effectiveCareerSkill } from './career-attributes.js';
import { simulationPlayerAvailable } from './duel-state.js';
import { pointDistance, vectorLength } from './geometry.js';
import { askedCorner } from './asked-header.js';
import { headerAtCorner } from './header-choice.js';
import { recordSimulationFoul } from './refereeing.js';
import { evaluateSimulationShot } from './shot-evaluation.js';
import { drawSimulationRandom, simulationRuntime } from './simulation-runtime.js';
import { airRequestOf } from './steered-man.js';

const { acrobatics: { kinds, danger, stray }, shot: { lowest, highest } } = AERIAL, { attributes: { maximum }, clock: { stepSeconds } } = MATCH_SIM_DATA;

/* Whoever is up for an acrobatic strike and has the ball there: he has a boot as high as a man's chest, so with a rival next to him it is a foul more often
   than not. Null when the referee has stopped him. */
export function acrobaticStrike(simulation, player, touching) {
  const { kind } = player.duel.leap, quality = effectiveCareerSkill(player, 'technique') / maximum, corner = askedCorner(simulation, player, { place: touching.position, asked: airRequestOf(simulation, player) });
  fallsDown(player);
  if (kind === 'divingHeader') return { ...headerAtCorner(simulation, player, { place: touching.position, velocity: touching.velocity, quality, corner }), kind, quality };
  if (punishHighBoot(simulation, player, touching)) return null;
  const seen = evaluateSimulationShot(simulation, player), height = lowest + drawSimulationRandom(simulation) * (highest - lowest), share = 1 + (1 - quality) * stray.withoutSkill;
  return { kind, result: 'shot', quality, option: { ...seen, style: kind, power: seen.power * kinds[kind].power, target: { ...seen.target, ...corner, height }, body: { ...seen.body, turn: 0 }, errorShares: { angle: stray.angle * share, height: stray.height * share } } };
}

function punishHighBoot(simulation, player, { position }) {
  const near = simulationRuntime(simulation).players.filter(rival => rival.teamId !== player.teamId && simulationPlayerAvailable(rival) && pointDistance(rival.position, position) <= danger.withinMetres);
  if (!near.length || drawSimulationRandom(simulation) >= danger.share) return false;
  recordSimulationFoul(simulation, player, { victim: near[0], kind: 'highBoot', speed: vectorLength(player.velocity), inTheAir: true });
  return !!simulation.referee.stoppage;
}

// He comes down on his back, his side or his chest, and it takes him a while to be on his feet again.
function fallsDown({ duel }) {
  duel.leap.isStruck = true;
  duel.state = 'grounded';
  duel.untilTick = Math.max(duel.untilTick, Math.ceil((duel.leap.contactAt + kinds[duel.leap.kind].downSeconds) / stepSeconds));
}

// Whoever has thrown himself at a ball and found nothing falls all the same.
export function fallAfterMiss(simulation, player, now) {
  const { leap } = player.duel;
  if (!leap?.kind || leap.isStruck || now < leap.contactAt) return;
  fallsDown(player);
  emitSimulationEvent(simulation, { type: 'aerialMiss', kind: leap.kind, time: now, fromId: player.id, teamId: player.teamId, fromPos: { ...leap.place }, height: leap.height, success: false });
}
