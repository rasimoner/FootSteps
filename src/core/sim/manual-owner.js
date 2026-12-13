import SANTRA_DATA from '../../data/santra.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { pointDistance } from './geometry.js';
import { evaluateSimulationPass, simulationOwnerPressure } from './pass-evaluation.js';
import { faceSimulationPlayer } from './player-movement.js';
import { followSimulationBallOwner } from './ball-possession.js';
import { releaseSimulationPass } from './pass-execution.js';
import { endSimulationCarry } from './dribbling.js';

// Commands only select a target and gait. Acceleration, touches and challenges stay in the normal step.
export function prepareManualOwner(simulation, owner, stick) {
  const { position } = owner, ball = simulation.ball, settings = SANTRA_DATA.stick;
  const distance = settings.reach * stick.strength ** settings.power;
  const target = { x: position.x + stick.x * distance, y: position.y + stick.y * distance };
  const recovering = ball.carry && pointDistance(position, ball.position) > MATCH_SIM_DATA.ball.controlRadius;
  simulation.ownerDecision.selected = distance ? 'dribble' : 'hold';
  simulation.ownerDecision.dribble = { target };
  simulation.ownerDecision.pressure = simulationOwnerPressure(simulation, owner);
  owner.role = 'holder';
  owner.motionMode = 'dribble';
  owner.gait = stick.strength > settings.run ? 'sprint' : stick.strength > settings.jog ? 'run' : 'walk';
  owner.target = recovering ? { ...ball.position } : target;
}

// A tap commits the player's decision, including a risky pass, at the next controlled touch.
export function finishManualPass(simulation, owner, receiver) {
  const lead = SANTRA_DATA.pass.lead;
  const target = { x: receiver.position.x + receiver.velocity.x * lead, y: receiver.position.y + receiver.velocity.y * lead };
  faceSimulationPlayer(owner, target);
  followSimulationBallOwner(simulation);
  endSimulationCarry(simulation);
  const option = evaluateSimulationPass(simulation, { toId: receiver.id, target });
  releaseSimulationPass(simulation, owner, option);
}
