import ATTACK_DATA from '../../data/match-sim-attack.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { effectiveCareerSkill } from './career-attributes.js';
import { simulationPlayerAvailable } from './duel-state.js';
import { clampSimValue, pointDistance } from './geometry.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { placeOfLoneAttacker } from './keeper-coming-out.js';
import { metresOfPressure } from './pressing-distance.js';
import { shotCornerMetres } from './shot-evaluation.js';

const settings = ATTACK_DATA.keeperDuel, { pitch, attributes: { maximum } } = MATCH_SIM_DATA;

/* A man with nobody but the keeper before him does not shoot from where he happens to be. He comes nearer while nobody catches up with him, and
   when the keeper waits he puts it past him, calmly, into the corner. One who has come right out at him he plays as the moment tells him: round
   him, or over his head. */
export function planKeeperDuel(simulation, owner) {
  const duel = keeperDuel(simulation, owner);
  if (!duel || duel.toKeeper <= settings.metByKeeperMetres && duel.toGoal > settings.shootsWithinMetres) return null;
  if (duel.toGoal <= settings.shootsWithinMetres) return { selected: 'shot' };
  if (metresOfPressure(simulation, owner) > settings.caughtMetres) return { selected: 'dribble', target: duel.goal };
  return duel.toGoal <= settings.caughtWithinMetres ? { selected: 'shot' } : null;
}

export function keeperDuel(simulation, owner) {
  if (!usesCareerGameplayRules(simulation)) return null;
  const { teams, ball: { position } } = simulation, team = teams.find(({ id }) => id !== owner.teamId), keeper = team.players.find(player => player.slot === 'GK' && simulationPlayerAvailable(player));
  if (!keeper || !placeOfLoneAttacker(simulation, team) || hasDefenderGoalSide(team, position)) return null;
  const goal = { x: -team.direction * pitch.length / 2, y: 0 };
  return { goal, toKeeper: pointDistance(keeper.position, position), toGoal: pointDistance(position, goal) };
}

const hasDefenderGoalSide = ({ players, direction }, ball) => players.some(player => player.slot !== 'GK' && simulationPlayerAvailable(player) && (ball.x - player.position.x) * direction > 0);

const calmness = player => clampSimValue((effectiveCareerSkill(player, 'composure') / maximum - settings.calm.from) / (settings.calm.to - settings.calm.from), 0, 1);

/* How he shoots then: with the inside of his foot, the nearer to the post and the surer, the calmer he is. */
export function placedPastKeeper(simulation, owner, option) {
  if (option.style === 'chip' || !keeperDuel(simulation, owner)) return option;
  const calm = calmness(owner), between = ([nervous, cool]) => nervous + (cool - nervous) * calm, share = between(settings.errorShares);
  return { ...option, style: 'placed', target: { ...option.target, y: Math.sign(option.target.y) * shotCornerMetres(owner, between(settings.caution)) }, errorShares: { angle: share, height: share } };
}
