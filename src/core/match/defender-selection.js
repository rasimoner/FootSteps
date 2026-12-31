import PLAYER_DEFENCE from '../../data/player-defence.json';
import SANTRA_DATA from '../../data/santra.json';
import { pointDistance } from '../sim/geometry.js';
import { firstToHead } from '../sim/coming-in-the-air.js';
import { isOnHisFeet, simulationPlayerAvailable } from '../sim/duel-state.js';
import { bestDefender } from '../sim/press-choice.js';
import { santraDirection } from './pass-aim.js';

const { selection, secondMan } = PLAYER_DEFENCE, RADIANS = Math.PI / 180, STILL = { x: 0, y: 0, strength: 0 };

/* Who of the team the player has in his hand without the ball: whom he gets when he asks for another one, and who comes by himself when they
   pass. A session keeps `switchAt`, until when the man stays, `followed`, the pass that has been answered, `handOver` and `helperId`. */
const outfield = ({ players }) => players.filter(({ sentOff, slot }) => !sentOff && slot !== 'GK');

export function chooseDefender(game, change) {
  const { simulation, team } = game;
  if (!change && game.defending && simulation.time < game.switchAt) return;
  const options = outfield(team).filter(({ id }) => !change || id !== game.selectedId);
  const best = game.separateTackles ? bestDefender(simulation, team, { candidates: options }) : nearestTo(simulation.ball.position, options);
  takeInHand(game, best?.id);
  if (change) game.choseAt = simulation.time;
}

function takeInHand(game, id) {
  game.selectedId = id ?? game.selectedId;
  game.handOver = null;
  game.switchAt = game.simulation.time + SANTRA_DATA.derby.switchSeconds;
}

function nearestTo(spot, players) {
  return players.toSorted((left, right) => pointDistance(left.position, spot) - pointDistance(right.position, spot))[0];
}

/* They have passed: the man who can do most about it, for a high ball the one who has his head to it first, is the player's now, whatever his thumb is
   doing. Not while he has a foot in, and not when he has just picked his man himself. Each pass is answered once. */
export function followTheirPass(game, input) {
  const { simulation, team, selectedId } = game, man = team.players.find(({ id }) => id === selectedId), isReady = isOnHisFeet(man);
  if (!isUnanswered(game) || man.duel.tackle) return;
  game.followed = simulation.ball.flight.eventIndex;
  if (isReady && simulation.time - game.choseAt < selection.ownChoiceSeconds) return;
  const best = firstToHead(simulation, team) ?? bestDefender(simulation, team, { candidates: outfield(team), keeps: selectedId, seconds: isReady ? selection.keepsSeconds : 0 });
  if (best && best.id !== selectedId) handOverTo(game, best, santraDirection(input));
}

const isUnanswered = ({ defending, followed, team, simulation: { ball: { flight } } }) => defending && flight && flight.teamId !== team.id && followed !== flight.eventIndex;

export function handOverTo(game, { id }, { x, y, strength }) {
  takeInHand(game, id);
  if (strength) game.handOver = { x, y, until: game.simulation.time + selection.handOverSeconds };
}

/* The thumb still pushes the way the man before had to go. Until it has moved, or for a moment at most, the new one goes for the ball by himself;
   if that is where the thumb pushes, it leads him at once. */
export function stickOfHisMan(game, input) {
  const stick = santraDirection(input), { handOver, simulation } = game;
  if (!handOver) return { stick };
  if (stick.strength && simulation.time < handOver.until && !input.action && !leadsAlready(game, stick)) return { stick: STILL, meets: true };
  game.handOver = null;
  return { stick };
}

function leadsAlready({ handOver, team, selectedId }, stick) {
  const { velocity } = team.players.find(({ id }) => id === selectedId);
  return !isWithin(selection.turnedDegrees, handOver, stick) || Math.hypot(velocity.x, velocity.y) > selection.goesFromSpeed && isWithin(selection.sameWayDegrees, velocity, stick);
}

const isWithin = (degrees, left, right) => (left.x * right.x + left.y * right.y) / (Math.hypot(left.x, left.y) * Math.hypot(right.x, right.y) || 1) >= Math.cos(degrees * RADIANS);

/* As long as the player calls for help a team-mate presses for him: the one who gets there first of all the others. He is changed only for one
   who is clearly sooner, and only when the ball has gone to somebody else. */
export function secondManOf(game) {
  const { simulation, team, callsHelp, helperId, selectedId } = game, against = callsHelp ? rivalOnBall(simulation) : null;
  if (!callsHelp) game.helperId = null;
  else if (!canGoOnHelping(game) || game.helpedAgainst !== against) {
    const others = outfield(team).filter(({ id }) => id !== selectedId);
    Object.assign(game, { helpedAgainst: against, helperId: bestDefender(simulation, team, { candidates: others, keeps: helperId, seconds: secondMan.keepsSeconds })?.id ?? null });
  }
  return game.helperId;
}

const rivalOnBall = ({ ball: { ownerId, carry, flight } }) => ownerId ?? carry?.playerId ?? flight?.toId ?? null;

function canGoOnHelping({ team, helperId, selectedId }) {
  const helper = team.players.find(({ id }) => id === helperId);
  return !!helper && helperId !== selectedId && simulationPlayerAvailable(helper);
}
