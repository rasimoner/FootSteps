const tabGroups = [
  { selector: '.bottomnav', key: 'tab', selected: '.active', content: '#app' },
  { selector: '.matchtabs', key: 'key', selected: '[aria-selected="true"]', content: '#match-panel' },
  { selector: '.half-tabs', key: 'key', selected: '.active', content: '.halftime-content' },
  { selector: '.match-playback-options .speed-options', key: 'value', selected: '[aria-pressed="true"]' },
  { selector: '.match-playback-options .field-view-options', key: 'view', selected: '[aria-pressed="true"]' },
];

function center(rect) { return rect.left + rect.width / 2; }

export function closestGlassTab(rects, x) {
  return rects.reduce((best, rect, index) => (
    Math.abs(center(rect) - x) < Math.abs(center(rects[best]) - x) ? index : best
  ), 0);
}

export function glassLensFrame(bounds, button, clientX) {
  const { width } = button;
  const offset = clientX == null ? button.left - bounds.left : clientX - bounds.left - width / 2;
  return { width, offset: Math.max(0, Math.min(bounds.width - width, offset)) };
}

function positionLens(dock, button, clientX) {
  const frame = glassLensFrame(dock.getBoundingClientRect(), button.getBoundingClientRect(), clientX);
  dock.style.setProperty('--glass-lens-width', frame.width + 'px');
  dock.style.setProperty('--glass-lens-offset', frame.offset + 'px');
}

function newLens(dock) {
  const lens = document.createElement('span');
  lens.className = 'glass-nav-lens';
  lens.setAttribute('aria-hidden', 'true');
  dock.prepend(lens);
}

function onDock(rect, event) {
  return event.clientX >= rect.left && event.clientX <= rect.right
    && event.clientY >= rect.top - 18 && event.clientY <= rect.bottom + 18;
}

function dockDrag(dock, buttons, selected) {
  let gesture = null;
  const nearest = x => buttons[closestGlassTab(buttons.map(button => button.getBoundingClientRect()), x)];

  function track(x) {
    const target = nearest(x);
    buttons.forEach(button => button.toggleAttribute('data-glass-hover', target === button));
    positionLens(dock, target, x);
  }

  dock.addEventListener('pointerdown', event => {
    const button = event.target.closest('button');
    if (gesture !== null || event.button !== 0 || !buttons.includes(button) || button.disabled) return;
    gesture = event.pointerId;
    dock.setPointerCapture(gesture);
    dock.dataset.glassPress = '';
    track(event.clientX);
  });
  dock.addEventListener('pointermove', event => { if (gesture === event.pointerId) track(event.clientX); });
  dock.addEventListener('contextmenu', event => event.preventDefault());

  function finish(event) {
    if (gesture !== event.pointerId) return;
    gesture = null;
    delete dock.dataset.glassPress;
    buttons.forEach(button => button.removeAttribute('data-glass-hover'));
    if (event.type === 'pointerup' && onDock(dock.getBoundingClientRect(), event)) {
      nearest(event.clientX).click();
    }
    if (dock.isConnected) positionLens(dock, selected);
  }
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) dock.addEventListener(name, finish);
}

function animateContent(selector) {
  if (!selector || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.querySelector(selector)?.animate?.([{ opacity: 0.9 }, { opacity: 1 }], { duration: 170 });
}

function glassTabGroup(config) {
  let dock;
  let lastTab;
  let selected;
  function measure() {
    if (dock?.isConnected && selected && !dock.hasAttribute('data-glass-press')) positionLens(dock, selected);
  }

  function synchronize() {
    const next = document.querySelector(config.selector);
    if (next === dock) return;
    dock = next;
    if (!dock) { lastTab = null; return; }
    const buttons = Array.from(dock.querySelectorAll(`button[data-${config.key}]`));
    selected = buttons.find(button => button.matches(config.selected));
    if (!selected) return;
    const previous = buttons.find(button => button.dataset[config.key] === lastTab) ?? selected;
    dock.dataset.glassReady = '';
    positionLens(dock, previous);
    newLens(dock);
    dockDrag(dock, buttons, selected);
    if (previous !== selected) animateContent(config.content);
    lastTab = selected.dataset[config.key];
    if (previous !== selected) requestAnimationFrame(() => requestAnimationFrame(measure));
  }

  return { measure, synchronize };
}

export function createGlassNavigation() {
  const groups = tabGroups.map(glassTabGroup);
  return {
    measure: () => groups.forEach(group => group.measure()),
    synchronize: () => groups.forEach(group => group.synchronize()),
  };
}
