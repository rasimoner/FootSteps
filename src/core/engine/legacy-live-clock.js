// Historical V1 minute-clock boundary. Current career simulation does not enter it.
import { M } from '../state.js';
import { save } from '../save.js';
import { matchPossession, userSide } from './match-support.js';
import { opponentPlayer } from '../league/opponents-v731.js';
import { pitchSpace, pitchState, userDirection } from './pitch-v73.js';
import { basePitchPosition, eventPoint } from '../match/career-pitch-positions.js';
import { playerAttribute } from './pitch-v731.js';
import { tick } from './match-minute.js';
import { matchSecond } from './live-match.js';
import { userSquad } from './user-team.js';

export let liveTickBusy = false;
export function advanceLegacyLive(realSeconds, stopCheck, ensureLiveState) {
  ensureLiveState();
  const next = Math.min(5400, matchSecond() + realSeconds * 90 * M.speed);
  let elapsed = 0;
  liveTickBusy = true;
  try {
  while (!M.pause && !M.finished && matchSecond()<5400 && (Math.floor(matchSecond()/60)+1) * 60 <= next + 1e-7) {
    advanceLegacyMinute();
    elapsed++;
    if (stopCheck()) break;
  }
  } finally { liveTickBusy = false; }
  if (!M.pause && !M.finished) {M.matchElapsedSeconds=next;M.min=Math.floor(matchSecond()/60);}
  return elapsed;
}
function advanceLegacyMinute() {
  M.matchElapsedSeconds=(Math.floor(matchSecond()/60)+1)*60;
  M.min=Math.floor(matchSecond()/60);
  M.minuteEvents = [];
  tick();
  liveAssistantNote();
  save();
}

export function resetLegacyPitchClock() {
  if (pitchState) pitchState.lastTime = null;
}

export function clearLegacyPitch() {
  if (!pitchState) return;
  pitchState.active = null;
  pitchState.queue.length = 0;
  pitchState.progress = 0;
  pitchState.goalUntil = 0;
}

export function legacyPitchDebug() {
  return { nextEvent: pitchState?.queue?.[0]?.gameSecond ?? null, animationEventId: pitchState?.active?.eventId ?? null };
}

/* Legacy style-distribution helper kept for the passing-style test; the live loop uses passOptions() in pitch-v73.js. */
export function choosePassTarget(side, owner) {
  const pool = side === 'user' ? M.active.filter(id => id !== owner) : M.oppIds.filter(id => id !== owner);
  if (!pool.length) return owner;
  if (side === 'user') {
    const origin=eventPoint(owner,'user');
    const byDistance=pool.slice().sort((a,b)=>{
      const pa=eventPoint(a,'user'),pb=eventPoint(b,'user');
      return Math.hypot(pa[0]-origin[0],pa[1]-origin[1])-Math.hypot(pb[0]-origin[0],pb[1]-origin[1]);
    });
    const styleChoice = legacyStyleChoice(pool, byDistance);
    if (styleChoice !== undefined) return styleChoice;
    const widthChoice = legacyWidthChoice(pool);
    if (widthChoice !== undefined) return widthChoice;
    return legacyDefaultChoice(pool);
  }
  return pool[Math.floor(M.rand() * pool.length)];
}
function legacyStyleChoice(pool, byDistance) {
    if(M.passingStyle==='Kısa'){
      const nearby=byDistance.slice(0,Math.min(3,byDistance.length));
      return nearby[Math.floor(M.rand()*nearby.length)];
    }
    if(M.passingStyle==='Direkt'){
      const direct=pool.filter(id=>['ST','LW','RW'].includes(M.matchRoles[id]));
      const options=direct.length?direct:byDistance.slice(-Math.min(3,byDistance.length));
      return options[Math.floor(M.rand()*options.length)];
    }
}
function legacyWidthChoice(pool) {
    if(M.width==='Geniş'){
      const wide=pool.filter(id=>['LW','RW','LB','RB'].includes(M.matchRoles[id]));
      if(wide.length&&M.rand()<.52)return wide[Math.floor(M.rand()*wide.length)];
    }else if(M.width==='Dar'){
      const central=pool.filter(id=>['CM','CAM','ST'].includes(M.matchRoles[id]));
      if(central.length&&M.rand()<.52)return central[Math.floor(M.rand()*central.length)];
    }
}
function legacyDefaultChoice(pool) {
    const creative = pool.filter(id => ['CM','CAM'].includes(M.matchRoles[id]));
    const front = pool.filter(id => ['ST','LW','RW'].includes(M.matchRoles[id]));
    const roll = M.rand();
    if (creative.length && roll < (M.mentality==='Temkinli'?.48:.34)) return creative[Math.floor(M.rand() * creative.length)];
    const forwardThreshold=M.mentality==='Cesur'?.49:M.mentality==='Temkinli'?.82:.66;
    if (front.length && roll > forwardThreshold-(M.tempo==='Yüksek'?.06:0)) return front[Math.floor(M.rand() * front.length)];
  return pool[Math.floor(M.rand() * pool.length)];
}
export function liveAssistantNote() {
  if (!M || M.min % 5 || M.min === 0) return;
  M.assistantCooldown ??={};
  const players = userSquad().filter(p => M.active.includes(p.id));
  const low = players.slice().sort((a,b) => a.fitness - b.fitness)[0];
  const last = M.events.slice(-40);
  const messages = legacyMatchNotes(last, low);
  if(typeof pitchSpace==='function'&&M.dynamicPositions) legacySpatialNotes(messages, last, low);
  const fresh=messages.find(([key])=>M.min-(M.assistantCooldown[key]??-20)>=12);
  if(fresh){M.assistantNote=fresh[1];M.assistantCooldown[fresh[0]]=M.min;}
}
function legacyMatchNotes(last, low) {
  const oppWing = last.filter(e => e.side !== userSide() && e.type === 'cross').length;
  const messages = [];
  if (low?.fitness < 63) messages.push(['fatigue',`${low.name} yoruluyor: fitness %${Math.round(low.fitness)}. Mesafeleri takip edin.`]);
  if (oppWing >= 2) messages.push(['wing',`Rakip son pozisyonlarda ${oppWing} kez kanattan orta yaptı.`]);
  if (M.stats.xg[1-userSide()] - M.stats.xg[userSide()] > .4) messages.push(['xg','Rakibin xG üstünlüğü artıyor; savunma dengesini gözden geçirebilirsiniz.']);
  if(M.shots[1-userSide()] - M.shots[userSide()] >=4)messages.push(['shots','Rakip şutlarda öne geçti; ceza sahası çevresindeki boşlukları kapatabiliriz.']);
  const ownPoss=matchPossession()[userSide()];
  if(M.min>=20&&ownPoss<40)messages.push(['possession','Rakip topu daha fazla kullanıyor. Pas bağlantılarını güçlendirebiliriz.']);
  return messages;
}
function legacySpatialNotes(messages, last, low) {
    const userDir=userDirection();
    legacyShapeNotes(messages,userDir);
    legacyPressNotes(messages,last,low);
    legacyRivalLineNote(messages,userDir);
}
function legacyShapeNotes(messages,userDir) {
    legacyRightBackNote(messages,userDir);
    legacyMiddleShapeNotes(messages,userDir);
}
function legacyRightBackNote(messages,userDir) {
    const rightBack=M.active.find(id=>M.matchRoles[id]==='RB');
    const back=rightBack==null?null:eventPoint(rightBack,'user');
    const base=rightBack==null?null:basePitchPosition(rightBack,'user');
    if(back&&base&&(back[0]-base[0])*userDir>15&&
       M.oppIds.some(id=>{const q=eventPoint(id,'opp');return Math.abs(q[1]-base[1])<19&&Math.abs(q[0]-base[0])<31;}))
      messages.unshift(['rightSpace','Sağ bekimiz ileride kaldı; arkasındaki koridorda rakip oyuncu var.']);
}
function legacyMiddleShapeNotes(messages,userDir) {
    const middle=[37,63],ours=M.active.filter(id=>{const q=eventPoint(id,'user');return q[1]>middle[0]&&q[1]<middle[1]&&q[0]>35&&q[0]<65;}).length;
    const theirs=M.oppIds.filter(id=>{const q=eventPoint(id,'opp');return q[1]>middle[0]&&q[1]<middle[1]&&q[0]>35&&q[0]<65;}).length;
    if(theirs>=ours+2)messages.unshift(['middle','Rakip orta sahada sayısal üstünlük kuruyor.']);
    const forwardPositions=M.active.map(id=>eventPoint(id,'user')[0]*userDir);
    if(forwardPositions.length>6&&Math.max(...forwardPositions)-Math.min(...forwardPositions)>67)
      messages.push(['shape','Hatlarımız arasındaki mesafe açıldı.']);
}
function legacyPressNotes(messages,last,low) {
    const recentPress=last.filter(e=>e.type==='press'&&e.toSide==='user'&&e.minute>=M.min-8);
    const recentWins=last.filter(e=>e.type==='tackle'&&e.toSide==='user'&&e.success&&e.minute>=M.min-8);
    if(recentPress.length>=3&&recentWins.length===0&&low?.fitness<72)
      messages.unshift(['pressFade','Son bölümde presimiz top kazandırmıyor; oyuncular yorulmuş görünüyor.']);
}
function legacyRivalLineNote(messages,userDir) {
    const rivalDefenders=M.oppIds.filter(id=>['CB','LB','RB'].includes(opponentPlayer(id)?.position))
      .map(id=>eventPoint(id,'opp')[0]*userDir);
    if(rivalDefenders.length>=3&&M.ballSide==='user'&&
       rivalDefenders.reduce((a,b)=>a+b,0)/rivalDefenders.length>0&&
       M.active.some(id=>M.matchRoles[id]==='ST'&&playerAttribute(id,'user','pace',65)>77))
      messages.push(['lineSpace','Rakip savunmanın arkasında koşu alanı bırakıyor.']);
}
