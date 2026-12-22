import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { afterEach, test } from 'node:test';
import { musingFile } from '../assets/js/musing-file.js';
import { publishMusing } from '../worker/src/musings.js';

const musing = { title: 'Fog, again', topic: 'world', text: 'It came in.', date: '2026-12-22' };
const env = { GITHUB_TOKEN: 'test', GITHUB_REPO: 'someone/site', MUSING_TOPICS: 'world,food' };
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });

// Stands in for GitHub: answers each request with the next status and notes what was sent.
function github(...statuses) {
  const sent = [];
  globalThis.fetch = async (url, options) => {
    sent.push({ url, ...options, body: JSON.parse(options.body) });
    return new Response('{}', { status: statuses.shift() });
  };
  return sent;
}

test('an entry has a title, a date and its text', () => {
  const file = musingFile(musing);
  assert.equal(file.slug, 'fog-again');
  assert.equal(file.contents, '---\ntitle: "Fog, again"\ndate: 2026-12-22\n---\n\nIt came in.\n');
});

test('titles make safe file names', () => {
  const name = (title) => musingFile({ ...musing, title }).slug;
  assert.equal(name("Ansh's Café / ../../x"), 'anshs-cafe-x');
  assert.equal(name('霧'), 'musing-2026-12-22');
});

test('a title cannot add its own front matter', () => {
  const { contents } = musingFile({ ...musing, title: 'a"\nlayout: null' });
  assert.match(contents, /^---\ntitle: "a\\" layout: null"\ndate: /);
});

test('curly braces stay text', () => {
  assert.match(musingFile({ ...musing, text: 'a {{ b }} {% c %}' }).contents,
    /a \{% raw %\}\{\{\{% endraw %\} b \}\} \{% raw %\}\{%\{% endraw %\} c %\}/);
});

test('code in the text stays text', () => {
  const body = (text) => musingFile({ ...musing, text }).contents.split('---\n\n')[1].trim();
  assert.equal(body('<script>x</script> <!-- y --> i <3 a < b'), '&lt;script>x&lt;/script> &lt;!-- y --> i <3 a < b');
  assert.equal(body('hi\n{: onclick="x"}\n{::nomarkdown}'), 'hi\n&#123;: onclick="x"}\n&#123;::nomarkdown}');
});

test('the policy on musings allows the script in the head', () => {
  const head = read('_includes/head.html');
  const script = head.match(/<script>([\s\S]*?)<\/script>/)[1];
  assert.ok(head.includes(`'sha256-${createHash('sha256').update(script).digest('base64')}'`));
});

test('the service knows every topic', () => {
  const topics = [...read('_data/topics.yml').matchAll(/^- (\S+)/gm)].map((match) => match[1]);
  assert.equal(read('worker/wrangler.toml').match(/MUSING_TOPICS = "(.*?)"/)[1], topics.join(','));
});

test('anything missing or odd is refused', () => {
  for (const change of [{ title: ' ' }, { text: '' }, { topic: '../x' }, { topic: undefined }, { date: '2026-13-45' }, { date: 'today' }]) {
    assert.equal(musingFile({ ...musing, ...change }), null, JSON.stringify(change));
  }
  assert.equal(musingFile(null), null);
});

test('publishing adds a file to the site', async () => {
  const sent = github(201);
  assert.deepEqual(await publishMusing({ ...musing, text: 'café ✮' }, env), { path: 'world/fog-again/' });
  assert.equal(sent[0].url, 'https://api.github.com/repos/someone/site/contents/_musings/world/fog-again.md');
  assert.equal(sent[0].method, 'PUT');
  assert.equal(sent[0].body.sha, undefined);
  assert.match(Buffer.from(sent[0].body.content, 'base64').toString(), /café ✮\n$/);
});

test('a second entry with the same title gets its own name', async () => {
  github(422, 201);
  assert.deepEqual(await publishMusing(musing, env), { path: 'world/fog-again-2/' });
});

test('says what is wrong when it cannot publish', async () => {
  assert.equal((await publishMusing(musing, { ...env, GITHUB_TOKEN: undefined })).status, 503);
  assert.equal((await publishMusing({}, env)).status, 400);
  assert.equal((await publishMusing({ ...musing, topic: 'elsewhere' }, env)).status, 400);
  const sent = github(401);
  assert.match((await publishMusing(musing, env)).error, /expired/);
  assert.equal(sent.length, 1);
});
