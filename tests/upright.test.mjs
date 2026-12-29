import test from 'node:test';
import assert from 'node:assert/strict';
import { tilt, turnsAround, turnsToTry } from '../assets/js/upright.js';
import { cleanTags } from '../worker/src/tags.js';

// A 200 by 80 slab turned by some degrees clockwise, with nothing around it.
function slab(degrees, inside = (x, y) => Math.abs(x) < 100 && Math.abs(y) < 40) {
  const size = 300;
  const data = new Uint8ClampedArray(size * size * 4);
  const angle = (degrees * Math.PI) / 180;
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      const [x, y] = [column - size / 2, row - size / 2];
      if (inside(x * Math.cos(angle) + y * Math.sin(angle), -x * Math.sin(angle) + y * Math.cos(angle))) data[(row * size + column) * 4 + 3] = 255;
    }
  }
  return { data, width: size, height: size };
}

test('a crooked piece is levelled by turning it back', () => {
  for (const degrees of [-30, -12, 8, 25, 40]) assert.ok(Math.abs(tilt(slab(degrees)) + degrees) <= 1, `${degrees}: ${tilt(slab(degrees))}`);
  assert.ok(Math.abs(tilt(slab(70)) - 20) <= 1);
});

test('square, round and empty pieces are left alone', () => {
  assert.equal(tilt(slab(0)), 0);
  assert.equal(tilt(slab(90)), 0);
  assert.equal(tilt(slab(20, (x, y) => Math.hypot(x, y) < 90)), 0);
  assert.equal(tilt(slab(0, () => false)), 0);
});

test('tries every quarter turn, levelled too when crooked', () => {
  assert.deepEqual(turnsToTry(0), [0, 90, 180, 270]);
  assert.deepEqual(turnsToTry(-20), [0, 90, 180, 270, 340, 70, 160, 250]);
  assert.deepEqual(turnsAround(0), [324, 336, 348, 0, 12, 24, 36]);
});

test('the service keeps a turn, and knows when there is none', () => {
  const turn = (value) => cleanTags({ type: 'shirt', turn: value }).turn;
  assert.deepEqual([0, 90, -20, 450, undefined, null, '90', NaN].map(turn), [0, 90, 340, 90, null, null, null, null]);
});
