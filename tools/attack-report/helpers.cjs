const { clock } = require('../../src/data/match-sim.json');
const { carrierId, defendingTeam, metres, onThePitch } = require('../defence-report/moments.cjs');

const EVERY_STEPS = Math.round(0.5 / clock.stepSeconds), PRESSED_METRES = 2.5, NEAREST_MATE_METRES = 4, FARTHEST_MATE_METRES = 30, ROOM_METRES = 1, RUNS_ABOVE_SPEED = 4.5;

/* Whom a man can play it to when somebody is on him: how many of his team-mates a ball along the grass gets to with room to spare, whether one of
   them stands ahead of him, and whether one is on his way behind the other team's line. */
function helperWatcher(api) {
  const moments = [];
  let steps = 0;
  return { moments, watch(simulation) {
    const team = defendingTeam(simulation), id = carrierId(simulation);
    if (!team || id == null || steps++ % EVERY_STEPS) return;
    const ours = simulation.teams.find(other => other !== team), carrier = ours.players.find(player => player.id === id);
    if (carrier.slot === 'GK' || !onThePitch(team).some(({ position }) => metres(position, carrier.position) <= PRESSED_METRES)) return;
    const open = onThePitch(ours).filter(mate => mate !== carrier && isOpen(api, simulation, { carrier, mate, team }));
    moments.push({ open: open.length, isOneAhead: open.some(mate => isAhead(mate, carrier, ours)), isOneRunning: onThePitch(ours).some(mate => mate !== carrier && mate.velocity.x * ours.direction >= RUNS_ABOVE_SPEED) });
  } };
}

const isAhead = (mate, carrier, { direction }) => (mate.position.x - carrier.position.x) * direction > 0;

function isOpen(api, simulation, { carrier, mate, team }) {
  const distance = metres(simulation.ball.position, mate.position);
  if (distance < NEAREST_MATE_METRES || distance > FARTHEST_MATE_METRES) return false;
  const way = api.passWay(simulation, carrier, { fromId: carrier.id, toId: mate.id, target: { ...mate.position }, distance });
  return api.clearanceOfPass(way, team.players.filter(({ sentOff }) => !sentOff)) >= ROOM_METRES;
}

module.exports = { helperWatcher };
