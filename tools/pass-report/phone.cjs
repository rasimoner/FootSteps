/* The phone the player holds: the game's own broadcast camera, and a thumb that points on the screen from the man he plays to a team-mate. */
const { PerspectiveCamera, Vector3 } = require('three');
const { bundleModules } = require('../../tests/support/simulation-scene.cjs');
const { clock } = require('../../src/data/match-sim.json');

const PHONES = { upright: 390 / 844, sideways: 844 / 390 }, EDGE = 0.97;
const VIEW_MODULES = ['shot-aim.js', 'tv-camera.js', 'scene-frame.js'];

const loadPhoneView = root => bundleModules(VIEW_MODULES, root);

// A page that draws nothing: only where the thumb points is asked of it.
function silentPage() {
  const line = { setAttribute() {} }, node = { dataset: {}, style: {}, querySelectorAll: () => [line], querySelector: () => line, toggleAttribute() {} };
  return { insertAdjacentHTML() {}, querySelector: () => node };
}

/* `look` takes in the picture of the step just played, `point` gives the thumb that shows the team-mate, `read` what the game makes of
   that thumb. */
function createPhone({ view, api, simulation, held }, aspect) {
  const camera = new PerspectiveCamera(46, aspect, 0.1, 400), lens = { x: 0, z: 0, time: Infinity, full: true }, aim = view.createShotAim(silentPage());
  let previousFrame = null, frame = null;
  const onScreen = id => new Vector3().copy(frame.players.find(player => player.id === id).position).project(camera);
  return {
    look(session) {
      const latest = api.captureSimulationFrame(simulation);
      frame = view.sampleSimulationScene({ previousFrame, frame: latest, accumulatorSeconds: clock.stepSeconds });
      previousFrame = latest;
      view.followBall(camera, lens, frame);
      aim.draw({ frame, selected: frame.players.find(({ id }) => id === session.selectedId), camera }, session, { held, pad: {} });
    },
    shows(id) { const { x, y } = onScreen(id); return Math.max(Math.abs(x), Math.abs(y)) <= EDGE; },
    point(fromId, toId, offDegrees = 0) {
      const from = onScreen(fromId), to = onScreen(toId), angle = Math.atan2(from.y - to.y, (to.x - from.x) * aspect) + offDegrees * Math.PI / 180;
      return { x: Math.cos(angle), y: Math.sin(angle) };
    },
    read: input => aim.onScreen(input),
  };
}

module.exports = { createPhone, loadPhoneView, PHONES };
