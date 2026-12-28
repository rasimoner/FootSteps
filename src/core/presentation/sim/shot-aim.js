import { foreseeManualShot } from '../../sim/manual-shot.js';
import { activeStrike } from '../../sim/strike-process.js';
import { isShownByThumb, stickForStrike } from '../santra/controls.js';
import { careerScreenDirection } from './career-screen-direction.js';
import { createShotAimRing } from './shot-aim-ring.js';

const hasBall = ({ ownerId, carry }, playerId) => ownerId === playerId || carry?.playerId === playerId;

/* The player's shot as he sees it: his thumb points at the goal on the screen, and a ring on the goal shows where the ball is going, from
   the press of the button until the boot meets the ball. */
export function createShotAim(container) {
  const ring = createShotAimRing(container);
  let view = null;
  return {
    onScreen: input => view ? aimOnScreen(input, view) : input,
    draw({ frame, selected, camera }, session, controls) {
      const canShoot = selected && frame.phase === 'playing' && !session.defending && !session.waiting;
      view = canShoot ? { position:strikingPlace(frame, selected), camera } : null;
      ring.draw(canShoot ? foreseenShot(session, heldShot(controls, view)) : null, camera);
    },
    clear() { view = null; ring.clear(); },
  };
}

// The picture leans the goal over: the thumb points at the corner the player sees, not at where it lies on a map.
function aimOnScreen(input, { position, camera }) {
  const { x, y } = careerScreenDirection({ x:input.x, y:input.y }, position, camera), { preparing } = input;
  return { ...input, aim:{ x, y }, ...(preparing?.action === 'shot' ? { preparing:{ ...preparing, x, y } } : {}) };
}

// The ball when it is his, or else the man himself, for a pass that is still on its way to him.
function strikingPlace({ ball }, { id, position }) {
  return hasBall(ball, id) ? { x:ball.position.x, y:0, z:ball.position.z } : position;
}

// The shot whose button is down, aimed as the match will read it. A feint only looks like one.
function heldShot({ held, pad }, view) {
  const preparing = held();
  if (preparing?.action !== 'shot' || preparing.kind === 'fake') return null;
  return isShownByThumb(pad, { preparing }) ? aimOnScreen({ ...stickForStrike(pad), preparing }, view).preparing : preparing;
}

// Once the button is up it is the strike itself. Nothing is known yet of a shot whose ball is still on its way to him.
function foreseenShot({ simulation, team, selectedId }, held) {
  const player = team.players.find(({ id }) => id === selectedId), strike = activeStrike(simulation.ball);
  if (!hasBall(simulation.ball, selectedId)) return null;
  if (strike?.committedAt == null) return held && foreseeManualShot(simulation, player, held);
  return strike.action === 'shot' && strike.request ? foreseeManualShot(simulation, player, { ...strike.request, settledLateral:strike.target?.y }) : null;
}
