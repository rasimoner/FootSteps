const assert = require('node:assert/strict');
const { test } = require('node:test');
const { goalShowFixture } = require('./support/goal-show.cjs');

const LONGEST_SECONDS = 20;

// Starts the show and lets it run until something holds, or to its end. Says how long that was.
function watchUntil({ page, show, match, onPage }, holds = () => false) {
  return onPage(() => {
    const from = page.now;
    if (!show.active) assert.ok(show.takesOver(match), 'the show takes the picture over');
    page.run(LONGEST_SECONDS, () => !show.active || holds(show));
    return (page.now - from) / 1000;
  });
}

const after = seconds => ({ timeline }) => timeline.age >= seconds;

const partsOf = told => [...new Set(told.painted.map(({ part }) => part))];

test('our goal is seen in the net, cheered and shown again within eleven seconds, and then the match goes on', async () => {
  const fixture = await goalShowFixture(), { told, show } = fixture, seconds = await watchUntil(fixture);
  assert.deepEqual(told.failures, []);
  assert.deepEqual(partsOf(told), ['live', 'celebration', 'crowd']);
  assert.ok(told.replayed.length > 200, `${told.replayed.length} pictures of the replay`);
  assert.ok(seconds <= 11, `${seconds} s`);
  assert.equal(told.finished, 1);
  assert.equal(show.active, false);
});

test('at thirty pictures a second, as a phone that saves its battery shows it, it takes no longer and the camera stays with him', async () => {
  const times = [];
  for (const picturesPerSecond of [60, 30]) {
    const fixture = await goalShowFixture({ picturesPerSecond }), eyes = [];
    times.push(await watchUntil(fixture, ({ timeline }) => { if (timeline.part === 'celebration') eyes.push(fixture.told.painted.at(-1).shot.view.position); return false; }));
    assert.deepEqual(fixture.told.failures, []);
    assert.ok(eyes.length > picturesPerSecond, `${eyes.length} pictures of the celebration`);
    for (const [index, eye] of eyes.entries()) assert.ok(index === 0 || eye.distanceTo(eyes[index - 1]) < 1, 'the camera jumps');
  }
  assert.ok(Math.abs(times[0] - times[1]) < 0.2, `${times.join(' s and ')} s`);
});

test('a goal we concede takes seven seconds at most, and nobody is asked how to cheer', async () => {
  const fixture = await goalShowFixture({ ours: false }), { told, surface } = fixture, asked = [];
  const seconds = await watchUntil(fixture, () => { asked.push(surface.dataset.goalChoice); return false; });
  assert.deepEqual(told.failures, []);
  assert.ok(seconds <= 7, `${seconds} s`);
  assert.ok(!asked.includes('true'));
});

test('a manager is never asked, his scorer chooses himself', async () => {
  const fixture = await goalShowFixture({ manual: false }), asked = [];
  await watchUntil(fixture, () => { asked.push(fixture.surface.dataset.goalChoice); return false; });
  assert.ok(!asked.includes('true'));
  assert.ok(fixture.told.painted.at(-1).shot.kind);
});

test('a swipe on the shot button while he may choose has the scorer slide on his knees at once', async () => {
  const fixture = await goalShowFixture(), { told, show, pad, surface } = fixture;
  await watchUntil(fixture, after(1.2));
  assert.equal(surface.dataset.goalChoice, 'true');
  pad('shoot').tell('pointerdown', { clientX: 10, clientY: 10 });
  pad('shoot').tell('pointermove', { clientX: 12, clientY: 60 });
  await watchUntil(fixture, after(1.25));
  assert.equal(told.painted.at(-1).shot.kind, 'kneeSlide');
  assert.ok(show.pitch.scorer.gesture, 'he has begun');
  assert.equal(surface.dataset.goalChoice, 'false');
});

test('the same with the keys', async () => {
  const fixture = await goalShowFixture(), { page, told } = fixture;
  await watchUntil(fixture, after(1.2));
  page.press('keydown', { code: 'KeyD' });
  page.press('keydown', { code: 'KeyX' });
  await watchUntil(fixture, after(1.25));
  assert.equal(told.painted.at(-1).shot.kind, 'raiseBothArms');
});

test('the pass button passes the celebration and then the replay', async () => {
  const fixture = await goalShowFixture(), { told, show, pad } = fixture;
  await watchUntil(fixture, after(1.5));
  pad('pass').tell('pointerdown', {});
  await watchUntil(fixture, ({ timeline }) => timeline.partAge > 0.3);
  assert.equal(show.timeline.part, 'replay');
  assert.equal(told.finished, 0);
  pad('pass').tell('pointerdown', {});
  await watchUntil(fixture);
  assert.equal(told.finished, 1);
});

test('a pass button that is down since before the goal, or pressed with the ball going in, passes nothing', async () => {
  const fixture = await goalShowFixture(), { page, pad, show } = fixture;
  pad('pass').tell('pointerdown', {});
  await watchUntil(fixture, after(0.2));
  pad('pass').tell('pointerdown', {});
  page.press('keydown', { code: 'KeyS', repeat: true });
  await watchUntil(fixture, after(1.5));
  page.press('keydown', { code: 'KeyS', repeat: true });
  await watchUntil(fixture, after(1.6));
  assert.equal(show.timeline.part, 'celebration');
});

test('the replay has only pictures of men who came to where they are on their own feet', async () => {
  const fixture = await goalShowFixture(), { told } = fixture;
  await watchUntil(fixture);
  const kept = told.painted.filter(({ isKept }) => isKept);
  assert.ok(kept.length && kept.every(({ part, shot }) => part === 'live' && !shot));
  for (const [index, { frame }] of kept.slice(1).entries()) for (const [which, { position, id }] of frame.players.entries()) {
    const before = kept[index].frame, metres = Math.hypot(position.x - before.players[which].position.x, position.z - before.players[which].position.z), seconds = frame.physicsTime - before.physicsTime;
    assert.ok(metres <= 11 * seconds + 0.02, `${id} goes ${metres} m in ${seconds} s`);
  }
});

test('when it is over everybody stands again where he stood before the replay', async () => {
  const fixture = await goalShowFixture(), { stage: { runtime, ball }, show } = fixture, places = () => [...runtime.players.map(({ model }) => model.position.clone()), ball.position.clone()];
  await watchUntil(fixture, ({ timeline }) => timeline.part === 'crowd' && timeline.partAge > 0.6);
  let stood = places();
  await watchUntil(fixture, ({ timeline }) => { if (timeline.part === 'crowd') stood = places(); return false; });
  places().forEach((place, index) => assert.ok(place.distanceTo(stood[index]) < 1e-3));
  assert.equal(show.replay.isOn, false);
});

test('whatever comes in the middle of it, the match does not hang', async () => {
  const comes = { 'the end of the match': match => { match.finished = true; }, 'an injured man who has to go off': match => { match.requiredSubstitution = { playerId: 1 }; }, 'double speed': match => { match.speed = 2; }, 'another man on the pitch': match => { match.simulationRosterRevision++; }, 'another page': (match, surface) => { surface.isConnected = false; } };
  for (const part of ['live', 'celebration', 'replay']) for (const [what, happens] of Object.entries(comes)) {
    const fixture = await goalShowFixture();
    await watchUntil(fixture, ({ timeline }) => timeline.part === part && timeline.partAge > 0.2);
    happens(fixture.match, fixture.surface);
    assert.ok(await watchUntil(fixture) < 0.1, `${what} during ${part}`);
    assert.equal(fixture.told.finished, 1);
    assert.equal(fixture.page.isWaiting, false);
  }
});

test('a paused show stands still and goes on from there', async () => {
  const fixture = await goalShowFixture(), { match, page, show, onPage } = fixture;
  await watchUntil(fixture, after(1.4));
  match.pause = true;
  const { age } = show.timeline;
  await onPage(() => page.run(5));
  show.skip();
  assert.equal(show.timeline.age, age);
  match.pause = false;
  await onPage(() => page.run(0.1));
  assert.ok(show.timeline.age > age && show.timeline.part === 'celebration');
});

test('a paused replay makes room for the button that lets the match go on', async () => {
  const fixture = await goalShowFixture(), { match, page, show, surface, onPage } = fixture;
  await watchUntil(fixture, ({ timeline }) => timeline.part === 'replay' && timeline.partAge > 0.5);
  assert.equal(surface.dataset.simReplaying, 'true');
  match.pause = true;
  show.takesOver(match);
  await onPage(() => page.run(0.1));
  assert.equal(surface.dataset.simReplaying, 'false');
  assert.equal(show.screen.skipButton.hidden, true, 'there is nothing to pass');
  match.pause = false;
  await onPage(() => page.run(0.1));
  assert.equal(surface.dataset.simReplaying, 'true');
  assert.equal(show.screen.skipButton.hidden, false);
});

test('a tab that was away for a minute goes on where it was', async () => {
  const fixture = await goalShowFixture(), { page, show, onPage } = fixture;
  await watchUntil(fixture, after(1.4));
  page.now += 60000;
  await onPage(() => page.run(0.05));
  assert.ok(show.timeline.age < 1.7);
});

test('no goal is shown at double speed or twice', async () => {
  const fixture = await goalShowFixture(), { match, show, told } = fixture;
  match.speed = 2;
  assert.equal(show.takesOver(match), false);
  match.speed = 1;
  await watchUntil(fixture);
  assert.equal(show.takesOver(match), false);
  assert.equal(told.finished, 2, 'the match is told at once that it can go on');
});

test('a picture that cannot be drawn ends the show and is not kept quiet', async () => {
  const fixture = await goalShowFixture(), { told, show, page } = fixture, broken = new Error('no picture');
  await watchUntil(fixture, after(1));
  show.scene.paint = () => { throw broken; };
  await watchUntil(fixture);
  assert.deepEqual(told.failures, [broken]);
  assert.equal(page.isWaiting, false);
});
