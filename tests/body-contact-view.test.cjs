const test = require('node:test');
const assert = require('node:assert/strict');
const { createBodyDuel, running, stand, STEP_SECONDS } = require('./support/body-duel.cjs');
const { captureFrame, filmPlayer } = require('./support/strike-film.cjs');

const JOINTS = ['Hips', 'Neck', 'Head', 'LeftArm', 'RightArm', 'LeftHand', 'RightHand'], SIDES = ['Left', 'Right'], PICTURES_PER_SECOND = 60;
const joints = ({ bones, pos, heading }) => ({ at: { x: pos.x, z: pos.z }, heading, joints: Object.fromEntries(JOINTS.map(name => {
  const { x, y, z } = bones[name].getWorldPosition(pos.clone());
  return [name, { x, y, z }];
})) });

// How far a joint is out to his left, seen from where he stands.
const toHisLeft = ({ at, heading, joints }, name) => (joints[name].x - at.x) * Math.cos(heading) - (joints[name].z - at.z) * Math.sin(heading);

function playSteps({ api, simulation }, steps) {
  const frames = [captureFrame(simulation)];
  for (let step = 0; step < steps; step++) {
    simulation.tick++;
    simulation.physicsTime = simulation.tick * STEP_SECONDS;
    for (const team of simulation.teams) for (const player of team.players) api.integrateSimPlayer(player, null);
    api.separateSimulationBodies(simulation);
    frames.push(captureFrame(simulation));
  }
  return frames;
}

// A strong man comes in on a weak one's shoulder as both run up the pitch, from his left or from his right.
function shoulderToShoulder(side) {
  const fixture = createBodyDuel(), { home: [strong], away: [weak] } = fixture;
  running(weak, { from: { x: 0, y: 0 }, to: { x: 30, y: 0 }, speed: 5, strength: 25, weight: 66 });
  running(strong, { from: { x: 0.4, y: 1.4 * side }, to: { x: 9, y: -6 * side }, speed: 6, strength: 95, weight: 92 });
  return { frames: playSteps(fixture, 12), weak, strong };
}

const withoutPushes = frames => frames.map(frame => ({ ...frame, players: frame.players.map(player => ({ ...player, push: null })) }));

async function filmShove(side) {
  const { frames, weak, strong } = shoulderToShoulder(side), film = shown => filmPlayer(shown, { playerId: weak.id, beside: [strong.id], measure: joints });
  assert.ok(frames.some(({ players }) => players.find(({ id }) => id === weak.id).push), 'they meet');
  const [felt, calm] = [await film(frames), await film(withoutPushes(frames))].map(({ pictures }) => pictures);
  return { felt, calm, indexes: felt.map((picture, index) => index) };
}

for (const [from, side] of [['right', 1], ['left', -1]]) test(`shoved from his ${from}: his chest gives way, his far arm goes out and he steps to catch himself`, async () => {
  const { felt, calm, indexes } = await filmShove(side), away = from === 'left' ? -1 : 1, farHand = from === 'left' ? 'RightHand' : 'LeftHand';
  const goesAway = joint => Math.max(...indexes.map(index => (toHisLeft(felt[index], joint) - toHisLeft(calm[index], joint)) * away));
  assert.ok(goesAway('Neck') > 0.04, `his chest goes ${(goesAway('Neck') * 100).toFixed(0)} cm`);
  assert.ok(goesAway(farHand) > 0.12, `his far hand goes ${(goesAway(farHand) * 100).toFixed(0)} cm`);
  const boot = Math.max(...indexes.flatMap(index => SIDES.map(foot => Math.hypot(felt[index][foot].x - calm[index][foot].x, felt[index][foot].z - calm[index][foot].z))));
  assert.ok(boot > 0.12, `a boot goes ${(boot * 100).toFixed(0)} cm`);
});

test('the push is seen to come and go: his chest does not jump from one picture to the next', async () => {
  const { felt } = await filmShove(1), overHips = ({ joints: { Neck, Hips } }) => ['x', 'y', 'z'].map(axis => Neck[axis] - Hips[axis]);
  const paces = felt.slice(1).map((picture, index) => Math.hypot(...overHips(picture).map((place, axis) => place - overHips(felt[index])[axis])) * PICTURES_PER_SECOND);
  assert.ok(Math.max(...paces) < 3, `at most ${Math.max(...paces).toFixed(1)} m/s over his hips`);
});

test('nobody near him: he is drawn as if there were no pushes at all', async () => {
  const fixture = createBodyDuel(), { home: [runner] } = fixture;
  running(runner, { from: { x: 0, y: 0 }, to: { x: 20, y: 0 }, speed: 5 });
  const frames = playSteps(fixture, 6), draw = async shown => (await filmPlayer(shown, { playerId: runner.id, measure: joints })).pictures.map(picture => picture.joints);
  assert.deepEqual(await draw(frames), await draw(withoutPushes(frames)));
});

for (const side of ['Left', 'Right']) test(`he shields the ball: his ${side.toLowerCase()} arm keeps the opponent on that side off`, async () => {
  const fixture = createBodyDuel(), { simulation, home: [owner], away: [rival] } = fixture, toLeft = side === 'Left' ? 1 : -1;
  stand(owner, { x: 0, y: 0 });
  Object.assign(owner, { heading: 0, motionMode: 'shield' });
  stand(rival, { x: -0.6, y: -0.6 * toLeft });
  fixture.api.placeSimulationBall(simulation, { teamId: simulation.teams[0].id, ownerId: owner.id, position: { x: 0.4, y: 0 } });
  const { pictures } = await filmPlayer(playSteps(fixture, 6), { playerId: owner.id, beside: [rival.id], measure: joints }), last = pictures.at(-1);
  const reach = name => Math.hypot(last.joints[`${name}Hand`].x - last.joints[`${name}Arm`].x, last.joints[`${name}Hand`].z - last.joints[`${name}Arm`].z);
  assert.ok(reach(side) > 0.38, `the hand is ${(reach(side) * 100).toFixed(0)} cm out`);
  assert.ok(reach(side) > reach(side === 'Left' ? 'Right' : 'Left') + 0.1, 'the other arm hangs freely');
});

test('he runs up to another man: his head does not go into him', async () => {
  const fixture = createBodyDuel(), { home: [chaser], away: [other] } = fixture;
  stand(other, { x: 1.4, y: 0 });
  running(chaser, { from: { x: 0, y: 0 }, to: { x: 6, y: 0 }, speed: 5 });
  const frames = playSteps(fixture, 8), film = playerId => filmPlayer(frames, { playerId, beside: [chaser.id, other.id].filter(id => id !== playerId), measure: joints });
  const [heads, bodies] = [(await film(chaser.id)).pictures, (await film(other.id)).pictures];
  const nearest = Math.min(...heads.map(({ joints: { Head } }, index) => Math.hypot(Head.x - bodies[index].at.x, Head.z - bodies[index].at.z)));
  assert.ok(nearest > 0.25 && nearest < 0.7, `his head comes ${(nearest * 100).toFixed(0)} cm near`);
});
