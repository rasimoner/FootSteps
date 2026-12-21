import { ACTIONS } from '../match3d/newview/actions.js';
import SKILL_DATA from '../../../data/match-sim-skills.json';

export function technicalTurnAnimation(sample, frame) {
  const carry = frame.ball.carry, skill = carry?.playerId === sample.id ? carry.skill : null;
  if (skill?.kind === 'flairnutmeg') return flairPivot(frame, skill);
  if (skill?.kind === 'pirouette') return receivingPivot(frame, skill);
  const upcoming = frame.ball.receivingTurnIntent;
  return upcoming?.playerId === sample.id ? receivingPivot(frame, upcoming) : null;
}

function flairPivot(frame, skill) {
  if (skill.phase > 1) return null;
  const time = skill.lastTouch ?? skill.startedAt + SKILL_DATA.ground.flairnutmeg.contacts[0].at;
  return timedTurn(frame, skill.side < 0 ? 'flairHeelPivotLeft' : 'flairHeelPivot', time);
}

export function receivingTurnBootSide(skill) {
  return skill.side * Math.cos(skill.heading) > 0 ? 'Left' : 'Right';
}

function receivingPivot(frame, intent) {
  const time = intent.lastTouch ?? intent.contactTime;
  return timedTurn(frame, receivingTurnBootSide(intent) === 'Left' ? 'receivingPivotLeft' : 'receivingPivot', time);
}

function timedTurn(frame, name, time) {
  const action = ACTIONS[name], t0 = time - action.dur * action.contact;
  const elapsed = frame.physicsTime - t0;
  return elapsed >= 0 && elapsed <= action.dur ? { act: { name, t0 } } : null;
}
