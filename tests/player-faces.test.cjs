/* A player's face (player.face, core/players/player-faces.js): he gets it once, when he first appears, and wears it
   in his portraits and in every match for the rest of his career. */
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

const everyone = g => g.json('[...S.players,...S.v6.transferPool,...S.v6.academy,...Object.values(S.opponentSquads).flat()].map(({name,age,face})=>({name,age,face}))');
const facesOf = (g, list) => g.json(`${list}.map(p=>p.face)`);
const repeats = faces => faces.length - new Set(faces).size;

test('a new career: every starting player has a face of his own', () => {
  const g = harness(), faces = facesOf(g, 'S.players');
  assert.deepEqual(faces, facesOf(g, 'STARTING_SQUAD.players'));
  assert.equal(repeats(faces), 0);
  assert.equal(g.run('S.players.find(p=>p.name==="Burak").face'), 0, 'Burak keeps the approved head');
});

test('every face suits the name and the age it was given to', () => {
  const g = harness(), { faces, names } = g.json('PLAYER_FACES');
  for (const { name, age, face } of everyone(g)) {
    const look = faces[face];
    assert.ok(look, `${name} has a face: ${face}`);
    if (face === g.run('S.players.find(p=>p.name==="Burak").face')) { assert.equal(name, 'Burak', 'nobody else wears his face'); continue; }
    assert.ok(age >= look.ages[0], `${name} (${age}) is old enough for face ${face}`);
    const westAfrican = names.westAfrica.some(part => name.split(' ').includes(part));
    assert.equal(look.origins.includes('westAfrica'), westAfrican, `${name}: face ${face}`);
  }
});

test('no two players of a league club look alike', () => {
  const g = harness();
  for (const club of g.json('Object.keys(S.opponentSquads)')) assert.equal(repeats(facesOf(g, `S.opponentSquads[${JSON.stringify(club)}]`)), 0, club);
});

test('the transfer list shares the faces out and mostly spares the ones our own squad wears', () => {
  const g = harness(), market = facesOf(g, 'S.v6.transferPool'), ours = new Set(facesOf(g, 'S.players'));
  const worn = new Map();
  for (const face of market) worn.set(face, (worn.get(face) ?? 0) + 1);
  assert.ok(worn.size >= 30, `${worn.size} different faces on the list`);
  assert.ok(market.filter(face => ours.has(face)).length < market.length / 5, 'a signing rarely looks like a team-mate');
});

test('a signing keeps the face he was seen with on the transfer list', () => {
  const g = harness();
  g.run('S.budget=9e8');
  const { id, face } = g.json('S.v6.transferPool.find(x=>!x.star&&!starSceneQualifies(x))');
  g.run(`signTransfer(${JSON.stringify(id)},1000000)`);
  assert.equal(g.run('S.players.at(-1).face'), face);
});

test('an academy player keeps his face when he joins the squad, whoever promotes him', () => {
  const g = harness(), [first, second] = g.json('S.v6.academy');
  g.run(`promoteAcademyPlayer(${JSON.stringify(first.id)},'warm')`);
  assert.equal(g.run('S.players.at(-1).face'), first.face);
  g.run(`seasonPromoteQuiet(S.v6.academy.find(a=>a.id===${JSON.stringify(second.id)}))`);
  assert.equal(g.run('S.players.at(-1).face'), second.face);
  assert.ok(g.json('S.v6.academy').every(a => Number.isInteger(a.face)), 'the ones who took their place have faces too');
});

test('a wonderkid looks the same on the transfer list and at his club', () => {
  const g = harness();
  g.run('ensureSeasonWonder();revealWonderkid({seed:77,ours:false});revealWonderkid({seed:78,ours:true})');
  const kid = g.json('S.v795.wonderkids[0]');
  const at = `S.opponentSquads[${JSON.stringify(kid.club)}].find(p=>p.id===${JSON.stringify(kid.squadId)}).face`;
  assert.ok(Number.isInteger(g.run(at)));
  assert.equal(g.run(`S.v6.transferPool.find(x=>x.id===${JSON.stringify(kid.poolId)}).face`), g.run(at));
  assert.ok(Number.isInteger(g.run('S.v6.academy[0].face')));
});

test('a career saved before faces: everyone gets one, the same one every time it is opened', () => {
  const g = harness(), state = JSON.parse(g.storage.get('msv4'));
  state.schemaVersion = 15;
  for (const list of [state.players, state.v6.transferPool, state.v6.academy, ...Object.values(state.opponentSquads)]) for (const p of list) delete p.face;
  state.players.push({ ...state.players[3], id: 40, name: 'Demir Koç', number: 40 });
  const open = () => harness(new Map([['msv4', JSON.stringify(state)]]));
  const once = open(), again = open();
  assert.deepEqual(everyone(once), everyone(again));
  assert.ok(everyone(once).every(p => Number.isInteger(p.face)));
  assert.deepEqual(facesOf(once, 'S.players').slice(0, 16), facesOf(once, 'STARTING_SQUAD.players'), 'the starting players get their own');
  assert.equal(repeats(facesOf(once, 'S.players')), 0, 'and the newcomer one nobody wears');
});

test('faces survive the summers: nobody changes, every newcomer has one', () => {
  const g = harness();
  for (let season = 0; season < 2; season++) {
    const before = new Map(g.json('S.players').map(p => [p.id, p.face]));
    g.run('fastSeason();autoSeasonEnd()');
    for (const p of g.json('S.players')) if (before.has(p.id)) assert.equal(p.face, before.get(p.id), p.name);
    assert.ok(everyone(g).every(p => Number.isInteger(p.face)));
  }
});

function match() {
  const g = harness();
  g.run('startMatch()');
  return g;
}

test('both teams wear their career faces in the match, a substitute too', () => {
  const g = match();
  const shown = () => g.json('M.simulation.teams.flatMap(t=>t.players.map(p=>[p.id,matchFace(M,{id:p.id,teamId:t.id}),experimentalSourcePlayer(p.id).face]))');
  assert.equal(shown().length, 22);
  for (const [id, face, own] of shown()) assert.equal(face, own, String(id));
  g.run('setSubOut(9)');
  assert.equal(g.api.doSub(14), true);
  assert.equal(g.run('matchFace(M,{id:14,teamId:"user"})'), g.run('playerById(14).face'));
});

test('a match under way from before faces finds them by its players', () => {
  const g = match(), faces = g.json('M.simulationFaces');
  g.run('delete M.simulationFaces');
  for (const [id, face] of Object.entries(faces)) {
    const [key, teamId] = /^o/.test(id) ? [id, 'opponent'] : [Number(id), 'user'];
    assert.equal(g.api.matchFace(g.api.M, { id: key, teamId }), face, id);
  }
});

test('someone the career does not know still has one steady face', () => {
  const g = harness(), stranger = { id: 'st1', name: 'Rakip' };
  assert.equal(g.api.faceOf(stranger), g.api.faceOf({ ...stranger }));
  const faces = new Set(Array.from({ length: 40 }, (_, id) => g.api.faceOf({ id, name: `Player ${id}` })));
  assert.ok(faces.size >= 15, `${faces.size} different faces`);
  assert.ok(!faces.has(0), "never Burak's");
});
