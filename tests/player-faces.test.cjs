/* A player's face (player.face, core/players/player-faces.js): he gets it once, when he first appears, nobody else has
   it, and he wears it in his portraits and in every match for the rest of his career. */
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

const PEOPLE = '[...S.players,...S.v6.transferPool,...S.v6.academy,...Object.values(S.opponentSquads).flat()]';
const everyone = g => g.json(`${PEOPLE}.map(({name,age,face})=>({name,age,face}))`);
const facesOf = (g, list) => g.json(`${list}.map(p=>p.face)`);
const repeats = faces => faces.length - new Set(faces).size;
const isFace = face => typeof face === 'string' && face.length === 65;
// what is seen of a face today, whatever its owner's age was when he got it
const seen = (g, face, age) => g.json(`(({looks,since,balding,greying,...look})=>look)(lookOf(${JSON.stringify(age ? `${face}@${age}` : face)}))`);

test('a new career: every starting player has his own ready-made face, and it looks as it was made to look', () => {
  const g = harness(), players = g.json('S.players'), starters = g.json('STARTING_SQUAD.players');
  assert.equal(repeats(players.map(p => p.face)), 0);
  for (const [at, { name, age, face }] of players.entries()) {
    assert.ok(isFace(face), name);
    assert.deepEqual(seen(g, face, age), seen(g, starters[at].face), name);
  }
  assert.equal(starters.find(p => p.name === 'Burak').face, 0, 'Burak keeps the approved head');
});

test('nobody in a career has the face of somebody else', () => {
  const g = harness(), faces = everyone(g).map(p => p.face);
  assert.ok(faces.length > 380 && faces.every(isFace));
  assert.equal(repeats(faces), 0);
});

test('a face suits the name it was given to', () => {
  const g = harness(), { names } = g.json('PLAYER_FACES');
  const looks = g.json(`${PEOPLE}.map(({name,face})=>({name,...lookOf(face)}))`);
  for (const { name, african, tone } of looks) {
    const westAfrican = names.westAfrica.some(part => name.split(' ').includes(part));
    if (westAfrican) assert.ok(african > .6 && tone > .6, `${name}: ${african}, ${tone}`);
    else if (!names.abroad.some(part => name.split(' ').includes(part))) assert.ok(african < .35 && tone < .65, `${name}: ${african}, ${tone}`);
  }
});

test('a heavier man has a fuller face', () => {
  const g = harness(), face = weight => g.api.lookOf(g.api.makeFace({ origin: 'anatolia', age: 25, seed: 5, body: { height: 180, weight } })).heaviness;
  assert.ok(face(92) > face(75) && face(75) > face(62));
});

// how alike the two most alike of these people are: below 1.5 one would take them for brothers
const closest = (g, list) => g.run(`(()=>{const all=${list}.map(p=>p.face);let least=9;all.forEach((face,at)=>all.slice(0,at).forEach(other=>{least=Math.min(least,unlikeness(face,other))}));return least})()`);

test('no two players of a team look alike', () => {
  const g = harness();
  for (const club of g.json('Object.keys(S.opponentSquads)')) assert.ok(closest(g, `S.opponentSquads[${JSON.stringify(club)}]`) > 1.9, club);
  assert.ok(closest(g, 'S.players') > 1.6, 'our own squad');
});

test('nobody on the transfer list or in the academy looks like one of ours', () => {
  const g = harness();
  assert.ok(closest(g, '[...S.players,...S.v6.academy]') > 1.6);
  assert.ok(closest(g, '[...S.players,...S.v6.transferPool]') > 1.5);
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
  assert.ok(g.json('S.v6.academy').every(a => isFace(a.face)), 'the ones who took their place have faces too');
});

test('a wonderkid looks the same on the transfer list and at his club', () => {
  const g = harness();
  g.run('ensureSeasonWonder();revealWonderkid({seed:77,ours:false});revealWonderkid({seed:78,ours:true})');
  const kid = g.json('S.v795.wonderkids[0]');
  const at = `S.opponentSquads[${JSON.stringify(kid.club)}].find(p=>p.id===${JSON.stringify(kid.squadId)}).face`;
  assert.ok(isFace(g.run(at)));
  assert.equal(g.run(`S.v6.transferPool.find(x=>x.id===${JSON.stringify(kid.poolId)}).face`), g.run(at));
  assert.ok(isFace(g.run('S.v6.academy[0].face')));
});

const listsOf = state => [state.players, state.v6.transferPool, state.v6.academy, ...Object.values(state.opponentSquads)];
const reopened = state => harness(new Map([['msv4', JSON.stringify(state)]]));

test('a career saved before faces: everyone gets one, the same one every time it is opened', () => {
  const g = harness(), state = JSON.parse(g.storage.get('msv4'));
  state.schemaVersion = 15;
  for (const list of listsOf(state)) for (const p of list) delete p.face;
  state.players.push({ ...state.players[3], id: 40, name: 'Demir Koç', number: 40 });
  const once = reopened(state), again = reopened(state);
  assert.deepEqual(everyone(once), everyone(again));
  assert.ok(everyone(once).every(p => isFace(p.face)));
  assert.deepEqual(facesOf(once, 'S.players').slice(0, 16), facesOf(g, 'S.players'), 'the starting players get their own');
  assert.equal(repeats(facesOf(once, 'S.players')), 0, 'and the newcomer one nobody wears');
});

test('a career whose players shared 48 faces: ours look as they did, whoever looked like somebody else gets his own', () => {
  const g = harness(), state = JSON.parse(g.storage.get('msv4')), starters = g.json('STARTING_SQUAD.players');
  state.schemaVersion = 17;
  let next = 0;
  for (const list of listsOf(state)) for (const p of list) p.face = next++ % 48;
  starters.forEach(({ face }, at) => { state.players[at].face = face; });
  const [club] = Object.keys(state.opponentSquads), [first, second] = state.opponentSquads[club], unworn = 47;
  assert.ok(!starters.some(({ face }) => face === unworn));
  Object.assign(first, { face: unworn });
  Object.assign(second, { face: unworn });
  const now = reopened(state), everyoneNow = everyone(now).map(p => p.face);
  assert.equal(now.run('S.schemaVersion'), now.run('SAVE_SCHEMA'));
  now.json('S.players').forEach(({ name, face, age }, at) => assert.deepEqual(seen(now, face, age), seen(now, starters[at].face), name));
  const [kept, changed] = now.json(`S.opponentSquads[${JSON.stringify(club)}]`);
  assert.deepEqual(seen(now, kept.face, kept.age), seen(now, unworn), 'the first to wear a face keeps it');
  assert.notDeepEqual(seen(now, changed.face, changed.age), seen(now, unworn));
  assert.ok(everyoneNow.every(isFace));
  assert.equal(repeats(everyoneNow), 0);
});

test('faces survive the summers: nobody changes, every newcomer has one', () => {
  const g = harness();
  for (let season = 0; season < 2; season++) {
    const before = new Map(g.json('S.players').map(p => [p.id, p.face]));
    g.run('fastSeason();autoSeasonEnd()');
    for (const p of g.json('S.players')) if (before.has(p.id)) assert.equal(p.face, before.get(p.id), p.name);
    const people = everyone(g), wearer = new Map(people.map(p => [p.face, p.name]));
    assert.ok(people.every(p => isFace(p.face)));
    // someone we let go is both in our records and on the transfer list
    for (const { name, face } of people) assert.equal(wearer.get(face), name, 'two people with one face are the same man');
  }
});

function match() {
  const g = harness();
  g.run('startMatch()');
  return g;
}

test('both teams wear their career faces in the match, a substitute too', () => {
  const g = match();
  const shown = () => g.json('M.simulation.teams.flatMap(t=>t.players.map(p=>[p.id,matchFace(M,{id:p.id,teamId:t.id}),faceOf(experimentalSourcePlayer(p.id))]))');
  assert.equal(shown().length, 22);
  for (const [id, face, own] of shown()) assert.equal(face, own, String(id));
  g.run('setSubOut(9)');
  assert.equal(g.api.doSub(14), true);
  assert.equal(g.run('matchFace(M,{id:14,teamId:"user"})'), g.run('faceOf(playerById(14))'));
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
  assert.equal(faces.size, 40);
});
