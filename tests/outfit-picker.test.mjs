import test from 'node:test';
import assert from 'node:assert/strict';
import {
  accentHues, colorScore, explain, formalityAgrees, isNeutral, pickOutfit, swapPiece,
} from '../assets/js/outfit-picker.js';

let nextId = 0;
const piece = (type, extra = {}) => ({
  id: `p${nextId++}`, name: `${type} ${nextId}`, type, formality: 'casual', colors: ['#111111'], pattern: 'solid',
  vibes: ['minimal'], warmth: 3, rainOk: true, accessoryKind: type === 'accessory' ? 'other' : 'none', lastWorn: null, ...extra,
});
const cold = { feelsLike: 46, raining: false, windy: false, sunny: false };
const mild = { feelsLike: 64, raining: false, windy: false, sunny: false };
const hot = { feelsLike: 82, raining: false, windy: false, sunny: true };
const rain = { feelsLike: 58, raining: true, windy: false, sunny: false };

const many = (run) => Array.from({ length: 200 }, run);
const types = (outfit) => outfit.pieces.map((p) => p.type).sort();
const basics = () => [piece('shirt'), piece('bottom'), piece('footwear')];

test('clothing neutrals are neutral and brights are not', () => {
  for (const color of ['#000000', '#ffffff', '#808080', '#1f2a44', '#6b4a2f', '#c8b08a', '#f4ecd8', '#5b7393']) assert.ok(isNeutral(color), color);
  for (const color of ['#c0392b', '#2ecc71', '#f1c40f', '#8e44ad', '#2a6fdb', '#7a1f2b']) assert.ok(!isNeutral(color), color);
});

test('one accent beats a clash, and three accents score nothing', () => {
  const of = (...colors) => colors.map((c) => piece('shirt', { colors: [c] }));
  assert.ok(colorScore(of('#c0392b', '#2ecc71')) < 0.5);
  assert.equal(colorScore(of('#c0392b', '#111111')), 1);
  assert.equal(colorScore(of('#c0392b', '#2ecc71', '#2a6fdb')), 0);
  assert.equal(accentHues(of('#c0392b', '#b03a2e')).length, 1);
});

test('needs a shirt, bottom and shoes, and says what is missing', () => {
  const outfit = pickOutfit([piece('shirt'), piece('bottom')], { weather: mild });
  assert.deepEqual(outfit.pieces, []);
  assert.match(outfit.notes[0], /footwear/);
  assert.deepEqual(pickOutfit([], { weather: mild }).pieces, []);
});

const layersIn = (outfit) => outfit.pieces.filter((p) => p.type === 'outerwear');
const layered = () => [...basics(), ...basics(), ...[3, 4, 4, 5].map((warmth) => piece('outerwear', { warmth }))];

test('one shirt and one outer piece on an ordinary day', () => {
  for (const weather of [cold, mild, rain, { ...mild, windy: true }]) {
    for (const outfit of many(() => pickOutfit(layered(), { weather }))) {
      assert.equal(outfit.pieces.filter((p) => p.type === 'shirt').length, 1);
      assert.equal(layersIn(outfit).length, 1);
    }
  }
});

test('nothing over the shirt when it is warm, even in rain or wind', () => {
  const warm = { ...hot, feelsLike: 70, raining: true, windy: true };
  for (const outfit of many(() => pickOutfit(layered(), { weather: warm }))) assert.equal(layersIn(outfit).length, 0);
});

test('a second layer only when it is really cold, one lighter than the other', () => {
  const freezing = { ...cold, feelsLike: 30 };
  const wardrobe = layered();
  for (const outfit of many(() => pickOutfit(wardrobe, { weather: freezing }))) {
    const layers = layersIn(outfit);
    assert.equal(layers.length, 2);
    assert.notEqual(layers[0].warmth, layers[1].warmth);
    assert.match(explain(outfit.pieces, freezing), /wear the .* under the/);
    for (const old of [layers[1], outfit.pieces[0]]) {
      const swapped = swapPiece(wardrobe, outfit.pieces, old, { weather: freezing }).pieces;
      assert.ok(!swapped.includes(old));
      assert.equal(new Set(swapped).size, outfit.pieces.length);
      assert.equal(swapped.filter((p) => p.type === 'outerwear').length, 2);
    }
  }
  assert.equal(layersIn(pickOutfit([...basics(), piece('outerwear')], { weather: freezing })).length, 1);
});

test('an accessory that does not go with the outfit is left out', () => {
  const colorful = [...basics(), piece('shirt', { colors: ['#c0392b'] })];
  const wrongVibe = piece('accessory', { vibes: ['preppy'] });
  const clashing = piece('accessory', { accessoryKind: 'bag', colors: ['#2ecc71'] });
  for (const outfit of many(() => pickOutfit([...colorful.slice(1), wrongVibe, clashing], { weather: mild }))) {
    assert.ok(outfit.pieces.every((p) => p.type !== 'accessory'));
  }
  const fitting = piece('accessory', { accessoryKind: 'watch' });
  assert.ok(pickOutfit([...basics(), wrongVibe, fitting], { weather: mild }).pieces.includes(fitting));
});

test('still dresses you without outerwear, with a note', () => {
  const outfit = pickOutfit(basics(), { weather: cold });
  assert.equal(outfit.pieces.length, 3);
  assert.match(outfit.notes[0], /outerwear/);
});

test('rain rules out shoes that rain would ruin, unless they are all you own', () => {
  const suede = piece('footwear', { rainOk: false });
  const wardrobe = [...basics(), suede];
  for (const outfit of many(() => pickOutfit(wardrobe, { weather: rain }))) assert.ok(!outfit.pieces.includes(suede));
  const only = pickOutfit([piece('shirt'), piece('bottom'), suede, piece('outerwear')], { weather: rain });
  assert.ok(only.pieces.includes(suede));
  assert.match(only.notes[0], /footwear/);
});

test('heavy pieces stay home when it is hot', () => {
  const wool = piece('shirt', { warmth: 5 });
  for (const outfit of many(() => pickOutfit([...basics(), wool], { weather: hot }))) assert.ok(!outfit.pieces.includes(wool));
});

test('light pieces stay home when it is cold, and pieces near the right warmth win', () => {
  const freezing = { ...cold, feelsLike: 38 };
  const wardrobe = ['shirt', 'bottom', 'footwear', 'outerwear'].flatMap((type) => [1, 3, 5].map((warmth) => piece(type, { warmth })));
  const warmths = (weather) => many(() => pickOutfit(wardrobe, { weather })).flatMap((o) => o.pieces.map((p) => p.warmth));
  assert.ok(Math.min(...warmths(freezing)) >= 3);
  assert.ok(Math.max(...warmths({ ...hot, feelsLike: 90 })) <= 3);
  assert.ok(warmths({ ...hot, feelsLike: 90 }).filter((w) => w === 1).length > 500);
});

test('looks never outweigh the weather', () => {
  const thin = piece('shirt', { warmth: 1, colors: ['#c0392b'], formality: 'semiformal', vibes: ['classic'] });
  const thick = piece('shirt', { warmth: 4 });
  const wardrobe = [thin, thick, piece('bottom'), piece('footwear'), piece('outerwear', { warmth: 4 })];
  for (const outfit of many(() => pickOutfit(wardrobe, { weather: cold, formality: 'semiformal', vibe: 'classic' }))) {
    assert.ok(outfit.pieces.includes(thick));
  }
});

test('a coat rain would ruin stays home if there is another', () => {
  const suede = piece('outerwear', { rainOk: false, colors: ['#c0392b'] });
  const shell = piece('outerwear', { warmth: 2 });
  for (const outfit of many(() => pickOutfit([...basics(), suede, shell], { weather: rain }))) assert.ok(outfit.pieces.includes(shell));
});

test('when nothing suits the weather, takes the closest and says so', () => {
  const shirts = [piece('shirt', { warmth: 5 }), piece('shirt', { warmth: 4 })];
  for (const outfit of many(() => pickOutfit([...shirts, piece('bottom', { warmth: 1 }), piece('footwear', { warmth: 1 })], { weather: hot }))) {
    assert.ok(outfit.pieces.includes(shirts[1]));
    assert.match(outfit.notes[0], /none of your shirts/);
  }
});

test('still dresses you when the right pieces for the weather clash', () => {
  const wardrobe = [
    piece('shirt', { warmth: 1 }), piece('shirt', { warmth: 5, formality: 'formal' }),
    piece('bottom', { warmth: 1 }), piece('footwear', { warmth: 1 }),
  ];
  const outfit = pickOutfit(wardrobe, { weather: hot });
  assert.equal(outfit.pieces[0], wardrobe[0]);
  const clash = pickOutfit([piece('shirt', { warmth: 1, formality: 'formal' }), piece('shirt', { warmth: 5 }), ...wardrobe.slice(2)], { weather: hot });
  assert.equal(clash.pieces.length, 3);
  assert.match(clash.notes[0], /closest/);
});

test('formal never meets casual, accessories included', () => {
  const wardrobe = ['casual', 'semiformal', 'formal'].flatMap((formality) =>
    ['shirt', 'bottom', 'footwear', 'outerwear', 'accessory'].map((type) => piece(type, { formality })));
  for (const outfit of many(() => pickOutfit(wardrobe, { weather: cold }))) assert.ok(formalityAgrees(outfit.pieces));
});

test('asking for a formality or vibe is honored when possible', () => {
  const wardrobe = ['casual', 'formal'].flatMap((formality) =>
    ['shirt', 'bottom', 'footwear'].map((type) => piece(type, { formality, vibes: [formality === 'formal' ? 'classic' : 'sporty'] })));
  for (const outfit of many(() => pickOutfit(wardrobe, { weather: mild, formality: 'formal' }))) {
    assert.ok(outfit.pieces.every((p) => p.formality === 'formal'));
  }
  for (const outfit of many(() => pickOutfit(wardrobe, { weather: mild, vibe: 'sporty' }))) {
    assert.ok(outfit.pieces.every((p) => p.vibes.includes('sporty')));
  }
});

test('at most two accessories, never two of a kind, and only in season', () => {
  const kinds = ['scarf', 'scarf', 'beanie', 'hat', 'sunglasses', 'umbrella', 'watch', 'bag'];
  const wardrobe = [...basics(), piece('outerwear'), ...kinds.map((accessoryKind) => piece('accessory', { accessoryKind }))];
  for (const weather of [cold, mild, hot, rain]) {
    for (const outfit of many(() => pickOutfit(wardrobe, { weather }))) {
      const worn = outfit.pieces.filter((p) => p.type === 'accessory').map((p) => p.accessoryKind);
      assert.ok(worn.length <= 2);
      assert.equal(new Set(worn).size, worn.length);
      assert.ok(!(worn.includes('hat') && worn.includes('beanie')));
      if (weather !== cold) assert.ok(!worn.includes('scarf') && !worn.includes('beanie'));
      if (weather !== rain) assert.ok(!worn.includes('umbrella'));
      if (weather !== hot) assert.ok(!worn.includes('sunglasses'));
    }
  }
});

test('pieces worn yesterday give way to equal ones', () => {
  const now = Date.now();
  const worn = piece('shirt', { lastWorn: now - 24 * 60 * 60 * 1000 });
  const wardrobe = [...basics(), worn];
  const times = many(() => pickOutfit(wardrobe, { weather: mild, now })).filter((o) => o.pieces.includes(worn)).length;
  assert.ok(times < 80, `worn again ${times} of 200 times`);
});

test('pressing select again gives variety', () => {
  const wardrobe = [...basics(), ...basics(), ...basics()];
  const seen = new Set(many(() => pickOutfit(wardrobe, { weather: mild }).pieces.map((p) => p.id).join()));
  assert.ok(seen.size >= 5);
});

test('swapping changes one piece and keeps the rest', () => {
  const wardrobe = [...basics(), ...basics(), piece('accessory', { accessoryKind: 'watch' }), piece('accessory', { accessoryKind: 'bag' }), piece('accessory', { accessoryKind: 'belt' })];
  for (const type of ['shirt', 'bottom', 'footwear', 'accessory']) {
    const { pieces } = pickOutfit(wardrobe, { weather: mild });
    const old = pieces.find((p) => p.type === type);
    const swapped = swapPiece(wardrobe, pieces, old, { weather: mild }).pieces;
    assert.equal(swapped.length, pieces.length);
    assert.ok(!swapped.includes(old));
    assert.equal(swapped.filter((p) => pieces.includes(p)).length, pieces.length - 1);
    assert.equal(new Set(swapped).size, swapped.length);
  }
  const single = basics();
  const result = swapPiece(single, single, single[0], { weather: mild });
  assert.deepEqual(result.pieces, single);
  assert.match(result.notes[0], /no other shirts/);
});

test('says when it is snowing', () => {
  const pieces = [...basics(), piece('outerwear', { name: 'parka' })];
  assert.match(explain(pieces, { ...cold, raining: true, snowing: true }), /^it's snowing, so take the parka/);
});

test('works without weather, and explains itself', () => {
  const outfit = pickOutfit(basics(), { weather: null });
  assert.equal(outfit.pieces.length, 3);
  assert.equal(explain(outfit.pieces, null), 'the colors are all neutral; everything is minimal.');
  assert.match(explain(outfit.pieces, hot), /no jacket needed/);
});

test('a large wardrobe is still quick', () => {
  const wardrobe = Array.from({ length: 600 }, (_, i) => piece(['shirt', 'bottom', 'footwear', 'outerwear', 'accessory'][i % 5]));
  const start = performance.now();
  pickOutfit(wardrobe, { weather: cold });
  assert.ok(performance.now() - start < 1000);
});
