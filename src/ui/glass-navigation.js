const tabGroups = [
  { selector: '.bottomnav', key: 'tab', selected: '.active', content: '#app > h1, #app > .career-home, #app > .vscene, #app > .profilehero' },
  { selector: '.matchtabs', key: 'key', selected: '[aria-selected="true"]', content: '#match-panel' },
  { selector: '.half-tabs', key: 'key', selected: '.active', content: '.halftime-content' },
  { selector: '.match-playback-options .speed-options', key: 'value', selected: '[aria-pressed="true"]' },
  { selector: '.match-playback-options .field-view-options', key: 'view', selected: '[aria-pressed="true"]' },
];

const releaseTolerance = 18;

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

// Continuous width between differently sized segments avoids a jump at their boundary.
export function glassDragFrame(bounds, rects, x) {
  const next = rects.findIndex(rect => center(rect) >= x);
  if (next <= 0) return glassLensFrame(bounds, rects[next === 0 ? 0 : rects.length - 1], x);
  const a = rects[next - 1], b = rects[next];
  const fraction = (x - center(a)) / (center(b) - center(a));
  return glassLensFrame(bounds, { width: a.width + (b.width - a.width) * fraction }, x);
}

export function glassTabEnergy(rect, x) {
  return Math.max(0, 1 - Math.abs(center(rect) - x) / rect.width);
}

function dockBounds(dock) {
  const rect = dock.getBoundingClientRect();
  return { left: rect.left + dock.clientLeft, width: dock.clientWidth,
    right: rect.right, top: rect.top, bottom: rect.bottom };
}

function applyFrame(dock, frame) {
  dock.style.setProperty('--glass-lens-width', frame.width + 'px');
  dock.style.setProperty('--glass-lens-offset', frame.offset + 'px');
}

function positionLens(dock, button) {
  if (button) applyFrame(dock, glassLensFrame(dockBounds(dock), button.getBoundingClientRect()));
}

function newLens(dock) {
  const lens = document.createElement('span');
  lens.className = 'glass-nav-lens';
  lens.setAttribute('aria-hidden', 'true');
  dock.prepend(lens);
  return lens;
}

function onDock(rect, event) {
  return event.clientX >= rect.left && event.clientX <= rect.right
    && event.clientY >= rect.top - releaseTolerance && event.clientY <= rect.bottom + releaseTolerance;
}

function paintDrag(dock, buttons, gesture) {
  const { bounds, rects, x, hovered } = gesture;
  const target = buttons[closestGlassTab(rects, x)];
  if (hovered !== target) {
    hovered?.removeAttribute('data-glass-hover');
    target.setAttribute('data-glass-hover', '');
  }
  // No geometry reads or CSS easing in the pointer-move path.
  applyFrame(dock, glassDragFrame(bounds, rects, x));
  buttons.forEach((button, index) => {
    button.style.setProperty('--glass-tab-energy', glassTabEnergy(rects[index], x).toFixed(3));
  });
  return target;
}

function dockDrag(dock, buttons, selection) {
  let gesture = null;
  function track(x) {
    gesture.x = x;
    gesture.hovered = paintDrag(dock, buttons, gesture);
    return gesture.hovered;
  }

  dock.addEventListener('pointerdown', event => {
    const button = event.target.closest('button');
    if (gesture || event.button !== 0 || !buttons.includes(button) || button.disabled) return;
    gesture = { id: event.pointerId, bounds: dockBounds(dock), rects: buttons.map(item => item.getBoundingClientRect()) };
    dock.setPointerCapture(gesture.id);
    delete dock.dataset.glassSettle;
    dock.dataset.glassPress = '';
    track(event.clientX);
  });
  dock.addEventListener('pointermove', event => { if (gesture?.id === event.pointerId) track(event.clientX); });
  dock.addEventListener('contextmenu', event => event.preventDefault());

  function finish(event) {
    if (gesture?.id !== event.pointerId) return;
    const target = event.type === 'pointerup' && onDock(gesture.bounds, event) ? track(event.clientX) : null;
    gesture.hovered?.removeAttribute('data-glass-hover');
    gesture = null;
    buttons.forEach(button => button.style.removeProperty('--glass-tab-energy'));
    delete dock.dataset.glassPress;
    if (target && !target.disabled) {
      positionLens(dock, target);
      selection.commit(target);
    } else {
      positionLens(dock, selection.current());
    }
  }
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) dock.addEventListener(name, finish);
}

function animateContent(selector) {
  if (!selector || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.querySelector(selector)?.animate?.([{ opacity: 0.9 }, { opacity: 1 }], { duration: 170 });
}

function mountGroup(group, selection) {
  const { dock, buttons, previous, committed } = group;
  dock.dataset.glassReady = '';
  positionLens(dock, previous);
  const lens = newLens(dock);
  if (committed) {
    dock.dataset.glassSettle = '';
    lens.addEventListener('animationend', () => { delete dock.dataset.glassSettle; }, { once: true });
  }
  dockDrag(dock, buttons, selection);
}

function glassTabGroup(config) {
  let dock, lastTab, selected, requestedTab;
  function measure() {
    if (dock?.isConnected && selected && !dock.hasAttribute('data-glass-press')) positionLens(dock, selected);
  }
  function commit(target) {
    requestedTab = target.dataset[config.key];
    target.click();
    queueMicrotask(synchronize);
  }
  function reset() { dock = null; lastTab = null; requestedTab = null; }
  function synchronize() {
    const next = document.querySelector(config.selector);
    if (!next) return reset();
    const buttons = Array.from(next.querySelectorAll(`button[data-${config.key}]`));
    const active = buttons.find(button => button.matches(config.selected));
    if (!active) return;
    const activeKey = active.dataset[config.key];
    const changed = lastTab !== activeKey;
    const committed = requestedTab === activeKey;
    // A released drag already chose this segment; never replay the old selection on a replaced DOM.
    const previous = committed ? active : buttons.find(button => button.dataset[config.key] === lastTab) ?? active;
    requestedTab = null;
    selected = active;
    if (next !== dock) {
      dock = next;
      mountGroup({ dock, buttons, previous, committed }, { current: () => selected, commit });
      if (changed && lastTab != null) animateContent(config.content);
      if (previous !== selected) requestAnimationFrame(() => requestAnimationFrame(measure));
    } else if (changed) measure();
    lastTab = activeKey;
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
