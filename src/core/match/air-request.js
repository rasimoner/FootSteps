import AERIAL from '../../data/aerial-play.json';
import { isAnybodysBall } from '../sim/ball-in-the-air.js';
import { comesInTheAir, firstToHead, nearlyComesInTheAir } from '../sim/coming-in-the-air.js';
import { isLeaping } from '../sim/leap.js';
import { simulationRuntime } from '../sim/simulation-runtime.js';

const { mostSecondsAgo } = AERIAL.asked.coming;
// What a button is for while the ball is still in the air. A feint needs a ball at his feet.
const BUTTONS = { shot: 'shot', pass: 'pass', tackle: 'clear' }, buttonOf = ({ action, kind }) => action === 'pass' && kind === 'through' ? 'through' : BUTTONS[action];

/* What the player has asked his man to do with a ball that comes to him through the air: one tap is a header or a volley, two quick ones a strike with the
   whole body, and any more are one again. It is kept in the session as `airRequest` from the tap until somebody has the ball, and until then the thumb and
   the finger may still change what it is for. Null when there is none. */
export function followAirRequest(game, input) {
  const tap = tapOf(game, input);
  if (tap) askInTheAir(game, tap);
  const { airRequest: asked } = game;
  if (!asked) return null;
  if (!isStillComing(game, asked) || input.preparing?.kind === 'fake' || input.kind === 'cruyff') return forgetAirRequest(game, input);
  Object.assign(asked, shownBy(input), asked.action === 'clear' ? null : fingerOf(input));
  return asked;
}

// The finger that is still down has done what it was there for, unless he has the ball now; its coming up asks for nothing more.
function forgetAirRequest(game, { preparing, action }) {
  game.spentPress = !!preparing && !action && game.simulation.ball.ownerId !== game.airRequest.playerId;
  game.airRequest = null;
  return null;
}

// A tap as the pad has counted it, or what a button is let go for when nobody has counted.
function tapOf({ airRequest, defending }, { tapped, action, kind, secondsAgo = 0 }) {
  if (tapped) return tapped;
  const asked = buttonOf({ action, kind });
  return asked && !airRequest && (asked === 'clear') === defending ? { action: asked, count: 1, secondsAgo } : null;
}

function askInTheAir(game, tap) {
  const { simulation, airRequest: before } = game, { action, count, secondsAgo } = tap, isSameBurst = count > 1 && before?.action === action;
  const player = isSameBurst ? selectedMan(game) : manForIt(game);
  game.spentPress = !player && isSecondAtHisFoot(game, tap);
  game.airRequest = null;
  if (!player) return;
  game.selectedId = player.id;
  // How well he has timed it goes by the first tap of a pair.
  const pressedAt = isSameBurst ? before.pressedAt : simulation.time - Math.min(mostSecondsAgo, secondsAgo);
  game.airRequest = { playerId: player.id, action, taps: action === 'shot' && count === 2 ? 2 : 1, touch: touchOf(simulation.ball), pressedAt, kind: null, power: 0, x: 0, y: 0 };
}

const selectedMan = ({ simulation, selectedId }) => simulationRuntime(simulation).byId.get(selectedId);

// Whoever of his is up for it already, or else his own man, or whoever can still have his head to it, or his own man when he is only just too late.
function manForIt(game) {
  const { simulation, team } = game, own = selectedMan(game);
  return upForIt(game) ?? [own, firstToHead(simulation, team)].find(man => man && comesInTheAir(simulation, man)) ?? (own && nearlyComesInTheAir(simulation, own) ? own : null);
}

const upForIt = ({ simulation, team }) => isAnybodysBall(simulation) ? team.players.find(player => isLeaping(player) && simulation.time <= player.duel.leap.contactAt) : null;

// With the ball at his foot the first tap has said it all: another one right after it means nothing.
function isSecondAtHisFoot(game, { action, count }) {
  const { ball: { ownerId, carry } } = game.simulation;
  if (count === 1) game.shootsFromFoot = action === 'shot' && (ownerId ?? carry?.playerId) === game.selectedId;
  return count > 1 && game.shootsFromFoot;
}

const isStillComing = ({ simulation, selectedId }, { playerId, touch }) => playerId === selectedId && isAnybodysBall(simulation) && touch === touchOf(simulation.ball);
const touchOf = ({ lastTouchId, controlAfterTick }) => `${lastTouchId} ${controlAfterTick}`;

// Where the thumb points on the screen comes before where it points on a map.
function shownBy({ aim, passAim, x = 0, y = 0 }) {
  const shown = aim ?? passAim;
  return { x: shown?.x ?? x, y: shown?.y ?? y };
}

function fingerOf({ preparing, action, kind, power }) {
  const finger = action ? { kind, power } : preparing;
  return finger ? { kind: finger.kind ?? null, power: finger.power ?? 0 } : null;
}
