import { M } from '../state.js';
import { userSquad } from '../engine/user-team.js';
import { matchPossession, userSide } from '../engine/match-support.js';
import { isCareerPossessionNarration } from './career-possession-narration.js';
import { managedMatchTactics } from './career-tactics-state.js';

export function assistantAdvice() {
  if (!M || M.finished || M.lifecycle === 'FINISHED') return {};
  const current = managedMatchTactics(M), context = adviceContext(M, userSide());
  const tactics = {};
  const set = (key, value, reason) => {
    if (current[key] !== value && !tactics[key]) tactics[key] = { value, reason };
  };
  pressAdvice(current, context, set);
  scoreTempoAdvice(context, set);
  shapePassAdvice(current, context, set);
  return { tactics, team: teamAdvice(current, context) };
}

function adviceContext(match, side) {
  const active = userSquad().filter(player => match.active.includes(player.id));
  const avgFit = active.length ? active.reduce((sum, player) => sum + player.fitness, 0) / active.length : 100;
  const diff = side === 0 ? match.hg - match.ag : match.ag - match.hg;
  const passes = match.stats.passes[side];
  const completion = passes >= 20 ? match.stats.completedPasses[side] / passes : null;
  return { avgFit, diff, remaining: 90 - match.min, minute: match.min, completion, poss: matchPossession()[side],
    xgDiff: match.stats.xg[1 - side] - match.stats.xg[side], shotDiff: match.shots[1 - side] - match.shots[side],
    oppCrosses: match.events.filter(event => !isCareerPossessionNarration(event)).slice(-40).filter(event => event.type === 'cross' && event.side !== side).length };
}

function pressAdvice(current, { avgFit, diff, remaining }, set) {
  if (current.press === 'Yüksek' && avgFit < 72) set('press', 'Normal', `Takım yoruldu (ort. kondisyon %${Math.round(avgFit)}); baskıyı düşürmek gerekir.`);
  else if (diff < 0 && remaining <= 30 && avgFit >= 76) set('press', 'Yüksek', `Geridesiniz ve ${remaining} dakika var; takım hâlâ taze (%${Math.round(avgFit)}).`);
  else if (diff > 0 && remaining <= 15 && current.press === 'Yüksek') set('press', 'Normal', 'Öndesiniz; enerjiyi koruyun.');
}

function scoreTempoAdvice({ diff, remaining, avgFit }, set) {
  if (diff < 0 && remaining <= 30) set('mentality', 'Cesur', `${-diff} gol geridesiniz; risk almak gerekiyor.`);
  else if (diff > 0 && remaining <= 20) set('mentality', 'Temkinli', `${diff} gol öndesiniz; skoru koruyun.`);
  if (avgFit < 68) set('tempo', 'Düşük', `Ortalama kondisyon %${Math.round(avgFit)}; tempoyu düşürün.`);
  else if (diff < 0 && remaining <= 25) set('tempo', 'Yüksek', 'Skora ihtiyaç var; oyunu hızlandırın.');
  else if (diff > 0 && remaining <= 15) set('tempo', 'Düşük', 'Öndesiniz; oyunu yavaşlatın.');
}

function shapePassAdvice(current, context, set) {
  lineAdvice(current, context, set);
  const { completion, minute, poss, oppCrosses } = context;
  if (completion != null && completion < .65 && current.passingStyle === 'Direkt') set('passingStyle', 'Dengeli', `Pas isabeti %${Math.round(completion * 100)}; direkt oyun pas kaybettiriyor.`);
  else if (minute >= 20 && poss < 40 && current.passingStyle !== 'Kısa') set('passingStyle', 'Kısa', `Topa sahip olma %${Math.round(poss)}; kısa paslarla bağlantıyı güçlendirin.`);
  if (oppCrosses >= 3) set('width', 'Dar', `Rakip son pozisyonlarda ${oppCrosses} kez ortaladı; kanat koridorlarını daraltın.`);
}

function lineAdvice(current, { xgDiff, shotDiff, poss, diff, remaining }, set) {
  if (current.line === 'Önde' && (xgDiff > .5 || shotDiff >= 5)) set('line', 'Normal', `Rakip üstün (xG farkı ${xgDiff.toFixed(1)}, şut farkı ${shotDiff}); hattın arkasındaki boşluğu kapatın.`);
  else if (current.line === 'Geride' && poss >= 58 && diff <= 0 && remaining <= 40) set('line', 'Normal', 'Topa sahipsiniz ama çok geride savunuyorsunuz; takımı sıkıştırın.');
}

function teamAdvice(current, { diff, remaining, completion }) {
  const advice = {};
  if (diff > 0 && remaining <= 20 && !current.instr.includes('compact')) advice.compact = { on: true, reason: 'Öndesiniz; hatlar arasını daraltın.' };
  if (diff < 0 && remaining <= 25 && !current.instr.includes('quick')) advice.quick = { on: true, reason: 'Geridesiniz; top kazanınca hızlı geçiş yapın.' };
  if (needsPatientPassing(current, completion)) advice.patience = { on: true, reason: 'Pas isabeti düşük; topu dolaştırarak oyunu oturtun.' };
  return advice;
}

function needsPatientPassing(current, completion) {
  return completion != null && completion < .65 && !current.instr.includes('patience') && current.passingStyle !== 'Direkt';
}
