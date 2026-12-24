import { calculateBill, rupees } from '/shared/bill.js';
import { onLangChange } from '/shared/lang.js';
import { el, fill } from '/shared/slab-text.js';

const T = {
  title: { en: 'Just 1 more unit can add {rs} to your bill', ur: 'صرف 1 یونٹ زیادہ ہو تو بل {rs} بڑھ سکتا ہے', roman: 'Sirf 1 unit zyada ho to bill {rs} barh sakta hai' },
  other: {
    en: 'Homes that already went over 200 units in the last 6 months pay the higher rates. For them, going from 200 to 201 units adds about {rs}, from {from} to {to}.',
    ur: 'جو گھر پچھلے 6 مہینوں میں 200 یونٹ سے اوپر گئے، وہ پہلے ہی زیادہ ریٹ دیتے ہیں۔ ان کا بل 200 سے 201 یونٹ پر تقریباً {rs} بڑھتا ہے، یعنی {from} سے {to}۔',
    roman: 'Jo ghar pichlay 6 mahinon mein 200 units se upar gaye, woh pehle hi zyada rate dete hain. Un ka bill 200 se 201 units par taqreeban {rs} barhta hai, yani {from} se {to}.',
  },
  units: { en: '{n} units', ur: '{n} یونٹ', roman: '{n} units' },
};

const $ = (id) => document.getElementById(id);
try {
  const res = await fetch('/data/tariff.json');
  if (!res.ok) throw new Error(`Rates: ${res.status}`);
  const tariff = await res.json();
  const bill = (units, history) => calculateBill({ units, kw: 2, history, phase: 'single' }, tariff).total;
  const [low, high] = [200, 201].map((units) => bill(units, 'protected'));
  const [otherLow, otherHigh] = [200, 201].map((units) => bill(units, 'none'));

  const step = (units, total) => {
    const node = el('div', { className: 'jump-step' }, el('span', {}, ...fill(T.units, { n: units })), el('strong', {}, ...fill({ en: '{rs}' }, { rs: rupees(total) })));
    node.style.height = `${(total / high) * 100}%`;
    return node;
  };
  const draw = () => {
    $('jump-title').replaceChildren(...fill(T.title, { rs: rupees(high - low) }));
    $('jump').replaceChildren(el('div', { className: 'jump jump-steps' }, step(200, low), step(201, high)));
    $('jump-other').replaceChildren(el('p', {}, ...fill(T.other, { rs: rupees(otherHigh - otherLow), from: rupees(otherLow), to: rupees(otherHigh) })));
  };
  draw();
  onLangChange(draw);
} catch (err) {
  console.error(err);
  $('jump-section').hidden = true;
}
