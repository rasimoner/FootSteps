import { effectiveCareerKeeperSkill } from './career-attributes.js';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import SAVES from '../../data/match-sim-keeper-saves.json';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { isKeeperDown } from './keeper-fall.js';
import { isWrongFooted } from './keeper-early-dive.js';
import KEEPER_DECISIONS from '../../data/match-sim-keeper-decisions.json';

// What is left of him where he stood once he has thrown himself the other way.
const LEFT_BEHIND = { horizontal: KEEPER_DECISIONS.early.leftBehindMetres, vertical: MATCH_SIM_DATA.ball.reachableHeight };

export function simulationKeeperReach(simulation, keeper, time) {
  const settings = MATCH_SIM_DATA.goalkeeper;
  const active = keeper.keeper.shotIndex == null ? 0 : Math.max(0, time - keeper.keeper.reactionAt);
  const extension = Math.min(settings.maximumDiveReach, active * keeperDiveSpeed(simulation, keeper)) * (isKeeperDown(keeper) ? SAVES.down.extensionShare : 1);
  return { horizontal: keeperBodyReach(keeper) + extension,
    vertical: Math.min(settings.maximumHeight, settings.standingHeight + active * settings.jumpSpeed), active };
}

/* How fast his hands get to the side. At a penalty he throws himself at once and with everything he has; in play he first has to push himself off
   from where he stands. */
export function keeperDiveSpeed(simulation, keeper) {
  const { diveSpeed, reflexDiveSpeed, accelerationDiveSpeed } = MATCH_SIM_DATA.goalkeeper, { maximum } = MATCH_SIM_DATA.attributes;
  const pushOff = usesCareerGameplayRules(simulation) && !simulation.ball.shot?.penalty ? KEEPER_DECISIONS.dive.speed : diveSpeed;
  return pushOff + effectiveCareerKeeperSkill(keeper, 'reflexes') / maximum * reflexDiveSpeed + keeper.attributes.acceleration / maximum * accelerationDiveSpeed;
}

// Long ground shots allow the keeper to move before contact. Count that
// lateral travel inside the dive allowance, not again as extra reach.
export function simulationShotKeeperReach(simulation, keeper, { time, position }) {
  const reach = simulationKeeperReach(simulation, keeper, time);
  if (!usesSharedLongShotReach(simulation, keeper)) return reach;
  const travelled = Math.abs(position.y - keeper.keeper.launchPosition.y);
  const body = keeperBodyReach(keeper);
  const remaining = Math.max(0, reach.active * keeperDiveSpeed(simulation, keeper) - travelled);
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
  const reach = isWrongFooted(simulation, keeper) ? LEFT_BEHIND : time < keeper.keeper.reactionAt ? { horizontal: reachBeforeReacting(simulation, keeper, time), vertical: MATCH_SIM_DATA.ball.reachableHeight } : simulationShotKeeperReach(simulation, keeper, { time, position });
  const horizontal = Math.abs(touching.position.y - position.y) / reach.horizontal;
  const vertical = Math.max(0, touching.height - settings.standingHeight) / Math.max(settings.handRadius, reach.vertical - settings.standingHeight);
  return { reach, difficulty: Math.hypot(horizontal, vertical) };
}

// A ball that is past him as soon as it has been struck has to hit him: his arms and legs need time to get anywhere.
function reachBeforeReacting(simulation, keeper, time) {
  const { metres, spreadMetresPerSecond } = SAVES.pointBlank, body = keeperBodyReach(keeper), shot = simulation.events[keeper.keeper.shotIndex];
  return usesCareerGameplayRules(simulation) ? Math.min(body, metres + (time - shot.time) * spreadMetresPerSecond) : body;
}
