import MATCH_SIM_DATA from '../../data/match-sim.json';

export function teamApproach(team) {
  const choices = MATCH_SIM_DATA.tactics.approaches;
  return choices[team.tactics.approach ?? 'Dengeli'];
}

export function tacticalPassBonus(team, target, progress) {
  if (!team.tactics.approach || team.tactics.approach === 'Dengeli') return 0;
  const approach = teamApproach(team);
  const wide = Math.abs(target.y) / (MATCH_SIM_DATA.pitch.width / 2);
  const transition = team.phase === 'winning' ? Math.max(0, progress) * approach.transitionProgressWeight : 0;
  return wide * approach.channelWeight + transition;
}

export function tacticalDepthBonus(team) {
  return team.phase === 'winning' ? teamApproach(team).transitionDepth : 0;
}
