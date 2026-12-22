import CAREER_SIM_DATA from '../../data/match-sim-career.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { usesCareerGameplayRules } from '../sim/gameplay-rules.js';
import { simulationExposureRate } from '../sim/simulation-clock.js';

const settings = CAREER_SIM_DATA.possessionNarration;
const pendingCarries = new WeakMap();

function pendingForMatch(match) {
  if (!pendingCarries.has(match)) {
    // A carry may already be active when the career is restored; its raw
    // event has been consumed, but the completed movement has not.
    pendingCarries.set(match, restoredPendingCarry(match));
  }
  return pendingCarries.get(match);
}

function restoredPendingCarry(match) {
  const events = match.simulation.events, cursor = match.simulationCursor;
  const index = events.findLastIndex((event, position) => position < cursor && event.type === 'dribble');
  if (index < 0) return new Set();
  const carry = events[index];
  const lastTime = events[cursor - 1]?.time;
  if (carry.resolvedAt != null && carry.resolvedAt < lastTime) return new Set();
  const alreadyRecorded = match.events.some(event => event.type === 'dribble' && event.fromId === carry.fromId && event.simulationTime === carry.resolvedAt);
  return new Set(alreadyRecorded ? [] : [index]);
}

function recentlyNarrated(match, event, actor) {
  const previous = match.events.findLast(candidate => candidate.type === event.type && narrationActor(candidate) === actor);
  if (previous != null && event.time - previous.simulationTime < settings.repeatSeconds) return true;
  if (event.type === 'looseBall') return false;
  const team = match.simulationTeams[actor];
  const teammate = match.events.findLast(candidate => candidate.type === event.type && match.simulationTeams[narrationActor(candidate)] === team);
  return teammate != null && event.time - teammate.simulationTime < settings.teamRepeatSeconds;
}

function narrationActor(event) {
  return event.type === 'firstTouch' ? event.toId : event.fromId;
}

export function shouldNarrateCareerPossession(match, event) {
  if (event.type === 'looseBall') return !recentlyNarrated(match, event, event.fromId);
  if (event.type !== 'firstTouch' || !event.success || event.fromId === event.toId) return false;
  // Interceptions have their own narration. A routine self-touch is not a new reception.
  if (event.passId != null && match.simulationTeams[event.fromId] !== match.simulationTeams[event.toId]) return false;
  return meaningfulFirstTouch(event) && !recentlyNarrated(match, event, event.toId);
}

function meaningfulFirstTouch(event) {
  return event.passId == null || !!event.style || event.height >= settings.minimumHeight || event.speed >= settings.minimumSpeed;
}

export function isCareerPossessionNarration(event) {
  return event.simulationDetails && ['firstTouch', 'looseBall', 'dribble'].includes(event.type);
}

export function trackCareerCarryNarration(match, event, index) {
  if (event.type === 'dribble' && usesCareerGameplayRules(match.simulation)) pendingForMatch(match).add(index);
}

export function completedCareerCarryNarration(match, untilTime) {
  if (!usesCareerGameplayRules(match.simulation)) return [];
  const pending = pendingForMatch(match), completed = [];
  for (const index of pending) {
    const event = match.simulation.events[index];
    if (event?.resolvedAt == null || event.resolvedAt > untilTime) continue;
    pending.delete(index);
    if (event.distance < settings.minimumCarryMetres || event.touches < 1) continue;
    const resolved = carryNarrationMoment(match.simulation, event);
    if (!recentlyNarrated(match, resolved, event.fromId)) completed.push(resolved);
  }
  return completed;
}

function carryNarrationMoment(simulation, event) {
  const matchTime = Math.min(MATCH_SIM_DATA.match.fullSeconds, event.matchTime + (event.resolvedAt - event.time) * simulationExposureRate(simulation));
  return { ...event, time: event.resolvedAt, matchTime };
}
