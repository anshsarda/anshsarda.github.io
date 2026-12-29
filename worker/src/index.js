import Anthropic from '@anthropic-ai/sdk';
import { publishMusing } from './musings.js';
import { cleanTags, TAG_PROMPT, TAG_SCHEMA, UPRIGHT_PROMPT, UPRIGHT_SCHEMA } from './tags.js';

const DAY = 24 * 60 * 60 * 1000;
const UNLOCKED_FOR = 30 * DAY;
const GUESS_WINDOW = 15 * 60 * 1000;
const GUESSES_PER_IP = 8;
const GUESSES_TOTAL = 100; // across all addresses, so switching address doesn't help
const MAX_PHOTO = 1_900_000; // a database row holds 2 MB
const PHOTO = /^data:image\/(png|webp|jpeg);base64,[A-Za-z0-9+/]+=*$/;

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const encoder = new TextEncoder();
const hex = (buffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');

// Compares hashes, so timing says nothing about the password or its length.
async function same(a, b) {
  const [x, y] = await Promise.all([a, b].map((s) => crypto.subtle.digest('SHA-256', encoder.encode(s))));
  return crypto.subtle.timingSafeEqual(x, y);
}

// Keyed with the password, so changing the password locks every device again.
async function sign(expires, env) {
  const key = await crypto.subtle.importKey(
    'raw', encoder.encode(`outfits:${env.OUTFITS_PASSWORD}`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'],
  );
  return hex(await crypto.subtle.sign('HMAC', key, encoder.encode(String(expires))));
}

async function requireUnlocked(request, env) {
  const [expires, signature] = (request.headers.get('Authorization') || '').replace('Bearer ', '').split('.');
  if (!signature || !(Number(expires) > Date.now()) || !(await same(signature, await sign(expires, env)))) {
    throw new HttpError(401, 'locked');
  }
}

async function readJson(request, limit = 20_000) {
  const text = await request.text();
  if (text.length > limit) throw new HttpError(413, 'that is too large');
  try {
    return JSON.parse(text) || {};
  } catch {
    throw new HttpError(400, 'expected JSON');
  }
}

async function unlock(request, env) {
  const { password } = await readJson(request);
  const ip = request.headers.get('CF-Connecting-IP') || 'local';
  const now = Date.now();

  // The guess is recorded before it is checked, so parallel guesses all count.
  // Refused guesses are not recorded, so nobody can keep the lockout going.
  const [, recorded] = await env.DB.batch([
    env.DB.prepare('DELETE FROM failed_unlocks WHERE at < ?').bind(now - GUESS_WINDOW),
    env.DB.prepare(
      `INSERT INTO failed_unlocks (ip, at) SELECT ?1, ?2
       WHERE (SELECT COUNT(*) FROM failed_unlocks WHERE ip = ?1) < ?3
         AND (SELECT COUNT(*) FROM failed_unlocks) < ?4`,
    ).bind(ip, now, GUESSES_PER_IP, GUESSES_TOTAL),
  ]);
  if (!recorded.meta.changes) throw new HttpError(429, 'too many tries, wait 15 minutes');
  if (typeof password !== 'string' || !(await same(password, env.OUTFITS_PASSWORD))) {
    throw new HttpError(401, 'wrong password');
  }

  await env.DB.prepare('DELETE FROM failed_unlocks WHERE ip = ?').bind(ip).run();
  const expires = now + UNLOCKED_FOR;
  return Response.json({ token: `${expires}.${await sign(expires, env)}` });
}

async function cutout(request, env) {
  const result = await env.IMAGES.input(request.body)
    .transform({ width: 1000, height: 1000, fit: 'scale-down', segment: 'foreground' })
    .output({ format: 'image/png' });
  return result.response();
}

// Said on the page, so whoever owns the wardrobe knows what to fix.
function whyClaudeFailed(error) {
  if (error instanceof Anthropic.AuthenticationError) return 'the Claude API key was not accepted';
  if (error.type === 'billing_error' || /credit balance/i.test(error.message)) return 'the Claude account is out of credit';
  if (error instanceof Anthropic.RateLimitError) return 'Claude is busy, try again in a minute';
  return `Claude could not answer${error.status ? ` (${error.status})` : ''}`;
}

// Shows Claude the photo in the request and returns its answer, or null if there was none.
async function askAboutPhoto(request, env, prompt, schema) {
  const { photo } = await readJson(request, MAX_PHOTO);
  if (typeof photo !== 'string' || !PHOTO.test(photo)) throw new HttpError(400, 'expected a photo');
  if (!env.ANTHROPIC_API_KEY) throw new HttpError(503, 'tagging is not set up yet');

  const [header, data] = photo.split(',');
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, baseURL: env.ANTHROPIC_BASE_URL });
  let response;
  try {
    response = await client.beta.messages.create({
      model: 'claude-opus-5-6',
      max_tokens: 8000,
      // If a safety check wrongly declines a photo, another model answers instead.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low', format: { type: 'json_schema', schema } },
      messages: [{
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: header.slice(5, -7), data } },
          { type: 'text', text: prompt },
        ],
      }],
    });
  } catch (error) {
    if (!(error instanceof Anthropic.APIError)) throw error;
    console.error(error);
    throw new HttpError(502, whyClaudeFailed(error));
  }

  const text = response.content.filter((block) => block.type === 'text').map((block) => block.text).join('');
  return response.stop_reason === 'end_turn' ? JSON.parse(text) : null;
}

async function tag(request, env) {
  const tags = cleanTags(await askAboutPhoto(request, env, TAG_PROMPT, TAG_SCHEMA));
  if (!tags) throw new HttpError(502, 'could not recognize this piece');
  return Response.json(tags);
}

// The photo is a sheet of the same piece turned different ways, numbered from 1.
async function upright(request, env) {
  const answer = await askAboutPhoto(request, env, UPRIGHT_PROMPT, UPRIGHT_SCHEMA);
  if (!answer) throw new HttpError(502, 'could not tell which way is up');
  return Response.json({ choice: answer.choice });
}

const toPiece = (row) => ({ id: row.id, ...JSON.parse(row.tags), createdAt: row.created_at, lastWorn: row.last_worn });

async function listPieces(env) {
  const { results } = await env.DB.prepare('SELECT * FROM pieces ORDER BY created_at DESC').all();
  return Response.json(results.map(toPiece));
}

async function addPiece(request, env) {
  const body = await readJson(request, MAX_PHOTO + 10_000);
  const tags = cleanTags(body.tags);
  if (!tags) throw new HttpError(400, 'choose what kind of piece this is');
  if (typeof body.photo !== 'string' || body.photo.length > MAX_PHOTO || !PHOTO.test(body.photo)) {
    throw new HttpError(400, 'expected a photo');
  }
  const row = { id: crypto.randomUUID(), tags: JSON.stringify(tags), created_at: Date.now(), last_worn: null };
  await env.DB.batch([
    env.DB.prepare('INSERT INTO pieces (id, tags, created_at) VALUES (?, ?, ?)').bind(row.id, row.tags, row.created_at),
    env.DB.prepare('INSERT INTO photos (piece_id, data_url) VALUES (?, ?)').bind(row.id, body.photo),
  ]);
  return Response.json(toPiece(row), { status: 201 });
}

async function editPiece(id, request, env) {
  const tags = cleanTags(await readJson(request, 60_000)); // room for a drawing
  if (!tags) throw new HttpError(400, 'choose what kind of piece this is');
  const row = await env.DB.prepare('UPDATE pieces SET tags = ? WHERE id = ? RETURNING *')
    .bind(JSON.stringify(tags), id).first();
  if (!row) throw new HttpError(404, 'that piece is gone');
  return Response.json(toPiece(row));
}

async function deletePiece(id, env) {
  await env.DB.batch([
    env.DB.prepare('DELETE FROM pieces WHERE id = ?').bind(id),
    env.DB.prepare('DELETE FROM photos WHERE piece_id = ?').bind(id),
  ]);
  return new Response(null, { status: 204 });
}

// Sent as the text of a data URL: the page can use it directly and the
// service has nothing to decode.
async function getPhoto(id, env) {
  const row = await env.DB.prepare('SELECT data_url FROM photos WHERE piece_id = ?').bind(id).first();
  if (!row) throw new HttpError(404, 'that photo is gone');
  return new Response(row.data_url, {
    headers: { 'Content-Type': 'text/plain', 'Cache-Control': 'private, max-age=31536000, immutable' },
  });
}

async function markWorn(request, env) {
  const { ids } = await readJson(request);
  if (!Array.isArray(ids) || !ids.length || ids.length > 10) throw new HttpError(400, 'expected pieces');
  const now = Date.now();
  await env.DB.batch(ids.map((id) => env.DB.prepare('UPDATE pieces SET last_worn = ? WHERE id = ?').bind(now, String(id))));
  return Response.json({ lastWorn: now });
}

async function addMusing(request, env) {
  const result = await publishMusing(await readJson(request, 1_000_000), env);
  if (result.error) throw new HttpError(result.status, result.error);
  return Response.json(result, { status: 201 });
}

async function route(request, env) {
  const [, resource, id, sub] = new URL(request.url).pathname.split('/');
  const action = `${request.method} /${resource}${id ? '/:id' : ''}${sub ? `/${sub}` : ''}`;

  if (action === 'POST /musings') return addMusing(request, env); // open to everyone
  if (!env.OUTFITS_PASSWORD) throw new HttpError(503, 'the password is not set up yet');
  if (action === 'POST /unlock') return unlock(request, env);
  await requireUnlocked(request, env);

  switch (action) {
    case 'GET /pieces': return listPieces(env);
    case 'POST /pieces': return addPiece(request, env);
    case 'PUT /pieces/:id': return editPiece(id, request, env);
    case 'DELETE /pieces/:id': return deletePiece(id, env);
    case 'GET /pieces/:id/photo': return getPhoto(id, env);
    case 'POST /cutout': return cutout(request, env);
    case 'POST /tag': return tag(request, env);
    case 'POST /upright': return upright(request, env);
    case 'POST /worn': return markWorn(request, env);
    default: throw new HttpError(404, 'not found');
  }
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin');
    const cors = { Vary: 'Origin' };
    if (origin && env.ALLOWED_ORIGINS.split(',').includes(origin)) {
      cors['Access-Control-Allow-Origin'] = origin;
      cors['Access-Control-Allow-Methods'] = 'GET, POST, PUT, DELETE';
      cors['Access-Control-Allow-Headers'] = 'Authorization, Content-Type';
      cors['Access-Control-Max-Age'] = '86400';
    }

    let response;
    if (request.method === 'OPTIONS') {
      response = new Response(null, { status: 204 });
    } else {
      try {
        response = await route(request, env);
      } catch (error) {
        const known = error instanceof HttpError;
        if (!known) console.error(error);
        response = Response.json(
          { error: known ? error.message : 'something went wrong' },
          { status: known ? error.status : 500 },
        );
      }
    }

    response = new Response(response.body, response);
    for (const [name, value] of Object.entries(cors)) response.headers.set(name, value);
    if (!response.headers.has('Cache-Control')) response.headers.set('Cache-Control', 'no-store');
    return response;
  },
};
