import rig from '../santra/rig.json';
import { goalPlayerCamera } from './goal-celebration-shot.js';

export function stadiumPilotView() {
  return import.meta.env?.DEV ? new URLSearchParams(location.search).get('stadium-angle') : null;
}

export function loadLocalStadiumPilot() {
  const model = import.meta.env?.DEV ? new URLSearchParams(location.search).get('stadium-model') : null;
  if (model === 'original') return null;
  if (!model || model === 'roster') return loadCareerRosterModels();
  if (!['candidate', 'before', 'volume', 'proportion', 'anatomy', 'neck-a', 'neck-b', 'neck-c', 'neck-d', 'neck-rig', 'neck-aligned', 'neck-soft', 'neck-nape', 'neck-axis-b', 'neck-face-light', 'neck-shoulder-shell', 'neck-shoulder-ratio', 'neck-shoulder-volume', 'neck-volume-eight', 'neck-volume-twelve', 'neck-volume-three'].includes(model)) return null;
  return import('./stadium-player-pilot.js').then(module => module.loadStadiumPlayerPilot(model));
}

export function stadiumActorPresentation(pilot, describe, dress) {
  if (!pilot) return { describe, dress };
  return { describe: player => pilot.describe(describe(player)), dress: actor => pilot.dress(actor, dress) };
}

export function stadiumPortraitShot(show, aspect) {
  const shot = goalPlayerCamera(show, aspect);
  const position = shot.position.clone().lerp(show.focus, .52).setY(1.62);
  const look = show.focus.clone().setY(1.43);
  return { ...shot, position, look };
}

export async function loadCareerRosterModels() {
  const { loadFictionalRoster, fictionalRosterPresentation } = await import('./fictional-roster-models.js');
  return fictionalRosterPresentation(await loadFictionalRoster(), rig);
}
