// Additional aerial touches are real free-ball strikes, not ordinary control and repositioning.
import SKILL_DATA from '../../data/match-sim-skills.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { pointDistance } from './geometry.js';
import { simulationRuntime } from './simulation-runtime.js';
import { carrySkillPattern } from './carry-skill-data.js';

export function completedMultiAirSkill(ball) {
  const skill = ball.carry?.skill, pattern = skill && !skill.onTheRun ? SKILL_DATA.air[skill.kind] : null;
  return !!pattern?.contacts.some(phase => phase.freeContact) && skill.phase >= pattern.contacts.length;
}

export function multiAirBallFree(ball) {
  return ball.ownerId == null && completedMultiAirSkill(ball);
}

// A close challenger needs a steeper, more lateral escape. The same physics
// still decides who reaches the ball; the launch never excludes a defender.
export function multiAirReleasePattern(simulation, { skill, phase }) {
  if (!phase.pressured) return phase;
  const defender = simulationRuntime(simulation).byId.get(skill.defenderId);
  if (!defender || pointDistance(simulation.ball.position, defender.position) >= phase.pressured.distanceThreshold) return phase;
  return { ...phase, ...phase.pressured };
}

export function pendingFreeSkillContact(ball, player) {
  const carry = ball.carry;
  if (carry?.playerId !== player.id || !carry.skill) return null;
  const skill = carry.skill, phase = carrySkillPattern(skill).contacts[skill.phase];
  return phase?.freeContact ? { skill, phase } : null;
}

export function canStartMultiAirSkill(simulation, owner, pattern) {
  if (!pattern.contacts.some(phase => phase.freeContact)) return true;
  const ball = simulation.ball, tune = SKILL_DATA.multiAirChoice;
  const { forward, lateral } = airSkillRelativePoint(owner, ball.position, owner.heading);
  return Math.hypot(owner.velocity.x, owner.velocity.y) <= tune.maximumSpeed
    && !ball.control && ball.heldBy == null && owner.slot !== 'GK' && ball.ownerId === owner.id
    && forward >= tune.initialMinimumForward && forward <= tune.initialMaximumForward && Math.abs(lateral) <= tune.initialMaximumLateral;
}

export function freeSkillContactFraction(simulation, player, motion) {
  const { skill, phase } = pendingFreeSkillContact(simulation.ball, player);
  const elapsed = simulation.time - skill.startedAt;
  // The foot makes its contact at a fixed physical tick; any intervening opponent touch wins first.
  if (Math.abs(elapsed - phase.at) > MATCH_SIM_DATA.clock.epsilon) return null;
  return footCanMeetBall(player, motion.after, { skill, limits: phase.freeContact }) ? 1 : null;
}

function footCanMeetBall(player, ball, { skill, limits }) {
  const { forward, lateral } = airSkillRelativePoint(player, ball.position, skill.heading);
  return forward >= limits.minimumForward && forward <= limits.maximumForward
    && Math.abs(lateral) <= limits.maximumLateral
    && ball.height >= limits.minimumHeight && ball.height <= limits.maximumHeight
    && (!limits.descending || ball.verticalVelocity < 0);
}

export function missedFreeSkillContact(simulation, player) {
  const pending = pendingFreeSkillContact(simulation.ball, player);
  return pending && simulation.time - pending.skill.startedAt > pending.phase.at + MATCH_SIM_DATA.clock.epsilon;
}

export function airSkillRelativePoint(player, point, heading) {
  const dx = point.x - player.position.x, dy = point.y - player.position.y;
  return { forward: dx * Math.cos(heading) + dy * Math.sin(heading), lateral: dy * Math.cos(heading) - dx * Math.sin(heading) };
}

// Who has played it over a man on the run has it again only once it comes down to his boot.
export const awaitsItsFall = ({ carry }, player) => carry?.playerId === player.id && !!carry.skill?.onTheRun;

// The juggler deliberately lets the final loft descend into their running stride.
export function recoveringJuggle(ball, player) {
  return ball.carry?.playerId === player.id && ball.carry.skill?.kind === 'juggle' && completedMultiAirSkill(ball);
}

export function juggleRecoveryMotion(ball, player, motion) {
  const tune = SKILL_DATA.multiAirChoice;
  if (awaitsItsFall(ball, player)) return { ...motion, reachableHeight: SKILL_DATA.running.bootHeight };
  if (!recoveringJuggle(ball, player)) return motion;
  return { ...motion, reachableHeight: tune.juggleRecoveryHeight, radius: tune.juggleRecoveryRadius };
}
