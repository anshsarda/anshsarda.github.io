// Chooses outfits from the wardrobe. No page or network code in here, so the
// rules can be tested on their own: node --test tests/*.mjs

export const TYPES = ['shirt', 'outerwear', 'bottom', 'accessory', 'footwear'];
export const FORMALITIES = ['casual', 'semiformal', 'formal'];
export const PATTERNS = ['solid', 'subtle', 'bold'];
export const VIBES = ['minimal', 'classic', 'preppy', 'streetwear', 'sporty', 'workwear', 'edgy', 'bohemian'];
export const ACCESSORY_KINDS = ['hat', 'beanie', 'scarf', 'gloves', 'sunglasses', 'umbrella', 'belt', 'tie', 'bag', 'jewelry', 'watch', 'other'];

const DAY = 24 * 60 * 60 * 1000;
const MAX_ACCESSORIES = 2;
const PER_SLOT = 24; // pieces considered per slot, to keep a big wardrobe instant
const MILD = { feelsLike: 62, raining: false, snowing: false, windy: false, sunny: false };

const average = (list) => list.reduce((sum, x) => sum + x, 0) / list.length;
const clamp = (x, low, high) => Math.min(high, Math.max(low, x));

/* color */

function toHsl(color) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (!d) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h * 60, s, l };
}

// Black, white and grey, plus the colors clothes treat as neutral:
// navy, washed denim, brown, tan and cream.
export function isNeutral(color) {
  const { h, s, l } = toHsl(color);
  if (s < 0.16 || l < 0.12 || l > 0.92) return true;
  if (h >= 200 && h <= 250 && (l < 0.3 || s < 0.42)) return true;
  return h >= 15 && h <= 55 && (s < 0.5 || l < 0.28 || l > 0.85);
}

const hueGap = (a, b) => {
  const gap = Math.abs(a - b) % 360;
  return gap > 180 ? 360 - gap : gap;
};

// The distinct non-neutral hues in an outfit, judged by each piece's main color.
export function accentHues(pieces) {
  const hues = [];
  for (const { colors } of pieces) {
    if (isNeutral(colors[0])) continue;
    const { h } = toHsl(colors[0]);
    if (!hues.some((other) => hueGap(h, other) < 25)) hues.push(h);
  }
  return hues;
}

export function colorScore(pieces) {
  const hues = accentHues(pieces);
  if (hues.length === 0) return 0.8;
  if (hues.length === 1) return 1;
  if (hues.length > 2) return 0;
  const gap = hueGap(hues[0], hues[1]);
  if (gap <= 60) return 0.85;
  return gap >= 145 ? 0.8 : 0.2;
}

/* rules every outfit follows */

const level = (piece) => FORMALITIES.indexOf(piece.formality);

export function formalityAgrees(pieces) {
  const levels = pieces.map(level);
  return Math.max(...levels) - Math.min(...levels) <= 1;
}

const WARM = 68; // from here up nothing goes over the shirt, whatever the sky does
const REALLY_COLD = 40; // below this a second layer may

export const needsOuterwear = (weather) => weather.feelsLike < WARM;

// 5 at 40°F and below, down to 1 at 80°F and above.
const idealWarmth = (feelsLike) => clamp(5 - (feelsLike - 40) / 10, 1, 5);

// How wrong a piece is for the weather: 0 is fine, and more is worse. Being a
// little underdressed is easier to live with, since layers add up.
function misfit(piece, { feelsLike, raining }) {
  if (piece.type === 'accessory') return 0; // these have rules of their own
  const gap = piece.warmth - idealWarmth(feelsLike);
  const tooWarm = piece.type === 'shirt' || piece.type === 'outerwear' ? 1.5 : 2;
  const ruined = raining && !piece.rainOk && (piece.type === 'footwear' || piece.type === 'outerwear');
  return Math.max(0, gap - tooWarm, -gap - 2) + (ruined ? 2 : 0);
}

// Everything that suits the weather or, failing that, whatever comes closest.
function bestSuited(pieces, weather) {
  const least = Math.min(...pieces.map((piece) => misfit(piece, weather)));
  return { least, suited: pieces.filter((piece) => misfit(piece, weather) <= least) };
}

/* scoring */

function vibeScore(pieces) {
  const counts = {};
  for (const piece of pieces) for (const vibe of piece.vibes) counts[vibe] = (counts[vibe] || 0) + 1;
  return Math.max(0, ...Object.values(counts)) / pieces.length;
}

export function sharedVibe(pieces) {
  return VIBES.find((vibe) => pieces.every((piece) => piece.vibes.includes(vibe)));
}

function wornRecently(piece, now) {
  return piece.lastWorn ? clamp(1 - (now - piece.lastWorn) / (7 * DAY), 0, 1) : 0;
}

function score(pieces, { weather, formality, vibe, now }) {
  const loud = pieces.filter((piece) => piece.pattern === 'bold').length;
  // Warmth is about the clothes, so accessories don't count towards it.
  const clothes = pieces.filter((piece) => piece.type !== 'accessory');
  const ideal = idealWarmth(weather.feelsLike);
  let total = 3 * colorScore(pieces) + 2 * vibeScore(pieces);
  total -= 1.5 * Math.max(0, loud - 1);
  total -= 1.5 * average(clothes.map((piece) => Math.abs(piece.warmth - ideal)));
  total -= 3 * average(clothes.map((piece) => misfit(piece, weather)));
  total -= 2 * average(pieces.map((piece) => wornRecently(piece, now)));
  total -= 0.5 * (new Set(pieces.map(level)).size - 1);
  if (formality) total += 3 * average(pieces.map((piece) => (piece.formality === formality ? 1 : 0)));
  if (vibe) total += 3 * average(pieces.map((piece) => (piece.vibes.includes(vibe) ? 1 : 0)));
  return total;
}

function shuffle(list, random) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Usually the best, sometimes one of the close runners-up.
function pickNearBest(ranked, random) {
  const best = ranked[0].score;
  const close = ranked.slice(0, 8).filter((option) => best - option.score < 1);
  const weights = close.map((option) => Math.exp(-2 * (best - option.score)));
  let at = random() * weights.reduce((sum, w) => sum + w, 0);
  return close.find((_, i) => (at -= weights[i]) <= 0) || close[0];
}

/* a second layer */

// One goes under the other, so they can't be equally heavy.
function layerOptions(outfit, outerwear, context) {
  const worn = outfit.find((piece) => piece.type === 'outerwear');
  if (!worn) return [];
  return outerwear
    .filter((piece) => piece.warmth !== worn.warmth && formalityAgrees([...outfit, piece]))
    .map((piece) => ({ piece, score: score([...outfit, piece], context) }))
    .sort((a, b) => b.score - a.score);
}

/* accessories */

const WEATHER_ACCESSORIES = {
  umbrella: (weather) => weather.raining,
  scarf: (weather) => weather.feelsLike < 52,
  beanie: (weather) => weather.feelsLike < 48,
  gloves: (weather) => weather.feelsLike < 42,
  sunglasses: (weather) => weather.sunny,
};

// Shares the outfit's main vibe, if it has one, and doesn't clash with its colors.
const goesWith = (outfit, piece) => vibeScore([...outfit, piece]) >= vibeScore(outfit)
  && colorScore([...outfit, piece]) >= colorScore(outfit);

function accessoryOptions(outfit, accessories, context) {
  const taken = new Set(outfit.map((piece) => piece.accessoryKind));
  if (taken.has('hat')) taken.add('beanie');
  if (taken.has('beanie')) taken.add('hat');
  const before = score(outfit, context);

  return accessories
    .filter((piece) => {
      if (taken.has(piece.accessoryKind) || !formalityAgrees([...outfit, piece]) || !goesWith(outfit, piece)) return false;
      if (piece.accessoryKind === 'tie') return outfit.every((other) => other.type === 'accessory' || level(other) >= 1);
      const wanted = WEATHER_ACCESSORIES[piece.accessoryKind];
      return !wanted || wanted(context.weather);
    })
    .map((piece) => {
      const useful = piece.accessoryKind in WEATHER_ACCESSORIES ? 2 : 0;
      return { piece, score: useful + score([...outfit, piece], context) - before };
    })
    .sort((a, b) => b.score - a.score);
}

function addAccessories(outfit, accessories, context, random) {
  const result = [...outfit];
  let room = MAX_ACCESSORIES - result.filter((piece) => piece.type === 'accessory').length;
  while (room-- > 0) {
    const options = accessoryOptions(result, accessories, context).filter((option) => option.score > -0.4);
    if (!options.length) break;
    result.push(pickNearBest(options, random).piece);
  }
  return result;
}

/* choosing */

const PLURAL = { shirt: 'shirts', bottom: 'bottoms', outerwear: 'outerwear', footwear: 'footwear' };

// options:
//   weather   { feelsLike, raining, snowing, windy, sunny }, or null if unknown
//   formality, vibe   optional wishes
//   keep      pieces that must stay (used when swapping one piece)
//   avoid     ids not to use
//   onlySlots    leave out a second layer and new accessories
//   anyWeather   ignore the weather when narrowing down, though it still counts
// Returns { pieces, notes }. pieces is empty when no outfit can be made.
export function pickOutfit(wardrobe, options = {}) {
  const { formality, vibe, keep = [], avoid = [], random = Math.random, now = Date.now() } = options;
  const weather = options.weather || MILD;
  const context = { weather, formality, vibe, now };
  const kept = new Map(keep.map((piece) => [piece.type, piece]));
  const usable = wardrobe.filter((piece) => !avoid.includes(piece.id));
  const notes = [];

  const slots = ['shirt', 'bottom', 'footwear'];
  if (needsOuterwear(weather) || kept.has('outerwear')) slots.push('outerwear');

  const candidates = [];
  for (const slot of slots) {
    if (kept.has(slot)) {
      candidates.push([kept.get(slot)]);
      continue;
    }
    const owned = usable.filter((piece) => piece.type === slot);
    if (!owned.length) {
      notes.push(`you have no ${avoid.length ? 'other ' : ''}${PLURAL[slot]} to choose from`);
      if (slot !== 'outerwear') return { pieces: [], notes };
      continue;
    }
    const { least, suited } = options.anyWeather ? { least: 0, suited: owned } : bestSuited(owned, weather);
    if (least > 0) notes.push(`none of your ${PLURAL[slot]} really suit this weather`);
    // Pieces matching the wishes come first, so the cap never drops them all.
    const wish = (piece) => (piece.formality === formality ? 1 : 0) + (piece.vibes.includes(vibe) ? 1 : 0);
    candidates.push(
      shuffle(suited, random).sort((a, b) => wish(b) - wish(a)).slice(0, PER_SLOT),
    );
  }

  let partial = [[]];
  let ranked = [];
  candidates.forEach((slotPieces, i) => {
    const next = [];
    for (const outfit of partial) {
      for (const piece of slotPieces) {
        const extended = [...outfit, piece];
        if (formalityAgrees(extended)) next.push({ pieces: extended, score: score(extended, context) });
      }
    }
    next.sort((a, b) => b.score - a.score);
    ranked = next;
    // Enough of the best so far that a good match later isn't lost.
    partial = (i < candidates.length - 1 ? next.slice(0, 600) : next).map((option) => option.pieces);
  });
  if (!ranked.length && !options.anyWeather) {
    // The pieces that suit the weather clash in formality, so look at everything.
    const result = pickOutfit(wardrobe, { ...options, anyWeather: true });
    if (result.pieces.length) result.notes.unshift('your pieces for this weather don\'t go together, so this is the closest');
    return result;
  }
  if (!ranked.length) {
    return { pieces: [], notes: ['nothing you own goes together at the same formality yet'] };
  }

  const keptAccessories = keep.filter((piece) => piece.type === 'accessory');
  const base = [...pickNearBest(ranked, random).pieces, ...keptAccessories];
  if (weather.feelsLike < REALLY_COLD && !options.onlySlots) {
    const layers = layerOptions(base, usable.filter((piece) => piece.type === 'outerwear' && !base.includes(piece)), context);
    if (layers.length) base.push(pickNearBest(layers, random).piece);
  }
  const accessories = usable.filter((piece) => piece.type === 'accessory' && !keptAccessories.includes(piece));
  const pieces = options.onlySlots ? base : addAccessories(base, accessories, context, random);

  if (formality && !pieces.some((piece) => piece.formality === formality)) notes.push(`nothing ${formality} fit`);
  if (vibe && !pieces.some((piece) => piece.vibes.includes(vibe))) notes.push(`nothing ${vibe} fit`);
  return { pieces, notes };
}

// Replaces one piece and keeps the rest.
export function swapPiece(wardrobe, outfit, piece, options = {}) {
  const rest = outfit.filter((other) => other !== piece);
  const avoid = [...(options.avoid || []), piece.id];
  const isLayer = piece.type === 'outerwear' && rest.some((other) => other.type === 'outerwear');
  if (piece.type === 'accessory' || isLayer) {
    const { random = Math.random, now = Date.now() } = options;
    const context = { ...options, weather: options.weather || MILD, now };
    const others = wardrobe.filter((other) => other.type === piece.type && !avoid.includes(other.id) && !rest.includes(other));
    const found = (isLayer ? layerOptions : accessoryOptions)(rest, others, context);
    if (!found.length) return { pieces: outfit, notes: [`no other ${isLayer ? 'layer' : 'accessory'} suits this outfit`] };
    return { pieces: outfit.map((other) => (other === piece ? pickNearBest(found, random).piece : other)), notes: [] };
  }
  const result = pickOutfit(wardrobe, { ...options, keep: rest, avoid, onlySlots: true });
  const replacement = result.pieces.find((other) => other.type === piece.type);
  if (!replacement) return { pieces: outfit, notes: result.notes };
  return { pieces: outfit.map((other) => (other === piece ? replacement : other)), notes: result.notes };
}

// One line on why these pieces were chosen.
export function explain(pieces, weather) {
  const parts = [];
  if (weather) {
    const [coat, under] = pieces.filter((piece) => piece.type === 'outerwear').sort((a, b) => b.warmth - a.warmth);
    const take = under ? `wear the ${under.name} under the ${coat.name}` : `take the ${coat?.name}`;
    const feels = `it feels like ${Math.round(weather.feelsLike)}°`;
    if (coat && weather.raining) parts.push(`it's ${weather.snowing ? 'snowing' : 'raining'}, so ${take}`);
    else if (coat && weather.windy && weather.feelsLike >= 60) parts.push(`it's windy, so ${take}`);
    else if (coat && needsOuterwear(weather)) parts.push(`${feels}, so ${take}`);
    else if (!coat && !needsOuterwear(weather)) parts.push(`${feels}, so no jacket needed`);
  }
  const accents = pieces.filter((piece) => !isNeutral(piece.colors[0]));
  const hues = accentHues(pieces).length;
  if (hues === 0) parts.push('the colors are all neutral');
  else if (hues === 1 && accents.length === 1) parts.push(`the ${accents[0].name} stands out against neutrals`);
  else if (hues === 1) parts.push('one color ties it together');
  else if (hues === 2 && colorScore(pieces) >= 0.8) parts.push('the two main colors complement each other');
  const vibe = sharedVibe(pieces);
  if (vibe) parts.push(`everything is ${vibe}`);
  const line = parts.join('; ');
  return line ? `${line}.` : '';
}
