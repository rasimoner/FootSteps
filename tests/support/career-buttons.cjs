const { loadGame, sourceDefining } = require('./game.cjs');

const controlsModule = sourceDefining('bindDerbyControls', { page: 'derbi.html' }).file;
const KEYS = { pass: 'KeyS', through: 'KeyW', shoot: 'KeyD', cross: 'KeyA' }, SWIPE_UP = -40, STEP_MILLISECONDS = 100;
const STICK_BOX = { left: 0, top: 0, width: 100, height: 100 };
let programs = null;

/* The career match with its real buttons bound to a hand-moved clock: `device` presses with a finger or a key, and
   steers with the thumb on the stick or with an arrow. `inputs` is everything the match has read from them. A step of the match
   takes longer or shorter at another speed. */
function careerGame(device, { stepMilliseconds = STEP_MILLISECONDS } = {}) {
  programs ??= { career: loadGame({ quiet: true }), pad: loadGame({ page: 'derbi.html', quiet: true, first: [controlsModule] }) };
  const { api, run } = programs.career, { api: buttons, ctx } = programs.pad;
  run("M=null;S=fresh();init();S.matchSalt=73;startMatch();setMatchView('3d')");
  const match = api.M, listeners = {}, surface = padSurface(listeners), inputs = [];
  let now = 0;
  ctx.performance = { now: () => now };
  ctx.addEventListener = ctx.document.addEventListener = (type, listener) => { listeners[type] = listener; };
  const controls = buttons.bindDerbyControls({ element: surface.element, compactDefense: true, state: () => api.careerControl(match), enabled: () => true, signal() {} });
  const read = () => inputs[inputs.push(controls.read()) - 1];
  api.setCareerControl(match, true, read);
  return { api, simulation: match.simulation, session: api.careerControl(match), read, inputs, draw: controls.draw, clear: controls.clear, pageLosesFocus: () => listeners.blur({ type: 'blur' }), element: surface.element,
    ...hands(device, { touch: surface.touch, key: (code, type) => listeners[type]({ type, code, repeat: false, preventDefault() {} }) }),
    step(count = 1) { for (let index = 0; index < count; index++) { now += stepMilliseconds; api.careerDriver(match)(); } },
    wait(milliseconds) { now += milliseconds; } };
}

// What happens to a node the page hears as well, and before it.
function padSurface(page) {
  const nodes = {}, pointers = {};
  const element = id => nodes[id] ??= padElement((type, listener) => { pointers[`${id}:${type}`] = listener; });
  function touch(id, type, at = {}) {
    const event = { type, target: element(id), pointerId: at.pointer ?? 1, pointerType: at.pointerType ?? 'touch', clientX: at.x ?? 0, clientY: at.y ?? 0, preventDefault() {} };
    for (const listener of [page[type], pointers[`${id}:${type}`]]) listener?.(event);
  }
  return { element, touch };
}

function padElement(addEventListener) {
  const classes = new Set();
  return { contains(node) { return node === this; }, style: { setProperty() {}, removeProperty() {} }, firstChild: { style: {} }, lastChild: {}, dataset: domDataset(), hidden: false, addEventListener, setPointerCapture() {}, hasPointerCapture: () => false,
    getBoundingClientRect: () => STICK_BOX,
    classList: { add: (...names) => names.forEach(name => classes.add(name)), remove: (...names) => names.forEach(name => classes.delete(name)), contains: name => classes.has(name) } };
}

// A page keeps every data attribute as text.
const domDataset = () => new Proxy({}, { set: (values, name, value) => { values[name] = String(value); return true; } });

// A finger lofts a pass by swiping up; the keyboard has a key of its own for the cross.
function hands(device, { touch, key }) {
  const arrow = direction => direction > 0 ? 'ArrowRight' : 'ArrowLeft', thumb = { pointer: 2, y: STICK_BOX.height / 2 };
  if (device === 'keyboard') return { touch, press: id => key(KEYS[id], 'keydown'), release: id => key(KEYS[id], 'keyup'),
    steer: direction => key(arrow(direction), 'keydown'), letGoStick: direction => key(arrow(direction), 'keyup') };
  const button = id => id === 'cross' ? 'pass' : id, lift = id => id === 'cross' ? { y: SWIPE_UP } : {};
  return { touch,
    press(id) { touch(button(id), 'pointerdown'); if (id === 'cross') touch('pass', 'pointermove', lift(id)); },
    release: id => touch(button(id), 'pointerup', lift(id)),
    steer: (direction, share = 1) => touch('stick', 'pointerdown', { ...thumb, x: STICK_BOX.width * (1 + direction * share) / 2 }),
    sprint: () => touch('run', 'pointerdown', { pointer: 3 }),
    letGoStick: () => touch('stick', 'pointerup', thumb) };
}

/* The ball at the feet of the user's forward, nobody near him. `speed` has him running at the goal. */
function giveBall({ api, simulation, session }, { speed = 0, x = 30 } = {}) {
  const [home, away] = simulation.teams, carrier = home.players.at(-1);
  for (const [index, player] of away.players.entries()) Object.assign(player, { position: { x: -45 * home.direction, y: -28 + index * 5 }, velocity: { x: 0, y: 0 } });
  Object.assign(carrier, { position: { x: x * home.direction, y: 2 }, heading: home.direction > 0 ? 0 : Math.PI, velocity: { x: speed * home.direction, y: 0 } });
  carrier.target = { ...carrier.position };
  api.placeSimulationBall(simulation, { teamId: home.id, ownerId: carrier.id, position: { x: carrier.position.x + 0.35 * home.direction, y: 2 } });
  Object.assign(session, { selectedId: carrier.id, defending: false, waiting: null });
  return carrier;
}

module.exports = { careerGame, giveBall };
