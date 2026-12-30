import { pointDistance } from './geometry.js';
import { simulationRuntime } from './simulation-runtime.js';

/* The man whom the player himself leads at the ball, with the stick or a button, is written down for the one who has it: he has a person before him,
   who sees the ball lie open and moves a finger only then. */
export function noteLedMan({ defending }, control) {
  if (control?.career && control.defend && (control.stick.strength || control.action)) defending.ledId = control.playerId;
  else delete defending.ledId;
}

export function isFacedByPlayer(simulation, { position }, withinMetres) {
  const led = simulationRuntime(simulation).byId.get(simulation.defending.ledId);
  return !!led && pointDistance(led.position, position) <= withinMetres;
}
