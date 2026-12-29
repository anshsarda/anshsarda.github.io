import {
  ACCESSORY_KINDS, FORMALITIES, PATTERNS, TYPES, VIBES,
} from '../../assets/js/outfit-picker.js';

// Degrees clockwise, or null while nobody has worked out which way is up.
const cleanTurn = (turn) => (typeof turn === 'number' && Number.isFinite(turn) ? ((Math.round(turn) % 360) + 360) % 360 : null);

// The picture as changed by hand, and the part of the photo it was drawn from.
function cleanDrawing(drawing) {
  const { image, box } = drawing || {};
  if (typeof image !== 'string' || image.length > MAX_DRAWING || !PNG.test(image)) return null;
  if (!Array.isArray(box) || box.length !== 4 || !box.every((n) => Number.isInteger(n) && n >= 0 && n < 5000)) return null;
  return { image, box };
}

const MAX_DRAWING = 40_000;
const PNG = /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/;
const HEX = /^#[0-9a-f]{6}$/i;

const oneOf = (list, value, fallback) => (list.includes(value) ? value : fallback);

// Turns anything into a complete, valid set of tags, or null if it has no type.
export function cleanTags(raw) {
  if (!raw || typeof raw !== 'object' || !TYPES.includes(raw.type)) return null;

  const colors = (Array.isArray(raw.colors) ? raw.colors : [])
    .filter((c) => typeof c === 'string' && HEX.test(c))
    .slice(0, 3)
    .map((c) => c.toLowerCase());
  const vibes = (Array.isArray(raw.vibes) ? raw.vibes : []).filter((v) => VIBES.includes(v));
  const warmth = Math.round(Number(raw.warmth));

  return {
    name: String(raw.name || raw.type).trim().slice(0, 60),
    type: raw.type,
    formality: oneOf(FORMALITIES, raw.formality, 'casual'),
    colors: colors.length ? colors : ['#808080'],
    pattern: oneOf(PATTERNS, raw.pattern, 'solid'),
    vibes: [...new Set(vibes)].slice(0, 3),
    warmth: warmth >= 1 && warmth <= 5 ? warmth : 3,
    rainOk: raw.rainOk === true,
    turn: cleanTurn(raw.turn),
    drawing: cleanDrawing(raw.drawing),
    accessoryKind: raw.type === 'accessory' ? oneOf(ACCESSORY_KINDS, raw.accessoryKind, 'other') : 'none',
  };
}

export const TAG_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['name', 'type', 'formality', 'colors', 'pattern', 'vibes', 'warmth', 'rainOk', 'accessoryKind'],
  properties: {
    name: { type: 'string', description: 'Two to four plain lowercase words, such as "navy oxford shirt".' },
    type: { type: 'string', enum: TYPES },
    formality: { type: 'string', enum: FORMALITIES },
    colors: {
      type: 'array',
      items: { type: 'string' },
      description: 'One to three hex colors such as #1f2a44, the one covering the most fabric first.',
    },
    pattern: {
      type: 'string',
      enum: PATTERNS,
      description: 'subtle for fine stripes, small checks and texture; bold for large graphics, loud prints and strong plaids.',
    },
    vibes: { type: 'array', items: { type: 'string', enum: VIBES }, description: 'One to three that fit best.' },
    warmth: { type: 'integer', enum: [1, 2, 3, 4, 5], description: '1 is for hot days, 3 for mild days, 5 for freezing days.' },
    rainOk: { type: 'boolean', description: 'Whether rain would leave it unharmed. False for suede, canvas and silk.' },
    accessoryKind: { type: 'string', enum: ['none', ...ACCESSORY_KINDS], description: 'none unless type is accessory.' },
  },
};

export const TAG_PROMPT = `Describe the one main piece of clothing in this photo for a wardrobe catalogue.
Ignore the background, hangers and anyone wearing it. Judge colors as they would look in neutral daylight.
Shirts are worn on their own: t-shirts, button-ups, polos, tanks and blouses.
Outerwear goes over a shirt: sweaters, hoodies, cardigans, vests, blazers, jackets and coats.
Formality: casual is everyday wear, semiformal suits a nice dinner or an office, formal belongs with a suit.`;

export const UPRIGHT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['choice'],
  properties: { choice: { type: 'integer', enum: [1, 2, 3, 4, 5, 6, 7, 8], description: 'The number above the best picture.' } },
};

export const UPRIGHT_PROMPT = `This sheet shows one piece of clothing turned different ways, with a number above each.
Which one sits upright and level, the way a shop catalogue would show it?
Shirts, coats and dresses: collar up, hem down. Trousers, shorts and skirts: waistband up. Hats: crown up.
Shoes seen from the side: soles down and flat, as if standing on the ground. Shoes seen from above or below: toes up.
Bags: handles up. Anything else: the way it is worn or held.
If two are close, choose the one that is most level.`;
