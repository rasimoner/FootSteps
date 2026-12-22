const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

const SEASON = 'Object.fromEntries(S.players.map(p=>[p.id,{goals:p.goals||0,yellow:p.yellow||0,red:p.red||0,minutes:p.minutes}]))';

function currentCareer(fixture, setup = '') {
  const game = loadGame({ quiet: true, historical: false });
  game.run(`S=fresh();init();S.fixture=${fixture};S.matchSalt=73;S.matchDurationMinutes=3;${setup}`);
  return game;
}

function complete(game) {
  game.run(`(()=>{let guard=0;while(!M.finished&&guard++<200){
    if(M.reason==='half')startSecondHalf();
    if(M.requiredSubstitution){const bench=eligibleSubstitutes()[0];if(bench)queueExperimentalSubstitution({outId:M.requiredSubstitution.playerId,inId:bench.id});}
    if(M.pause&&M.reason!=='half')resumeLive();
    advanceExperimentalSeconds(60);
  }if(!M.finished)throw new Error('Current match did not finish');})()`);
}

for (const fixture of [0, 5, 11, 22]) {
  test(`current V2 career ledger reflects real goals, cards and minutes, fixture ${fixture}`, () => {
    const game = currentCareer(fixture);
    const before = game.json(SEASON);
    game.run('startMatch()'); complete(game);
    const after = game.json(SEASON), events = game.json('M.simulation.events'), stats = game.json('M.playerStats');
    for (const [id, row] of Object.entries(after)) {
      const byPlayer = events.filter(event => event.fromId === Number(id));
      assert.equal(row.goals - before[id].goals, byPlayer.filter(event => event.type === 'goal' && event.teamId === 'user').length);
      assert.equal(row.yellow - before[id].yellow, byPlayer.filter(event => event.type === 'yellow').length);
      assert.equal(row.red - before[id].red, byPlayer.filter(event => event.type === 'red').length);
      assert.equal(row.minutes - before[id].minutes, stats[id]?.minutes ?? 0);
    }
  });
}

test('current V2 debut is recorded once and adds morale on the first played minute', () => {
  const game = currentCareer(0);
  const id = game.run('S.xi[3]');
  game.run(`Object.assign(S.players.find(p=>p.id===${id}),{debutDone:false,morale:60});startMatch();advanceExperimentalSeconds(3)`);
  assert.equal(game.run(`S.players.find(p=>p.id===${id}).debutDone`), true);
  assert.equal(game.run(`S.players.find(p=>p.id===${id}).morale`), 65);
  complete(game);
  assert.equal(game.run(`M.events.filter(e=>e.type==='debut'&&e.playerId===${id}).length`), 1);
});

test('disconnecting career hooks does not stop the current V2 match but prevents season changes', () => {
  const game = currentCareer(0, 'HOOKS.matchEvent.length=0;HOOKS.minutePlayed.length=0');
  const before = game.json(SEASON);
  game.run('startMatch()'); complete(game);
  assert.ok(game.run('M.simulation.events.some(e=>e.type==="pass")'));
  assert.deepEqual(game.json(SEASON), before);
});

test('second-season V2 match writes actual assists and a compact match archive after reopening', () => {
  const game = currentCareer(0);
  game.run(require('./support/career-sim.cjs').FAST);
  game.run("fastSeason();autoSeasonEnd();choose('calm');save()");
  const reopened = loadGame({ quiet: true, historical: false, storage: game.storage });
  assert.equal(reopened.run('S.seasonIndex'), 1);
  reopened.run('S.event=null;S.day=4;nextEvent();S.matchDurationMinutes=3;S.matchSalt=31337;startMatch()');
  complete(reopened);
  const realAssists = reopened.run('M.simulation.events.filter(e=>e.type==="goal"&&e.teamId==="user"&&e.assistId!=null).length');
  reopened.run('finishMatch()');
  const result = reopened.json('S.results.at(-1)');
  assert.equal(result.season, 1);
  assert.equal(Object.values(result.assists ?? {}).reduce((a,b)=>a+b,0), realAssists);
  assert.ok(result.matchSummary.events.length > 0);
  assert.equal(reopened.run('S.fixture'), 1);
  assert.equal(reopened.run('S.leagueSchedule[0].every(g=>g.played)'), true);
  assert.ok(reopened.run('JSON.stringify(S).length') < 2.5e6);
});
