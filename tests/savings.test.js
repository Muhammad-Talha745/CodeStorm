import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { rupees } from '../frontend/shared/bill.js';
import { billFor, cutTip, cuttable, easiestToCut, minutesToReach, savingIdeas, slabStatus, slabWarning, withCut } from '../frontend/shared/savings.js';

const read = (name) => JSON.parse(readFileSync(new URL(`../frontend/data/${name}.json`, import.meta.url)));
const tariff = read('tariff');
const { appliances, sample } = read('appliances');
/** A home that uses exactly `units` in 30 days from one 1000 W appliance. */
const homeWith = (units, history = 'none', kw = 2, id = 'ac') =>
  ({ kw, history, phase: 'single', days: 30, items: [{ id, watts: 1000, count: 1, hours: units / 30 }] });

test('sample home: a few minutes less of fans brings back protected rates', () => {
  const { units, next, over } = slabStatus(sample, tariff);
  assert.equal(units, 201);
  assert.deepEqual([next.limit, next.left], [300, 99]);
  assert.deepEqual([over.limit, over.units, rupees(over.saves)], [200, 1, 'Rs 5,935']);
  const index = easiestToCut(sample, appliances, 200);
  assert.equal(sample.items[index].id, 'fan');
  const minutes = minutesToReach(sample, index, 200);
  assert.equal(billFor(withCut(sample, index, minutes), tariff).units, 200);
  assert.equal(billFor(withCut(sample, index, minutes - 1), tariff).units, 201);
});

test('200 exactly: nothing left, and the next unit is priced for both kinds of home', () => {
  for (const [history, costs] of [['protected', 'Rs 5,935'], ['none', 'Rs 1,170']]) {
    const { next, over } = slabStatus(homeWith(200, history), tariff);
    assert.deepEqual([next.limit, next.left, rupees(next.costs)], [200, 0, costs]);
    assert.equal(over.limit, 100);
  }
});

test('limits follow the rates that apply', () => {
  const at = (...args) => { const { next, over } = slabStatus(homeWith(...args), tariff); return [over?.limit ?? null, next?.limit ?? null]; };
  assert.deepEqual(at(40, 'lifeline', 1), [null, 50]);
  assert.deepEqual(at(51, 'lifeline', 1), [50, 100]);
  assert.deepEqual(at(40, 'none'), [null, 100]);
  assert.deepEqual(at(60, 'protected'), [null, 100]);
  assert.deepEqual(at(288, 'none'), [200, 300]);
  assert.deepEqual(at(701, 'none'), [700, null]);
});

test('200.5 units on 1 kW: one minute a day is enough', () => {
  const home = homeWith(200.5);
  assert.equal(billFor(home, tariff).units, 201);
  assert.equal(minutesToReach(home, 0, 200), 1);
});

test('cuts of more than half are not suggested', () => {
  assert.equal(minutesToReach(homeWith(300), 0, 100), null);
  assert.equal(easiestToCut(homeWith(300), appliances, 100), -1);
  assert.equal(easiestToCut(homeWith(201, 'none', 2, 'fridge'), appliances, 200), -1);
});

test('ideas are ranked by the whole bill, one change at a time', () => {
  const before = structuredClone(sample);
  const ideas = savingIdeas(sample, appliances, tariff);
  assert.deepEqual(sample, before);
  assert.ok(ideas.length > 3);
  const now = billFor(sample, tariff).total;
  ideas.forEach((idea, i) => {
    assert.ok(Math.abs(now - idea.bill.total - idea.saves) < 1e-9);
    assert.ok(idea.saves > 0);
    if (i) assert.ok(ideas[i - 1].saves >= idea.saves);
    assert.ok(!['fridge', 'router', 'washing'].includes(sample.items[idea.index].id));
  });
  assert.equal(ideas[0].type, 'replace');
  assert.equal(ideas[0].replaceId, 'fan-inverter');
  assert.equal(rupees(ideas.find((i) => i.type === 'cut' && i.index === 0).bill.total), 'Rs 4,413');
});

test('no idea without a saving, and equal savings keep the order at home', () => {
  assert.deepEqual(savingIdeas({ ...homeWith(0), items: [] }, appliances, tariff), []);
  assert.deepEqual(savingIdeas({ ...homeWith(0), items: [{ id: 'led', watts: 12, count: 1, hours: 0 }] }, appliances, tariff), []);
  const lamp = { id: 'led', watts: 100, count: 2, hours: 6 };
  const twins = savingIdeas({ ...homeWith(0), items: [lamp, lamp] }, appliances, tariff);
  assert.deepEqual(twins.map((i) => i.index), [0, 1]);
});

test('every swap points to a real appliance that uses less', () => {
  const byId = new Map(appliances.map((a) => [a.id, a]));
  for (const a of appliances) if (a.replace) assert.ok(byId.get(a.replace).watts < a.watts, a.id);
});

test('the warning leads with the nearer limit', () => {
  const at = (units) => { const { kind, limit } = slabWarning(homeWith(units), appliances, tariff); return [kind, limit]; };
  assert.deepEqual(at(288), ['next', null]);
  assert.deepEqual(at(201), ['over', 200]);
  assert.deepEqual(at(200), ['next', null]);
  assert.deepEqual(at(40), ['next', null]);
  assert.deepEqual(at(720), ['top', 700]);
});

test('sample home warning: 3 minutes less of fans saves the whole jump', () => {
  const { kind, limit, index } = slabWarning(sample, appliances, tariff);
  assert.deepEqual([kind, sample.items[index].id], ['over', 'fan']);
  const tip = cutTip(sample, index, limit, tariff);
  assert.deepEqual([tip.minutes, tip.reaches, tip.bill.units, rupees(tip.saves)], [3, true, 200, 'Rs 5,935']);
});

test('288 units: 20 minutes less of AC, saving worked out from the whole bill', () => {
  const home = homeWith(288);
  const { index, limit } = slabWarning(home, appliances, tariff);
  const tip = cutTip(home, index, limit, tariff);
  assert.deepEqual([tip.minutes, tip.reaches, tip.bill.units], [20, false, 278]);
  assert.equal(tip.saves, billFor(home, tariff).total - billFor(homeWith(278), tariff).total);
});

test('a home with nothing to cut gets a warning but no suggestion', () => {
  const home = homeWith(201, 'none', 2, 'fridge');
  assert.deepEqual(cuttable(home, appliances), []);
  assert.equal(slabWarning(home, appliances, tariff).index, -1);
  assert.deepEqual(cuttable({ ...home, items: [{ id: 'led', watts: 12, count: 1, hours: 0 }] }, appliances), []);
});

test('a short use still gets an idea: half of 6 minutes', () => {
  const ideas = savingIdeas({ ...homeWith(0), items: [{ id: 'iron', watts: 1000, count: 1, hours: 0.1 }] }, appliances, tariff);
  assert.deepEqual(ideas.map((i) => i.minutes), [3]);
});

test('288 units from a 960 W AC: 183 minutes is the least that reaches 200', () => {
  const home = { ...homeWith(0), items: [{ id: 'ac', watts: 960, count: 1, hours: 10 }] };
  assert.equal(minutesToReach(home, 0, 200), 183);
});
