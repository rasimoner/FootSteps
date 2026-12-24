/* A keyboard with no page behind it: the game's own key bindings run on a clock the report moves by hand. */
function createScriptedKeyboard(api, match) {
  const listeners = {}, nodes = new Map();
  let now = 0;
  const element = id => {
    if (!nodes.has(id)) nodes.set(id, stubElement());
    return nodes.get(id);
  };
  Object.defineProperty(globalThis, 'performance', { configurable: true, value: { now: () => now } });
  globalThis.addEventListener = (type, listener) => { listeners[type] = listener; };
  const controls = api.bindDerbyControls({ element, compactDefense: true, state: () => api.careerControl(match), enabled: () => true, signal() {} });
  const send = type => code => listeners[type]({ type, code, repeat: false, preventDefault() {} });
  return { read: controls.read, press: send('keydown'), release: send('keyup'), advance(seconds) { now += seconds * 1000; } };
}

function stubElement() {
  return { style: { setProperty() {}, removeProperty() {} }, firstChild: { style: {} }, lastChild: {}, hidden: false,
    classList: { add() {}, remove() {} }, addEventListener() {}, setPointerCapture() {} };
}

module.exports = { createScriptedKeyboard };
