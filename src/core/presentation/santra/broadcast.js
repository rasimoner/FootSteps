import { paintColors } from '../../paint-colors.generated.js';
import SANTRA_DATA from '../../../data/santra.json';
import { followBall } from './tv-camera.js';
import { createTerraces } from '../crowd/supporters.js';
import { animateSimulationCrowd } from '../sim/scene-atmosphere.js';
import * as T from 'three';
import SANTRA_DEMO from '../../../data/santra-demo.json';
import { buildPitch, buildShadows } from './pitch.js';
import { makeFootballer, poseFootballer } from './footballer.js';

const settings = SANTRA_DATA.camera;

function lighting(scene) {
  scene.background = new T.Color(paintColors.paletteSky_20);
  scene.fog = new T.FogExp2(paintColors.paletteSky_22, .0052);
  scene.add(new T.HemisphereLight(paintColors.paletteNeutral_99_3, paintColors.paletteMint_75_4, 1.42));
  const key = new T.DirectionalLight(paintColors.paletteAmber_94, 2.02);
  key.position.set(21, 40, 25); key.target.position.set(32, 0, 1);
  const fill = new T.DirectionalLight(paintColors.paletteSky_86_2, 2.45);
  fill.position.set(4, 6, -13);
  scene.add(key, key.target, fill);
}

function pin(element, actor, camera) {
  element.hidden = !actor;
  if (!actor) return;
  const point = actor.mesh.position.clone();
  point.y += 2.16;
  point.project(camera);
  element.style.transform = 'translate(' + (point.x + 1) * innerWidth / 2 + 'px,' + (1 - point.y) * innerHeight / 2 + 'px)';
}

function drawMarkers(actors, camera, ui) {
  const selected = actors.get(ui.selectedId), marker = document.getElementById('mark');
  if (marker.firstChild.textContent !== selected.name) marker.firstChild.textContent = selected.name;
  pin(marker, ui.end ? null : selected, camera);
  pin(document.getElementById('aim'), ui.end ? null : actors.get(ui.targetId), camera);
}

function resize(renderer, camera) {
  const cap = Math.sqrt(settings.maxPixels / (innerWidth * innerHeight));
  renderer.setPixelRatio(Math.min(2.35, devicePixelRatio, cap));
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}

function rollBall(mesh, position) {
  const movement = new T.Vector3().subVectors(position, mesh.position);
  const axis = new T.Vector3(movement.z, 0, -movement.x);
  const distance = axis.length();
  if (distance && distance < 3) mesh.rotateOnWorldAxis(axis.normalize(), distance / mesh.geometry.parameters.radius);
  mesh.position.copy(position);
}

function supporters(scene, teams) {
  const stands = createTerraces(scene, 'broadcast');
  const kit = id => {
    const team = teams.find(entry => entry.id === id);
    return team?.primaryColor ? team : SANTRA_DEMO.kits[id];
  };
  const home = kit('home'), away = kit('away');
  stands.buildCrowd(home.primaryColor,home.secondaryColor,away.primaryColor,away.secondaryColor,home.pattern,away.pattern);
  return stands;
}

export function createBroadcast(teams, poseFactory) {
  const renderer = new T.WebGLRenderer({ canvas: document.getElementById('field'), powerPreference: 'high-performance', antialias: true });
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(34, 1, .22, 245);
  const lens = { x: 0, z: 0, time: 0, full: !!poseFactory }, actors = new Map();
  lighting(scene);
  const stands = supporters(scene, teams);
  const ball = buildPitch(scene, lens.full), shadows = buildShadows(scene);
  for (const team of teams) team.players.forEach((player, index) => {
    const actor = makeFootballer(player, index, lens.full);
    actors.set(player.id, actor);
    scene.add(actor.mesh);
  });
  const pose = poseFactory?.(scene, actors);
  resize(renderer, camera);
  return {
    resize: () => resize(renderer, camera),
    render(frame, ui) {
      if (!pose) for (const sample of frame.players) {
        if (frame.tick === 0) actors.get(sample.id).stride = 0;
        const phase = (frame.physicsTime - ui.kickTime) / .34;
        const kick = sample.id === ui.kicker && phase >= 0 && phase < 1 ? Math.sin(phase * Math.PI) : 0;
        poseFootballer(actors.get(sample.id), sample, kick);
      }
      rollBall(ball, pose ? pose(frame) : frame.ball.position);
      followBall(camera, lens, frame);
      drawMarkers(actors, camera, ui);
      shadows(frame);
      animateSimulationCrowd(stands, frame, true);
      renderer.render(scene, camera);
    },
  };
}
