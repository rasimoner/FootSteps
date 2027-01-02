import { MathUtils, Vector3 } from 'three';
import CELEBRATION_ACTIONS from '../../../assets/models/goal-celebration-poses.json';
import MATCH_SIM_DATA from '../../../data/match-sim.json';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { alignRenderedGoalPalms, cradleGoalBall } from './goal-ball-cradle.js';
import { footClearance } from '../match3d/newview/actions.js';

const tune = SIM_VIEW_DATA.goalCelebration;

export function presentGoalBall(shot, stage) {
  if (!shot?.grip) return;
  const actor = stage.runtime.players.find(player => player.id === shot.grip.id && !player.offPitch);
  if (!actor) return;
  const centre = cradleGoalBall(actor, stage.ball.position, shot.grip);
  actor.syncBody?.(actor);
  alignRenderedGoalPalms(actor, centre, shot.grip.weight);
  stage.ball.position.copy(centre);
  stage.shadow.position.x = centre.x;
  stage.shadow.position.z = centre.z;
}

export function groundGoalCelebration(actor, cue) {
  if (!cue) return;
  const { jumps, dur, legs } = CELEBRATION_ACTIONS[cue.action], seconds = actor.scenePoseTime - cue.time;
  if (jumps) standOnGrass(actor, MathUtils.smoothstep(seconds, ...legs), jumpHeight(jumps.map(([from, to]) => [from * dur, to * dur]), seconds));
  else if (['carryGoalBall', 'scoopGoalBall'].includes(cue.action)) standOnGrass(actor);
  else groundCelebrationSlide(actor, cue.onKnees);
}

function standOnGrass(actor, share = 1, height = 0) {
  actor.model.updateMatrixWorld(true);
  actor.model.position.y += height - footClearance(actor.bones) * share;
}

// Between the moments his feet leave the grass and come down again he flies as anything does that is thrown up.
function jumpHeight(jumps, seconds) {
  const jump = jumps.find(([from, to]) => seconds > from && seconds < to);
  return jump ? MATCH_SIM_DATA.ball.gravity / 2 * (seconds - jump[0]) * (jump[1] - seconds) : 0;
}

function groundCelebrationSlide(actor, strength) {
  if (!strength) return;
  actor.model.updateMatrixWorld(true);
  const point = new Vector3();
  const knees = ['LeftLeg', 'RightLeg'].map(name => actor.bones[name].getWorldPosition(point).y);
  const kneeClearance = Math.min(...knees) - tune.kneeClearance;
  actor.model.position.y -= Math.min(kneeClearance, footClearance(actor.bones)) * strength;
}
