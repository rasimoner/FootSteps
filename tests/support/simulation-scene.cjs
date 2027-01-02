const fs = require('node:fs');
const path = require('node:path');
const { locate, SRC } = require('./game.cjs');
let pending;

function loadScene() { return pending ??= bundleModules(SCENE_MODULES); }

const SCENE_MODULES = ['career-footballer.js', 'body-shape.js', 'scene-atmosphere.js', 'stadium-sound-cues.js', 'scene-goal-crowd.js', 'scene-ball.js', 'scene-grip.js', 'camera.js', 'scene-actors.js', 'scene-turn-animation.js', 'scene-camera.js', 'free-kick-camera.js', 'scene-kits.js', 'runtime.js', 'rig.js', 'stadium.js', 'goal-net-mesh.js', 'goal-story.js', 'celebration-choice.js', 'random.js', 'celebration-stage.js', 'goal-show-timeline.js', 'goal-show-player.js', 'team-control.js', 'goal-replay.js', 'goal-film.js', 'goal-replay-shots.js', 'goal-replay-cameras.js', 'newview/replay.js', 'ball-sample.js', 'sight-lines.js', 'celebration-camera.js', 'terraces.js', 'supporters.js', 'scene-event-label.js', 'scene-offside.js', 'scene-turf-spray.js', 'scene-replay.js', 'archive-star-playback.js', 'archive-star-camera.js', 'recorded-replay-camera.js', 'goal-celebration-shot.js', 'newview/actions.js', 'match-intro-direction.js', 'tv-camera.js', 'career-screen-direction.js', 'match-intro-handshake.js', 'scene-picture.js', 'scene-frame.js', 'footballer/lettering.js', 'footballer/kit-material.js', 'footballer/head-model.js', 'face-maker.js', 'face-recipe.js', 'roster-identity.js', 'core/state.js'];

// Everything the named modules of the view export, for a test that asks one of them itself. `root` is the tree they are read from.
async function bundleModules(modules, root = SRC) {
  const { build } = await import('vite');
  const entry = modules.map(name => `export * from ${JSON.stringify(path.join(root, locate(name, root)))};`).join('\n');
  const result = await build({ configFile: false, logLevel: 'silent',
    plugins: [{ name: 'scene-test', resolveId: id => id.endsWith('scene-test') ? '\0scene-test' : null,
      load: id => id === '\0scene-test' ? entry : null }],
    build: { write: false, minify: false, lib: { entry: 'scene-test', formats: ['es'] } },
  });
  const output = Array.isArray(result) ? result[0] : result;
  return import('data:text/javascript;base64,' + Buffer.from(output.output[0].code).toString('base64'));
}

// `sizeOf` says how large a player is beside the rig, as his height makes him (presentation/footballer/body-shape.js)
async function sceneFixture({ sizeOf = () => 1 } = {}) {
  const api = await loadScene(), THREE = await import('three');
  const rig = api.loadRig(JSON.parse(fs.readFileSync(path.join(SRC, locate('footballer-rig.json')), 'utf8')));
  const gait = {};
  for (const name of ['walk', 'run', 'sprint']) gait[name] = api.analyseGait(rig.newInstance().group, rig.clips[name]);
  const runtime = api.createRuntime({ scene: new THREE.Scene(), rig, gait, ramp: null, matchesPace: true, retainPoseBase: true });
  const club = { primaryColor: '#e2bc12', secondaryColor: '#d72231' };
  const actors = api.createSimulationActors(runtime, player => ({ key: String(player.id), id: player.id, no: player.number,
    keeper: player.slot === 'GK', role: player.slot, kit: api.simulationSceneKit(club, player) }),
    actor => actor.model.scale.setScalar(sizeOf(actor)));
  return { api, runtime, actors, THREE };
}

module.exports = { bundleModules, loadScene, sceneFixture };
