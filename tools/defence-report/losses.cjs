const { metres, onThePitch, carrierId, defendingTeam, depthOf } = require('./moments.cjs');

const AFTER_SECONDS = 4, AT_HIM_METRES = 3;

/* The first seconds after a team has lost the ball to a man in open play: how soon somebody is at him, or has the ball back, and how many
   of its men are behind the ball at the end of them. */
function lossWatcher() {
  const losses = [];
  let holds = null, open = null;
  return { losses, watch(simulation) {
    const team = defendingTeam(simulation);
    if (open && (!team || team !== open.team)) open = finish(open, simulation, { wonBack: !!team, losses });
    if (!team || carrierId(simulation) == null) { if (!team) holds = null; return; }
    if (holds && holds !== simulation.ball.teamId) open = { team, since: simulation.time, atHim: null };
    holds = simulation.ball.teamId;
    if (open) open = follow(open, simulation, losses);
  } };
}

function follow(loss, simulation, losses) {
  const passed = simulation.time - loss.since, { ball: { position } } = simulation;
  if (loss.atHim == null && onThePitch(loss.team).some(player => metres(player.position, position) <= AT_HIM_METRES)) loss.atHim = passed;
  return passed >= AFTER_SECONDS ? finish(loss, simulation, { wonBack: false, losses }) : loss;
}

function finish({ team, since, atHim }, { time, ball }, { wonBack, losses }) {
  const ballDepth = depthOf(ball.position, team), { press, approach } = team.tactics;
  losses.push({ press, approach: approach ?? 'Dengeli', atHim, wonBack, seconds: time - since, behindBall: time - since >= AFTER_SECONDS ? onThePitch(team).filter(({ position }) => depthOf(position, team) < ballDepth).length : null });
  return null;
}

module.exports = { lossWatcher };
