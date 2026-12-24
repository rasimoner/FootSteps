/* Changing a player by carrying him: a substitute onto the man he comes on for, or that man onto the bench. The screen
   (substitution-screen.js) says who can be carried and whom he suits; the drop runs the action dropSub. A press that
   stays in place remains a tap. */
import { runAction } from '../../ui/actions.js';

const tapWander = 8; // px a finger may move and still mean a tap
const heldAbove = 36; // px the portrait is held above the finger, which would hide it
const besidePlayer = 16; // px next to a player that still count as on him
const flyBack = { duration: 160, easing: 'ease-out' };
const marks = ['data-lifted', 'data-receives', 'data-under'];

const otherSide = { bench: 'pitch', pitch: 'bench' };
const shirtName = player => player.querySelector('b').textContent;
const heldAt = ({ clientX, clientY }) => ({ x: clientX, y: clientY - heldAbove });
const centredOn = ({ x, y }) => `translate(${x}px, ${y}px) translate(-50%, -50%)`;

function middleOf({ left, top, right, bottom }) { return { x: (left + right) / 2, y: (top + bottom) / 2 }; }

function distance(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

function reaches({ left, top, right, bottom }, { x, y }) {
  return x >= left - besidePlayer && x <= right + besidePlayer && y >= top - besidePlayer && y <= bottom + besidePlayer;
}

export function playerUnder(players, point) {
  const away = ({ rect }) => distance(middleOf(rect), point);
  return players.filter(({ rect }) => reaches(rect, point)).sort((a, b) => away(a) - away(b))[0];
}

/* The players on the other side, measured once: nothing moves while one is carried. */
function receiversOf(player) {
  const suited = player.dataset.suits.split(' ');
  return [...document.querySelectorAll(`[data-carry=${otherSide[player.dataset.carry]}]`)].map(element => {
    const suits = suited.includes(element.dataset.id);
    element.dataset.receives = suits ? 'suits' : 'strays';
    return { element, suits, rect: element.getBoundingClientRect() };
  });
}

function liftedPortrait(player) {
  const portrait = player.querySelector('.portrait').cloneNode(true);
  portrait.classList.add('carried');
  document.body.append(portrait);
  return portrait;
}

function lift(player) {
  const status = document.querySelector('.substitution > [role=status]');
  player.dataset.lifted = '';
  return { player, status, instruction: status.innerHTML, receivers: receiversOf(player), portrait: liftedPortrait(player) };
}

function changeWith({ player }, { element }) {
  const [outgoing, incoming] = player.dataset.carry === 'pitch' ? [player, element] : [element, player];
  return { outgoing, incoming };
}

function announce(carried, receiver) {
  if (!receiver) { carried.status.innerHTML = carried.instruction; return; }
  const { outgoing, incoming } = changeWith(carried, receiver);
  carried.status.textContent = `${shirtName(outgoing)} çıkar, ${shirtName(incoming)} girer${receiver.suits ? '' : ' • ⚠ Mevki dışı'}`;
}

function carryTo(carried, point) {
  carried.portrait.style.transform = centredOn(point);
  const receiver = playerUnder(carried.receivers, point);
  if (receiver === carried.receiver) return;
  carried.receiver?.element.removeAttribute('data-under');
  receiver?.element.setAttribute('data-under', '');
  carried.receiver = receiver;
  announce(carried, receiver);
}

function putDown(carried) {
  for (const mark of marks) for (const element of document.querySelectorAll(`[${mark}]`)) element.removeAttribute(mark);
  announce(carried);
}

function drop(carried) {
  const { outgoing, incoming } = changeWith(carried, carried.receiver);
  carried.portrait.remove();
  runAction('dropSub', { dataset: { outId: outgoing.dataset.id, inId: incoming.dataset.id } });
}

function returnHome({ portrait, player }) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { portrait.remove(); return; }
  const home = middleOf(player.querySelector('.portrait').getBoundingClientRect());
  portrait.animate([{ transform: centredOn(home), opacity: 0.4 }], flyBack).finished.finally(() => portrait.remove());
}

// a mouse released after carrying still clicks what it was pressed on
function skipClick() {
  const skip = event => { event.stopPropagation(); event.preventDefault(); };
  document.addEventListener('click', skip, { capture: true, once: true });
  setTimeout(() => document.removeEventListener('click', skip, { capture: true }));
}

function follow(player, pressed) {
  const gesture = new AbortController(), from = { x: pressed.clientX, y: pressed.clientY };
  const on = (name, run) => document.addEventListener(name, event => { if (event.pointerId === pressed.pointerId) run(event); }, { signal: gesture.signal });
  let carried;
  // Else a hand that lets go in full swing has flicked the page, and the browser swallows the tap after a flick.
  player.addEventListener('touchmove', event => { if (carried) event.preventDefault(); }, { signal: gesture.signal, passive: false });
  on('pointermove', event => {
    if (!carried && distance(from, { x: event.clientX, y: event.clientY }) <= tapWander) return;
    if (!carried) { player.setPointerCapture(event.pointerId); carried = lift(player); }
    carryTo(carried, heldAt(event));
  });
  const release = event => {
    gesture.abort();
    if (!carried) return;
    putDown(carried);
    skipClick();
    if (event.type === 'pointerup' && carried.receiver) drop(carried);
    else returnHome(carried);
  };
  on('pointerup', release);
  on('pointercancel', release);
}

export function installSubstitutionDrag() {
  if (typeof document === 'undefined' || typeof document.addEventListener !== 'function') return;
  document.addEventListener('pointerdown', event => {
    const player = event.isPrimary && event.button === 0 && event.target.closest('.substitution [data-carry]');
    if (player) follow(player, event);
  });
}
