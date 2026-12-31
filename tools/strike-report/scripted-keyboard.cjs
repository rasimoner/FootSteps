/* A keyboard and a thumb stick with no page behind them: the game's own bindings run on a clock the report moves by hand.
   `page` is where the game looks for its clock and its key events. */
function createScriptedKeyboard(api, match, page = globalThis) {
  const listeners = {}, nodes = new Map();
  let now = 0;
  const element = id => {
    if (!nodes.has(id)) nodes.set(id, stubElement());
    return nodes.get(id);
  };
  Object.defineProperty(page, 'performance', { configurable: true, value: { now: () => now } });
  page.addEventListener = (type, listener) => { listeners[type] = listener; };
  page.document = { ...page.document, addEventListener() {} };
  const controls = api.bindDerbyControls({ element, compactDefense: true, state: () => api.careerControl(match), enabled: () => true, signal() {} });
  const send = type => code => listeners[type]({ type, code, repeat: false, preventDefault() {} });
  return { read: controls.read, press: send('keydown'), release: send('keyup'), steer: ({ x, y }) => Object.assign(controls.pad, { x, y }), advance(seconds) { now += seconds * 1000; } };
}

function stubElement() {
  return { style: { setProperty() {}, removeProperty() {} }, firstChild: { style: {} }, lastChild: {}, hidden: false,
    classList: { add() {}, remove() {} }, addEventListener() {}, setPointerCapture() {} };
}

module.exports = { createScriptedKeyboard };
