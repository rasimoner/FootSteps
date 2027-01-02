/* What all the shown goals come to together. */
function summarizeGoals(goals) {
  const ours = goals.filter(({ conceded }) => !conceded), theirs = goals.filter(({ conceded }) => conceded), assisted = goals.filter(goal => goal.assisted), most = (chosen, of) => round(Math.max(0, ...chosen.map(of)));
  return { goals: goals.length, scorerHidden: goals.filter(({ scorerHiddenSeconds }) => scorerHiddenSeconds > 0).length, 'celebrations in which the camera jumps': goals.filter(({ cameraJumps }) => cameraJumps > 0).length, assisted: assisted.length, passSeenPercent: percent(assisted.filter(({ passSeen }) => passSeen).length, assisted.length),
    'seen live in the net, s': spread(goals, goal => goal.liveSeconds), 'replay, s': spread(goals, goal => goal.replaySeconds), 'in the net again, s': spread(goals, goal => goal.netSeconds), 'ours at most, s': most(ours, goal => goal.seconds), 'theirs at most, s': most(theirs, goal => goal.seconds),
    ...motion('celebration', goals, { feet: goal => [goal.feet], joints: goal => goal.joints }), ...motion('replay', goals, { feet: goal => goal.replayFeet, joints: goal => goal.replayJoints }),
    'fastest man, m/s': most(goals, goal => goal.metresPerSecond), 'farthest turn of a part of the scorer in a picture, degrees': most(goals, goal => goal.scorerDegrees), 'nearest two men, cm': Math.min(...goals.map(goal => goal.nearestCentimetres)) };
}

function motion(what, goals, { feet, joints }) {
  const stands = goals.flatMap(feet).map(({ stands: table }) => table['all on their feet']), count = sum(stands, row => row.stands), seconds = sum(goals, goal => joints(goal).seconds);
  return { [`${what}: boots that stay, percent`]: round(sum(stands, row => row.stands * row.heldPercent) / count), [`${what}: longest slide, cm`]: Math.max(...stands.map(row => row.longestCentimetres)),
    [`${what}: joints over their limit, percent`]: round(sum(goals, goal => joints(goal).overPercent * joints(goal).seconds) / seconds), [`${what}: legs flung in a minute`]: round(sum(goals, goal => joints(goal).flungPerMinute * joints(goal).seconds) / seconds) };
}

// For how long the ball and the scorer are behind somebody in each of the three shots, and how often a joint twitches there.
function summarizeShots(goals) {
  return Object.fromEntries(['build', 'strike', 'net'].map((name, order) => {
    const shots = goals.map(goal => goal.replayHidden[order]).filter(Boolean), twitches = goals.map(goal => goal.twitches[order]).filter(Boolean), perSecond = joint => round(sum(twitches, ({ carrier, others }) => carrier[joint].length + others[joint].length) / sum(twitches, ({ carrier, others }) => carrier.seconds + others.seconds));
    return [name, { goals: shots.length, ballHidden: shots.filter(({ ball }) => ball > 0).length, ballHiddenLong: shots.filter(({ ball }) => ball > LONG_SECONDS).length, scorerHidden: shots.filter(({ scorer }) => scorer > 0).length, scorerHiddenLong: shots.filter(({ scorer }) => scorer > LONG_SECONDS).length, ballOutside: shots.filter(({ ballOutside }) => ballOutside > LONG_SECONDS).length, feetPerSecond: perSecond('foot'), kneesPerSecond: perSecond('knee') }];
  }));
}

const LONG_SECONDS = 0.1;

const celebrations = goals => Object.fromEntries(Object.entries(Object.groupBy(goals, ({ kind }) => kind)).toSorted(([, left], [, right]) => right.length - left.length).map(([kind, chosen]) => [kind, { goals: chosen.length, percent: percent(chosen.length, goals.length) }]));

const sum = (values, of) => values.reduce((total, value) => total + of(value), 0);
const round = value => Number(value.toFixed(2)), percent = (part, whole) => whole ? round(100 * part / whole) : 0;

function spread(goals, of) {
  const sorted = goals.map(of).toSorted((left, right) => left - right);
  return `${round(sorted[0])}-${round(sorted.at(-1))}`;
}

module.exports = { summarizeGoals, summarizeShots, celebrations };
