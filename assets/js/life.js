// Conway's Game of Life on a board that wraps around, starting from the visitor's first name.

const $ = (id) => document.getElementById(id);
const canvas = $('cells');
const context = canvas.getContext('2d');
const PACE = 90;

let size = 8;
let columns = 0;
let rows = 0;
let board = new Uint8Array(0);
let warmth = new Float32Array(0); // how recently each cell was alive, for the fade
let generation = 0;
let playing = false;
let changed = false; // whether the board is no longer just the name
let ink = '';

// The name as cells, one list of [x, y] pairs for each line. The browser writes it
// in the page's font at the font's own size, 11px, where a pixel is a cell. So any
// name works, accents and other alphabets included.
const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
const FONT = '11px "Departure Mono", monospace';
const LETTER = 8; // how tall a letter is, without its tail
const LINE = 14; // from one line to the next

function width(text) {
  pen.font = FONT;
  return Math.ceil(pen.measureText(text).width);
}

function trace(text) {
  pen.canvas.width = width(text) + 8;
  pen.canvas.height = 24;
  pen.font = FONT;
  pen.fillText(text, 4, 14);
  const { data } = pen.getImageData(0, 0, pen.canvas.width, 24);
  const found = [];
  for (let i = 3; i < data.length; i += 4) {
    const at = (i - 3) / 4;
    if (data[i] > 127) found.push([at % pen.canvas.width, Math.floor(at / pen.canvas.width) - 14 + LETTER]);
  }
  return found;
}

const letters = (text) => (Intl.Segmenter ? [...new Intl.Segmenter().segment(text)].map((part) => part.segment) : [...text]);

// Only a name too long for the smallest cells needs a second line.
function lines(text) {
  const found = [''];
  for (const letter of letters(text)) {
    if (found.at(-1) && width(found.at(-1) + letter) > columns - 2) found.push('');
    found[found.length - 1] += letter;
  }
  return found;
}

const typed = () => $('first-name').value.trim().toLowerCase();

function start() {
  board.fill(0);
  warmth.fill(0);
  generation = 0;
  changed = false;
  const name = typed();
  const written = name ? lines(name) : [];
  written.forEach((line, i) => {
    const found = trace(line);
    const xs = found.map(([x]) => x);
    const left = Math.floor((columns - Math.max(...xs) - Math.min(...xs)) / 2);
    const top = Math.floor((rows - LETTER - (written.length - 1) * LINE) / 2) + i * LINE;
    for (const [x, y] of found) {
      if (x + left >= 0 && x + left < columns && y + top >= 0 && y + top < rows) board[(y + top) * columns + x + left] = 1;
    }
  });
  canvas.setAttribute('aria-label', `Conway's Game of Life${name ? `, starting from the name ${name}` : ''}`);
  draw();
}

// Make the board fit the page, with smaller cells if the name is long.
function resize() {
  const room = canvas.parentElement.clientWidth;
  const next = Math.max(4, Math.min(room > 600 ? 8 : 6, Math.floor(room / (width(typed()) + 4))));
  if (columns === Math.floor(room / next) && size === next) return;
  const before = { board, columns, rows };
  size = next;
  columns = Math.floor(room / size);
  rows = Math.round(Math.min(room * 0.62, 460) / size);
  const ratio = devicePixelRatio || 1;
  canvas.width = columns * size * ratio;
  canvas.height = rows * size * ratio;
  canvas.style.width = `${columns * size}px`;
  canvas.style.height = `${rows * size}px`;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  board = new Uint8Array(columns * rows);
  warmth = new Float32Array(columns * rows);
  if (!changed) {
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
  changed = true;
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
  changed = true;
  board.fill(0);
  warmth.fill(0);
  generation = 0;
  draw();
});
$('again').addEventListener('click', () => { play(false); start(); });

/* the name: its letters land on the board as they are typed, and enter sets them going */

function write() {
  play(false);
  changed = false;
  resize();
  start();
}
$('first-name').addEventListener('input', write);
$('ask').addEventListener('submit', (event) => {
  event.preventDefault();
  if (!typed()) {
    $('first-name').focus();
    return;
  }
  write();
  $('first-name').blur(); // puts a phone's keyboard away
  play(true);
});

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
  changed = true;
  touch(event);
});
canvas.addEventListener('pointermove', (event) => { if (stroke) touch(event); });
for (const end of ['pointerup', 'pointercancel']) canvas.addEventListener(end, () => { stroke = null; });

function readInk() {
  ink = getComputedStyle(document.documentElement).getPropertyValue('--ink');
}

$('life').hidden = false;
readInk();
resize();
addEventListener('resize', resize);
document.addEventListener('skychange', () => { readInk(); draw(); });
// Not on touch screens, where it would bring the keyboard up over the page.
if (matchMedia('(hover: hover)').matches) $('first-name').focus({ preventScroll: true });
// The browser may have kept a name from before, typed before the font arrived.
document.fonts.load(FONT).catch(() => {}).then(() => { if (typed() && !changed) write(); });
