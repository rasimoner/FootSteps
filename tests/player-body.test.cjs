/* A player's body (player.body, core/players/player-body.js): height, weight and build. He gets it once, when he first
   appears, next to his face, and takes it with him wherever he plays. It is how he looks, not how good he is. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');
const { FAST } = require('./support/career-sim.cjs');

function harness(storage = new Map()) {
  const g = loadGame({ storage, quiet: true });
  g.run(FAST);
  if (!storage.size) g.run('S=fresh();S.matchSalt=424242;init();save()');
  return g;
}

const everyone = g => g.json('[...S.players,...S.v6.transferPool,...S.v6.academy,...Object.values(S.opponentSquads).flat()].map(p=>({name:p.name,age:p.age,pos:p.pos??p.position,overall:p.overall,body:p.body}))');
const mean = values => values.reduce((sum, value) => sum + value, 0) / values.length;
const spread = values => Math.sqrt(mean(values.map(value => (value - mean(values)) ** 2)));
// many grown men of one position and type, each somebody else
const crowd = (g, pos, extra = {}) => Array.from({ length: 1500 }, (_, id) => g.api.bodyOf({ id, name: `Oyuncu ${id}`, pos, age: 25, ...extra }));

test('a new career: everyone has a body, the starting squad its own', () => {
  const g = harness(), { height, weight } = g.json('PLAYER_BODIES.limits'), builds = g.json('PLAYER_BODIES.builds.map(b=>b.id)');
  for (const { name, body } of everyone(g)) {
    assert.ok(Number.isInteger(body.height) && body.height >= height[0] && body.height <= height[1], `${name}: ${body.height} cm`);
    assert.ok(Number.isInteger(body.weight) && body.weight >= weight[0] && body.weight <= weight[1], `${name}: ${body.weight} kg`);
    assert.ok(builds.includes(body.build), `${name}: ${body.build}`);
  }
  assert.deepEqual(g.json('S.players.map(p=>p.body)'), g.json('STARTING_SQUAD.players.map(p=>p.body)'));
});

test('each position is as tall and as heavy as it is in real squads', () => {
  const g = harness();
  for (const [group, pos] of Object.entries({ GK: 'GK', CB: 'CB', FB: 'LB', CM: 'CM', CAM: 'CAM', W: 'RW', ST: 'ST' })) {
    const usual = g.json(`PLAYER_BODIES.positions.${group}`), bodies = crowd(g, pos);
    assert.ok(Math.abs(mean(bodies.map(b => b.height)) - usual.height) < .5, `${group} height`);
    assert.ok(Math.abs(mean(bodies.map(b => b.weight)) - usual.weight) < 1.2, `${group} weight`);
    assert.ok(Math.abs(spread(bodies.map(b => b.height)) - usual.heightSpread) < .6, `${group}: some are short, some are tall`);
  }
});

test('a playing type leans the body without fixing it', () => {
  const g = harness(), { api } = g;
  const target = crowd(g, 'ST', { type: 'target' }), dribbler = crowd(g, 'ST', { type: 'dribbler' });
  assert.ok(mean(target.map(b => b.height)) - mean(dribbler.map(b => b.height)) >= 3);
  const muscular = bodies => bodies.filter(b => ['strong', 'broad'].includes(b.build)).length / bodies.length;
  assert.ok(muscular(target) > 2 * muscular(dribbler), `${muscular(target)} against ${muscular(dribbler)}`);
  assert.ok(Math.min(...target.map(b => b.height)) < mean(dribbler.map(b => b.height)), 'a short target man exists');
  assert.deepEqual(api.bodyOf({ id: 7, name: 'Bir', pos: 'ST', age: 25, profile: { type: 'target' } }), api.bodyOf({ id: 7, name: 'Bir', pos: 'ST', age: 25, type: 'target' }));
});

test('how good he is says nothing about his body', () => {
  const g = harness();
  assert.deepEqual(g.api.bodyOf({ id: 3, name: 'Bir', pos: 'CM', age: 25, overall: 50 }), g.api.bodyOf({ id: 3, name: 'Bir', pos: 'CM', age: 25, overall: 90 }));
});

test('a signing, a promoted youngster and a free agent keep their bodies', () => {
  const g = harness();
  g.run('S.budget=9e8');
  const offer = g.json('S.v6.transferPool.find(x=>!x.star&&!starSceneQualifies(x))'), [first, second] = g.json('S.v6.academy');
  g.run(`signTransfer(${JSON.stringify(offer.id)},1000000)`);
  assert.deepEqual(g.json('S.players.at(-1).body'), offer.body);
  g.run(`promoteAcademyPlayer(${JSON.stringify(first.id)},'warm')`);
  assert.deepEqual(g.json('S.players.at(-1).body'), first.body);
  g.run(`seasonPromoteQuiet(S.v6.academy.find(a=>a.id===${JSON.stringify(second.id)}))`);
  assert.deepEqual(g.json('S.players.at(-1).body'), second.body);
  assert.deepEqual(g.json('seasonFreeAgent(S.players.at(-1)).body'), second.body);
});

test('a wonderkid is one man: the same body at his club, on the transfer list and after a year', () => {
  const g = harness();
  g.run('ensureSeasonWonder();revealWonderkid({seed:77,ours:false})');
  const kid = g.json('S.v795.wonderkids[0]');
  const atClub = () => g.json(`S.opponentSquads[${JSON.stringify(kid.club)}].find(p=>p.id===${JSON.stringify(kid.squadId)}).body`);
  const onList = () => g.json(`S.v6.transferPool.find(x=>x.id===${JSON.stringify(kid.poolId)}).body`);
  const before = atClub();
  assert.deepEqual(onList(), before);
  g.run('fastSeason();autoSeasonEnd()');
  assert.deepEqual(onList(), atClub());
  assert.ok(atClub().weight > before.weight, 'a boy of sixteen or seventeen fills out');
});

test('a youngster grows into the man he will be, a grown man stays as he is', () => {
  const g = harness(), boy = { id: 5, name: 'Efe Kaya', pos: 'CB', age: 16 }, man = { ...boy, age: 25 };
  const adult = g.api.bodyOf(man);
  g.api.giveBody(boy);
  assert.ok(boy.body.weight < adult.weight - 5 && boy.body.height < adult.height);
  while (boy.age < 25) { boy.age++; g.api.growBody(boy); }
  assert.deepEqual({ ...boy.body }, { ...adult });
  g.api.giveBody(man);
  man.age++;
  g.api.growBody(man);
  assert.deepEqual({ ...man.body }, { ...adult });
});

test('bodies survive the summers: everyone has one and only the young change', () => {
  const g = harness(), before = new Map(g.json('S.players').map(p => [p.id, p]));
  g.run('fastSeason();autoSeasonEnd()');
  assert.ok(everyone(g).every(p => p.body?.height && p.body.weight && p.body.build));
  for (const p of g.json('S.players')) {
    const was = before.get(p.id);
    if (was?.age >= 21) assert.deepEqual(p.body, was.body, p.name);
  }
});

test('a career saved before bodies: everyone gets one, the same one every time it is opened', () => {
  const g = harness(), state = JSON.parse(g.storage.get('msv4'));
  state.schemaVersion = 16;
  for (const list of [state.players, state.v6.transferPool, state.v6.academy, ...Object.values(state.opponentSquads)]) for (const p of list) delete p.body;
  state.players.push({ ...state.players[3], id: 40, name: 'Demir Koç', number: 40 });
  const open = () => harness(new Map([['msv4', JSON.stringify(state)]]));
  const once = open(), again = open();
  assert.deepEqual(everyone(once), everyone(again));
  assert.ok(everyone(once).every(p => p.body));
  assert.deepEqual(once.json('S.players.map(p=>p.body)').slice(0, 16), g.json('STARTING_SQUAD.players.map(p=>p.body)'), 'the starting players get their own');
  assert.notDeepEqual(once.json('S.players.at(-1).body'), once.json('S.players[3].body'), 'the newcomer is somebody else');
});

test('both teams bring their career bodies into the match, a substitute too', () => {
  const g = harness();
  g.run('startMatch()');
  const shown = g.json('M.simulation.teams.flatMap(t=>t.players.map(p=>[p.id,matchBody(M,{id:p.id,teamId:t.id}),experimentalSourcePlayer(p.id).body]))');
  assert.equal(shown.length, 22);
  for (const [id, body, own] of shown) assert.deepEqual(body, own, String(id));
  g.run('setSubOut(9);doSub(14)');
  assert.deepEqual(g.json('M.simulationBodies[14]'), g.json('playerById(14).body'));
});

test('a match under way from before bodies finds them by its players', () => {
  const g = harness();
  g.run('startMatch()');
  const bodies = g.json('M.simulationBodies');
  g.run('delete M.simulationBodies');
  for (const [id, body] of Object.entries(bodies)) {
    const [key, teamId] = /^o/.test(id) ? [id, 'opponent'] : [Number(id), 'user'];
    assert.deepEqual(JSON.parse(JSON.stringify(g.api.matchBody(g.api.M, { id: key, teamId }))), body, id);
  }
});

test('a profile says how tall and heavy he is and how he is built', () => {
  const g = harness();
  g.run('S.players[12].body={height:188,weight:84,build:"strong"};showPlayerProfile(12)');
  assert.match(g.html(), /1,88 m[^<]*84 kg[^<]*Kaslı/);
  g.run('showMarketProfile(S.v6.transferPool[0].id)');
  assert.match(g.html(), /\d,\d\d m[^<]*\d+ kg/);
  g.run('showAcademyProfile(S.v6.academy[0].id)');
  assert.ok(g.html().includes(`${g.run('S.v6.academy[0].body.weight')} kg`), 'the report shows the boy himself');
});
