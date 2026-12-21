import CAREER_SIM_DATA from '../../data/match-sim-career.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { pointDistance } from '../sim/geometry.js';

const settings = CAREER_SIM_DATA.assistant;
const { secondsPerMinute } = CAREER_SIM_DATA;

export function updateCareerAssistantNote(match, view) {
  if (!assistantCanScan(match, view.frame)) return;
  const scan = Math.floor(match.min / settings.intervalMinutes) * settings.intervalMinutes;
  if (!scan || scan <= (match.assistantCooldown?.liveScan ?? 0)) return;
  match.assistantCooldown ??= {};
  match.assistantCooldown.liveScan = scan;
  const proposals = careerAssistantProposals(match, view.frame);
  const proposal = proposals.find(([key]) => match.min - (match.assistantCooldown[key] ?? -settings.cooldownMinutes) >= settings.cooldownMinutes);
  match.assistantNote = proposal?.[1] ?? '';
  if (proposal) {
    match.assistantCooldown[proposal[0]] = match.min;
    match.assistantCooldown.liveNote = match.min;
  }
}

function assistantCanScan(match, frame) {
  return !match.pause && !match.finished && !match.skipExperimental && frame.phase === 'playing' && !frame.ball.restart;
}

function careerAssistantProposals(match, frame) {
  const own = outfield(frame, 'user'), rival = outfield(frame, 'opponent');
  const context = { own, rival, frame, match };
  const low = frame.players.filter(player => player.teamId === 'user' && !player.sentOff).sort((a, b) => a.fitness - b.fitness)[0];
  const recent = recentAssistantEvents(match, frame);
  return [ineffectivePress(context, recent, low), exposedFullback(context, 'RB'), exposedFullback(context, 'LB'),
    midfieldOverload(own, rival), fatigueWarning(match, low), ...performanceWarnings(frame, recent, match.min),
    stretchedShape(own), highOpponentLine(context)].filter(Boolean);
}

function outfield(frame, teamId) {
  return frame.players.filter(player => player.teamId === teamId && player.slot !== 'GK' && !player.sentOff && player.duel?.state !== 'grounded');
}

function recentAssistantEvents(match, frame) {
  const earliest = frame.matchTime - settings.recentMinutes * secondsPerMinute;
  const recent = [];
  for (let i = match.simulationCursor - 1; i >= 0; i--) {
    const event = match.simulation.events[i];
    if ((event.matchTime ?? event.time) < earliest) break;
    if (event.time <= frame.time) recent.push(event);
  }
  return recent;
}

function ineffectivePress({ match }, recent, low) {
  const team = match.simulation.teams.find(candidate => candidate.id === 'user');
  if (team.tactics.press !== 'Yüksek' || !(low?.fitness < settings.pressFitness)) return null;
  const teams = match.simulationTeams;
  const tackles = recent.filter(event => event.type === 'tackle' && teams[event.fromId] === 'user');
  const won = tackles.some(event => event.success) || recent.some(event => event.type === 'interception' && event.success && teams[event.toId] === 'user');
  return tackles.length >= settings.failedChallenges && !won
    ? ['pressFade', 'Son bölümde müdahaleler top kazandırmıyor; yüksek pres ve düşük kondisyonu gözden geçirin.'] : null;
}

function exposedFullback({ own, rival }, slot) {
  const fullback = own.find(player => player.slot === slot);
  const defenders = own.filter(player => player.slot !== slot && ['CB', 'LCB', 'RCB', 'LB', 'RB'].includes(player.slot));
  if (!fullback || defenders.length < settings.minimumDefenders) return null;
  const line = defenders.reduce((sum, player) => sum + player.position.x * fullback.direction, 0) / defenders.length;
  if (fullback.position.x * fullback.direction - line < settings.fullbackAdvance) return null;
  const threat = rival.find(player => inExposedCorridor(player.position, { fullback, line, slot }) &&
    !own.some(cover => cover !== fullback && pointDistance(cover.position, player.position) <= settings.coverRadius));
  if (!threat) return null;
  return slot === 'RB' ? ['rightSpace', 'Sağ bekimiz ileride kaldı; arkasındaki koridorda rakip oyuncu var.']
    : ['leftSpace', 'Sol bekimiz ileride kaldı; arkasındaki koridorda rakip oyuncu var.'];
}

function inExposedCorridor(position, { fullback, line, slot }) {
  const x = position.x * fullback.direction, side = slot === 'RB' ? 1 : -1;
  return position.y * side >= settings.outerLane && Math.abs(x - line) <= settings.corridorDepth
    && x < fullback.position.x * fullback.direction;
}

function midfieldOverload(own, rival) {
  const central = player => Math.abs(player.position.x) <= settings.centralDepth && Math.abs(player.position.y) <= settings.centralWidth;
  return rival.filter(central).length >= own.filter(central).length + settings.centralOverload
    ? ['middle', 'Rakip orta sahada sayısal üstünlük kuruyor.'] : null;
}

function fatigueWarning(match, low) {
  if (!(low?.fitness < settings.fatigueFitness)) return null;
  return ['fatigue', `${match.simulationNames[low.id] ?? 'Bir oyuncumuz'} yoruluyor: kondisyon %${Math.round(low.fitness)}. Mesafeleri takip edin.`];
}

function performanceWarnings(frame, recent, minute) {
  const ours = frame.statistics.user, theirs = frame.statistics.opponent;
  const crosses = recent.filter(event => event.type === 'cross' && event.teamId === 'opponent').length;
  const total = ours.possessionSeconds + theirs.possessionSeconds;
  return [
    crosses >= settings.opponentCrosses && ['wing', `Rakip son bölümde ${crosses} kez kanattan orta yaptı.`],
    theirs.xg - ours.xg > settings.xgDifference && ['xg', 'Rakip xG’de üstün; savunma dengesini gözden geçirebilirsiniz.'],
    theirs.shots - ours.shots >= settings.shotDifference && ['shots', 'Rakip şutlarda öne geçti; ceza sahası çevresindeki boşlukları kapatabiliriz.'],
    minute >= settings.possessionMinimumMinute && total > 0 && ours.possessionSeconds / total < settings.possessionWarning &&
      ['possession', 'Rakip topu daha fazla kullanıyor. Pas bağlantılarını güçlendirebiliriz.']
  ].filter(Boolean);
}

function stretchedShape(own) {
  if (own.length < settings.minimumShapePlayers) return null;
  const xs = own.map(player => player.position.x);
  return Math.max(...xs) - Math.min(...xs) > settings.shapeLength ? ['shape', 'Hatlarımız arasındaki mesafe açıldı.'] : null;
}

function highOpponentLine({ own, rival, frame }) {
  if (frame.ball.teamId !== 'user' || frame.ball.ownerId == null || !own.length) return null;
  const direction = own[0].direction;
  const defenders = rival.filter(player => ['CB', 'LCB', 'RCB', 'LB', 'RB'].includes(player.slot));
  if (defenders.length < settings.minimumDefenders) return null;
  const line = Math.max(...defenders.map(player => player.position.x * direction));
  const depth = MATCH_SIM_DATA.pitch.length / 2 - line;
  return line <= settings.highLine && depth >= settings.spaceBehind
    ? ['lineSpace', 'Rakip savunmanın arkasında koşu alanı bırakıyor.'] : null;
}

export function simulationAssistantCaption(match, frame) {
  const minute = frame.matchTime / secondsPerMinute, noteMinute = match.assistantCooldown?.liveNote;
  if (!assistantCanScan(match, frame) || !match.assistantNote || noteMinute == null || minute < noteMinute
      || minute - noteMinute >= settings.captionMinutes) return '';
  return `Yardımcı Antrenör · ${match.assistantNote}`;
}
