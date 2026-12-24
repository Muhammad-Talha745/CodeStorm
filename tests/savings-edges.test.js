import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { billFor, minutesToReach, savingIdeas, slabWarning, withCut } from '../frontend/shared/savings.js';
import { slabLine } from '../frontend/shared/slab-text.js';

const read = name => JSON.parse(readFileSync(new URL('../frontend/data/' + name + '.json', import.meta.url)));
const tariff = read('tariff');
const { appliances } = read('appliances');
const home = units => ({
  history: 'protected', phase: 'single', kw: 2, days: 30,
  items: [{ id: 'ac', watts: 1000, hours: units / 30, count: 1 }],
});

test('an exact half-day allowance of 123 minutes can restore protected rates', () => {
  const h = { ...home(0), items: [
    { id: 'cooler', watts: 400, count: 1, hours: 4.1 },
    { id: 'fridge', watts: 293, count: 1, hours: 20 },
  ] };
  assert.equal(billFor(h, tariff).units, 225);
  assert.equal(billFor(withCut(h, 0, 122), tariff).units, 201);
  assert.equal(billFor(withCut(h, 0, 123), tariff).units, 200);
  assert.equal(minutesToReach(h, 0, 200), 123);
});

test('English warnings distinguish remaining allowance from distance to higher rates', t => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'document', previous);
    else delete globalThis.document;
  });
  globalThis.document = { createElement: () => ({ append() {} }) };
  const line = units => {
    const { kind, status } = slabWarning(home(units), appliances, tariff);
    return slabLine(kind, status).map(node => node.textContent ?? node).join('');
  };
  assert.doesNotMatch(line(199), /1 unit from a higher rate/);
  assert.match(line(200), /next unit/i);
  assert.doesNotMatch(line(701), /\b1 units\b/);
});

test('ideas match independent single-item edits at boundaries including zero and top', () => {
  for (const units of [0, 1, 50, 51, 100, 101, 200, 201, 300, 301, 700, 701]) {
    const h = { ...home(units), history: 'lifeline', kw: 1 };
    const before = billFor(h, tariff);
    let last = Infinity;
    for (const idea of savingIdeas(h, appliances, tariff)) {
      const copy = structuredClone(h);
      const item = copy.items[idea.index];
      if (idea.type === 'cut') {
        assert.ok(idea.minutes <= item.hours * 30 + 1e-9);
        item.hours -= idea.minutes / 60;
      } else item.watts = appliances.find(a => a.id === idea.replaceId).watts;
      assert.deepEqual(idea.bill, billFor(copy, tariff));
      assert.equal(idea.saves, before.total - idea.bill.total);
      assert.ok(idea.saves > 0 && idea.saves <= last);
      last = idea.saves;
    }
  }
});
