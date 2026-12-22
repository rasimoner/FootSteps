const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { loadGame } = require('./support/game.cjs');

function match(legacy = false) {
  const game = loadGame({ quiet: true });
  game.run(`S=fresh();init();S.matchSalt=73;${legacy ? 'startLegacyMatch()' : 'startMatch()'};pauseLive()`);
  return game;
}

test('shared career advice, injury recovery and opponent panel no longer come from the legacy pitch module', () => {
  const old = readFileSync('src/core/engine/pitch-v731.js', 'utf8');
  for (const name of ['assistantAdvice', 'eligibleSubstitutes', 'resolveUnfillableSubstitution', 'openOpponentPlayer', 'matchTeamName']) {
    assert.doesNotMatch(old, new RegExp(`export function ${name}\\(`));
  }
});

for (const legacy of [false, true]) {
  test(`${legacy ? 'legacy' : 'V2'} assistant recommends and applies the same tactic, not an automatic decision`, () => {
    const game = match(legacy);
    game.run('M.min=75;M.hg=M.userHome?0:1;M.ag=M.userHome?1:0;S.players.forEach(p=>p.fitness=95)');
    assert.equal(game.run('assistantAdvice().tactics.press.value'), 'Yüksek');
    assert.equal(game.run('assistantAdvice().tactics.mentality.value'), 'Cesur');
    assert.equal(game.run('assistantAdvice().team.quick.on'), true);
    assert.equal(game.run('M.press'), 'Normal');
    game.run('applyAssistantAdvice("press","Yüksek")');
    assert.equal(game.run('M.press'), 'Yüksek');
    if (!legacy) assert.equal(game.run('M.simulation.teams.find(t=>t.id==="user").tactics.press'), 'Yüksek');
    game.run('setMatchView("2d");openOpponentPlayer(M.oppIds[1])');
    assert.match(game.html(), /Rakip oyuncu bilgisi/);
    assert.match(game.html(), /Maça dön/);
  });
}

for (const manual of [false, true]) test(`V2 with empty bench resumes after injury in ${manual ? 'player' : 'manager'} mode`, () => {
  const game = match();
  game.run(`resumeLive();advanceExperimentalSeconds(30);setCareerControl(M,${manual},()=>({}));const injured=M.active.at(-1);S.players.filter(p=>!M.active.includes(p.id)).forEach(p=>{p.injury=1});injureSimulationPlayer(M.simulation,{playerId:injured,cause:"contact"});synchronizeExperimentalMatch()`);
  assert.equal(game.run('eligibleSubstitutes().length'), 0);
  const tick = game.run('M.simulation.tick');
  game.run('resumeLive();advanceExperimentalSeconds(15)');
  assert.equal(game.run('M.requiredSubstitution'), null);
  assert.equal(game.run('M.active.length'), 10);
  assert.equal(game.run('M.simulation.teams.find(t=>t.id==="user").players.length'), 10);
  assert.ok(game.run('M.simulation.tick') > tick);
  assert.equal(game.run('careerControl(M).manual'), manual);
});
