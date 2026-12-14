import SIM_VIEW_DATA from '../../../data/match-sim-view.json';

const { idleExcitement, goalExcitement, quietExcitement } = SIM_VIEW_DATA.atmosphere;

export function anticipation(position, direction) {
  if (!position || Math.abs(position.z) > SIM_VIEW_DATA.crowd.dangerWidth) return idleExcitement;
  const distance = position.x * direction - SIM_VIEW_DATA.crowd.dangerStart;
  const progress = Math.min(1, Math.max(0, distance / (52.5 - SIM_VIEW_DATA.crowd.dangerStart)));
  return idleExcitement + progress * (SIM_VIEW_DATA.crowd.dangerPeak - idleExcitement);
}

function atHome(id, userHome) {
  if (id === 'home' || id === 'away') return id === 'home';
  return (id === 'user') === userHome;
}

function attack(frame) {
  const ball = frame.ball ?? {};
  const carrier = frame.players.find(player => player.id === ball.ownerId);
  const team = ball.shot?.teamId ?? carrier?.teamId ?? ball.teamId;
  const attacker = carrier ?? frame.players.find(player => player.teamId === team);
  const level = ball.shot ? SIM_VIEW_DATA.crowd.dangerPeak : anticipation(ball.position, attacker?.direction ?? 0);
  return { team, level };
}

function goalResponse(frame, goal, userHome) {
  const scorer = goal.teamId ?? frame.players.find(player => player.id === goal.fromId)?.teamId;
  const home = atHome(scorer, userHome);
  return { home: home ? goalExcitement : quietExcitement, away: home ? quietExcitement : goalExcitement,
    time: goal.time, end: Math.sign(goal.toPos?.x ?? 0) };
}

export function reaction(frame, goal, userHome) {
  if (goal) return goalResponse(frame, goal, userHome);
  const { team, level } = attack(frame), home = atHome(team, userHome);
  return { home: home ? level : idleExcitement, away: home ? idleExcitement : level, time: -1, end: 0 };
}
