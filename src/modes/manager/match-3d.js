/* The current career scene loads independently. Legacy rendering is available only for an archived active V1 match. */
import { M } from '../../core/state.js';
import { onHook } from '../../core/hooks.js';
import { presentation } from '../../core/presentation/registry.js';
import { render } from './app.js';
import { fallbackSimulationView } from '../../core/presentation/sim/view-status.js';

import('../../core/presentation/sim/career-scene.js').catch(fallbackSimulationView);

let legacyClock, legacyView;
function loadLegacyView() {
  if (!M || M.experimental) return;
  if (!legacyClock) {
    presentation.legacyLoading = true;
    legacyClock = import('../../core/presentation/match3d/legacy-entry.js')
      .then(() => { presentation.legacyLoading = false; if (M && !M.experimental) render(); })
      .catch(legacyClockFailed);
  }
  if (M.fieldView === '3d' && !legacyView) legacyView = legacyClock
    .then(() => {
      if (presentation.live3d && M && !M.experimental && M.fieldView === '3d')
        return import('../../core/presentation/match3d/match3d-newview.js');
      legacyView = null;
    })
    .catch(legacyViewFailed);
}

function legacyClockFailed(error) {
  presentation.legacyLoading = false;
  legacyViewFailed(error);
}
function legacyViewFailed(error) {
  console.warn('3D saha yüklenemedi.', error);
  if (M && !M.experimental) { M.fieldView = '2d'; render(); }
}

onHook('screenDrawn', loadLegacyView);
loadLegacyView();
