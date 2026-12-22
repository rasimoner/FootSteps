import MATCH_SIM_DATA from '../../../data/match-sim.json';

const eventLabels = { cross: 'Orta', offside: 'Ofsayt', firstTouch: 'İlk kontrol', looseBall: 'Sahipsiz top', offBallRun: 'Topsuz koşu', press: 'Pres', hold: 'Top koruma', injury: 'Sakatlık', tactics: 'Taktik', dribble: 'Sürme', tackle: 'Müdahale', duel: 'Omuz omuza', foul: 'Faul', advantage: 'Avantaj', yellow: 'Sarı kart', red: 'Kırmızı kart', beat: 'Geçti', pass: 'Pas', shot: 'Şut', block: 'Blok', save: 'Kurtarış', goal: 'GOL', post: 'Direk', wide: 'Aut', keeperClaim: 'Kaleci aldı', keeperDistribution: 'Kaleci oynadı', kickoff: 'Santra', half: 'Devre', end: 'Bitiş' };
const outcomeLabels = { won: 'kazandı', loose: 'top sekti', missed: 'ıska', played: 'devam', recalled: 'faul geri çağrıldı' };

export function labRecentEventsMarkup(events, mode) {
  return events.slice(-MATCH_SIM_DATA.lab.recentEventCount).reverse().map(event => {
    const time = labEventTime(event, mode);
    const minutes = String(Math.floor(time / 60)).padStart(2, '0');
    const seconds = String(Math.floor(time % 60)).padStart(2, '0');
    const outcome = event.type === 'save' ? `${{ catch: 'tuttu', parry: 'çeldi', tip: 'saptırdı' }[event.kind]} · zorluk ${event.difficulty.toFixed(2)}` : outcomeLabels[event.result ?? event.status] ?? '';
    const detail = event.type === 'shot' ? ` · xG ${event.xg.toFixed(2)}` : event.assistId ? ` · asist ${event.assistId}` : '';
    const players = `${event.fromId ?? ''} → ${event.toId ?? ''}`;
    return `<li data-event="${event.type}"><time>${minutes}:${seconds}</time><b>${eventLabels[event.type] ?? event.type}</b><span>${players} ${outcome}${detail}${event.penaltyPending ? ' · penaltyPending (geçici)' : ''}</span></li>`;
  }).join('');
}

function labEventTime(event, mode) {
  return mode === 'career' ? event.matchTime : event.time;
}

export function labRefereeSignalMarkup(simulation, events) {
  const event = events.findLast(candidate => ['foul', 'yellow', 'red', 'advantage'].includes(candidate.type));
  if (!event || simulation.time - event.time > MATCH_SIM_DATA.lab.incidentSeconds) return '';
  return `<span data-referee-signal="${event.type}" class="referee-signal signal-${event.type}">${eventLabels[event.type]}${event.status === 'recalled' ? ' · geri çağrıldı' : ''}</span>`;
}
