import { reaction } from '../crowd/reaction.js';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';

export function observedSimulationGoal(frame) {
  return frame.contacts.findLast(event => event.type === 'goal' && event.time <= frame.physicsTime
    && frame.physicsTime - event.time < SIM_VIEW_DATA.atmosphere.goalSeconds);
}

export function animateSimulationCrowd(stadium, frame, userHome) {
  const response = reaction(frame, observedSimulationGoal(frame), userHome);
  for (const { uniforms } of [stadium.crowdMat, stadium.flagMat]) {
    uniforms.uTime.value = frame.physicsTime;
    uniforms.uExcite.value = response.home;
    uniforms.uExciteAway.value = response.away;
    if (uniforms.uHomeSurge) uniforms.uHomeSurge.value = response.homeSurge;
    if (uniforms.uAwaySurge) uniforms.uAwaySurge.value = response.awaySurge;
    if (uniforms.uGoalTime) uniforms.uGoalTime.value = response.time;
    if (uniforms.uEnd) uniforms.uEnd.value = response.end;
  }
}

export function simulationCelebration(sample, frame) {
  if (sample.slot === 'GK') return null;
  const goal = observedSimulationGoal(frame);
  if (!goal || frame.physicsTime - goal.time >= SIM_VIEW_DATA.atmosphere.celebrationSeconds) return null;
  const teamId = goal.teamId ?? frame.players.find(player => player.id === goal.fromId)?.teamId;
  if (sample.teamId !== teamId) return null;
  if (frame.contacts.some(event => event.fromId === sample.id && event.time > goal.time && event.time <= frame.physicsTime
    && ['pass', 'shot', 'tackle', 'block'].includes(event.type))) return null;
  return { name: 'celebrate', t0: goal.time };
}
