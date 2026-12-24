/* Changing a player by carrying him (modes/manager/substitution-drag.js): what the substitution screen says about who can
   be carried where, and what a drop does. The gesture itself runs in a real browser: tests/smoke/substitution-drag.mjs. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

// Kerem (9) plays on the right wing, Mensah (12) up front; Yasin (14) is a winger, Oğuz (13) a striker
const WINGER = 9, STRIKER = 12, SPARE_WINGER = 14, SPARE_STRIKER = 13;

function match() {
  const g = loadGame({ quiet: true });
  g.run('S=fresh();S.matchSalt=424242;init();save();render()');
  g.run('startMatch();for(let second=0;second<30&&simulationFootballStopped(M.simulation);second++){resumeLive();advanceLive(1)}');
  g.run('pauseLive();subUI()');
  assert.equal(g.run('simulationFootballStopped(M.simulation)'), false, 'the ball is in play, so a change waits');
  return g;
}
const button = (g, action, id) => new RegExp(`<button[^>]*data-action="${action}" data-id="${id}"[^>]*>`).exec(g.html())?.[0] ?? '';
const suits = tag => /data-suits="([^"]*)"/.exec(tag)[1].split(' ').filter(Boolean).map(Number);
const requested = g => g.json('M.simulation.commands.substitutions.map(({outId,player})=>[outId,player.id])');
const drop = (g, outId, inId) => g.run(`runAction('dropSub',{dataset:{outId:'${outId}',inId:'${inId}'}})`);

test('everyone on the pitch and on the bench can be carried to the other side from the start', () => {
  const g = match();
  for (const id of g.json('M.active')) assert.match(button(g, 'subOut', id), /data-carry="pitch"/);
  const bench = g.json('S.players.filter(p=>!M.active.includes(p.id)).map(p=>p.id)');
  assert.ok(bench.length > 3);
  for (const id of bench) {
    assert.match(button(g, 'doSub', id), /data-carry="bench"/);
    assert.doesNotMatch(button(g, 'doSub', id), /disabled/);
  }
});

test('each side names whom he suits on the other', () => {
  const g = match();
  assert.ok(suits(button(g, 'doSub', SPARE_WINGER)).includes(WINGER));
  assert.ok(!suits(button(g, 'doSub', SPARE_STRIKER)).includes(WINGER));
  for (const outId of g.json('M.active')) {
    for (const inId of suits(button(g, 'subOut', outId))) assert.ok(suits(button(g, 'doSub', inId)).includes(outId), `${inId} for ${outId}`);
  }
});

test('a drop asks for the change and goes back to the match', () => {
  const g = match();
  drop(g, WINGER, SPARE_WINGER);
  assert.deepEqual(requested(g), [[WINGER, SPARE_WINGER]]);
  assert.doesNotMatch(g.html(), /class="playerorderoverlay substitution"/);
});

test('a drop on a place that does not suit him asks first; refused, the other stays picked to go off', () => {
  const g = match();
  g.ctx.confirm = message => { g.confirms.push(message); return false; };
  drop(g, WINGER, SPARE_STRIKER);
  assert.match(g.confirms.at(-1), /Oğuz.*RW rolüne tam uyumlu değil/);
  assert.deepEqual(requested(g), []);
  assert.match(button(g, 'subOut', WINGER), /aria-pressed=true/);
});

test('nobody whose change is already asked for can be carried', () => {
  const g = match();
  drop(g, WINGER, SPARE_WINGER);
  g.run('subUI()');
  assert.doesNotMatch(button(g, 'subOut', WINGER), /data-carry/);
  assert.doesNotMatch(button(g, 'doSub', SPARE_WINGER), /data-carry/);
  assert.ok(!suits(button(g, 'subOut', STRIKER)).includes(SPARE_WINGER));
  assert.match(button(g, 'subOut', STRIKER), /data-carry="pitch"/);
});

test('while an injured player has to go off only his place takes a substitute', () => {
  const g = match();
  g.run(`M.requiredSubstitution={playerId:${STRIKER},reason:'injury',state:'SUBSTITUTION_REQUIRED'};subUI()`);
  const onPitch = g.json('M.active').filter(id => /data-carry/.test(button(g, 'subOut', id)));
  assert.deepEqual(onPitch, [STRIKER]);
  drop(g, STRIKER, SPARE_STRIKER);
  assert.deepEqual(requested(g), [[STRIKER, SPARE_STRIKER]]);
});

test('picking the two by touch works in either order', () => {
  const g = match();
  g.click('doSub', { id: SPARE_WINGER });
  assert.match(g.html(), /<b>Yasin<\/b> \(RW\/LW\) giriyor/);
  assert.match(button(g, 'doSub', SPARE_WINGER), /aria-pressed=true/);
  assert.match(button(g, 'subOut', WINGER), /data-fits/, 'Yasin is a winger');
  assert.doesNotMatch(button(g, 'subOut', STRIKER), /data-fits/);
  g.click('subOut', { id: WINGER });
  assert.deepEqual(requested(g), [[WINGER, SPARE_WINGER]]);
});

test('another substitute can be picked instead of the first', () => {
  const g = match();
  g.click('doSub', { id: SPARE_WINGER });
  g.click('doSub', { id: SPARE_STRIKER });
  assert.match(button(g, 'doSub', SPARE_WINGER), /aria-pressed=false/);
  g.click('subOut', { id: STRIKER });
  assert.deepEqual(requested(g), [[STRIKER, SPARE_STRIKER]]);
});

test('the player under the carried one is the nearest he lies on, with a little room beside him', () => {
  const { playerUnder } = match().api;
  const at = (left, top) => ({ rect: { left, top, right: left + 80, bottom: top + 90 } });
  const [left, right, below] = [at(0, 0), at(60, 0), at(200, 300)];
  assert.equal(playerUnder([left, right, below], { x: 66, y: 40 }), left);
  assert.equal(playerUnder([left, right, below], { x: 74, y: 40 }), right);
  assert.equal(playerUnder([left, right, below], { x: 190, y: 340 }), below, 'just beside him');
  assert.equal(playerUnder([left, right, below], { x: 170, y: 200 }), undefined, 'on the grass');
});
