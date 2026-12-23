// The tarot page: a shuffled deck, three picks, and a reading.
import { drawBack, drawCard, paint, WIDTH } from './tarot-art.js';
import { adviceOf, CARDS, PLACES, shuffle, themeOf, together } from './tarot-cards.js';

const $ = (id) => document.getElementById(id);
const still = matchMedia('(prefers-reduced-motion: reduce)');
const table = $('tarot');
const slots = [...table.querySelectorAll('.slot')];
const back = drawBack();
const make = (tag, props, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};

let deck = [];
let drawn = [];
let round = 0; // so a card still in the air is dropped after a new shuffle

const move = (node, frames, options) => node.animate(frames, { ...options, duration: still.matches ? 0 : options.duration }).finished;

function cardFace(card) {
  const canvas = make('canvas', { className: card.reversed ? 'reversed' : '' });
  paint(canvas, drawCard(card.number));
  return canvas;
}

function deal() {
  round += 1;
  deck = shuffle(() => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32);
  drawn = [];
  for (const slot of slots) {
    slot.querySelector('.card').replaceChildren();
    slot.querySelector('.card').disabled = true;
    slot.querySelector('.card-name').textContent = '';
  }
  $('reading').hidden = true;
  $('deck').hidden = false;
  $('ask').textContent = 'Think of a question, then pick three cards.';
  $('deck').replaceChildren(...deck.map((card, i) => {
    const canvas = document.createElement('canvas');
    paint(canvas, back);
    const button = make('button', { type: 'button', ariaLabel: `card ${i + 1} of ${deck.length}` }, canvas);
    button.addEventListener('click', () => pick(card, button));
    return button;
  }));
  const middle = $('deck').clientWidth / 2;
  [...$('deck').children].forEach((button, i) => {
    move(button, [{ transform: `translateX(${middle - button.offsetLeft - button.offsetWidth / 2}px)` }, { transform: 'none' }],
      { duration: 450, delay: still.matches ? 0 : i * 12, fill: 'backwards', easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)' });
  });
}

async function pick(card, button) {
  if (drawn.length === 3 || drawn.includes(card)) return;
  const now = round;
  const place = drawn.push(card) - 1;
  const holder = slots[place].querySelector('.card');
  const from = button.getBoundingClientRect();
  button.classList.add('taken');
  button.disabled = true;
  const canvas = document.createElement('canvas');
  paint(canvas, back);
  holder.replaceChildren(canvas);
  const to = holder.getBoundingClientRect();
  await move(canvas, [{ transform: `translate(${from.left - to.left}px, ${from.top - to.top}px)` }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)' });
  await move(canvas, [{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: 160, easing: 'steps(6)' });
  if (now !== round) return;
  const front = cardFace(card);
  const turn = card.reversed ? 'rotate(180deg) ' : '';
  holder.replaceChildren(front);
  const name = CARDS[card.number].name + (card.reversed ? ', reversed' : '');
  holder.disabled = false;
  holder.ariaLabel = `${name}, look closer`;
  slots[place].querySelector('.card-name').textContent = name;
  $('ask').textContent = place < 2 ? `${PLACES[place]}: ${name}. Pick ${place ? 'one more' : 'two more'}.` : `${PLACES[place]}: ${name}.`;
  await move(front, [{ transform: `${turn}scaleX(0)` }, { transform: `${turn}scaleX(1)` }], { duration: 160, easing: 'steps(6)' });
  if (now === round && slots.every((slot) => !slot.querySelector('.card').disabled)) tell();
}

function tell() {
  const held = $('deck').contains(document.activeElement) || document.activeElement === document.body;
  $('told').replaceChildren(...drawn.map((card, i) => make('li', {},
    make('p', { className: 'gutter', textContent: PLACES[i] }),
    make('h2', { textContent: themeOf(card) }),
    make('p', { className: 'note', textContent: adviceOf(card) }))),
  make('li', {}, make('p', { className: 'gutter', textContent: 'together' }), make('p', { textContent: together(drawn) })));
  $('deck').hidden = true;
  $('reading').hidden = false;
  if (held) $('reading').focus({ preventScroll: true });
}

slots.forEach((slot, i) => slot.querySelector('.card').addEventListener('click', () => {
  $('closer').replaceChildren(cardFace(drawn[i]));
  $('closer').showModal();
}));
$('closer').addEventListener('click', () => $('closer').close());
$('shuffle').addEventListener('click', () => {
  deal();
  $('ask').focus({ preventScroll: true });
  scrollTo({ top: 0, behavior: still.matches ? 'auto' : 'smooth' });
});

// Every pixel of a card covers a whole number of the screen's.
function fit() {
  const ratio = devicePixelRatio || 1;
  const width = table.clientWidth;
  const room = (width - 2 * (width > 600 ? 24 : 10)) / 3;
  const most = innerHeight < 880 ? 2 : 3;
  const size = Math.max(1, Math.floor(Math.min(room / WIDTH, most) * ratio)) / ratio;
  table.style.setProperty('--card', `${size * WIDTH}px`);
  table.style.setProperty('--small', `${Math.max(1, Math.floor(Math.min(size, 2) * ratio)) / ratio * WIDTH}px`);
}

table.hidden = false;
fit();
addEventListener('resize', fit);
deal();
