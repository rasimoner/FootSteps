import { simulationRuntime } from './simulation-runtime.js';

/* Whom the player himself plays in this step, with his thumb on the stick or not: what that man does with a ball in the air is up to him. No save knows
   about it. */
export function noteSteeredMan(simulation, control) {
  simulationRuntime(simulation).steeredId = control?.career ? control.playerId : null;
}

export const isSteeredMan = (simulation, { id }) => simulationRuntime(simulation).steeredId === id;
