/* The current career scene loads independently. Legacy rendering is available only for an archived active V1 match. */
import { M } from '../../core/state.js';
import { onHook } from '../../core/hooks.js';
import { render } from './app.js';
import { fallbackSimulationView } from '../../core/presentation/sim/view-status.js';

import('../../core/presentation/sim/career-scene.js').catch(fallbackSimulationView);

let legacyView;
function loadLegacyView() {
  if (!M || M.experimental || M.fieldView !== '3d' || legacyView) return;
  legacyView = import('../../core/presentation/match3d/match3d-newview.js').catch(error => {
    console.warn('3D saha yüklenemedi.', error);
    if (M && !M.experimental) { M.fieldView = '2d'; render(); }
  });
}

onHook('screenDrawn', loadLegacyView);
loadLegacyView();
