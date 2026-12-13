import { createTerraces } from '../crowd/supporters.js';
import { animateSimulationCrowd } from '../sim/scene-atmosphere.js';
import * as T from 'three';
import SANTRA_DATA from '../../../data/santra.json';
import { buildPitch, buildShadows } from './pitch.js';
import { makeFootballer, poseFootballer } from './footballer.js';

const { clamp, lerp, smoothstep } = T.MathUtils;
const settings = SANTRA_DATA.camera;

function cameraDirection(lens, frame) {
  if (!lens.full) return 1;
  return frame.players.find(p => p.teamId === frame.ball.teamId)?.direction ?? 1;
}

function followBall(camera, lens, frame) {
  const { position: ball, velocity } = frame.ball;
  const v = camera.aspect, small = v < settings.portrait;
  const lead = clamp(velocity.x * settings.lookAhead, -settings.maxLead, settings.maxLead);
  const edge = smoothstep(Math.abs(ball.z), 16, 33);
  const ahead = small ? 1.6 : 6.6 - 3 * smoothstep(Math.abs(ball.z), 18, 33);
  const attack = cameraDirection(lens, frame);
  const x = clamp(ball.x + lead + attack * ahead, lens.full ? -49.8 : 2, 49.8);
  const z = lerp(ball.z * .86 - 1.32, ball.z + clamp(velocity.z * .12, -1.6, 1.6), edge);
  const weight = frame.tick === 0 || frame.physicsTime < lens.time ? 1 : 1 - Math.exp(-settings.response * Math.max(0, frame.physicsTime - lens.time));
  lens.time = frame.physicsTime;
  lens.x = lerp(lens.x, x, weight);
  lens.z = lerp(lens.z, z, weight);
  const offset = small ? 3.25 : lerp(10.7, 16.3, clamp((lens.x - 29) / 17, 0, 1));
  const elevation = (small ? 18.5 : 11.85) + Math.max(0, lens.z - 8) * .15;
  const pan = lens.full ? clamp(lens.x / 32, -1, 1) : 1;
  camera.position.set(lens.x - pan * offset, elevation, lens.z + (small ? 37.5 : 28.25));
  camera.fov = small ? clamp(39 / v, 44, 61) : clamp(35.5 * 1.74 / v, 30.6, 39.5);
  camera.lookAt(lens.x, 1.03, lens.z);
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}

function lighting(scene) {
  scene.background = new T.Color('#1d2d49');
  scene.fog = new T.FogExp2('#203550', .0052);
  scene.add(new T.HemisphereLight(0xfffaff, 0xb8c9c3, 1.42));
  const key = new T.DirectionalLight(0xfff8df, 2.02);
  key.position.set(21, 40, 25); key.target.position.set(32, 0, 1);
  const fill = new T.DirectionalLight(0xb7dcff, 2.45);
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
    return team?.primaryColor ? team : SANTRA_DATA.kits[id];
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
