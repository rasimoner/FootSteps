import { M } from '../../core/state.js';
import { skipToFullTime } from '../../core/engine/live-match.js';
import { defineActions } from '../../ui/actions.js';

export function experimentalSkipControl() {
  if (!M.experimental || M.finished) return '';
  return '<button class=secondary data-action="skipExperimentalMatch">⏩ Maçı sonuna geç</button>';
}

defineActions({ skipExperimentalMatch: skipToFullTime });
