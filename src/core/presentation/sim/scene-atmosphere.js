import { showcaseStandPose, writeStandPose } from '../crowd/stand-pose.js';
import { reaction } from '../crowd/reaction.js';
import { stadiumCrowdMix, stadiumSoundCues } from './stadium-sound-cues.js';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';

export function observedSimulationGoal(frame) {
  return frame.contacts.findLast(event => event.type === 'goal' && event.time <= frame.physicsTime
    && frame.physicsTime - event.time < SIM_VIEW_DATA.atmosphere.goalSeconds);
}

export function animateSimulationCrowd(stadium, frame, userHome) {
  writeCrowdUniforms(stadium, frame, reaction(frame, observedSimulationGoal(frame), userHome));
}

export function animateCareerCrowd(stadium, frame, { userHome, score, showClock, passes = 0, beaten = 0 }) {
  const response = stadiumCrowdMix(reaction(frame, observedSimulationGoal(frame), userHome), score);
  if (response.time < 0) addMissReaction(response, frame, userHome);
  cheerThePlay(response, { userHome, passes, beaten });
  const showcaseHome = response.time < 0 && score[0] > score[1];
  writeCrowdUniforms(stadium, frame, { ...response, showcaseHome, showClock });
  return response;
}

function addMissReaction(response, frame, userHome) {
  const cue = stadiumSoundCues(frame, { from: frame.physicsTime - SIM_VIEW_DATA.atmosphere.crowdMoments.seconds, userHome })
    .findLast(event => event.sound === 'miss');
  if (!cue) return;
  const key = cue.side === 'home' ? 'homeSurge' : 'awaySurge';
  const { postSurge, seconds } = SIM_VIEW_DATA.atmosphere.crowdMoments;
  response[key] = Math.max(response[key], postSurge * .67 * (1 - (frame.physicsTime - cue.time) / seconds));
}

// The longer the ball goes from man to man, and the more opponents are dribbled past, the louder the user's own supporters get.
function cheerThePlay(response, { userHome, passes, beaten }) {
  const { passing: { firstPasses, moodPerPass, mostMood }, dribbling: { moodPerMan } } = SIM_VIEW_DATA.atmosphere, side = userHome ? 'home' : 'away';
  const cheer = Math.max(0, passes - firstPasses + 1) * moodPerPass + beaten * moodPerMan;
  response[side] = Math.max(response[side], Math.min(mostMood, response[side] + cheer));
}

function writeCrowdUniforms(stadium, frame, response) {
  for (const { uniforms } of [stadium.crowdMat, stadium.flagMat]) {
    uniforms.uTime.value = frame.physicsTime;
    const homePose = response.showcaseHome ? showcaseStandPose() : { mood: response.home, surge: response.homeSurge };
    writeStandPose(uniforms, 'home', homePose);
    writeStandPose(uniforms, 'away', { mood: response.away, surge: response.awaySurge });
    if (uniforms.uHomeShowTime) {
      const previous = uniforms.uHomeShowTime.value;
      uniforms.uHomeShowTime.value = response.showcaseHome ? response.showClock ?? Math.max(0, previous) : -1;
    }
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
