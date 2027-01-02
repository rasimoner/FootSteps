const { loadScene } = require('../../tests/support/simulation-scene.cjs');
const { readFeet } = require('../foot-report/stands.cjs');
const { readTwitches } = require('../twitch-report/twitches.cjs');

const CENTIMETRES = 100, DEGREES = 180 / Math.PI, HEAD_TOP = 0.12, FRAME_SECONDS = 1 / 60, NEAR_METRES = 15, PASS_WITHIN_SECONDS = 0.05, UPRIGHT_METRES = 0.7, JUMP_METRES = 1;

/* What a shown goal comes to: how long everything took, whether the scorer and the ball were to be seen, and how everybody moved. */
async function judgeGoal({ ours, goal, story, net, kind, cast, seconds, pictures, joints }) {
  const sight = await loadScene(), partOf = name => pictures.filter(({ part }) => part === name), celebration = partOf('celebration'), replay = partOf('replay'), live = partOf('live'), onPitch = [...live, ...celebration];
  const hidden = celebration.filter(picture => picture.view && isScorerHidden(sight, picture, cast)), inNet = replay.filter(({ order, time }) => order === replay.at(-1).order && time >= net.time);
  return { ours, kind, style: story.kind, build: story.build?.kind ?? null, assisted: goal.assistId != null, conceded: !ours, seconds, liveSeconds: live.length * FRAME_SECONDS, replaySeconds: replay.length * FRAME_SECONDS,
    scorerHiddenSeconds: hidden.length * FRAME_SECONDS, cameraJumps: jumpsOf(celebration), passSeen: story.build != null && replay.some(({ order, time }) => order === 0 && Math.abs(time - story.build.time) < PASS_WITHIN_SECONDS), netSeconds: inNet.length * FRAME_SECONDS,
    replayHidden: hiddenInReplay(sight, replay, cast), ...movement(onPitch, cast), feet: feetOf(onPitch), replayFeet: byShot(replay).map(feetOf), twitches: byShot(replay).map(shot => readTwitches(shot.map(({ players }) => players.map(player => ({ ...player, runs: !player.keeper, hasBall: player.key === cast.scorer }))))),
    joints: joints.celebration.read(), replayJoints: joints.replay.read() };
}

const byShot = replay => [0, 1, 2].map(order => replay.filter(picture => picture.order === order)).filter(({ length }) => length > 1);

// The boots are asked at the pace the pictures come at, not at the slower one of the match.
const feetOf = pictures => readFeet(pictures.map(({ players }, index) => ({ time: index * FRAME_SECONDS, players })));

const bodyOf = ({ x, z, head }) => ({ x, z, height: head.y + HEAD_TOP });

function isScorerHidden(sight, { view, players }, cast) {
  const scorer = players.find(({ key }) => key === cast.scorer), men = players.filter(player => player !== scorer).map(bodyOf);
  return pointsOf(scorer).some(point => sight.isHidden(view.position, point, { men }));
}

// How often the camera of the celebration is suddenly somewhere else.
const jumpsOf = celebration => celebration.filter(({ view }, index) => view && celebration[index - 1]?.view?.position.distanceTo(view.position) > JUMP_METRES).length;

const pointsOf = ({ x, z, head, hips }) => [head, { x, y: (head.y + hips) / 2, z }, { x, y: hips, z }];

// For how long each of the three shots has the ball or the scorer behind somebody, and the ball outside.
function hiddenInReplay(sight, replay, cast) {
  return byShot(replay).map(shot => {
    const count = holds => shot.filter(holds).length * FRAME_SECONDS;
    return { ball: count(picture => isBallHidden(sight, picture, cast)), scorer: count(picture => isInShot(sight, picture, cast) && isScorerHidden(sight, picture, cast)), ballOutside: count(({ view, ball }) => !sight.isInPicture(view, ball, cast.aspect)) };
  });
}

function isBallHidden(sight, { view, ball, players, order }, cast) {
  const men = players.filter(({ key }) => order === 2 || key !== cast.scorer).map(bodyOf);
  return sight.isHidden(view.position, ball, { men });
}

const isInShot = (sight, { view, players }, cast) => sight.isInPicture(view, players.find(({ key }) => key === cast.scorer).head, cast.aspect);

/* The quickest anybody near the goal moves and the farthest a part of a body turns from one picture to the next, and how near two upright
   men come to each other. */
function movement(pictures, cast) {
  const most = { metresPerSecond: 0, scorerDegrees: 0, othersDegrees: 0, nearestMetres: Infinity };
  pictures.forEach((picture, index) => {
    const before = pictures[index - 1], scorer = picture.players.find(({ key }) => key === cast.scorer), near = picture.players.filter(player => Math.hypot(player.x - scorer.x, player.z - scorer.z) < NEAR_METRES);
    most.nearestMetres = Math.min(most.nearestMetres, nearestOf(near.filter(({ hips }) => hips > UPRIGHT_METRES)));
    if (before) for (const player of near) noteStep(most, player, { last: before.players.find(({ id }) => id === player.id), isScorer: player === scorer, seconds: picture.time - before.time });
  });
  return { ...most, nearestCentimetres: Math.round(most.nearestMetres * CENTIMETRES) };
}

function noteStep(most, player, { last, isScorer, seconds }) {
  const degrees = Math.max(...Object.entries(player.turns).map(([bone, turn]) => turn.angleTo(last.turns[bone]))) * DEGREES, which = isScorer ? 'scorerDegrees' : 'othersDegrees';
  most.metresPerSecond = Math.max(most.metresPerSecond, Math.hypot(player.x - last.x, player.z - last.z) / seconds);
  most[which] = Math.max(most[which], degrees);
}

const nearestOf = players => Math.min(Infinity, ...players.flatMap((one, index) => players.slice(index + 1).map(other => Math.hypot(one.x - other.x, one.z - other.z))));

module.exports = { judgeGoal };
