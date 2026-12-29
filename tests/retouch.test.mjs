import assert from 'node:assert/strict';
import test from 'node:test';
import {
  boxBetween, bounds, copy, edge, erase,
} from '../assets/js/retouch.js';

const full = (width, height) => ({ data: new Uint8ClampedArray(width * height * 4).fill(255), width, height });
const left = ({ data }) => data.filter((_, i) => i % 4 === 3).reduce((sum, alpha) => sum + alpha / 255, 0);

test('erasing takes the pixel touched and nothing else', () => {
  const picture = full(5, 4);
  const before = copy(picture);
  erase(picture, [2, 1], [2, 1], 1);
  assert.equal(left(picture), 19);
  assert.equal(picture.data[(1 * 5 + 2) * 4 + 3], 0);
  assert.equal(left(before), 20);
});

test('a quick stroke leaves no gaps, and a wide brush stops at the edges', () => {
  const picture = full(10, 10);
  erase(picture, [0, 0], [9, 9], 1);
  assert.equal(left(picture), 90);
  erase(picture, [0, 9], [0, 9], 3);
  assert.equal(left(picture), 86);
});

test('finds the box around what is left', () => {
  const picture = full(6, 5);
  erase(picture, [0, 0], [5, 0], 1);
  erase(picture, [0, 0], [0, 4], 1);
  assert.deepEqual(bounds(picture), [1, 1, 5, 4]);
  assert.deepEqual(bounds(picture, [0, 0, 3, 3]), [1, 1, 2, 2]);
  assert.equal(bounds(picture, [0, 0, 6, 1]), null);
});

test('a box can be dragged from any corner', () => {
  assert.deepEqual(boxBetween([4, 1], [2, 5]), [2, 1, 3, 5]);
});

test('pixels cover the whole photo between them', () => {
  assert.equal(edge(0, 58, 431), 0);
  assert.equal(edge(58, 58, 431), 431);
});
