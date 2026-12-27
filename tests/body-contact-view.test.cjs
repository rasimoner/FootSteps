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
  assert.ok(goesAway('Neck') > 0.025, `his chest goes ${(goesAway('Neck') * 100).toFixed(0)} cm`);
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

// Out of a match: one backs away in front of the ball while another one runs across him. For each step where they are, how fast they go and which way they look.
const CROSSING = {
  jockey: [[1.34, 6.39, -1.9, -0.3, 1.82], [1.11, 6.39, -2.3, 0, 1.41], [0.86, 6.41, -2.5, 0.2, 1.01], [0.59, 6.45, -2.7, 0.4, 0.66], [0.36, 6.49, -2.3, 0.4, 0.44], [0.17, 6.52, -1.9, 0.3, 0.33], [0.02, 6.54, -1.5, 0.2, 0.26], [-0.12, 6.54, -1.4, 0, 0.21], [-0.23, 6.54, -1, 0, 0.2]],
  runner: [[1.5, 7.49, -1, -0.8, -1.2], [1.45, 7.42, -0.6, -0.7, -1.8], [1.34, 7.34, -1, -0.8, -2.4], [1.2, 7.25, -1.5, -0.9, -2.81], [1.01, 7.14, -1.9, -1.1, -2.62], [0.8, 7, -2.1, -1.5, -2.32], [0.57, 6.81, -2.3, -1.9, -2.1], [0.38, 6.56, -1.9, -2.4, -1.79], [0.17, 6.28, -2.1, -2.9, -2.07]],
};

function crossingFrames({ simulation }, men) {
  const frame = captureFrame(simulation);
  return CROSSING.jockey.map((step, index) => ({ ...frame, tick: frame.tick + index, physicsTime: frame.physicsTime + index * STEP_SECONDS, players: frame.players.map(player => {
    const role = Object.keys(men).find(name => men[name].id === player.id);
    if (!role) return player;
    const [x, y, vx, vy, heading] = CROSSING[role][index];
    return { ...player, position: { x, y }, velocity: { x: vx, y: vy }, heading, motionMode: role === 'jockey' ? 'jockey' : null };
  }) }));
}

test('one runs across another who leans over: no head goes into the other man', async () => {
  const fixture = createBodyDuel(), { home: [jockey], away: [runner] } = fixture, frames = crossingFrames(fixture, { jockey, runner });
  const film = async (man, other) => (await filmPlayer(frames, { playerId: man.id, beside: [other.id], measure: joints })).pictures;
  const [jockeys, runners] = [await film(jockey, runner), await film(runner, jockey)];
  const apart = ([from, one], [to, another]) => Math.min(...from.map(({ joints: men }, index) => Math.hypot(...['x', 'y', 'z'].map(axis => men[one][axis] - to[index].joints[another][axis]))));
  for (const [what, metres] of [['heads', apart([jockeys, 'Head'], [runners, 'Head'])], ['head and neck', apart([jockeys, 'Head'], [runners, 'Neck'])], ['neck and head', apart([jockeys, 'Neck'], [runners, 'Head'])]]) {
    assert.ok(metres > 0.25, `${what} come ${(metres * 100).toFixed(0)} cm near`);
  }
});

const DEGREES = 180 / Math.PI, SETTLED_PICTURES = 40;

// How far a knee is bent: 0 is a straight leg.
function kneeBend({ bones, pos }, side) {
  const [hip, knee, ankle] = ['UpLeg', 'Leg', 'Foot'].map(name => bones[side + name].getWorldPosition(pos.clone()));
  return knee.clone().sub(hip).angleTo(ankle.sub(knee)) * DEGREES;
}

test('he shields the ball low: his knees are bent and his weight is down, and he keeps it there', async () => {
  const stance = async motionMode => {
    const fixture = createBodyDuel(), { simulation, home: [owner], away: [rival] } = fixture;
    stand(owner, { x: 0, y: 0 });
    Object.assign(owner, { heading: 0, motionMode });
    stand(rival, { x: -0.8, y: 0 });
    fixture.api.placeSimulationBall(simulation, { teamId: simulation.teams[0].id, ownerId: owner.id, position: { x: 0.4, y: 0 } });
    const measure = actor => ({ hips: actor.bones.Hips.getWorldPosition(actor.pos.clone()).y, knees: SIDES.map(side => kneeBend(actor, side)) });
    return (await filmPlayer(playSteps(fixture, 15), { playerId: owner.id, beside: [rival.id], measure })).pictures.slice(-SETTLED_PICTURES);
  };
  const [low, upright] = [await stance('shield'), await stance(null)], hips = pictures => pictures.map(picture => picture.hips);
  assert.ok(Math.max(...hips(low)) < Math.min(...hips(upright)) - 0.1, `his hips are ${Math.max(...hips(low)).toFixed(2)} m high, ${Math.min(...hips(upright)).toFixed(2)} m when he only stands`);
  assert.ok(Math.min(...low.flatMap(({ knees }) => knees)) > 45, `a knee is bent only ${Math.min(...low.flatMap(({ knees }) => knees)).toFixed(0)} degrees`);
  assert.ok(Math.max(...hips(low)) - Math.min(...hips(low)) < 0.05, 'he does not bob up and down');
});

// Straight ahead of him, so that his chest does not turn to follow it.
const WATCHED_BALL = { x: 40, y: 0 };

const chestOverHips = ({ at, heading, joints }) => toHisLeft({ at, heading, joints }, 'Neck') - toHisLeft({ at, heading, joints }, 'Hips');

for (const kind of ['outmuscled', 'lunge']) test(`${kind === 'lunge' ? 'a tackle at nothing' : 'beaten to it shoulder to shoulder'}: he staggers the way it took him and finds his balance`, async () => {
  const film = async unsteady => {
    const fixture = createBodyDuel(), { simulation, home: [player] } = fixture;
    running(player, { from: { x: 0, y: 0 }, to: { x: 20, y: 0 }, speed: 3 });
    Object.assign(simulation.ball.position, WATCHED_BALL);
    const frames = playSteps(fixture, 18), sinceTick = simulation.tick - 17, left = { x: 0, y: -1 };
    if (unsteady) for (const frame of frames.filter(({ tick }) => tick > sinceTick && tick <= sinceTick + 6)) frame.players.find(({ id }) => id === player.id).duel.unsteady = { kind, ...left, sinceTick, untilTick: sinceTick + 6 };
    return (await filmPlayer(frames, { playerId: player.id, measure: joints })).pictures;
  };
  const [thrown, steady] = [await film(true), await film(false)], leans = thrown.map((picture, index) => chestOverHips(picture) - chestOverHips(steady[index]));
  assert.ok(Math.max(...leans) > 0.05, `his chest goes ${(Math.max(...leans) * 100).toFixed(0)} cm`);
  assert.ok(Math.abs(leans.at(-1)) < 0.02, 'he has his balance back');
});

// Their chests sway with every stride: only the mean over a few of them shows the lean.
test('two who run shoulder to shoulder lean on each other also while neither gives way', async () => {
  const chests = async motionMode => {
    const fixture = createBodyDuel(), { simulation, home: [defender], away: [carrier] } = fixture, men = [defender, carrier];
    men.forEach((man, index) => running(man, { from: { x: 0, y: index * 0.5 }, to: { x: 30, y: index * 0.5 }, speed: 5 }));
    Object.assign(defender, { motionMode, facingTarget: { x: 30, y: 0 }, limits: carrier.limits });
    fixture.api.placeSimulationBall(simulation, { teamId: simulation.teams[1].id, ownerId: carrier.id, position: { x: 0.6, y: 0.5 } });
    const frames = withoutPushes(playSteps(fixture, 14));
    const mean = pictures => pictures.reduce((sum, picture) => sum + chestOverHips(picture), 0) / pictures.length;
    return Promise.all(men.map(async ({ id }) => mean((await filmPlayer(frames, { playerId: id, beside: men.map(man => man.id).filter(other => other !== id), measure: joints })).pictures.slice(-SETTLED_PICTURES))));
  };
  const [leaning, apart] = [await chests('shoulderRun'), await chests(null)];
  // Running up the pitch, the other one is at the defender's right and at the carrier's left.
  assert.ok(leaning[0] < apart[0] - 0.02, `the defender leans ${((apart[0] - leaning[0]) * 100).toFixed(1)} cm`);
  assert.ok(leaning[1] > apart[1] + 0.02, `the carrier leans ${((leaning[1] - apart[1]) * 100).toFixed(1)} cm`);
});

// How far his hands stay from the middle of the other man's body, from his hips to his neck.
async function handsFromBody(bearing) {
  const fixture = createBodyDuel(), { simulation, home: [owner], away: [rival] } = fixture;
  stand(owner, { x: 0, y: 0 });
  Object.assign(owner, { heading: 0, motionMode: 'shield' });
  stand(rival, { x: 0.5 * Math.cos(bearing), y: 0.5 * Math.sin(bearing) });
  Object.assign(rival, { heading: bearing + Math.PI });
  fixture.api.placeSimulationBall(simulation, { teamId: simulation.teams[0].id, ownerId: owner.id, position: { x: 0.4, y: 0 } });
  const frames = playSteps(fixture, 10), film = async playerId => (await filmPlayer(frames, { playerId, beside: [owner.id, rival.id], measure: joints })).pictures.slice(-20);
  const [his, others] = [await film(owner.id), await film(rival.id)];
  return Math.min(...his.flatMap(({ joints: hands }, index) => SIDES.map(side => fromLine(hands[`${side}Hand`], others[index].joints.Hips, others[index].joints.Neck))));
}

function fromLine(point, from, to) {
  const way = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z }, off = { x: point.x - from.x, y: point.y - from.y, z: point.z - from.z }, dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
  const share = Math.min(1, Math.max(0, dot(off, way) / dot(way, way)));
  return Math.hypot(off.x - way.x * share, off.y - way.y * share, off.z - way.z * share);
}

test('the arm that keeps an opponent off the ball rests on him, and does not go through him', async () => {
  for (const degrees of [100, 140, 180, 220, 260]) {
    const metres = await handsFromBody(degrees / DEGREES);
    assert.ok(metres > 0.13, `from ${degrees} degrees a hand is ${(100 * metres).toFixed(0)} cm from the middle of his body`);
  }
});
