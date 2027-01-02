const { openGoalShow, withSides } = require('../../tests/support/goal-show.cjs');
const { SRC, locate } = require('../../tests/support/game.cjs');
const { readBody, shirtSize } = require('../foot-report/drawn-match.cjs');
const { readBootPoints } = require('../foot-report/boot-points.cjs');
const { createJointLog } = require('../joint-report/joint-log.cjs');
const { legsOf } = require('../joint-report/drawn-legs.cjs');
const { jointsOf } = require('../twitch-report/drawn-joints.cjs');

const LAB_SIDES = { home: 'user', away: 'opponent' }, OFF_HIS_FEET = new Set(['kneeSlide', 'scoopGoalBall', 'jumpForJoy']), LONGEST_SECONDS = 20, NO_EVENT = { type: 'none', time: -Infinity };
let soleOf = null;

/* Plays everything that is shown after a recorded goal, picture by picture, and keeps what has been on the screen: which part, how
   everybody stood, the camera and the ball. `size` is the screen. */
async function showGoal({ mode, goal, frames, events, firstEvent }, { size } = {}) {
  const log = [...Array(firstEvent).fill(NO_EVENT), ...events], recorded = withSides({ frames, log, goal }, mode === 'manager' ? LAB_SIDES : {});
  const fixture = await openGoalShow({ frames: recorded.frames, events: recorded.log }, { size, sizeOf: shirtSize }), { page, show, match, told, onPage } = fixture, pictures = [], joints = { celebration: createJointLog(), replay: createJointLog() };
  soleOf ??= await readBootPoints({ SRC, locate, THREE: fixture.THREE });
  await onPage(() => {
    if (!show.takesOver(match)) throw new Error('the goal is not shown');
    page.run(LONGEST_SECONDS, () => { if (show.active) pictures.push(readPicture(fixture, joints)); return !show.active; });
  });
  if (told.failures.length) throw told.failures[0];
  return { ours: recorded.goal.teamId === 'user', goal: recorded.goal, story: show.story, net: show.net, kind: show.kind, cast: show.cast, shots: show.replay.shots, seconds: page.now / 1000, pictures, joints };
}

function readPicture({ show, told, stage, THREE }, joints) {
  const { part, age } = show.timeline, { runtime, ball } = stage, isReplay = part === 'replay', walkers = isReplay ? [] : show.pitch.walkers, view = isReplay ? told.pose : told.painted.at(-1).shot?.view ?? null;
  const players = runtime.players.filter(player => !player.offPitch).map(actor => {
    actor.model.updateMatrixWorld(true);
    joints[isReplay ? 'replay' : 'celebration'].add(isReplay ? `${actor.id} ${show.replay.order}` : actor.id, { time: age, legs: legsOf(actor, THREE) });
    return { ...readBody(actor, { soleOf, THREE }), key: actor.key, head: actor.bones.Head.getWorldPosition(new THREE.Vector3()), joints: jointsOf(actor, THREE), turns: turnsOf(actor, THREE), relocated: false, offHisFeet: !isReplay && isOffHisFeet(actor, walkers) };
  });
  return { part, age, order: isReplay ? show.replay.order : null, time: isReplay ? show.replay.time : show.time, view, ball: ball.position.clone(), players };
}

// A man who lies there since before the goal, slides on his knees or is in the air has no boot on the grass that could stay where it is.
function isOffHisFeet(actor, walkers) {
  const walker = walkers.find(({ id }) => id === actor.id);
  return !walker || walker.isLow || OFF_HIS_FEET.has(walker.gesture?.action) || !!actor.motion;
}

const turnsOf = ({ bones }, THREE) => Object.fromEntries(['Hips', 'Spine', 'LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm', 'LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg'].map(name => [name, bones[name].getWorldQuaternion(new THREE.Quaternion())]));

module.exports = { showGoal };
