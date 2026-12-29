import assert from 'node:assert/strict';
import test from 'node:test';
import { cleanTags } from '../worker/src/tags.js';

const turnOf = (turn) => cleanTags({ type: 'footwear', turn }).turn;

test('a turn is kept as whole degrees within one circle', () => {
  assert.equal(turnOf(0), 0);
  assert.equal(turnOf(229.6), 230);
  assert.equal(turnOf(-20), 340);
  assert.equal(turnOf(360), 0);
});

test('keeps a picture changed by hand, and nothing that is not one', () => {
  const drawing = { image: 'data:image/png;base64,iVBORw0KGgo=', box: [0, 4, 300, 420] };
  const kept = (value) => cleanTags({ type: 'shirt', drawing: value }).drawing;
  assert.deepEqual(kept({ ...drawing, extra: 1 }), drawing);
  for (const odd of [undefined, null, 'x', { image: drawing.image }, { ...drawing, box: [0, 0, -1, 2] },
    { ...drawing, image: 'https://example.com/a.png' }, { ...drawing, image: `${drawing.image.slice(0, -1)}${'A'.repeat(50_000)}` }]) assert.equal(kept(odd), null);
});

test('a missing or odd turn means nobody has worked it out yet', () => {
  for (const turn of [undefined, null, '90', NaN, Infinity]) assert.equal(turnOf(turn), null);
});
