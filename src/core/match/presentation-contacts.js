import AERIAL from '../../data/aerial-play.json';
import SIM_VIEW_DATA from '../../data/match-sim-view.json';

const ACROBATICS = AERIAL.acrobatics.kinds;
const cameraHistory = new WeakMap();
const commentaryOnly = new Set(['offBallRun', 'press', 'hold']);

// Keep the legacy alternate final-third close-up gate without writing to the simulation log.
export function capturePresentationContacts(simulation) {
  const start = recentPresentationStart(simulation.events);
  const history = updateCameraHistory(simulation, start);
  const retained = [...history.retained].filter(id => id < start).map(id => copyPresentationContact(simulation.events[id], { id }));
  const recent = simulation.events.slice(start).flatMap((event, offset) => commentaryOnly.has(event.type) ? [] : copyPresentationContact(event, {
    id: start + offset, closeUp: history.closeUps.has(start + offset),
  }));
  return [...retained, ...recent].filter(event => simulation.time - event.time <= contactHistorySeconds(event));
}

function recentPresentationStart(events) {
  let start = events.length, count = 0;
  while (start > 0 && count < SIM_VIEW_DATA.contacts.maximum) {
    if (!commentaryOnly.has(events[--start].type)) count++;
  }
  return start;
}

function updateCameraHistory(simulation, start) {
  if (!cameraHistory.has(simulation)) cameraHistory.set(simulation, { cursor: 0, challenges: 0, closeUps: new Set(), retained: new Set() });
  const history = cameraHistory.get(simulation);
  while (history.cursor < simulation.events.length) {
    const event = simulation.events[history.cursor];
    retainImportantContact(history, event);
    if (isCloseChallenge(event)) {
      if (history.challenges++ % 2 === 0) history.closeUps.add(history.cursor);
    }
    if (earnsSkillCloseUp(event)) history.closeUps.add(history.cursor);
    history.cursor++;
  }
  trimPresentationHistory(simulation, history, start);
  return history;
}

function retainImportantContact(history, event) {
  if (['goal', 'keeperClaim'].includes(event.type) || isAcrobatic(event)) history.retained.add(history.cursor);
}

// Whoever has thrown himself at a ball lies on the grass for longer than the other contacts are kept for.
const isAcrobatic = ({ type, kind }) => type.endsWith('Preparation') || kind in ACROBATICS;

function trimPresentationHistory(simulation, history, start) {
  for (const id of history.closeUps) if (id < start) history.closeUps.delete(id);
  for (const id of history.retained) {
    const event = simulation.events[id];
    if (simulation.time - event.time > contactHistorySeconds(event)) history.retained.delete(id);
  }
}

// A deliberate special move is worth a close-up anywhere; a measured change of direction only near the goals.
function earnsSkillCloseUp(event) {
  return event.type === 'skill' && (!event.observed || Math.abs(event.fromPos.x) > SIM_VIEW_DATA.camera.challengeZoneMetres);
}

function isCloseChallenge(event) {
  const position = event.ballPosition ?? event.toPos;
  return event.type === 'tackle' && position && Math.abs(position.x) > SIM_VIEW_DATA.camera.challengeZoneMetres;
}

function copyPresentationContact(event, cue) {
  return { ...cue, type: event.type, fromId: event.fromId, toId: event.toId, teamId: event.teamId,
    ...(event.gazeTarget ? { gazeTargetId: event.gazeTargetId, gazeTarget: { ...event.gazeTarget } } : {}),
    ...(event.technique ? { technique: structuredClone(event.technique) } : {}),
    ...(event.strike ? { strike: { ...event.strike } } : {}),
    ...(event.type === 'shot' ? { power: event.power } : {}),
    ...(event.ballExit ? { ballExit: structuredClone(event.ballExit) } : {}),
    ...keeperContactPresentation(event),
    ...duelPresentation(event),
    ...(event.type === 'goal' ? { matchTime: event.matchTime, score: { ...event.score }, ballOver: event.ballOver } : {}),
    observed: event.observed, reachDifficulty: event.reachDifficulty, lastMoment: event.lastMoment,
    time: event.physicsTime ?? event.time, kind: event.kind, style: event.style, lineX: event.lineX, height: event.height, success: event.success, result: event.result, restartKind: event.restartKind, turn: event.turn,
    fromPos: event.fromPos ? { ...event.fromPos } : null, toPos: event.toPos ? { ...event.toPos } : null,
    ...headedPresentation(event), ...whereMet(event) };
}

// What he does with his head, and which way his forehead looks.
const headedPresentation = ({ manner, facing }) => manner ? { manner, facing } : {};

// A high ball that he lets come on to him is seen to be taken where it meets him, not where it became his.
const whereMet = ({ met }) => met ? { time: met.time, height: met.height, fromPos: { ...met.position } } : {};

function keeperContactPresentation(event) {
  if (event.type === 'save') return { onTarget: event.onTarget, reactionAt: event.reactionAt };
  if (event.keeper?.scorpion) return { scorpionContactTime: event.keeper.scorpion.contactTime };
  return {};
}

function duelPresentation(event) {
  if (event.type === 'duel' && event.kind === 'shoulder') return { slowedId: event.slowedId };
  if (event.type !== 'tackle') return {};
  return { contact: event.contact, speed: event.speed, bodyContact: event.bodyContact, followThroughContact: event.followThroughContact,
    manualStanding: event.manualStanding, victimHeading: event.victimHeading, victimPosition: event.victimPosition && { ...event.victimPosition } };
}

function contactHistorySeconds(event) {
  if (event.type.endsWith('Preparation')) return ACROBATICS[event.kind ?? 'bicycle'].leadSeconds.most + ACROBATICS[event.kind ?? 'bicycle'].downSeconds;
  if (event.type === 'goal') return SIM_VIEW_DATA.atmosphere.goalSeconds;
  if (event.type === 'offside') return SIM_VIEW_DATA.offside.seconds;
  return event.type === 'keeperClaim' ? SIM_VIEW_DATA.pose.handHistorySeconds : SIM_VIEW_DATA.contacts.seconds;
}
