/* Player portraits (ui/player-portrait.js): the head a player wears in the match, in the shirt he wears there, on every
   screen that lists or shows players. The substitution screen shows them in their formation. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadGame, SRC } = require('./support/game.cjs');

const pictures = path.join(SRC, '../public/assets/portraits');

function career() {
  const g = loadGame({ quiet: true });
  g.run('S=fresh();S.matchSalt=424242;init();save();render()');
  return g;
}

// the faces on the screen, in the order they are drawn
const shownFaces = html => [...html.matchAll(/<face-picture face="([^"]+)">/g)].map(([, face]) => face);
const facesOf = (g, list) => g.json(`${list}.map(faceOf)`);
const portraits = html => [...html.matchAll(/<span class="portrait"[^>]*>/g)].map(([tag]) => tag);

test('every ready-made face has its picture, and the shirt all of its layers', () => {
  const g = career(), files = fs.readdirSync(pictures).sort();
  const faces = g.json('PLAYER_FACES.faces').map((_, face) => `face-${String(face).padStart(2, '0')}.webp`);
  assert.deepEqual(files, [...faces, 'head.webp', 'shirt-shade.webp', 'shirt-stripes.webp', 'shirt-trim.webp', 'shirt.webp'].sort());
});

test('the starting squad has its pictures from the start, and so has everyone on a device that cannot draw', () => {
  const g = career();
  g.json('S.players.map(faceOf)').forEach((face, at) => assert.equal(g.api.pictureAtHand(face), `assets/portraits/face-${String(g.json('STARTING_SQUAD.players')[at].face).padStart(2, '0')}.webp`));
  assert.equal(g.api.pictureAtHand(g.run('faceOf(S.v6.academy[0])')), null, 'somebody new has to be photographed first');
});

test('without a studio the ready-made face most like his stands in', async () => {
  const g = career(), face = g.api.wornFace(g.api.withFacePart({ face: 44, age: 26 }, 'noseWidth', 60), 26);
  assert.equal(await g.api.pictureOf(face), 'assets/portraits/face-44.webp');
});

test('the squad, the academy and the transfer list show everyone with his own face', () => {
  const g = career();
  g.run("goMain('squad')");
  assert.deepEqual(shownFaces(g.html()), facesOf(g, 'S.players'));
  g.run("goMain('academy')");
  assert.deepEqual(shownFaces(g.html()), facesOf(g, 'S.v6.academy'));
  g.run("showTransferList('GK')");
  const listed = [...g.html().matchAll(/data-action="showMarketProfile" data-id="(\w+)"/g)].map(([, id]) => id);
  assert.ok(listed.length > 5);
  assert.deepEqual(shownFaces(g.html()), listed.map(id => g.run(`faceOf(S.v6.transferPool.find(x=>x.id==='${id}'))`)));
});

test('a profile shows him large, whether he is ours, on the market or in the academy', () => {
  const g = career();
  for (const [open, player] of [['showPlayerProfile(9)', 'playerById(9)'], ['showMarketProfile(S.v6.transferPool[3].id)', 'S.v6.transferPool[3]'],
    ['showAcademyProfile(S.v6.academy[1].id)', 'S.v6.academy[1]']]) {
    g.run(open);
    assert.deepEqual(shownFaces(g.html()), [g.run(`faceOf(${player})`)], open);
    assert.match(portraits(g.html())[0], /data-size="lg"/);
  }
});

test('he wears the shirt of his club as in the match: ours plain, a rival striped, a keeper his own', () => {
  const g = career(), [first, second] = g.json('CLUBSTYLE[managedClubName()]'), keepers = g.json('SIM_VIEW_DATA.kits.keeperShirts');
  const portrait = (player, options) => g.run(`playerPortrait(${JSON.stringify(player)},${JSON.stringify(options ?? {})})`);
  const ours = portrait({ name: 'Ali Kaya', face: 3, pos: 'CB' });
  assert.ok(ours.includes(`--shirt:${first};--shirt-trim:${second}`));
  assert.doesNotMatch(ours, /data-striped/);
  const theirs = portrait({ name: 'Ali Kaya', face: 3, pos: 'CB' }, { club: 'Kıyıspor' });
  assert.ok(theirs.includes(`--shirt:${g.run("CLUBSTYLE['Kıyıspor'][0]")}`));
  assert.match(theirs, /data-striped/);
  assert.ok(portrait({ name: 'Ali Kaya', face: 3, pos: 'GK' }).includes(`--shirt:${keepers[0]}`));
  assert.ok(portrait({ name: 'Ali Kaya', face: 3, position: 'GK' }, { club: 'Kıyıspor' }).includes(`--shirt:${keepers[1]}`));
  assert.match(portrait({ name: 'Ali Kaya', face: 3, pos: 'ST' }, { club: 'Serbest' }), /--shirt:#/, 'a free agent wears a neutral one');
});

test('the formation screen: the eleven with their portraits at their places, the bench below', () => {
  const g = career();
  g.run("goMain('formation')");
  const [pitch, bench] = g.html().split('Yedekler');
  assert.deepEqual(shownFaces(pitch), g.json('S.xi.map(id=>faceOf(playerById(id)))'));
  assert.deepEqual(shownFaces(bench), g.json('S.players.filter(p=>!S.xi.includes(p.id)).map(faceOf)'));
  for (const id of g.json('S.xi')) {
    const [left, top] = g.json(`S.positions[${id}]`);
    assert.ok(pitch.includes(`style="left:${left}%;top:${top}%" data-action="pickStarter" data-id="${id}"`), `player ${id}`);
  }
});

test('a pitch label has room for a surname and the initial', () => {
  const g = career();
  assert.equal(g.run("shirtName('Burak')"), 'Burak');
  assert.equal(g.run("shirtName('Ibrahima Şahin')"), 'I. Şahin');
  assert.equal(g.run("shirtName(\"Mamadou N'Diaye\")"), "M. N'Diaye");
});

test('fitness is coloured by how much he has left', () => {
  const g = career(), { fresh, tired } = g.json('BALANCE.fitnessShown');
  for (const [fitness, tone] of [[fresh, 'fresh'], [fresh - 1, 'tired'], [tired, 'tired'], [tired - 1, 'spent']]) {
    assert.match(g.run(`fitnessMark({fitness:${fitness}})`), new RegExp(`data-tone=${tone}>%${fitness}<`));
  }
});

function match() {
  const g = career();
  g.run('startMatch();pauseLive();subUI()');
  return g;
}
const button = (html, action, id) => new RegExp(`<button[^>]*data-action="${action}" data-id="${id}"[\\s\\S]*?</button>`).exec(html)?.[0] ?? '';

test('the substitution screen: the side in its formation, the bench below it', () => {
  const g = match(), [pitch, bench] = g.html().split('Yedekler');
  assert.deepEqual(shownFaces(pitch).sort(), g.json('M.active.map(id=>faceOf(playerById(id)))').sort());
  for (const id of g.json('M.active')) {
    const [left, top] = g.json(`M.matchPositions[${id}]`);
    assert.ok(button(pitch, 'subOut', id).includes(`left:${left}%;top:${top}%`), `player ${id} stands at his place`);
  }
  assert.match(pitch, /Yedeği, çıkacak oyuncunun üstüne sürükle/);
  assert.deepEqual(shownFaces(bench), g.json('S.players.filter(p=>!M.active.includes(p.id)).map(faceOf)'));
});

test('once someone is picked to go off, the bench says who suits his place', () => {
  const g = match();
  g.click('subOut', { id: 9 });
  assert.match(g.html(), /<b>Kerem<\/b> \(RW\) çıkıyor/);
  assert.match(button(g.html(), 'subOut', 9), /aria-pressed=true/);
  assert.match(button(g.html(), 'subOut', 10), /aria-pressed=false/);
  assert.match(button(g.html(), 'doSub', 14), /data-fits/, 'Yasin is a winger');
  assert.match(button(g.html(), 'doSub', 13), /Mevki dışı/, 'Oğuz is a striker');
  assert.doesNotMatch(button(g.html(), 'doSub', 14), /disabled/);
});

test('a change that waits for the next stoppage is marked on both players', () => {
  const g = match();
  g.run('for(let second=0;second<30&&simulationFootballStopped(M.simulation);second++){resumeLive();advanceLive(1)}');
  assert.equal(g.run('simulationFootballStopped(M.simulation)'), false, 'the ball is in play');
  g.run('setSubOut(9)');
  assert.equal(g.api.doSub(14), true);
  g.run('subUI()');
  assert.match(button(g.html(), 'subOut', 9), /⇄ Yasin/);
  assert.match(button(g.html(), 'doSub', 14), /Girecek/);
});

test('a player whose place the match does not know still stands on the pitch and can be changed', () => {
  const g = match();
  g.run('delete M.matchPositions[9];subUI()');
  assert.ok(button(g.html(), 'subOut', 9).includes(`left:${g.run('S.positions[9][0]')}%`), 'at his place in the career line-up');
  g.run('delete S.positions[9];subUI()');
  assert.match(button(g.html(), 'subOut', 9), /left:50%;top:50%/);
});

test('an injured player who has to be replaced is already picked', () => {
  const g = match();
  g.run("M.requiredSubstitution={playerId:2,reason:'injury',state:'SUBSTITUTION_REQUIRED'};subUI()");
  assert.match(button(g.html(), 'subOut', 2), /aria-pressed=true/);
});
