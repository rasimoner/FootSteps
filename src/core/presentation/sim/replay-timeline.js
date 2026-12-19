const end = 100;

export function bindReplayTimeline(input) {
  let pointer = null, pending = null;
  const readPointer = event => {
    const { left, width } = input.getBoundingClientRect();
    if (width) pending = Math.min(1, Math.max(0, (event.clientX - left) / width));
  };
  input.addEventListener('pointerdown', event => {
    if (pointer != null || event.button !== 0) return;
    event.preventDefault();
    pointer = event.pointerId;
    input.setPointerCapture(pointer);
    readPointer(event);
  });
  input.addEventListener('pointermove', event => { if (event.pointerId === pointer) readPointer(event); });
  input.addEventListener('pointerup', event => {
    if (event.pointerId !== pointer) return;
    readPointer(event);
    pointer = null;
  });
  for (const type of ['lostpointercapture', 'pointercancel']) {
    input.addEventListener(type, event => { if (event.pointerId === pointer) pointer = null; });
  }
  input.addEventListener('input', () => { if (pointer == null) pending = Number(input.value) / end; });
  function takeSeek() { const fraction = pending; pending = null; return fraction; }
  function paint(event) {
    const value = (event.time - event.start) / (event.end - event.start) * end;
    input.value = String(Math.round(value));
    input.style.setProperty('--replay-progress', `${value}%`);
  }
  function reset() {
    const captured = pointer;
    pointer = pending = null;
    if (captured != null && input.hasPointerCapture(captured)) input.releasePointerCapture(captured);
  }
  return { takeSeek, paint, reset, get dragging() { return pointer != null; } };
}
