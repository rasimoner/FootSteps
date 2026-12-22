import { SKILL_NAMES } from '../players/move-names.js';

const observedNames = { cut: 'Yön değiştirme', bodyFeint: 'Vücut çalımı', turn: 'Dönüş', dragBack: 'Tabanla geri çekme', juggle: 'Top sektirme' };

export function careerSkillLabel(kind) {
  return observedNames[kind] ?? SKILL_NAMES[kind] ?? null;
}

export function careerSpecialPassLabel(style) {
  return ['nolook', 'backheel', 'rabona', 'flairpass'].includes(style) ? careerSkillLabel(style) : null;
}

export function careerSpecialShotLabel(style) {
  return ['bicycle', 'panenka', 'chip'].includes(style) ? careerSkillLabel(style) : null;
}
