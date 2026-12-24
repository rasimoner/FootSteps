/* The formation screen of the career (modes/manager/formation-screen.js): the eleven are changed there as in a match
   (substitution-screen.js), at once and without leaving the screen, and a starter who is picked is told how to play. The
   gesture itself: tests/lineup-drag.test.cjs. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

// Kerem (9) plays on the right wing, Mensah (12) up front; Yasin (14) is a winger, Oğuz (13) a striker; Onur (0) keeps goal
const KEEPER = 0, WINGER = 9, STRIKER = 12, SPARE_STRIKER = 13, SPARE_WINGER = 14;

function formation(prepare = '') {
  const g = loadGame({ quiet: true });
  g.run(`S=fresh();S.matchSalt=424242;init();${prepare};save();render()`);
  visit(g);
  return g;
}
function visit(g) {
  g.click('goMain', { section: 'plan' });
  g.click('goMain', { section: 'formation' });
}
const element = (g, action, id) => new RegExp(`<button[^>]*data-action="${action}" data-id="${id}"[\\s\\S]*?</button>`).exec(g.html())?.[0] ?? '';
const starter = (g, id) => element(g, 'pickStarter', id);
const reserve = (g, id) => element(g, 'pickReserve', id);
const suits = tag => /data-suits="([^"]*)"/.exec(tag)[1].split(' ').filter(Boolean);
const says = g => /<p role=status>([\s\S]*?)<\/p>/.exec(g.html())[1].replace(/<[^>]+>/g, '');
const drop = (g, outId, inId) => g.run(`runAction('changeStarter',{dataset:{outId:'${outId}',inId:'${inId}'}})`);
const orders = g => [...g.html().matchAll(/aria-pressed=(true|false) data-action="giveOrder" data-id="(\d+)" data-key="(\w+)">([^<]*)</g)]
  .map(([, chosen, id, key, label]) => ({ chosen: chosen === 'true', id: Number(id), key, label }));

test('everyone can be carried to the other side, and each names whom he suits there', () => {
  const g = formation();
  for (const id of g.json('S.xi')) assert.match(starter(g, id), /data-carry="pitch"/);
  const bench = g.json('S.players.filter(p=>!S.xi.includes(p.id)).map(p=>p.id)');
  for (const id of bench) assert.match(reserve(g, id), /data-carry="bench"/);
  assert.ok(suits(reserve(g, SPARE_WINGER)).includes(String(WINGER)));
  assert.ok(!suits(reserve(g, SPARE_STRIKER)).includes(String(WINGER)));
  for (const outId of g.json('S.xi')) {
    for (const inId of suits(starter(g, outId))) assert.ok(suits(reserve(g, inId)).includes(String(outId)), `${inId} for ${outId}`);
  }
});

test('a drop changes the eleven at once and stays on the screen', () => {
  const g = formation(), place = g.json(`S.positions[${WINGER}]`);
  drop(g, WINGER, SPARE_WINGER);
  assert.ok(g.json('S.xi').includes(SPARE_WINGER) && !g.json('S.xi').includes(WINGER));
  assert.deepEqual(g.json(`S.positions[${SPARE_WINGER}]`), place);
  assert.equal(g.run(`S.positions[${WINGER}]`), undefined);
  assert.match(says(g), /Yasin girdi, Kerem yedeğe geçti/);
  assert.match(starter(g, SPARE_WINGER), /data-carry="pitch"/);
  assert.match(reserve(g, WINGER), /data-carry="bench"/);
  drop(g, SPARE_WINGER, WINGER);
  assert.ok(g.json('S.xi').includes(WINGER), 'and back again');
});

test('the two can be picked by touch in either order', () => {
  const g = formation();
  g.click('pickReserve', { id: SPARE_WINGER });
  assert.match(says(g), /Yasin \(RW\/LW\) giriyor/);
  assert.match(starter(g, WINGER), /data-fits/);
  assert.doesNotMatch(starter(g, STRIKER), /data-fits/);
  g.click('pickStarter', { id: WINGER });
  assert.ok(g.json('S.xi').includes(SPARE_WINGER));
  g.click('pickStarter', { id: STRIKER });
  assert.match(starter(g, STRIKER), /aria-pressed=true/);
  assert.match(reserve(g, SPARE_STRIKER), /data-fits/);
  assert.match(reserve(g, WINGER), /Mevki dışı/);
  g.click('pickReserve', { id: SPARE_STRIKER });
  assert.ok(g.json('S.xi').includes(SPARE_STRIKER) && !g.json('S.xi').includes(STRIKER));
});

test('a second touch lets go of whoever is picked, and so does a new visit', () => {
  const g = formation();
  g.click('pickStarter', { id: WINGER });
  g.click('pickStarter', { id: WINGER });
  assert.doesNotMatch(g.html(), /aria-pressed=true/);
  g.click('pickReserve', { id: SPARE_WINGER });
  g.click('pickReserve', { id: SPARE_WINGER });
  assert.doesNotMatch(g.html(), /aria-pressed=true/);
  g.click('pickStarter', { id: WINGER });
  visit(g);
  assert.doesNotMatch(g.html(), /aria-pressed=true/);
});

test('whoever plays out of position is marked for as long as he does', () => {
  const g = formation();
  assert.doesNotMatch(g.html(), /⚠/);
  drop(g, WINGER, SPARE_STRIKER);
  assert.match(says(g), /⚠ Mevki dışı/);
  assert.match(starter(g, SPARE_STRIKER), /⚠ RW/);
  g.click('pickStarter', { id: KEEPER });
  assert.match(starter(g, SPARE_STRIKER), /⚠ RW/);
});

test('a starter who is picked gets the orders a match has for his role', () => {
  const g = formation();
  for (const id of g.json('S.xi')) {
    g.click('pickStarter', { id });
    const role = g.run(`roleAtSlot(playerById(${id}),S.positions[${id}])`);
    assert.deepEqual(orders(g).map(({ key, label }) => [key, label]), g.json(`matchOrderOptions('${role}').map(o=>[o.key,o.label])`), role);
    assert.deepEqual(orders(g).filter(({ chosen }) => chosen).map(({ key }) => key), ['balanced']);
    g.click('letGo');
  }
  assert.equal(orders(g).length, 0, 'nobody is picked: no orders');
});

test('an order is kept, shown on the pitch and explained; the balanced one takes the note away', () => {
  const g = formation();
  g.click('pickStarter', { id: STRIKER });
  g.click('giveOrder', { id: STRIKER, key: 'holdUp' });
  assert.equal(g.run(`S.instructions[${STRIKER}]`), 'Topu sakla');
  assert.match(starter(g, STRIKER), /<em>Topu sakla<\/em>/);
  assert.match(starter(g, STRIKER), /aria-pressed=true/, 'he stays picked');
  assert.match(g.html(), /Fiziğinle pas bağlantısını koru\./);
  assert.deepEqual(orders(g).filter(({ chosen }) => chosen).map(({ key }) => key), ['holdUp']);
  g.click('giveOrder', { id: STRIKER, key: 'balanced' });
  assert.doesNotMatch(starter(g, STRIKER), /<em>/);
});

test('every order given before the match is the one he plays by', () => {
  const g = formation();
  for (const id of g.json('S.xi')) {
    const role = g.run(`roleAtSlot(playerById(${id}),S.positions[${id}])`);
    for (const { key } of g.json(`matchOrderOptions('${role}')`)) {
      g.run('S.instructions={}');
      visit(g);
      g.click('pickStarter', { id });
      g.click('giveOrder', { id, key });
      assert.equal(g.run(`orderBehind(S.instructions[${id}],'${role}')`), key, `${role}: ${key}`);
    }
  }
  visit(g);
  g.click('pickStarter', { id: KEEPER });
  g.click('giveOrder', { id: KEEPER, key: 'sweeper' });
  g.run('startMatch()');
  assert.equal(g.run(`M.simulation.teams.find(team=>team.id==="user").players.find(p=>p.id===${KEEPER}).instruction`), 'sweeper');
});

test('an order an older release wrote down is still recognized', () => {
  const g = formation(`S.instructions={5:"Pozisyonunu kor"}`), role = g.run('roleAtSlot(playerById(5),S.positions[5])');
  g.click('pickStarter', { id: 5 });
  assert.deepEqual(orders(g).filter(({ chosen }) => chosen).map(({ key }) => key), [g.run(`orderBehind("Pozisyonunu kor",'${role}')`)]);
  assert.match(starter(g, 5), /<em>Geride kal<\/em>/);
});

test('an order that his new place does not have is neither shown nor followed', () => {
  const g = formation(`S.instructions={${STRIKER}:"Ceza sahasında kal"}`);
  assert.match(starter(g, STRIKER), /<em>Ceza sahasında kal<\/em>/);
  drop(g, STRIKER, SPARE_STRIKER);
  drop(g, WINGER, STRIKER);
  assert.doesNotMatch(starter(g, STRIKER), /<em>/);
  g.run('S.event={kind:"matchday"};startMatch()');
  assert.equal(g.run(`orderKey(playerById(${STRIKER}))`), 'balanced');
});

test('whoever has left the club is not on the bench', () => {
  const g = formation(`playerById(${SPARE_WINGER}).status='Kirada';playerById(${SPARE_STRIKER}).status='Transfer oldu'`);
  assert.equal(reserve(g, SPARE_WINGER), '');
  assert.equal(reserve(g, SPARE_STRIKER), '');
});

test('the place of a starter who leaves the club waits for a substitute', () => {
  const g = formation(`loanPlayer(${WINGER})`);
  assert.equal(g.json('S.xi').length, 10);
  assert.match(says(g), /Boş yer var/);
  const place = element(g, 'pickStarter', 'RW');
  assert.match(place, /data-empty/);
  assert.ok(suits(reserve(g, SPARE_WINGER)).includes('RW'));
  drop(g, 'RW', SPARE_WINGER);
  assert.equal(g.json('S.xi').length, 11);
  assert.deepEqual(g.json(`S.positions[${SPARE_WINGER}]`), g.json('SLOT_POS.RW'));
  assert.doesNotMatch(g.html(), /data-empty/);
  assert.match(says(g), /Yasin sahaya girdi/);
  g.run('S.event={kind:"matchday"};startMatch()');
  assert.equal(g.json('M.active').length, 11, 'and the match can start');
});

test('an empty place can be filled by touch too', () => {
  const g = formation(`loanPlayer(${WINGER})`);
  g.click('pickStarter', { id: 'RW' });
  assert.match(says(g), /Boş yer \(RW\)/);
  assert.equal(orders(g).length, 0, 'nobody is there to be told anything');
  g.click('pickReserve', { id: SPARE_WINGER });
  assert.ok(g.json('S.xi').includes(SPARE_WINGER));
});

test('a new signing who takes a place is shown on it, whatever was changed there before', () => {
  const g = formation();
  drop(g, WINGER, SPARE_WINGER);
  g.run(`newSigningReplace(${WINGER},${SPARE_WINGER})`);
  assert.match(starter(g, WINGER), /data-carry="pitch"/);
  assert.doesNotMatch(says(g), /girdi/);
});

test('on the day of the match the way to it is on the screen', () => {
  const g = formation();
  assert.doesNotMatch(g.html(), /data-action="startMatch"/);
  g.run('S.event={kind:"matchday"};render()');
  assert.match(g.html(), /data-action="startMatch"/);
});
