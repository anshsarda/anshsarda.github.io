// What every page shares: the moon that switches night and day, the search box,
// and stars left by clicking the empty sky.
import { drawMoon, drawSun, phase } from './moon.js';

const $ = (id) => document.getElementById(id);
const root = document.documentElement;
const still = matchMedia('(prefers-reduced-motion: reduce)');

/* the moon */

const moon = $('moon');
const MOON = ['#2a1440', '#8f7ba3', '#cdbcc8', '#f4ecd8'];
const SUN = [null, null, '#eda63f', '#f6bd55'];
let beat = 0;

function paintMoon() {
  const canvas = moon.querySelector('canvas');
  const day = window.sky.now === 'day';
  const radius = 14;
  const rows = day ? drawSun(radius, beat) : drawMoon(radius, phase());
  canvas.width = rows.length;
  canvas.height = rows.length;
  const context = canvas.getContext('2d');
  rows.forEach((row, y) => row.forEach((step, x) => {
    if (step === null) return;
    context.fillStyle = (day ? SUN : MOON)[step];
    context.fillRect(x, y, 1, 1);
  }));
  moon.querySelector('.moon-name').textContent = day ? 'sun' : 'moon';
  moon.setAttribute('aria-label', day ? 'sun, switch to night' : 'moon, switch to day');
}

// The outfits page follows the real sky. Pressing its moon only lasts until you
// leave, and never touches what was picked for the other pages.
const live = 'liveSky' in root.dataset;
let picked = false;

function setSky(next) {
  const box = moon.getBoundingClientRect();
  window.sky.set(next, box.left + box.width / 2, box.top + box.height / 2);
  if (next === 'day') root.dataset.sky = 'day';
  else delete root.dataset.sky;
  if (!live) {
    try { localStorage.setItem('sky', next); } catch { /* only for this page, then */ }
  }
  matchSky();
  document.dispatchEvent(new Event('skychange'));
}

function matchSky() {
  const day = window.sky.now === 'day';
  document.querySelector('meta[name="theme-color"]').content = day ? '#d9c6e4' : '#3a1063';
  document.querySelector('meta[name="color-scheme"]').content = day ? 'light' : 'dark';
  paintMoon();
}

// Follow a change made in another tab, or while this page sat in the back button's cache.
function catchUp() {
  let kept = 'night';
  try { kept = localStorage.getItem('sky') || 'night'; } catch { return; }
  if (kept !== window.sky.now) setSky(kept);
}

function followSun() {
  const next = window.daylight() ? 'day' : 'night';
  if (!picked && !document.hidden && next !== window.sky.now) setSky(next);
}

if (live) {
  setInterval(followSun, 60_000);
  document.addEventListener('visibilitychange', followSun);
} else {
  addEventListener('storage', (event) => { if (event.key === 'sky') catchUp(); });
  addEventListener('pageshow', (event) => { if (event.persisted) catchUp(); });
}

const otherSky = () => {
  picked = true;
  setSky(window.sky.now === 'day' ? 'night' : 'day');
};
moon.addEventListener('click', otherSky);
matchSky();
setInterval(() => {
  if (window.sky.now !== 'day' || document.hidden || still.matches) return;
  beat += 1;
  paintMoon();
}, 700);

/* a star wherever someone clicks the empty sky */

let pressed = null;
addEventListener('pointerdown', (event) => { pressed = event; });
addEventListener('click', (event) => {
  const empty = event.target === root || event.target.matches('body, .site-shell, .site-main');
  const moved = pressed && Math.hypot(event.clientX - pressed.clientX, event.clientY - pressed.clientY) > 6;
  if (!empty || moved || window.sky.now !== 'night' || String(getSelection())) return;
  if (window.skyWeather?.stars === 0) return; // it would be behind the clouds
  window.sky.place(event.clientX, event.clientY);
});

/* copying */

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

for (const button of document.querySelectorAll('[data-copy]')) {
  const label = button.textContent;
  let timer;
  button.setAttribute('aria-live', 'polite');
  button.addEventListener('click', async () => {
    button.textContent = (await copy(button.dataset.copy)) ? 'copied' : "couldn't copy";
    clearTimeout(timer);
    timer = setTimeout(() => { button.textContent = label; }, 1800);
  });
}

/* search */

const finder = $('finder');
const input = $('finder-input');
const list = $('finder-list');
let entries = null;
let found = [];
let chosen = 0;

const go = (url) => () => { location.href = url; };

// Everything the search box offers besides the entries, read from the page itself.
function places() {
  const pages = [...document.querySelectorAll('.site-footer a')].map((link) => ({ title: link.textContent, kind: 'page', run: go(link.href) }));
  const extra = JSON.parse(finder.dataset.places);
  return [
    ...pages,
    ...extra.map(({ title, kind, url }) => ({ title, kind, run: go(url) })),
    { title: window.sky.now === 'day' ? 'turn to night' : 'turn to day', kind: 'sky', run: otherSky },
    ...(window.sky.placed ? [{ title: 'clear your stars', kind: 'sky', run: () => window.sky.clear() }] : []),
    ...(entries?.length ? [{ title: 'open any entry', kind: 'musings', run: () => go(entries[Math.floor(Math.random() * entries.length)].url)() }] : []),
  ];
}

// Lets a typed ' find a printed ’.
const straight = (text) => text.toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"');
// Turns &amp; back into &.
const decode = (text) => new DOMParser().parseFromString(text, 'text/html').body.textContent;

// Every typed word has to appear. Titles count for more than text, and the start
// of a word for more than its middle.
function score(item, words) {
  const title = straight(item.title);
  const rest = straight(`${item.kind} ${item.text || ''}`);
  let total = 0;
  for (const word of words) {
    if (title.startsWith(word)) total += 6;
    else if (title.includes(` ${word}`)) total += 4;
    else if (title.includes(word)) total += 3;
    else if (rest.includes(word)) total += 1;
    else return 0;
  }
  return total;
}

function search() {
  const words = straight(input.value).split(/\s+/).filter(Boolean);
  const all = [...places(), ...(entries || []).map((entry) => ({ ...entry, run: go(entry.url) }))];
  found = words.length
    ? all.map((item) => ({ item, points: score(item, words) })).filter(({ points }) => points)
      .sort((a, b) => b.points - a.points).map(({ item }) => item).slice(0, 12)
    : places();
  chosen = 0;
  list.replaceChildren(...found.map((item, i) => {
    const option = document.createElement('li');
    option.id = `found-${i}`;
    option.setAttribute('role', 'option');
    const kind = Object.assign(document.createElement('span'), { className: 'kind', textContent: item.kind });
    option.append(Object.assign(document.createElement('span'), { textContent: item.title }), ' ', kind);
    option.addEventListener('pointermove', () => { if (chosen !== i) choose(i); });
    option.addEventListener('click', () => pick(i));
    return option;
  }));
  $('finder-none').textContent = found.length ? '' : 'nothing by that name';
  choose(0);
}

function choose(i) {
  chosen = i;
  [...list.children].forEach((option, at) => option.setAttribute('aria-selected', at === i));
  if (found.length) {
    input.setAttribute('aria-activedescendant', `found-${i}`);
    list.children[i].scrollIntoView({ block: 'nearest' });
  } else {
    input.removeAttribute('aria-activedescendant');
  }
}

function pick(i) {
  if (!found[i]) return;
  finder.close();
  found[i].run();
}

async function openFinder() {
  if (finder.open) return;
  input.value = '';
  finder.showModal();
  search();
  if (entries) return;
  try {
    const response = await fetch(finder.dataset.index);
    if (!response.ok) throw new Error(`search answered ${response.status}`);
    entries = (await response.json()).map((entry) => ({ ...entry, text: decode(entry.text) }));
    // Someone may already be moving through the list, so keep their place.
    const at = found[chosen];
    search();
    const again = found.findIndex((item) => item.title === at?.title && item.kind === at?.kind);
    if (again > 0) choose(again);
  } catch (error) {
    console.warn('entries are missing from the search:', error);
  }
}

$('find').addEventListener('click', openFinder);
input.addEventListener('input', search);
finder.addEventListener('click', (event) => { if (event.target === finder) finder.close(); });
finder.addEventListener('keydown', (event) => {
  const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
  if (step && found.length) {
    event.preventDefault();
    choose((chosen + step + found.length) % found.length);
  } else if (event.key === 'Enter' && !event.isComposing) {
    event.preventDefault();
    pick(chosen);
  }
});

addEventListener('keydown', (event) => {
  const typing = event.target.closest?.('input, textarea, select, [contenteditable]');
  const slash = event.key === '/' && !typing && !event.metaKey && !event.ctrlKey && !event.altKey;
  const k = event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey);
  if (!slash && !k) return;
  event.preventDefault();
  if (finder.open) finder.close();
  else openFinder();
});
