const test = require('node:test');
const assert = require('node:assert/strict');
const { aerialCareer, put } = require('./support/aerial-career.cjs');
const { TIMELY, contactOf, crossTo, during, outfield, play, tap } = require('./support/air-ball-play.cjs');
const { chanceFor } = require('./support/acrobatic-chances.cjs');

for (const direction of [-1, 1]) {
  test(`${direction}: one tap on Shoot heads a cross at goal, at the corner that the thumb shows`, () => {
    for (const y of [-1, 1]) {
      const match = crossTo({ direction }), events = play(match, tap('shot', match.contactIn - TIMELY, { x: direction * .3, y })), contact = contactOf(events, match.man);
      assert.equal(contact?.kind, 'header');
      assert.equal(contact.result, 'shot');
      const shot = events.find(({ type }) => type === 'shot');
      assert.equal(Math.sign(shot.toPos.y), y, `aimed at ${shot.toPos.y.toFixed(1)}`);
    }
  });

  test(`${direction}: with no press he goes up for it all the same, but brings it down to somebody and never shoots`, () => {
    const match = crossTo({ direction }), mate = outfield(match.user).at(-3);
    put(mate, { x: 40 * direction, y: -3 });
    const contact = contactOf(play(match), match.man);
    assert.equal(contact?.kind, 'header');
    assert.equal(contact.result, 'pass');
  });

  test(`${direction}: in defence the tackle button heads it away where the thumb shows, and without it he heads it away too`, () => {
    for (const input of [{}, { x: 0, y: 1 }]) {
      const match = crossTo({ direction, by: 'opponent', at: { x: -44, y: 1 }, from: { x: -42, y: 28 }, stands: { x: -45, y: 1 } });
      const pressed = time => during(time, match.contactIn - .3) ? { ...input, action: 'tackle' } : input;
      const events = play(match, input.y ? pressed : () => ({})), contact = contactOf(events, match.man), clearance = events.find(({ type }) => type === 'clearance');
      assert.equal(contact?.result, 'clearance');
      if (input.y) assert.ok(clearance.toPos.y - clearance.fromPos.y > Math.abs(clearance.toPos.x - clearance.fromPos.x), JSON.stringify([clearance.fromPos, clearance.toPos]));
    }
  });
}

test('one tap never throws him into the air, whatever his skill and however he stands', () => {
  for (const kind of ['bicycle', 'scissorVolley', 'divingHeader']) for (const salt of [73, 74, 75]) {
    const match = playerOn(chanceFor(kind, { salt })), events = play(match, tap('shot', .5));
    assert.ok(!events.some(({ type }) => type === 'bicyclePreparation' || type === 'acrobaticPreparation'), kind);
  }
});

function playerOn(match) {
  Object.assign(match.controller, { manual: true, selectedId: match.striker.id, defending: false });
  return { ...match, man: match.striker };
}

for (const [kind, first] of [['bicycle', .2], ['scissorVolley', .4], ['divingHeader', .4]]) test(`two quick taps make it a ${kind} when he stands for one`, () => {
  for (const direction of [-1, 1]) {
    const match = playerOn(chanceFor(kind, { direction })), runs = kind === 'divingHeader' ? { x: direction, y: 0 } : {}, twice = time => ({ ...runs, ...(during(time, first) ? tap('shot', first)(time) : tap('shot', first + .2, { count: 2 })(time)) });
    const begun = play(match, twice).find(({ type }) => type === 'bicyclePreparation' || type === 'acrobaticPreparation');
    assert.equal(begun?.kind, kind);
  }
});

test('two taps of a man who cannot do it, or a third one, are an ordinary header', () => {
  const twice = time => during(time, .2) ? tap('shot', .2)(time) : tap('shot', .4, { count: 2 })(time), thrice = time => during(time, .5) ? tap('shot', .5, { count: 3 })(time) : twice(time);
  for (const [skill, input] of [[60, twice], [92, thrice]]) {
    const match = playerOn(chanceFor('bicycle', { skill })), events = play(match, input);
    assert.equal(contactOf(events, match.man)?.kind, 'header', `skill ${skill}`);
    assert.equal(contactOf(events, match.man).result, 'shot');
  }
});

test('the better he times it the better he hits it, and a little early or late is forgiven', () => {
  const qualityWith = at => { const match = crossTo(); return contactOf(play(match, tap('shot', match.contactIn - at)), match.man); };
  const [early, timely, late] = [.6, .4, .2].map(qualityWith);
  for (const contact of [early, timely, late]) assert.equal(contact?.result, 'shot');
  assert.ok(timely.timing > .9 && early.timing < timely.timing && late.timing < timely.timing, JSON.stringify([early.timing, timely.timing, late.timing]));
  assert.ok(timely.quality > early.quality + .1 && timely.quality > late.quality + .1);
});

test('a finger drawn up lobs it, to the right hits it hard and down nails it on to the grass', () => {
  const shotOf = kind => { const match = crossTo({ stands: { x: 38, y: 1 }, at: { x: 39, y: 1 } }), press = match.contactIn - TIMELY; const events = play(match, time => ({ ...tap('shot', press)(time), ...(time >= press ? { preparing: { action: 'shot', kind, power: .5 } } : {}) })); return { contact: contactOf(events, match.man), shot: match.simulation.events.find(({ type }) => type === 'shot') }; };
  const [plain, chip, hard, placed] = [undefined, 'chip', 'hard', 'placed'].map(shotOf);
  assert.equal(chip.contact.manner, 'lob');
  assert.equal(placed.contact.manner, 'down');
  assert.ok(hard.contact.result === 'shot' && plain.contact.result === 'shot');
});

test('Pass heads it down to the man the thumb shows, and Through on ahead of one who runs', () => {
  for (const [action, manner] of [['pass', 'lay'], ['through', 'flickOn']]) {
    const match = crossTo(), left = outfield(match.user).at(-3), right = outfield(match.user).at(-4);
    put(left, { x: 42, y: -8 }, { velocity: { x: 3, y: 0 } });
    put(right, { x: 36, y: 6 });
    const contact = contactOf(play(match, tap(action, match.contactIn - TIMELY, { x: 0, y: -1 })), match.man);
    assert.equal(contact?.result, 'pass');
    assert.equal(contact.manner, manner);
    assert.equal(match.simulation.events.find(({ type, time, fromId }) => type === 'pass' && time >= contact.time && fromId === match.man.id).toId, left.id);
  }
});

test('a cross that comes in low and hard is volleyed with one tap', () => {
  for (const direction of [-1, 1]) {
    const match = crossTo({ direction, height: .7, seconds: .95, from: { x: 43, y: 20 }, stands: { x: 42.4, y: .6 } }), contact = contactOf(play(match, tap('shot', match.contactIn - TIMELY, { x: direction, y: 0 })), match.man);
    assert.match(contact?.kind ?? 'none', /volley/i);
    assert.equal(contact.result, 'shot');
  }
});

test('with the ball at his foot a second tap right after the first does nothing', () => {
  const match = aerialCareer({ manual: true }), { api, simulation, controller, user } = match, man = outfield(user).at(-1);
  put(man, { x: 35, y: 2 });
  api.placeSimulationBall(simulation, { teamId: user.id, ownerId: man.id, position: { x: 35.35, y: 2 } });
  Object.assign(controller, { selectedId: man.id, defending: false });
  const shoot = { action: 'shot', power: .3, x: 1, y: 0 }, inputs = [{ tapped: { action: 'shot', count: 1, secondsAgo: .05 }, ...shoot }, {}, { tapped: { action: 'shot', count: 2, secondsAgo: .05 }, ...shoot }];
  for (let step = 0; step < 12; step++) { api.stepDerby(controller, inputs[step] ?? {}); assert.ok(step < 2 || !controller.pending, 'nothing is waiting'); }
  assert.equal(simulation.events.filter(({ type }) => type === 'shot').length, 1);
});

test('he gets under a high ball by himself when the thumb rests or shows that way, and goes elsewhere when it says so', () => {
  const headsWith = stick => { const match = crossTo({ stands: { x: 40, y: 5 }, at: { x: 44, y: 1 }, seconds: 1.8 }); return !!contactOf(play(match, () => stick), match.man); };
  assert.deepEqual([{}, { x: .8, y: -.4 }, { x: -1, y: .3 }].map(headsWith), [true, true, false]);
});

test('whoever takes over while a cross of his own team is in the air has the man under it, and does not defend', () => {
  const match = crossTo(), { api, controller } = match;
  Object.assign(controller, { manual: false, defending: true, selectedId: outfield(match.user)[0].id });
  api.setCareerControl(api.M, true);
  play(match, () => ({}), 0.2);
  assert.deepEqual([controller.defending, controller.selectedId], [false, match.man.id]);
});

test('a tap for a ball he is only just too late for is not lost, and one for a ball far from him is', () => {
  const askedFrom = metres => {
    const match = crossTo({ stands: { x: 43 - metres, y: 1 } }), { api, simulation, controller, man } = match;
    controller.selectedId = man.id;
    return { isInTime: api.comesInTheAir(simulation, man), asked: !!api.followAirRequest(controller, { tapped: { action: 'shot', count: 1, secondsAgo: 0 } }) };
  };
  const tooLate = Array.from({ length: 60 }, (_, index) => index / 2).find(metres => !askedFrom(metres).isInTime);
  assert.equal(askedFrom(tooLate).asked, true, `${tooLate} m from it`);
  assert.equal(askedFrom(tooLate + 10).asked, false);
});

test('one that comes down to his waist where he stands he waits for and volleys, and does not run to meet it with his head', () => {
  const low = { height: 1, at: { x: 42.5, y: 1.4 }, heading: Math.PI / 2 }, waiting = crossTo(low), { x, y } = waiting.man.position;
  play(waiting, () => ({}), 1);
  assert.ok(Math.hypot(waiting.man.position.x - x, waiting.man.position.y - y) < 1.5);
  const match = crossTo(low), contact = contactOf(play(match, tap('shot', match.contactIn - TIMELY)), match.man);
  assert.equal(contact?.kind, 'volley');
  assert.equal(contact.result, 'shot');
});

test('the man whom a high ball of his own team is for is in the hand of the player at once', () => {
  const match = crossTo(), { controller, man, user } = match;
  controller.selectedId = outfield(user).at(-2).id;
  play(match, () => ({}), .3);
  assert.equal(controller.selectedId, man.id);
});
