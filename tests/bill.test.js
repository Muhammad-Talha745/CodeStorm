import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { calculateBill, classify, homeUnits, isOutOfDate, karachiToday, roundUnits, rupees } from '../frontend/shared/bill.js';
import { cleanHome, emptyHome } from '../frontend/shared/home.js';

const read = (name) => JSON.parse(readFileSync(new URL(`../frontend/data/${name}.json`, import.meta.url)));
const tariff = read('tariff');
const appliances = read('appliances');
const total = (units, history, kw = 2) =>
  Number(calculateBill({ units, kw, history, phase: 'single' }, tariff).total.toFixed(2));

test('bill totals match the figures in TEAM_NOTES.md', () => {
  const cases = {
    none: [[100, 4203.42], [101, 5080.63], [200, 9366.67], [201, 10536.65], [300, 15319.51], [301, 16697.13], [320, 17691.51]],
    protected: [[100, 2270.76], [101, 2527.71], [200, 4601.35], [201, 10536.65]],
  };
  for (const [history, rows] of Object.entries(cases)) {
    for (const [units, want] of rows) assert.equal(total(units, history), want, `${history} ${units}`);
  }
  for (const [units, want] of [[20, 93.22], [21, 99.35], [50, 236.55], [51, 472.78], [100, 927.02]]) {
    assert.equal(total(units, 'lifeline', 1), want, `lifeline ${units}`);
  }
});

test('the main example: one unit from 200 to 201', () => {
  assert.equal(rupees(total(201, 'protected') - total(200, 'protected')), 'Rs 5,935');
  assert.equal(rupees(total(201, 'none') - total(200, 'none')), 'Rs 1,170');
});

test('the right rates are chosen', () => {
  const pick = (units, history, kw = 1, phase = 'single') => classify({ units, history, kw, phase }, tariff);
  assert.equal(pick(100, 'lifeline'), 'lifeline');
  assert.equal(pick(101, 'lifeline'), 'protected');
  assert.equal(pick(201, 'lifeline'), 'unprotected');
  assert.equal(pick(50, 'lifeline', 1.5), 'protected');
  assert.equal(pick(50, 'lifeline', 1, 'three'), 'protected');
  assert.equal(pick(200, 'protected'), 'protected');
  assert.equal(pick(201, 'protected'), 'unprotected');
  assert.equal(pick(50, 'none'), 'unprotected');
  assert.equal(pick(50, 'unsure'), 'unprotected');
});

test('no use: lifeline pays the minimum charge, others pay the fixed charge', () => {
  assert.equal(total(0, 'lifeline', 1), 88.5);
  assert.equal(total(0, 'none'), 649);
});

test('units are added first and rounded once', () => {
  const load = { watts: 1000, count: 1, hours: 100.25 / 30 };
  assert.equal(roundUnits(homeUnits([load, load], 30)), 201);
  assert.equal(roundUnits(200.49), 200);
  assert.equal(roundUnits(200.49999999999997 + 0.00000000000003), 201);
});

test('the sample home uses 201 units', () => {
  assert.equal(roundUnits(homeUnits(appliances.sample.items, appliances.sample.days)), 201);
  const ids = appliances.appliances.map((a) => a.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(cleanHome({ ...appliances.sample, isSample: true }, ids), { ...appliances.sample, isSample: true });
});

test('rates know when they are out of date, using Karachi dates', () => {
  assert.equal(isOutOfDate(tariff, '2026-11-30'), true);
  assert.equal(isOutOfDate(tariff, '2026-12-01'), false);
  assert.equal(isOutOfDate(tariff, '2027-02-28'), false);
  assert.equal(isOutOfDate(tariff, '2027-03-01'), true);
  assert.equal(karachiToday(new Date('2027-02-28T19:30:00Z')), '2027-03-01');
});

test('broken saved data never breaks the page', () => {
  for (const bad of [null, 5, 'x', [], { items: 'x' }, { kw: -1, days: 0, history: 'zz', phase: 1, items: [null, { id: 'fan' }, { id: 'nope', watts: 1, count: 1, hours: 1 }] }]) {
    assert.deepEqual(cleanHome(bad, ['fan']), emptyHome());
  }
});
