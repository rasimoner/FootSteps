import { careerSkillLabel } from '../../match/career-skill-labels.js';

const EVENT_LABELS = { goal: 'GOOOL!', save: 'Kurtarış', keeperPunch: 'Kaleci yumrukladı', shot: 'Şut', tackle: 'Müdahale', block: 'Blok',
  beat: 'Rakibini geçti', cross: 'Orta', offside: 'OFSAYT', throwIn: 'Taç', corner: 'Korner', freeKick: 'Serbest vuruş', penalty: 'Penaltı', goalKick: 'Aut' };

export function simulationSceneCaption(frame) {
  const event = frame.contacts.findLast(contact => contact.time <= frame.physicsTime && (EVENT_LABELS[contact.type] || contact.type === 'skill' || isManualShoulder(contact)));
  if (event?.type === 'goal' && frame.phase != null && frame.phase !== 'goal') return { text: '' };
  return { event, text: specialShotLabel(event) ?? sceneEventLabel(event) };
}

function specialShotLabel(event) {
  return event?.type === 'shot' && event.style === 'bicycle' ? 'Röveşata' : null;
}

function sceneEventLabel(event) {
  if (isScorpionSave(event)) return 'Akrep kurtarışı';
  if (isManualShoulder(event)) return event.success ? 'Omuz omuza · Top kazanıldı' : 'Omuz omuza';
  if (event?.type === 'skill') return careerSkillLabel(event.kind) ?? '';
  return EVENT_LABELS[event?.type] ?? '';
}

function isScorpionSave(event) { return event?.type === 'save' && event.kind === 'scorpion'; }

function isManualShoulder(event) { return event?.type === 'duel' && event.kind === 'shoulder' && event.manual; }
