import BODY_DATA from '../../data/match-sim-bodies.json';
import { simulationPlayerAvailable } from './duel-state.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { pointDistance, subtractPoints } from './geometry.js';
import { loseTheBall } from './lost-ball.js';
import { recordSimulationFoul } from './refereeing.js';
import { simulationRuntime } from './simulation-runtime.js';
import { balanceLostTo, loseBalance } from './unsteady.js';

const { hypot, cos, sin } = Math;
const settings = BODY_DATA.push;

/* What the pushes of this step have done to those who got them: a hard blow brings a man down on one knee, a harder one down
   altogether; whoever is only leant on steps aside. Shoulder against shoulder that is part of the game; in the back of a man who plays the ball it is a foul. */
export function finishSimulationPushes(simulation) {
  if (!usesCareerGameplayRules(simulation)) return;
  const { players, byId } = simulationRuntime(simulation);
  for (const player of players) {
    const pusher = player.push?.lastTick === simulation.tick ? byId.get(player.push.byId) : null;
    if (pusher && pusher.teamId !== player.teamId && canBeMoved(player)) feelPush(simulation, player, pusher);
    if (simulation.referee.stoppage) return;
  }
}

// A keeper has moves of his own, and a man in the middle of a tackle finishes it. One on his knee can still be pushed over.
const canBeMoved = player => player.slot !== 'GK' && !player.duel.tackle && (simulationPlayerAvailable(player) || player.duel.unsteady?.kind === 'knee');

function feelPush(simulation, player, pusher) {
  // A long lean pushes him far without a blow, and a blow that glances off does not push him far: neither brings him down.
  const { push } = player, speed = hypot(push.x, push.y), isFoul = !push.punished && isPushInTheBack(simulation, player, pusher), kind = balanceLostTo('pushSpeed', Math.min(speed, push.blow));
  // The two have met at the end of this step.
  if (kind) loseBalance(simulation, player, { kind, thrown: push, sinceTick: simulation.tick + 1 });
  if (isFoul) {
    push.punished = true;
    recordSimulationFoul(simulation, pusher, { victim: player, kind: 'push', speed });
  }
  if (!simulation.referee.stoppage && !simulationPlayerAvailable(player) && hasBall(simulation, player)) loseTheBall(simulation, player);
}

/* He runs into the back of a man who has the ball or is on his way to it, and carries him along. Whoever backs into an
   opponent who stands there has himself to blame. */
function isPushInTheBack(simulation, player, pusher) {
  const { push, heading, position } = player, speed = hypot(push.x, push.y), along = ({ x, y }) => x * cos(heading) + y * sin(heading);
  if (speed < settings.foulSpeed || along(push) < speed * settings.alongCosine || along(pusher.velocity) < settings.foulRunningSpeed) return false;
  const from = subtractPoints(pusher.position, position);
  return along(from) <= -hypot(from.x, from.y) * settings.behindCosine && playsTheBall(simulation, player);
}

const playsTheBall = (simulation, player) => hasBall(simulation, player) || holderOf(simulation) == null && pointDistance(player.position, simulation.ball.position) <= settings.goingForMetres;

const hasBall = (simulation, { id }) => holderOf(simulation) === id;

const holderOf = ({ ball }) => ball.ownerId ?? ball.carry?.playerId;
