import {
  ACCESSORY_KINDS, FORMALITIES, PATTERNS, TYPES, VIBES, explain, pickOutfit, swapPiece,
} from './outfit-picker.js';
import { mainColors, pixelize } from './pixelize.js';
import { tilt, turnsAround, turnsToTry } from './upright.js';
import { PLACE, WEATHER_URL, readWeather } from './weather.js';

const $ = (id) => document.getElementById(id);
const service = $('outfits').dataset.service.replace(/\/$/, '');
const TOKEN = 'outfits-token';
const LABELS = { top: 'tops', bottom: 'bottoms', outerwear: 'outerwear', accessory: 'accessories', footwear: 'footwear' };
const MAX_DATA_URL = 1_850_000; // the service refuses anything over 1.9 MB

let pieces = [];
let weather = null;
let shownType = 'top';
let outfit = [];

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

const say = (message = '') => { $('status').textContent = message; };

/* the private service */

async function call(path, { method = 'GET', body, json } = {}) {
  const headers = {};
  const token = localStorage.getItem(TOKEN);
  if (token) headers.Authorization = `Bearer ${token}`;
  if (json) headers['Content-Type'] = 'application/json';
  let response;
  try {
    response = await fetch(service + path, { method, headers, body: json ? JSON.stringify(json) : body });
  } catch {
    throw new Error("can't reach your wardrobe, check your connection");
  }
  if (response.ok) return response;
  const { error } = await response.json().catch(() => ({}));
  if (response.status === 401 && path !== '/unlock') {
    showLocked();
    throw new Error('locked again, enter the password');
  }
  throw new Error(error || 'something went wrong');
}

/* views */

function show(view) {
  $('rack-view').hidden = view !== 'rack';
  $('outfit-view').hidden = view !== 'outfit';
  $('editor').hidden = view !== 'editor';
  $('main-actions').hidden = view === 'editor';
  if (view === 'rack') renderRack();
}

function showLocked() {
  localStorage.removeItem(TOKEN);
  pieces = [];
  outfit = [];
  photos.clear();
  $('wardrobe').hidden = true;
  $('unlock').hidden = false;
}

async function openWardrobe() {
  say('opening…');
  pieces = await (await call('/pieces')).json();
  $('unlock').hidden = true;
  $('wardrobe').hidden = false;
  say();
  show('rack');
  straighten();
}

$('unlock').addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = event.submitter || event.target.querySelector('button');
  button.disabled = true;
  try {
    const response = await call('/unlock', { method: 'POST', json: { password: $('password').value } });
    localStorage.setItem(TOKEN, (await response.json()).token);
    $('password').value = '';
    await openWardrobe();
  } catch (error) {
    say(error.message);
  }
  button.disabled = false;
});

/* weather */

const WEATHER_EVERY = 5 * 60 * 1000;
const WEATHER_LASTS = 60 * 60 * 1000; // after this an old reading is worse than none
let weatherAt = 0; // when the reading shown was taken
let triedAt = 0;
let checking = null;

async function readSky() {
  triedAt = Date.now();
  try {
    const response = await fetch(WEATHER_URL, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error(`weather answered ${response.status}`);
    weather = readWeather((await response.json()).current);
    weatherAt = Date.now();
    window.skyWeather.show(weather);
    const parts = [
      PLACE, `${Math.round(weather.temperature)}°F`,
      `feels like ${Math.round(weather.feelsLike)}°`, weather.sky,
    ];
    if (weather.windy) parts.push('windy');
    $('weather').replaceChildren(
      `${parts.join(' · ')} `,
      el('a', { href: 'https://open-meteo.com/', textContent: 'open-meteo', title: 'weather data by Open-Meteo.com' }),
    );
  } catch (error) {
    console.warn('weather failed:', error);
    if (Date.now() - weatherAt > WEATHER_LASTS) {
      weather = null;
      window.skyWeather.show(null);
      $('weather').textContent = `${PLACE} · the weather isn't available right now`;
    }
  }
}

// One check at a time; everyone who asks meanwhile gets the same answer.
function checkWeather() {
  checking ||= readSky().finally(() => { checking = null; });
  return checking;
}

const weatherIsFresh = () => weather && Date.now() - weatherAt < WEATHER_EVERY;

function updateWeather() {
  if (document.hidden || weatherIsFresh() || Date.now() - triedAt < 50_000) return;
  checkWeather();
}

setInterval(updateWeather, 60_000);
document.addEventListener('visibilitychange', updateWeather);
updateWeather(); // locked or not, for the sky

/* photos */

const photos = new Map(); // piece id -> promise of a data URL

const SHARP = 8; // drawn this many times larger, so scaling keeps every pixel the same size

const pixelsOf = (canvas) => canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);

async function readPhotoUrl(url) {
  const photo = new Image();
  photo.src = url;
  await photo.decode();
  return draw(photo, photo.width, photo.height);
}

// Turned clockwise and cropped to what is left.
function turned(canvas, degrees) {
  if (!degrees) return canvas;
  const angle = (degrees * Math.PI) / 180;
  const cos = Math.abs(Math.cos(angle));
  const sin = Math.abs(Math.sin(angle));
  const result = el('canvas', {
    width: Math.ceil(canvas.width * cos + canvas.height * sin),
    height: Math.ceil(canvas.width * sin + canvas.height * cos),
  });
  const context = result.getContext('2d', { willReadFrequently: true });
  context.translate(result.width / 2, result.height / 2);
  context.rotate(angle);
  context.drawImage(canvas, -canvas.width / 2, -canvas.height / 2);
  const box = clothingBox(result);
  return box ? draw(result, box[2], box[3], box) : result;
}

// Done whenever a photo is shown, not when it is saved. The service keeps the
// plain photo, so older pieces match too and the look can still change.
async function asPixels(url, turn) {
  const small = pixelize(pixelsOf(turned(await readPhotoUrl(url), turn)));
  const canvas = el('canvas', { width: small.width, height: small.height });
  canvas.getContext('2d').putImageData(new ImageData(small.data, small.width, small.height), 0, 0);
  const large = el('canvas', { width: small.width * SHARP, height: small.height * SHARP });
  const context = large.getContext('2d');
  context.imageSmoothingEnabled = false;
  context.drawImage(canvas, 0, 0, large.width, large.height);
  return large.toDataURL();
}

const storedPhoto = async (piece) => (await call(`/pieces/${piece.id}/photo`)).text();

function loadPhoto(img, piece) {
  if (!photos.has(piece.id)) {
    const loading = storedPhoto(piece).then((url) => asPixels(url, piece.turn));
    loading.catch(() => photos.delete(piece.id));
    photos.set(piece.id, loading);
  }
  photos.get(piece.id).then((url) => { img.src = url; }, () => { img.alt = piece.name; });
}

/* the rack */

const HANGER = '<svg viewBox="0 0 112 44" aria-hidden="true"><path d="M50 10V6h3V3h6v3h3v5h-4v9h6v3h8v3h8v3h8v3h8v3h8v5H8v-5h8v-3h8v-3h8v-3h8v-3h8v-3h6v-9"/></svg>';
const rack = $('rack');
const seen = new IntersectionObserver((entries) => {
  for (const { isIntersecting, target } of entries) {
    if (!isIntersecting) continue;
    seen.unobserve(target);
    loadPhoto(target.querySelector('img'), pieces.find((piece) => piece.id === target.dataset.id));
  }
}, { root: rack, rootMargin: '0px 600px' });

function renderRack() {
  $('filters').replaceChildren(...TYPES.map((type) => {
    const count = pieces.filter((piece) => piece.type === type).length;
    const button = el('button', { type: 'button', textContent: `${LABELS[type]} ${count}` });
    button.setAttribute('aria-pressed', type === shownType);
    button.addEventListener('click', () => {
      shownType = type;
      renderRack();
      rack.scrollLeft = 0;
    });
    return button;
  }));

  const shown = pieces.filter((piece) => piece.type === shownType);
  const onShelf = shownType === 'footwear' || shownType === 'accessory';
  rack.className = `rack${onShelf ? ' shelf' : ''}${shown.length ? '' : ' empty'}`;
  seen.disconnect();
  if (!shown.length) {
    rack.replaceChildren(`no ${LABELS[shownType]} yet`);
    $('rack-name').textContent = '';
    return;
  }
  rack.replaceChildren(...shown.map((piece) => {
    const inner = el('span', { className: 'hung-inner' });
    if (!onShelf) inner.innerHTML = HANGER;
    inner.append(el('img', { alt: '', draggable: false }));
    const item = el('button', { type: 'button', className: 'hung' }, inner);
    item.dataset.id = piece.id;
    item.setAttribute('aria-label', piece.name);
    seen.observe(item);
    return item;
  }));
  lightClothes();
}

const middle = (item) => item.offsetLeft + item.offsetWidth / 2;
const centre = () => rack.scrollLeft + rack.clientWidth / 2;
let centred = null;

// The piece in the middle is lit and its neighbours stand in shadow.
function lightClothes() {
  const items = [...rack.querySelectorAll('.hung')];
  if (!items.length) return;
  const at = centre();
  let nearest = Infinity;
  for (const item of items) {
    const offset = (middle(item) - at) / (item.offsetWidth * 0.75);
    item.style.setProperty('--away', Math.min(1, Math.abs(offset)).toFixed(3));
    if (Math.abs(offset) < nearest) {
      nearest = Math.abs(offset);
      centred = item;
    }
  }
  $('rack-name').textContent = centred.getAttribute('aria-label');
}

const glideTo = (item) => rack.scrollTo({
  left: middle(item) - rack.clientWidth / 2,
  behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
});

rack.addEventListener('scroll', () => requestAnimationFrame(lightClothes), { passive: true });
window.addEventListener('resize', lightClothes);

rack.addEventListener('keydown', (event) => {
  const step = { ArrowLeft: 'previousElementSibling', ArrowRight: 'nextElementSibling' }[event.key];
  const next = step && event.target.closest('.hung')?.[step];
  if (!next) return;
  event.preventDefault();
  next.focus({ preventScroll: true });
  glideTo(next);
});

// Touch screens scroll by themselves; this lets a mouse drag the clothes too.
let drag = null;
let dragged = false;
rack.addEventListener('pointerdown', (event) => {
  dragged = false;
  if (event.pointerType === 'mouse' && event.button === 0) drag = { x: event.clientX, left: rack.scrollLeft };
});
window.addEventListener('pointermove', (event) => {
  if (!drag) return;
  const moved = event.clientX - drag.x;
  if (Math.abs(moved) > 5) {
    dragged = true;
    rack.classList.add('dragging');
  }
  if (dragged) rack.scrollLeft = drag.left - moved;
});
window.addEventListener('pointerup', () => {
  if (drag && dragged && centred) {
    const target = centred;
    rack.classList.remove('dragging');
    glideTo(target);
  }
  drag = null;
});

rack.addEventListener('click', (event) => {
  const item = event.target.closest('.hung');
  if (!item || dragged) return;
  if (item === centred) edit(pieces.find((piece) => piece.id === item.dataset.id));
  else glideTo(item);
});

/* choosing an outfit */

const wishes = () => ({
  weather, formality: $('wish-formality').value || undefined, vibe: $('wish-vibe').value || undefined,
});

function showOutfit({ pieces: chosen, notes }) {
  if (!chosen.length) {
    outfit = [];
    show('rack');
    say(`${notes.join('; ')}.`);
    return;
  }
  outfit = chosen;
  $('outfit').replaceChildren(...outfit.map((piece) => {
    const img = el('img', { alt: '' });
    loadPhoto(img, piece);
    const swap = el('button', { type: 'button', textContent: 'swap' });
    swap.setAttribute('aria-label', `swap the ${piece.name}`);
    swap.addEventListener('click', () => showOutfit(swapPiece(pieces, outfit, piece, wishes())));
    return el('figure', { className: `laid laid-${piece.type}` }, img, el('figcaption', {}, piece.name, ' ', swap));
  }));
  $('reason').textContent = explain(outfit, weather);
  $('wear').disabled = false;
  $('wear').textContent = 'wear this today';
  say(notes.length ? `${notes.join('; ')}.` : '');
  show('outfit');
}

$('select').addEventListener('click', async () => {
  if (!weatherIsFresh()) {
    $('select').disabled = true;
    say('checking the weather…');
    await checkWeather();
    $('select').disabled = false;
    if ($('wardrobe').hidden || editing) return;
  }
  const last = outfit.map((piece) => piece.id).sort().join();
  let result = pickOutfit(pieces, wishes());
  // Pressing it again should change something whenever it can.
  for (let i = 0; i < 6 && last && result.pieces.map((piece) => piece.id).sort().join() === last; i++) {
    result = pickOutfit(pieces, wishes());
  }
  if (!weather) result.notes.push("the weather isn't available, so this is for a mild day");
  showOutfit(result);
});

$('back').addEventListener('click', () => {
  say();
  show('rack');
});

$('wear').addEventListener('click', async () => {
  $('wear').disabled = true;
  try {
    const { lastWorn } = await (await call('/worn', { method: 'POST', json: { ids: outfit.map((piece) => piece.id) } })).json();
    for (const piece of outfit) piece.lastWorn = lastWorn;
    $('wear').textContent = 'worn today';
  } catch (error) {
    $('wear').disabled = false;
    say(error.message);
  }
});

/* preparing a new photo */

function draw(source, width, height, from = [0, 0, source.width, source.height]) {
  const canvas = el('canvas', { width: Math.max(1, Math.round(width)), height: Math.max(1, Math.round(height)) });
  canvas.getContext('2d', { willReadFrequently: true })
    .drawImage(source, ...from, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function fit(source, longest, from) {
  const [, , width, height] = from || [0, 0, source.width, source.height];
  const scale = Math.min(1, longest / Math.max(width, height));
  return draw(source, width * scale, height * scale, from);
}

// The smallest box around everything that isn't transparent, with a little air.
function clothingBox(canvas) {
  const { width, height } = canvas;
  const { data } = canvas.getContext('2d').getImageData(0, 0, width, height);
  let left = width;
  let top = height;
  let right = -1;
  let bottom = -1;
  let clear = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] < 24) {
        clear++;
        continue;
      }
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
    }
  }
  const share = 1 - clear / (width * height);
  if (share < 0.01 || share > 0.99) return null; // found nothing, or removed nothing
  const air = Math.round(Math.max(width, height) * 0.01);
  left = Math.max(0, left - air);
  top = Math.max(0, top - air);
  return [left, top, Math.min(width, right + air + 1) - left, Math.min(height, bottom + air + 1) - top];
}

// Browsers that can't write WebP hand back a larger PNG, so shrink until it fits.
function toStored(source, box) {
  for (let longest = 700; ; longest = Math.round(longest * 0.8)) {
    const url = fit(source, longest, box).toDataURL('image/webp', 0.88);
    if (url.length < MAX_DATA_URL) return url;
  }
}

async function readPhoto(file) {
  try {
    return fit(await createImageBitmap(file), 1000);
  } catch {
    throw new Error("this browser can't read that photo, try a jpg or png");
  }
}

// Resolves to { photo, cut }: the piece on its own, or the whole photo if the
// background couldn't be removed.
async function cutOut(canvas) {
  try {
    const blob = await new Promise((resolve) => { canvas.toBlob(resolve, 'image/jpeg', 0.9); });
    const response = await call('/cutout', { method: 'POST', body: blob });
    const result = fit(await createImageBitmap(await response.blob()), 1000);
    const box = clothingBox(result);
    if (box) return { photo: toStored(result, box), cut: true };
  } catch (error) {
    console.warn('cutout failed:', error);
  }
  return { photo: toStored(canvas), cut: false };
}

// Resolves to { tags }, or { problem } saying why there are none.
async function recognize(photo) {
  try {
    return { tags: await (await call('/tag', { method: 'POST', json: { photo } })).json() };
  } catch (error) {
    console.warn('tagging failed:', error);
    return { problem: error.message };
  }
}

// What can be told without Claude: only the colors, and only once cut out.
async function guess(photo) {
  const colors = mainColors(pixelsOf(await readPhotoUrl(photo)));
  return colors.length ? { ...BLANK, colors } : BLANK;
}

/* turning photos upright */

const SHEET_CELL = 300;

// Draws the piece turned each way worth trying, numbered, for Claude to choose from.
function turnSheet(canvas, turns) {
  const label = 40;
  const sheet = el('canvas', { width: SHEET_CELL * 4, height: (SHEET_CELL + label) * Math.ceil(turns.length / 4) });
  const context = sheet.getContext('2d');
  context.fillStyle = '#a8a8a8'; // black and white clothes both show on this
  context.fillRect(0, 0, sheet.width, sheet.height);
  context.fillStyle = '#000';
  context.font = 'bold 30px sans-serif';
  context.textAlign = 'center';
  turns.forEach((turn, i) => {
    const left = (i % 4) * SHEET_CELL;
    const top = Math.floor(i / 4) * (SHEET_CELL + label);
    const piece = fit(turned(canvas, turn), SHEET_CELL - 24);
    context.fillText(String(i + 1), left + SHEET_CELL / 2, top + 32);
    context.drawImage(piece, left + (SHEET_CELL - piece.width) / 2, top + label + (SHEET_CELL - piece.height) / 2);
  });
  return sheet.toDataURL('image/jpeg', 0.85);
}

// How far to turn a photo, or null if that couldn't be worked out.
async function findTurn(url) {
  try {
    const canvas = await readPhotoUrl(url);
    const best = async (turns) => {
      const { choice } = await (await call('/upright', { method: 'POST', json: { photo: turnSheet(canvas, turns) } })).json();
      return turns[choice - 1];
    };
    const turns = turnsToTry(tilt(pixelsOf(fit(canvas, 300))));
    const turn = await best(turns) ?? 0;
    if (turns.indexOf(turn) >= 4) return turn; // already levelled by its edges
    return await best(turnsAround(turn)) ?? turn;
  } catch (error) {
    console.warn('turning upright failed:', error);
    return null;
  }
}

// Pieces saved before photos were turned get theirs worked out once, one by one.
let straightening = false;
async function straighten() {
  if (straightening) return;
  straightening = true;
  try {
    for (const piece of pieces.filter((one) => typeof one.turn !== 'number')) {
      const turn = await findTurn(await storedPhoto(piece));
      if (turn === null) break; // it won't go better for the next one
      const latest = pieces.find((one) => one.id === piece.id); // it may have been edited or deleted meanwhile
      if (!latest || typeof latest.turn === 'number') continue;
      const saved = await (await call(`/pieces/${latest.id}`, { method: 'PUT', json: { ...latest, turn } })).json();
      if (saved.turn !== turn) break; // a service from before this can't keep it
      setTurn(piece.id, turn);
    }
  } catch (error) {
    console.warn('turning upright stopped:', error);
  }
  straightening = false;
}

// Changes the piece in place, since the outfit on show may hold it too.
function setTurn(id, turn) {
  const piece = pieces.find((one) => one.id === id);
  if (!piece) return;
  piece.turn = turn;
  photos.delete(id);
  const img = rack.querySelector(`[data-id="${id}"] img`);
  if (img) loadPhoto(img, piece);
  if (editing?.piece?.id === id && typeof editing.turn !== 'number') {
    editing.turn = turn;
    showTurn();
    loadPhoto($('editor-photo'), piece);
  }
}

/* adding and editing */

const BLANK = {
  name: '', type: 'top', formality: 'casual', colors: ['#808080'], pattern: 'solid', vibes: [], warmth: 3, rainOk: false, accessoryKind: 'other',
};
let editing = null; // { piece, turn } for one already saved, { photo, turn } for a new one
let queue = [];
let queued = 0;

const options = (list, chosen) => list.map((value) => el('option', { value, textContent: value, selected: value === chosen }));
const field = (label, ...controls) => el('div', { className: 'field' }, el('span', { textContent: label }), ...controls);

function dropdown(name, list, chosen, label) {
  const control = el('select', { name }, ...options(list, chosen));
  control.setAttribute('aria-label', label);
  return control;
}

function fillEditor(tags) {
  const name = el('input', { type: 'text', name: 'name', value: tags.name, required: true, maxLength: 60 });
  name.setAttribute('aria-label', 'name');
  const type = dropdown('type', TYPES, tags.type, 'type');
  const kind = field('kind', dropdown('accessoryKind', ACCESSORY_KINDS, tags.accessoryKind, 'kind of accessory'));
  const showKind = () => { kind.hidden = type.value !== 'accessory'; };
  type.addEventListener('change', showKind);
  showKind();

  const colors = tags.colors.map((value, i) => {
    const input = el('input', { type: 'color', name: 'color', value });
    input.setAttribute('aria-label', i ? `color ${i + 1}` : 'main color');
    return input;
  });
  const vibes = VIBES.map((value) => el('label', {},
    el('input', { type: 'checkbox', name: 'vibe', value, checked: tags.vibes.includes(value) }), ` ${value}`));
  const warmth = el('input', { type: 'range', name: 'warmth', min: 1, max: 5, value: tags.warmth });
  warmth.setAttribute('aria-label', 'warmth, from hot days to freezing days');
  const rain = el('label', {}, el('input', { type: 'checkbox', name: 'rainOk', checked: tags.rainOk }), ' fine in rain');

  $('editor-fields').replaceChildren(
    field('name', name), field('type', type), kind,
    field('formality', dropdown('formality', FORMALITIES, tags.formality, 'formality')),
    field('colors', ...colors),
    field('pattern', dropdown('pattern', PATTERNS, tags.pattern, 'pattern')),
    field('vibe', el('div', { className: 'vibes' }, ...vibes)),
    field('warmth', warmth, rain),
  );
}

function readEditor() {
  const data = new FormData($('editor'));
  return {
    name: data.get('name').trim(),
    type: data.get('type'),
    formality: data.get('formality'),
    colors: data.getAll('color'),
    pattern: data.get('pattern'),
    vibes: data.getAll('vibe'),
    warmth: Number(data.get('warmth')),
    rainOk: data.has('rainOk'),
    accessoryKind: data.get('accessoryKind'),
    turn: editing.turn,
  };
}

function edit(piece) {
  editing = { piece, turn: piece.turn };
  fillEditor(piece);
  $('editor-photo').removeAttribute('src');
  $('editor-photo').className = '';
  loadPhoto($('editor-photo'), piece);
  $('save').disabled = false;
  $('refill').hidden = false;
  $('refill').disabled = false;
  showTurn();
  $('delete').hidden = false;
  delete $('delete').dataset.sure;
  $('cancel').textContent = 'cancel';
  say();
  show('editor');
}

async function addNext() {
  const file = queue.shift();
  if (!file) {
    editing = null;
    show('rack');
    return;
  }
  const current = { photo: null };
  editing = current;
  const count = queued > 1 ? `${queued - queue.length} of ${queued}: ` : '';
  const img = $('editor-photo');
  img.removeAttribute('src');
  img.className = 'working';
  $('editor-fields').replaceChildren();
  $('save').disabled = true;
  $('refill').hidden = true;
  $('turn-field').hidden = true;
  $('delete').hidden = true;
  $('cancel').textContent = queue.length ? 'skip' : 'cancel';
  show('editor');
  say(`${count}cutting it out and working out what it is…`);

  try {
    const canvas = await readPhoto(file);
    if (editing !== current) return;
    img.src = canvas.toDataURL('image/jpeg', 0.8);
    current.original = canvas.toDataURL('image/jpeg', 0.85);
    const cutting = cutOut(canvas).then(async (result) => ({ ...result, turn: await findTurn(result.photo) }));
    const [{ photo, cut, turn }, { tags, problem }] = await Promise.all([cutting, recognize(current.original)]);
    const [pixels, details] = await Promise.all([asPixels(photo, turn), tags || (cut ? guess(photo) : BLANK)]);
    if (editing !== current) return;
    current.photo = photo;
    current.turn = turn;
    current.pixels = pixels;
    img.src = pixels;
    img.className = '';
    fillEditor(details);
    $('refill').hidden = false;
    $('refill').disabled = false;
    showTurn();
    $('save').disabled = false;
    const problems = [];
    if (!cut) problems.push("the background couldn't be removed, so this is the whole photo");
    if (!tags) problems.push(`${details === BLANK ? "the details couldn't be" : 'only the colors were'} filled in (${problem})`);
    say(count + (problems.length ? `${problems.join('; ')}.` : 'check the details, then save.'));
  } catch (error) {
    if (editing !== current) return;
    img.className = '';
    say(`${count}${file.name}: ${error.message}.`);
  }
}

$('add').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', () => {
  queue = [...$('file').files];
  queued = queue.length;
  $('file').value = '';
  if (queued) addNext();
});

function finishEditing() {
  say();
  addNext();
}

$('cancel').addEventListener('click', finishEditing);

function showTurn() {
  $('turn-field').hidden = false;
  $('turn').value = editing.turn || 0;
}

$('turn').addEventListener('input', async () => {
  const current = editing;
  current.turn = Number($('turn').value);
  const { turn } = current;
  try {
    current.photo ||= await storedPhoto(current.piece);
    const pixels = await asPixels(current.photo, turn);
    if (editing !== current || current.turn !== turn) return; // turned again meanwhile
    current.pixels = pixels;
    $('editor-photo').src = pixels;
  } catch (error) {
    if (editing === current) say(error.message);
  }
});

// For pieces saved without details, or another try when the first one failed.
$('refill').addEventListener('click', async () => {
  const current = editing;
  $('refill').disabled = true;
  say('working out what it is…');
  let result;
  try {
    const photo = current.original || await storedPhoto(current.piece);
    result = await recognize(photo);
  } catch (error) {
    result = { problem: error.message };
  }
  if (editing !== current) return;
  if (result.tags) fillEditor(result.tags);
  $('refill').disabled = false;
  say(result.tags ? 'check the details, then save.' : `the details couldn't be filled in (${result.problem}).`);
});

$('editor').addEventListener('submit', async (event) => {
  event.preventDefault();
  const current = editing;
  const tags = readEditor();
  $('save').disabled = true;
  say('saving…');
  try {
    if (current.piece) {
      const saved = await (await call(`/pieces/${current.piece.id}`, { method: 'PUT', json: tags })).json();
      pieces = pieces.map((piece) => (piece.id === saved.id ? saved : piece));
      photos.delete(saved.id);
    } else {
      const saved = await (await call('/pieces', { method: 'POST', json: { tags, photo: current.photo } })).json();
      photos.set(saved.id, Promise.resolve(current.pixels));
      pieces = [saved, ...pieces];
    }
    outfit = [];
    shownType = tags.type;
    if (editing === current) finishEditing();
  } catch (error) {
    $('save').disabled = false;
    say(error.message);
  }
});

$('delete').addEventListener('click', async () => {
  const { piece } = editing;
  // The first press asks, the second deletes.
  if ($('delete').dataset.sure !== piece.id) {
    $('delete').dataset.sure = piece.id;
    say(`press delete again to remove the ${piece.name} for good.`);
    return;
  }
  try {
    await call(`/pieces/${piece.id}`, { method: 'DELETE' });
    pieces = pieces.filter((other) => other.id !== piece.id);
    photos.delete(piece.id);
    outfit = [];
    finishEditing();
  } catch (error) {
    say(error.message);
  }
});

/* start */

$('wish-formality').append(...options(FORMALITIES));
$('wish-vibe').append(...options(VIBES));

if (!service) {
  say("the wardrobe isn't connected yet.");
} else if (localStorage.getItem(TOKEN)) {
  openWardrobe().catch((error) => say(error.message));
} else {
  $('unlock').hidden = false;
}
