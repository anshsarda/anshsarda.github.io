// The hidden way to write a musing: press esc five times on the page that lists
// them all. Anyone can find the window, but publishing takes the password of the
// private service in worker/, the same one that unlocks the outfits tab.
import { MAX_TEXT, MAX_TITLE, musingFile } from './musing-file.js';

const $ = (id) => document.getElementById(id);
const composer = $('composer');
const form = $('composer-form');
const { title, topic, text, password } = form.elements;
const service = composer.dataset.service.replace(/\/$/, '');
const TOKEN = 'outfits-token';
const DRAFT = 'musing-draft';

const PRESSES = 5;
const PRESS_GAP = 1200; // ms allowed between presses for them to count as in a row

title.maxLength = MAX_TITLE;
text.maxLength = MAX_TEXT;

const read = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const keep = (key, value) => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch { /* only for this page, then */ }
};

function say(message = '', link) {
  $('composer-status').replaceChildren(message);
  if (link) $('composer-status').append(' ', Object.assign(document.createElement('a'), link));
}

/* opening and closing */

let presses = 0;
let pressedAt = 0;
let openedAt = 0;

function open() {
  try {
    const draft = JSON.parse(read(DRAFT)) || {};
    title.value = draft.title || '';
    text.value = draft.text || '';
    if (draft.topic) topic.value = draft.topic;
    if (!topic.value) topic.selectedIndex = 0;
  } catch { /* an unreadable draft is no draft */ }
  $('composer-lock').hidden = Boolean(read(TOKEN));
  say();
  composer.showModal();
  openedAt = performance.now();
  title.focus();
}

addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') {
    presses = 0;
    return;
  }
  // Esc also closes whatever is open, and those presses don't count.
  if (event.repeat || document.querySelector('dialog[open]')) return;
  presses = event.timeStamp - pressedAt < PRESS_GAP ? presses + 1 : 1;
  pressedAt = event.timeStamp;
  if (presses < PRESSES) return;
  presses = 0;
  event.preventDefault();
  open();
});

composer.addEventListener('keydown', (event) => {
  // One press too many shouldn't close the window it just opened.
  if (event.key === 'Escape' && performance.now() - openedAt < 700) event.preventDefault();
  if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
    event.preventDefault();
    if (!$('composer-publish').disabled) form.requestSubmit();
  }
});
$('composer-close').addEventListener('click', () => composer.close());

form.addEventListener('input', (event) => {
  if (event.target === password) return;
  const blank = !title.value && !text.value;
  keep(DRAFT, blank ? null : JSON.stringify({ title: title.value, topic: topic.value, text: text.value }));
});

/* publishing */

class ServiceError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function call(path, json) {
  const headers = { 'Content-Type': 'application/json' };
  if (read(TOKEN)) headers.Authorization = `Bearer ${read(TOKEN)}`;
  let response;
  try {
    response = await fetch(service + path, { method: 'POST', headers, body: JSON.stringify(json) });
  } catch {
    throw new ServiceError(0, "can't connect right now. your draft is kept here");
  }
  const answer = await response.json().catch(() => ({}));
  if (!response.ok) throw new ServiceError(response.status, answer.error || 'something went wrong');
  return answer;
}

function today() {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
}

// GitHub's own new file page, already filled in. It asks for a GitHub sign-in.
function githubLink(file) {
  const query = new URLSearchParams({ filename: `${file.slug}.md`, value: file.contents });
  const url = `https://github.com/${composer.dataset.repository}/new/main/_musings/${file.topic}?${query}`;
  return url.length < 7500 ? { href: url, target: '_blank', rel: 'noopener', textContent: 'finish on github' } : null;
}

// GitHub takes a minute or so to rebuild the site.
async function announceWhenLive(url) {
  const link = { href: url, textContent: 'read it' };
  say('published. it will be on the site in a minute or two');
  const shown = $('composer-status').firstChild;
  for (let tries = 0; tries < 30; tries += 1) {
    await new Promise((resolve) => { setTimeout(resolve, 10_000); });
    if (!shown.isConnected) return; // something newer is being said
    const live = await fetch(`${url}?at=${Date.now()}`, { method: 'HEAD' }).then((r) => r.ok, () => false);
    if (live && shown.isConnected) {
      say("it's on the site.", link);
      return;
    }
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const file = musingFile({ title: title.value, topic: topic.value, text: text.value, date: today() });
  if (!file) {
    say('it needs a title and some text');
    return;
  }
  form.inert = true;
  $('composer-publish').disabled = true;
  say('publishing…');
  try {
    if (!$('composer-lock').hidden) {
      keep(TOKEN, (await call('/unlock', { password: password.value })).token);
      password.value = '';
      $('composer-lock').hidden = true;
    }
    const { path } = await call('/musings', {
      title: title.value, topic: topic.value, text: text.value, date: today(),
    });
    keep(DRAFT, null);
    title.value = '';
    text.value = '';
    announceWhenLive(composer.dataset.base + path);
  } catch (error) {
    if (error.status === 401) {
      const wrong = !$('composer-lock').hidden;
      keep(TOKEN, null);
      $('composer-lock').hidden = false;
      say(wrong ? error.message : 'enter the password to publish');
    } else if (error.status === 404 || error.status === 503) {
      const link = githubLink(file);
      say(`the service can't publish yet${link ? '.' : ', and this is too long to pass to github. your draft is kept here'}`, link);
    } else {
      say(error.message);
    }
  }
  form.inert = false;
  $('composer-publish').disabled = false;
  if (!$('composer-lock').hidden) password.focus();
});
