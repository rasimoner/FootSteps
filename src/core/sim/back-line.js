import MATCH_SIM_DATA from '../../data/match-sim.json';
import DEFENCE_DATA from '../../data/match-sim-team-defence.json';
import PLAYER_DEFENCE from '../../data/player-defence.json';
import { simulationPlayerAvailable } from './duel-state.js';
import { clampSimValue, pointDistance, valueInTable } from './geometry.js';
import { metresFromOwnGoal, ownGoal } from './own-goal.js';
import { hasCalledMan } from './second-man.js';
import { simulationRuntime } from './simulation-runtime.js';
import { teamApproach } from './tactical-approach.js';

const settings = DEFENCE_DATA.backLine;

/* How far from its goal a defending team keeps its back line: all four read it from the same ball, and so they go up and back
   together. They follow the ball, step up on a man who is pressed or turned away and has nobody to send through, and drop off
   one who has time to look up. Behind a second man whom the player has sent to the ball they move up as well, and leave the room behind them. Near their goal it is the ball alone that counts, whatever the team was told. While the ball is far
   enough they wait for the one of them who is still on his way back. */
export function backLineMetres(simulation, team) {
  const ballMetres = metresFromOwnGoal(ballTheyRead(simulation), team), { tacticsFromMetres, tacticsFullMetres } = settings;
  const freely = clampSimValue((ballMetres - tacticsFromMetres) / (tacticsFullMetres - tacticsFromMetres), 0, 1);
  const metres = valueInTable(settings.metresByBall, ballMetres) + freely * (toldMetres(team) + threatMetres(simulation, team) + (hasCalledMan(simulation, team) ? PLAYER_DEFENCE.secondMan.lineUpMetres : 0));
  return Math.max(metres, Math.min(lastManMetres(team) - settings.waitsFromMetres, ballMetres - settings.waitsWhileBallMetres));
}

// The one of them who is farthest from the goal and not there for the ball.
function lastManMetres(team) {
  return Math.max(...team.players.filter(player => player.line === 'defence' && player.role === 'block' && simulationPlayerAvailable(player)).map(({ position }) => metresFromOwnGoal(position, team)));
}

// A pass on its way is read from where it goes to as much as from where it is.
function ballTheyRead({ ball: { position, flight } }) {
  if (!flight?.target) return position;
  const share = settings.readsPassShare;
  return { x: position.x + (flight.target.x - position.x) * share, y: position.y + (flight.target.y - position.y) * share };
}

const toldMetres = team => MATCH_SIM_DATA.tactics.lineShift[team.tactics.line] - teamApproach(team).defensiveDepth;

function threatMetres(simulation, team) {
  const freedom = freedomOfCarrier(simulation, team);
  return freedom == null ? 0 : settings.stepsUpMetres * (1 - freedom) - settings.dropsOffMetres * freedom;
}

// 0 for a man who is pressed or has his back to the goal, 1 for one who looks at it with nobody near him.
function freedomOfCarrier(simulation, team) {
  const { ball } = simulation, carrier = simulationRuntime(simulation).byId.get(ball.ownerId ?? ball.carry?.playerId);
  if (!carrier || carrier.teamId === team.id) return null;
  const nearest = Math.min(...team.players.filter(simulationPlayerAvailable).map(({ position }) => pointDistance(position, carrier.position)));
  const time = clampSimValue((nearest - settings.pressedWithinMetres) / (settings.freeFromMetres - settings.pressedWithinMetres), 0, 1);
  const goal = ownGoal(team), looks = Math.cos(Math.atan2(goal.y - carrier.position.y, goal.x - carrier.position.x) - carrier.heading);
  return time * (1 + looks) / 2;
}

// Together means in time as well: he hurries over the last metres, where a man on his own would stroll.
export const gaitInLine = metres => gaitOver(metres, settings.gaitMetres);
export const gaitToMan = metres => gaitOver(metres, DEFENCE_DATA.marking.gaitMetres);

const gaitOver = (metres, from) => ['sprint', 'run', 'jog'].find(gait => metres >= from[gait]) ?? 'walk';
