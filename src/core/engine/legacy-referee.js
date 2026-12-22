// Historical V1 referee. Current career uses the V2 referee and physical contacts.
import { M } from '../state.js';
import { clamp, matchEvent, userSide } from './match-support.js';
import { nearestMarker } from './pitch-v73.js';
import { attackDirection, startPitchRestart } from './pitch-v731.js';
import { eventPoint } from '../match/career-pitch-positions.js';
import { isKeeper, playerAtMarker } from '../match/match-roster.js';
import { userSquad } from './user-team.js';

// V7.8: a foul is a real challenge. It is committed by the team without the ball, by the player
// closest to the man on the ball, where the ball is; the fouled team gets the free kick (or plays on
// when it keeps a promising attack: advantage). The card follows the foul: a tactical foul that stops
// an attack, a late foul from behind or a persistent offender is booked; denying a clear goal-scoring
// chance as the last man is a red card. Before, the side, the player and the card were drawn at random,
// anywhere on the pitch, and play carried on.
export function recordMatchFoul() {
  const contact=legacyFoulContact();
  if(!contact)return;
  M.stats.fouls[contact.side]++;
  const context={...contact,...legacyFoulSeverity(contact)};
  const advantage=recordLegacyFoulEvent(context);
  recordLegacyFoulBooking(context);
  if(!advantage) restartLegacyFoul(context);
}
function legacyFoulContact() {
  const carrier = M.ballOwner, victimSide = M.ballSide;
  if (!legacyCarrierEligible(carrier,victimSide)) return;
  const foulSide = victimSide === 'user' ? 'opp' : 'user';
  const ball = M.ballState?.position || eventPoint(carrier, victimSide);
  const near = nearestMarker(foulSide, ball);
  if (!near || near.d > 13 || isKeeper(foulSide, near.id)) return;
  return legacyFoulerContact({carrier,victimSide,foulSide,ball,id:near.id});
}
function legacyCarrierEligible(carrier,victimSide) {
  if (carrier == null || (victimSide !== 'user' && victimSide !== 'opp') || M.minuteShot) return false;
  if (M.restart && M.restart.restartPhase && M.restart.restartPhase !== 'LIVE') return false;
  return !isKeeper(victimSide, carrier);
}
function legacyFoulerContact(contact) {
  const {foulSide,ball,id}=contact;
  const inBox = legacyFoulInsideBox(foulSide,ball);
  if (inBox && M.rand() < .82) return;
  const side = foulSide === 'user' ? userSide() : 1 - userSide(), own = foulSide === 'user';
  const booked = (M.yellowByPlayer?.[id] || 0) > 0;
  if (booked && M.rand() < .7) return;
  if (own && M.matchRoles[id] === 'GK') return;
  return {...contact,side,own,booked,inBox};
}
function legacyFoulInsideBox(foulSide,ball) {
  const ownGoalX = attackDirection(foulSide) > 0 ? 0 : 100;
  return Math.abs(ball[0] - ownGoalX) < 17 && Math.abs(ball[1] - 50) < 30;
}
function legacyFoulSeverity({victimSide,foulSide,ball,id}) {
  const dir = attackDirection(victimSide), goalX = dir > 0 ? 100 : 0, toGoal = Math.abs(goalX - ball[0]);
  const fouler = eventPoint(id, foulSide);
  const fromBehind = (fouler[0] - ball[0]) * dir < -1;                   // he was beaten and caught the man from behind
  // last man: no other outfield defender between the ball and the goal
  const covering = (foulSide === 'user' ? M.active : M.oppIds).filter(x => x !== id && !isKeeper(foulSide, x))
    .filter(x => (goalX - eventPoint(x, foulSide)[0]) * dir < toGoal - 1).length;
  const clearChance = covering === 0 && toGoal < 28 && Math.abs(ball[1] - 50) < 22 && fromBehind;
  const attacking = toGoal < 40;                                           // stopping an attack in our half
  return {toGoal,fouler,fromBehind,clearChance,attacking};
}
function recordLegacyFoulEvent({carrier,victimSide,foulSide,ball,id,side,own,toGoal,fouler,fromBehind,clearChance,attacking}) {
  const victimName = legacyFoulName(carrier,victimSide,'rakip oyuncu');
  const name = legacyFoulName(id,foulSide,`${side === 0 ? M.home : M.away} oyuncusu`);
  // advantage: the fouled team keeps the ball in the final third and the attack goes on
  const advantage = !clearChance && toGoal < 35 && M.rand() < .35;
  matchEvent('foul', `${M.min}' ${name}, ${victimName} karşısında faul yaptı.${advantage ? ' Hakem avantaj verdi.' : ''}`,
    { side, playerId: own ? id : null, fromId: id, fromSide: foulSide, toId: carrier, toSide: victimSide, fromPos: [...fouler], toPos: [...ball], ballSide: victimSide, advantage, tactical: attacking && fromBehind, lastMan: clearChance });
  return advantage;
}
function legacyFoulName(id,side,fallback) {
  if(side==='user') return userSquad().find(p=>p.id===id)?.name || 'Oyuncumuz';
  return playerAtMarker(id,'opp')?.name || fallback;
}
function recordLegacyFoulBooking({id,side,booked,fromBehind,clearChance,attacking}) {
  const persistent = (M.foulsByPlayer = M.foulsByPlayer || {})[id] = (M.foulsByPlayer[id] || 0) + 1;
  const pYellow = legacyYellowProbability({fromBehind,attacking,persistent});
  if (clearChance && M.rand() < .3) recordMatchCard(side, id, true);
  else if (M.rand() < pYellow * (booked ? .4 : 1)) recordMatchCard(side, id, false);
}
function legacyYellowProbability({fromBehind,attacking,persistent}) {
  return clamp(.08 + (fromBehind ? .1 : 0) + (attacking && fromBehind ? .16 : 0) + (persistent >= 3 ? .25 : 0), .05, .7);
}
function restartLegacyFoul({inBox,side,id,foulSide,victimSide,ball}) {
  if (inBox) {
    matchEvent('penalty', `${M.min}' Penaltı kararı.`, { side: 1 - side, fromId: id, fromSide: foulSide,
      ballSide: victimSide, fromPos: ball, toPos: [attackDirection(victimSide) > 0 ? 89 : 11, 50] });
    M.stats.penalties = M.stats.penalties || [0, 0];
    M.stats.penalties[victimSide === 'user' ? userSide() : 1 - userSide()]++;
    startPitchRestart('PENALTY', victimSide, ball);
  } else startPitchRestart('FREE_KICK', victimSide, ball);
}
export function recordMatchCard(side, id, directRed = false) {
  const recipient=legacyCardRecipient(side,id);
  if(!recipient)return;
  const {p,name}=recipient;
  if (!directRed) { M.stats.yellow[side]++; M.yellowByPlayer[id] = (M.yellowByPlayer[id] || 0) + 1; }
  const red = directRed || M.yellowByPlayer[id] >= 2;
  if (p) M.playerStats[id].rating = clamp(M.playerStats[id].rating - (red ? 1 : .25), 1, 10);
  if(red) sendOffLegacyPlayer({side,id,p,name,directRed});
  else matchEvent('yellow', `🟨 ${M.min}' ${name} sarı kart gördü.`, { side, playerId: id });
}
function legacyCardRecipient(side,id) {
  const own=side===userSide(), p=own?userSquad().find(x=>x.id===id):null;
  if (own ? !M.active.includes(id) : !M.oppIds.includes(id)) return;
  return {p,name:p?.name || `${side===0?M.home:M.away} oyuncusu`};
}
function sendOffLegacyPlayer({side,id,p,name,directRed}) {
  M.stats.red[side]++;
  if (p) { M.active = M.active.filter(x => x !== id); M.sentOff.push(id); }
  else M.oppIds = M.oppIds.filter(x => x !== id);
  matchEvent('red', `🟥 ${M.min}' ${name}, ${directRed ? 'doğrudan' : 'ikinci sarıdan'} kırmızı kart gördü.`, { side, playerId: id });
}
