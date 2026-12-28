const { careerGame, giveBall } = require('./career-buttons.cjs');
const { filmPlayer, filmReplay, captureFrame } = require('./strike-film.cjs');
const { readLegs } = require('./support-foot.cjs');

const STEP_SECONDS = 0.1, SIDES = ['Left', 'Right'], ON_THE_GRASS = 0.0065;
/* How far the thumb is off the middle of the stick, and whether the other one is on the sprint button. Who knocks the ball on
   needs longer until the touch he was given it with is behind him. */
const PACES = { slow: { speed: 2, share: 0.2, runUpSteps: 16 }, running: { speed: 5.4, share: 1, runUpSteps: 16 }, sprinting: { speed: 7.1, share: 1, sprints: true, runUpSteps: 26 } };
const AFTER_STEPS = 8;

/* A run with the ball at one pace, then one press of a strike button for `seconds`: everything the match has shown. The
   stick is let go as the button goes down, unless he `runsOn`. `later` has the press come that many steps later, at
   another moment of his stride. */
function pressOnTheRun({ button, seconds, pace, later = 0, runsOn = false }) {
  const game = careerGame('touch'), { speed, share, sprints, runUpSteps } = PACES[pace], carrier = giveBall(game, { speed, x: -12 }), { api, simulation } = game, { direction } = simulation.teams[0];
  const frames = [captureFrame(simulation, api)], speeds = [], step = () => { game.step(); frames.push(captureFrame(simulation, api)); speeds.push(Math.hypot(carrier.velocity.x, carrier.velocity.y)); };
  const play = count => { for (let index = 0; index < count; index++) step(); };
  game.steer(direction, share);
  if (sprints) game.sprint();
  play(runUpSteps + later);
  if (!runsOn) game.letGoStick(direction);
  const pressedAt = simulation.time, ran = speeds.at(-1), since = simulation.events.length;
  game.press(button);
  play(Math.round(seconds / STEP_SECONDS));
  game.release(button);
  play(AFTER_STEPS);
  const struck = [...simulation.events].slice(since).filter(event => event.strike && event.fromId === carrier.id);
  return { frames, carrier, struck, pressedAt, ran, speeds: speeds.slice(runUpSteps + later) };
}

async function filmPress(press, { replay = false } = {}) {
  const legs = await readLegs(), [event] = press.struck;
  return replay ? filmReplay(press.frames, { event, ...legs }) : filmPlayer(press.frames, { playerId: press.carrier.id, ...legs });
}

/* The stretches in which a boot is on the grass and the ones in which it is in the air, one after the other: `slide`
   is how far it gets from where it came down. */
function stretchesOf(pictures, side) {
  const stretches = [];
  for (const picture of pictures) {
    const down = picture.soles[side] <= ON_THE_GRASS, { x, z } = picture[side];
    if (stretches.at(-1)?.down !== down) stretches.push({ side, down, from: picture.time, x, z, slide: 0, deepest: 0 });
    const stretch = stretches.at(-1);
    Object.assign(stretch, { to: picture.time, slide: Math.max(stretch.slide, Math.hypot(x - stretch.x, z - stretch.z)), deepest: Math.min(stretch.deepest, picture.soles[side]) });
  }
  return stretches;
}

const airOf = (pictures, side) => stretchesOf(pictures, side).filter(stretch => !stretch.down);

module.exports = { pressOnTheRun, filmPress, stretchesOf, airOf, SIDES };
