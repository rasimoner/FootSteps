import PASS_DATA from '../../data/player-passes.json';
import { pointDistance, subtractPoints } from '../sim/geometry.js';
import { attackingOffsideLine } from '../sim/offside-line.js';
import { openness, planPlayerPass } from '../sim/player-pass.js';
import { isInTheBox, isWideForCross } from '../sim/player-cross.js';
import { santraDirection } from './pass-aim.js';

const { choice, outlook, through, cross, useful } = PASS_DATA, DEGREES = 180 / Math.PI;

/* Whom the player passes to, and how: the man his thumb shows him comes before everything else. Of two who stand the same way it is the
   one who is free; with the stick at rest, or when the thumb shows nobody, the best of all who are. A high ball from the wing to a man in
   the box is a cross. `from` is where the pass will be struck from. */
export function choosePass(simulation, { passer, mates, from }, request) {
  const others = mates.filter(mate => mate !== passer && !mate.sentOff && pointDistance(mate.position, from) >= choice.minimumMetres);
  const { options, isShown } = whomHeShows(others, from, { ...santraDirection(request), picture: request.picture, kind: request.kind });
  const wanted = asCross(simulation, passer, { request, options, isShown });
  const { direction } = simulation.teams.find(({ id }) => id === passer.teamId), worthOf = valuedBy(wanted.request.kind, { isShown, direction });
  const plans = wanted.options.map(receiver => ({ receiver, plan: planPlayerPass(simulation, passer, { receiver, request: wanted.request, from }) }));
  const { receiver, plan } = plans.reduce((best, next) => !best || worthOf(next.plan) > worthOf(best.plan) ? next : best, null) ?? { receiver: null, plan: null };
  return { request: wanted.request, receiver, plan };
}

/* What becomes of a pass that is played now, as well as it can be told beforehand: `open`, `tight`, `closed`, or `offside`. */
export function outlookOf(simulation, passer, { receiver, plan }) {
  const team = simulation.teams.find(({ id }) => id === passer.teamId);
  if (receiver.position.x * team.direction > attackingOffsideLine(simulation, team).threshold) return 'offside';
  const { clearMetres } = plan ?? planPlayerPass(simulation, passer, { receiver });
  if (clearMetres < outlook.tightMetres) return 'closed';
  return clearMetres < outlook.openMetres ? 'tight' : 'open';
}

// A run and a jump make a through ball and a cross good. Any other pass he shows wants a free man, and one for which he shows nobody a useful one.
function valuedBy(kind, { isShown, direction }) {
  if (kind === 'through' || kind === 'cross') return ({ worth }) => worth;
  return isShown ? openness : plan => openness(plan) + usefulness(plan, direction);
}

// Up the pitch rather than back, to a man with room around him, and neither under the passer's feet nor over half the pitch.
function usefulness({ fromPos, target, space, distance }, direction) {
  return (target.x - fromPos.x) * direction * useful.forwardMetreWorth + space * useful.spaceMetreWorth - Math.abs(distance - useful.usualMetres) * useful.awayFromUsualCost;
}

function asCross(simulation, passer, { request, options, isShown }) {
  const inTheBox = options.filter(mate => mate.slot !== 'GK' && isInTheBox(simulation, mate));
  const isHighBall = request.kind === 'loft' && isWideForCross(simulation, passer) && (isShown ? inTheBox.length === options.length : inTheBox.length > 0);
  if (request.kind !== 'cross' && !isHighBall) return { request, options };
  return { request: { ...request, kind: 'cross' }, options: inTheBox.length ? inTheBox : options };
}

function whomHeShows(mates, from, thumb) {
  const outfield = mates.filter(({ slot }) => slot !== 'GK');
  if (!thumb.strength) return { options: outfield, isShown: false };
  const beside = mates.map(mate => degreesBeside(subtractPoints(mate.position, from), thumb) + handicap(mate, from)), nearest = Math.min(...beside);
  const isShown = nearest <= choice.shownDegrees, within = isShown ? sameWayDegrees(thumb.kind) : choice.shownDegrees;
  return { options: mates.filter((_, index) => beside[index] <= nearest + within), isShown };
}

// For a ball he runs onto or jumps for the thumb shows the way, not so much the man.
const sameWayDegrees = kind => ({ through, cross }[kind] ?? choice).sameWayDegrees;

// Somebody out of reach, or his own keeper, is meant only when nobody else stands that way.
function handicap({ position, slot }, from) {
  const tooFar = Math.max(0, pointDistance(position, from) - choice.farMetres) * choice.degreesPerFarMetre;
  return tooFar + (slot === 'GK' ? choice.keeperDegrees : 0);
}

/* How far beside the thumb he stands, as the player sees it. The picture makes the depth of the pitch shorter than its width: two men who
   are well apart on the grass can stand close together on the screen. */
function degreesBeside(offset, { x, y, picture }) {
  const shown = onScreen({ x, y }, picture), stands = onScreen(offset, picture);
  return Math.abs(Math.atan2(shown.x * stands.y - shown.y * stands.x, shown.x * stands.x + shown.y * stands.y)) * DEGREES;
}

const onScreen = ({ x, y }, picture) => picture ? { x: x * picture.x.x + y * picture.y.x, y: x * picture.x.y + y * picture.y.y } : { x, y };
