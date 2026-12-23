import assert from 'node:assert/strict';
import { test } from 'node:test';
import { drawBack, drawCard, HEIGHT, WIDTH } from '../assets/js/tarot-art.js';
import { CARDS, shuffle, together } from '../assets/js/tarot-cards.js';

test('every card draws at full size, in real colors, unlike the others', () => {
  const seen = new Set();
  for (const rows of [...CARDS.map((_, i) => drawCard(i)), drawBack()]) {
    assert.equal(rows.length, HEIGHT);
    for (const row of rows) {
      assert.equal(row.length, WIDTH);
      for (const color of row) assert.ok(color === null || /^#[0-9a-f]{6}$/.test(color), `${color}`);
    }
    seen.add(JSON.stringify(rows));
  }
  assert.equal(seen.size, 23);
});

test('the back is the same upside down', () => {
  const back = drawBack();
  assert.deepEqual(back.map((row) => [...row].reverse()).reverse(), back);
});

test('a shuffle keeps all 22 cards', () => {
  assert.deepEqual(shuffle().map((card) => card.number).sort((a, b) => a - b), CARDS.map((_, i) => i));
});

test('any three cards make a whole reading', () => {
  for (let i = 0; i < 300; i++) assert.doesNotMatch(together(shuffle().slice(0, 3)), /undefined|false|null/);
});
