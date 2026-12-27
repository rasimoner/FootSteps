import MATCH_SIM_DATA from '../../data/match-sim.json';
import SAVES from '../../data/match-sim-keeper-saves.json';

const { technique: settings, body, deflection } = SAVES;
const { max, sqrt, sign, hypot } = Math, BALL_RADIUS = MATCH_SIM_DATA.ball.radius;

export const fallsWith = technique => ['low', 'dive', 'stretch'].includes(technique);
export const kneelsWith = technique => ['foot', 'scoop'].includes(technique);

/* What a keeper does to get at a ball that passes him so far to the side and so high: straight at him he goes down behind it, takes it
   at the chest or over his head, a step away he leans across, farther off he dives, with one hand when two do not get there. A low
   shot from close by leaves him nothing but a foot. */
export function chooseSaveTechnique({ lateral, height, difficulty, seconds }) {
  if (isForTheFoot({ lateral, height, seconds })) return 'foot';
  if (lateral <= settings.straightMetres) return height < settings.lowHeight ? 'scoop' : height < settings.chestHeight ? 'chest' : 'overhead';
  if (lateral <= settings.sideMetres) return height < settings.lowHeight ? 'low' : height < settings.sideHeight ? 'side' : 'overhead';
  return lateral > settings.stretchMetres || difficulty > settings.stretchDifficulty ? 'stretch' : 'dive';
}

function isForTheFoot({ lateral, height, seconds }) {
  const { nearestMetres, farthestMetres, maximumHeight, maximumSeconds } = settings.foot;
  return height <= maximumHeight && lateral >= nearestMetres && lateral <= farthestMetres && seconds < maximumSeconds;
}

/* Where his hips are when his hands are at the ball: as low as the ball is, and only as far to the side as his outstretched arms
   leave him to go. */
export function bodyAtSave({ lateral, height }) {
  const centre = height + BALL_RADIUS, hips = body.lowestHips + body.hipsPerBallHeight * centre;
  const reach = sqrt(max(0, body.handReachMetres ** 2 - (centre - hips) ** 2));
  return { hips, lateral: max(body.nearShare * lateral, lateral - reach) };
}

// One hand or a foot cannot hold a shot.
export const canHold = technique => !['foot', 'stretch'].includes(technique);

/* Where a ball he does not hold goes: fists drive it out, a foot and the chest send it forwards, and an open hand turns it aside. */
export function deflectedSave({ technique, touching, keeperY, direction }) {
  const speed = hypot(touching.velocity.x, touching.velocity.y), side = sign(touching.position.y - keeperY) || 1, way = waysOff(technique), power = speed * MATCH_SIM_DATA.goalkeeper.parrySpeedFactor;
  return { velocity: { x: direction * power * way.forward, y: side * power * way.side }, verticalVelocity: way.lift };
}

function waysOff(technique) {
  const { parryForwardWeight, parrySideWeight, parryVerticalSpeed } = MATCH_SIM_DATA.goalkeeper;
  const name = technique === 'overhead' ? 'punch' : technique === 'scoop' ? 'chest' : technique;
  return deflection[name] ?? { forward: parryForwardWeight, side: parrySideWeight, lift: parryVerticalSpeed };
}
