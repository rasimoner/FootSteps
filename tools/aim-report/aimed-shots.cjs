const path = require('node:path');
const { loadGame, sourceDefining } = require('../../tests/support/game.cjs');
const { usersCarrier } = require('../../tests/support/preview-scenes.cjs');
const { playFirstHalf } = require('../body-report/career-half.cjs');
const { createScriptedKeyboard } = require('../strike-report/scripted-keyboard.cjs');
const { clock, pitch } = require('../../src/data/match-sim.json');

const RANGE_METRES = 22, BETWEEN_MOMENTS_SECONDS = 1, SHOT_KEY = 'KeyD', LATEST_CONTACT_SECONDS = 2.5, LONGEST_FLIGHT_SECONDS = 4;
// Where on the goal line the thumb points, to the shooter's right of the middle; none when he lets the stick go.
const SPOTS = { left: -3, centre: 0, right: 3, idle: null }, PRESS_SECONDS = [0.1, 0.4, 0.7];

/* Every moment of a first half in which one of the user's men has the ball within range of the goal, played on again and again
   from there: with the thumb at each spot of the goal and with each press of the real shot button. The match may be another version's
   (`played`), so that two versions shoot from the very same moments. */
function shootFromMatch({ fixture, view, played = view }) {
  const { api } = loadGame({ quiet: true, root: path.join(view, 'src') }), page = loadGame({ page: 'derbi.html', quiet: true, root: path.join(view, 'src'), first: [sourceDefining('bindDerbyControls', { page: 'derbi.html' }).file] });
  return momentsOf({ fixture, view: played }).flatMap(({ time, checkpoint }) => {
    const restored = () => {
      const moment = JSON.parse(checkpoint);
      api.relaunchSavedBall?.(moment.state.ball);
      return api.restoreSimulation(moment);
    };
    return Object.keys(SPOTS).flatMap(spot => PRESS_SECONDS.map(pressSeconds => ({ spot, pressSeconds, ...shootFrom({ api, page, simulation: restored() }, { spot, pressSeconds }) })))
      .filter(({ xg }) => xg != null).map(shot => ({ fixture, moment: Number(time.toFixed(1)), ...shot }));
  });
}

function momentsOf(half) {
  const moments = [];
  playFirstHalf(half, (simulation, api) => {
    if (simulation.time < (moments.at(-1)?.time ?? -Infinity) + BETWEEN_MOMENTS_SECONDS || !isInRange(simulation)) return;
    moments.push({ time: simulation.time, checkpoint: JSON.stringify(api.snapshotSimulation(simulation)) });
  });
  return moments;
}

function isInRange(simulation) {
  const carrier = usersCarrier(simulation);
  return !!carrier && simulation.ball.heldBy == null && !(simulation.ball.control && simulation.ball.height > 0) && metresTo(carrier.position, goalOf(simulation, carrier)) <= RANGE_METRES;
}

const goalOf = ({ teams }, { teamId }) => ({ x: teams.find(({ id }) => id === teamId).direction * pitch.length / 2, y: 0 });

const metresTo = (from, to) => Math.hypot(to.x - from.x, to.y - from.y);

/* One press of the button, the thumb on its spot all the way from the press to the contact. Nothing comes of it when the ball is
   taken off him first. */
function shootFrom({ api, page, simulation }, { spot, pressSeconds }) {
  const match = { simulation, fieldView: '3d', activeTab: 'pitch' }, shooter = usersCarrier(simulation), since = simulation.events.length;
  const keyboard = createScriptedKeyboard({ careerControl: api.careerControl, bindDerbyControls: page.api.bindDerbyControls }, match, page.ctx);
  api.setCareerControl(match, true, keyboard.read);
  const step = () => { keyboard.steer(thumbAt(simulation, shooter, SPOTS[spot])); keyboard.advance(clock.stepSeconds); api.careerDriver(match)(); };
  const shotAt = () => simulation.events.findIndex((event, index) => index >= since && event.type === 'shot' && event.fromId === shooter.id);
  keyboard.press(SHOT_KEY);
  for (let seconds = 0; seconds < LATEST_CONTACT_SECONDS && shotAt() < 0; seconds += clock.stepSeconds) {
    if (Math.abs(seconds - pressSeconds) < clock.stepSeconds / 2) keyboard.release(SHOT_KEY);
    step();
  }
  return shotAt() < 0 ? null : whatBecameOf(simulation, { index: shotAt(), shooter, step });
}

// The thumb points from the ball, which may have rolled a stride ahead of him.
function thumbAt(simulation, shooter, metresToTheRight) {
  if (metresToTheRight == null) return { x: 0, y: 0 };
  const { position } = simulation.ball, { x: goalLine } = goalOf(simulation, shooter), spot = { x: goalLine, y: metresToTheRight * Math.sign(goalLine) }, distance = metresTo(position, spot);
  return { x: (spot.x - position.x) / distance, y: (spot.y - position.y) / distance };
}

function whatBecameOf(simulation, { index, shooter, step }) {
  const { events } = simulation, shot = events[index], launch = { ...simulation.shooting.option }, isOver = () => events.slice(index + 1).some(({ type }) => type === 'goal' || type === 'shot');
  // Counted in steps: after the whistle the match clock stands still.
  for (let seconds = 0; seconds < LONGEST_FLIGHT_SECONDS && !isOver(); seconds += clock.stepSeconds) step();
  const next = events.slice(index + 1), outcome = next.find(({ type }) => ['goal', 'save', 'wide', 'block', 'post', 'ballOut'].includes(type));
  const right = Math.sign(shot.target.x), goal = next.find(({ type }) => type === 'goal' || type === 'shot');
  return { slot: shooter.slot, distance: shot.distance, from: { depth: pitch.length / 2 - Math.abs(shot.fromPos.x), right: shot.fromPos.y * right }, xg: shot.xg,
    aimedRight: shot.target.y * right, aimedHeight: shot.target.height, speed: shot.power, pressure: shot.pressure, blocked: shot.blocked, body: launch.body, style: shot.style,
    isGoal: goal?.type === 'goal', outcome: outcome?.type ?? 'none', onTarget: !!shot.onTarget, keeper: shot.keeper && { set: shot.keeper.set, reaction: shot.keeper.reactionSeconds, distance: shot.keeper.distance } };
}

module.exports = { shootFromMatch, PRESS_SECONDS, SPOTS };
