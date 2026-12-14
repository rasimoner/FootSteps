import MATCH_SIM_DATA from '../../../data/match-sim.json';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';

const { idleExcitement, goalExcitement, quietExcitement, crowdMoments } = SIM_VIEW_DATA.atmosphere;

export function anticipation(position, direction) {
  if (!position || Math.abs(position.z) > SIM_VIEW_DATA.crowd.dangerWidth) return idleExcitement;
  const distance = position.x * direction - SIM_VIEW_DATA.crowd.dangerStart;
  const progress = Math.min(1, Math.max(0, distance / (MATCH_SIM_DATA.pitch.length / 2 - SIM_VIEW_DATA.crowd.dangerStart)));
  return idleExcitement + progress * (SIM_VIEW_DATA.crowd.dangerPeak - idleExcitement);
}

function crowdSide(id, userHome) {
  if (id === 'home' || id === 'away') return id;
  if (id === 'user' || id === 'opponent') return (id === 'user') === userHome ? 'home' : 'away';
  return null;
}

function attack(frame) {
  const ball = frame.ball ?? {};
  if (ball.restart?.kind === 'penalty') return { team: ball.restart.teamId, level: crowdMoments.penaltyAttack, opposing: crowdMoments.penaltyDefence };
  if (ball.restart || ball.heldBy != null || (frame.phase && frame.phase !== 'playing')) return {};
  return openPlayAttack(ball, frame.players);
}

function openPlayAttack(ball, players) {
  const carrier = players.find(player => player.id === ball.ownerId);
  const team = ball.shot?.teamId ?? carrier?.teamId ?? ball.teamId;
  const attacker = players.find(player => player.teamId === team);
  const level = anticipation(ball.position, attacker?.direction ?? 0);
  return { team, level: ball.shot && level >= crowdMoments.shotThreshold ? crowdMoments.dangerousShot : level };
}

function eventTeam(frame, event) {
  return event.teamId ?? frame.players.find(player => player.id === event.fromId)?.teamId;
}

export function scoringCrowdSide(frame, goal, userHome) { return crowdSide(eventTeam(frame, goal), userHome); }

function cueStrength(event) {
  if (event.type === 'post') return crowdMoments.postSurge;
  if (event.type === 'save' && event.onTarget && (event.lastMoment || event.reachDifficulty >= crowdMoments.saveDifficulty)) return crowdMoments.saveSurge;
  return 0;
}

function recentSurge(frame, userHome) {
  for (let index = frame.contacts.length - 1; index >= 0; index--) {
    const event = frame.contacts[index], elapsed = frame.physicsTime - event.time;
    if (elapsed < 0 || elapsed >= crowdMoments.seconds) continue;
    const peak = cueStrength(event);
    if (!peak) continue;
    const side = crowdSide(eventTeam(frame, event), userHome);
    if (side) return { side, strength: peak * pulse(elapsed) };
  }
  return { side: null, strength: 0 };
}

function pulse(elapsed) {
  const { riseSeconds, holdUntilSeconds, seconds } = crowdMoments;
  if (elapsed < riseSeconds) return elapsed / riseSeconds;
  const fade = Math.max(0, elapsed - holdUntilSeconds) / (seconds - holdUntilSeconds);
  return 1 - fade * fade * (3 - 2 * fade);
}

function goalResponse(goal, side) {
  return { home: side === 'home' ? goalExcitement : quietExcitement, away: side === 'away' ? goalExcitement : quietExcitement,
    time: goal.time, end: Math.sign(goal.toPos?.x ?? 0), homeSurge: 0, awaySurge: 0 };
}

export function reaction(frame, goal, userHome) {
  const scoringSide = goal && scoringCrowdSide(frame, goal, userHome);
  if (scoringSide) return goalResponse(goal, scoringSide);
  const { team, level, opposing = idleExcitement } = attack(frame);
  const attackingSide = crowdSide(team, userHome);
  const surge = recentSurge(frame, userHome);
  return { home: attackingSide === 'home' ? level : opposing, away: attackingSide === 'away' ? level : opposing, time: -1, end: 0,
    homeSurge: surge.side === 'home' ? surge.strength : 0, awaySurge: surge.side === 'away' ? surge.strength : 0 };
}
