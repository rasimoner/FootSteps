const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const base=path.resolve(__dirname,'../src');
const pub=path.resolve(__dirname,'../public'); // pictures, icons, manifest: published as they are (refactor E2)
const {loadGame}=require('./support/game.cjs');
function harness(existing=new Map()){
 const g=loadGame({storage:existing});
 return {run:g.run,app:g.app,storage:g.storage,alerts:g.alerts,confirms:g.confirms};
}
const { playCurrentMatch } = require('./support/current-match.cjs');
function finishLiveGame(h){
 h.run('resumeLive()');
 playCurrentMatch(h);
 assert.equal(h.run('M.min'),90);
 assert.equal(h.run('M.finished'),true);
 h.run('finishMatch()');
}
function chooseCurrent(h){h.run('choose(S.event.choices[0][1])')}
test('career, press, tactical tabs, instruction, substitution, two league rounds, save and load',()=>{
 const h=harness();assert.match(h.app.innerHTML,/Yeni Kariyer/);
 h.run('S=fresh();init();render()');
 assert.equal(h.run('S.table.length'),18);assert.equal(h.run('S.leagueSchedule.length'),34);assert.equal(h.run('S.players.length'),16);
 assert.match(h.app.innerHTML,/ANADOLU HİSARI GAZETESİ/);
 h.run("choose('ambitious');completeOfficeDay()");
 assert.equal(h.run('S.event.kind'),'press');assert.ok(h.run('S.event.choices.length')>=3);
 const firstQuestion=h.run('S.event.questionId');chooseCurrent(h);
 assert.equal(h.run('S.event.kind'),'matchday');h.run("modal='formation';render()");assert.match(h.app.innerHTML,/Maça Geç/);
 h.run('startMatch()');assert.equal(h.run('M.min'),0);
 for(const [key,title] of [['details','Detaylar'],['pitch','Saha'],['stats','İstatistik'],['tactics','Taktik']]){
  h.run(`switchMatchTab('${key}')`);assert.match(h.app.innerHTML,new RegExp('aria-selected="true"[^>]*>'+title));assert.equal(h.run('M.min'),0);
 }
 h.run("setMatchTactic('tempo','Yüksek')");assert.equal(h.run('M.tempo'),'Yüksek');
 h.run("switchMatchTab('pitch');openMatchPlayer(12)");assert.match(h.app.innerHTML,/Maç puanı <b>6.5/);
 h.run("setMatchOrder(12,'runBehind')");assert.equal(h.run('M.orderKeys[12]'),'runBehind');
 h.run('setSubOut(12);subUI()');assert.match(h.app.innerHTML,/Mensah.*ST/);assert.match(h.app.innerHTML,/Oğuz/);
 h.run('doSub(13)');assert.ok(h.run('(M.active.includes(13)&&!M.active.includes(12))||M.simulation.commands.substitutions.some(x=>x.outId===12&&x.player.id===13)'));
 const state=h.storage.get('msv4');assert.ok(state.length>1000);
 const reloaded=harness(new Map([['msv4',state]]));assert.equal(reloaded.run('M.min'),0);assert.equal(reloaded.run('M.tempo'),'Yüksek');assert.ok(reloaded.run('(M.active.includes(13)&&!M.active.includes(12))||M.simulation.commands.substitutions.some(x=>x.outId===12&&x.player.id===13)'));
 finishLiveGame(reloaded);assert.equal(reloaded.run('S.results.length'),1);assert.equal(reloaded.run('S.table.reduce((n,x)=>n+x.p,0)'),18);assert.match(reloaded.app.innerHTML,/Önemli Anlar/);
 assert.equal(reloaded.run('S.event.kind'),'postpress');assert.ok(reloaded.run('S.event.choices.length')>=3);const post1=reloaded.run('S.event.questionId');
 chooseCurrent(reloaded);assert.equal(reloaded.run('S.day'),5);chooseCurrent(reloaded);
 assert.equal(reloaded.run('S.week'),2);chooseCurrent(reloaded);
 assert.equal(reloaded.run('S.day'),2);assert.equal(reloaded.run('S.event.kind'),'meeting');assert.match(reloaded.app.innerHTML,/kapını çalıyor/);
 chooseCurrent(reloaded);assert.equal(reloaded.run('S.day'),3);assert.equal(reloaded.run('S.event.kind'),'press');assert.notEqual(reloaded.run('S.event.questionId'),firstQuestion);
 chooseCurrent(reloaded);assert.equal(reloaded.run('S.event.kind'),'matchday');
 const nextOpponent=reloaded.run('currentOpponent()[0]');assert.notEqual(nextOpponent,'Ormanşehir');
 reloaded.run('startMatch()');finishLiveGame(reloaded);assert.equal(reloaded.run('S.results.length'),2);assert.equal(reloaded.run('S.table.reduce((n,x)=>n+x.p,0)'),36);
 assert.notEqual(reloaded.run('S.event.questionId'),post1);
 for(const [name,fn] of [['Lig','showLeague()'],['Kadro',"modal='squad';render()"],['Taktik',"modal='plan';render()"],['Transfer','showTransferList()'],['Akademi','showAcademy()']]){
  reloaded.run(fn);assert.match(reloaded.app.innerHTML,new RegExp('Ana navigasyon|bottomnav'));assert.ok(reloaded.app.innerHTML.includes(name));
 }
 assert.doesNotMatch(reloaded.app.innerHTML,/(?:NaN|undefined)/);
 assert.equal(reloaded.alerts.length,0);
});
test('old W/D/L saves migrate without losing fixtures, budgets, players, or archive',()=>{
 const h=harness();h.run('S=fresh();init();S.budget=7345678;S.players[0].fitness=63;S.form["Anadolu Hisarı"]=["W","D","L"];S.event={kind:"training",title:"Önceki kayıt",choices:[["İlerle","tactics"]]};S.v71=undefined;delete S.schemaVersion;save()');
 const raw=h.storage.get('msv4');h.storage.delete('msv4-v70-backup');
 const migrated=harness(h.storage);assert.equal(migrated.run('S.budget'),7345678);assert.equal(migrated.run('S.players[0].fitness'),63);
 assert.equal(JSON.stringify(migrated.run('S.form["Anadolu Hisarı"]')),JSON.stringify(['G','B','M']));
 assert.match(migrated.run('formDots()'),/>G<.*>B<.*>M</);
 assert.equal(migrated.storage.get('msv4-v70-backup'),raw);assert.equal(migrated.run('S.leagueSchedule.length'),34);
 migrated.run('showLeague()');assert.doesNotMatch(migrated.app.innerHTML,/\b[WDL]\b/);
});
test('press pools have 25+ templates, choices, no near repeats and conditional player meetings',()=>{
 const h=harness();h.run('S=fresh();init()');
 assert.ok(h.run('PRE_PRESS.length')>=25);assert.ok(h.run('POST_PRESS.length')>=25);assert.ok(h.run('PLAYER_MEETINGS.length')>=15);
 assert.ok(h.run('PRE_PRESS.every(q=>q[3].length>=3)&&POST_PRESS.every(q=>q[4].length>=3)'));
 let seen=[];
 for(let week=1;week<=7;week++){
  h.run(`S.week=${week};S.fixture=${week-1};S.event=createPreMatchPress()`);seen.push(h.run('S.event.questionId'));
 }
 assert.equal(new Set(seen).size,seen.length);
 const reasons=new Set();for(let week=2;week<=24;week+=2){h.run(`S.week=${week};S.players.forEach(p=>{p.happiness=65;p.fitness=69;p.form=78})`);const kind=h.run('buildPlayerMeeting()?.meetingKind');if(kind)reasons.add(kind)}
 assert.ok(reasons.size>=4,`different player conversations: ${[...reasons]}`);
});
test('transfer and academy still use existing budgets, roster and cinematic flow',()=>{
 const h=harness();h.run('S=fresh();init();S.budget=100000000;render()');
 assert.equal(h.run('S.v6.transferPool.length'),110);
 assert.equal(h.run('S.v6.academy.length'),5);
 assert.equal(h.run('S.v6.cup.alive'),true);
 const before=h.run('S.players.length');const originalBudget=h.run('S.budget');
 h.run('signTransfer(S.v6.transferPool[0].id,asking(S.v6.transferPool[0]))');
 assert.equal(h.run('S.players.length'),before+1);assert.ok(h.run('S.budget')<originalBudget);assert.match(h.app.innerHTML,/İMZA TÖRENİ/);
 h.run('runCinematicNext()');assert.equal(h.run('S.players.length'),before+1);
 const promoted=h.run('S.v6.academy[0].name');h.run("promoteAcademyPlayer(S.v6.academy[0].id,'warm')");
 assert.equal(h.run('S.players.length'),before+2);assert.equal(h.run('S.players.at(-1).status'),'Altyapıdan A takım');assert.match(h.app.innerHTML,/İLK A TAKIM ANTRENMANI/);
 assert.equal(h.run('S.v6.cup.alive'),true);
 assert.ok(h.run('S.inbox.length')>=3);
 assert.equal(typeof promoted,'string');
});
test('academy replenishment never repeats promoted candidate identities across save and refresh',()=>{
 const h=harness();h.run('S=fresh();init()');
 const promotedIds=[],promotedPrints=[];
 for(let i=0;i<3;i++){
  promotedIds.push(h.run('S.v6.academy[0].id'));promotedPrints.push(h.run('academyFingerprint(S.v6.academy[0])'));
  h.run("promoteAcademyPlayer(S.v6.academy[0].id,'calm')");
  assert.equal(h.run('S.v6.academy.length'),5);
 }
 assert.equal(new Set(promotedIds).size,3);
 assert.equal(h.run(`S.v6.academy.some(x=>${JSON.stringify(promotedIds)}.includes(x.id)||${JSON.stringify(promotedPrints)}.includes(academyFingerprint(x)))`),false);
 h.run('save()');const reopened=harness(h.storage);reopened.run('refreshAcademy()');
 assert.equal(reopened.run(`S.v6.academy.some(x=>${JSON.stringify(promotedIds)}.includes(x.id)||${JSON.stringify(promotedPrints)}.includes(academyFingerprint(x)))`),false);
 assert.ok(reopened.run('S.v6.usedAcademyCandidateIds.length>=3'));
});
test('every offline asset exists',()=>{
 const assetsDir=path.join(pub,'assets');
 // the list the build writes into sw.js (refactor E3)
 const {build,offlineList}=require('./support/build.cjs');const b=build();
 const assets=offlineList(b).filter(Boolean);
 assert.ok(assets.length>=29);
 for(const rel of assets)assert.ok(fs.statSync(path.join(b.dir,rel)).size>0,rel);
 // (that every script the page loads is cached: tests/service-worker.test.cjs)
 // V7.9.13: the old photos and cinematic GIFs nothing referenced are gone (tests/assets.test.cjs keeps it so)
 assert.ok(!fs.existsSync(path.join(assetsDir,'cinematics')));
});
test('live save resumes at the same second and V7.1 career is backed up without replacing game data',()=>{
 const h=harness();h.run('S=fresh();init();S.version="7.1";delete S.v72;delete S.schemaVersion;S.budget=7234567;save()');
 const old=h.storage.get('msv4');const migrated=harness(h.storage);
 assert.equal(migrated.storage.get('msv4-v71-backup'),old);assert.equal(migrated.run('S.budget'),7234567);
 migrated.run('startMatch();advanceExperimentalSeconds(9.18);pauseLive()');const snap=migrated.storage.get('msv4');
 const reopened=harness(new Map([['msv4',snap]]));
 assert.equal(reopened.run('M.clockSeconds'),migrated.run('M.clockSeconds'));
 assert.equal(reopened.run('M.events.length'),migrated.run('M.events.length'));
 assert.equal(reopened.run('M.pause'),true);
 // (a reopened career draws a fresh match salt, so now and then an injury in these first minutes
 //  rightly blocks the restart until the forced substitution is made — the save must carry it too)
 assert.equal(reopened.run('JSON.stringify(M.requiredSubstitution)'),migrated.run('JSON.stringify(M.requiredSubstitution)'));
 if(reopened.run('M.requiredSubstitution')){
  reopened.run('subUI()');
  assert.equal(reopened.run('doSub(S.players.find(p=>!M.active.includes(p.id)&&!p.injury&&!(M.subbedOff||[]).includes(p.id)).id)'),true);
 }
 reopened.run('resumeLive();advanceLive(1)');assert.ok(reopened.run('M.clockSeconds')>migrated.run('M.clockSeconds'));
});
test('shouts have a ten-minute effect cooldown and tactical state survives pause',()=>{
 const h=harness();h.run('S=fresh();init();startMatch();advanceExperimentalSeconds(60);pauseLive()');
 h.run("shoutLive('press');setMatchTactic('press','Yüksek')");
 assert.equal(h.run('M.press'),'Yüksek');assert.equal(h.run('M.pause'),true);
 const morale=h.run('S.players.find(p=>p.id===6).morale');h.run("shoutLive('press')");
 assert.equal(h.run('S.players.find(p=>p.id===6).morale'),morale);assert.match(h.alerts.at(-1),/10 oyun dakikası/);
 h.run('resumeLive();advanceLive(8)');assert.ok(h.run('M.events.some(e=>e.type==="shout")'));
});
test('V7.2 career save is preserved and upgraded on load',()=>{
 const h=harness();h.run('S=fresh();init();S.version="7.2";S.budget=7732100;delete S.v73;delete S.schemaVersion;save()');
 const original=h.storage.get('msv4'),restored=harness(h.storage);
 assert.equal(restored.storage.get('msv4-v72-backup'),original);
 assert.equal(restored.run('S.budget'),7732100);
 assert.equal(restored.run('S.version'),restored.run('GAME_VERSION'));assert.equal(restored.run('S.v73.schema'),1);
});
test('opponent roster identities, attributes, fatigue, evolution and V7.3 migration persist',()=>{
 const h=harness();h.run('S=fresh();init()');
 assert.equal(h.run('Object.keys(S.opponentSquads).length'),17);
 assert.ok(h.run('Object.values(S.opponentSquads).every(team=>team.length>=16&&team.every(p=>p.id&&p.name&&p.pace&&p.gk!==undefined))'));
 h.run('startMatch()');const first=h.run('M.oppLineup.o9');
 assert.equal(h.run('opponentPlayer("o9").id'),first);
 const other=h.run('S.opponentSquads[currentOpponent()[0]][9]');
 assert.equal(h.run('M.simulation.teams.find(t=>t.id==="opponent").players.some(p=>p.id==="o9")'),true);
 // the effective value is derived from the stored one (fitness/age), never above it and never a cliff below it
 const eff=h.run('opponentPlayer("o9").pace');
 assert.ok(eff<=other.pace&&eff>=other.pace*.8);
 h.run('evolveOpponentSquads(S.fixture)');assert.equal(h.run('S.v731.lastEvolvedFixture'),0);
 h.run('S.version="7.3";delete S.schemaVersion;save()');const original=h.storage.get('msv4');
 const reopened=harness(h.storage);
 assert.equal(reopened.storage.get('msv4-v73-backup'),original);
 assert.equal(reopened.run('S.version'),reopened.run('GAME_VERSION'));
 assert.equal(reopened.run('M.oppLineup.o9'),first);
});
test('return fixture uses identical opponent identities after growth and save',()=>{
 const h=harness();h.run('S=fresh();init()');
 const opponent=h.run('S.leagueSchedule[0].find(g=>g.home==="Anadolu Hisarı"||g.away==="Anadolu Hisarı")');
 const name=opponent.home==='Anadolu Hisarı'?opponent.away:opponent.home;
 const identities=h.run(`S.opponentSquads[${JSON.stringify(name)}].map(p=>p.id)`);
 h.run('evolveOpponentSquads(0);evolveOpponentSquads(16);S.fixture=17;save()');
 const reopened=harness(h.storage);
 const second=reopened.run('S.leagueSchedule[17].find(g=>g.home==="Anadolu Hisarı"||g.away==="Anadolu Hisarı")');
 assert.equal(second.home==='Anadolu Hisarı'?second.away:second.home,name);
 assert.deepEqual(Array.from(reopened.run(`S.opponentSquads[${JSON.stringify(name)}].map(p=>p.id)`)),Array.from(identities));
});
test('conversation response changes trust and happiness with personality, then persists on V7.3.1 migration',()=>{
 const h=harness();h.run('S=fresh();init();S.players[11].personality="Sensitive";S.players[3].personality="Lider";S.event={kind:"press",title:"Basın",text:"?",choices:[["Güven","pressTrust"]]};save()');
 const old=JSON.parse(h.storage.get('msv4'));old.version='7.3.1';delete old.v732;for(const p of old.players)delete p.managerTrust;
 h.storage.set('msv4',JSON.stringify(old));const migrated=harness(h.storage);
 const initial=migrated.run('S.players[11].managerTrust');
 migrated.run('applyConversationEffect("press","pressDemand")');
 assert.ok(migrated.run('S.players[11].managerTrust')<initial);
 assert.ok(migrated.run('S.players[3].managerTrust')>initial);
 assert.ok(migrated.run('S.players[11].pressure')>50);assert.ok(migrated.run('S.players[3].motivation')>50);
 migrated.run('save()');const reopened=harness(migrated.storage);
 assert.equal(reopened.run('S.players[11].managerTrust'),initial-1);
 assert.ok(reopened.run('S.players[11].pressure')>50);
 assert.equal(reopened.run('S.v732.conversationHistory.length'),1);
 assert.ok(reopened.storage.get('msv4-v731-backup'));
});
test('background frame pauses match and resumed delta starts fresh',()=>{
 const h=harness();h.run('window.requestAnimationFrame=()=>1;window.cancelAnimationFrame=()=>{};S=fresh();init();startMatch();advanceLive(2)');
 h.run('document.hidden=true;liveFrameStep(300000)');
 assert.equal(h.run('M.reason'),'background');assert.equal(h.run('M.pause'),true);
 const before=h.run('M.matchElapsedSeconds');h.run('document.hidden=false;resumeLive();liveFrameStep(999999)');
 assert.equal(h.run('M.matchElapsedSeconds'),before);
});
// V7.9.13 (refactor B): S.currentClubId is the managed club for gameplay too (managedClubName()), not only for
// pictures. The league is built around it, so a rival's name there (only an edited save can have one) falls back to
// the starting club everywhere; other clubs' identities resolve through their own names.
test('club atmosphere: career, stadium and scoring identities resolve independently; the career one is the managed club',()=>{
 const home=harness();home.run('S=fresh();init();save();render()');
 assert.equal(home.run('resolveClubIdentity("career").id'),'Anadolu Hisarı');
 assert.match(home.app.innerHTML,/ANADOLU HİSARI GAZETESİ/);
 assert.match(home.app.innerHTML,/goal-club-0\.webp/);
 assert.equal(home.run('clubColorNames(managedClubName())'),'SARI • KIRMIZI');
 const h=harness();h.run('S=fresh();init();S.currentClubId="Ormanşehir";save()');
 assert.equal(h.run('managedClubName()'),'Anadolu Hisarı','a rival cannot be the managed club yet');
 const restored=harness(h.storage);
 assert.equal(restored.run('loadError'),'');assert.match(restored.app.innerHTML,/ANADOLU HİSARI GAZETESİ/);
 assert.equal(restored.run('resolveClubIdentity("career").id'),'Anadolu Hisarı');
 assert.equal(restored.run('S.table.length'),18);
 assert.equal(h.run('resolveClubIdentity("stadium",{homeTeam:"Anadolu Hisarı"}).id'),'Anadolu Hisarı');
 assert.equal(h.run('resolveClubIdentity("awaySupporters",{awayTeam:"Ormanşehir"}).id'),'Ormanşehir');
 assert.equal(h.run('resolveClubIdentity("goal",{teamId:"Ormanşehir"}).secondaryColor'),'#eee');
 assert.equal(h.run('resolveClubIdentity("goal",{teamId:"Anadolu Hisarı"}).primaryColor'),'#f3c623');
 assert.match(restored.run("clubProps('career',{kind:'signing'})"),/club-emblem/);
 for(const kind of ['press','locker'])
  assert.doesNotMatch(restored.run(`clubProps('career',{kind:'${kind}'})`),/club-emblem|crest/);
 for(const kind of ['office','stadium','training','fans','goal','away'])
  assert.equal(restored.run(`clubProps('career',{kind:'${kind}'})`),'');
 assert.equal(restored.run('officePhoto("Ormanşehir")'),'assets/atmosphere/office-club-17.webp');
 assert.equal(restored.run('fanPhoto("Ormanşehir")'),'assets/atmosphere/goal-club-17.webp');
 assert.equal(restored.run('fanPhoto("Anadolu Hisarı")'),'assets/atmosphere/goal-club-0.webp');
 restored.run('delete S.currentClubId;delete S.schemaVersion;save()');const legacy=harness(restored.storage);
 assert.equal(legacy.run('S.currentClubId'),'Anadolu Hisarı','an old save gets the starting club');
 assert.equal(restored.run('resolveClubIdentity("goal",{teamId:"Unknown"}).primaryColor'),'#55646b');
 assert.equal(restored.run('Object.keys(CLUBSTYLE).length'),18);
});
test('club photography and its presentation avoid recoloring',()=>{
 const h=harness();h.run('S=fresh();init()');
 const css=fs.readFileSync(path.join(base,'style.css'),'utf8');
 assert.doesNotMatch(css,/mix-blend-mode|background-blend-mode|hue-rotate|sepia\(/);
 assert.doesNotMatch(css,/\.club-flag|\.club-scarf|\.club-pennant|\.club-kit/);
 assert.doesNotMatch(h.run("clubProps('goal',{teamId:'Ormanşehir'})"),/club-flag|club-scarf/);
 for(let i=0;i<18;i++)assert.ok(fs.statSync(path.join(pub,'assets/atmosphere',`goal-club-${i}.webp`)).size>40000);
 for(let i=0;i<18;i++)assert.ok(fs.statSync(path.join(pub,'assets/atmosphere',`office-club-${i}.webp`)).size>40000);
 assert.doesNotMatch(css,/\.club-props--(press|locker) \.club-emblem/);
 assert.match(css,/\.club-props--signing \.club-emblem[^}]+height:40%/);
 const {execFileSync}=require('node:child_process');
 execFileSync('python',['-c',`from PIL import Image
from pathlib import Path
p=Path('${pub}/assets/atmosphere')
a,b=[Image.open(p/f'goal-club-{i}.webp').convert('RGB') for i in (0,17)]
assert a.size==b.size
assert sum(abs(x-y) for x,y in zip(a.getpixel((500,120)),b.getpixel((500,120))))>70 # photographed scarf changes
assert sum(abs(x-y) for x,y in zip(a.getpixel((500,300)),b.getpixel((500,300))))<10 # skin stays natural
assert sum(abs(x-y) for x,y in zip(a.getpixel((500,570)),b.getpixel((500,570))))>60 # jersey changes too
c,d=[Image.open(p/f'office-club-{i}.webp').convert('RGB') for i in (0,17)]
assert sum(abs(x-y) for x,y in zip(c.getpixel((460,175)),d.getpixel((460,175))))>35
assert sum(abs(x-y) for x,y in zip(c.getpixel((830,210)),d.getpixel((830,210))))>35
assert sum(abs(x-y) for x,y in zip(c.getpixel((700,175)),d.getpixel((700,175))))<10 # wall untouched
`]);
 for(const name of ['fans-neutral','fans-day','fans-rain','fans-night','signing-base','stadium-base','training-base','office-base','facilities-base'])
  assert.ok(fs.existsSync(path.join(pub,'assets/atmosphere',name+'.webp')),name);
});
test('club imagery chooses photographed shirts and scarves by scoring team',()=>{
 const h=harness();h.run('S=fresh();init();startMatch()');
 assert.notEqual(h.run('fanPhoto(M.home)'),h.run('fanPhoto(M.away)'));
 assert.match(h.run('fanPhoto(M.away)'),/goal-club-\d+\.webp$/);
 assert.match(h.run('officePhoto(managedClubName())'),/office-club-\d+\.webp$/);
 assert.equal(h.run('resolveClubIdentity("stadium").id'),h.run('M.home'));
});
function layerStyle(html,kind){
 const m=html.match(new RegExp(`club-layers--${kind}" style="([^"]*)"`));
 return m?m[1]:null;
}
function setFixture(h,home,away){
 h.run(`S=fresh();init();ensureLeague();(function(){const g=S.leagueSchedule[S.fixture%34];const m=g.find(x=>x.home==='Anadolu Hisarı'||x.away==='Anadolu Hisarı');m.home=${JSON.stringify(home)};m.away=${JSON.stringify(away)}})();render()`);
}
function stadiumSection(h){const html=h.app.innerHTML;const start=html.indexOf('<section class=stadiumhero>');return html.slice(start,html.indexOf('</section>',start))}
test('scenario A: stadium identity comes from the home team when the managed club is home',()=>{
 const h=harness();setFixture(h,'Anadolu Hisarı','Kıyıspor');
 const style=layerStyle(stadiumSection(h),'stadium');
 assert.match(style,/--club-primary:#f3c623/);assert.match(style,/--club-secondary:#b3132b/);
 assert.match(stadiumSection(h),/Anadolu Hisarı/);
});
test('scenario B: away match shows the opponent home-team identity, never the managed club',()=>{
 const h=harness();setFixture(h,'Kıyıspor','Anadolu Hisarı');
 const section=stadiumSection(h),style=layerStyle(section,'stadium');
 assert.match(style,/--club-primary:#0b7285/);assert.match(style,/--club-secondary:#ffdd57/);
 assert.doesNotMatch(style,/#f3c623|#b3132b/);
 assert.match(section,/Kıyıspor Stadı/);
 assert.equal(h.run('stadiumProps(currentFixture().game)').includes('#f3c623'),false);
});
test('scenario C: an unrelated primary/secondary pair reaches the stadium, locker and both press rooms',()=>{
 const h=harness();setFixture(h,'Kadıköy Rüzgârı','Anadolu Hisarı');
 const stadium=layerStyle(stadiumSection(h),'stadium');
 assert.match(stadium,/--club-primary:#6a1b9a/);assert.match(stadium,/--club-secondary:#f7d117/);
 // (the press room takes the home team's colours, not the managed club's)
 h.run('S.event={kind:"press",title:"Basın",text:"?",choices:[["Güven","pressTrust"]]};render()');
 const pre=layerStyle(h.app.innerHTML,'press');
 assert.match(pre,/--club-primary:#6a1b9a/);assert.match(pre,/--club-secondary:#f7d117/);
 h.run('S.event={kind:"postpress",title:"Maç Sonu",text:"?",choices:[["Güven","postTeam"]]};render()');
 assert.equal(layerStyle(h.app.innerHTML,'press'),pre,'pre- and post-match press share one identity path');
 h.run('S.event={kind:"matchday",title:"Maç günü",text:"?",choices:[["Devam","x"]]};render()');
 // the locker room wears the managed club's colours, whoever is at home; any other pair reaches it the same way
 const locker=layerStyle(h.app.innerHTML,'locker');
 assert.match(locker,/--club-primary:#f3c623/);assert.match(locker,/--club-secondary:#b3132b/);
 const other=h.run("clubLayers('locker',resolveClubIdentity('goal',{teamId:'Marmara 1912'}))");
 assert.match(other,/--club-primary:#1746a2/);assert.match(other,/--club-secondary:#ff7a00/);
 assert.doesNotMatch(h.app.innerHTML,/club-emblem/);
});
test('a missing or invalid colour never overwrites the other valid colour',()=>{
 const h=harness();
 const only2=h.run("clubLayers('press',{primaryColor:'bad',secondaryColor:'#123456'})");
 assert.match(only2,/--club-secondary:#123456/);assert.doesNotMatch(only2,/--club-primary/);
 const only1=h.run("clubLayers('locker',{primaryColor:'#abcdef'})");
 assert.match(only1,/--club-primary:#abcdef/);assert.doesNotMatch(only1,/--club-secondary/);
 assert.equal(h.run("clubProps('career',{kind:'stadium'})"),'');
});
test('club layers use plain masks over neutral bases: no tint, no blend, both colours present',()=>{
 const css=fs.readFileSync(path.join(base,'style.css'),'utf8');
 assert.doesNotMatch(css,/mix-blend-mode|background-blend-mode|hue-rotate|sepia\(/);
 for(const scene of ['press','locker','stadium'])for(const part of ['a','b','shade'])
  assert.ok(fs.existsSync(path.join(pub,'assets/atmosphere',`${scene}-club-${part}.webp`)),`${scene}-${part}`);
 assert.match(css,/\.club-layer--a\{background:var\(--club-primary/);
 assert.match(css,/\.club-layer--b\{background:var\(--club-secondary/);
 const {build,offlineList}=require('./support/build.cjs');const cached=offlineList(build());
 for(const scene of ['press','locker'])assert.ok(cached.includes(`assets/atmosphere/${scene}-club-base.webp`),scene);
 const {execFileSync}=require('node:child_process');
 execFileSync('python',['-c',`from PIL import Image
from pathlib import Path
p=Path('${pub}/assets/atmosphere')
def px(n,x,y): return Image.open(p/n).convert('RGBA').getpixel((x,y))
def spread(c): return max(c[:3])-min(c[:3])
# neutral bases carry no baked club colour on the painted surfaces
assert spread(px('press-club-base.webp',300,250))<25 and spread(px('press-club-base.webp',1200,250))<25
assert spread(px('locker-club-base.webp',110,90))<25
# primary and secondary masks cover different surfaces
assert px('press-club-a.webp',300,250)[3]>200 and px('press-club-a.webp',1200,250)[3]<20
assert px('press-club-b.webp',1200,250)[3]>200 and px('press-club-b.webp',300,250)[3]<20
assert px('locker-club-a.webp',110,90)[3]>200 and px('locker-club-b.webp',1400,50)[3]>200
assert px('locker-club-a.webp',100,300)[3]<20  # wood stays wood
assert px('stadium-club-a.webp',100,350)[3]>100 or px('stadium-club-b.webp',100,350)[3]>100  # pitch-side boards
assert px('stadium-club-a.webp',700,450)[3]<5 and px('stadium-club-b.webp',700,450)[3]<5  # grass untouched
`]);
});

test('press scenes take colours from the home team of their own match and show no logo',()=>{
 const h=harness();setFixture(h,'Kıyıspor','Anadolu Hisarı');
 h.run('S.event={kind:"press",title:"Basın",text:"?",choices:[["Güven","pressTrust"]]};render()');
 let s=layerStyle(h.app.innerHTML,'press');
 assert.match(s,/--club-primary:#0b7285/);assert.match(s,/--club-secondary:#ffdd57/);
 const i=h.app.innerHTML.indexOf('class=eventvisual');
 assert.ok(i>0);assert.doesNotMatch(h.app.innerHTML.slice(i,i+900),/club-emblem|class="crest"|class=crest/);
 // post-match: fixture already advanced, so the home team must come from the match just played
 h.run('S.v71=S.v71||{};S.v71.lastMatch={home:"Kadıköy Rüzgârı",away:"Anadolu Hisarı",hg:1,ag:0};S.event={kind:"postpress",title:"Maç Sonu",text:"?",choices:[["Güven","postTeam"]]};render()');
 s=layerStyle(h.app.innerHTML,'press');
 assert.match(s,/--club-primary:#6a1b9a/);assert.match(s,/--club-secondary:#f7d117/);
 assert.doesNotMatch(h.app.innerHTML,/club-emblem/);
});
