import { calculateBill, rupees } from '/shared/bill.js';
import { onLangChange, pick } from '/shared/lang.js';

const T = {
  protected: {
    en: 'Protected home (200 units or less in each of the last 6 months)',
    ur: 'پروٹیکٹڈ گھر (پچھلے 6 مہینوں میں ہر ماہ 200 یا کم یونٹ)',
    roman: 'Protected ghar (pichlay 6 mahinon mein har mah 200 ya kam units)',
  },
  none: { en: 'Unprotected home', ur: 'ان پروٹیکٹڈ گھر', roman: 'Unprotected ghar' },
  units: { en: 'units', ur: 'یونٹ', roman: 'units' },
  cost: { en: 'One more unit costs', ur: 'ایک یونٹ زیادہ کا خرچ', roman: 'Ek unit zyada ka kharcha' },
};

const el = (tag, className, ...children) => {
  const node = document.createElement(tag);
  node.className = className;
  node.append(...children);
  return node;
};
const ltr = (text) => Object.assign(el('bdi', '', text), { dir: 'ltr' });

const box = document.getElementById('jump');
try {
  const res = await fetch('/data/tariff.json');
  if (!res.ok) throw new Error(`Rates: ${res.status}`);
  const tariff = await res.json();
  const bill = (units, history) => calculateBill({ units, kw: 2, history, phase: 'single' }, tariff).total;
  const tallest = bill(201, 'none');

  const draw = () => box.replaceChildren(...['protected', 'none'].map((history) => {
    const steps = [200, 201].map((units) => {
      const total = bill(units, history);
      const step = el('div', 'jump-step', el('span', '', ltr(String(units)), ` ${pick(T.units)}`), el('strong', '', ltr(rupees(total))));
      step.style.height = `${(total / tallest) * 100}%`;
      return step;
    });
    return el('figure', 'jump',
      el('figcaption', '', pick(T[history])),
      el('div', 'jump-steps', ...steps),
      el('p', 'jump-cost', `${pick(T.cost)} `, ltr(rupees(bill(201, history) - bill(200, history)))));
  }));
  draw();
  onLangChange(draw);
} catch (err) {
  console.error(err);
  document.getElementById('jump-section').hidden = true;
}
