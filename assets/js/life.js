// Conway's Game of Life on a board that wraps around, starting from the name.
import { cells, PITCH, ROWS } from './letters.js';

const $ = (id) => document.getElementById(id);
const canvas = $('cells');
const context = canvas.getContext('2d');
const still = matchMedia('(prefers-reduced-motion: reduce)');
const PACE = 90;

let size = 8;
let columns = 0;
let rows = 0;
let board = new Uint8Array(0);
let warmth = new Float32Array(0); // how recently each cell was alive, for the fade
let generation = 0;
let playing = false;
let touched = false; // whether the visitor has done anything yet
let ink = '';

function start() {
  board.fill(0);
  warmth.fill(0);
  generation = 0;
  const words = columns >= PITCH * 10 + 4 ? ['ansh sarda'] : ['ansh', 'sarda'];
  words.forEach((word, line) => {
    const left = Math.floor((columns - (word.length * PITCH - 2)) / 2);
    const top = Math.floor((rows - words.length * (ROWS + 3) + 3) / 2) + line * (ROWS + 3);
    for (const [x, y] of cells(word)) board[(top + y) * columns + left + x] = 1;
  });
  draw();
}

function resize() {
  const width = canvas.parentElement.clientWidth;
  const next = width > 600 ? 8 : 6;
  if (columns === Math.floor(width / next) && size === next) return;
  const before = { board, columns, rows };
  size = next;
  columns = Math.floor(width / size);
  rows = Math.round(Math.min(width * 0.62, 460) / size);
  const ratio = devicePixelRatio || 1;
  canvas.width = columns * size * ratio;
  canvas.height = rows * size * ratio;
  canvas.style.width = `${columns * size}px`;
  canvas.style.height = `${rows * size}px`;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  board = new Uint8Array(columns * rows);
  warmth = new Float32Array(columns * rows);
  if (!touched) {
    start();
    return;
  }
  // Keep what the visitor made, in the middle of the new board.
  const left = Math.floor((columns - before.columns) / 2);
  const top = Math.floor((rows - before.rows) / 2);
  before.board.forEach((alive, i) => {
    const x = (i % before.columns) + left;
    const y = Math.floor(i / before.columns) + top;
    if (alive && x >= 0 && y >= 0 && x < columns && y < rows) board[y * columns + x] = 1;
  });
  draw();
}

function step() {
  const next = new Uint8Array(board.length);
  for (let y = 0; y < rows; y++) {
    const up = ((y + rows - 1) % rows) * columns;
    const here = y * columns;
    const down = ((y + 1) % rows) * columns;
    for (let x = 0; x < columns; x++) {
      const l = (x + columns - 1) % columns;
      const r = (x + 1) % columns;
      const around = board[up + l] + board[up + x] + board[up + r] + board[here + l] + board[here + r]
        + board[down + l] + board[down + x] + board[down + r];
      next[here + x] = around === 3 || (around === 2 && board[here + x]) ? 1 : 0;
    }
  }
  board.forEach((alive, i) => { warmth[i] = alive ? 1 : warmth[i] * 0.72; });
  board = next;
  generation += 1;
}

function draw() {
  context.clearRect(0, 0, columns * size, rows * size);
  context.fillStyle = ink;
  let alive = 0;
  for (let i = 0; i < board.length; i++) {
    const x = (i % columns) * size;
    const y = Math.floor(i / columns) * size;
    if (board[i]) {
      alive += 1;
      context.globalAlpha = 1;
      context.fillRect(x, y, size - 1, size - 1);
    } else {
      context.globalAlpha = Math.max(0.07, warmth[i] * 0.4);
      const inset = Math.floor(size / 2) - 1;
      if (warmth[i] > 0.08) context.fillRect(x, y, size - 1, size - 1);
      else context.fillRect(x + inset, y + inset, 1, 1);
    }
  }
  context.globalAlpha = 1;
  $('count').textContent = `generation ${generation}, ${alive} alive`;
}

let last = 0;
function frame(now) {
  if (!playing) return;
  requestAnimationFrame(frame);
  if (document.hidden || now - last < PACE) return;
  last = now;
  step();
  draw();
}

function play(on) {
  if (on === playing) return;
  playing = on;
  $('play').textContent = on ? 'pause' : 'play';
  if (on) requestAnimationFrame(frame);
}

$('play').addEventListener('click', () => play(!playing));
$('step').addEventListener('click', () => { play(false); step(); draw(); });
$('clear').addEventListener('click', () => {
  play(false);
  board.fill(0);
  warmth.fill(0);
  generation = 0;
  draw();
});
$('again').addEventListener('click', () => { play(false); start(); });
canvas.addEventListener('keydown', (event) => {
  if (event.key !== ' ') return;
  event.preventDefault();
  play(!playing);
});

/* drawing cells: the first one touched decides whether the stroke adds or removes */

let stroke = null;
function touch(event) {
  const box = canvas.getBoundingClientRect();
  const x = Math.floor((event.clientX - box.left) / size);
  const y = Math.floor((event.clientY - box.top) / size);
  if (stroke.value === null) stroke.value = board[y * columns + x] ? 0 : 1;
  // Fill in between, since a quick pointer skips cells.
  const from = stroke.at || [x, y];
  const long = Math.max(Math.abs(x - from[0]), Math.abs(y - from[1]), 1);
  for (let i = 0; i <= long; i++) {
    const cx = Math.round(from[0] + ((x - from[0]) * i) / long);
    const cy = Math.round(from[1] + ((y - from[1]) * i) / long);
    if (cx < 0 || cy < 0 || cx >= columns || cy >= rows) continue;
    board[cy * columns + cx] = stroke.value;
    if (!stroke.value) warmth[cy * columns + cx] = 0;
  }
  stroke.at = [x, y];
  draw();
}
canvas.addEventListener('pointerdown', (event) => {
  if (event.button) return;
  canvas.setPointerCapture(event.pointerId);
  stroke = { value: null, at: null };
  touch(event);
});
canvas.addEventListener('pointermove', (event) => { if (stroke) touch(event); });
for (const end of ['pointerup', 'pointercancel']) canvas.addEventListener(end, () => { stroke = null; });

function readInk() {
  ink = getComputedStyle(document.documentElement).getPropertyValue('--ink');
}

for (const kind of ['pointerdown', 'keydown']) $('life').addEventListener(kind, () => { touched = true; }, { capture: true });
$('life').hidden = false;
readInk();
resize();
addEventListener('resize', resize);
document.addEventListener('skychange', () => { readInk(); draw(); });
if (!still.matches) setTimeout(() => { if (!touched) play(true); }, 1400);
