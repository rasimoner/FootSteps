/* What the first picture of a preview scene shows: who has the ball, and whether a phone held upright has the goal on
   it. The view is the game's own broadcast camera. */
const { loadScene } = require('./simulation-scene.cjs');
const { pitch } = require('../../src/data/match-sim.json');

const PHONE_ASPECT = 390 / 844;
// Beyond this share of the half width a post would stand on the very edge of the screen.
const POST_INSIDE = 0.94;

const usersTeam = ({ teams }) => teams.find(team => team.id === 'user');

// The user's outfield player with the ball at his feet in open play, if that is where the match stands.
function usersCarrier({ ball, match, teams }) {
  const carrier = usersTeam({ teams }).players.find(player => player.id === ball.ownerId);
  const openPlay = match.phase === 'playing' && !ball.restart && !ball.strike;
  return openPlay && carrier?.slot !== 'GK' ? carrier : undefined;
}

// How far the nearest opponent is from the user's man on the ball.
function roomAround(simulation) {
  const { position } = usersCarrier(simulation), opponents = simulation.teams.find(({ id }) => id !== 'user').players.filter(({ sentOff }) => !sentOff);
  return Math.min(...opponents.map(opponent => Math.hypot(opponent.position.x - position.x, opponent.position.y - position.y)));
}

// Where the two posts stand on the phone's screen: -1 is its left edge, 1 its right one.
async function postsOnScreen({ captureSimulationFrame, sampleSimulationScene }, simulation) {
  const { followBall } = await loadScene(), { PerspectiveCamera, Vector3 } = await import('three');
  const frame = captureSimulationFrame(simulation), camera = new PerspectiveCamera(), goalLine = usersTeam(simulation).direction * pitch.length / 2;
  camera.aspect = PHONE_ASPECT;
  followBall(camera, { x: 0, z: 0, time: Infinity, full: true }, sampleSimulationScene({ previousFrame: frame, frame, accumulatorSeconds: 0 }));
  return [-1, 1].map(side => new Vector3(goalLine, 0, side * pitch.goalWidth / 2).project(camera).x);
}

const goalInView = async (api, simulation) => (await postsOnScreen(api, simulation)).every(x => Math.abs(x) <= POST_INSIDE);

module.exports = { usersCarrier, roomAround, goalInView };
