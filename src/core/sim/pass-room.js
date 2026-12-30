import ATTACK_DATA from '../../data/match-sim-attack.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { effectiveCareerSkill } from './career-attributes.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { clampSimValue } from './geometry.js';
import { clearanceOfPass } from './pass-lane.js';
import { teamCharacter } from './team-character.js';

const { groundMetres, lobMetres, clearMetres: { ownGoal, theirGoal }, underwayMetres, strayWeight, spareMetres, metresPerSecond } = ATTACK_DATA.lane, { waysOut } = ATTACK_DATA, { pitch, passing, attributes } = MATCH_SIM_DATA;

// What the player asks for is his own affair, and so is what the fixtures of the reference motor were made with.
export const judgesByRoom = (simulation, { called }) => !called && usesCareerGameplayRules(simulation);

/* A team-mate judges a lane as the ball and the boots in it really are: by the metres it leaves to the opponent who gets nearest to it. One
   who has a man on him can still play it away from that one. Before his own goal he wants more room than before the other one, and for a ball that
   comes down out of the air more than for one along the grass. A cross is meant for a crowd: the opponent may go up for it as well. With
   his leg on its way he goes through with it as long as nobody gets a foot to the ball. */
export function routeByRoom(way, context) {
  const { opponents, isUnderway } = context, shared = way.isCross ? lobMetres.crossIsShared : 0, needed = isUnderway ? underwayMetres : metresWanted(way, context);
  const metres = shared + clearanceOfPass(way, opponents, { needed: needed - shared, enough: needed - shared + spareMetres });
  return { interceptingId: null, interceptionSeconds: null, minimumMargin: metres / metresPerSecond, isShut: metres < needed };
}

function metresWanted(way, context) {
  const { fromPos, team, passer, distance } = context;
  return roomNeeded(fromPos, team) + distance * strayShare(passer) + (way.isStraight || way.isCross ? 0 : roomOfLob(context));
}

// Over to the far side there are few to come between, and all of them have a long way to go while the ball is in the air.
function roomOfLob({ fromPos, target, team }) {
  const isSwitch = Math.abs(target.y - fromPos.y) >= waysOut.switch.acrossMetres;
  return (isSwitch ? lobMetres.moreRoomAcross : lobMetres.moreRoom) + teamCharacter(team, 'lobRoomMetres');
}

function roomNeeded({ x }, team) {
  const share = clampSimValue(x * team.direction / pitch.length + 1 / 2, 0, 1);
  return ownGoal + (theirGoal - ownGoal) * share + teamCharacter(team, 'roomMetres');
}

// How far his passes go astray for every metre on their way.
const strayShare = passer => (1 - effectiveCareerSkill(passer, 'passing') / attributes.maximum) * passing.angleError * strayWeight;

// Nobody rolls a ball across the whole pitch, or lifts one to a man beside him.
export const passesThoughtOf = (simulation, { distance }) => (usesCareerGameplayRules(simulation)
  ? { ground: distance <= groundMetres.most, lob: distance >= lobMetres.least && distance <= lobMetres.most } : { ground: true, lob: true });
