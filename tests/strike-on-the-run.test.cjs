const test = require('node:test');
const assert = require('node:assert/strict');
const { pressOnTheRun, filmPress, stretchesOf, airOf, SIDES } = require('./support/pressed-run.cjs');

const BUTTONS = ['shoot', 'pass', 'through', 'cross'], PACES = ['slow', 'running', 'sprinting'], HOLDS = [0.2, 0.4, 0.6, 3];
// The button comes at two moments of the stride that are far apart.
const MOMENTS = [2, 5];
const SLIDE_METRES = 0.03, DEPTH_METRES = 0.02, STANDING_METRES = 0.01, EPSILON = 1e-6;
// A boot that only brushes the grass on its way through is not one he stands on.
const STANDS_SECONDS = 0.04;
/* How much longer than in his run a boot may be in the air up to the contact: the last step of a shot is a long one, and
   a cross can have him turn first. The steps with the ball at his feet are shorter than those of a free run, and with the
   button down he makes one of those: that long a flight is no mistake. */
const LONGER_SECONDS = { shoot: 0.16, pass: 0.05, through: 0.05, cross: 0.16 }, FREE_FLIGHT_SECONDS = 0.78;
const longestFlight = (usual, { button }) => Math.max(usual + LONGER_SECONDS[button], FREE_FLIGHT_SECONDS);
// To a man behind him he has to turn a little further first.
const SECONDS_TO_CONTACT = { tap: 0.25, pass: 0.1 }, FULL_BAR_SECONDS = 0.62;

const each = (lists, run) => lists.reduce((rows, list) => rows.flatMap(row => list.map(item => [...row, item])), [[]]).forEach(row => run(...row));
const standsOf = (pictures, { from, to }) => SIDES.flatMap(side => stretchesOf(pictures, side)).filter(stretch => stretch.down && stretch.to >= from && stretch.from <= to && stretch.to - stretch.from >= STANDS_SECONDS);
const supportOf = ({ strike }) => strike.foot === 'Left' ? 'Right' : 'Left';

const flightsOf = pictures => SIDES.flatMap(side => airOf(pictures, side));
// Slow motion begins too late to hold a whole step of the run, so it is measured against the live run.
const usualFlight = (live, press) => Math.max(...flightsOf(live).filter(({ from, to }) => from > live[0].time && to < press.pressedAt).map(({ from, to }) => to - from));

function assertRunsOnBothFeet(pictures, { press, usual, longest }) {
  const [event] = press.struck, flights = flightsOf(pictures);
  for (const { side, from, to } of flights.filter(flight => flight.to > press.pressedAt && flight.from < event.time)) {
    const seconds = Math.min(to, event.time) - from;
    assert.ok(seconds <= longest, `the ${side} boot is in the air for ${seconds.toFixed(2)} s, in his run for ${usual.toFixed(2)} s`);
  }
}

function assertStandsWithoutSliding(pictures, span) {
  for (const { side, from, slide, deepest } of standsOf(pictures, span)) {
    assert.ok(slide <= SLIDE_METRES, `the ${side} boot slides ${(slide * 100).toFixed(1)} cm from ${from.toFixed(2)} s on`);
    assert.ok(deepest >= -DEPTH_METRES, `the ${side} boot is ${(-deepest * 100).toFixed(1)} cm in the grass`);
  }
}

each([BUTTONS, PACES], (button, pace) => test(`${button}, ${pace}: with the button down he runs on both feet and strikes in his last step`, async () => {
  for (const seconds of HOLDS) for (const later of MOMENTS) {
    const press = pressOnTheRun({ button, seconds, pace, later }), [event] = press.struck, { pictures } = await filmPress(press);
    assert.equal(press.struck.length, 1, 'one strike for one press');
    const usual = usualFlight(pictures, press);
    assertRunsOnBothFeet(pictures, { press, usual, longest: longestFlight(usual, { button, pace }) });
    assertStandsWithoutSliding(pictures, { from: press.pressedAt, to: event.time });
    const contact = pictures.find(picture => picture.time >= event.time - EPSILON);
    assert.ok(contact.soles[supportOf(event)] <= STANDING_METRES, 'he stands beside the ball when he strikes it');
  }
}));

each([['shoot', 'pass'], PACES], (button, pace) => test(`${button}, ${pace}: slow motion shows the same steps`, async () => {
  for (const seconds of [0.2, 0.6]) {
    const press = pressOnTheRun({ button, seconds, pace, later: MOMENTS[0] }), [event] = press.struck, live = await filmPress(press), { pictures } = await filmPress(press, { replay: true });
    const usual = usualFlight(live.pictures, press);
    assertRunsOnBothFeet(pictures, { press, usual, longest: longestFlight(usual, { button, pace }) });
    assertStandsWithoutSliding(pictures.filter(({ time }) => time <= event.time), { from: press.pressedAt, to: event.time });
  }
}));

each([BUTTONS, ['running', 'sprinting']], (button, pace) => test(`${button}, ${pace}: he runs on out of the strike without sliding`, async () => {
  const press = pressOnTheRun({ button, seconds: 0.4, pace, later: MOMENTS[0], runsOn: true }), [event] = press.struck, { pictures } = await filmPress(press);
  assertStandsWithoutSliding(pictures, { from: event.time, to: event.time + 0.5 });
}));

each([PACES], pace => test(`${pace}: with the stick let go he keeps his pace while the button is down, and gains none`, () => {
  const { speeds, ran, pressedAt, struck: [event] } = pressOnTheRun({ button: 'shoot', seconds: 3, pace }), held = speeds.slice(0, Math.floor((event.time - pressedAt) / 0.1));
  for (const speed of held) assert.ok(Math.abs(speed - ran) < 0.05, `${speed.toFixed(2)} m/s instead of ${ran.toFixed(2)}`);
}));

each([['shoot', 'pass'], PACES], (button, pace) => test(`${button}, ${pace}: the ball rolls on ahead of him and is in front of the boot that strikes it`, async () => {
  const press = pressOnTheRun({ button, seconds: 0.6, pace, later: MOMENTS[0] }), [event] = press.struck, { pictures } = await filmPress(press);
  const ahead = ({ heading, root }, point) => (point.x - root.x) * Math.sin(heading) + (point.z - root.z) * Math.cos(heading);
  const distances = pictures.filter(({ time }) => time >= press.pressedAt && time < event.time).map(picture => ahead(picture, picture.ball));
  assert.ok(Math.min(...distances) > 0.4, `the ball is ${Math.min(...distances).toFixed(2)} m ahead of him`);
  const contact = pictures.find(({ time }) => time >= event.time - EPSILON);
  // Which pass he plays depends on where the others are: ahead, square or with the heel, the boot comes from behind the ball's way.
  const boot = contact[event.strike.foot], way = { x: event.toPos.x - event.fromPos.x, z: event.toPos.y - event.fromPos.y };
  assert.ok((contact.ball.x - boot.x) * way.x + (contact.ball.z - boot.z) * way.z > 0, 'the boot comes from the side it plays the ball with');
}));

each([['shoot', 'pass', 'through'], PACES], (button, pace) => test(`${button}, ${pace}: the ball leaves soon after the button is let go`, () => {
  for (const seconds of [0.1, 0.2, 0.4, 0.6, 3]) for (const later of MOMENTS) {
    const { struck: [event], pressedAt } = pressOnTheRun({ button, seconds, pace, later }), released = Math.min(seconds, FULL_BAR_SECONDS);
    const waited = event.time - pressedAt - released, longest = button === 'shoot' ? SECONDS_TO_CONTACT.tap : SECONDS_TO_CONTACT.pass;
    assert.ok(waited <= longest + EPSILON, `${seconds} s: ${waited.toFixed(2)} s after letting go`);
  }
}));
