import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { calculateBill } from '../frontend/shared/bill.js';
import { cleanHome, isValid } from '../frontend/shared/home.js';

const tariff = JSON.parse(readFileSync(new URL('../frontend/data/tariff.json', import.meta.url)));

test('upper unprotected slabs reprice every unit and scale fixed charges with load', () => {
  for (const [units, rate, fixed] of [
    [400, 36.46, 400], [401, 38.95, 500], [500, 38.95, 500], [501, 40.22, 675],
    [600, 40.22, 675], [601, 41.85, 675], [700, 41.85, 675], [701, 47.20, 675],
  ]) {
    const { lines } = calculateBill({ units, kw: 2.5, phase: 'single', history: 'protected' }, tariff);
    assert.equal(lines.energy, units * rate);
    assert.equal(lines.fixed, 2.5 * fixed);
    assert.ok(Math.abs(lines.duty - units * (rate + 4.0548) * 0.015) < 1e-8);
  }
});

test('lifeline minimum tops up energy until usage covers the minimum', () => {
  for (const [units, expected] of [[18, 75], [19, 75.05]]) {
    const { lines } = calculateBill({ units, kw: 1, phase: 'single', history: 'lifeline' }, tariff);
    assert.equal(lines.energy + lines.minimum, expected);
    assert.equal(lines.duty, 0);
  }
});

test('saved appliances retain valid zero hours and reject invalid siblings', () => {
  const item = { id: 'fan', watts: 80, count: 1, hours: 0 };
  const items = [item, ...[{ hours: 25 }, { count: 1.5 }, { watts: '80' }, { watts: Infinity }]
    .map(change => ({ ...item, ...change }))];
  assert.deepEqual(cleanHome({ items }, ['fan']).items, [item]);
  for (const kw of [0, 50.1, NaN, Infinity]) assert.equal(isValid('kw', kw), false);
});
