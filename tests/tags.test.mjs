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

test('a missing or odd turn means nobody has worked it out yet', () => {
  for (const turn of [undefined, null, '90', NaN, Infinity]) assert.equal(turnOf(turn), null);
});
