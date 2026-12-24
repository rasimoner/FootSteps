/* The player editor under the settings (src/modes/manager/player-editor): any player of the career can be set as the
   user likes, and a new one can be made and given to a club. Nothing changes until it is saved; what is saved is what
   the career, the screens and the next match show. */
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

const rivalClub = g => g.run('OPP[0][0]');
const squadOf = (g, club) => g.json(`S.opponentSquads[${JSON.stringify(club)}]`);
const set = (g, field, value) => g.click('setPlayerField', { field, value: undefined }, { value: String(value) });
const choose = (g, field, value) => g.click('setPlayerField', { field, value });
const CHIPS = ['pos', 'build', 'face', 'type', 'hair', 'hairColor', 'beard', 'browShape', 'eyes'];
// goes through the tabs as a user does: { who: { name, age, … }, face: { … }, body: { … }, skills: { … } }
function fill(g, tabs) {
  for (const [tab, fields] of Object.entries(tabs)) {
    g.click('editorTab', { tab });
    for (const [field, value] of Object.entries(fields)) (CHIPS.includes(field) ? choose : set)(g, field, value);
  }
}
function open(g, id) {
  g.run('showSettings()');
  g.click('openPlayerList');
  g.run(`runAction('editPlayer',{dataset:{id:${JSON.stringify(String(id))}}})`);
}
const saved = g => harness(new Map([['msv4', g.storage.get('msv4')]]));

test('the settings lead to every club’s players, the transfer list and the academy', () => {
  const g = harness();
  g.run('showSettings()');
  g.click('openPlayerList');
  assert.equal(g.actionsOn(g.html()).filter(a => a.action === 'editPlayer').length, 16, 'our squad first');
  for (const club of g.json('allTeams()')) assert.ok(g.html().includes(`>${club}</option>`), club);
  const rival = rivalClub(g);
  g.click('editorPlace', {}, { value: rival });
  assert.ok(squadOf(g, rival).every(p => g.html().includes(`data-id="${p.id}"`)));
  g.click('editorPlace', {}, { value: 'market' });
  assert.equal(g.actionsOn(g.html()).filter(a => a.action === 'editPlayer').length, g.run('S.v6.transferPool.length'));
  g.click('editorPlace', {}, { value: 'academy' });
  assert.equal(g.actionsOn(g.html()).filter(a => a.action === 'editPlayer').length, 5);
});

test('a name is found anywhere, typed without its Turkish letters', () => {
  const g = harness(), rival = rivalClub(g);
  g.run(`S.opponentSquads[${JSON.stringify(rival)}][4].name="Çağrı Işık"`);
  g.run('showSettings()');
  g.click('openPlayerList');
  g.click('editorQuery', {}, { value: 'cagri is' });
  const rows = g.actionsOn(g.html()).filter(a => a.action === 'editPlayer');
  assert.equal(rows.length, 1);
  assert.ok(g.html().includes('Çağrı Işık') && g.html().includes(rival), 'with his club');
  g.click('editorQuery', {}, { value: 'xyzq' });
  assert.match(g.html(), /Bu isimde bir oyuncu yok/);
});

test('one of ours: what is set is saved, and still there when the career is opened again', () => {
  const g = harness(), xi = g.json('S.xi'), before = g.json('readRecipe(S.players[12].face)');
  open(g, 12);
  fill(g, { who: { name: '  Kwame   Mensah ', age: 23, pos: 'RW', second: 'ST', number: 9 }, face: { hair: 'buzz', beard: 'goatee' }, body: { height: 193, weight: 88, build: 'strong' }, skills: { overall: 85, potential: 91, pace: 97 } });
  assert.deepEqual(g.json('[S.players[12].name,S.players[12].overall]'), ['Mensah', 74], 'nothing is his until it is saved');
  g.click('saveEditedPlayer');
  for (const career of [g, saved(g)]) {
    const p = career.json('S.players[12]');
    assert.deepEqual([p.id, p.name, p.age, p.pos, p.number, p.potential, p.pace], [12, 'Kwame Mensah', 23, 'RW/ST', 9, 91, 97]);
    assert.deepEqual(career.json('readRecipe(S.players[12].face)'), { ...before, hair: 'buzz', beard: 'goatee' });
    assert.deepEqual(p.body, { height: 193, weight: 88, build: 'strong' });
    assert.ok(p.overall >= 85 && p.overall <= 87, `${p.overall}`);
    assert.equal(p.value, p.overall ** 2 * 1200);
    assert.deepEqual(career.json('S.xi'), xi, 'he keeps his place');
  }
  assert.match(g.html(), /Kwame Mensah kaydedildi/);
  g.run('showPlayerProfile(12)');
  assert.match(g.html(), /Kwame Mensah/);
  assert.match(g.html(), /1,93 m • 88 kg • Kaslı/);
});

test('a player opened and saved without a change stays exactly the same', () => {
  const g = harness();
  for (const id of [6, 14, g.run('S.opponentSquads[OPP[2][0]][9].id'), g.run('S.v6.transferPool[5].id')]) {
    const at = `findPlayer(${JSON.stringify(id)}).player`, before = g.json(at);
    open(g, id);
    g.click('saveEditedPlayer');
    const now = g.json(at);
    if (before.number != null) assert.equal(now.number, before.number);
    const compared = player => ({ ...player, profile: null, number: null, handmade: null });
    assert.deepEqual(compared(now), compared(before), String(id));
  }
});

test('the man shown beside the form is dressed as the match dresses him', () => {
  const g = harness();
  g.run('startMatch()');
  const inMatch = g.json(`M.simulation.teams.flatMap(({id:teamId,players})=>players.map(({id,number})=>{
    const player=experimentalSourcePlayer(id),slot=player.pos==='GK'?'GK':'ST',club=teamId==='user'?managedClubName():userOpponent()[0];
    const shown=describeCareerActor({id,teamId,number,slot},M,careerSceneClubs(M)),place=club;
    const {key,face,name,kit,keeper,stature}=lookInMatch({...player,id,number,place});
    return [{key,face,name,kit,keeper,stature},{key:shown.key.replace(/^opponent:.*/,'opponent:'+id),face:shown.wornFace,name:shown.name,kit:shown.kit,keeper:shown.keeper,stature:shown.stature}];}))`);
  assert.equal(inMatch.length, 22);
  for (const [editor, match] of inMatch) assert.deepEqual(editor, match);
});

const offered = g => [...g.html().matchAll(/data-field="face" data-value="([^"]+)"/g)].map(([, face]) => face);
const pressed = (g, field) => new RegExp(`aria-pressed=true data-action="setPlayerField" data-field="${field}" data-value="([^"]+)"`).exec(g.html())?.[1];

test('faces are offered that suit his name, his own first, and others when none of them is right', () => {
  const g = harness();
  open(g, 7);
  g.click('editorTab', { tab: 'face' });
  const faces = offered(g), own = g.run('S.players[7].face');
  assert.equal(faces.length, 8);
  assert.equal(new Set(faces).size, 8);
  assert.equal(faces[0], own);
  assert.equal(pressed(g, 'face'), own);
  assert.ok(faces.every(face => g.api.lookOf(face).african < .35));
  choose(g, 'face', faces[3]);
  assert.deepEqual(offered(g), faces, 'choosing one leaves the others where they are');
  assert.equal(pressed(g, 'face'), faces[3]);
  g.click('otherFaces');
  const others = offered(g);
  assert.equal(others[0], faces[3], 'the chosen one stays in sight');
  assert.ok(others.slice(1).every(face => !faces.includes(face)));
  g.click('saveEditedPlayer');
  assert.equal(g.run('S.players[7].face'), faces[3]);
});

test('every part of a face can be set by itself, and only that changes', () => {
  const g = harness(), before = g.json('readRecipe(S.players[2].face)');
  open(g, 2);
  const wanted = { hair: 'sweptBack', hairColor: 'red', beard: 'full', browShape: 'thick', eyes: 'blue' };
  fill(g, { face: wanted });
  for (const [field, value] of Object.entries(wanted)) assert.equal(pressed(g, field), value);
  fill(g, { face: { noseWidth: 80, tone: 10 } });
  g.click('saveEditedPlayer');
  const now = g.json('readRecipe(S.players[2].face)');
  assert.deepEqual({ ...now, noseWidth: 0, tone: 0 }, { ...before, ...wanted, noseWidth: 0, tone: 0 });
  assert.ok(now.noseWidth > .6 && now.tone < .12);
  assert.ok(g.html().includes(`face="${now && g.run('S.players[2].face')}@25"`), 'his portrait in the list has it already');
});

test('leaving without saving changes nothing', () => {
  const g = harness(), before = g.run('JSON.stringify(S)');
  open(g, 9);
  fill(g, { who: { name: 'Başkası' } });
  g.click('leaveEditor');
  assert.equal(g.confirms.length, 1, 'asked first');
  assert.equal(g.run('JSON.stringify(S)'), before);
  open(g, 9);
  g.click('leaveEditor');
  assert.equal(g.confirms.length, 1, 'nothing to ask when nothing was set');
});

test('a league club’s player: his club plays him where he now belongs, everyone keeps his number', () => {
  const g = harness(), club = rivalClub(g), before = squadOf(g, club), bench = before[13];
  open(g, bench.id);
  fill(g, { who: { pos: 'ST' }, skills: { overall: 90 } });
  g.click('saveEditedPlayer');
  const after = squadOf(g, club);
  assert.equal(after.length, before.length);
  assert.equal(after[10].id, bench.id, 'he leads the attack');
  assert.equal(after[10].position, 'ST');
  assert.equal(after[10].overall, 90);
  before.forEach((player, place) => assert.equal(after.find(p => p.id === player.id).number, place + 1, player.name));
});

test('a man set by hand is not sold or replaced in the summer', () => {
  const g = harness(), club = rivalClub(g), [, , , , , , , , , , star] = squadOf(g, club);
  open(g, star.id);
  fill(g, { who: { age: 22 }, skills: { overall: 95 } });
  g.click('saveEditedPlayer');
  g.run('fastSeason();autoSeasonEnd();fastSeason();autoSeasonEnd()');
  const kept = squadOf(g, club).find(p => p.id === star.id);
  assert.ok(kept, 'still there two years later');
  assert.equal(kept.age, 24);
  assert.ok(kept.overall >= 94, `${kept.overall}`);
});

test('a wonderkid for sale is changed at his club and on the list at once', () => {
  const g = harness();
  g.run('ensureSeasonWonder();revealWonderkid({seed:77,ours:false})');
  const kid = g.json('S.v795.wonderkids[0]');
  open(g, kid.squadId);
  fill(g, { who: { name: 'Altın Çocuk', pos: 'CM' }, face: { hair: 'mohawk' } });
  g.click('saveEditedPlayer');
  const offer = g.json(`S.v6.transferPool.find(x=>x.id===${JSON.stringify(kid.poolId)})`);
  assert.deepEqual([offer.name, offer.pos, g.api.lookOf(offer.face).hair], ['Altın Çocuk', 'CM', 'mohawk']);
  g.run('showAcademy()');
  assert.match(g.html(), /Altın Çocuk/);
  g.run('S.budget=9e8');
  g.run(`signTransfer(${JSON.stringify(kid.poolId)},1000000)`);
  assert.equal(g.run('S.players.at(-1).name'), 'Altın Çocuk');
});

test('someone on the transfer list costs what he is now worth', () => {
  const g = harness(), { id, price } = g.json('S.v6.transferPool.find(x=>x.overall<65)');
  open(g, id);
  fill(g, { skills: { overall: 88, potential: 93 } });
  g.click('saveEditedPlayer');
  const offer = g.json(`S.v6.transferPool.find(x=>x.id===${JSON.stringify(id)})`);
  assert.ok(offer.price > 5 * price, `${price} → ${offer.price}`);
  assert.equal(offer.star, true);
  open(g, id);
  fill(g, { who: { name: 'Yeni Ad' } });
  g.click('saveEditedPlayer');
  assert.equal(g.run(`S.v6.transferPool.find(x=>x.id===${JSON.stringify(id)}).price`), offer.price, 'a new name costs nothing');
});

test('a prospect joins the squad as he was set, and no new report replaces him', () => {
  const g = harness(), { id } = g.json('S.v6.academy[2]');
  open(g, id);
  fill(g, { who: { name: 'Efe Doğan', pos: 'CAM' }, body: { height: 171 }, skills: { overall: 66, dribbling: 88 } });
  g.click('saveEditedPlayer');
  const watched = g.json(`academyRecord(S.v6.academy.find(a=>a.id===${JSON.stringify(id)}))`);
  assert.equal(watched.dribbling, 88);
  g.run('refreshAcademy()');
  g.run(`promoteAcademyPlayer(${JSON.stringify(id)},'warm')`);
  const p = g.json('S.players.at(-1)');
  assert.deepEqual([p.name, p.pos, p.dribbling, p.overall, p.body.height], ['Efe Doğan', 'CAM', 88, watched.overall, 171]);
});

test('a new player for our club: he has all a team-mate has and can start the next match', () => {
  const g = harness();
  g.run('showSettings()');
  g.click('newPlayer');
  assert.match(g.html(), /YENİ OYUNCU/);
  fill(g, { who: { name: 'Rasim Usta', pos: 'ST', number: 99 }, face: { hair: 'afro' }, skills: { overall: 92 } });
  g.click('saveEditedPlayer');
  assert.match(g.html(), /Rasim Usta artık Anadolu Hisarı kadrosunda/);
  const p = g.json('S.players.at(-1)');
  assert.deepEqual([p.id, p.name, p.pos, p.number, g.api.lookOf(p.face).hair, p.overall, p.handmade], [16, 'Rasim Usta', 'ST', 99, 'afro', 92, 'created']);
  assert.equal(p.wage, g.run('baseWage(92)'));
  g.run('S.xi[S.xi.indexOf(12)]=16;S.positions[16]=[50,13];delete S.positions[12];save();startMatch()');
  assert.equal(g.run('M.simulationNames[16]'), 'Rasim Usta');
  assert.equal(g.run('matchFace(M,{id:16,teamId:"user"})'), g.run('faceOf(playerById(16))'));
});

test('a new player for a league club plays against us, and stays when the career is opened again', () => {
  const g = harness(), club = g.run('currentOpponent()[0]');
  g.run('showSettings()');
  g.click('newPlayer');
  fill(g, { who: { place: club, name: 'Dev Forvet', pos: 'ST' }, skills: { overall: 94 } });
  g.click('saveEditedPlayer');
  const player = squadOf(g, club).find(p => p.name === 'Dev Forvet');
  assert.equal(squadOf(g, club).length, 17);
  assert.equal(new Set(squadOf(g, club).map(p => p.number)).size, 17, 'a number of his own');
  const again = saved(g);
  again.run('startMatch()');
  assert.ok(Object.values(again.json('M.simulationNames')).includes('Dev Forvet'));
  assert.equal(again.run('M.simulation.teams.find(t=>t.id==="opponent").players.find(p=>p.slot==="ST"||p.slot==="LST"||p.slot==="RST").attributes.finishing'), player.finishing);
});

test('changing his club finds him a free number there', () => {
  const g = harness();
  g.run('showSettings()');
  g.click('newPlayer');
  fill(g, { who: { number: 17, place: rivalClub(g) } });
  assert.match(g.html(), /<span class=shirtno>17<\/span>/, 'free there as well');
  fill(g, { who: { place: g.run('managedClubName()'), number: 20 } });
  g.run(`numberSquadKeepingShown(S.opponentSquads[${JSON.stringify(rivalClub(g))}]);S.opponentSquads[${JSON.stringify(rivalClub(g))}][3].number=20`);
  fill(g, { who: { place: rivalClub(g) } });
  assert.doesNotMatch(g.html(), /<span class=shirtno>20<\/span>/);
});

test('only a player made here can be deleted, and he leaves no gap', () => {
  const g = harness();
  open(g, 12);
  assert.equal(g.actionsOn(g.html()).some(a => a.action === 'deletePlayer'), false);
  g.run('showSettings()');
  g.click('newPlayer');
  fill(g, { who: { name: 'Geçici' } });
  g.click('saveEditedPlayer');
  g.run('S.xi[S.xi.indexOf(12)]=16;S.positions[16]=S.positions[12];delete S.positions[12];save()');
  open(g, 16);
  g.click('deletePlayer');
  assert.equal(g.run('findPlayer(16)'), null);
  assert.equal(g.run('S.xi.length'), 11);
  assert.equal(g.json('S.xi').includes(16), false);
  assert.equal(g.run('S.xi.every(id=>S.positions[id])'), true);
});

test('a player made for a league club can be deleted there too', () => {
  const g = harness(), club = rivalClub(g), before = squadOf(g, club).map(p => p.id);
  g.run('showSettings()');
  g.click('newPlayer');
  fill(g, { who: { place: club } });
  g.click('saveEditedPlayer');
  const made = squadOf(g, club).find(p => p.handmade === 'created');
  open(g, made.id);
  g.click('deletePlayer');
  assert.deepEqual(squadOf(g, club).map(p => p.id).sort(), [...before].sort());
});

test('a player needs a name, and a club its goalkeeper', () => {
  const g = harness();
  open(g, 9);
  fill(g, { who: { name: ' <> ' } });
  g.click('saveEditedPlayer');
  assert.match(g.alerts.at(-1), /adı olmalı/);
  assert.equal(g.run('S.players[9].name'), 'Kerem');
  open(g, 0);
  fill(g, { who: { pos: 'CB' } });
  g.click('saveEditedPlayer');
  assert.match(g.alerts.at(-1), /kaleci/);
  assert.equal(g.run('S.players[0].pos'), 'GK');
});

test('a name cannot carry anything a saved career may not hold', async () => {
  const g = harness();
  open(g, 9);
  fill(g, { who: { name: '<img src=x onerror=alert(1)> Ömer N’Diaye-Işık "Can"' } });
  g.click('saveEditedPlayer');
  const name = g.run('S.players[9].name');
  assert.doesNotMatch(name, /[<>"=()]/);
  assert.ok(name.length <= g.run('PLAYER_EDITOR.nameLength'));
  open(g, 9);
  fill(g, { who: { name: 'Ömer N’Diaye-Işık' } });
  g.click('saveEditedPlayer');
  assert.equal(g.run('S.players[9].name'), 'Ömer N’Diaye-Işık');
  const backup = g.storage.get('msv4'), other = harness();
  other.ctx.__file = { size: backup.length, text: async () => backup };
  await other.run('importCareer(__file)');
  assert.deepEqual(other.alerts, []);
  assert.equal(other.run('S.players[9].name'), 'Ömer N’Diaye-Işık');
});

test('numbers out of reach are brought back, an emptied box changes nothing', () => {
  const g = harness();
  open(g, 9);
  fill(g, { who: { age: 99 } });
  assert.match(g.html(), / 40 yaş/);
  fill(g, { who: { age: '' } });
  assert.match(g.html(), / 40 yaş/);
  fill(g, { body: { height: 300 } });
  assert.match(g.html(), /2,06 m/);
  fill(g, { skills: { overall: 95, potential: 10 } });
  assert.match(g.html(), /OVR<\/dt><dd>95[^]*POT<\/dt><dd>95/);
});
