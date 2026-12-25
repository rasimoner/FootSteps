/* How the shot scene gets its first picture. A match left to itself never has a free man where a phone held upright
   shows the goal, so from the moment the search has found he runs at goal, steered as the player would steer him,
   until both posts are on the screen. The view is the game's own broadcast camera. */
const { loadGame } = require('../../tests/support/game.cjs');
const { loadScene } = require('../../tests/support/simulation-scene.cjs');
const { pitch } = require('../../src/data/match-sim.json');

const PHONE_ASPECT = 390 / 844, STEP_SECONDS = 0.1, MOST_STEPS = 20;
// Beyond this share of the half width a post would stand on the very edge of the screen.
const POST_INSIDE = 0.94;

const goalLine = team => team.direction * pitch.length / 2;
const usersTeam = ({ teams }) => teams.find(team => team.id === 'user');
const carrierOf = ({ ball, ...simulation }) => usersTeam(simulation).players.find(player => player.id === (ball.ownerId ?? ball.carry?.playerId));

// Where the two posts stand on the phone's screen: -1 is its left edge, 1 its right one.
async function postsOnScreen({ captureSimulationFrame, sampleSimulationScene }, simulation) {
  const { followBall } = await loadScene(), { PerspectiveCamera, Vector3 } = await import('three');
  const frame = captureSimulationFrame(simulation), camera = new PerspectiveCamera();
  camera.aspect = PHONE_ASPECT;
  followBall(camera, { x: 0, z: 0, time: Infinity, full: true }, sampleSimulationScene({ previousFrame: frame, frame, accumulatorSeconds: 0 }));
  return [-1, 1].map(side => new Vector3(goalLine(usersTeam(simulation)), 0, side * pitch.goalWidth / 2).project(camera).x);
}

const goalInView = async (api, simulation) => (await postsOnScreen(api, simulation)).every(x => Math.abs(x) <= POST_INSIDE);

function towardsGoal(simulation) {
  const carrier = carrierOf(simulation);
  if (!carrier) return {};
  const x = goalLine(usersTeam(simulation)) - carrier.position.x, y = -carrier.position.y, metres = Math.hypot(x, y);
  return { x: x / metres, y: y / metres, run: true };
}

// The saved match a little later, or null when he does not get there with the ball.
async function runAtGoal(save) {
  const { api, run, storage } = loadGame({ quiet: true, storage: new Map([['msv4', save]]) }), { simulation } = api.M;
  run('resumeLive()');
  api.setCareerControl(api.M, true, () => towardsGoal(simulation));
  for (let step = 0; step < MOST_STEPS && carrierOf(simulation); step++) {
    api.advanceExperimentalPlayback(STEP_SECONDS, { maxSteps: 1 });
    if (simulation.ball.ownerId && await goalInView(api, simulation)) {
      api.setCareerControl(api.M, false);
      run('pauseLive();save()');
      return { save: storage.get('msv4'), simulation };
    }
  }
  return null;
}

module.exports = { runAtGoal, goalInView };
