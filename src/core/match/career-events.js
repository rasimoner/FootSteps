import MATCH_SIM_DATA from '../../data/match-sim.json';
import CAREER_SIM_DATA from '../../data/match-sim-career.json';
import { careerSkillLabel, careerSpecialPassLabel, careerSpecialShotLabel } from './career-skill-labels.js';
import { legacyCareerSimulationCommentary } from './legacy-career-commentary.js';

export function simulationPitchPercent(point) {
  if (!point) return null;
  return [50 + point.x / MATCH_SIM_DATA.pitch.length * 100, 50 + point.y / MATCH_SIM_DATA.pitch.width * 100];
}

export function careerSimulationEvent(event, context) {
  const enriched = context.enriched === true;
  const teamId = enriched ? eventTeam(event, context) : legacyEventTeam(event, context);
  const side = teamId === 'user' ? context.userSide : 1 - context.userSide;
  const type = event.type === 'substitution' ? 'sub' : event.type === 'tactics' ? 'tactic' : event.type;
  const text = enriched ? careerSimulationCommentary(event, context.names) : legacyCareerSimulationCommentary(event, context.names);
  return { type, text, data: careerEventData(event, context, { teamId, side, enriched }) };
}

function careerEventData(event, context, { teamId, side, enriched }) {
  const ballTeamId = enriched && isFoulOrCard(event) ? event.teamId ?? teamId : teamId;
  return {
    simulationEvent: true, simulationTime: event.time, side, fromId: event.fromId, toId: event.toId,
    playerId: teamId === 'user' ? actorId(event, enriched) : null, fromSide: actorSide(event.fromId, context), toSide: actorSide(event.toId, context),
    ballSide: ballTeamId === 'user' ? 'user' : 'opp', fromPos: simulationPitchPercent(event.fromPos), toPos: simulationPitchPercent(event.toPos),
    success: event.success, assistId: event.assistId ?? null,
    ...(enriched ? enhancedEventData(event) : {}), scorer: context.names[event.fromId], xg: event.xg,
    onTarget: event.onTarget, secondYellow: event.secondYellow, penaltyPending: event.penaltyPending,
    outId: event.type === 'substitution' ? event.fromId : undefined, inId: event.type === 'substitution' ? event.toId : undefined,
  };
}

function enhancedEventData(event) {
  return { simulationDetails: true, kind: event.kind, result: event.result, lofted: event.lofted,
    restartKind: event.restartKind, cross: event.cross, distance: event.distance };
}

function actorId(event, enriched) {
  return enriched && ['interception', 'firstTouch'].includes(event.type) ? event.toId : event.fromId;
}

function legacyEventTeam(event, context) {
  return context.teams[event.fromId] ?? event.teamId ?? 'user';
}

function actorSide(id, context) {
  if (id == null) return null;
  return context.teams[id] === 'user' ? 'user' : 'opp';
}

function eventTeam(event, context) {
  // The referee stores the beneficiary on the raw event for advantage and the restart.
  if (isFoulOrCard(event)) return legacyEventTeam(event, context);
  return event.teamId ?? context.teams[actorId(event, true)] ?? 'user';
}

function isFoulOrCard(event) {
  return event.type === 'foul' || event.type === 'yellow' || event.type === 'red';
}

export function careerSimulationCommentary(event, names) {
  const minute = Math.floor((event.matchTime ?? event.time) / 60), name = names[event.fromId] ?? 'Oyuncu';
  const receiver = names[event.toId] ?? 'takım arkadaşı';
  const descriptions = {
    goal: `${name} vurdu… GOL!`, shot: shotCommentary(event, name),
    save: saveCommentary(event, name), post: 'Top direkten döndü.', wide: 'Top dışarıda.',
    yellow: yellowCommentary(event, name), red: redCommentary(event, name),
    injury: `${name} sakatlandı. Oyuncu değişikliği gerekiyor.`, half: 'Devre sona erdi.', kickoff: 'Santra pası verildi.',
    substitution: substitutionCommentary(event, name, names), substitutionRequested: `${name} için değişiklik bir sonraki duruşta uygulanacak.`,
    substitutionWithdrawn: `${name} sahada kalıyor, değişiklik geri alındı.`,
    foul: foulCommentary(event, name), advantage: advantageCommentary(event), restartPosition: event.kind === 'penalty' ? 'Hakem penaltı kararı verdi.' : 'Top yeniden başlama noktasında.',
    ballOut: event.temporaryRestart ? 'Top dışarı çıktı; geçici yeniden başlama.' : 'Top dışarı çıktı.',
    pass: passCommentary(event, name, receiver), interception: `${names[event.toId] ?? 'Rakip'} pası kesti.`, tackle: tackleCommentary(event, name),
    cross: variant(event, [`${name} ceza sahasına ortaladı.`, `${name} kanattan orta yaptı.`, `${name} topu içeri gönderdi.`]),
    firstTouch: firstTouchCommentary(event, receiver), dribble: variant(event, [`${name} topu sürerek ilerledi.`, `${name} topla mesafe katetti.`]),
    looseBall: variant(event, [`${name} kontrol edemedi, top sekti.`, `${name} topu ayağından açtı.`]),
    block: `${name} şutu engelledi.`, offBallRun: variant(event, [`${name} boş alana koştu.`, `${name} topsuz koşuyla ileri çıktı.`]),
    press: `${name} ${receiver} üzerine baskıya çıktı.`, hold: `${name} baskı altında topu korudu ve destek bekledi.`,
    aerialContact: aerialCommentary(event, name),
    aerialMiss: `${name} ${MISSED[event.kind]} denedi, topa değemedi.`,
    keeperPunch: `${name} ortayı yumruklayarak uzaklaştırdı.`,
    keeperDistribution: keeperDistributionCommentary(event, name), instruction: `${name}: bireysel talimat kaydedildi.`, tactics: 'Takımın taktiği güncellendi.',
    throwIn: `${name} taç atışını kullandı.`, corner: `${name} korneri kullandı.`, goalKick: goalKickCommentary(event, name),
    freeKick: `${name} serbest vuruşu kullandı.`, penalty: `${name} penaltıyı kullandı.`,
    offside: `${name} ofsaytta; endirekt serbest vuruş.`,
    skill: `${name}: ${careerSkillLabel(event.kind) ?? 'Özel hareket'}.`, beat: `${name} rakibini geçti.`,
  };
  return `${minute}' ${descriptions[event.type] ?? name + ' oyuna katılıyor.'}`;
}

function foulCommentary(event, name) {
  const how = event.kind === 'push' ? pushCommentary(event) : event.kind === 'highBoot' ? 'ayağını rakibin yanında fazla kaldırarak ' : event.noBallChance ? 'geç kalarak ' : '';
  return `${name} ${how}faul yaptı.${event.persistentWarning ? ' Hakem tekrarlanan fauller için uyardı.' : ''}`;
}

const pushCommentary = ({ inTheAir }) => inTheAir ? 'havada rakibini iterek ' : 'rakibini arkadan iterek ';

function yellowCommentary(event, name) {
  return event.persistentCaution ? `${name} tekrarlanan fauller nedeniyle sarı kart gördü.` : `${name} sarı kart gördü.`;
}

function redCommentary(event, name) {
  return event.persistentCaution ? `${name} tekrarlanan fauller nedeniyle ikinci sarıdan kırmızı kart gördü.`
    : `${name} ${event.secondYellow ? 'ikinci sarıdan' : 'doğrudan'} kırmızı kart gördü.`;
}

function firstTouchCommentary(event, receiver) {
  return event.passId == null ? `${receiver} boşta kalan topu kontrol etti.` : `${receiver} pası ilk dokunuşta kontrol etti.`;
}

function advantageCommentary(event) {
  return event.status === 'recalled' ? 'Hakem avantajı geri aldı, ilk faulü verdi.' : 'Hakem avantaj uyguladı, oyun devam ediyor.';
}

function shotCommentary(event, name) {
  const move = careerSpecialShotLabel(event.style);
  return move ? `${name}: ${move} denedi.` : variant(event, [`${name} şut çekti.`, `${name} kaleyi yokladı.`, `${name} vuruşunu yaptı.`]);
}

function variant(event, lines) {
  return lines[((Math.imul((event.tick ?? 0) + 7, 2654435761) >>> 0) >>> 3) % lines.length];
}

function passCommentary(event, name, receiver) {
  const move = careerSpecialPassLabel(event.style);
  if (move) return `${name}: ${move}. Hedef ${receiver}.`;
  const settings = CAREER_SIM_DATA.statistics;
  if (!event.toPos || !event.fromPos) return `${name} pas verdi.`;
  const dx = event.toPos.x - event.fromPos.x, dy = event.toPos.y - event.fromPos.y;
  const distance = Math.hypot(dx, dy);
  if (event.lofted) return `${name} havadan ${receiver} yönüne gönderdi.`;
  if (distance >= settings.longPassDistance) return `${name} uzun pasla ${receiver} yönüne oynadı.`;
  if (event.direction != null && dx * event.direction < settings.backPassProgress) return `${name} geriye ${receiver} yönüne oynadı.`;
  if (distance <= settings.shortPassDistance) return variant(event, [`${name} kısa pas verdi.`, `${name} ${receiver} yönüne oynadı.`]);
  return variant(event, [`${name} pas verdi.`, `${name} ${receiver} yönüne oynadı.`, `${name} pas bağlantısı aradı.`]);
}

function tackleCommentary(event, name) {
  if (event.contact === 'player' || event.bodyContact) return `${name} müdahalede rakibe temas etti.`;
  if (event.result === 'won') return `${name} müdahaleyle topu kazandı.`;
  if (event.result === 'loose') return `${name} müdahaleyle topu boşa çıkardı.`;
  return `${name} müdahalede topa ulaşamadı.`;
}

function saveCommentary(event, name) {
  const detail = { catch: 'topu kontrol etti', tip: 'topu çeldi', parry: 'topu sektirerek uzaklaştırdı', scorpion: 'akrep kurtarışı yaptı' }[event.kind];
  return `${name} ${detail ?? 'kurtarış yaptı'}.`;
}

const MISSED = { bicycle: 'röveşata', scissorVolley: 'yan makas vole', divingHeader: 'uçarak kafa' };

function aerialCommentary(event, name) {
  const kind = { header: 'kafa vuruşuyla', volley: 'voleyle', halfVolley: 'yarım voleyle', bicycle: 'röveşatayla', scissorVolley: 'yan makas voleyle', divingHeader: 'uçarak kafayla' }[event.kind] ?? 'havadan';
  return `${name} ${kind} ${event.result === 'shot' ? 'şut çekti' : event.result === 'pass' ? 'pas verdi' : 'topu uzaklaştırdı'}.`;
}

function keeperDistributionCommentary(event, name) {
  return event.kind === 'throw' ? `${name} topu eliyle oyuna soktu.` : `${name} topu elinden ileri vurdu.`;
}

function goalKickCommentary(event, name) {
  return variant(event, [`${name} kale vuruşunu kullandı.`, `${name} topu kale vuruşuyla oyuna soktu.`]);
}

function substitutionCommentary(event, name, names) {
  return `${name} çıktı, ${names[event.toId] ?? 'yedek oyuncu'} oyuna girdi.`;
}
