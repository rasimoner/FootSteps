import { simulationRuntime } from './simulation-runtime.js';

/* Whom the player himself plays in this step, with his thumb on the stick or not, and what he has asked him to do with a ball that comes through the air. It
   is up to the player what that man does with one. No save knows about either. */
export function noteSteeredMan(simulation, control) {
  Object.assign(simulationRuntime(simulation), { steeredId: control?.career ? control.playerId : null, airRequest: control?.career ? control.airRequest ?? null : null });
}

export const isSteeredMan = (simulation, { id }) => simulationRuntime(simulation).steeredId === id;

/* `action` is shot, pass, through or clear; `kind` the way his finger went; `x` and `y` where his thumb points; `taps` two for a strike with the whole body;
   `pressedAt` when; `receiverId` whom he shows. */
export const airRequestOf = (simulation, player) => isSteeredMan(simulation, player) ? simulationRuntime(simulation).airRequest : null;
