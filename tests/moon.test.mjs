import assert from 'node:assert/strict';
import { test } from 'node:test';
import { drawMoon, phase } from '../assets/js/moon.js';

// Times from published almanacs. The average month drifts from the real one by
// up to about 14 hours, too little to see at this size.
const near = (part, wanted) => {
  const off = Math.abs(part - wanted);
  assert.ok(Math.min(off, 1 - off) < 0.025, `${part} is not close to ${wanted}`);
};

test('new and full moons fall where they should', () => {
  near(phase(new Date('2024-04-08T18:21Z')), 0); // the total solar eclipse
  near(phase(new Date('2026-08-12T17:37Z')), 0); // and the next one
  near(phase(new Date('2025-03-14T06:55Z')), 0.5); // a total lunar eclipse
  near(phase(new Date('2026-03-03T11:38Z')), 0.5); // and another
});

test('a waxing moon is lit from the right and a waning one from the left', () => {
  const lit = (part, side) => drawMoon(10, part).reduce((sum, row) => sum
    + row.filter((step, x) => step > 0 && (side === 'left' ? x < 10 : x > 10)).length, 0);
  assert.equal(lit(0.25, 'left'), 0);
  assert.ok(lit(0.25, 'right') > 100);
  assert.equal(lit(0.75, 'right'), 0);
  assert.ok(lit(0.75, 'left') > 100);
  assert.equal(lit(0, 'left') + lit(0, 'right'), 0);
});
