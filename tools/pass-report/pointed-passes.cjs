const path = require('node:path');
const { loadGame, sourceDefining } = require('../../tests/support/game.cjs');
const { usersCarrier } = require('../../tests/support/preview-scenes.cjs');
const { playFirstHalf } = require('../body-report/career-half.cjs');
const { createScriptedKeyboard } = require('../strike-report/scripted-keyboard.cjs');
const { clock } = require('../../src/data/match-sim.json');
const { createPhone, loadPhoneView, PHONES } = require('./phone.cjs');
const { describeLane, metres } = require('./lanes.cjs');

const BETWEEN_MOMENTS_SECONDS = 2, REACH_METRES = [5, 30], PRESS_SECONDS = [0.1, 0.4], LATEST_CONTACT_SECONDS = 2.5, LONGEST_WAY_SECONDS = 6, LONGEST_CARRY_SECONDS = 10, MATE_STRIDE = 7;
const BUTTONS = { pass: 'KeyS', through: 'KeyW', cross: 'KeyA' };

/* Every moment of a first half in which one of the user's men has the ball at his feet, played on from there with each phone and each
   press of the real button, the thumb on one team-mate he sees on that phone; and once by the team itself, without the player. The match
   may be another version's (`played`), so that two versions pass from the very same moments. */
async function passFromMatch({ fixture, view, played = view, kinds = ['pass'], tremble = 0 }) {
  const root = path.join(view, 'src'), { api } = loadGame({ quiet: true, root }), bindings = sourceDefining('bindDerbyControls', { page: 'derbi.html' }).file;
  const page = loadGame({ page: 'derbi.html', quiet: true, root, first: [bindings] }), game = { api, page, view: await loadPhoneView(root) };
  return momentsOf({ fixture, view: played }).flatMap(({ time, checkpoint }, index) => {
    const restored = () => api.restoreSimulation(JSON.parse(checkpoint)), moment = Number(time.toFixed(1));
    const own = kinds.flatMap(kind => Object.keys(PHONES).flatMap(phone => PRESS_SECONDS.map(pressSeconds => passOnce(game, restored(), { kind, phone, pressSeconds, turn: index * MATE_STRIDE + fixture, tremble: trembleOf(tremble, index) }))));
    return [...own, passByTeam(game, restored())].filter(Boolean).map(pass => ({ fixture, moment, ...pass }));
  });
}

const trembleOf = (degrees, index) => degrees * (index % 2 ? 1 : -1);

function momentsOf(half) {
  const moments = [];
  playFirstHalf(half, (simulation, api) => {
    if (simulation.time < (moments.at(-1)?.time ?? -Infinity) + BETWEEN_MOMENTS_SECONDS || !hasBallAtFeet(simulation)) return;
    moments.push({ time: simulation.time, checkpoint: JSON.stringify(api.snapshotSimulation(simulation)) });
  });
  return moments;
}

const hasBallAtFeet = simulation => !!usersCarrier(simulation) && simulation.ball.heldBy == null && !simulation.ball.control;

// The team-mates a pass can be meant for. `turn` picks another one at every moment, whether he is free or not.
function shownMate({ simulation, phone, carrier, turn }) {
  const team = simulation.teams.find(({ id }) => id === carrier.teamId), [nearest, farthest] = REACH_METRES;
  const mates = team.players.filter(mate => mate !== carrier && !mate.sentOff && mate.slot !== 'GK' && phone.shows(mate.id)
    && metres(mate.position, carrier.position) >= nearest && metres(mate.position, carrier.position) <= farthest);
  return mates[turn % mates.length];
}

/* One press of the button, the thumb on the team-mate all the way from the press to the contact. Nothing comes of it when the ball is
   taken off him first. */
function passOnce(game, simulation, { kind, phone: phoneName, pressSeconds, turn, tremble }) {
  const { api, page, view } = game, match = { simulation, fieldView: '3d', activeTab: 'pitch' }, passer = usersCarrier(simulation), since = simulation.events.length;
  const keyboard = createScriptedKeyboard({ careerControl: api.careerControl, bindDerbyControls: page.api.bindDerbyControls }, match, page.ctx);
  const phone = createPhone({ view, api, simulation, held: () => null }, PHONES[phoneName]);
  api.setCareerControl(match, true, () => phone.read({ ...keyboard.read(), touchSteering: true }));
  phone.look(api.careerControl(match));
  const mate = shownMate({ simulation, phone, carrier: passer, turn });
  if (!mate) return null;
  const lane = describeLane(simulation, passer, mate), passAt = () => simulation.events.findIndex((event, index) => index >= since && event.type === 'pass' && event.fromId === passer.id);
  const step = thumb => { keyboard.steer(thumb); keyboard.advance(clock.stepSeconds); api.careerDriver(match)(); phone.look(api.careerControl(match)); };
  keyboard.press(BUTTONS[kind]);
  const pressedAt = simulation.time;
  for (let seconds = 0; seconds < LATEST_CONTACT_SECONDS && passAt() < 0; seconds += clock.stepSeconds) {
    if (Math.abs(seconds - pressSeconds) < clock.stepSeconds / 2) keyboard.release(BUTTONS[kind]);
    step(phone.point(passer.id, mate.id, tremble));
  }
  if (passAt() < 0) return null;
  const pass = simulation.events[passAt()], released = whereTheyStand(simulation, pass, mate);
  return { by: 'player', kind, phone: phoneName, pressSeconds, ...lane, ...released, isToHim: pass.toId === mate.id, secondsToContact: pass.time - pressedAt - pressSeconds,
    ...whatBecameOf(simulation, pass, () => step({ x: 0, y: 0 })) };
}

function whereTheyStand(simulation, pass, mate) {
  const { velocity } = simulation.ball, angle = Math.atan2(pass.toPos.y - pass.fromPos.y, pass.toPos.x - pass.fromPos.x);
  const shown = mate && Math.atan2(mate.position.y - pass.fromPos.y, mate.position.x - pass.fromPos.x), off = shown == null ? null : Math.abs(Math.atan2(Math.sin(angle - shown), Math.cos(angle - shown))) * 180 / Math.PI;
  return { speed: Math.hypot(velocity.x, velocity.y), passMetres: metres(pass.fromPos, pass.toPos), offDegrees: off };
}

// Counted in steps: after the whistle the match clock stands still.
function until(seconds) {
  let steps = Math.round(seconds / clock.stepSeconds);
  return () => steps-- > 0;
}

// The team plays on by itself from the same moment: its next pass, when it is the same man who gives it.
function passByTeam({ api }, simulation) {
  const passer = usersCarrier(simulation), since = simulation.events.length, passOf = () => simulation.events.slice(since).find(({ type, fromId }) => type === 'pass' && fromId === passer.id);
  const step = () => api.stepSimulation(simulation), stepsLeft = until(LONGEST_CARRY_SECONDS);
  while (stepsLeft() && !passOf() && (simulation.ball.ownerId ?? simulation.ball.carry?.playerId) === passer.id && !simulation.ball.restart) step();
  const pass = passOf();
  if (!pass) return null;
  const mate = simulation.teams.flatMap(({ players }) => players).find(({ id }) => id === pass.toId);
  return { by: 'team', kind: pass.cross ? 'cross' : 'pass', ...describeLane(simulation, passer, mate), ...whereTheyStand(simulation, pass, mate), isToHim: true, ...whatBecameOf(simulation, pass, step) };
}

/* Who has the ball next: the pass is kept when it is one of his own. What stopped it is told for one that is lost. */
function whatBecameOf(simulation, pass, step) {
  const { ball, events } = simulation, index = events.indexOf(pass), stepsLeft = until(LONGEST_WAY_SECONDS);
  const holder = () => ball.heldBy ?? ball.ownerId, isOver = () => holder() != null || !!ball.restart || !!simulation.referee.stoppage;
  while (stepsLeft() && !isOver()) step();
  const next = events.slice(index + 1), touch = next.find(({ type }) => type === 'firstTouch'), teamOf = id => simulation.teams.find(({ players }) => players.some(player => player.id === id))?.id;
  const keeperId = holder(), kept = keeperId != null && teamOf(keeperId) === pass.teamId, wentTo = kept ? 'own' : keeperId != null ? 'opponent' : ball.restart || simulation.referee.stoppage ? 'whistle' : 'nobody';
  return { wentTo, isTakenByHim: keeperId === pass.toId, lofted: !!pass.lofted, isCross: !!pass.cross, ...(touch ? { waySeconds: touch.time - pass.time, touchMetres: metres(pass.fromPos, touch.fromPos), touchSpeed: touch.speed, touchedBy: teamOf(touch.toId) === pass.teamId ? 'own' : 'opponent', isTouchClean: touch.success } : {}) };
}

module.exports = { passFromMatch, PRESS_SECONDS };
