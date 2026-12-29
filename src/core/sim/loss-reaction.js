import DEFENCE_DATA from '../../data/match-sim-team-defence.json';

const settings = DEFENCE_DATA.afterLoss;

/* What a team does in the first seconds after it has lost the ball. One that presses high hunts for it at once, wherever it is. One that
   waits deep or plays on the counter gets everybody back behind the ball as fast as he can. The others send one man and take up their
   places. */
export const huntsAfterLoss = team => team.phase === 'counterpress' && team.tactics.press === settings.huntingPress;

const runsBackAfterLoss = team => team.phase === 'counterpress' && !huntsAfterLoss(team)
  && (team.tactics.press === settings.waitingPress || team.tactics.approach === settings.waitingApproach);

export const sprintsBack = (team, metres) => metres >= settings.sprintsFromMetres && runsBackAfterLoss(team);
