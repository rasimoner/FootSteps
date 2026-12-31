const { clock } = require('../../src/data/match-sim.json');
const { openCareerMatch } = require('../body-report/career-half.cjs');
const { resumeCareer } = require('../current-career-report/driver.cjs');
const { metres, theOthers, usersTeam } = require('../dribble-report/moments.cjs');

const NEAR_METRES = 4, SPELL_SECONDS = 5, STUCK_STEPS = 50;

/* When the button for the second man is lit in a whole first half: never, always, or for a few seconds each time the ball comes near the man in
   hand, and then as long not at all. */
const USES = {
  never: () => false,
  always: () => true,
  'when the ball is near': ({ session, simulation }, spell) => {
    const { position } = session.team.players.find(({ id }) => id === session.selectedId), isOver = simulation.time - spell.since >= SPELL_SECONDS;
    if (isOver && spell.isOn !== (!spell.isOn && metres(position, simulation.ball.position) < NEAR_METRES)) Object.assign(spell, { isOn: !spell.isOn, since: simulation.time });
    return spell.isOn;
  },
};

/* First halves with the stick let go: the team attacks by itself, and the player does nothing in defence but press that button. What it costs shows
   only over so long a time. */
function wholeHalves(match) {
  return Object.keys(USES).map(use => ({ use, ...playHalf(match, USES[use]) }));
}

function playHalf(match, isWanted) {
  const { api } = openCareerMatch(match), spell = { isOn: false, since: -Infinity };
  defendWith(api, { read: () => pressOf(api, isWanted, spell), isOver: () => api.M.reason === 'half' });
  return resultOf(api.M.simulation);
}

// Plays on until it is over; whenever the other team has the ball the player has a man in his hand, whom `read` steers. Without `read` the computer plays.
function defendWith(api, { read, isOver = () => false }) {
  let isTheirs = null, stuck = 0;
  while (!api.M.finished && !isOver()) {
    if (stuck > STUCK_STEPS) throw new Error(`the match stands still: ${api.M.reason}`);
    resumeCareer(api);
    Object.assign(api.M, { fieldView: '3d', activeTab: 'pitch' });
    const before = isTheirs;
    isTheirs = hasTheirTurn(api.M.simulation);
    if (isTheirs !== before) api.setCareerControl(api.M, isTheirs && !!read, read);
    const drive = api.careerDriver(api.M);
    if (drive) drive(); else if (!api.advanceExperimentalSeconds(clock.stepSeconds)) stuck++;
  }
}

const hasTheirTurn = ({ ball, match, referee }) => ball.teamId !== 'user' && !ball.restart && match.phase === 'playing' && ball.heldBy == null && !referee.stoppage;

function pressOf(api, isWanted, spell) {
  const session = api.careerControl(api.M), { simulation } = api.M;
  return session.defending && isWanted({ session, simulation }, spell) !== session.callsHelp ? { togglesHelp: true } : {};
}

function resultOf(simulation) {
  const ours = usersTeam(simulation), theirs = theOthers(simulation), { teams } = simulation.statistics;
  const fitness = ours.players.filter(({ slot, sentOff }) => slot !== 'GK' && !sentOff).map(({ attributes }) => attributes.fitness);
  return { shots: teams[ours.id].shots, theirShots: teams[theirs.id].shots, theirSeconds: teams[theirs.id].possessionSeconds,
    fitness: fitness.reduce((sum, value) => sum + value, 0) / fitness.length, mostTired: Math.min(...fitness) };
}

module.exports = { wholeHalves, defendWith };
