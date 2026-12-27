/* The shots of one moment of one scene as JSON: the part of the finesse report that has a process of its own. */
const fs = require('node:fs');
const path = require('node:path');
const { loadGame } = require('../../tests/support/game.cjs');
const { usersCarrier } = require('../../tests/support/preview-scenes.cjs');
const { clock, pitch } = require('../../src/data/match-sim.json');

const CORNERS = { far: -1, near: 1 }, CORNER_METRES = 3, KINDS = { placed: 'placed', ordinary: undefined }, POWERS = [0.3, 0.5, 0.7], LONGEST_SECONDS = 4, DICE_STEP = 7919;
const ENDS = ['goal', 'save', 'wide', 'block', 'post', 'ballOut'];

function shootFromScene({ view, scene, afterSeconds, seeds, first }) {
  const save = fs.readFileSync(path.join(__dirname, `../preview/page/saves/${scene}.json`), 'utf8');
  const { api } = loadGame({ quiet: true, root: path.join(view, 'src'), storage: new Map([['msv4', save]]) }), shots = [];
  api.resumeLive();
  const checkpoint = JSON.stringify(api.snapshotSimulation(api.M.simulation));
  const presses = Object.keys(CORNERS).flatMap(corner => Object.keys(KINDS).flatMap(kind => POWERS.map(power => ({ corner, kind, power }))));
  for (const press of presses) for (let seed = first; seed < first + seeds; seed++) {
    const asked = { ...press, seed, afterSeconds }, shot = shootOnce(api, JSON.parse(checkpoint), asked);
    if (shot) shots.push({ scene, ...asked, ...shot });
  }
  return shots;
}

function shootOnce(api, checkpoint, { corner, kind, power, seed, afterSeconds }) {
  checkpoint.state.rngState = (checkpoint.state.rngState + seed * DICE_STEP) >>> 0;
  const simulation = api.restoreSimulation(checkpoint), match = { simulation, fieldView: '3d', activeTab: 'pitch' }, side = Math.sign(simulation.ball.position.y);
  api.setCareerControl(match, true);
  const control = api.careerControl(match), shooter = usersCarrier(simulation), { direction } = simulation.teams.find(({ id }) => id === shooter.teamId), since = simulation.events.length;
  const spot = { x: direction * pitch.length / 2, y: side * CORNERS[corner] * CORNER_METRES }, path = [];
  for (let step = 0; step * clock.stepSeconds < afterSeconds + LONGEST_SECONDS; step++) {
    const pressed = Math.abs(step * clock.stepSeconds - afterSeconds) < clock.stepSeconds / 2;
    api.stepDerby(control, { ...thumbTo(simulation.ball.position, spot), ...(pressed ? { action: 'shot', kind: KINDS[kind], power } : {}) });
    const events = simulation.events.slice(since), shot = events.find(({ type, fromId }) => type === 'shot' && fromId === shooter.id), end = shot && events.slice(events.indexOf(shot) + 1).find(({ type }) => ENDS.includes(type));
    if (shot && !end) path.push({ ...simulation.ball.position });
    if (end) return { outcome: events.some(({ type }) => type === 'goal') ? 'goal' : end.type, onTarget: !!shot.onTarget, metres: shot.distance, fromLine: pitch.length / 2 - Math.abs(shot.fromPos.x), pace: shot.power, xg: shot.xg, bend: bendOf([shot.fromPos, ...path]), strike: shot.strike };
  }
  return null;
}

// The thumb points from the ball at the spot.
function thumbTo(ball, spot) {
  const x = spot.x - ball.x, y = spot.y - ball.y, distance = Math.hypot(x, y);
  return { x: x / distance, y: y / distance };
}

// How far beside the straight line between its two ends the ball goes at most, before anything meets it.
function bendOf(path) {
  const [start] = path, end = path.at(-1), x = end.x - start.x, y = end.y - start.y, length = Math.hypot(x, y);
  return length && Math.max(...path.map(point => Math.abs((point.x - start.x) * y - (point.y - start.y) * x) / length));
}

process.stdout.write(JSON.stringify(shootFromScene(JSON.parse(process.argv[2]))));
