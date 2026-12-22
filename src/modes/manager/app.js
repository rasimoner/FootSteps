import { paintColors } from '../../core/paint-colors.generated.js';
import { playTransferSigning } from '../../core/presentation/scenes/transfer-signing-audio.js';
import { setCareerControl } from '../../core/match/team-control.js';

// the squad a new career starts with (data/squad.json)
import { announceNewMoves } from './highlight-recorder.js';
import { highlightArchiveEntry, inboxHighlightButton, profileHighlights } from './highlight-screens.js';
import CLUB_DATA from '../../data/clubs.json';
import STARTING_SQUAD from '../../data/squad.json';
import PLAYER_DATA from '../../data/players.json';
import BALANCE from '../../data/balance.json';
import STORY_DATA from '../../data/story.json';
import { R, newMatchSalt, sessionRandom } from '../../core/random.js';
import { M, S, loadError, modal, setCareer, setLoadError, setMatch, setModal } from '../../core/state.js';
import { presentation } from '../../core/presentation/registry.js';
import { exportCareer, importCareer, migrateSave, save } from '../../core/save.js';
import { dueMatchPlan, normalizePlanText, scheduledSubstitution, scheduledTeamTactic, SCHEDULED_DELAY_MINUTES } from '../../core/engine/scheduled-plans.js';
import { GAME_VERSION } from '../../core/version.js';
import { actionData, defineActions, runAction } from '../../ui/actions.js';
import { confirmGameDialog, showGameNotice as alert } from '../../ui/game-dialog.js';
import { runHooks } from '../../core/hooks.js';
import { FORM_TR, beginMatchOverlay, clamp, escapeHTML, finite, liveCommentaryLines, matchEvent, matchOrderOptions, matchPossession, matchSummary, userSide } from '../../core/engine/match-support.js';
import { ensureMatchState, kickoffSeed, matchSeed, restoreActiveMatch } from '../../core/match/career-match-state.js';
import { applyConversationEffect, buildPlayerMeeting, createPostMatchPress, createPreMatchPress, resolvePlayerMeeting, settlePlayerPromises } from './career-events.js';
import { advanceLive, ensureLiveLoop, ensureLiveState, halfTimeAdvice, livePlaybackPaused, livePresentationPending, matchClock, pauseLive, resumeLive, setMatchSpeed } from '../../core/engine/live-match.js';
import { PLAYER_TYPES, TRAINING_CAP, TRAINING_FOCUS, WONDER_TYPES, assignPlayerProfile, hashProfileSeed, pickPlayerType, playerTypeLabel, profilePositionGroup, refreshPlayerProfile, trainFocusWeek } from '../../core/players/player-profiles.js';
import { ensureOpponentSquads, evolveOpponentSquads, opponentLineup, opponentPlayer } from '../../core/league/opponents-v731.js';
import { captainName, ensureSeasonState, nextPlayerId, seasonEndCheck, seasonRecordMatch, youngestTalentName } from '../../core/season/season.js';
import { currentPitchState, emitPitchKickoff, resetPitchHalf } from '../../core/engine/pitch-v73.js';
import { basePitchPosition } from '../../core/match/career-pitch-positions.js';
import { paintLivePitch } from '../../core/presentation/match-pitch-render.js';
import { openOpponentPlayer } from '../../core/presentation/opponent-player-panel.js';
import { resolveUnfillableSubstitution } from '../../core/match/career-substitution.js';
import { skillMoves } from '../../core/players/match-player-skills.js';
import { starFlashCard } from './star-transfer.js';
import { allTeams, applyTableGame, currentFixture, currentOpponent, ensureLeague, makeSchedule, recordForm, simulateRoundOthers } from '../../core/league/league.js';
import { crest, fanPhoto, managedClubName, resolveClubIdentity } from '../../core/clubs/clubs.js';
import { setUserOwner } from '../../core/engine/match-minute.js';
import { positionPenalty } from '../../core/match/lineup-geometry.js';
import { closeMatchOverlay, matchAssistantNoteUI, matchDetailsUI, matchFitnessUI, matchStatsUI, setMatchTactic, shoutLive, switchMatchTab, tacticsControls } from './match-panel.js';
import { movesNow } from '../../core/players/moves.js';
import { pushInbox } from '../../core/inbox.js';
import { seasonEndUI } from './season-end.js';
import { OPP } from '../../core/league/rivals.js';
import { CLUBSTYLE } from '../../core/clubs/club-style.js';
import { SKILL_NAMES } from '../../core/players/move-names.js';
import { MARKET_FIRST_NAMES, MARKET_LAST_NAMES, MARKET_POSITIONS } from './market-names.js';
import { SLOT_POS } from './lineup-slots.js';
import { experimentalMatchSetting } from './experimental-settings.js';
import { experimentalSkipControl } from './experimental-controls.js';
import { initializeExperimentalMatch } from '../../core/engine/experimental-input.js';
import { queueExperimentalSubstitution, resumeExperimentalMatch } from '../../core/engine/experimental-match.js';
import { experimentalPitch } from '../../core/presentation/sim/career-pitch.js';
import { simulationViewNotice, simulationViewFailure, fallbackSimulationView } from '../../core/presentation/sim/view-status.js';
import { academyWage, baseWage, wageBill, wageBudget, wageFits, wageRoom } from './wages.js';
import { giveShirtNumber } from '../../core/players/shirt-numbers.js';
export const P0=STARTING_SQUAD.players.map(x=>({id:x.id,name:x.name,age:x.age,pos:x.pos,overall:x.overall,potential:x.potential,pace:x.pace,finishing:x.finishing,passing:x.passing,dribbling:x.dribbling,defending:x.defending,physical:x.physical,stamina:x.stamina,fitness:100,morale:72,form:70,relation:65,minutes:0,value:Math.round(x.overall*x.overall*1200),contract:x.contract,status:"Takımın parçası"}));
export function playerById(id){return S.players.find(p=>p.id===id)}
// a bid as the press says it: ₺9.5M, ₺13M
export function bidLabel(n){return "₺"+n/1e6+"M"}
export const $=q=>document.querySelector(q), money=n=>"₺"+(n/1e6).toFixed(1)+"M";
// a new career, in format 0 and through the save chain (save.js), so it is in the current format
function renderActiveMatch(root){
 ensureMatchState();ensureLiveState();
 if(!M.experimental&&presentation.live3d&&!presentation.live3d.enabled){presentation.live3d.enable();presentation.live3d.setTempo(1);}
 root.innerHTML=matchUI();runHooks('screenDrawn');save(M.experimental?{automatic:true}:undefined);
 if(M.experimental)presentation.simulation3d?.mount();else presentation.career3d?.mount();
 ensureLiveLoop();paintLivePitch();
}
export function fresh(){return migrateSave({players:structuredClone(P0),currentClubId:CLUB_DATA.startingClub,week:1,day:1,fixture:0,budget:18e6,board:72,fans:68,rep:45,xi:[...STARTING_SQUAD.xi],bench:[...STARTING_SQUAD.bench],positions:structuredClone(STARTING_SQUAD.positions),plan:{...STARTING_SQUAD.plan},scheduled:[],promises:[],events:[],history:[],results:[],instructions:{},schedule:makeSchedule(CLUB_DATA.startingClub),table:allTeams(CLUB_DATA.startingClub).map(n=>({n,p:0,gf:0,ga:0,pts:0})),event:null})}
export function init(){if(!S)return;S.players.forEach(p=>{p.managerTrust??=finite(p.relation,65);p.confidence??=clamp(finite(p.form,70)-20,35,75);p.pressure??=50;p.motivation??=clamp(finite(p.morale,70)-20,35,75)});ensureOpponentSquads();if(!S.instructions)S.instructions={};if(!S.schedule||S.schedule.length!=34)S.schedule=makeSchedule();ensureLeague();if(!S.pressUsed)S.pressUsed=[];if(!S.sundayEvents)S.sundayEvents={};if(!S.cooldowns)S.cooldowns={};if(!S.news)S.news=[];if(!S.objectives)S.objectives=[{text:"Ligi ilk 6 içinde bitir",type:"league",target:6},{text:"Genç oyunculara süre ver",type:"youth",target:900}];if(!S.transferList)S.transferList=makeTransferMarket();if(!S.clock)S.clock="09:00";if(!S.inbox)S.inbox=[];if(!S.clubMood)S.clubMood={chairman:"Beklenti dengeli",staff:"Maç planı hazırlanıyor",dressing:"Odaklanmış"};normalizeFormation();S.players.forEach(p=>{if(p.goals==null)p.goals=0;if(p.assists==null)p.assists=0;if(p.yellow==null)p.yellow=0;if(p.red==null)p.red=0;if(p.injury==null)p.injury=0;if(!p.personality)p.personality=p.age>=30?"Lider":p.age<=20?"Hırslı":p.physical>=78?"Rekabetçi":"Profesyonel"});if(!S.v6){S.v6={transferPool:[],academy:[],academyCounter:0,cup:{alive:true,round:"1. Tur",wins:0},fanPressure:50};}if(!S.v6.transferPool.length)S.v6.transferPool=makeTransferPool();S.players.forEach(p=>{if(p.happiness==null)p.happiness=Math.max(40,Math.min(95,p.morale||70));if(p.growth==null)p.growth=0;if(p.secondary==null)p.secondary=[]});ensureAcademyIdentityState();if(!S.v6.academy.length)refreshAcademy(true);if(S.v6.boardBudgetAskedWeek==null)S.v6.boardBudgetAskedWeek=-99;S.players.forEach(p=>{if(p.wage==null)p.wage=baseWage(p.overall);if(p.debutDone==null)p.debutDone=p.status!=="Altyapıdan A takım"});ensurePlayerProfiles();if(typeof ensureSeasonState==='function')ensureSeasonState();if(!S.event)nextEvent()}
export function defaultPosFor(p,used=[]){let candidates=p.pos.split("/");let key=candidates[0];let q=key=="GK"?SLOT_POS.GK:key=="LB"?SLOT_POS.LB:key=="RB"?SLOT_POS.RB:key=="CB"?(used.some(x=>Math.abs(x[0]-38)<2&&Math.abs(x[1]-73)<2)?SLOT_POS.RCB:SLOT_POS.LCB):key=="CM"?(used.some(x=>Math.abs(x[0]-40)<2&&Math.abs(x[1]-54)<2)?SLOT_POS.RCM:SLOT_POS.LCM):key=="CAM"?SLOT_POS.CAM:key=="LW"?SLOT_POS.LW:key=="RW"?SLOT_POS.RW:key=="ST"?SLOT_POS.ST:[50,50];return [...q]}
export function normalizeFormation(){if(!S||!S.players)return;S.positions=S.positions||{};S.xi=S.xi.filter(id=>{let p=S.players.find(x=>x.id==id);return p&&p.status!="Transfer oldu"});let used=S.xi.map(id=>S.positions[id]).filter(Boolean);for(let id of S.xi){let p=S.players.find(x=>x.id==id);if(!S.positions[id]){S.positions[id]=defaultPosFor(p,used);used.push(S.positions[id])}}}
export function setClock(t){S.clock=t}
// how a club's colours are said ("SARI • KIRMIZI"), when the data has it
export function clubColorNames(name){return (CLUB_DATA.clubs.find(c=>c.name===name)?.colorNames||[]).join(' • ')}
export function clubColor(value){return /^#[0-9a-f]{3,8}$/i.test(String(value||''))?value:''}
export function clubLayers(kind,club){
 const p=clubColor(club.primaryColor),s=clubColor(club.secondaryColor);
 return `<div class="club-layers club-layers--${kind}" style="${p?`--club-primary:${p};`:''}${s?`--club-secondary:${s}`:''}" aria-hidden="true"><i class="club-layer club-layer--a"></i><i class="club-layer club-layer--b"></i><i class="club-layer club-layer--shade"></i></div>`;
}
export function pressHomeTeam(e){
 if(e?.kind==='postpress'){const last=S.v71?.lastMatch||S.results?.[S.results.length-1];if(last?.home)return last.home}
 return currentFixture()?.game?.home;
}
export function stadiumProps(game){return clubLayers('stadium',resolveClubIdentity('stadium',{homeTeam:game?.home}))}
export function clubProps(context='career',data={}){
 const club=resolveClubIdentity(context,data),kind=data.kind||context;
 if(!['press','locker','signing'].includes(kind))return '';
 if(kind==='press'||kind==='locker')return clubLayers(kind,club);
 return `<div class="club-props club-props--${kind}" aria-hidden="true"><span class="club-emblem">${club.logo}</span></div>`;
}
// a picture named in a CSS variable is resolved where the variable is used: in the built style sheet (app/), not in
// the page. The variable gets the picture's full address (refactor E2); without a page (tests) the path as it is.
export function cssPicture(path){return typeof document!=='undefined'&&document.baseURI?new URL(path,document.baseURI).href:path}
export function officePhoto(team){const index=Object.keys(CLUBSTYLE).indexOf(team);return index<0?'assets/atmosphere/office-base.webp':`assets/atmosphere/office-club-${index}.webp`}
export function decorateAtmosphereScenes(){
 const scenes=document.querySelectorAll?.('.vscene.office,.vscene.training,.vscene.signing,.negotiationhero,.transferhero')||[];
 for(const scene of scenes){
  if(scene.querySelector('.club-props'))continue;
  const kind=scene.classList.contains('training')?'training':scene.classList.contains('signing')||scene.classList.contains('transferhero')?'signing':'office';
  const props=clubProps('career',{kind});if(props)scene.insertAdjacentHTML('afterbegin',props);
  if(kind==='office')scene.style.setProperty('--office-photo',`url("${cssPicture(officePhoto(managedClubName()))}")`);
 }
 document.querySelectorAll?.('.realfans,.goalflash,.fanscene')?.forEach(scene=>scene.style.setProperty('--fan-photo',`url("${cssPicture(fanPhoto(managedClubName()))}")`));
}
export function vr(i,k=1){let x=Math.sin((i+S.week*13)*997.31+k*17.7)*43758.5453;return x-Math.floor(x)}
export function makeTransferPool(){let clubs=Object.keys(CLUBSTYLE).filter(x=>x!=managedClubName()),a=[];for(let i=0;i<BALANCE.season.marketSize;i++){let pos=MARKET_POSITIONS[i%MARKET_POSITIONS.length],age=18+Math.floor(vr(i,2)*15),ov=57+Math.floor(vr(i,3)*21),pot=Math.min(93,ov+Math.floor(vr(i,4)*15)),price=Math.round((ov-50)*(ov-50)*21000*(.75+vr(i,5)*.6));a.push({id:"v6"+i,name:MARKET_FIRST_NAMES[i%MARKET_FIRST_NAMES.length]+" "+MARKET_LAST_NAMES[(i*7)%MARKET_LAST_NAMES.length],pos,age,overall:ov,potential:pot,club:clubs[i%clubs.length],price,happiness:40+Math.floor(vr(i,6)*61),pace:55+Math.floor(vr(i,7)*34),finishing:pos=="ST"?65+Math.floor(vr(i,8)*20):40+Math.floor(vr(i,8)*28),passing:52+Math.floor(vr(i,9)*31),physical:52+Math.floor(vr(i,10)*31),star:ov>=75&&pot>=84});marketProfile(a[a.length-1])}return a}
export function transferOpen(){return S.week<=6||(S.week>=18&&S.week<=21)}
export function asking(x){return Math.round(x.price*(.72+(x.happiness/100)*.58)*(x.star?1.15:1))}
export let transferFilter={pos:"ALL",sort:"potential",type:"ALL"};
export function showTransferList(pos=transferFilter.pos,sort=transferFilter.sort,type=transferFilter.type){setModal(null);S.v6.transferPool.forEach(x=>{if(!x.profile)marketProfile(x)});const byPos=S.v6.transferPool.filter(x=>pos=="ALL"||x.pos==pos),typeCount={};byPos.forEach(x=>{const t=x.profile?.type;if(PLAYER_TYPES[t])typeCount[t]=(typeCount[t]||0)+1});if(type!="ALL"&&!PLAYER_TYPES[type])type="ALL";transferFilter={pos,sort,type};let a=byPos.filter(x=>type=="ALL"||x.profile?.type==type);const skill=new Map(a.map(x=>[x.id,recordMoves(x)]));a.sort((x,y)=>sort=="overall"?y.overall-x.overall:sort=="price"?asking(x)-asking(y):sort=="age"?x.age-y.age:sort=="stars"?(skill.get(y.id).stars-skill.get(x.id).stars)||(skill.get(y.id).moves.length-skill.get(x.id).moves.length)||y.potential-x.potential:y.potential-x.potential);$("#app").innerHTML=`${header()}<div class="vscene office"><small>TRANSFER MERKEZİ</small><h1>${transferOpen()?"Transfer dönemi açık":"Transfer dönemi kapalı"}</h1><p>Bütçe ${money(S.budget)} • Maaş alanı ${money(wageRoom())}/yıl</p></div><div class=sortbar>${[["potential","POT ↓"],["overall","OVR ↓"],["stars","Yıldız ↓"],["price","Fiyat ↑"],["age","Yaş ↑"]].map(([k,l])=>`<button class="${sort==k?"on":""}" aria-pressed="${sort==k}" data-action="transferSort" data-sort="${k}">${l}</button>`).join("")}</div><div class=filters>${["ALL","GK","CB","LB","RB","CM","CAM","LW","RW","ST"].map(q=>`<button class="${pos==q?"on":""}" aria-pressed="${pos==q}" data-action="transferPosition" data-pos="${q}">${q=="ALL"?"Tümü":q}</button>`).join("")}</div><label class=typefilter for=transferType><span>Oyuncu tipi</span><select id=transferType data-action="transferType"><option value=ALL>Tüm tipler (${byPos.length})</option>${Object.entries(PLAYER_TYPES).filter(([k])=>typeCount[k]||k==type).map(([k,t])=>`<option value="${k}" ${k==type?"selected":""}>${t.label} (${typeCount[k]||0})</option>`).join("")}</select></label>${a.length?"":`<div class=card><p class=muted>Bu filtreyle listede oyuncu yok. Mevkiyi ya da oyuncu tipini değiştir.</p></div>`}${a.slice(0,40).map(x=>`<div class="card vplayer ${x.star?"star":""}"><div>${x.wonder?"💎 <b>HARİKA ÇOCUK</b><br>":x.star?"⭐ <b>YILDIZ HEDEF</b><br>":""}<b>${x.name}</b> <span class=badge>${x.pos}</span>${PLAYER_TYPES[x.profile?.type]?` <small class=ptype>${PLAYER_TYPES[x.profile.type].label}</small>`:""}<br><small>${x.age} yaş • ${x.club} • <span class=nowrap>OVR ${x.overall} / POT ${x.potential}</span></small><br><small>Mutluluk ${x.happiness}% • İstenen ≈ ${money(asking(x))}</small>${listStars(skill.get(x.id))}</div><div class=vbtns><button class=secondary data-action="showMarketProfile" data-id="${x.id}">Profil</button><button ${transferOpen()?"":"disabled"} data-action="v6Talk" data-id="${x.id}">${transferOpen()?"Görüş":"Kapalı"}</button></div></div>`).join("")}`;decorateMainScreen("transfer");}
export function showTransferNegotiation(id){let x=S.v6.transferPool.find(q=>q.id==id),fee=asking(x);const wage=baseWage(x.overall),fits=wageFits(wage);$("#app").innerHTML=`${header(['Oyuncu profili','showMarketProfile',{id}])}<main class="appcontent"><section class="negotiationhero" style="--office-photo:url('${cssPicture(officePhoto(managedClubName()))}')"><div class="negoshade"></div><div><small>TRANSFER GÖRÜŞMESİ</small><h1>${x.name}</h1><p>${crest(x.club,42)} ${x.club} • ${x.pos} • OVR ${x.overall} / POT ${x.potential}</p></div></section></main>${questionTray({label:"Transfer görüşmesi",heading:"KARŞI TEKLİF",body:`<b>${money(fee)}</b> • ${negotiationMood(x)}<br><small>Maaş ${money(wage)}/yıl • Maaş alanı ${money(wageRoom())}/yıl</small>`,answers:`<button class="goldbtn" ${fits?"":`aria-disabled="true"`} data-action="v6Sign" data-id="${id}" data-fee="${fee}">${fits?"Teklifi kabul et":"Maaş alanı yetersiz"}</button><button class="secondary" data-action="transferPosition" data-pos="${x.pos}">Vazgeç</button>`})}${bottomNav("transfer")}`;}
// how the selling club sits at the table, from how happy the player is there
export function negotiationMood(x){return x.happiness<55?"Oyuncu ayrılığa sıcak bakıyor; pazarlık payı yüksek.":x.happiness>90?"Oyuncu kulübünde çok mutlu; kulüp yüksek bedel istiyor.":"Kulüp masada. Anlaşma için teklifini bekliyor."}
// what the cinematic's button does next (a function), set by cinematic and used once
export let cinematicNext=null;
export function clearCinematicNext(){cinematicNext=null}
export function cinematic(src,kicker,title,text,nextLabel,nextJs,ticker="",kind="career"){cinematicNext=nextJs;if(kind==='career'&&src.includes('training'))kind='training';if(kind==='fans')src=fanPhoto(managedClubName());if(src.includes('office-base.webp'))src=officePhoto(managedClubName());$("#app").innerHTML=`${header()}<div class="cinematic"><img src="${src}" alt="${title}">${clubProps('career',{kind})}<div class="cinematicshade"></div><div class="cinematiccopy"><small>${kicker}</small><h1>${title}</h1><p>${text||""}</p>${ticker?`<div class="cinematicticker"><span>${ticker}</span></div>`:""}</div></div><button class="cinematicnext" data-action="runCinematicNext">${nextLabel||"Devam"}</button>`}
export function runCinematicNext(){let a=cinematicNext;cinematicNext=null;if(typeof a=="function")a();else render()}
/* Refactor C2: the transfer list, a player's transfer talk and signing, the old scouting list, cinematics */
defineActions({
 transferSort:d=>showTransferList(undefined,d.sort),
 transferPosition:d=>showTransferList(d.pos),
 transferType:(d,el)=>showTransferList(undefined,undefined,el.value),
 v6Talk:d=>showTransferNegotiation(d.id),
 v6Sign:d=>signTransfer(d.id,+d.fee),
 runCinematicNext:()=>runCinematicNext(),
 bidPlayer:d=>bidPlayer(+d.index),
 newSigningBench:d=>newSigningRole(+d.id,'bench'),
 newSigningReplace:d=>newSigningReplace(+d.id,+d.out),
});
export function starWelcome(name){const club=resolveClubIdentity('career');cinematic("assets/atmosphere/fans-neutral.webp","TESİSLERİN ÖNÜ","TARAFTARLAR YENİ YILDIZI BEKLİYOR",`${name} için kulüp bayrakları yükseldi. Beklenti artık daha yüksek.`,"Kulübe dön",()=>render(),`${name}! ${name}! ${club.name}’a hoş geldin!`,'fans') }
// why a signing cannot go through ("" when it can): the fee must fit the budget, his wage the wage room
export function signingRefusal(x,fee,wage){if(S.budget<fee)return "Bütçe yetersiz.";if(!wageFits(wage))return `Maaş alanı yetersiz: ${x.name} yılda ${money(wage)} istiyor, alan ${money(wageRoom())}.`;return ""}
// the market player joins the squad: his contract and wage, a free shirt number, his profile
export function joinFromMarket(x,wage){let nid=typeof nextPlayerId==='function'?nextPlayerId():Math.max(...S.players.map(p=>+p.id||0))+1;const np={id:nid,name:x.name,age:x.age,pos:x.pos,overall:x.overall,potential:x.potential,fitness:100,morale:84,form:70,relation:62,minutes:0,value:x.price,contract:4,status:"Yeni transfer",goals:0,assists:0,yellow:0,red:0,injury:0,personality:x.star?"Yıldız":"Profesyonel",happiness:86,growth:0,secondary:[],wage};giveShirtNumber(np,S.players);S.players.push(np);if(x.squadRef)takeWonderFromClub(x,np);if(!x.profile)marketProfile(x);np.profile=structuredClone(x.profile);refreshPlayerProfile(np);return np}
export function signTransfer(id,fee){let x=S.v6.transferPool.find(q=>q.id==id);runHooks('beforeSigning',x);const wage=baseWage(x.overall),refusal=signingRefusal(x,fee,wage);if(refusal)return alert(refusal);S.budget-=fee;joinFromMarket(x,wage);S.v6.transferPool=S.v6.transferPool.filter(q=>q.id!=id);pushInbox("Başkan",x.star?"Yıldız transfer tamamlandı":"Transfer tamamlandı",x.star?`${x.name} transferi kulübün vitrinini değiştirdi. Taraftar tesislerin önünde toplandı.`:`${x.name} anlaşması tamamlandı.`,"board");S.fans=Math.min(100,S.fans+(x.star?10:2));save();const club=resolveClubIdentity('career');cinematic("assets/atmosphere/signing-base.webp","İMZA TÖRENİ",`${x.name} ${club.name.toLocaleUpperCase('tr')}’NDA`,x.star?"Başkan, teknik direktör ve yeni yıldız kameraların karşısında.":"Kulüp forması masada. Yeni oyuncu sözleşmesini imzaladı.",x.star?"Taraftar karşılamasına geç":"Kulübe dön",x.star?()=>starWelcome(x.name):()=>render(),x.star?`SON DAKİKA • ${x.name} resmen ${club.name}’da • Taraftarlar tesislerin önünde toplandı`:"",'signing');runHooks('afterSigning',S.players[S.players.length-1],x,fee);
 void playTransferSigning(document.querySelector('.cinematic'), !!x.star);
}
/* V7.9.5 profiles in the career. Players from before profiles: our hand-made squad keeps its own numbers
   (as a fixed offset); academy graduates and market signings, who all came with the same flat numbers,
   are generated properly. */
export const FLAT_STATUSES=["Altyapıdan A takım","Yeni transfer"];
export function ensurePlayerProfiles(){
 for(const p of S.players)if(!p.profile){
  const flat=FLAT_STATUSES.includes(p.status),special=p.personality==="Özel yetenek";
  assignPlayerProfile(p,{keep:!flat,special,type:special?WONDER_TYPES[profilePositionGroup(p.pos)]:undefined});
 }
 for(const x of S.v6?.transferPool||[])if(!x.profile)marketProfile(x);
}
// a market player's profile; the club's star target is a player worth watching: a flair type
export function marketProfile(x){
 const g=profilePositionGroup(x.pos),flair=x.star?{W:'dribbler',CAM:'dribbler',ST:'finisher',CM:'playmaker'}[g]:undefined;
 assignPlayerProfile(x,{seed:hashProfileSeed(`market|${x.id}|${x.name}`),type:flair});
}
/* V7.9.5 the season's wonderkid: at least one every season, somewhere in the league — in our academy (about
   one season in three) or at another club. The scouts find him; he can be followed on the academy screen,
   met on the pitch (he plays for his club) and bought in a transfer window. */
export function ensureSeasonWonder(){
 S.v795??={wonderkids:[],seasons:{}};
 const season=S.season||"2025/26";
 if(!S.v795.seasons[season]){const seed=hashProfileSeed(`wonder|${season}|${S.matchSalt||0}`),r=R(seed);
  S.v795.seasons[season]={week:BALANCE.wonderkid.firstWeek+Math.floor(r()*BALANCE.wonderkid.weekSpan),ours:r()<BALANCE.wonderkid.oursChance,seed,done:false}}
 return S.v795.seasons[season];
}
export function seasonWonderTick(){const plan=ensureSeasonWonder();if(plan.done||S.fixture<plan.week)return null;plan.done=true;return revealWonderkid(plan)}
export function revealWonderkid(plan){
 const r=R(plan.seed^0xa5a5a5),n=S.v795.wonderkids.length+1;
 const pos=['LW','RW','CAM','ST','ST','LW','RW','CM'][Math.floor(r()*8)],type=WONDER_TYPES[profilePositionGroup(pos)];
 const name=MARKET_FIRST_NAMES[Math.floor(r()*MARKET_FIRST_NAMES.length)]+" "+MARKET_LAST_NAMES[Math.floor(r()*MARKET_LAST_NAMES.length)];
 const age=16+Math.floor(r()*2),overall=62+Math.floor(r()*4),potential=91+Math.floor(r()*5);
 const kid={n,name,age,pos,type,season:S.season||"2025/26",week:S.fixture+1,seed:plan.seed};
 if(plan.ours){
  const cand={id:`acwk${n}`,name,age,pos,overall,potential,special:true,type,profileSeed:plan.seed,pinned:true};
  S.v6.academy.unshift(cand);kid.where="academy";kid.academyId=cand.id;kid.club=managedClubName();
  pushInbox("Altyapı Sorumlusu","💎 Bizde bir harika çocuk var",`Hocam, ${name} (${age}, ${pos}, ${PLAYER_TYPES[type].label}). Böylesini yıllardır görmedim. Rapor dosyasında, kararınızı bekliyor; yeni raporlar onun yerini almayacak.`,"player");
 }else{
  const club=OPP[Math.floor(r()*OPP.length)][0],squad=S.opponentSquads[club];
  const p={id:`opp-wk-${n}`,name,age,position:pos,overall,potential,fitness:100,form:72};
  assignPlayerProfile(p,{seed:plan.seed,type,special:true});
  // he goes straight into their first eleven in his position (the man he replaces moves to the bench)
  let idx=squad.slice(0,11).findIndex(q=>q.position===pos);
  if(idx<0)idx=squad.slice(0,11).findIndex(q=>profilePositionGroup(q.position)===profilePositionGroup(pos)&&q.position!=='GK');
  if(idx>=0){kid.replacedId=squad[idx].id;squad.push(squad[idx]);squad[idx]=p}else squad.push(p);
  const offer={id:`v6wk${n}`,name,pos,age,overall,potential,club,price:Math.round(8e6+(potential-86)*1.4e6),happiness:50,star:true,wonder:true,squadRef:p.id,profile:structuredClone(p.profile)};
  refreshPlayerProfile(offer);S.v6.transferPool.unshift(offer);
  kid.where="club";kid.club=club;kid.squadId=p.id;kid.poolId=offer.id;
  pushInbox("Baş Gözlemci","💎 Ligde bir harika çocuk",`${club} A takımına ${age} yaşında bir çocuk çıkardı: ${name} (${pos}, ${PLAYER_TYPES[type].label}). Bütün lig onu konuşuyor. Akademi ekranından takip edebilirsin; transfer döneminde (1–6 ve 18–21. haftalar) teklif yapılabilir.`,"player");
 }
 S.history.push(`💎 ${kid.season}: ${name} (${age}) ${kid.where==="academy"?"bizim altyapımızda":kid.club+" kulübünde"} ortaya çıktı.`);
 S.v795.wonderkids.push(kid);
 return kid;
}
export function wonderSquadPlayer(k){return k?.where==="club"?(S.opponentSquads?.[k.club]||[]).find(p=>p.id===k.squadId)||null:null}
// the market entry follows the real player (his growth at his club)
export function syncWonderOffers(){for(const k of S.v795?.wonderkids||[]){const p=wonderSquadPlayer(k),x=S.v6?.transferPool?.find(q=>q.id===k.poolId);if(p&&x){x.overall=p.overall;x.age=p.age;x.profile=structuredClone(p.profile);refreshPlayerProfile(x);x.price=Math.round(8e6+(x.potential-86)*1.4e6+(p.overall-62)*6e5)}}}
export function takeWonderFromClub(x,np){
 const k=(S.v795?.wonderkids||[]).find(w=>w.poolId===x.id),p=wonderSquadPlayer(k);if(!k)return;
 if(p){np.overall=p.overall;np.potential=p.potential;x.profile=structuredClone(p.profile);
  const squad=S.opponentSquads[k.club],i=squad.indexOf(p),back=squad.findIndex(q=>q.id===k.replacedId);
  if(back>=0&&i>=0){squad[i]=squad[back];squad.splice(back,1)}else if(i>=0)squad.splice(i,1)}
 np.personality="Özel yetenek";k.where="squad";k.playerId=np.id;
}
// a record's stars and moves, for a player who is not in our squad
export function recordMoves(rec){try{return skillMoves('rec','user',rec)}catch(e){return {stars:1,moves:[]}}}
export function wonderRadar(){
 const list=S.v795?.wonderkids||[];ensureSeasonWonder();
 const rows=list.map(k=>{const rec=k.where==="squad"?S.players.find(p=>p.id===k.playerId):k.where==="club"?wonderSquadPlayer(k):S.v6.academy.find(a=>a.id===k.academyId);
  if(!rec)return "";const m=k.where==="academy"?{stars:0,moves:[]}:recordMoves(rec);
  const where=k.where==="squad"?"Bizim kadromuzda":k.where==="academy"?"Bizim altyapı raporunda — karar bekliyor":`${k.club}`;
  const action=k.where==="club"?`<button class=secondary data-action="showMarketProfile" data-id="${k.poolId}">Profil</button>`+(transferOpen()?`<button data-action="v6Talk" data-id="${k.poolId}">Transfer görüşmesi</button>`:`<button class=secondary disabled>Transfer dönemi kapalı</button>`):k.where==="academy"?`<button data-action="academyMeeting" data-id="${k.academyId}">Oyuncuyla görüş</button>`:`<button class=secondary data-action="showPlayerProfile" data-id="${k.playerId}">Profil</button>`;
  return `<div class="card wonder"><b>💎 ${escapeHTML(k.name)}</b> <span class=badge>${k.pos}</span> <small class=ptype>${PLAYER_TYPES[k.type]?.label||""}</small><br><small>${rec.age} yaş • ${where} • OVR ${rec.overall} • POT ${rec.potential}</small>${m.stars?`<div class=skills><span class=skillstars>${'★'.repeat(m.stars)}<i>${'★'.repeat(5-m.stars)}</i></span>${m.moves.slice(0,6).map(x=>`<span class=skillmove>${SKILL_NAMES[x]||x}</span>`).join('')}${m.moves.length>6?`<small class=muted> +${m.moves.length-6}</small>`:''}</div>`:''}${action}</div>`}).join("");
 return `<div class=card><h3>💎 Ligdeki harika çocuklar</h3><p class=muted>${list.length?"Gözlemcilerin takip ettiği çocuklar. Her sezon en az bir tane çıkar; bizde de çıkabilir, rakipte de.":"Bu sezon henüz ortaya çıkmadı. Gözlemciler her sezon en az bir tane bulur — bizim altyapımızda ya da başka bir kulüpte."}</p></div>${rows}`;
}
export function evolvePlayers(){S.players.filter(p=>p.status!="Transfer oldu").forEach(p=>{const before=movesNow(p),ovr0=p.overall;let d=Math.max(0,24-p.age)*.03+((p.form||70)-70)*.012+Math.min(1,(p.minutes||0)/900)*.3-Math.max(0,p.age-(p.pos==='GK'?32:29))*.07;p.growth=(p.growth||0)+d;if(p.growth>=1&&p.overall<p.potential){p.overall++;p.growth-=1;pushInbox("Teknik Ekip",`${p.name} gelişti`,`${p.name} artık OVR ${p.overall}.`,"player")}if(p.growth<=-1&&p.age>=(p.pos==='GK'?33:30)){p.overall--;p.growth+=1}p.happiness=Math.max(20,Math.min(100,(p.happiness??70)+((p.morale||70)-70)*.02));
  // V7.9.5: his attributes follow his overall along his profile, training focus builds on top
  if(p.overall!==ovr0)refreshPlayerProfile(p);trainFocusWeek(p);
  const learned=movesNow(p).filter(m=>!before.includes(m));
  if(learned.length)announceNewMoves(p,learned);
 })}
export function academyFingerprint(p){return [String(p.name||'').trim().toLocaleLowerCase('tr'),p.age,p.pos,p.overall,p.potential].join('|')}
export function ensureAcademyIdentityState(){
 S.v6.academy??=[];S.v6.usedAcademyCandidateIds??=[];S.v6.usedAcademyFingerprints??=[];S.v6.academySerial??=0;
 for(const p of S.players.filter(x=>x.status==="Altyapıdan A takım")){
  const fp=academyFingerprint(p);if(!S.v6.usedAcademyFingerprints.includes(fp))S.v6.usedAcademyFingerprints.push(fp);
  if(p.academyCandidateId&&!S.v6.usedAcademyCandidateIds.includes(p.academyCandidateId))S.v6.usedAcademyCandidateIds.push(p.academyCandidateId);
 }
}
export function generateAcademyCandidate(serial,attempt=0){
 const seed=S.fixture*97+serial*13+attempt*29,special=vr(seed,30)<.03;
 const ov=special?62+Math.floor(vr(seed,31)*5):49+Math.floor(vr(seed,32)*14),pot=special?90+Math.floor(vr(seed,33)*6):66+Math.floor(vr(seed,34)*20);
 const pos=MARKET_POSITIONS[(seed+attempt)%MARKET_POSITIONS.length],profileSeed=hashProfileSeed(`academy|${serial}|${attempt}|${S.matchSalt||0}`);
 // V7.9.5: a real profile from the first report; a wonderkid is a dribbler, a playmaker or a goalscorer by position
 const type=special?WONDER_TYPES[profilePositionGroup(pos)]:pickPlayerType(pos,R(profileSeed));
 return {id:`ac${serial}`,name:MARKET_FIRST_NAMES[(seed+attempt*3)%MARKET_FIRST_NAMES.length]+" "+MARKET_LAST_NAMES[(seed*5+attempt)%MARKET_LAST_NAMES.length],age:15+Math.floor(vr(seed,35)*3),pos,overall:ov,potential:pot,special,type,profileSeed};
}
export function createUniqueAcademyCandidate(){
 ensureAcademyIdentityState();
 const ids=new Set([...S.v6.usedAcademyCandidateIds,...S.v6.academy.map(x=>x.id),...S.players.map(x=>x.academyCandidateId).filter(Boolean)]);
 const prints=new Set([...S.v6.usedAcademyFingerprints,...S.v6.academy.map(academyFingerprint),...S.players.filter(x=>x.status==="Altyapıdan A takım").map(academyFingerprint)]);
 for(let attempt=0;attempt<40;attempt++){
  const serial=S.v6.academySerial++,candidate=generateAcademyCandidate(serial,attempt);
  if(!ids.has(candidate.id)&&!prints.has(academyFingerprint(candidate)))return candidate;
 }
 const serial=S.v6.academySerial++,candidate=generateAcademyCandidate(serial,41);candidate.id=`ac${serial}`;candidate.name+=` ${serial+1}`;return candidate;
}
export function refreshAcademy(first=false){ensureAcademyIdentityState();let a=(S.v6.academy||[]).filter(x=>x.pinned);S.v6.academy=[...a];while(a.length<5){const candidate=createUniqueAcademyCandidate();a.push(candidate);S.v6.academy.push(candidate)}S.v6.academy=a;S.v6.academyCounter=0;if(!first)pushInbox("Altyapı Sorumlusu","Yeni altyapı raporu",a.some(x=>x.special)?"Hocam, bu raporda olağanüstü olabilecek bir çocuk var.":"Yeni oyuncu raporu hazır.","player")}
export function showAcademy(){setModal(null);$("#app").innerHTML=`${header()}<div class="vscene training realimg"><small>ANTRENMAN TESİSLERİ</small><h1>Altyapı Raporu</h1><p>Altyapı sorumlusu son 3–4 maçlık gözlem dosyasını masaya bıraktı.</p></div>${S.v795?.wonderkids?.length?wonderRadar():""}${S.v6.academy.map(a=>`<div class="card ${a.special?"wonder":""}"><b>${a.special?"💎 ":""}${a.name}</b> <span class=badge>${a.pos}</span>${a.type&&PLAYER_TYPES[a.type]?` <small class=ptype>${PLAYER_TYPES[a.type].label}</small>`:""}<br><small>${a.age} yaş • OVR ${a.overall} • POT ${a.special?"ÇOK ÖZEL":Math.max(60,a.potential-5)+"–"+Math.min(95,a.potential+4)}</small>${listStars(recordMoves(academyRecord(a)))}<p class=muted>${a.special?"Altyapı sorumlusu: ‘Hocam, bu çocukta farklı bir şey var.’":"Gözlem: gelişimi yakından takip edilmeli."}</p><button class=secondary data-action="showAcademyProfile" data-id="${a.id}">Profil</button><button data-action="academyMeeting" data-id="${a.id}">Oyuncuyla Görüş</button></div>`).join("")}${S.v795?.wonderkids?.length?"":wonderRadar()}`;decorateMainScreen("academy");}
export function academyMeeting(id){let a=S.v6.academy.find(q=>q.id==id);const name=escapeHTML(a.name);
 const answers=`<button data-action="promoteV6" data-id="${id}" data-tone="warm">Bunu hak ettin. Aramıza hoş geldin.</button><button data-action="promoteV6" data-id="${id}" data-tone="calm">Şimdilik seni yakından görmek istiyorum.</button><button data-action="promoteV6" data-id="${id}" data-tone="pressure">Senden gelecekte çok şey bekliyorum.</button><button class=secondary data-action="showAcademy">Biraz daha takip et</button>`;
 $("#app").innerHTML=`${header()}<main class=appcontent><div class="vscene office realimg"><small>ALTYAPI SORUMLUSUNUN ODASI</small><h1>${name}</h1><p>${a.age} yaşındaki oyuncu kapının yanında heyecanla bekliyor.</p></div></main>${questionTray({label:"Oyuncuyla görüşme",heading:"ALTYAPI GÖRÜŞMESİ",body:`<b>${name}</b> • “Hocam… gerçekten A takımla mı çalışacağım?”`,answers})}`;decorateMainScreen('academy')}
// the academy prospect joins the squad: a youth contract, a free shirt number, his profile; a followed wonderkid is now ours
export function joinFromAcademy(a,morale){let nid=typeof nextPlayerId==='function'?nextPlayerId():Math.max(...S.players.map(p=>+p.id||0))+1;const np={id:nid,academyCandidateId:a.id,name:a.name,age:a.age,pos:a.pos,overall:a.overall,potential:a.potential,fitness:100,morale,form:68,relation:70,minutes:0,value:800000,contract:3,status:"Altyapıdan A takım",goals:0,assists:0,yellow:0,red:0,injury:0,personality:a.special?"Özel yetenek":"Hırslı",happiness:morale,growth:0,secondary:[],academyLocked:true,debutDone:false,wage:academyWage()};giveShirtNumber(np,S.players);S.players.push(np);assignPlayerProfile(np,{seed:a.profileSeed,type:a.type||(a.special?WONDER_TYPES[profilePositionGroup(a.pos)]:undefined),special:a.special});if(a.pinned){const k=(S.v795?.wonderkids||[]).find(w=>w.academyId===a.id);if(k){k.where="squad";k.playerId=np.id}}return np}
export function promoteAcademyPlayer(id,tone){let a=S.v6.academy.find(q=>q.id==id);if(!a)return;ensureAcademyIdentityState();if(!S.v6.usedAcademyCandidateIds.includes(a.id))S.v6.usedAcademyCandidateIds.push(a.id);const fingerprint=academyFingerprint(a);if(!S.v6.usedAcademyFingerprints.includes(fingerprint))S.v6.usedAcademyFingerprints.push(fingerprint);joinFromAcademy(a,tone=="warm"?94:tone=="pressure"?82:88);S.v6.academy=S.v6.academy.filter(q=>q.id!=id);while(S.v6.academy.length<5)S.v6.academy.push(createUniqueAcademyCandidate());pushInbox(`${captainName()} ©`,`${a.name} soyunma odasında`,`${a.name}'ı çocuklarla tanıştırdım hocam. Çok heyecanlı görünüyor. İlk maçında yanında olacağız.`,"player");pushInbox("Altyapı Sorumlusu",`${a.name} A takımda`,`Bir dönem dolmadan kalıcı olarak satılamaz. İlk resmi maçını özellikle takip edeceğim.`,"player");S.history.push(`${a.name}, ${a.age} yaşında A takım kapısından içeri girdi.`);save();cinematic("assets/atmosphere/training-base.webp","İLK A TAKIM ANTRENMANI",a.name+" A TAKIM SAHASINDA",`${captainName()} genç oyuncuyu takım arkadaşlarına tanıtıyor. İlk resmi maçında heyecan seviyesi ayrıca maç motoruna yansıyacak.`,"Kulübe dön","render()")}
/* Refactor C2: academy, its reports and the wonderkid radar */
defineActions({
 showAcademyProfile:d=>showAcademyProfile(d.id),
 academyMeeting:d=>academyMeeting(d.id),
 promoteV6:d=>promoteAcademyPlayer(d.id,d.tone),
 showPlayerProfile:d=>showPlayerProfile(+d.id),
});
export function canEvent(key,gap=3){return !S.cooldowns[key]||S.week-S.cooldowns[key]>=gap}
export function markEvent(key){S.cooldowns[key]=S.week}
export function dynamicCareerEvent(){
 const tired=S.players.find(p=>p.fitness<70&&S.xi.includes(p.id));
 if(S.day===1&&tired&&canEvent('fatigue',2)){markEvent('fatigue');setClock('09:40');return {kind:'dynamic',title:'Sağlık Ekibi Uyarısı',speaker:'Kulüp Doktoru',text:`${tired.name} yorgun görünüyor. Yükünü azaltmazsak maçta düşüş yaşayabilir.`,choices:[['Bugün dinlensin.',`dynRest:${tired.id}`],['Programı normal sürdür.',`dynNormal:${tired.id}`]]}}
 if(S.day===3&&S.results.length>=2&&canEvent('captain',4)){markEvent('captain');setClock('16:20');return {kind:'dynamic',title:'Kaptanla Görüşme',speaker:captainName(),text:'Hocam, soyunma odasının havası sonuçlara çok bağlı. Takıma nasıl yaklaşacağımız önemli.',choices:[['Takımı sen toparla kaptan.','dynCaptain'],['Ben konuşacağım.','dynManager']]}}
 if(S.day===2&&S.week!==3&&S.week%2===0){const meeting=buildPlayerMeeting();if(meeting){setClock('11:20');return meeting;}}
 return null;
}
export function makePreMatchPress(){return createPreMatchPress()}
export function nextEvent(){if(typeof seasonEndCheck==='function'&&seasonEndCheck())return save();if(!(S.week==1&&S.day==1&&!S.history.length)){let de=dynamicCareerEvent();if(de){S.event=de;return save()}}if(S.week==1&&S.day==1&&!S.history.length){S.event={kind:"board",title:"Sezon Başlıyor",speaker:"Yönetim Başkanı",text:"Bu sezon senden rekabetçi bir takım, cesur futbol ve genç oyunculara gerçek fırsatlar bekliyoruz.",choices:[["Hedefimiz üst sıralar.","ambitious"],["Adım adım ilerleyeceğiz.","calm"],["Gençlere güveneceğim.","youth"]]};return save()}
 if(S.day==1){setClock("09:15");S.event={kind:"training",title:`Hafta ${S.week} • Pazartesi`,text:"Takım tesislerde toplandı. Önünde bir antrenman günü var.",choices:[["Taktik çalış","tactics"],["Yoğun fizik çalış","fitness"],["Takım toplantısı yap","meeting"]]};return save()}
 {const o=STORY_DATA.transferOffer,p=playerById(o.playerId);if(S.day==o.day && S.week==o.week && !(S.seasonIndex>0) && p && p.status!=='Transfer oldu'){setClock(o.clock);S.event={kind:"transfer",player:p.id,title:"Transfer Masası",speaker:"Sportif Direktör",text:`${o.club}, ${p.name} için ${bidLabel(o.bid)} teklif etti. Oyuncunun temsilcisi de durumdan haberdar.`,choices:[[`${bidLabel(o.ask)} karşı teklif yap.`,"counter"],["Teklifi reddet.","reject"],[`${bidLabel(o.bid)} kabul et.`,"accept"]]};return save()}}
 if(S.day==2){setClock("10:00");S.event={kind:"office",title:"Teknik Ekip Toplantısı",text:"Yardımcın rakip analizini masaya bırakıyor. Maç planını netleştirmek için zamanın var.",choices:[["Rakibi analiz et.","analysis"],["Oyuncularla ilgilen.","squad"],["Maç planına geç.","plan"]]};return save()}
 if(S.day==3){setClock("14:30");S.event=makePreMatchPress();return save()}
 if(S.day==4){setClock("18:30");let r=currentOpponent(),f=currentFixture();S.event={kind:"matchday",title:"MAÇ GÜNÜ",text:`${f.home?managedClubName():r[0]} — ${f.home?r[0]:managedClubName()}. Soyunma odasına geçmeden önce son kararlarını verebilirsin.`,choices:[["Soyunma odasına gir.","match"],["Dizilişi kontrol et.","formation"],["Maç planını düzenle.","plan"]]};return save()}
 if(S.day==5){setClock("11:00");let key="w"+S.week;if(!S.sundayEvents[key]){let pool=[
["Pazar Gazeteleri","Yerel basın bu haftaki taktik tercihlerini tartışıyor. Özellikle genç oyuncuların aldığı sorumluluk dikkat çekmiş."],
["Taraftar Gündemi","Taraftarlar sosyal medyada takımın son maçtaki temposunu konuşuyor. Tribünlerde beklenti yükseliyor."],
["Teknik Ekip Notu","Yardımcın son maçın fizik verilerini bıraktı. Bazı oyuncuların yükünü yönetmenin faydalı olacağını düşünüyor."],
["Ligden Haberler","Haftanın diğer sonuçları puan tablosunu hareketlendirdi. Rakiplerin form durumları artık daha önemli."],
["Kulüp Koridorları","Yönetim, takımın oyun kimliğinin sonuç kadar önemli olduğunu teknik ekibe yeniden iletti."],
["Gençlerin Haftası",typeof youngestTalentName==='function'&&S.seasonIndex>0?`Altyapı çevresinde genç ${youngestTalentName()} konuşuluyor. A takım antrenmanlarında özgüveni artıyor.`:"Altyapı çevresinde Deniz'in gelişimi konuşuluyor. A takım antrenmanlarında özgüveni artıyor."]
];let pick=pool[(S.week+S.fixture)%pool.length];S.sundayEvents[key]={title:pick[0],text:pick[1]}}let se=S.sundayEvents[key];S.event={kind:"recovery",title:se.title,text:se.text,choices:[["Takımı dinlendir.","rest"],["Maçı analiz et.","review"],["Oyuncularla konuş.","squad"]]};return save()}
 S.day=1;S.week++;nextEvent()}
export function advance(){S.event=null;S.day++;if(S.day>5){S.day=1;S.week++}nextEvent();render()}
export function render(){
 presentation.career3d?.detach();
 presentation.simulation3d?.detach();
 const a=$("#app");setScreenMode();
 if(!S){a.innerHTML=`<div class="hero career-welcome"><img class="career-welcome-mark" src="${import.meta.env?.BASE_URL ?? './'}career-welcome-mark.svg" width="120" height="120" alt=""><h1>FootSteps</h1><p class=muted>Kariyer senin kararlarınla akar.</p>${loadError?`<p role=alert>${escapeHTML(loadError)}</p>`:`<button data-action="newCareer">Yeni Kariyer</button>`}<label class="importlabel secondary">Kariyer Yedeği Yükle<input type=file accept="application/json,.json" data-action="importCareer"></label><p><small>V${GAME_VERSION} • Hisar Matchday</small></p></div>`;return}
 init();restoreActiveMatch();setScreenMode();
 if(M){renderActiveMatch(a);return}
 if(modal=="settings"){showSettings();return}
 if(modal=="formation")a.innerHTML=formationUI();
 else if(modal=="squad")a.innerHTML=squadUI();
 else if(modal=="plan")a.innerHTML=planUI();
 else if(S.seasonEnd&&typeof seasonEndUI==='function')a.innerHTML=seasonEndUI();
 else a.innerHTML=careerUI();
 decorateMainScreen(modal=="squad"?"squad":modal=="plan"||modal=="formation"?"plan":"home");save();
}
export function header(back){let days=["Pzt","Sal","Çar","Cmt","Paz"],club=resolveClubIdentity('career');runHooks('screenDrawn');return `<header class=hisarhead><div class=hisarbrand>${back?`<button class="iconbtn navback" aria-label="Geri: ${escapeHTML(back[0])}" data-action="back" data-to="${escapeHTML(back[1])}"${actionData(back[2])}><span aria-hidden=true>‹</span></button>`:""}${club.logo}<div><b>${escapeHTML(club.name.toLocaleUpperCase('tr'))}</b><small>${escapeHTML(S.season||"2025/26")} • ${S.week}. Hafta</small></div></div><div class=weekstrip>${days.map((d,i)=>`<div class="weekday ${i+1==S.day?"now":i+1<S.day?"done":""}"><span>${i+1<S.day?"✓":i+1}</span><small>${d}</small></div>`).join("")}</div><div class=headtools><button class=iconbtn aria-label="Gelen Kutusu" data-action="showInbox">✉${S.inbox.length?`<i>${Math.min(9,S.inbox.length)}</i>`:""}</button><button class=iconbtn aria-label="Ayarlar" data-action="showSettings">⚙</button></div></header>`}
export function nextMatchSummary(){let r=currentOpponent(),f=currentFixture();return {name:r[0],venue:resolveClubIdentity('stadium',{homeTeam:f.game.home}).stadium,identity:r[9]}}
export function bottomNav(active="home"){const items=[["home","⌂","Ana Sayfa"],["league","♜","Lig"],["squad","●●","Kadro"],["plan","▦","Taktik"],["transfer","⇄","Transfer"],["academy","◇","Akademi"]];return `<nav class=bottomnav aria-label="Ana navigasyon">${items.map(([key,icon,label])=>`<button class="${active==key?'active':''}" data-tab="${key}" ${active==key?'aria-current="page"':''} data-action="goMain" data-section="${key}"><span aria-hidden=true>${icon}</span>${label}</button>`).join('')}</nav>`}
/* Refactor C2: the shell's actions. A back button runs the action its screen names (data-to), with its values. */
defineActions({
 newCareer:()=>{setCareer(fresh());S.matchSalt=newMatchSalt();init();save();render()},
 importCareer:(d,el)=>importCareer(el.files[0]),
 back:(d,el,event)=>{runHooks('navBack');return runAction(d.to,el,event)},
 redraw:()=>render(),
 openHome:()=>{setModal(null);render()},
 openSquad:()=>{setModal('squad');render()},
 openFormation:()=>{setModal('formation');render()},
 showInbox:()=>showInbox(),
 showSettings:()=>showSettings(),
 showV6Transfers:()=>showTransferList(),
 showAcademy:()=>showAcademy(),
 showMarketProfile:d=>showMarketProfile(d.id),
 lineupPlayer:d=>lineupPlayer(+d.id),
 goMain:d=>goMain(d.section),
});
export function formDots(team=managedClubName()){let f=(S.form?.[team]||[]).slice(-5);return `<span class=formdots aria-label="Son maç formu">${[0,1,2,3,4].map(i=>{let value=FORM_TR[f[i]]||"–";return `<i class="${value==='G'?'w':value==='M'?'l':value==='B'?'d':'e'}" title="${value==='G'?'Galibiyet':value==='B'?'Beraberlik':value==='M'?'Mağlubiyet':'Henüz oynanmadı'}">${value}</i>`}).join("")}</span>`}
export function postHighlightsUI(){const last=S.v71?.lastMatch;if(S.event?.kind!=="postpress"||!last)return "";const moments=(last.highlights||last.events?.filter(x=>['goal','chance','save','red','injury'].includes(x.type))||[]).slice(-7);return `<section class=card><h3>Önemli Anlar</h3><p>${escapeHTML(last.home)} ${last.hg}–${last.ag} ${escapeHTML(last.away)}</p>${moments.map(x=>`<div class=comment>${escapeHTML(x.text)}</div>`).join('')||'<p>Önemli pozisyon kaydedilmedi.</p>'}</section>`}
export function careerMatchStatus(){
 if(S.event?.kind==='postpress'||S.day>4)return "Gelecek hafta";
 if(S.day===4)return "Bugün • 18:30";
 return `Maça ${4-S.day} kariyer günü`;
}
export function careerUI(){let e=S.event,n=nextMatchSummary(),f=currentFixture(),inbox=S.inbox.slice(0,3),hot=S.players.filter(p=>p.status!="Transfer oldu").sort((a,b)=>(b.form||0)-(a.form||0)).slice(0,3),club=resolveClubIdentity('career');return `${header()}<main class="appcontent career-home"><div class=career-overview>
<section class=stadiumhero>${stadiumProps(f.game)}${clubProps('awaySupporters',{awayTeam:f.game.away,kind:'away'})}<div class=stadiumshade></div><div class=heroclub>${crest(club.name,58)}<div><small>SIRADAKİ MAÇ · ${careerMatchStatus()}</small><h2>${escapeHTML(club.name)} <b>—</b> ${n.name}</h2><p>${S.fixture+1}. Hafta • ${n.venue} • 18:30</p>${formDots(club.name)}</div>${crest(n.name,48)}</div><button class=goldbtn data-action="openFormation">Maç Önü & Diziliş</button></section>
${typeof starFlashCard=='function'?starFlashCard():''}
<section class=newspaper style="--fan-photo:url('${cssPicture(fanPhoto(club.name))}')"><div class=newspaper-copy><div class=newspaper-heading><small>${escapeHTML(club.name.toLocaleUpperCase('tr'))} GAZETESİ</small><button class="ghost newspaper-agenda" data-action="showWorld" aria-label="Gündem">Gündem</button></div><h2>${S.results.slice(-3).filter(r=>(r.home==managedClubName()?r.hg:r.ag)>(r.home==managedClubName()?r.ag:r.hg)).length>=2?"HEDEF SERİYİ SÜRDÜRMEK":"YENİ HAFTA, YENİ SINAV"}</h2><p>${escapeHTML(e.title)} • ${escapeHTML(e.text)}</p></div></section>
<div class=clubpulse><div><small>YÖNETİM</small><b>${S.board}%</b></div><div><small>TARAFTAR</small><b>${S.fans}%</b></div><div><small>BÜTÇE</small><b>${money(S.budget)}</b></div></div>
<section class=card><div class="row between"><div><small>FORMDA OYUNCULAR</small><h3>Takım Nabzı</h3></div><button class=ghost data-action="openSquad">Kadro</button></div><div class=hotplayers>${hot.map(p=>`<div><b>${p.name}</b><small>${p.pos} • Form ${Math.round(p.form)} • ${Math.round(p.happiness||70)}%</small></div>`).join("")}</div></section>
${e.kind=="press"||e.kind=="postpress"?`<div class=eventvisual><img src="assets/atmosphere/press-club-base.webp" alt="Basın salonu">${clubProps('stadium',{homeTeam:pressHomeTeam(e),kind:'press'})}<span>${e.kind=="press"?"MAÇ ÖNCESİ BASIN":"MAÇ SONU BASIN"}</span></div>`:""}${postHighlightsUI()}
${e.kind==='matchday'?`<div class="atmosphere-locker"><img src="assets/atmosphere/locker-club-base.webp" alt="Soyunma odası">${clubProps('career',{kind:'locker'})}<span>SOYUNMA ODASI</span></div>`:''}
${e.kind==='office'?`<div class="atmosphere-locker atmosphere-office"><img src="${officePhoto(managedClubName())}" alt="Kulüp yönetim odası">${clubProps('career',{kind:'office'})}<span>KULÜP YÖNETİMİ</span></div>`:''}
</div><aside class=career-communication aria-label="İletişim">${decisionTray(e)}
${S.v732?.feedback?`<section class="card conversation-feedback" role="status"><small>🧠 TAKIM TEPKİSİ</small><p>${escapeHTML(S.v732.feedback.text)}</p></section>`:""}
<section class="card career-inbox"><div class="row between"><div><small>GELEN KUTUSU</small><h3>${S.inbox.length?S.inbox.length+" mesaj":"Yeni mesaj yok"}</h3></div><button class=ghost data-action="showInbox">Tümünü Aç</button></div>${inbox.map(m=>`<div class=minimsg><b>${m.from}</b><span>${m.title}</span></div>`).join("")}</section>
</aside></main>${bottomNav("home")}`}
/* V7.6: a career question stays on screen in a tray above the navigation; no scrolling to reach it.
   question: { label, heading and body (HTML, already escaped), answers (the buttons' HTML), foldable }.
   Only the day's decision folds away: folding redraws the home screen. */
export function questionTray(question){
 if(typeof queueMicrotask==='function')queueMicrotask(syncDecisionTray);
 const collapsed=question.foldable&&S.ui?.trayCollapsed;
 const heading=question.foldable?`<button class=traytoggle aria-expanded="${!collapsed}" data-action="toggleDecisionTray"><small>${question.heading}</small><i aria-hidden="true">${collapsed?'▴':'▾'}</i></button>`:`<div class=traytoggle><small>${question.heading}</small></div>`;
 return `<section class="card decision actions focuscard decisiontray${collapsed?' collapsed':''}" aria-label="${question.label}">${heading}<div class=traybody><p>${question.body}</p><div class=traychoices>${question.answers}</div></div></section>`;
}
export function decisionTray(e){
 const answers=e.choices.map(c=>`<button data-action="choose" data-choice="${escapeHTML(c[1])}">${c[1]==='match'?'▶ Maçı başlat':c[0]}</button>`).join("")+(e.kind=="office"?`<button class=goldbtn data-action="completeOfficeDay">Günü Tamamla</button>`:"");
 return questionTray({label:"Bugünün kararı",heading:`${S.clock} • ${escapeHTML(e.title)}`,body:`${e.speaker?`<b>${escapeHTML(e.speaker)}</b> • `:""}${escapeHTML(e.text)}`,answers,foldable:true});
}
export function toggleDecisionTray(){S.ui??={};S.ui.trayCollapsed=!S.ui.trayCollapsed;save();render();}
/* Refactor C2: the home screen's actions (the day's decision, shortcuts) */
defineActions({
 showLeague:()=>showLeague(),
 showWorld:()=>showWorld(),
 toggleDecisionTray:()=>toggleDecisionTray(),
 choose:d=>choose(d.choice),
 completeOfficeDay:()=>completeOfficeDay(),
});
export function syncDecisionTray(){
 if(typeof document==='undefined'||!document.querySelector)return;
 const tray=document.querySelector('.decisiontray'),main=document.querySelector('.appcontent');
 if(!tray||!main)return;
 main.style.paddingBottom=(tray.offsetHeight+16)+'px';
}

export function showInbox(){setModal(null);$("#app").innerHTML=`${header(['Ana Sayfa','redraw'])}<div class="row between"><h1>Gelen Kutusu</h1>${S.inbox.length?`<button class=warn data-action="clearInbox">Tümünü Sil</button>`:""}</div>${S.inbox.length?S.inbox.map((m,i)=>`<div class="card inboxmsg ${m.tone}"><small>${m.time} • HAFTA ${m.week}</small><h3>${m.from} — ${m.title}</h3><p>${m.text}</p>${inboxHighlightButton(m)}<button class=ghost data-action="deleteInbox" data-index="${i}">Sil</button></div>`).join(""):"<div class=card><p>Gelen kutusu boş.</p></div>"}`;decorateMainScreen("home");}
export function deleteInbox(i){S.inbox.splice(i,1);save();showInbox()}
export function clearInbox() {
 return confirmGameDialog({ title: 'Gelen kutusu', message: 'Tüm mesajlar silinsin mi?', action: 'Tümünü sil' }, () => {
  S.inbox = []; save(); showInbox();
 });
}
export function completeOfficeDay(){S.history.push("Teknik ekip toplantısını tamamladın. Maç planı artık hafta boyunca güncellenebilir.");save();advance()}
export function showWorld(){setModal(null);let table=[...S.table].sort((a,b)=>b.pts-a.pts||(b.gf-b.ga)-(a.gf-a.ga)),leader=table[0],formTeam=Object.entries(S.form).sort((a,b)=>b[1].slice(-5).filter(x=>x=="G").length-a[1].slice(-5).filter(x=>x=="G").length)[0];$("#app").innerHTML=`${header(['Ana Sayfa','redraw'])}<h1>Kupa & Gündem</h1><div class=card><h2>Türkiye Kupası</h2><p>${S.v6.cup.alive?S.v6.cup.round:"Elendi"} • ${S.v6.cup.wins} tur galibiyeti</p></div><div class="card story"><h2>📰 Haftanın Manşetleri</h2><p>${leader.n}, ${leader.pts} puanla zirvede.</p><p>${formTeam?formTeam[0]:"Lig"} son haftalarda dikkat çekiyor.</p><p>${currentOpponent()[0]}: ${currentOpponent()[9]}.</p></div><div class=card><h3>${escapeHTML(managedClubName())}</h3>${S.players.slice().sort((a,b)=>b.goals-a.goals).slice(0,5).map(p=>`<div class="row between player"><span>${p.name}</span><span>⚽ ${p.goals} • ${p.minutes}'</span></div>`).join("")}</div>`;decorateMainScreen("league");}
export function showLeague(){setModal(null);ensureLeague();let t=[...S.table].sort((a,b)=>b.pts-a.pts||(b.gf-b.ga)-(a.gf-a.ga)||b.gf-a.gf),round=Math.max(0,S.fixture-1),games=S.leagueSchedule[round]||[];$("#app").innerHTML=`${header()}<h1>Lig Tablosu</h1><div class=card><div class="leaguehead"><span>Takım</span><span>O</span><span>AV</span><span>P</span></div>${t.map((x,i)=>`<div class=leaguerow><span>${i+1}. ${x.n}${formDots(x.n)}</span><span>${x.p}</span><span>${x.gf-x.ga}</span><b>${x.pts}</b></div>`).join("")}</div><div class=card><h3>${round+1}. Hafta Sonuçları</h3>${games.map(g=>`<div class="row between player"><span>${g.home} – ${g.away}</span><b>${g.played?g.hg+"–"+g.ag:"-"}</b></div>`).join("")}</div>`;decorateMainScreen("league");}
export function showSettings(){setModal(null);setModal("settings");$("#app").innerHTML=`${header(['Ana Sayfa','openHome'])}<h1>Ayarlar</h1>${experimentalMatchSetting()}<div class=card><h2>Kariyer</h2><p class=muted>Mevcut kariyer, fikstür, kadro, sonuçlar, oyuncu ilişkileri ve tüm ilerleme bu cihazdan silinir.</p><button class=warn data-action="confirmResetCareer">Kariyeri Sıfırla</button><div class=build-version>FootSteps • V${GAME_VERSION} • MatchEngine V2</div><button class=secondary data-action="exportCareer">Kariyer Yedeği İndir</button><label class="importlabel secondary">Kariyer Yedeği Yükle<input type=file accept="application/json,.json" data-action="importCareer"></label></div>`;decorateMainScreen("home");}
/* Refactor C2: inbox and settings */
defineActions({
 clearInbox:()=>clearInbox(),
 deleteInbox:d=>deleteInbox(+d.index),
 confirmResetCareer:()=>confirmResetCareer(),
 exportCareer:()=>exportCareer(),
});
export function confirmResetCareer(){
 return confirmGameDialog({ title: 'Kariyeri sıfırla', message: 'Tüm kariyer ilerlemesi bu cihazdan kalıcı olarak silinecek.', action: 'Kariyeri sıfırla' }, resetCareer);
}
function resetCareer(){
 localStorage.removeItem("msv4");setLoadError("");setCareer(null);setMatch(null);setModal(null);subOut=null;render();
}
export function contextCards(e){if(e.kind=="matchday"){let r=currentOpponent();return `<div class=card><b>Rakip Analizi</b><p>${analysis(r)}</p><span class=pill>${S.plan.mentality}</span><span class=pill>${S.plan.press} pres</span><span class=pill>${playerById(STORY_DATA.playmaker.playerId)?.name}: ${S.plan.aras}</span></div>`}if(e.kind=="transfer"){let p=S.players.find(x=>x.id==e.player);return `<div class=card><b>${p.name}</b><p>OVR ${p.overall} • ${p.age} yaş • Değer ${money(p.value)} • Moral ${p.morale}</p></div>`}if(e.kind=="player"){let p=S.players.find(x=>x.id==e.player);return `<div class=card><b>Oyuncu ilişkisi ${p.relation}/100</b><p>Moral ${p.morale} • Form ${p.form} • Potansiyel ${p.potential}</p></div>`}if(e.kind=="office"){let r=currentOpponent();return `<div class=card><small>BU HAFTAKİ RAKİP</small><h3>${r[0]}</h3><p>${analysis(r)}</p><span class=pill>${S.plan.mentality}</span><span class=pill>${S.plan.press} pres</span></div>`}return ""}
export function analysis(r){let base=r[9]+`. Hücum ${r[3]}, orta saha ${r[4]}, savunma ${r[5]}, kaleci ${r[6]}.`;if(r[2]=="high")return base+" Savunma çizgisi önde; hızlı koşular arkadaki alanı tehdit edebilir.";if(r[2]=="deep")return base+" Derin blok kuruyor; fiziksel santrfor ve ikinci koşular değerli olabilir.";if(r[2]=="physical")return base+" İkili mücadele ve duran toplarda dikkatli olmak gerekiyor.";return base+" Orta saha üstünlüğü maçın yönünü belirleyebilir."}
export function chooseBase(x){let e=S.event;if(e?.kind==='meeting'&&x.startsWith('meeting:')){const [,id,response]=x.split(':');resolvePlayerMeeting(Number(id),response);return}
 if(x.startsWith("dynPromise:")){let id=+x.split(":")[1],p=S.players.find(q=>q.id==id);p.morale+=5;p.relation+=3;S.promises.push({type:"minutes",player:id,due:S.week+3,atMinutes:p.minutes});S.history.push(`${p.name}'a süre sözü verdin.`);advance();return}
 if(x.startsWith("dynDemand:")){let id=+x.split(":")[1],p=S.players.find(q=>q.id==id);p.form+=2;p.morale-=2;S.history.push(`${p.name}'dan formasını kazanmasını istedin.`);advance();return}
 if(x.startsWith("dynCalm:")){let id=+x.split(":")[1],p=S.players.find(q=>q.id==id);p.morale+=1;S.history.push(`${p.name}'a rotasyondaki rolünü anlattın.`);advance();return}
 if(x.startsWith("dynRest:")){let id=+x.split(":")[1],p=S.players.find(q=>q.id==id);p.fitness=Math.min(100,p.fitness+12);S.history.push(`${p.name} özel olarak dinlendirildi.`);advance();return}
 if(x.startsWith("dynNormal:")){let id=+x.split(":")[1],p=S.players.find(q=>q.id==id);p.form+=1;S.history.push(`${p.name} normal programa devam etti.`);advance();return}
 if(x=="dynCaptain"){S.players.forEach(p=>p.morale=Math.min(100,p.morale+2));S.history.push(`${captainName()} soyunma odasında liderliği üstlendi.`);advance();return}
 if(x=="dynManager"){S.players.forEach(p=>p.relation=Math.min(100,p.relation+1));S.history.push("Takımla doğrudan sen konuştun.");advance();return}
 if(x=="ambitious"){S.board+=2;S.history.push("Yönetime üst sıraları hedeflediğini söyledin.")}
 if(x=="calm"){S.history.push("Yönetime sabırlı bir sezon planı sundun.")}
 if(x=="youth"){S.board+=1;S.promises.push({type:"youth",due:S.week+5});S.history.push("Yönetime genç oyunculara fırsat sözü verdin.")}
 if(x=="tactics"){S.players.forEach(p=>p.form=Math.min(100,p.form+1));S.history.push("Haftaya taktik antrenmanıyla başladın.");advance();return}
 if(x=="fitness"){S.players.forEach(p=>{p.fitness=Math.min(100,p.fitness+4);p.morale=Math.max(40,p.morale-1)});S.history.push("Takım yoğun fizik çalıştı.");advance();return}
 if(x=="meeting"){S.players.forEach(p=>p.morale=Math.min(100,p.morale+2));S.history.push("Takımla kapalı bir toplantı yaptın.");advance();return}
 if(x=="arasCenter"){const p=playerById(STORY_DATA.playmaker.playerId);S.plan.aras="Merkeze yakın";p.relation+=5;p.morale+=4;S.history.push(`${p.name}'a merkezde daha fazla sorumluluk sözü verdin.`);advance();return}
 if(x=="arasFree"){const p=playerById(STORY_DATA.playmaker.playerId);p.relation+=4;S.history.push(`${p.name}'a serbestlik ve güven verdin.`);advance();return}
 if(x=="earn"){const p=playerById(STORY_DATA.playmaker.playerId);p.relation-=2;p.form+=2;S.history.push(`${p.name}'tan formasını sahada kazanmasını istedin.`);advance();return}
 if(x=="counter"){const o=STORY_DATA.transferOffer,p=playerById(o.playerId);e.text=`${o.club} ${bidLabel(o.raisedBid)}'ye çıktı. Sportif direktör son kararını bekliyor.`;e.choices=[[`${bidLabel(o.raisedBid)} kabul et.`,"accept115"],[`${bidLabel(o.ask)}'de ısrar et.`,"insist"],["Masadan kalk.","reject"]];S.history.push(`${p.name} için ${bidLabel(o.ask)} karşı teklif yaptın.`);save();render();return}
 if(x=="accept"||x=="accept115"){const o=STORY_DATA.transferOffer,p=playerById(o.playerId),id=p.id,repl=o.replacementId;let fee=x=="accept"?o.bid:o.raisedBid,oldPos=S.positions[id]||SLOT_POS.ST;S.budget+=fee;S.history.push(`${p.name} ${money(fee)} karşılığında ${o.club}'a satıldı.`);p.status="Transfer oldu";S.xi=S.xi.filter(i=>i!=id);delete S.positions[id];if(!S.xi.includes(repl)){S.xi.push(repl);S.positions[repl]=[...oldPos]}S.clubMood.chairman=`${p.name} satışı sonrası bütçe ${money(S.budget)}`;S.clubMood.dressing=`${p.name}'ın ayrılığı konuşuluyor`;pushInbox("Başkan",`${p.name} transferi`,`Satış tamamlandı. ${money(fee)} gelir elde ettik. Yerine doğru profili bulmanı bekliyorum.`,"board");pushInbox(`${playerById(o.voiceId).name} ©`,"Soyunma odası",`${p.name}'ın gidişi konuşuluyor hocam. Yeni gelecek oyuncunun takıma hızlı uyum sağlaması önemli.`,"player");normalizeFormation();advance();return}
 if(x=="insist"){const o=STORY_DATA.transferOffer,p=playerById(o.playerId);S.history.push(`${o.club} ${bidLabel(o.ask)} talebini kabul etmedi. ${p.name} takımda kaldı.`);p.morale-=3;advance();return}
 if(x=="reject"){const p=playerById(STORY_DATA.transferOffer.playerId);p.morale-=2;S.history.push(`${p.name} için gelen teklifi reddettin.`);advance();return}
 if(x=="analysis"){alert(analysis(currentOpponent()));return}
 if(x=="squad"){setModal("squad");render();return}
 if(x=="plan"){setModal("plan");render();return}
 if(x=="pressCalm"){S.players.forEach(p=>p.morale=Math.min(100,p.morale+1));S.history.push("Basına kontrollü bir mesaj verdin.");advance();return}
 if(x=="pressBold"){S.fans+=2;S.history.push("Basına cesur ve iddialı konuştun.");advance();return}
 if(x=="pressNeutral"){S.history.push("Basına ölçülü ve kapalı bir mesaj verdin.");pushInbox("Basın Sorumlusu","Basın toplantısı","Mesajın kontrollü bulundu.");advance();return}
 if(x=="pressTactical"){S.players.forEach(p=>p.form=Math.min(100,p.form+1));S.history.push("Basında taktik ayrıntılara işaret ettin.");advance();return}
 if(x=="pressTrust"){S.players.forEach(p=>p.morale=Math.min(100,p.morale+2));S.clubMood.dressing="Hocanın güvenini hissediyor";S.history.push("Oyuncularına kamuoyu önünde güvendin.");advance();return}
 if(x=="pressDemand"){S.players.forEach(p=>{p.form=Math.min(100,p.form+1);p.morale=Math.max(45,p.morale-1)});S.history.push("Basın önünde takımdan daha fazlasını istedin.");advance();return}
 if(x=="formation"){setModal("formation");render();return}
 if(x=="match"){startMatch();return}
 if(x=="rest"){S.players.forEach(p=>p.fitness=Math.min(100,p.fitness+12));S.history.push("Maçın ertesi günü takımı dinlendirdin.");advance();return}
 if(x=="review"){S.players.forEach(p=>p.form=Math.min(100,p.form+1));S.history.push("Teknik ekiple maç analizini tamamladın.");advance();return}
 save();advance()}
export function makeTransferMarket(){return [
{name:"Efe Karaca",age:22,pos:"CM",overall:70,potential:79,pace:72,finishing:61,passing:75,dribbling:72,defending:62,physical:68,stamina:78,club:"Beykoz Kalesi",price:6200000},
{name:"Mamadou Keita",age:24,pos:"ST",overall:72,potential:76,pace:86,finishing:75,passing:58,dribbling:73,defending:28,physical:75,stamina:75,club:"Kıyıspor",price:8200000},
{name:"Doruk Akın",age:20,pos:"CB",overall:68,potential:82,pace:69,finishing:31,passing:62,dribbling:55,defending:73,physical:76,stamina:74,club:"Çamlıca 1908",price:5600000},
{name:"Leo N'Diaye",age:23,pos:"LW",overall:71,potential:78,pace:88,finishing:69,passing:66,dribbling:79,defending:35,physical:63,stamina:77,club:"Adalar Spor",price:7400000},
{name:"Mert Ekin",age:27,pos:"RB",overall:70,potential:71,pace:78,finishing:42,passing:67,dribbling:69,defending:70,physical:72,stamina:79,club:"Marmara 1912",price:4800000}
]}
export function showTransfers(){setModal("transfers");$("#app").innerHTML=`${header(['Ana Sayfa','openHome'])}<h1>Transfer Pazarı</h1><div class=card><div class="row between"><span>Bütçe</span><b>${money(S.budget)}</b></div></div>${S.transferList.filter(x=>!x.sold).map((x,i)=>`<div class=card><div class="row between"><div><b>${x.name}</b> <span class=badge>${x.pos}</span><br><small>${x.age} yaş • ${x.club} • <span class=nowrap>OVR ${x.overall} / POT ${x.potential}</span></small></div><b>${money(x.price)}</b></div><p><small>Hız ${x.pace} • Bitiricilik ${x.finishing} • Pas ${x.passing} • Fizik ${x.physical}</small></p><button data-action="bidPlayer" data-index="${i}">Teklif Yap</button></div>`).join("")}`}
export function bidPlayer(i){let x=S.transferList[i],offer=Math.round(x.price*.92);if(S.budget<offer)return alert("Transfer bütçen yetersiz.");let accepted=offer>=x.price*.9;if(!accepted)return alert(`${x.club} teklifi reddetti.`);if(!confirm(`${x.name} için ${money(offer)} teklif kabul edildi. Transferi tamamla?`))return;S.budget-=offer;x.sold=true;let id=Math.max(...S.players.map(p=>p.id))+1,newP={id,name:x.name,age:x.age,pos:x.pos,overall:x.overall,potential:x.potential,pace:x.pace,finishing:x.finishing,passing:x.passing,dribbling:x.dribbling,defending:x.defending,physical:x.physical,stamina:x.stamina,fitness:100,morale:75,form:70,relation:60,minutes:0,value:x.price,contract:3,status:"Takımın parçası",goals:0,assists:0,yellow:0,red:0,injury:0,personality:"Profesyonel",wage:baseWage(x.overall)};assignPlayerProfile(newP,{keep:true});giveShirtNumber(newP,S.players);S.players.push(newP);S.history.push(`${x.name}, ${money(offer)} karşılığında transfer edildi.`);S.clubMood.chairman=`${x.name} transferinden memnun`;S.clubMood.dressing="Yeni transferi karşılıyor";pushInbox("Başkan",`${x.name} transferi`,`Bütçeyi kullandık. Şimdi bu transferin sahada karşılığını görmek istiyorum.`,"board");pushInbox(x.name,"İlk mesaj",`Hocam, burada olduğum için mutluyum. Rolümü ve benden ne beklediğinizi konuşmak isterim.`,"player");pushInbox(`${playerById(STARTING_SQUAD.captain).name} ©`,"Takım kaptanı",`${x.name}'ı takımla tanıştırdık hocam. İlk gün biraz sessiz ama istekli görünüyor.`,"player");save();showTransferArrival(id)}
export function showTransferArrival(id){let p=S.players.find(x=>x.id==id),same=S.xi.map(i=>S.players.find(x=>x.id==i)).filter(x=>x&&positionFit(x,p)>=2);$("#app").innerHTML=`${header()}<div class=transferhero><small>YENİ TRANSFER</small><h1>${p.name}</h1><p>${p.pos} • OVR ${p.overall} • ${p.age} yaş</p></div><div class=card><h3>Sportif Direktör</h3><p>Oyuncu imzayı attı. Kadrodaki rolünü şimdi belirleyebilirsin.</p></div><div class="card decision actions"><button data-action="newSigningBench" data-id="${id}">Önce yedek kulübesinden başlasın</button>${same.map(x=>`<button class=secondary data-action="newSigningReplace" data-id="${id}" data-out="${x.id}">${x.name} (${x.pos}) yerine ilk 11'e al</button>`).join("")}</div>`}
export function newSigningRole(id,role){let p=S.players.find(x=>x.id==id);p.morale+=role=="bench"?0:2;S.history.push(`${p.name} için ilk rol belirlendi: rotasyon.`);save();showTransfers()}
export function newSigningReplace(id,outId){let idx=S.xi.indexOf(outId),slot=S.positions[outId]||defaultPosFor(S.players.find(x=>x.id==outId));if(idx>=0){S.xi[idx]=id;S.positions[id]=[...slot];delete S.positions[outId]}let p=S.players.find(x=>x.id==id),o=S.players.find(x=>x.id==outId);S.history.push(`${p.name}, ${o.name} yerine ilk 11'e yerleştirildi.`);save();setModal("formation");render()}
// V7.9.5 list cards: the 1–5 skill stars at a glance, with how many special moves he has
export function listStars(k){if(!k||!k.stars)return '';const n=k.moves?.length||0;return `<div class=liststars><span class=skillstars aria-label="Yetenek ${k.stars} yıldız">${'★'.repeat(k.stars)}<i>${'★'.repeat(5-k.stars)}</i></span><small>${n?`${n} özel hareket`:'Özel hareketi yok'}</small></div>`}
export function skillLine(p){try{if(typeof skillMoves!=='function')return '';const k=skillMoves(p.id,'user');return `<div class=skills><span class=skillstars aria-label="Yetenek ${k.stars} yıldız">${'★'.repeat(k.stars)}<i>${'★'.repeat(5-k.stars)}</i></span>${k.moves.length?k.moves.map(m=>`<span class=skillmove>${SKILL_NAMES[m]||m}</span>`).join(''):'<small class=muted>Özel hareketi yok</small>'}</div>`}catch(e){return ''}}
/* V7.9.5 player profile: type, every attribute, skill moves, training focus and the next move within reach */
export const ATTR_GROUPS=PLAYER_DATA.attributeGroups;
// the smallest training gain in the focus area (or dribbling) that would unlock a new move, if one is near
export function nextMoveHint(p){
 const focus=TRAINING_FOCUS[p.focus]||TRAINING_FOCUS.dribbling,keep={},now=movesNow(p);
 for(const n of focus.attrs)keep[n]=p[n];
 let hint=null;
 try{for(let k=1;k<=10&&!hint;k++){for(const n of focus.attrs)p[n]=Math.min(99,keep[n]+k);const extra=movesNow(p).filter(m=>!now.includes(m));if(extra.length)hint={k,moves:extra,focus}}}
 finally{Object.assign(p,keep)}
 return hint;
}
export function setTrainingFocus(id,focus){const p=S.players.find(x=>x.id==id);if(!p)return;p.focus=TRAINING_FOCUS[focus]?focus:null;S.history.push(p.focus?`${p.name} için antrenman odağı: ${TRAINING_FOCUS[p.focus].label}.`:`${p.name} için özel antrenman odağı kaldırıldı.`);save();showPlayerProfile(id)}
// V7.9.5 one profile card for any player record: ours, a market player, an academy prospect, a club's wonderkid
export function profileCards(rec,{moves,fresh=[],hint=null,pot=null}={}){
 const k=moves||{stars:1,moves:[]};
 const bar=(n,label)=>{const v=Math.round(rec[n]??0),t=Math.round(rec.profile?.trained?.[n]||0);return `<div class=attr><span>${label}</span><i><b style="width:${Math.max(4,Math.min(100,v))}%"></b></i><em>${v}${t?`<small> +${t}</small>`:""}</em></div>`};
 const special=rec.profile?.special||rec.special;
 return `<div class="card profilehero ${special?"wonder":""}"><small>${rec.pos||rec.position} • ${rec.age} yaş${rec.club?` • ${escapeHTML(rec.club)}`:""}</small><h1>${rec.number!=null?`<span class=shirtno>${rec.number}</span> `:""}${special?"💎 ":""}${escapeHTML(rec.name)}</h1><p><b>${PLAYER_TYPES[rec.profile?.type]?.label||"Oyuncu"}</b> • OVR ${rec.overall} • POT ${pot??rec.potential}</p>
 <div class=skills><span class=skillstars aria-label="Yetenek ${k.stars} yıldız">${'★'.repeat(k.stars)}<i>${'★'.repeat(5-k.stars)}</i></span>${k.moves.length?k.moves.map(m=>`<span class="skillmove${fresh.includes(m)?" newmove":""}">${SKILL_NAMES[m]||m}${fresh.includes(m)?" • YENİ":""}</span>`).join(''):'<small class=muted>Özel hareketi yok</small>'}</div>
 ${hint?`<p class=muted>Sıradaki hareket yakın: ${hint.focus.label} tarafında yaklaşık ${hint.k} puan daha → <b>${hint.moves.map(m=>SKILL_NAMES[m]||m).join(", ")}</b></p>`:""}</div>
 ${rec.gk?`<div class="card attrs"><h3>Kalecilik</h3>${[["reflexes","Refleks"],["handling","Top tutma"],["oneOnOne","Birebir"]].map(([n,l])=>{const v=Math.round(rec.gk[n]??0);return `<div class=attr><span>${l}</span><i><b style="width:${Math.max(4,Math.min(100,v))}%"></b></i><em>${v}</em></div>`}).join("")}</div>`:""}
 ${ATTR_GROUPS.map(([g,list])=>`<div class="card attrs"><h3>${g}</h3>${list.map(([n,l])=>bar(n,l)).join("")}</div>`).join("")}`;
}
export function showPlayerProfile(id){
 const p=S.players.find(x=>x.id==id);if(!p){setModal("squad");render();return}
 const k=(()=>{try{return skillMoves(p.id,'user')}catch(e){return {stars:1,moves:[]}}})(),fresh=p.newMoves||[],hint=nextMoveHint(p);
 $("#app").innerHTML=`${header(['Kadro','openSquad'])}
 ${profileCards(p,{moves:k,fresh,hint})}
 ${profileHighlights(p)}
 <div class="card focus"><h3>Bireysel antrenman odağı</h3><p class=muted>Seçtiğin alanda haftalık ek gelişim sağlar (en fazla +${TRAINING_CAP}). Gençler daha hızlı öğrenir.</p>
 <div class=focusbtns>${Object.entries(TRAINING_FOCUS).map(([key,f])=>`<button class="${p.focus===key?"":"secondary"}" data-action="setTrainingFocus" data-id="${p.id}" data-focus="${key}">${f.label}</button>`).join("")}<button class="${p.focus?"ghost":""}" data-action="setTrainingFocus" data-id="${p.id}">Odak yok</button></div></div>`;
 if(fresh.length){p.newMoves=[];save()}
 decorateMainScreen("squad");
}
// a market player's profile (the transfer list, a club's wonderkid)
export function showMarketProfile(id){
 const x=S.v6.transferPool.find(q=>q.id==id);if(!x){showTransferList();return}
 if(!x.profile)marketProfile(x);
 $("#app").innerHTML=`${header(['Transfer listesi','showV6Transfers'])}
 ${x.wonder?`<div class="card wonder"><b>💎 Ligin harika çocuğu</b><p class=muted>Gözlemcilerin takip ettiği çocuk; kulübünde oynuyor ve hızla gelişiyor.</p></div>`:x.star?`<div class="card star"><b>⭐ YILDIZ HEDEF</b></div>`:""}
 ${profileCards(x,{moves:recordMoves(x)})}
 <div class=card><p><small>Mutluluk ${x.happiness}% • İstenen ≈ ${money(asking(x))}</small></p><button ${transferOpen()?"":"disabled"} data-action="v6Talk" data-id="${x.id}">${transferOpen()?"Transfer görüşmesi":"Transfer dönemi kapalı"}</button></div>`;
 decorateMainScreen("transfer");
}
// an academy prospect's profile, as the academy staff see him today (his potential still a range)
export function academyRecord(a){
 const type=a.type||(a.special?WONDER_TYPES[profilePositionGroup(a.pos)]:pickPlayerType(a.pos,R(hashProfileSeed(`academy-old|${a.id}|${a.name}`))));
 const seed=a.profileSeed??hashProfileSeed(`academy-old|${a.id}|${a.name}`);
 const rec={name:a.name,age:a.age,pos:a.pos,overall:a.overall,potential:a.potential,special:a.special,profile:{type,seed,special:!!a.special,adj:{},trained:{}}};
 return refreshPlayerProfile(rec);
}
export function showAcademyProfile(id){
 const a=S.v6.academy.find(q=>q.id==id);if(!a){showAcademy();return}
 const rec=academyRecord(a),pot=a.special?"ÇOK ÖZEL":Math.max(60,a.potential-5)+"–"+Math.min(95,a.potential+4);
 $("#app").innerHTML=`${header(['Altyapı raporu','showAcademy'])}
 ${profileCards(rec,{moves:recordMoves(rec),pot})}
 <div class=card><p class=muted>${a.special?"Altyapı sorumlusu: ‘Hocam, bu çocukta farklı bir şey var.’":"Altyapı sorumlusunun gözlem notları. A takıma alınırsa bu profille başlar ve oynadıkça gelişir."}</p><button data-action="academyMeeting" data-id="${a.id}">Oyuncuyla Görüş</button></div>`;
 decorateMainScreen("academy");
}
export function squadUI(){return `${header()}<h1>Kadro</h1><div class=career-squad-summary><div class=card><div class="row between"><span>Transfer bütçesi</span><b>${money(S.budget)}</b></div><div class="row between"><span>Yıllık maaş</span><b>${money(wageBill())} / ${money(wageBudget())}</b></div><button class=secondary data-action="requestBoardBudget">Başkanla Bütçe Görüşmesi</button></div><div class=career-squad-actions><button data-action="openFormation">Diziliş</button>${highlightArchiveEntry()}</div></div>${S.players.filter(p=>p.status!="Transfer oldu").map(p=>`<div class=player><div class="row between"><div><span class=shirtno>${p.number}</span> <span class=badge>${p.pos}</span> <b>${p.profile?.special?"💎 ":""}${p.name}${p.id===STARTING_SQUAD.captain?" ©":""}</b>${playerTypeLabel(p)?` <small class=ptype>${playerTypeLabel(p)}</small>`:""}<br><small>${p.age} yaş • OVR ${p.overall} • POT ${p.potential} • Mutluluk ${Math.round(p.happiness||70)}%</small>${skillLine(p)}${p.focus&&TRAINING_FOCUS[p.focus]?`<small class=pfocus>Antrenman: ${TRAINING_FOCUS[p.focus].label}</small>`:""}</div><div><b class=${p.fitness<65?"orange":"green"}>${Math.round(p.fitness)}%</b><br><small>${money(p.wage||0)}/yıl</small></div></div><div><button class=ghost data-action="showPlayerProfile" data-id="${p.id}">Profil</button><button class=ghost data-action="talk" data-id="${p.id}" data-topic="praise">Öv</button><button class=ghost data-action="talk" data-id="${p.id}" data-topic="minutes">Süre sözü</button><button class=ghost data-action="listPlayer" data-id="${p.id}">Satış Listesi</button><button class=ghost data-action="loanPlayer" data-id="${p.id}">Kirala</button></div></div>`).join("")}`}
/* Refactor C2: squad list and player profile */
defineActions({
 setTrainingFocus:d=>setTrainingFocus(+d.id,d.focus??null),
 requestBoardBudget:()=>requestBoardBudget(),
 talk:d=>talk(+d.id,d.topic),
 listPlayer:d=>listPlayer(+d.id),
 loanPlayer:d=>loanPlayer(+d.id),
});
export function listPlayer(id) {
 const player = playerById(id);
 if (player.academyLocked) return alert('Altyapıdan yeni çıktı. Bir dönem dolmadan kalıcı olarak satılamaz; kiralayabilirsin.');
 const factor = .72 + (player.happiness || 70) / 250;
 const fee = Math.round(player.value * factor * (.9 + sessionRandom() * .35));
 return confirmGameDialog({
  title: 'Oyuncuyu sat', message: `${player.name} için yaklaşık ${money(fee)} seviyesinde alıcı bulunabilir.`, action: 'Satışı tamamla',
 }, () => completePlayerSale(player, fee));
}

function completePlayerSale(player, fee) {
 S.budget += fee; player.status = 'Transfer oldu';
 S.xi = S.xi.filter(id => id !== player.id); delete S.positions[player.id];
 pushInbox('Sportif Direktör', `${player.name} satıldı`, `${money(fee)} bonservis geliri transfer bütçesine eklendi.`, 'board');
 save(); render();
}

export function loanPlayer(id) {
 const player = playerById(id);
 return confirmGameDialog({
  title: 'Oyuncuyu kirala', message: `${player.name} sezon sonuna kadar kiralanacak. Maaşının %70’ini kiralayan kulüp karşılayacak.`, action: 'Kirala',
 }, () => completePlayerLoan(player));
}

function completePlayerLoan(player) {
 player.status = 'Kirada'; S.xi = S.xi.filter(id => id !== player.id);
 player.happiness = Math.min(100, (player.happiness || 70) + 4);
 pushInbox('Sportif Direktör', `${player.name} kiralandı`, 'Oyuncunun maaş yükünün %70’i kiralayan kulübe geçti.', 'board');
 save(); render();
}
export function requestBoardBudget(){if(S.week-S.v6.boardBudgetAskedWeek<4)return alert("Başkan kısa süre önce bütçe talebini değerlendirdi. Birkaç hafta beklemelisin.");S.v6.boardBudgetAskedWeek=S.week;let chance=(S.board||50)/100,ok=sessionRandom()<chance;if(ok){let add=Math.round(S.budget*.10);S.budget+=add;S.board=Math.max(20,S.board-2);pushInbox("Başkan","Ek bütçe onaylandı",`Yönetim güveni sayesinde transfer bütçesine ${money(add)} (%10) ekledik. Doğru kullanmanı bekliyorum.`,"board");alert(`Başkan kabul etti: +${money(add)}`)}else{S.board=Math.max(20,S.board-1);pushInbox("Başkan","Bütçe talebi reddedildi","Mevcut kaynakları kullanmanı ve oyuncu satışlarını değerlendirmeni istiyoruz.","board");alert("Başkan bu kez ek bütçeyi onaylamadı.")}save();render()}
export function talk(id,t){let p=S.players.find(x=>x.id==id);if(t=="praise"){p.morale=Math.min(100,p.morale+4);p.relation+=2;alert(`${p.name}: “Teşekkürler hocam.”`)}if(t=="demand"){p.form+=2;p.morale-=1;alert(`${p.name}: “Mesajı aldım hocam.”`)}if(t=="minutes"){p.relation+=2;S.promises.push({type:"minutes",player:id,due:S.week+3,atMinutes:p.minutes});alert(`${p.name}: “Sözünüze güveniyorum hocam.”`)}save();render()}
export function formationUI(){let cards=S.xi.map(id=>{let p=S.players.find(x=>x.id==id);if(!p)return"";let q=S.positions[id]||[50,50];return `<div class=pc style="left:${q[0]}%;top:${q[1]}%" data-action="lineupPlayer" data-id="${id}"><b>${p.name}</b><br>${p.pos} ${Math.round(p.fitness)}%${S.instructions[id]?`<br><i>${S.instructions[id]}</i>`:""}</div>`}).join("");let bench=S.players.filter(p=>!S.xi.includes(p.id)&&p.status!="Transfer oldu");return `${header(['Ana Sayfa','openHome'])}<h1>Saha & Diziliş</h1>${S.event?.kind=="matchday"?`<button class=goldbtn data-action="startMatch">Maça Geç</button>`:""}<div class=career-formation-workspace><p class=muted>Maçtan önce sahadaki oyuncuya dokun → Değiştir. Oyuncu değişince saha ve maç talimatları otomatik güncellenir.</p><div class=pitch>${cards}</div><div class=career-formation-aside><div class=card><h3>Yedekler</h3>${bench.map(p=>`<span class=pill>${p.name} • ${p.pos}</span>`).join("")}</div><div class=card><span class=pill>${S.plan.mentality}</span><span class=pill>${S.plan.press} pres</span></div></div></div>`}
export function lineupPlayer(id){let p=S.players.find(x=>x.id==id);let bench=S.players.filter(x=>!S.xi.includes(x.id)&&x.status!="Transfer oldu");$("#app").innerHTML=`${header(['Diziliş','openFormation'])}<h1>${p.name}</h1><div class=card><span class=badge>${p.pos}</span> <b>OVR ${p.overall}</b><p>Fitness ${Math.round(p.fitness)}% • Moral ${p.morale}</p>${skillLine(p)}</div><div class="card decision actions"><button data-action="replacementList" data-id="${id}">🔄 Değiştir</button><button class=secondary data-action="fieldAction" data-id="${id}">🧠 Oyuncu talimatı</button></div><div class=card><small>YEDEK KULÜBESİ</small>${bench.map(x=>`<div class="row between player"><span>${x.name} • ${x.pos}</span><small>OVR ${x.overall}</small></div>`).join("")}</div>`}
export function replacementList(outId){let out=S.players.find(x=>x.id==outId),bench=S.players.filter(x=>!S.xi.includes(x.id)&&x.status!="Transfer oldu");let ranked=bench.sort((a,b)=>positionFit(out,b)-positionFit(out,a)||b.overall-a.overall);$("#app").innerHTML=`${header(['Oyuncu','lineupPlayer',{id:outId}])}<h1>${out.name} yerine</h1><p class=muted>Maç başlamadan yapılan değişiklik oyuncu değişikliği hakkı sayılmaz.</p><div class=card>${ranked.map(x=>`<button class=secondary data-action="replaceStarter" data-out="${outId}" data-id="${x.id}"><b>${x.name}</b> • ${x.pos} • OVR ${x.overall}${positionFit(out,x)>=2?" • Uygun pozisyon":""}</button>`).join("")}</div>`}
export function positionFit(a,b){let A=a.pos.split("/"),B=b.pos.split("/");if(A.some(x=>B.includes(x)))return 3;if((A.includes("ST")&&B.includes("ST"))||(A.some(x=>["RW","LW","CAM"].includes(x))&&B.some(x=>["RW","LW","CAM"].includes(x)))||(A.some(x=>["CM","CAM"].includes(x))&&B.some(x=>["CM","CAM"].includes(x)))||(A.some(x=>["CB","LB","RB"].includes(x))&&B.some(x=>["CB","LB","RB"].includes(x))))return 2;return 0}
export function replaceStarter(outId,inId){let idx=S.xi.indexOf(outId);if(idx<0)return;let pos=S.positions[outId]||[50,50];S.xi[idx]=inId;S.positions[inId]=pos;delete S.positions[outId];let out=S.players.find(x=>x.id==outId),inn=S.players.find(x=>x.id==inId);S.history.push(`İlk 11 değişikliği: ${inn.name}, ${out.name} yerine.`);save();setModal("formation");render()}
export function fieldAction(id){let p=S.players.find(x=>x.id==id),opts=instructionOptions(p),cur=S.instructions[id]||"Dengeli";$("#app").innerHTML=`${header(['Diziliş','openFormation'])}<h1>${p.name} • ${p.pos}</h1><div class=card><div class="row between"><div><b>OVR ${p.overall}</b><br><small>Hız ${p.pace} • Pas ${p.passing} • Fizik ${p.physical}</small></div><b class=green>${Math.round(p.fitness)}%</b></div></div><div class="card decision actions"><small>OYUNCU TALİMATI</small><p>Mevcut: <b>${cur}</b></p>${opts.map(o=>`<button class="${cur==o?"":"secondary"}" data-action="setInstruction" data-id="${id}" data-instruction="${escapeHTML(o)}">${o}</button>`).join("")}</div>`}
export function instructionOptions(p){let a=["Dengeli"];if(p.pos.includes("ST")){if(p.pace>=78)a.push("Savunma arkasına koş");if(p.physical>=75)a.push("Topu sakla");a.push("Ceza sahasında kal")}if(p.pos.includes("CAM")||p.pos.includes("CM")){if(p.passing>=72)a.push("Merkeze yaklaş ve oyunu kur");a.push("Daha ileri çık");if(p.defending>=60)a.push("Geride kal")}if(p.pos.includes("RW")||p.pos.includes("LW")){a.push("Geniş oyna");if(p.dribbling>=72)a.push("İçe kat et");if(p.pace>=78)a.push("Savunma arkasına koş")}if(["LB","RB"].some(x=>p.pos.includes(x)))a.push("Bindirme yap","Geride kal");if(p.pos.includes("CB"))a.push("Pozisyonunu kor");return [...new Set(a)]}
export function setInstruction(id,text){S.instructions[id]=text;let p=S.players.find(x=>x.id==id);S.history.push(`${p.name} oyuncu talimatı: ${text}.`);save();fieldAction(id)}
export function planUI(){return `${header()}<h1>Maç Planı</h1><div class=card>${tacticsControls("career")}</div><div class=career-plan-aside><button class=secondary data-action="goMain" data-section="formation">Saha & Diziliş</button><div class=card><h2>Maç İçi Planlar</h2><button data-action="schedulePlan">+ Gelecek talimatı ekle</button>${S.scheduled.filter(x=>!x.done).map((x,i)=>`<div class="row between player"><span>⏱ ${x.min}' • ${escapeHTML(x.text)}</span><button class=ghost data-action="deletePlan" data-index="${i}">Sil</button></div>`).join("")||"<p class=muted>Aktif plan yok.</p>"}</div></div>`}
/* Refactor C2: line-up, formation, instructions and the match plan */
defineActions({
 startMatch:()=>startMatch(),
 replacementList:d=>replacementList(+d.id),
 fieldAction:d=>fieldAction(+d.id),
 replaceStarter:d=>replaceStarter(+d.out,+d.id),
 setInstruction:d=>setInstruction(+d.id,d.instruction),
 schedulePlan:()=>schedulePlan(),
 deletePlan:d=>deletePlan(+d.index),
});
export function deletePlan(i){let active=S.scheduled.filter(x=>!x.done),target=active[i];if(target){let real=S.scheduled.indexOf(target);S.scheduled.splice(real,1);save();render()}}
export function schedulePlan(){let text=prompt("Talimat (ör. Presi artır; Can girsin / Serkan çıksın):");let min=+prompt("Kaçıncı dakika civarı?");if(text&&min){S.scheduled.push({text,min,done:false});save();render()}}
function prepareCareerMatchEngine(interactive){
 ensureMatchState();ensureLiveState();
 if(!interactive&&presentation.live3d&&!presentation.live3d.enabled){presentation.live3d.enable();presentation.live3d.setTempo(1);}
 M.oppLineup=opponentLineup(M.userHome?M.away:M.home);
 if(interactive){initializeExperimentalMatch();presentation.live3d?.disable();}else emitPitchKickoff("user");
}
function invalidMatchLineup(){
 if(S.xi.length!==11)return "Maça başlamak için 11 oyuncu seçmelisin.";
 const departed = id => {
  const player=S.players.find(candidate=>candidate.id===id);
  return !player || ["Kirada","Transfer oldu"].includes(player.status);
 };
 if(S.xi.some(departed))return "İlk 11 içindeki ayrılmış oyuncuları değiştir.";
}
function startCareerMatch(interactive){if(M)return render();if(currentFixture().game.played)return alert("Bu fikstürün maçı zaten tamamlandı.");const problem=invalidMatchLineup();if(problem)return alert(problem);
 let r=currentOpponent(),f=currentFixture(),h=f.home;let oppIds=Array.from({length:11},(_,i)=>"o"+i);setMatch({fieldView:"3d",min:0,matchElapsedSeconds:0,speed:1,pitchSchema:731,secondHalf:false,dynamicPositions:{},hg:0,ag:0,home:h?managedClubName():r[0],away:h?r[0]:managedClubName(),userHome:h,active:[...S.xi],oppIds,out:[],story:["Takımlar tünelden çıkıyor. Tribünler ayağa kalktı.",`${playerById(STARTING_SQUAD.captain).name} oyuncuları orta yuvarlakta topladı. Son sözlerini söylüyor.`],shots:[0,0],ont:[0,0],rand:R(interactive?matchSeed():kickoffSeed()),finished:false,pause:false,reason:"",focus:"balanced",mentality:S.plan.mentality,press:S.plan.press,lastStop:0,ballOwner:null,ballSide:"none",ballX:50,ballY:50,commentaryOpen:false,userPossTicks:0,oppPossTicks:0,matchPositions:structuredClone(S.positions),debutShown:[],playerOrders:{}});prepareCareerMatchEngine(interactive);M.startingXI=[...M.active];M.baselineMinutes=Object.fromEntries(S.players.map(p=>[p.id,p.minutes]));if(M.experimental&&simulationViewFailure())fallbackSimulationView(simulationViewFailure());save();render()}
export function startMatch(){return startCareerMatch(true)}
// Explicit historical fixture entry; no normal career action uses this.
export function startLegacyMatch(){return startCareerMatch(false)}
export function radarUserPos(p){let q=S.positions[p.id]||[50,50];return [q[0],100-q[1]]}
export function matchPitch(){
 const dots=S.players.filter(p=>M.active.includes(p.id)).map(p=>{const q=basePitchPosition(p.id,'user'),ins=M.playerOrders?.[p.id];return `<button class="matchdot userdot clickable" data-side="user" data-player="${p.id}" style="--initial-x:${q[0]}%;--initial-y:${q[1]}%" data-action="openMatchPlayer" data-id="${p.id}"><span>${escapeHTML(p.name.slice(0,3).toUpperCase())}</span>${ins?'<em>◆</em>':''}</button>`}).join('');
 const colors=CLUBSTYLE[M.userHome?M.away:M.home]||[paintColors.paletteNeutral_87_2,paintColors.paletteNeutral_13_4];
 const odots=M.oppIds.map(id=>{const q=basePitchPosition(id,'opp'),o=opponentPlayer(id);return `<button class="matchdot oppdot" data-side="opp" data-player="${id}" style="--initial-x:${q[0]}%;--initial-y:${q[1]}%;--opp-primary:${colors[0]};--opp-secondary:${colors[1]}" data-action="openOpponentPlayer" data-id="${id}" aria-label="${escapeHTML(o?.name||id)}"><span>${escapeHTML((o?.name.split(' ').at(-1)||id).slice(0,3).toUpperCase())}</span></button>`}).join('');
 return `<div class="livepitch v73pitch" aria-label="Yatay canlı 2D saha"><div class="pitch-half-line"></div><div class="pitch-center-circle"></div><div class="pitch-box pitch-box-left"></div><div class="pitch-box pitch-box-right"></div><div class="pitch-goal-area pitch-goal-area-left"></div><div class="pitch-goal-area pitch-goal-area-right"></div><div class="pitch-goal pitch-goal-left" aria-label="Sol kale"></div><div class="pitch-goal pitch-goal-right" aria-label="Sağ kale"></div><span class="pitch-direction">${M.secondHalf?'← '+escapeHTML(managedClubName().toLocaleUpperCase('tr'))+' HÜCUMU':escapeHTML(managedClubName().toLocaleUpperCase('tr'))+' HÜCUMU →'}</span>${dots}${odots}<div class="ball-shadow" aria-hidden="true"></div><div class=liveball aria-label="Top">●</div><span class=pitch-action hidden></span><div class=pitch-goal-overlay hidden><img src="assets/atmosphere/fans-neutral.webp" alt="Gol atmosferi"><div class=goal-club-props></div><strong>GOOOL!</strong><small></small></div></div>`;
}
export function halfTimeUI(){
 const tired=S.players.filter(p=>M.active.includes(p.id)).sort((a,b)=>a.fitness-b.fitness).slice(0,3);
 const choices=[['stats','İstatistik'],['analysis','Analiz'],['players','Oyuncular'],['tactics','Taktik']];M.halfTab??='analysis';
 const body=M.halfTab==='stats'?matchStatsUI():M.halfTab==='players'?`<div class=card>${tired.map(p=>`<p>${escapeHTML(p.name)} • Fitness %${Math.round(p.fitness)} • Puan ${finite(M.playerStats[p.id]?.rating,6.5).toFixed(1)}</p>`).join('')}<button data-action="subUI">🔄 Değişiklik</button></div>`:M.halfTab==='tactics'?`<div class=card>${tacticsControls()}</div>`:`<div class=card><h3>Yardımcı Antrenör</h3><p>${escapeHTML(halfTimeAdvice())}</p><p>Şut ${M.shots[userSide()]}–${M.shots[1-userSide()]} • xG ${M.stats.xg[userSide()].toFixed(2)}–${M.stats.xg[1-userSide()].toFixed(2)}</p></div>`;
 return `<div class="halftime"><h2>DEVRE ARASI</h2><p>${escapeHTML(M.home)} <b>${M.hg}–${M.ag}</b> ${escapeHTML(M.away)}</p><div class=half-tabs>${choices.map(([key,label])=>`<button class="${M.halfTab===key?'active':'secondary'}" data-action="halfTab" data-key="${key}">${label}</button>`).join('')}</div><div class=halftime-content>${body}</div><div class="card half-talk"><h3>Soyunma Odası</h3><button data-action="teamTalk" data-tone="belief">Takımı öv</button><button data-action="teamTalk" data-tone="demand">Daha fazlasını iste</button><button data-action="teamTalk" data-tone="calm">Sakinleştir</button><button data-action="teamTalk" data-tone="angry">Sert konuş</button></div><button class=secondary data-action="subUI">🔄 Oyuncu Değişikliği</button></div>`;
}
function enableLegacyView(){
 presentation.live3d?.enable();
 presentation.live3d?.setTempo(1);
}
export function setMatchView(view){
 if(!M||!["2d","3d"].includes(view))return;
 if(M.experimental&&view==='3d'&&simulationViewFailure()){fallbackSimulationView(simulationViewFailure());return;}
 if(M.experimental && view==='2d')setCareerControl(M,false);
 if(!M.experimental && view==='3d')enableLegacyView();
 M.fieldView=view;render();
}
export function matchViewOptions(){
 return `<div class="field-view-options" role="group" aria-label="Saha görünümü">${["2d","3d"].map(v=>`<button class="${(M.fieldView||"3d")===v?"active":"secondary"}" aria-pressed="${(M.fieldView||"3d")===v}" data-action="setMatchView" data-view="${v}">${v.toUpperCase()}</button>`).join("")}</div>`;
}
export function matchFieldView(){
 if(M.experimental)return `${simulationViewNotice()?`<p role=status>${escapeHTML(simulationViewNotice())}</p>`:''}${M.fieldView==='3d'?'<div id="sim-3d-host"><p role=status>3D saha hazırlanıyor…</p></div>':experimentalPitch()}`;
 return M.fieldView==="3d"?'<div id="career-3d-host"></div>':matchPitch();
}
export function matchUI(){
 const presentationPending=livePresentationPending(),presentationDone=M.finished&&!presentationPending,halfReady=M.reason==='half'&&!presentation.live3d?.halfPending;
 ensureMatchState();ensureLiveState();const visualStats=!M.experimental&&presentation.live3d?.enabled?currentPitchState().eventStatistics:null,poss=visualStats?.possession||matchPossession(),tabs=[['details','Detaylar'],['pitch','Saha'],['stats','İstatistik'],['tactics','Taktik']];
 const fieldActive=M.activeTab==='pitch'&&!halfReady;
 const scheduled=M.pause&&!halfReady?scheduledPlanCard():'';
 let body=halfReady?halfTimeUI():M.activeTab==='details'?matchDetailsUI():M.activeTab==='stats'?matchStatsUI():M.activeTab==='tactics'?`<section class=matchtactics><h2>Maç İçi Taktik</h2>${tacticsControls()}<button class=secondary data-action="subUI">🔄 Oyuncu Değişikliği</button></section>`:`${matchFieldView()}`;
 return `<div class="matchscreen premium v72 v73 ${fieldActive?'field-active':''}"><header class=matchscore>${crest(M.home,32)}<div><small><span id=live-clock>${matchClock()}</span> • ${presentationDone?'MAÇ BİTTİ':presentationPending?'SON AKSİYONLAR':halfReady?'DEVRE ARASI':M.pause?'MAÇ DURAKLATILDI':'CANLI'}</small><div class=scoreline><span>${M.home}</span><strong id=live-score>${(presentationPending?currentPitchState().eventScore||[M.hg,M.ag]:[M.hg,M.ag]).join("–")}</strong><span>${M.away}</span></div></div>${crest(M.away,32)}</header>${halfReady?'':`<div class=matchtabs role=tablist aria-label="Maç ekranı">${tabs.map(([key,label])=>`<button id="tab-${key}" role=tab aria-selected="${M.activeTab===key}" aria-controls="match-panel" data-action="switchMatchTab" data-key="${key}">${label}</button>`).join('')}</div>`}<div class=matchbody>${scheduled}<div id=match-panel role=tabpanel>${body}</div>${M.injuryFeedback&&M.pause?`<div class="card substitution-feedback">${escapeHTML(M.injuryFeedback)}</div>`:''}${matchAssistantNoteUI(halfReady)}<section class="card story commentarybox"><div class="row between"><h3>Canlı Maç</h3><div class=liveactions><button class=ghost data-action="toggleCommentary">${M.commentaryOpen?'Küçült':'Tümü'}</button><button class=ghost data-action="subUI" ${M.finished?'disabled':''}>🔄 Değişiklik</button></div></div><div data-live-commentary class="${M.commentaryOpen?'commentaryscroll':'commentaryshort'}">${liveCommentaryLines().map(x=>`<div class=comment>${escapeHTML(x)}</div>`).join('')}</div></section>${fieldActive?`<details class="field-metrics"><summary>Oyuncular ve maç bilgileri</summary>${matchFitnessUI()}<div class=statgrid><div class=stat><small>ŞUT</small><b>${(visualStats?.shots||M.shots).join("–")}</b></div><div class=stat><small>TOPLA</small><b>${poss[0]}%–${poss[1]}%</b></div><div class=stat><small>xG</small><b>${(visualStats?.xg||M.stats.xg).map(x=>x.toFixed(2)).join("–")}</b></div></div></details>`:''}</div><div class=matchcontrols>${presentationDone?`<button data-action="finishMatch">Maç Sonuna Geç</button>`:halfReady?`<button data-action="startSecondHalf">▶ İKİNCİ YARIYI BAŞLAT</button>`:livePlaybackPaused()?`<button data-action="resumeLive">▶ MAÇA DÖN</button><button class=secondary data-action="openDecisionSheet">📣 Kenardan Seslen / Müdahale</button>`:`<button data-action="pauseLive">⏸ ${fieldActive&&M.experimental&&M.fieldView==='3d'?'DURAKLAT':'MÜDAHALE'}</button>`}${experimentalSkipControl()}<div class="match-playback-options"><div class=speed-options role=group aria-label="Maç hızı">${[0.5,1,2].map(x=>`<button class="${M.speed===x?'active':'secondary'}" aria-pressed="${M.speed===x}" data-action="setMatchSpeed" data-value="${x}">${x}×</button>`).join('')}</div>${matchViewOptions()}</div></div></div>`;
}
/* Refactor C2: the match screen, half time, the manager's decisions, player orders and substitutions */
defineActions({
 openMatchPlayer:d=>openMatchPlayer(+d.id),
 openOpponentPlayer:d=>openOpponentPlayer(d.id),
 subUI:()=>subUI(),
 subOut:d=>{subOut=+d.id;subUI()},
 doSub:d=>doSub(+d.id),
 halfTab:d=>{M.halfTab=d.key;render()},
 teamTalk:d=>teamTalk(d.tone),
 setMatchView:d=>setMatchView(d.view),
 toggleCommentary:()=>{M.commentaryOpen=!M.commentaryOpen;render()},
 showMatchTactics:()=>switchMatchTab('tactics'),
 finishMatch:()=>finishMatch(),
 startSecondHalf:()=>startSecondHalf(),
 resumeLive:()=>{presentation.simulation3d?.returnFromPausePanel();resumeLive()},
 pauseLive:()=>{if(!presentation.simulation3d?.pauseFromMatchControls())pauseLive();},
 openDecisionSheet:()=>openDecisionSheet(),
 setMatchSpeed:d=>setMatchSpeed(+d.value),
 setMatchOrder:d=>setMatchOrder(+d.id,d.order),
 shoutLive:d=>d.id==null?shoutLive(d.shout):shoutLive(d.shout,+d.id),
 applyScheduled:()=>applyScheduled(),
 delayScheduled:()=>delayScheduled(),
 skipScheduled:()=>skipScheduled(),
 resume:d=>resume(d.mode),
 playerInstruction:d=>playerInstruction(d.key,+d.id),
});
function startExperimentalSecondHalfUI(){M.pause=false;M.reason='';M.lifecycle='RUNNING_SECOND_HALF';resumeExperimentalMatch();save();render();}
export function startSecondHalf(){if(!M||M.reason!=='half'||livePresentationPending())return;if(M.experimental)return startExperimentalSecondHalfUI();if(M.requiredSubstitution)resolveUnfillableSubstitution();if(M.requiredSubstitution&&M.active.includes(M.requiredSubstitution.playerId)){alert("Sakatlanan oyuncu devam edemiyor. Önce oyuncu değişikliği yapın.");return}M.pause=false;M.reason='';M.lifecycle='RUNNING_SECOND_HALF';M.matchElapsedSeconds=2700;resetPitchHalf();emitPitchKickoff("opp");save();render()}

export function openMatchPlayer(id){
 const p=S.players.find(x=>x.id===id);if(!M||!p||!M.active.includes(id))return;
 beginMatchOverlay();ensureMatchState();const role=M.matchRoles[id],cur=M.playerOrders[id]||S.instructions[id]||"Dengeli",opts=matchOrderOptions(p,role),rating=finite(M.playerStats[id]?.rating,6.5).toFixed(1);
 $("#app").innerHTML=`<section class=playerorderoverlay role=dialog aria-modal=true aria-label="Oyuncu talimatı"><div class=playerorderhead><button class=ghost data-action="closeMatchOverlay">‹ Maça dön</button><span>⏸ ${matchClock()} • ${M.hg}–${M.ag}</span></div><div class=playerhero><small>${p.pos} • Rol: ${role}</small><h1>${escapeHTML(p.name)}</h1><p>Fitness <b>%${Math.round(p.fitness)}</b> • Maç puanı <b>${rating}</b><br>Şut: <b>${M.playerStats[id]?.shots||0}</b> • Topla buluşma: <b>${M.playerStats[id]?.touches||0}</b><br>Pas: <b>${M.playerStats[id]?.passesCompleted||0}/${M.playerStats[id]?.passesAttempted||0}</b> • Kilit pas: <b>${M.playerStats[id]?.keyPasses||0}</b><br>Dripling: <b>${M.playerStats[id]?.dribbles||0}/${M.playerStats[id]?.dribblesAttempted||0}</b> • Müdahale: <b>${M.playerStats[id]?.tackles||0}</b> • Mesafe: <b>${finite(M.playerStats[id]?.distanceKm,0).toFixed(1)} km</b>${M.experimental?`<br>Topsuz koşu: <b>${M.playerStats[id]?.runs||0}</b> • İlerletici pas: <b>${M.playerStats[id]?.progressivePasses||0}</b>`:''}</p><p>Mevcut talimat: <b>${escapeHTML(cur)}</b></p></div><div class="card decision actions"><small>BİREYSEL TALİMAT</small>${opts.map(o=>`<button ${M.finished?'disabled':''} class="${cur===o.label?'selected':''}" data-action="setMatchOrder" data-id="${id}" data-order="${o.key}">${o.label}<small>${o.desc}</small></button>`).join('')}<button class=secondary data-action="shoutLive" data-shout="brave" data-id="${id}">📣 Daha cesur oyna</button><button class=secondary data-action="subOut" data-id="${id}" ${M.finished?'disabled':''}>Oyuncuyu Değiştir</button></div></section>`;save();
}
export function setMatchOrder(id,key){if(!M||M.finished||!M.active.includes(id))return;const p=S.players.find(x=>x.id===id),option=matchOrderOptions(p,M.matchRoles[id]).find(x=>x.key===key);if(!option)return;M.orderKeys[id]=key;M.playerOrders[id]=option.label;M.focus=key+":"+id;matchEvent("order",`🧠 ${M.min}' ${p.name}: ${option.label}.`,{playerId:id});save();closeMatchOverlay()}
export function openDecisionSheet(){if(!M||M.finished)return;if(livePresentationPending())presentation.live3d.setTerminalPaused(true);else{M.pause=true;M.reason=M.reason==='injury'?'injury':'manual';}save();$("#app").innerHTML=`<div class=decisionoverlay><div class=decisiontop><span>⏸ ${matchClock()} • MAÇ DURAKLATILDI</span><b>${M.home} ${M.hg}–${M.ag} ${M.away}</b><button class=ghost data-action="redraw">✕</button></div>${managerDecisionCard()}</div>`}
function scheduledPlanCard() {
 const plan = dueMatchPlan();
 if (!plan) return '';
 return `<section class="card actions" aria-label="Planlı talimat"><p>📋 ${escapeHTML(plan.text)}</p><button data-action="applyScheduled" data-size="sm">Planı uygula</button><button class="secondary" data-action="delayScheduled" data-size="sm">${SCHEDULED_DELAY_MINUTES} dakika ertele</button><button class="ghost" data-action="skipScheduled" data-size="sm">Atla</button></section>`;
}
export function managerDecisionCard(){return `<div class="card decision actions"><h2>🧠 Teknik Direktör Müdahalesi</h2>${M.reason==='injury'?'<p>Sakatlanan oyuncuyu değiştirdikten sonra maça dön.</p>':''}${scheduledPlanCard()}<button data-action="subUI">🔄 Oyuncu değişikliği</button><button data-action="showMatchTactics">⚙ Taktik</button><h3>📣 Kenardan Seslen</h3>${[['calm','Sakin olun!'],['forward','Öne çıkın!'],['press','Presi artırın!'],['hold','Topu tutun!'],['brave','Daha cesur!'],['fight','Sonuna kadar!']].map(([key,label])=>`<button class=secondary data-action="shoutLive" data-shout="${key}">${label}</button>`).join('')}<button data-action="resumeLive">▶ MAÇA DÖN</button></div>`}
export function matchDecision(){if(M.reason=="half")return `<div class="card decision actions"><small>SOYUNMA ODASI</small><h2>Devre Arası Konuşması</h2><button data-action="teamTalk" data-tone="belief">Bu maçı kazanabiliriz, kendinize güvenin.</button><button data-action="teamTalk" data-tone="calm">Sakin kalın, planımıza devam edin.</button><button data-action="teamTalk" data-tone="angry">Daha fazlasını bekliyorum!</button><button class=secondary data-action="subUI">🔄 Oyuncu değişikliği</button></div>`;if(M.reason=="kickoff")return `<div class="card decision actions"><h2>Son Talimat</h2><button data-action="resume" data-mode="normal">Planı uygula</button><button data-action="resume" data-mode="safe">Risk yok, sakin başlayın</button><button data-action="resume" data-mode="press">İlk dakikadan önde basın</button></div>`;let due=S.scheduled.find(x=>!x.done&&M.min>=x.min),actions=dynamicMatchActions();return `<div class="card decision actions"><h2>${due?"📋 Planladığın talimat":"🧠 Menajer Kararı"}</h2>${due?`<p><b>${due.text}</b> • ${due.min}' civarı</p><button data-action="applyScheduled">Şimdi uygula</button><button data-action="delayScheduled">5 dakika ertele</button>`:""}<button data-action="resume" data-mode="continue">Böyle devam</button>${actions.map(a=>`<button data-action="playerInstruction" data-key="${a.key}" data-id="${a.id}">${a.label}</button>`).join("")}<button data-action="resume" data-mode="attack">Daha cesur oyna</button><button data-action="resume" data-mode="safe">Risk alma</button><button data-action="subUI">🔄 Oyuncu değişikliği</button></div>`}
export function dynamicMatchActions(){let ps=S.players.filter(p=>M.active.includes(p.id)),a=[];let strikers=ps.filter(p=>p.pos.split("/").includes("ST"));for(let p of strikers){if(p.pace>=80)a.push({key:"runBehind",id:p.id,label:`${p.name} savunma arkasına koşsun`});if(p.physical>=78)a.push({key:"holdUp",id:p.id,label:`${p.name} topu saklasın`});if(p.finishing>=75)a.push({key:"box",id:p.id,label:`${p.name} ceza sahasında kalsın`})}let creators=ps.filter(p=>["CAM","CM"].some(q=>p.pos.split("/").includes(q))&&p.passing>=74);for(let p of creators.slice(0,2))a.push({key:"central",id:p.id,label:`${p.name} merkeze yaklaşıp oyunu kursun`});let wings=ps.filter(p=>["RW","LW"].some(q=>p.pos.split("/").includes(q))&&p.pace>=80);if(wings[0])a.push({key:"wide",id:wings[0].id,label:`${wings[0].name} geniş oynayıp bire bir arasın`});return a.slice(0,5)}
export function playerInstruction(key,id){const p=S.players.find(x=>x.id===id);if(!p||!M.active.includes(id))return;key=key==='central'?'creator':key;const opt=matchOrderOptions(p,M.matchRoles[id]).find(o=>o.key===key);if(opt){M.orderKeys[id]=key;M.playerOrders[id]=opt.label;matchEvent('order',`🧠 ${M.min}' ${p.name}: ${opt.label}.`,{playerId:id});}save();render()}
function teamTalkScore(player) { return player.morale + (player.motivation ?? 50); }
function applyTeamTalkTone(players, tone) {
 const effects={
  demand:{morale:1,story:"🗣 Takımdan daha fazlasını istedin."},
  belief:{morale:2,story:"🗣 Devre arasında takıma güven aşıladın."},
  calm:{morale:0,story:"🗣 Takımdan sakin kalıp plana bağlı kalmasını istedin."},
  angry:{morale:-1,story:"🗣 Soyunma odasında daha fazlasını talep ettin."},
 };
 const effect=effects[tone];
 if(!effect)return;
 for(const player of players){player.morale=Math.min(100,player.morale+effect.morale);if(tone==='angry')player.form+=1;}
 M.story.push(effect.story);
}
export function teamTalk(tone) {
 const players=S.players.filter(player=>M.active.includes(player.id));
 const previous=new Map(players.map(player=>[player.id,teamTalkScore(player)]));
 applyConversationEffect("halfTime",tone,players);
 applyTeamTalkTone(players,tone);
 if(M.experimental)matchEvent("teamTalk",`${M.min}' Devre arası konuşması.`,{tone,moraleChanges:players.map(player=>({id:player.id,delta:teamTalkScore(player)-previous.get(player.id)}))});
 save();render();
}
const QUICK_MATCH_DECISIONS = { safe: ['mentality', 'Temkinli'], press: ['press', 'Yüksek'], attack: ['mentality', 'Cesur'] };
export function resume(decision) {
  if (!M || M.finished) return;
  const tactic = QUICK_MATCH_DECISIONS[decision];
  if (tactic) {
    if (M.experimental) setMatchTactic(...tactic);
    else M[tactic[0]] = tactic[1];
  }
  resumeLive();
}
export function flow(){if(!M||M.pause)return;advanceLive(1);render()}
export function applyScheduled() {
 const plan = dueMatchPlan();
 if (!plan) return;
 const tactic = scheduledTeamTactic(plan.text);
 if (tactic) return applyScheduledTactic(plan, tactic);
 const substitution = scheduledSubstitution(plan.text);
 if (substitution) return applyScheduledSubstitution(plan, substitution);
 alert('Bu talimat tanınmadı. Taktik ekranından uygula veya planı ertele.');
}

function applyScheduledTactic(plan, [key, value]) {
 const alreadyActive = M[key] === value;
 setMatchTactic(key, value);
 finishScheduledPlan(plan, alreadyActive ? 'Plan zaten etkin' : 'Plan uygulandı');
}

function applyScheduledSubstitution(plan, names) {
 const incoming = scheduledIncomingPlayer(names.incoming);
 const outgoing = incoming && scheduledOutgoingPlayer(incoming, names.outgoing);
 if (!outgoing) {
  alert('Plana uygun oyuncu bulunamadı. Oyuncu değişikliğini kendin seç.');
  return;
 }
 subOut = outgoing.id;
 doSub(incoming.id, undefined, () => finishScheduledPlan(plan, M.experimental ? 'Değişiklik talebi alındı' : 'Plan uygulandı'));
}

function scheduledIncomingPlayer(name) {
 return S.players.find(player => normalizePlanText(player.name) === name && !M.active.includes(player.id) &&
  !M.out.includes(player.id) && !M.sentOff.includes(player.id) && !(player.injury > 0) &&
  !['Transfer oldu', 'Kirada'].includes(player.status));
}

function scheduledOutgoingPlayer(incoming, name) {
 const active = S.players.filter(player => M.active.includes(player.id));
 if (name) return active.find(player => normalizePlanText(player.name) === name);
 return active.filter(player => positionPenalty(incoming, M.matchRoles[player.id]) >= .7)
  .sort((first, second) => first.fitness - second.fitness)[0];
}

function finishScheduledPlan(plan, result) {
 plan.done = true;
 matchEvent('order', `✅ ${M.min}' ${result}: ${plan.text}`);
 save();
 render();
}

export function skipScheduled() {
 const plan = dueMatchPlan();
 if (plan) finishScheduledPlan(plan, 'Plan atlandı');
}

export function delayScheduled() {
 const plan = dueMatchPlan();
 if (!plan) return;
 plan.min = M.min + SCHEDULED_DELAY_MINUTES;
 M.story.push(`⏱ Plan ${SCHEDULED_DELAY_MINUTES} dakika ertelendi.`);
 save();
 render();
}
// the player picked to go off in the substitution screen
export let subOut=null;
export function setSubOut(id){return subOut=id}
export function subUI(){
 if(!M||M.finished)return;beginMatchOverlay();
 if(M.requiredSubstitution&&M.active.includes(M.requiredSubstitution.playerId))subOut=M.requiredSubstitution.playerId;
 const on=S.players.filter(p=>M.active.includes(p.id)),bench=S.players.filter(p=>!M.active.includes(p.id)&&!M.out.includes(p.id)&&!M.sentOff.includes(p.id)&&p.status!=="Transfer oldu"&&p.status!=="Kirada"&&!(p.injury>0)),out=on.find(p=>p.id===subOut);
 if(!out)subOut=null;
 $("#app").innerHTML=`<section class=playerorderoverlay role=dialog aria-modal=true aria-label="Oyuncu değişikliği"><div class=playerorderhead><button class=ghost data-action="closeMatchOverlay">‹ Maça dön</button><span>⏸ ${matchClock()} • ${M.hg}–${M.ag}</span></div><h1>Oyuncu Değişikliği</h1>${out?`<div class="card decision"><small>ÇIKAN</small><h2>${out.name} • ${out.pos}</h2><p>Rol: ${M.matchRoles[out.id]} • Fitness %${Math.round(out.fitness)}</p></div>`:`<p>Önce çıkacak oyuncuyu seç.</p>`}<div class=card><h3>Sahadakiler</h3><div class=subplayers>${on.map(p=>`<button class="${p.id===subOut?'selected':'secondary'}" data-action="subOut" data-id="${p.id}"><b>${p.name}</b><span>${p.pos} · Fitness %${Math.round(p.fitness)}</span></button>`).join('')}</div></div><div class=card><h3>GİREN</h3><div class=subplayers>${bench.map(p=>`<button ${out?'':'disabled'} class=secondary data-action="doSub" data-id="${p.id}"><b>${p.name}</b><span>${p.pos} · Fitness %${Math.round(p.fitness)}</span>${out&&positionPenalty(p,M.matchRoles[out.id])<1?'<small>⚠ Pozisyon uyumsuzluğu</small>':''}</button>`).join('')||'<p>Uygun yedek oyuncu yok.</p>'}</div></div></section>`;save();
}
export function doSub(id, approvedOutId, onAccepted){
 if(!M||M.finished)return false;
 const out=S.players.find(p=>p.id===subOut),incoming=S.players.find(p=>p.id===id);
 if(!out||!M.active.includes(out.id)){alert("Önce çıkacak oyuncuyu seç.");return false}
 if(!incoming||M.active.includes(id)||M.out.includes(id)||M.sentOff.includes(id)||['Kirada','Transfer oldu'].includes(incoming.status)||incoming.injury>0)return false;
 const role=M.matchRoles[out.id],pen=positionPenalty(incoming,role);
 if (pen < 1 && approvedOutId !== out.id) {
  const message = `${incoming.name} (${incoming.pos}), ${role} rolüne tam uyumlu değil. Tahmini performans etkisi -%${Math.round((1-pen)*100)}.`;
  return confirmGameDialog({
   title: 'Pozisyon uyumu', message, action: 'Yine de oynat', fallbackMessage: `${message} YİNE DE OYNAT?`,
  }, () => doSub(id, out.id, onAccepted));
 }
 if(M.experimental){
  const accepted=doExperimentalSubstitution(out.id,id);
  if(accepted)onAccepted?.();
  return accepted;
 }
 const index=M.active.indexOf(out.id);M.active[index]=id;M.out.push(out.id);M.matchPositions[id]=[...(M.matchPositions[out.id]||S.positions[out.id]||[50,50])];M.matchRoles[id]=role;
 M.positionSuitability[id]=pen;
 const injuryResolved=M.requiredSubstitution?.playerId===out.id;
 if(injuryResolved){M.requiredSubstitution=null;if(M.reason!=='half'){M.reason='manual';M.lifecycle='PAUSED';}M.injuryFeedback=`🔄 ${M.min}' ${out.name} ↔ ${incoming.name}. ${pen<1?`${incoming.name} doğal pozisyonunun dışında oynayacak. Tahmini performans etkisi -%${Math.round((1-pen)*100)}. `:''}DEĞİŞİKLİK TAMAMLANDI`;}
 if(M.ballSide==='user'&&M.ballOwner===out.id)setUserOwner(id);
 if(M.dynamicPositions?.[String(out.id)]){M.dynamicPositions[String(id)]=M.dynamicPositions[String(out.id)];delete M.dynamicPositions[String(out.id)];}
 if(M.pitchMotion){delete M.pitchMotion[String(out.id)];M.pitchMotion[String(id)]={vx:0,vy:0,until:0,target:null,action:'shape'};}
 M.playerStats[id]??={rating:6.5,goals:0,shots:0,minutes:0,saves:0};
 M.substitutions.push({minute:M.min,out:out.id,in:id});matchEvent('sub',`🔄 ${M.min}' ${incoming.name} (${incoming.pos}, %${Math.round(incoming.fitness)}), ${out.name} (${out.pos}, %${Math.round(out.fitness)}) yerine oyunda.`,{outId:out.id,inId:id});
 subOut=null;save();closeMatchOverlay();onAccepted?.();return true;
}
function doExperimentalSubstitution(outId,inId){
 if(M.simulation.commands.substitutions.some(command=>command.outId===outId||command.player.id===inId)){
  alert('Bu oyuncunun değişikliği ilk oyun duruşunu bekliyor.');return false;
 }
 queueExperimentalSubstitution({outId,inId});subOut=null;save();closeMatchOverlay();return true;
}
export function matchField(){let cards=M.active.map(id=>{let p=S.players.find(x=>x.id==id),q=S.positions[id]||[50,50];return `<div class=pc style="left:${q[0]}%;top:${q[1]}%"><b>${p.name}</b><br>${p.pos} ${Math.round(p.fitness)}%</div>`}).join("");$("#app").innerHTML=`<button class=secondary data-action="redraw">‹ Maça dön</button><h1>Sahadaki 11</h1><div class=pitch>${cards}</div>`}
export function pressQuestion(ug,og){return createPostMatchPress(ug,og)}
export function finishMatch(){if(!M||!M.finished||livePresentationPending()||currentFixture().game.played||M.resultCommitted)return;M.resultCommitted=true;const completedMatch=M;let ug=M.userHome?M.hg:M.ag,og=M.userHome?M.ag:M.hg,game=currentFixture().game;game.hg=M.hg;game.ag=M.ag;game.played=true;applyTableGame(game);recordForm(game);simulateRoundOthers();evolveOpponentSquads(S.fixture);S.results.push({home:M.home,away:M.away,hg:M.hg,ag:M.ag,week:S.fixture+1});S.board=Math.max(20,Math.min(100,S.board+(ug>og?3:ug==og?0:-2)));S.fans=Math.max(20,Math.min(100,S.fans+(ug>og?3:ug==og?0:-2)));let result=ug>og?"galibiyet":ug==og?"beraberlik":"mağlubiyet";S.history.push(`${M.home} ${M.hg}-${M.ag} ${M.away} • ${result}.`);S.v6.academyCounter++;evolvePlayers();seasonWonderTick();if(S.v6.academyCounter>=3+(S.fixture%2))refreshAcademy();if(S.results.length>=3){let recent=S.results.slice(-4),gf=recent.reduce((n,r)=>n+(r.home==managedClubName()?r.hg:r.ag),0),ga=recent.reduce((n,r)=>n+(r.home==managedClubName()?r.ag:r.hg),0),wins=recent.filter(r=>(r.home==managedClubName()?r.hg:r.ag)>(r.home==managedClubName()?r.ag:r.hg)).length;if(wins<=1){let msg=gf<4?`Son ${recent.length} maçta ${gf} gol ürettik. Hücum bağlantıları ve ceza sahası koşuları yetersiz kaldı.`:ga>gf?`Son ${recent.length} maçta ${ga} gol yedik. Özellikle maçların ikinci bölümünde savunma dengemiz bozuluyor.`:`Son ${recent.length} maçta sonuç almakta zorlandık. Orta saha ile hücum arasındaki mesafe açılıyor.`;pushInbox("Yardımcı Antrenör","Son Maçlar Analizi",msg+" Bir sonraki teknik ekip toplantısında planı buna göre gözden geçirelim.","player")}}let pq=pressQuestion(ug,og);S.results[S.results.length-1].matchSummary=matchSummary(completedMatch);if(typeof seasonRecordMatch==='function')seasonRecordMatch(completedMatch,S.results[S.results.length-1]);S.v71.lastMatch=matchSummary(completedMatch);settlePlayerPromises();setMatch(null);setModal(null);delete S.activeMatchV71;S.fixture=Math.min(33,S.fixture+1);S.event={kind:"postpress",title:"🎤 Maç Sonu Röportajı",speaker:"Muhabir",text:pq[0],choices:pq[1],questionId:pq[2],category:pq[3]};save();render()}
// the day's choice: press and post-match answers here, every other choice in chooseBase
export function choose(x){if(S.event&&["press","postpress","office"].includes(S.event.kind))applyConversationEffect(S.event.kind,x);if(S.event&&S.event.kind=="postpress"){if(x=="postTeam"){S.players.forEach(p=>p.morale=Math.min(100,p.morale+2));S.fans+=1;S.history.push("Maç sonunda oyuncularını övdün.")}if(x=="postMe"){S.players.forEach(p=>p.relation=Math.min(100,p.relation+1));S.board-=1;S.history.push("Sonucun sorumluluğunu üstlendin.")}if(x==="postTactical"){S.players.filter(p=>S.xi.includes(p.id)).forEach(p=>p.form=Math.min(100,p.form+1));S.history.push("Maçın taktik yönünü açıkladın.")}if(x=="postDemand"){S.board+=1;S.players.forEach(p=>p.morale=Math.max(35,p.morale-1));S.history.push("Takımdan daha fazlasını istedin.")}save();advance();return}return chooseBase(x)}
export function goMain(section) {
  if (runHooks('goMain', section).includes(true)) return;
  if (M) return;
  setModal(["squad", "plan", "formation", "settings"].includes(section) ? section : null);
  if (section === "league") return showLeague();
  if (section === "transfer") return showTransferList();
  if (section === "academy") return showAcademy();
  render(); window.scrollTo?.(0, 0);
}
export function setScreenMode() {
  document.body.classList.toggle("in-match", !!M);
  document.body.classList.toggle("career-theme", !!S && !M);
  $("#app").classList.toggle("match-mode", !!M);
}
export function decorateMainScreen(section) {
  setScreenMode();
  if (M || !S) return;
  if (typeof decorateAtmosphereScenes === "function") decorateAtmosphereScenes();
  if (!$(".bottomnav")) $("#app").insertAdjacentHTML("beforeend", bottomNav(section));
}
