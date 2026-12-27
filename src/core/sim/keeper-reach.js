import { effectiveCareerKeeperSkill } from './career-attributes.js';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import SAVES from '../../data/match-sim-keeper-saves.json';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { isKeeperDown } from './keeper-fall.js';

export function simulationKeeperReach(keeper, time) {
  const settings = MATCH_SIM_DATA.goalkeeper;
  const reflexes = effectiveCareerKeeperSkill(keeper, 'reflexes') / MATCH_SIM_DATA.attributes.maximum;
  const acceleration = keeper.attributes.acceleration / MATCH_SIM_DATA.attributes.maximum;
  const active = keeper.keeper.shotIndex == null ? 0 : Math.max(0, time - keeper.keeper.reactionAt);
  const extension = Math.min(settings.maximumDiveReach, active * keeperDiveSpeed(reflexes, acceleration)) * (isKeeperDown(keeper) ? SAVES.down.extensionShare : 1);
  return { horizontal: keeperBodyReach(keeper) + extension,
    vertical: Math.min(settings.maximumHeight, settings.standingHeight + active * settings.jumpSpeed), active };
}

function keeperDiveSpeed(reflexes, acceleration) {
  const settings = MATCH_SIM_DATA.goalkeeper;
  return settings.diveSpeed + reflexes * settings.reflexDiveSpeed + acceleration * settings.accelerationDiveSpeed;
}

// Long ground shots allow the keeper to move before contact. Count that
// lateral travel inside the dive allowance, not again as extra reach.
export function simulationShotKeeperReach(simulation, keeper, { time, position }) {
  const reach = simulationKeeperReach(keeper, time);
  if (!usesSharedLongShotReach(simulation, keeper)) return reach;
  const travelled = Math.abs(position.y - keeper.keeper.launchPosition.y);
  const body = keeperBodyReach(keeper);
  const reflexes = effectiveCareerKeeperSkill(keeper, 'reflexes') / MATCH_SIM_DATA.attributes.maximum;
  const acceleration = keeper.attributes.acceleration / MATCH_SIM_DATA.attributes.maximum;
  const remaining = Math.max(0, reach.active * keeperDiveSpeed(reflexes, acceleration) - travelled);
  const extension = Math.min(MATCH_SIM_DATA.goalkeeper.maximumDiveReach, remaining);
  return { ...reach, horizontal: body + extension, movementSpent: travelled };
}

function usesSharedLongShotReach(simulation, keeper) {
  const shot = simulation.ball.shot;
  if (!usesCareerGameplayRules(simulation) || !shot || !keeper.keeper.launchPosition) return false;
  if (keeper.keeper.shotIndex !== shot.eventIndex) return false;
  return isLongOpenPlayShot(shot, simulation.events[shot.eventIndex]);
}

function isLongOpenPlayShot(shot, event) {
  if (shot.penalty || shot.freeKick || event.keeper?.scorpion || event.height != null) return false;
  return event.distance >= MATCH_SIM_DATA.goalkeeper.longOpenPlayReachDistance && ['drive', 'placed'].includes(event.style);
}

export function keeperBodyReach(keeper) {
  const settings = MATCH_SIM_DATA.goalkeeper;
  if (isKeeperDown(keeper)) return SAVES.down.reachMetres;
  if (keeper.keeper.launchMode === 'rush') return settings.rushBodyReach + effectiveCareerKeeperSkill(keeper, 'oneOnOne') / MATCH_SIM_DATA.attributes.maximum * settings.oneOnOneReach;
  return keeper.keeper.setSeconds >= settings.setSeconds ? settings.readyBodyReach : settings.bodyReach;
}

/* How near the ball comes to the edge of what he covers: 0 where he stands, 1 where his longest finger ends. Before he has
   reacted he covers no more than his body. */
export function keeperReachDifficulty(simulation, keeper, { touching, time, position }) {
  const settings = MATCH_SIM_DATA.goalkeeper;
  const reach = time < keeper.keeper.reactionAt ? { horizontal: reachBeforeReacting(simulation, keeper, time), vertical: MATCH_SIM_DATA.ball.reachableHeight } : simulationShotKeeperReach(simulation, keeper, { time, position });
  const horizontal = Math.abs(touching.position.y - position.y) / reach.horizontal;
  const vertical = Math.max(0, touching.height - settings.standingHeight) / Math.max(settings.handRadius, reach.vertical - settings.standingHeight);
  return { reach, difficulty: Math.hypot(horizontal, vertical) };
}

// A ball that is past him as soon as it has been struck has to hit him: his arms and legs need time to get anywhere.
function reachBeforeReacting(simulation, keeper, time) {
  const { metres, spreadMetresPerSecond } = SAVES.pointBlank, body = keeperBodyReach(keeper), shot = simulation.events[keeper.keeper.shotIndex];
  return usesCareerGameplayRules(simulation) ? Math.min(body, metres + (time - shot.time) * spreadMetresPerSecond) : body;
}
