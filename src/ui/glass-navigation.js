const selector = '.bottomnav';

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
    if (gesture || event.button !== 0 || !event.target.closest('button[data-tab]')) return;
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

export function createGlassNavigation() {
  let dock;
  let lastTab;
  function measure() {
    if (!dock?.isConnected || dock.hasAttribute('data-glass-press')) return;
    const button = dock.querySelector('button.active');
    if (button) positionLens(dock, button);
  }

  function synchronize() {
    const next = document.querySelector(selector);
    if (next === dock) return;
    dock = next;
    if (!dock) { lastTab = null; return; }
    const buttons = Array.from(dock.querySelectorAll('button[data-tab]'));
    const selected = buttons.find(button => button.classList.contains('active'));
    if (!selected) return;
    const previous = buttons.find(button => button.dataset.tab === lastTab) ?? selected;
    newLens(dock);
    positionLens(dock, previous);
    dock.dataset.glassReady = '';
    dockDrag(dock, buttons, selected);
    if (previous !== selected) {
      const content = document.querySelector('#app');
      content.animate?.([{ opacity: 0.88 }, { opacity: 1 }],
        { duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 170 });
    }
    lastTab = selected.dataset.tab;
    window.requestAnimationFrame(measure);
  }

  return { measure, synchronize };
}
