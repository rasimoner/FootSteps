import STRIKE_DATA from '../../data/match-sim-strikes.json';

/* Which part of which boot can send the ball where. A bearing is the angle from the body to the ball's path,
   positive to the player's right; `inward` is the same angle seen from the striking foot, positive across the body. */
const RADIANS = Math.PI / 180;
const FEET = { Right: 1, Left: -1 }, CURLS = { left: 1, right: -1 };
const { choice, contacts, bearingToleranceDegrees } = STRIKE_DATA;
// Who chooses the moment himself turns to his man first, and keeps his heel for one who is straight behind him.
const chosenPasses = { ...STRIKE_DATA.techniques.pass, heel: { ...STRIKE_DATA.techniques.pass.heel, ...STRIKE_DATA.chosenHeel } };

export function chooseStrikeTechnique({ ballSide = 0, current = null, ...request }) {
  const techniques = Object.entries(techniquesFor(request)).filter(([, settings]) => request.distance <= (settings.maximumDistance ?? Infinity));
  let best = null;
  for (const [technique, settings] of techniques) for (const foot of Object.keys(FEET)) {
    const turn = turnDegrees(settings, { foot, bearing: request.bearing });
    const cost = strikeCost({ settings, foot, turn, bearing: request.bearing }) + ballSideCost(foot, ballSide) + curlCost(request.curl, technique, foot)
      - (current?.technique === technique && current.foot === foot ? choice.keepBonus : 0);
    if (!best || cost < best.cost) best = { technique, foot, turn: turn * RADIANS, cost };
  }
  return { technique: best.technique, foot: best.foot, turn: best.turn };
}

/* The turn of the body, in radians, that brings the ball's path inside the technique's range; 0 when it is. */
export function strikeTurn(request, marginDegrees = 0) {
  return turnDegrees(techniquesFor(request)[request.technique], request, marginDegrees) * RADIANS;
}

export function strikeReaches(request) {
  return Math.abs(strikeTurn(request)) <= bearingToleranceDegrees * RADIANS;
}

// A ball hit another way than planned, high or at the goal, may have no use for the technique he was drawn back for.
export const isTechniqueFor = (request, technique) => technique in techniquesFor(request);

function techniquesFor({ action, lofted, choosesMoment }) {
  if (action !== 'pass') return STRIKE_DATA.techniques[action];
  return lofted ? STRIKE_DATA.techniques.loft : choosesMoment ? chosenPasses : STRIKE_DATA.techniques.pass;
}

function turnDegrees(settings, { foot, bearing }, margin = 0) {
  const offset = wrapDegrees(inwardDegrees(foot, bearing) - settings.centre);
  const excess = Math.max(0, Math.abs(offset) - settings.half + margin);
  return excess ? -FEET[foot] * Math.sign(offset) * excess : 0;
}

function strikeCost({ settings, foot, turn, bearing }) {
  const away = Math.abs(wrapDegrees(inwardDegrees(foot, bearing) - (settings.centre === 180 ? 180 : 0)));
  return settings.cost + settings.strain * away + Math.abs(turn) * choice.turnCost + (foot === 'Left' ? choice.weakFootCost : 0);
}

// No footedness is recorded for a player yet: the right foot is preferred and the ball's side can overrule it.
function ballSideCost(foot, ballSide) {
  return Math.max(0, -FEET[foot] * ballSide) * choice.ballSideCost;
}

// A shot that is meant to bend one way asks for a boot that bends it there: how much of the bend another one lacks is what it costs.
function curlCost(curl, technique, foot) {
  if (!curl) return 0;
  const most = contacts.placed.inside.across, bend = FEET[foot] * contacts.placed[technique].across / most;
  return choice.curlCost * (1 - bend * CURLS[curl]);
}

const inwardDegrees = (foot, bearing) => -FEET[foot] * bearing / RADIANS;
const wrapDegrees = degrees => Math.atan2(Math.sin(degrees * RADIANS), Math.cos(degrees * RADIANS)) / RADIANS;
