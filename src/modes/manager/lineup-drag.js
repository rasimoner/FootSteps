/* Changing a player by carrying him: a substitute onto the man he comes on for, or that man onto the bench. The screen
   (substitution-screen.js in a match, formation-screen.js before it) says who can be carried and whom he suits, and
   names the action a drop runs with data-drop. A press that stays in place remains a tap. */
import { runAction } from '../../ui/actions.js';

const tapWander = 8; // px a finger may move and still mean a tap
const heldAbove = 36; // px the portrait is held above the finger, which would hide it
const besidePlayer = 16; // px next to a player that still count as on him
const edge = 64; // px from the end of what is in sight where the page starts to move along
const pace = 0.011; // px a millisecond it moves for every px beyond that
const longestStep = 40; // ms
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

/* How far the held portrait or the finger below it is into the end of what is in sight, upwards below zero. Only while
   somebody who could receive him still lies beyond that end: else a substitute lifted there would move the page away. */
export function pullOf(point, { top, bottom }, players) {
  const above = top + edge - point.y, below = point.y + heldAbove - (bottom - edge);
  if (above > 0 && players.some(({ rect }) => rect.top < top)) return -Math.min(above, edge);
  if (below > 0 && players.some(({ rect }) => rect.bottom > bottom)) return Math.min(below, edge);
  return 0;
}

/* The players on the other side, measured where they are now. */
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

// The screen scrolls by itself or with the page, whose scroll-padding says what its bars cover.
function sightOf(screen) {
  const scroller = getComputedStyle(screen).overflowY === 'auto' ? screen : document.scrollingElement;
  const { scrollPaddingTop, scrollPaddingBottom } = getComputedStyle(scroller);
  return { scroller, top: parseFloat(scrollPaddingTop) || 0, bottom: innerHeight - (parseFloat(scrollPaddingBottom) || 0) };
}

function lift(player) {
  const screen = player.closest('[data-drop]'), status = screen.querySelector('[role=status]');
  player.dataset.lifted = '';
  return { player, screen, status, instruction: status.innerHTML, sight: sightOf(screen), receivers: receiversOf(player), portrait: liftedPortrait(player) };
}

function changeWith({ player }, { element }) {
  const [outgoing, incoming] = player.dataset.carry === 'pitch' ? [player, element] : [element, player];
  return { outgoing, incoming };
}

function announce(carried, receiver) {
  if (!receiver) { carried.status.innerHTML = carried.instruction; return; }
  const { outgoing, incoming } = changeWith(carried, receiver), comes = shirtName(incoming);
  const change = 'empty' in outgoing.dataset ? `${comes} boş yere geçer` : `${shirtName(outgoing)} çıkar, ${comes} girer`;
  carried.status.textContent = `${change}${receiver.suits ? '' : ' • ⚠ Mevki dışı'}`;
}

function carryTo(carried, point) {
  carried.point = point;
  carried.portrait.style.transform = centredOn(point);
  const receiver = playerUnder(carried.receivers, point);
  if (receiver === carried.receiver) return;
  carried.receiver?.element.removeAttribute('data-under');
  receiver?.element.setAttribute('data-under', '');
  carried.receiver = receiver;
  announce(carried, receiver);
}

/* A long bench and the pitch do not fit one phone screen: near its end the page moves along under the portrait. */
function moveAlong(carried) {
  let last = performance.now();
  const step = now => {
    const { sight, receivers, point } = carried, pull = pullOf(point, sight, receivers), from = sight.scroller.scrollTop;
    if (pull) sight.scroller.scrollTop += Math.round(pull * pace * Math.min(now - last, longestStep));
    last = now;
    if (sight.scroller.scrollTop !== from) {
      for (const receiver of receivers) receiver.rect = receiver.element.getBoundingClientRect();
      carryTo(carried, point);
    }
    carried.frame = requestAnimationFrame(step);
  };
  carried.frame = requestAnimationFrame(step);
}

function putDown(carried) {
  cancelAnimationFrame(carried.frame);
  for (const mark of marks) for (const element of document.querySelectorAll(`[${mark}]`)) element.removeAttribute(mark);
  announce(carried);
}

function drop(carried) {
  const { outgoing, incoming } = changeWith(carried, carried.receiver);
  carried.portrait.remove();
  runAction(carried.screen.dataset.drop, { dataset: { outId: outgoing.dataset.id, inId: incoming.dataset.id } });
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
    const isLifted = !carried;
    if (isLifted) { player.setPointerCapture(event.pointerId); carried = lift(player); }
    carryTo(carried, heldAt(event));
    if (isLifted) moveAlong(carried);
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

export function installLineupDrag() {
  if (typeof document === 'undefined' || typeof document.addEventListener !== 'function') return;
  document.addEventListener('pointerdown', event => {
    // an empty place takes a substitute, but there is nobody in it to carry
    const player = event.isPrimary && event.button === 0 && event.target.closest('[data-drop] [data-carry]:not([data-empty])');
    if (player) follow(player, event);
  });
}
