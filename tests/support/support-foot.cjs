const assert = require('node:assert/strict');
const { placeReceiver, manualControl } = require('./strike.cjs');
const { loadBootSoles } = require('./boot-sole.cjs');
const { support } = require('../../src/data/match-sim-strike-view.json');

/* The boot he stands on carries the strike: it is on the grass before the other one meets the ball and stays where it
   is for a moment after it. Measured on the real boot, studs and all. A stud may press into the blades a little. */
const PICTURE_SECONDS = 0.016, HIGHEST = 0.015, DEEPEST = -0.004, FURTHEST_SLIDE = 0.01, RADIANS = Math.PI / 180, BENT_DEGREES = 25;

// The input of one strike: the button goes down for `held` steps, then the ball goes to `bearing` off the way he looks.
function strikeInput(fixture, { action, bearing = 0, held = 0, speed }) {
  const receiver = action === 'pass' ? placeReceiver(fixture, { bearing: bearing * RADIANS, distance: 8 }) : null, { direction } = fixture.team;
  const stick = speed ? { x: direction, y: 0, strength: 1 } : undefined, command = { action, receiver, request: { action, power: 0.5, x: direction, y: 0 } };
  const idle = manualControl(fixture, { stick }), hold = manualControl(fixture, { preparing: command, stick }), fire = manualControl(fixture, { ...command, stick });
  return [...Array(4).fill(idle), ...Array(held).fill(hold), fire, ...Array(9).fill(idle)];
}

const strikeOf = ({ simulation, carrier }) => simulation.events.findLast(event => event.strike && event.fromId === carrier.id);
const otherSide = { Left: 'Right', Right: 'Left' };

// What a film has to read from the posed player for assertStandsFirm.
async function readLegs() {
  const soles = await loadBootSoles();
  return { pictureSeconds: PICTURE_SECONDS, measure: actor => ({ soles: { Left: soles.height(actor, 'Left'), Right: soles.height(actor, 'Right') },
    knees: { Left: kneeBend(actor, 'Left'), Right: kneeBend(actor, 'Right') } }) };
}

function kneeBend(actor, side) {
  const [hip, knee, ankle] = ['UpLeg', 'Leg', 'Foot'].map(part => actor.bones[side + part].getWorldPosition(actor.pos.clone()));
  return knee.clone().sub(hip).angleTo(ankle.sub(knee)) / RADIANS;
}

/* A pass let go of after a wait meets the ball 0.06 s later: the picture that shows it first comes a little too late to
   stand for the whole 0.05 s. A tap on the run can find the foot more than a metre from where it has to be, and so can
   a pass out of the stride, which stands on it for the strike itself and runs on. */
const STANCES = { settled: { before: support.settledSeconds, after: support.holdSeconds }, midStride: { before: support.latestSeconds, after: support.holdSeconds },
  inStride: { before: support.latestSeconds, after: 0.03 } };

function assertStandsFirm({ pictures }, { time, strike }, { stance = 'settled' } = {}) {
  const side = otherSide[strike.foot], { before, after } = STANCES[stance], standing = pictures.filter(picture => picture.time > time - before + PICTURE_SECONDS && picture.time < time + after);
  assert.ok(standing.length >= Math.floor((before + after) / PICTURE_SECONDS) - 1, 'the pictures around the contact are there');
  for (const picture of standing) {
    const when = `${(picture.time - time).toFixed(3)} s from the contact`, slide = Math.hypot(picture[side].x - standing[0][side].x, picture[side].z - standing[0][side].z);
    assert.ok(picture.soles[side] <= HIGHEST, `the sole is ${(picture.soles[side] * 100).toFixed(1)} cm off the grass, ${when}`);
    assert.ok(picture.soles[side] >= DEEPEST, `the sole is ${(-picture.soles[side] * 100).toFixed(1)} cm in the grass, ${when}`);
    assert.ok(slide <= FURTHEST_SLIDE, `the boot has slid ${(slide * 100).toFixed(1)} cm, ${when}`);
  }
  const loaded = pictures.find(picture => picture.time >= time);
  assert.ok(loaded.knees[side] >= BENT_DEGREES, `the knee under his weight is bent by ${loaded.knees[side].toFixed(0)} degrees`);
}

module.exports = { strikeInput, strikeOf, readLegs, assertStandsFirm, STANDING_SOLE: { highest: HIGHEST, deepest: DEEPEST } };
