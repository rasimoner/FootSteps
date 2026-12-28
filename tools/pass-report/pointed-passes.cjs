const path = require('node:path');
const { loadGame, sourceDefining } = require('../../tests/support/game.cjs');
const { playFirstHalf } = require('../body-report/career-half.cjs');
const { createScriptedKeyboard } = require('../strike-report/scripted-keyboard.cjs');
const { clock, pitch } = require('../../src/data/match-sim.json');
const { createPhone, loadPhoneView, PHONES } = require('./phone.cjs');
const { describeLane, metres } = require('./lanes.cjs');

const BETWEEN_MOMENTS_SECONDS = 2, REACH_METRES = [5, 30], PRESS_SECONDS = [0.1, 0.4], LATEST_CONTACT_SECONDS = 2.5, LONGEST_WAY_SECONDS = 6, LONGEST_CARRY_SECONDS = 10, SHOT_SECONDS = 4, PLAYED_ON_AFTER_SECONDS = 0.2, MATE_STRIDE = 7, AT_REST = { x: 0, y: 0 };
// The button of each kind, whether the thumb shows a man while it is pressed, and from where it is asked for.
const KINDS = { pass: { button: 'KeyS', isPointed: true }, idle: { button: 'KeyS' }, through: { button: 'KeyW', isPointed: true }, 'through-idle': { button: 'KeyW' }, cross: { button: 'KeyA', isFromTheWing: true }, 'one-touch': { button: 'KeyS', isPointed: true, isPlayedOn: true } };
const isPlain = kind => ['pass', 'idle', 'one-touch'].includes(kind);
const WING = { fromGoalMetres: 28.5, besideMetres: 18 };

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
    if (simulation.time < (moments.at(-1)?.time ?? -Infinity) + BETWEEN_MOMENTS_SECONDS || !usersPasser(simulation)) return;
    moments.push({ time: simulation.time, checkpoint: JSON.stringify(api.snapshotSimulation(simulation)) });
  });
  return moments;
}

// The user's outfield player who has the ball in open play, at his feet or a touch ahead of him.
function usersPasser({ ball, match, teams }) {
  if (match.phase !== 'playing' || ball.restart || ball.strike || ball.heldBy != null || ball.control || ball.carry?.skill) return null;
  const passer = teams.find(({ id }) => id === 'user').players.find(({ id }) => id === (ball.ownerId ?? ball.carry?.playerId));
  return passer && passer.slot !== 'GK' ? passer : null;
}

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
  const hand = playerWithPhone(game, simulation, phoneName), { button, isPointed, isPlayedOn } = KINDS[kind], passer = isPlayedOn ? sendOnItsWay(simulation, hand) : usersPasser(simulation);
  const mate = passer && canAskFor(simulation, passer, KINDS[kind]) ? shownMate({ simulation, phone: hand.phone, carrier: passer, turn }) : null;
  if (!mate) return null;
  const lane = describeLane(simulation, passer, mate), isBallAtFoot = simulation.ball.ownerId === passer.id, pressedAt = simulation.time;
  const given = pressAndLetGo(simulation, hand, { button, pressSeconds, passer, thumb: () => isPointed && areOnPitch(simulation, passer, mate) ? hand.phone.point(passer.id, mate.id, tremble) : AT_REST });
  if (!given) return null;
  const { pass, clearMetres } = given, released = whereTheyStand(simulation, pass, isPointed ? mate : null), became = whatBecameOf(simulation, pass, () => hand.step(AT_REST));
  return { by: 'player', isBallAtFoot, kind, phone: phoneName, pressSeconds, clearMetres, ...lane, ...released, isToHim: !isPointed || pass.toId === mate.id, secondsToContact: pass.time - pressedAt - pressSeconds,
    ...became, ...(isPlayedOn ? { isFirstTime: !given.hasTouched } : {}), ...(isPlain(kind) ? {} : { isShot: leadsToShot(game, simulation, pass) }) };
}

// One of them may be taken off while the button is down.
const areOnPitch = ({ teams }, ...men) => men.every(man => !man.sentOff && teams.some(({ players }) => players.includes(man)));

const canAskFor = (simulation, passer, { isFromTheWing }) => !isFromTheWing || isOnTheWing(simulation, passer);

// A pass to somebody free, whom the next one is asked of while this one is still coming to him.
function sendOnItsWay(simulation, hand) {
  const first = pressAndLetGo(simulation, hand, { button: KINDS.idle.button, pressSeconds: 0.1, passer: usersPasser(simulation), thumb: () => AT_REST });
  for (let seconds = 0; seconds < PLAYED_ON_AFTER_SECONDS; seconds += clock.stepSeconds) hand.step(AT_REST);
  return first && simulation.ball.flight?.toId === first.pass.toId ? simulation.teams.flatMap(({ players }) => players).find(({ id }) => id === first.pass.toId) : null;
}

function playerWithPhone({ api, page, view }, simulation, phoneName) {
  const match = { simulation, fieldView: '3d', activeTab: 'pitch' }, keyboard = createScriptedKeyboard({ careerControl: api.careerControl, bindDerbyControls: page.api.bindDerbyControls }, match, page.ctx);
  const phone = createPhone({ view, api, simulation, held: () => null }, PHONES[phoneName]);
  api.setCareerControl(match, true, () => phone.read({ ...keyboard.read(), touchSteering: true }));
  phone.look(api.careerControl(match));
  return { keyboard, phone, roomShown: () => api.careerControl(match).meantPass?.clearMetres, step(thumb) { keyboard.steer(thumb); keyboard.advance(clock.stepSeconds); api.careerDriver(match)(); phone.look(api.careerControl(match)); } };
}

function pressAndLetGo(simulation, { keyboard, step, roomShown }, { button, pressSeconds, passer, thumb }) {
  const since = simulation.events.length, given = () => simulation.events.slice(since).find(({ type, fromId }) => type === 'pass' && fromId === passer.id);
  let clearMetres = null;
  keyboard.press(button);
  for (let seconds = 0; seconds < LATEST_CONTACT_SECONDS && !given(); seconds += clock.stepSeconds) {
    if (Math.abs(seconds - pressSeconds) < clock.stepSeconds / 2) keyboard.release(button);
    step(thumb());
    clearMetres = roomShown() ?? clearMetres;
  }
  const pass = given();
  return pass ? { pass, clearMetres, hasTouched: simulation.events.slice(since, simulation.events.indexOf(pass)).some(({ type, toId }) => type === 'firstTouch' && toId === passer.id) } : null;
}

const isOnTheWing = ({ teams }, { teamId, position }) => pitch.length / 2 - position.x * teams.find(({ id }) => id === teamId).direction <= WING.fromGoalMetres && Math.abs(position.y) >= WING.besideMetres;

function whereTheyStand(simulation, pass, mate) {
  const { velocity } = simulation.ball, angle = Math.atan2(pass.toPos.y - pass.fromPos.y, pass.toPos.x - pass.fromPos.x);
  const shown = mate && Math.atan2(mate.position.y - pass.fromPos.y, mate.position.x - pass.fromPos.x), off = shown == null ? null : Math.abs(Math.atan2(Math.sin(angle - shown), Math.cos(angle - shown))) * 180 / Math.PI;
  return { speed: Math.hypot(velocity.x, velocity.y), passMetres: metres(pass.fromPos, pass.toPos), offDegrees: off, isBehindThem: isBehindThem(simulation, pass) };
}

// Into the room behind the last of the opponents but their keeper.
function isBehindThem({ teams }, { teamId, toPos }) {
  const { direction } = teams.find(({ id }) => id === teamId), last = teams.find(({ id }) => id !== teamId).players.filter(({ sentOff }) => !sentOff).map(({ position }) => position.x * direction).toSorted((left, right) => right - left)[1];
  return toPos.x * direction > last;
}

// Counted in steps: after the whistle the match clock stands still.
function until(seconds) {
  let steps = Math.round(seconds / clock.stepSeconds);
  return () => steps-- > 0;
}

// The team plays on by itself from the same moment: its next pass, when it is the same man who gives it.
function passByTeam({ api }, simulation) {
  const passer = usersPasser(simulation), since = simulation.events.length, passOf = () => simulation.events.slice(since).find(({ type, fromId }) => type === 'pass' && fromId === passer.id);
  const step = () => api.stepSimulation(simulation), stepsLeft = until(LONGEST_CARRY_SECONDS);
  while (stepsLeft() && !passOf() && (simulation.ball.ownerId ?? simulation.ball.carry?.playerId) === passer.id && !simulation.ball.restart) step();
  const pass = passOf();
  if (!pass) return null;
  const mate = simulation.teams.flatMap(({ players }) => players).find(({ id }) => id === pass.toId);
  return { by: 'team', kind: pass.cross ? 'cross' : 'pass', ...describeLane(simulation, passer, mate), ...whereTheyStand(simulation, pass, mate), isToHim: true, ...whatBecameOf(simulation, pass, step) };
}

/* Who has the ball next, or plays it on as it comes: the pass is kept when it is one of his own. */
function whatBecameOf(simulation, pass, step) {
  const { ball, events } = simulation, index = events.indexOf(pass), stepsLeft = until(LONGEST_WAY_SECONDS);
  const next = type => events.slice(index + 1).find(event => event.type === type), takenBy = () => next('aerialContact')?.fromId ?? ball.heldBy ?? ball.ownerId, isStopped = () => !!ball.restart || !!simulation.referee.stoppage;
  while (stepsLeft() && takenBy() == null && !isStopped()) step();
  const takerId = takenBy(), teamOf = id => simulation.teams.find(({ players }) => players.some(player => player.id === id))?.id, sideOf = id => teamOf(id) === pass.teamId ? 'own' : 'opponent';
  const wentTo = takerId != null ? sideOf(takerId) : isStopped() ? whistledFor(ball.restart, pass) : 'nobody';
  return { wentTo, isTakenByHim: takerId === pass.toId, isOffside: !!next('offside'), lofted: !!pass.lofted, isCross: !!pass.cross, ...describeTouch(next('firstTouch'), pass, sideOf) };
}

// One that wins a free kick or a throw-in is kept as well.
const whistledFor = (restart, { teamId }) => restart?.teamId === teamId ? 'own' : 'whistle';

function describeTouch(touch, pass, sideOf) {
  return touch ? { waySeconds: touch.time - pass.time, touchMetres: metres(pass.fromPos, touch.fromPos), touchSpeed: touch.speed, touchedBy: sideOf(touch.toId), isTouchClean: touch.success } : {};
}

// Whether the pass leads to a shot, the team playing on by itself from where it went.
function leadsToShot({ api }, simulation, { teamId, tick }) {
  for (const stepsLeft = until(SHOT_SECONDS); stepsLeft();) api.stepSimulation(simulation);
  return simulation.events.some(event => event.type === 'shot' && event.tick >= tick && event.teamId === teamId);
}

module.exports = { passFromMatch, PRESS_SECONDS };
