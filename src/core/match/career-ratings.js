import CAREER_SIM_DATA from '../../data/match-sim-career.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { simulationExposureRate } from '../sim/simulation-clock.js';
import { usesCareerGameplayRules } from '../sim/gameplay-rules.js';
import { careerShotRatingOutcomes } from './career-shot-ratings.js';
import { careerKeyPassActor, isProgressiveCareerPass } from './career-statistics.js';

export function simulationPlayerRatings(simulation, input = {}) {
  const untilTime = input.time ?? simulation.time;
  const players = [...simulation.teams.flatMap(team => team.players), ...simulation.departed].filter(player => (player.enteredSeconds ?? 0) <= untilTime);
  const frames = new Map((input.frame?.players ?? []).map(player => [player.id, player]));
  const careerRules = usesCareerGameplayRules(simulation);
  const exposure = ratingExposure(simulation, careerRules);
  const rows = Object.fromEntries(players.map(player => [player.id, createPlayerRow(player, frames.get(player.id), exposure)]));
  const outcomes = careerShotRatingOutcomes(simulation, untilTime);
  for (const [index, event] of simulation.events.entries()) {
    if (event.time <= untilTime) {
      rateSimulationEvent(rows, event.resolvedAt > untilTime ? { ...event, success: null } : event,
        { players, shotOutcome: outcomes.get(index), careerRules });
      const keyPasser = careerKeyPassActor(event, simulation.events);
      if (rows[keyPasser]) rows[keyPasser].keyPasses++;
    }
  }
  for (const row of Object.values(rows)) row.rating = Math.max(CAREER_SIM_DATA.rating.minimum, Math.min(CAREER_SIM_DATA.rating.maximum, row.rating));
  return rows;
}

function ratingExposure(simulation, careerRules) {
  return { rate: simulationExposureRate(simulation), maximumSeconds: careerRules ? MATCH_SIM_DATA.match.fullSeconds : Infinity };
}

function createPlayerRow(player, frame, exposure) {
  return { rating: CAREER_SIM_DATA.rating.base, goals: 0, assists: 0, shots: 0, saves: 0,
    minutes: careerMinutes(frame?.playedSeconds ?? player.workload.playedSeconds, exposure),
    touches: 0, passesAttempted: 0, passesCompleted: 0, keyPasses: 0, progressivePasses: 0, dribblesAttempted: 0, dribbles: 0,
    tacklesAttempted: 0, tackles: 0, runs: 0, distanceKm: (frame?.distanceMetres ?? player.workload.distanceMetres) / 1000 };
}

function careerMinutes(playedSeconds, { rate, maximumSeconds }) {
  const officialSeconds = Math.min(maximumSeconds, playedSeconds * rate + CAREER_SIM_DATA.epsilon);
  return Math.floor(officialSeconds / CAREER_SIM_DATA.secondsPerMinute);
}

function rateSimulationEvent(rows, event, context) {
  const row = rows[event.fromId], weights = CAREER_SIM_DATA.rating;
  if (row) rateActor(row, event, { ...context, weights });
  if (event.type === 'interception' && event.success && rows[event.toId]) rows[event.toId].rating += weights.ballWin;
  if (event.type === 'firstTouch' && rows[event.toId]) rows[event.toId].touches++;
  if (event.type !== 'goal') return;
  rateGoalContributors(rows, event, context.players);
}

function rateGoalContributors(rows, event, players) {
  const weights = CAREER_SIM_DATA.rating;
  if (rows[event.assistId]) { rows[event.assistId].assists++; rows[event.assistId].rating += weights.assist; }
  for (const player of players) {
    if (player.slot !== 'GK' || player.teamId === event.teamId || !playerPresentAtGoal(player, event)) continue;
    rows[player.id].rating += weights.concededKeeper;
  }
}

function rateActor(row, event, { weights, shotOutcome, careerRules }) {
  const actions = {
    goal: () => { row.goals++; row.rating += weights.goal; },
    shot: () => rateShot(row, event, { weights, outcome: shotOutcome }),
    save: () => { if (event.success && event.onTarget) { row.saves++; row.rating += weights.save; } },
    pass: () => ratePass(row, event, weights),
    tackle: () => rateTackle(row, event, weights),
    yellow: () => { row.rating += weights.yellow; }, red: () => { row.rating += weights.red; },
    looseBall: () => { row.rating += weights.error; },
    dribble: () => { row.dribblesAttempted++; }, beat: () => rateBeat(row, event, { weights, careerRules }), offBallRun: () => { row.runs++; },
  };
  actions[event.type]?.();
}

function rateShot(row, event, { weights, outcome }) {
  row.shots++;
  if (outcome === 'miss') row.rating += weights.missedBigChance;
  else if (outcome === 'goal' || outcome === 'saved') row.rating += weights.shot + weights.onTarget;
  else if (!outcome) row.rating += weights.shot + (event.onTarget ? weights.onTarget : 0);
}

function rateBeat(row, event, { weights, careerRules }) {
  if (careerRules && event.success !== true) return;
  row.dribbles++;
  if (careerRules) row.rating += weights.successfulDribble;
}

function ratePass(row, event, weights) {
  row.passesAttempted++;
  if (isProgressiveCareerPass(event)) row.progressivePasses++;
  if (event.success) { row.passesCompleted++; row.rating += weights.completedPass; }
  else if (event.success === false) row.rating += weights.failedPass;
}

function rateTackle(row, event, weights) {
  row.tacklesAttempted++;
  if (event.contact === 'ball' && !event.bodyContact) { row.tackles++; row.rating += weights.tackle; }
}

function playerPresentAtGoal(player, event) {
  return (player.enteredSeconds ?? 0) <= event.time && (player.leftSeconds ?? Infinity) >= event.time;
}
