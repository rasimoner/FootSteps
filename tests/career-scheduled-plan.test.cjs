const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

function setup(text, minute = 60) {
  const game = loadGame({ quiet: true });
  game.run(`S=fresh();init();startMatch();pauseLive();S.scheduled.push({text:${JSON.stringify(text)},min:${minute},done:false});
    M.matchElapsedSeconds=${minute * 60};M.min=${minute};render();`);
  return game;
}

for (const manual of [false, true]) {
  test(`scheduled pressure uses the match tactics path without resetting control (manual ${manual})`, () => {
    const game = setup('Presi artır!');
    game.run(`setCareerControl(M,${manual},()=>({}));openDecisionSheet()`);
    game.click('applyScheduled');
    assert.equal(game.run('M.press'), 'Yüksek');
    assert.equal(game.run("M.simulation.teams.find(team=>team.id==='user').tactics.press"), 'Yüksek');
    assert.equal(game.run('careerControl(M).manual'), manual);
    assert.equal(game.run('S.plan.press'), 'Normal');
    assert.equal(game.run('S.scheduled[0].done'), true);
    assert.equal(game.run('M.tacticChanges.filter(change=>change.key==="press").length'), 1);
  });
}

test('unknown free-text cannot masquerade as a completed plan', () => {
  const game = setup('Presi artırma');
  game.run('openDecisionSheet()');
  game.click('applyScheduled');
  assert.equal(game.run('M.press'), 'Normal');
  assert.equal(game.run('S.scheduled[0].done'), false);
  assert.equal(game.run("M.events.some(event=>event.text.includes('Plan uygulandı'))"), false);
});

test('eligible substitution preserves the exact named outgoing player', () => {
  const game = setup('Emre girsin / Serkan çıksın');
  game.run('openDecisionSheet()');
  game.click('applyScheduled');
  assert.equal(game.run('S.scheduled[0].done'), true);
  assert.ok(game.run('M.active.includes(4)&&!M.active.includes(3)||M.simulation.commands.substitutions.some(sub=>sub.player.id===4&&sub.outId===3)'));
  assert.match(game.html(), /class="matchscreen/, 'and the match is back on the screen');
});

test('reminder pauses a live match only once per due time and can be deferred', () => {
  const game = setup('Presi artır', 1);
  game.run('M.matchElapsedSeconds=0;M.min=0;resumeLive();for(let i=0;i<8&&!M.pause;i++)advanceLive(5);render()');
  assert.equal(game.run('M.reason'), 'scheduled');
  game.click('delayScheduled');
  assert.equal(game.run('S.scheduled[0].min'), 6);
  game.run('resumeLive();advanceLive(1)');
  assert.equal(game.run('M.pause'), false);
});

test('continuing without a decision does not trap the match in a pause loop', () => {
  const game = setup('Presi artır', 1);
  game.run('M.matchElapsedSeconds=0;M.min=0;resumeLive();for(let i=0;i<8&&!M.pause;i++)advanceLive(5)');
  assert.equal(game.run('M.reason'), 'scheduled');
  game.run('resumeLive();advanceLive(1)');
  assert.equal(game.run('M.pause'), false);
  assert.equal(game.run('S.scheduled[0].done'), false);
});

test('a skipped plan is logged distinctly from an applied plan', () => {
  const game = setup('Serbest not');
  game.click('skipScheduled');
  assert.equal(game.run('M.press'), 'Normal');
  assert.equal(game.run('S.scheduled[0].done'), true);
  assert.ok(game.run("M.events.some(event=>event.text.includes('Plan atlandı'))"));
});

test('the full-match skip ignores planned pauses and leaves the plan pending', () => {
  const game = setup('Presi artır', 1);
  game.run('M.matchElapsedSeconds=0;M.min=0;resumeLive();skipExperimentalMatch();advanceLive(5);advanceLive(5)');
  assert.ok(game.run('M.min>=1'));
  assert.notEqual(game.run('M.reason'), 'scheduled');
  assert.equal(game.run('S.scheduled[0].done'), false);
});

test('the match can be skipped to its end while it stands still, and goes on at once', () => {
  const game = setup('Presi artır', 1);
  game.run("resumeLive();pauseLive()");
  assert.equal(game.run('M.pause'), true);
  game.run('skipToFullTime()');
  assert.deepEqual([game.run('M.pause'), game.run('M.skipExperimental')], [false, true]);
});
