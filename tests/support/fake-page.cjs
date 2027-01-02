/* As much of a page as a part of the picture needs that writes a few words over the pitch and hears its buttons: elements that keep what
   they are given, and a screen that shows a picture when it is told to. */
function fakePage({ picturesPerSecond = 60 } = {}) {
  const waiting = new Map(), listeners = elementListeners();
  let handle = 0;
  const page = { now: 0, performance: { now: () => page.now },
    document: { createElement: fakeElement, createElementNS: (space, name) => fakeElement(name), querySelector: () => null },
    requestAnimationFrame(draw) { waiting.set(++handle, draw); return handle; },
    cancelAnimationFrame(which) { waiting.delete(which); },
    addEventListener: listeners.add,
    // The screen shows its pictures for so long, or until something holds.
    run(seconds, until = () => false) {
      for (const end = page.now + seconds * 1000; page.now < end && !until();) { page.now += 1000 / picturesPerSecond; const due = [...waiting.values()]; waiting.clear(); for (const draw of due) draw(page.now); }
    },
    press: (type, event) => listeners.tell(type, event),
    get isWaiting() { return waiting.size > 0; },
  };
  return page;
}

function elementListeners() {
  const heard = [];
  return { add(type, listener, { signal } = {}) { const entry = { type, listener }; heard.push(entry); signal?.addEventListener('abort', () => heard.splice(heard.indexOf(entry), 1)); },
    tell(type, event) { for (const { listener } of heard.filter(entry => entry.type === type)) listener({ type, ...event }); } };
}

function fakeElement(name) {
  const listeners = elementListeners(), children = [], parts = new Map();
  const element = { name, children, dataset: {}, hidden: false, textContent: '', offsetHeight: 40, isConnected: true, setAttribute() {}, remove() {},
    append(...added) { children.push(...added); }, replaceChildren(...added) { children.splice(0, children.length, ...added); },
    querySelector(selector) { if (!parts.has(selector)) parts.set(selector, fakeElement('button')); return parts.get(selector); },
    addEventListener: listeners.add, tell: listeners.tell,
    set innerHTML(html) { children.splice(0, children.length, ...Array.from(html.matchAll(/<(button|p|ol)\b/g), ([, tag]) => fakeElement(tag))); } };
  return element;
}

// Puts it where a browser has it while `work` is done.
async function onPage(page, work) {
  const names = ['document', 'performance', 'requestAnimationFrame', 'cancelAnimationFrame', 'addEventListener'], before = names.map(name => Object.getOwnPropertyDescriptor(globalThis, name));
  for (const name of names) Object.defineProperty(globalThis, name, { value: page[name], configurable: true, writable: true });
  try { return await work(); } finally { names.forEach((name, index) => before[index] ? Object.defineProperty(globalThis, name, before[index]) : delete globalThis[name]); }
}

module.exports = { fakePage, fakeElement, onPage };
