import KEEPER_DECISIONS from '../../data/match-sim-keeper-decisions.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { predictSimulationBall, simulationBallLandingSeconds } from './ball-physics.js';
import { effectiveCareerKeeperSkill, effectiveCareerSkill } from './career-attributes.js';
import { simulationPlayerAvailable } from './duel-state.js';
import { pointDistance, vectorLength } from './geometry.js';
import { headMeeting } from './head-meeting.js';
import { metresFromOwnGoal } from './own-goal.js';
import { simulationPlayerArrival } from './player-arrival.js';

const settings = KEEPER_DECISIONS.highBall, { maximum } = MATCH_SIM_DATA.attributes;

/* A high ball before his goal is his as long as he has his hands on it before an attacker has his head there. He makes up his mind while it
   is in the air: once he has set off he only turns back when he would surely come too late, and for every other one he stays on his line. */
export function highBallToTake(simulation, team, keeper) {
  const { ball } = simulation;
  if (!ball.flight?.cross || ball.flight.teamId === team.id || ball.shot) return null;
  const meeting = firstAt(ball, keeper, { highest: settings.handsMetres, reactsIn: isCrossedInPlay(simulation) ? 0 : keeper.limits.reactionSeconds });
  if (!meeting || !isBeforeGoal(meeting.position, team)) return null;
  const isUnsure = keeper.keeper.mode !== 'rush', ahead = settings.aheadSeconds + (isUnsure ? (1 - effectiveCareerSkill(keeper, 'positioning') / maximum) * settings.unsureSeconds : 0);
  return rivalsOf(simulation, team).some(rival => rival.id !== ball.flight.fromId && (headMeeting(rival, ball)?.seconds ?? Infinity) < meeting.seconds + ahead) ? null : meeting.position;
}

// He has his eyes on a winger long before the cross comes; at a corner or a free kick he has to find the ball over everybody's heads first.
const isCrossedInPlay = ({ ball, events }) => !events[ball.flight.eventIndex]?.restartKind;

// Where and when somebody can have the ball first, who reaches as high as that and sets off after `reactsIn` seconds.
function firstAt(ball, player, { highest, reactsIn }) {
  const landing = simulationBallLandingSeconds(ball);
  for (let seconds = 0; seconds <= landing; seconds += settings.lookSeconds) {
    const { position, height } = predictSimulationBall(ball, seconds);
    if (height <= highest && simulationPlayerArrival(player, position, settings.armsMetres) - player.limits.reactionSeconds + reactsIn <= seconds) return { position, seconds };
  }
  return null;
}

const isBeforeGoal = (place, team) => metresFromOwnGoal(place, team) <= settings.outMetres && Math.abs(place.y) <= settings.besideMetres;

const rivalsOf = ({ teams }, { id }) => teams.find(team => team.id !== id).players.filter(player => player.slot !== 'GK' && simulationPlayerAvailable(player));

/* In both hands he takes a ball that he has room for. A hard one, or one with men around him, he hits away with his fists: who has safe
   hands dares more. */
export function takesInBothHands(simulation, keeper, { position, velocity }) {
  const crowd = rivalsOf(simulation, { id: keeper.teamId }).filter(rival => pointDistance(rival.position, position) <= settings.crowdMetres).length;
  const hard = Math.max(0, vectorLength(velocity) - settings.softSpeed) * settings.hardPerSpeed + crowd * settings.hardPerRival;
  return hard <= settings.daresAtLeast + effectiveCareerKeeperSkill(keeper, 'handling') / maximum * settings.daresWithSkill;
}
