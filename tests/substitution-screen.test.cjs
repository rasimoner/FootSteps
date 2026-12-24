/* The substitution screen of a match (modes/manager/substitution-screen.js), used like the formation screen of the career
   (formation-screen.test.cjs): who can be carried where, what a drop does, how a change is taken back until it is made,
   and how a man on the pitch is told to play. The gesture itself: tests/lineup-drag.test.cjs. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

// Kerem (9) plays on the right wing, Mensah (12) up front; Yasin (14) is a winger, Oğuz (13) a striker; Onur (0) keeps goal
const KEEPER = 0, WINGER = 9, STRIKER = 12, SPARE_WINGER = 14, SPARE_STRIKER = 13;

function kickOff(prepare = '') {
  const g = loadGame({ quiet: true });
  g.run(`S=fresh();S.matchSalt=424242;init();${prepare};save();render();startMatch()`);
  return g;
}
// the ball is in play, so a change waits
function match(prepare) {
  const g = kickOff(prepare);
  g.run('for(let second=0;second<30&&simulationFootballStopped(M.simulation);second++){resumeLive();advanceLive(1)}');
  g.run('pauseLive();subUI()');
  assert.equal(g.run('simulationFootballStopped(M.simulation)'), false);
  return g;
}
// nothing has been played yet: the game stands still
function standstill() {
  const g = kickOff();
  g.run('pauseLive();subUI()');
  assert.equal(g.run('simulationFootballStopped(M.simulation)'), true);
  return g;
}
const element = (g, action, id) => new RegExp(`<button[^>]*data-action="${action}" data-id="${id}"[\\s\\S]*?</button>`).exec(g.html())?.[0] ?? '';
const onPitch = (g, id) => element(g, 'subOut', id);
const onBench = (g, id) => element(g, 'doSub', id);
const suits = tag => /data-suits="([^"]*)"/.exec(tag)[1].split(' ').filter(Boolean).map(Number);
const says = g => /<p role=status>([\s\S]*?)<\/p>/.exec(g.html())[1].replace(/<[^>]+>/g, '');
const requested = g => g.json('M.simulation.commands.substitutions.map(({outId,player})=>[outId,player.id])');
const drop = (g, outId, inId) => g.run(`runAction('dropSub',{dataset:{outId:'${outId}',inId:'${inId}'}})`);
const orders = g => [...g.html().matchAll(/aria-pressed=(true|false) data-action="giveMatchOrder" data-id="(\d+)" data-key="(\w+)">([^<]*)</g)]
  .map(([, chosen, , key, label]) => ({ chosen: chosen === 'true', key, label }));
const givenOrder = g => orders(g).filter(({ chosen }) => chosen).map(({ key }) => key);
const inSimulation = (g, id) => g.json(`M.simulation.teams.find(team=>team.id==="user").players.find(p=>p.id===${id})`);

test('everyone on the pitch and on the bench can be carried to the other side from the start', () => {
  const g = match();
  for (const id of g.json('M.active')) assert.match(onPitch(g, id), /data-carry="pitch"/);
  const bench = g.json('S.players.filter(p=>!M.active.includes(p.id)).map(p=>p.id)');
  assert.ok(bench.length > 3);
  for (const id of bench) {
    assert.match(onBench(g, id), /data-carry="bench"/);
    assert.doesNotMatch(onBench(g, id), /disabled/);
  }
});

test('each side names whom he suits on the other', () => {
  const g = match();
  assert.ok(suits(onBench(g, SPARE_WINGER)).includes(WINGER));
  assert.ok(!suits(onBench(g, SPARE_STRIKER)).includes(WINGER));
  for (const outId of g.json('M.active')) {
    for (const inId of suits(onPitch(g, outId))) assert.ok(suits(onBench(g, inId)).includes(outId), `${inId} for ${outId}`);
  }
});

test('a drop asks for the change and stays on the screen, ready for the next one', () => {
  const g = match();
  drop(g, WINGER, SPARE_WINGER);
  assert.deepEqual(requested(g), [[WINGER, SPARE_WINGER]]);
  assert.match(says(g), /Yasin girecek, Kerem çıkacak/);
  assert.match(onPitch(g, WINGER), /⇄ Yasin/);
  assert.match(onBench(g, SPARE_WINGER), /Girecek/);
  assert.doesNotMatch(g.html(), /aria-pressed=true/);
  drop(g, STRIKER, SPARE_STRIKER);
  assert.deepEqual(requested(g), [[WINGER, SPARE_WINGER], [STRIKER, SPARE_STRIKER]]);
});

test('while the game stands still the change is made at once', () => {
  const g = standstill();
  drop(g, WINGER, SPARE_WINGER);
  assert.deepEqual(requested(g), []);
  assert.ok(g.json('M.active').includes(SPARE_WINGER) && !g.json('M.active').includes(WINGER));
  assert.match(says(g), /Yasin girdi, Kerem çıktı/);
  assert.match(onPitch(g, SPARE_WINGER), /data-carry="pitch"/);
  assert.equal(onPitch(g, WINGER) + onBench(g, WINGER), '', 'he is off for good');
});

test('a drop on a place that does not suit him asks first; refused, the other stays picked to go off', () => {
  const g = match();
  g.ctx.confirm = message => { g.confirms.push(message); return false; };
  drop(g, WINGER, SPARE_STRIKER);
  assert.match(g.confirms.at(-1), /Oğuz.*RW rolüne tam uyumlu değil/);
  assert.deepEqual(requested(g), []);
  assert.match(onPitch(g, WINGER), /aria-pressed=true/);
});

test('whoever plays out of position is marked for as long as he does', () => {
  const g = standstill();
  assert.doesNotMatch(g.html(), /⚠/);
  drop(g, WINGER, SPARE_STRIKER);
  assert.match(says(g), /⚠ Mevki dışı/);
  g.run('subUI()');
  assert.match(onPitch(g, SPARE_STRIKER), /⚠ RW/);
});

test('nobody whose change is already asked for can be carried', () => {
  const g = match();
  drop(g, WINGER, SPARE_WINGER);
  assert.doesNotMatch(onPitch(g, WINGER), /data-carry/);
  assert.doesNotMatch(onBench(g, SPARE_WINGER), /data-carry/);
  assert.ok(!suits(onPitch(g, STRIKER)).includes(SPARE_WINGER));
  assert.match(onPitch(g, STRIKER), /data-carry="pitch"/);
});

test('a change that waits is taken back from either of the two', () => {
  for (const touch of [g => g.click('subOut', { id: WINGER }), g => g.click('doSub', { id: SPARE_WINGER })]) {
    const g = match();
    drop(g, WINGER, SPARE_WINGER);
    touch(g);
    assert.match(onPitch(g, WINGER), /aria-pressed=true/);
    assert.equal(orders(g).length, 0, 'who goes off is not told how to play');
    g.click('takeBackChange', { id: WINGER });
    assert.deepEqual(requested(g), []);
    assert.match(says(g), /Kerem sahada kalıyor/);
    assert.match(onPitch(g, WINGER), /data-carry="pitch"/);
    assert.match(onBench(g, SPARE_WINGER), /data-carry="bench"/);
    assert.match(g.run('M.events.at(-1).text'), /Kerem.*geri alındı/);
    drop(g, STRIKER, SPARE_WINGER);
    assert.deepEqual(requested(g), [[STRIKER, SPARE_WINGER]], 'and he can come on for somebody else');
  }
});

test('a picked man whose change waits does not go off for the next one who is touched', () => {
  const g = match();
  drop(g, WINGER, SPARE_WINGER);
  g.click('subOut', { id: WINGER });
  g.click('doSub', { id: SPARE_STRIKER });
  assert.match(says(g), /Oğuz \(ST\) giriyor/);
  g.click('subOut', { id: STRIKER });
  assert.deepEqual(requested(g), [[WINGER, SPARE_WINGER], [STRIKER, SPARE_STRIKER]]);
});

test('while an injured player has to go off only his place takes a substitute, and he is told nothing', () => {
  const g = match();
  g.run(`M.requiredSubstitution={playerId:${STRIKER},reason:'injury',state:'SUBSTITUTION_REQUIRED'};subUI()`);
  assert.deepEqual(g.json('M.active').filter(id => /data-carry/.test(onPitch(g, id))), [STRIKER]);
  assert.match(says(g), /Mensah sakatlandı/);
  assert.equal(orders(g).length, 0);
  g.click('subOut', { id: WINGER });
  assert.match(onPitch(g, STRIKER), /aria-pressed=true/, 'he stays the one to go off');
  drop(g, STRIKER, SPARE_STRIKER);
  assert.deepEqual(requested(g), [[STRIKER, SPARE_STRIKER]]);
});

test('picking the two by touch works in either order', () => {
  const g = match();
  g.click('doSub', { id: SPARE_WINGER });
  assert.match(says(g), /Yasin \(RW\/LW\) giriyor/);
  assert.match(onBench(g, SPARE_WINGER), /aria-pressed=true/);
  assert.match(onPitch(g, WINGER), /data-fits/, 'Yasin is a winger');
  assert.doesNotMatch(onPitch(g, STRIKER), /data-fits/);
  g.click('subOut', { id: WINGER });
  assert.deepEqual(requested(g), [[WINGER, SPARE_WINGER]]);
});

test('another substitute can be picked instead of the first', () => {
  const g = match();
  g.click('doSub', { id: SPARE_WINGER });
  g.click('doSub', { id: SPARE_STRIKER });
  assert.match(onBench(g, SPARE_WINGER), /aria-pressed=false/);
  g.click('subOut', { id: STRIKER });
  assert.deepEqual(requested(g), [[STRIKER, SPARE_STRIKER]]);
});

test('a second touch lets go of whoever is picked, and so does a new visit', () => {
  const g = match();
  for (const [action, id] of [['subOut', WINGER], ['doSub', SPARE_WINGER]]) {
    g.click(action, { id });
    assert.match(g.html(), /aria-pressed=true/);
    g.click(action, { id });
    assert.doesNotMatch(g.html(), /aria-pressed=true/);
  }
  g.click('subOut', { id: WINGER });
  g.click('closeMatchOverlay');
  g.click('subUI');
  assert.doesNotMatch(g.html(), /aria-pressed=true/);
});

test('from his own page a player is picked to go off, also when he was before', () => {
  const g = match();
  for (let visit = 0; visit < 2; visit++) {
    g.run(`openMatchPlayer(${WINGER})`);
    g.click('changeMatchPlayer', { id: WINGER });
    assert.match(onPitch(g, WINGER), /aria-pressed=true/);
  }
});

test('a man who is picked on the pitch gets the orders of the role he plays in', () => {
  const g = match();
  for (const id of g.json('M.active')) {
    g.click('subOut', { id });
    assert.deepEqual(orders(g).map(({ key, label }) => [key, label]), g.json(`matchOrderOptions(M.matchRoles[${id}]).map(o=>[o.key,o.label])`));
    assert.deepEqual(givenOrder(g), ['balanced']);
    g.click('letGoInMatch');
  }
  assert.equal(orders(g).length, 0, 'nobody is picked: no orders');
});

test('an order reaches the match at once, shows on the pitch and leaves the screen open', () => {
  const g = match();
  g.click('subOut', { id: STRIKER });
  g.click('giveMatchOrder', { id: STRIKER, key: 'holdUp' });
  assert.equal(inSimulation(g, STRIKER).instruction, 'holdUp');
  assert.match(onPitch(g, STRIKER), /<em>Topu sakla<\/em>/);
  assert.match(onPitch(g, STRIKER), /aria-pressed=true/, 'he stays picked');
  assert.deepEqual(givenOrder(g), ['holdUp']);
  assert.match(g.html(), /Fiziğinle pas bağlantısını koru\./);
  g.click('giveMatchOrder', { id: STRIKER, key: 'balanced' });
  assert.equal(inSimulation(g, STRIKER).instruction, 'balanced');
  assert.doesNotMatch(onPitch(g, STRIKER), /<em>/);
});

test('of the orders tried on one man while the match stands only the last is told', () => {
  const g = match(), told = () => g.json('M.events.filter(e=>e.type==="order").map(e=>e.text.replace(/^.*?: /,""))');
  g.click('subOut', { id: STRIKER });
  for (const key of ['runBehind', 'holdUp', 'shoot', 'shoot']) g.click('giveMatchOrder', { id: STRIKER, key });
  assert.deepEqual(told(), ['Daha fazla şut.']);
  g.click('letGoInMatch');
  g.click('subOut', { id: KEEPER });
  g.click('giveMatchOrder', { id: KEEPER, key: 'sweeper' });
  assert.deepEqual(told(), ['Daha fazla şut.', 'Süpürücü kaleci.'], 'another man is another order');
  g.run('resumeLive();advanceLive(2);pauseLive();subUI()');
  g.click('giveMatchOrder', { id: KEEPER, key: 'longGK' });
  assert.equal(told().length, 3, 'and so is a later one');
});

test('an order from before the match is shown as the one he plays by', () => {
  const g = match(`S.instructions={${STRIKER}:"Topu sakla"}`);
  assert.match(onPitch(g, STRIKER), /<em>Topu sakla<\/em>/);
  g.click('subOut', { id: STRIKER });
  assert.deepEqual(givenOrder(g), ['holdUp']);
});
