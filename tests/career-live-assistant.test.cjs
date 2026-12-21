const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');
const { plain } = require('./support/lab.cjs');

function fixture({ fixture = 0, direction = 1, view = '3d', manual = false } = {}) {
  const game = loadGame({ quiet: true });
  game.run(`S=fresh();init();S.matchSalt=73;S.fixture=${fixture};startMatch();setMatchView("${view}");setCareerControl(M,${manual},()=>({}))`);
  const { api } = game, match = api.M, sim = match.simulation;
  const own = sim.teams.find(team => team.id === 'user'), rival = sim.teams.find(team => team.id === 'opponent');
  own.direction = direction;
  rival.direction = -direction;
  for (const team of sim.teams) for (const [index, player] of team.players.entries()) {
    player.position = { x: (team === own ? -22 : 24) * direction, y: (index - 5) * 4 };
    player.attributes.fitness = 90;
  }
  api.placeSimulationBall(sim, { teamId: 'opponent', position: { x: 0, y: 0 } });
  return { game, api, match, sim, own, rival };
}

function atMinute({ api, sim }, minute) {
  sim.matchTime = minute * 60;
  sim.time = sim.matchTime * sim.clock.durationSeconds / 5400;
  sim.tick = Math.round(sim.time * 10);
  api.synchronizeExperimentalMatch({ time: sim.time, matchTime: sim.matchTime, frame: api.captureSimulationFrame(sim), forcePlayers: true });
}

function crowdMidfield({ own, rival }, count = 4) {
  own.players.filter(p => p.slot !== 'GK').forEach(p => { p.position.x = -23 * own.direction; });
  rival.players.filter(p => p.slot !== 'GK').slice(0, count).forEach((p, i) => { p.position = { x: (i - 2) * 3, y: 0 }; });
}

for (const { view, manual } of [{ view: '2d', manual: false }, { view: '3d', manual: false }, { view: '3d', manual: true }]) {
  for (const direction of [-1, 1]) test(`central numerical superiority is reported in ${view} ${manual ? 'player' : 'manager'}, direction ${direction}`, () => {
    const context = fixture({ view, manual, direction, fixture: direction < 0 ? 1 : 0 });
    crowdMidfield(context);
    const before = plain(context.sim.teams.map(team => team.tactics)), rng = context.sim.rngState;
    atMinute(context, 5);
    assert.match(context.match.assistantNote, /orta sahada sayısal üstünlük/);
    assert.equal(context.sim.rngState, rng);
    assert.deepEqual(plain(context.sim.teams.map(team => team.tactics)), before);
    context.game.api.render();
    assert.match(context.game.html(), /Yardımcı Antrenör.*orta sahada sayısal üstünlük/);
  });
}

test('a right-back gap is detected behind the actual defensive line, not the legacy coordinate system', () => {
  for (const direction of [-1, 1]) {
    const context = fixture({ direction }), { own, rival } = context;
    own.players.forEach(p => { p.position.y = 0; });
    own.players.find(p => p.slot === 'RB').position = { x: 3 * direction, y: 24 };
    own.players.find(p => p.slot === 'RW').position = { x: 20 * direction, y: 24 };
    rival.players.find(p => p.slot === 'LW').position = { x: -17 * direction, y: 25 };
    atMinute(context, 5);
    assert.match(context.match.assistantNote, /Sağ bekimiz ileride/);
  }
});

test('failed actual tackles and low fitness produce a pressing warning, interception prevents it', () => {
  const context = fixture(), { sim, own, rival, match } = context;
  own.tactics.press = 'Yüksek';
  own.players.find(p => p.slot === 'RB').attributes.fitness = 65;
  for (const player of own.players.slice(1, 4)) sim.events.push({ type: 'tackle', time: 20, matchTime: 260, fromId: player.id, toId: rival.players[1].id, success: false });
  atMinute(context, 5);
  assert.match(match.assistantNote, /müdahaleler.*top kazandırmıyor/);
  const second = fixture();
  second.own.tactics.press = 'Yüksek';
  second.own.players.find(p => p.slot === 'RB').attributes.fitness = 65;
  second.sim.events.push(...sim.events.filter(e => e.type === 'tackle'), { type: 'interception', time: 21, matchTime: 270, fromId: rival.players[1].id, toId: own.players[1].id, success: true });
  atMinute(second, 5);
  assert.doesNotMatch(second.match.assistantNote ?? '', /top kazandırmıyor/);
});

test('advice is rate limited, saved and does not scan during a restart or when paused', () => {
  const context = fixture();
  crowdMidfield(context);
  context.match.pause = true;
  atMinute(context, 5);
  assert.equal(context.match.assistantNote ?? '', '');
  context.match.pause = false;
  atMinute(context, 6);
  assert.match(context.match.assistantNote, /orta sahada/);
  const first = plain(context.match.assistantCooldown);
  atMinute(context, 6.5);
  assert.deepEqual(plain(context.match.assistantCooldown), first);
  context.api.save();
  const restored = loadGame({ storage: context.game.storage, quiet: true });
  assert.deepEqual(restored.json('M.assistantCooldown'), first);
  atMinute(context, 10);
  assert.equal(context.match.assistantNote, '');
  atMinute(context, 20);
  assert.match(context.match.assistantNote, /orta sahada/);
});

test('sent-off players and the goalkeeper are not counted in central superiority', () => {
  const context = fixture();
  crowdMidfield(context, 2);
  context.rival.players.find(p => p.slot === 'GK').position = { x: 0, y: 0 };
  context.rival.players.find(p => p.slot !== 'GK').sentOff = true;
  atMinute(context, 5);
  assert.doesNotMatch(context.match.assistantNote ?? '', /orta sahada/);
});

test('the 3D caption uses a recent note only during live play', () => {
  const context = fixture();
  crowdMidfield(context);
  atMinute(context, 5);
  const frame = context.api.captureSimulationFrame(context.sim);
  assert.match(context.api.simulationAssistantCaption(context.match, frame), /Yardımcı Antrenör/);
  assert.equal(context.api.simulationAssistantCaption(context.match, { ...frame, phase: 'goal' }), '');
  assert.equal(context.api.simulationAssistantCaption(context.match, { ...frame, matchTime: 8 * 60 }), '');
});

test('upcoming events are not exposed and actual recent crosses use the event team, not actor type', () => {
  const context = fixture(), { sim, rival } = context;
  for (const minute of [3, 4]) sim.events.push({ type: 'cross', time: minute * 4.6, matchTime: minute * 60, teamId: 'opponent', fromId: rival.players[7].id });
  sim.events.push({ type: 'cross', time: 100, matchTime: 1200, teamId: 'opponent', fromId: rival.players[7].id });
  atMinute(context, 5);
  assert.match(context.match.assistantNote, /2 kez kanattan orta/);
});

test('a covered flank and a defended central region do not create false spatial warnings', () => {
  const context = fixture(), { own, rival } = context;
  own.players.forEach(p => { p.position.y = 0; });
  own.players.find(p => p.slot === 'RB').position = { x: 3, y: 24 };
  own.players.find(p => p.slot === 'RCM').position = { x: -17, y: 24 };
  rival.players.find(p => p.slot === 'LW').position = { x: -17, y: 25 };
  atMinute(context, 5);
  assert.doesNotMatch(context.match.assistantNote ?? '', /Sağ bekimiz ileride/);
});

test('normal career playback calls the assistant without advancing the football engine twice', () => {
  const context = fixture(), { api, match, sim } = context;
  for (const player of context.own.players) player.attributes.fitness = 50;
  // Tactical/physical changes can put minute five in a real dead-ball phase.
  // Observe the first eligible live scan instead of assuming an exact frame.
  for (let index = 0; index < 100 && !match.assistantNote; index++) {
    if (match.requiredSubstitution || match.finished) break;
    if (match.pause) api.resumeLive();
    api.advanceExperimentalSeconds(1);
  }
  assert.ok(match.min >= 5);
  assert.ok(match.assistantNote, 'live football reports an actual observed condition');
  assert.ok(match.assistantCooldown.liveScan >= 5);
  assert.equal(sim.tick, Math.round(sim.time * 10));
});

test('a dead-ball setup is not interpreted as normal tactical positioning', () => {
  const context = fixture(), { api, sim, match } = context;
  crowdMidfield(context);
  api.beginSimulationRestart(sim, { kind: 'throwIn', teamId: 'opponent', position: { x: 0, y: 34 } });
  atMinute(context, 5);
  assert.equal(match.assistantNote ?? '', '');
  assert.equal(match.assistantCooldown?.liveScan, undefined);
  api.placeSimulationBall(sim, { teamId: 'opponent', position: { x: 0, y: 0 } });
  atMinute(context, 6);
  assert.match(match.assistantNote, /orta sahada/);
});
