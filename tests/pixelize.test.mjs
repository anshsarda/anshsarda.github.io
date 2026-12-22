import test from 'node:test';
import assert from 'node:assert/strict';
import { mainColors, pixelize } from '../assets/js/pixelize.js';

function photo(width, height, color) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data.set(color(x, y), (y * width + x) * 4);
  return { data, width, height };
}
const pixel = ({ data, width }, x, y) => [...data.slice((y * width + x) * 4, (y * width + x) * 4 + 4)];

test('shrinks to the grid and keeps the shape', () => {
  const tall = pixelize(photo(300, 600, () => [200, 30, 30, 255]));
  assert.deepEqual([tall.width, tall.height], [37, 74]);
  const wide = pixelize(photo(600, 300, () => [200, 30, 30, 255]));
  assert.deepEqual([wide.width, wide.height], [58, 29]);
  const tiny = pixelize(photo(10, 20, () => [200, 30, 30, 255]));
  assert.deepEqual([tiny.width, tiny.height], [10, 20]);
});

test('a plain color stays that color', () => {
  for (const color of [[200, 30, 30, 255], [0, 0, 0, 255], [255, 255, 255, 255], [31, 42, 68, 255]]) {
    const [r, g, b, a] = pixel(pixelize(photo(200, 200, () => color)), 20, 20);
    assert.ok(Math.abs(r - color[0]) < 3 && Math.abs(g - color[1]) < 3 && Math.abs(b - color[2]) < 3 && a === 255, `${color} became ${[r, g, b]}`);
  }
});

test('edges are hard, and what was cut away stays clear', () => {
  const result = pixelize(photo(400, 400, (x, y) => (Math.hypot(x - 200, y - 200) < 150 ? [40, 90, 60, 255] : [255, 255, 255, 0])));
  const alphas = new Set(result.data.filter((_, i) => i % 4 === 3));
  assert.deepEqual([...alphas].sort((a, b) => a - b), [0, 255]);
  assert.equal(pixel(result, 0, 0)[3], 0);
  // The hidden white must not bleed into the edge.
  for (let i = 0; i < result.data.length; i += 4) if (result.data[i + 3]) assert.ok(result.data[i] < 60);
});

test('uses a few flat colors, and a small bright detail survives', () => {
  const busy = photo(580, 740, (x, y) => (x > 270 && x < 300 && y > 200 && y < 230 ? [230, 30, 30, 255] : [40 + (x % 60), 60 + (y % 60), 120, 255]));
  const { data } = pixelize(busy);
  const colors = new Set();
  let red = 0;
  for (let i = 0; i < data.length; i += 4) {
    colors.add(data.slice(i, i + 3).join());
    if (data[i] > 200 && data[i + 1] < 80) red++;
  }
  assert.ok(colors.size <= 14);
  assert.ok(red >= 4);
});

test('an empty photo gives an empty picture', () => {
  assert.ok(pixelize(photo(50, 50, () => [0, 0, 0, 0])).data.every((value) => value === 0));
});

test('main colors: the largest first, ignoring shadows and specks', () => {
  const near = (hex, color) => [1, 3, 5].every((at, i) => Math.abs(parseInt(hex.slice(at, at + 2), 16) - color[i]) < 30);
  const stripes = mainColors(photo(300, 300, (x) => (x < 200 ? [30, 60, 140, 255] : [240, 240, 235, 255])));
  assert.equal(stripes.length, 2);
  assert.ok(near(stripes[0], [30, 60, 140]) && near(stripes[1], [240, 240, 235]), stripes.join());
  const folds = mainColors(photo(300, 300, (x, y) => (x < 9 && y < 9 ? [255, 0, 0, 255] : [120 + (x % 60), 30, 40, 255])));
  assert.equal(folds.length, 1);
  assert.deepEqual(mainColors(photo(50, 50, () => [0, 0, 0, 0])), []);
});
