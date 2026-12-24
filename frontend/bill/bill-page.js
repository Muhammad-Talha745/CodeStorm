import { calculateBill, homeUnits, isOutOfDate, itemUnits, karachiToday, roundUnits, rupees } from '/shared/bill.js';
import { emptyHome, isValid, loadHome, saveHome } from '/shared/home.js';
import { onLangChange, pick } from '/shared/lang.js';
import { slabWarning } from '/shared/savings.js';
import { bdi, el, itemName, slabLine, tipLine } from '/shared/slab-text.js';

const T = {
  watts: { en: 'Watts (typical)', ur: 'واٹ (اندازاً)', roman: 'Watts (andazan)' },
  count: { en: 'How many', ur: 'تعداد', roman: 'Tadaad' },
  hours: { en: 'Hours a day', ur: 'روزانہ گھنٹے', roman: 'Rozana ghantay' },
  remove: { en: 'Remove', ur: 'ہٹائیں', roman: 'Hatayein' },
  units: { en: 'units', ur: 'یونٹ', roman: 'units' },
  estimate: { en: 'Estimate for {days} days', ur: '{days} دن کا اندازہ', roman: '{days} din ka andaza' },
  empty: { en: 'Add an appliance to see your estimate.', ur: 'اندازہ دیکھنے کے لیے کوئی آلہ شامل کریں۔', roman: 'Andaza dekhne ke liye koi appliance shamil karein.' },
  fix: { en: 'Fix the numbers marked in red to see your estimate.', ur: 'اندازہ دیکھنے کے لیے سرخ خانوں کے نمبر درست کریں۔', roman: 'Andaza dekhne ke liye laal khanon ke number theek karein.' },
  ranges: {
    kw: { en: 'Load must be 0.1 to 50 kW.', ur: 'لوڈ 0.1 سے 50 کلو واٹ تک لکھیں۔', roman: 'Load 0.1 se 50 kW tak likhein.' },
    count: { en: 'How many must be a whole number, 1 to 100.', ur: 'تعداد 1 سے 100 تک پورا نمبر لکھیں۔', roman: 'Tadaad 1 se 100 tak poora number likhein.' },
    hours: { en: 'Hours a day must be 0 to 24.', ur: 'روزانہ گھنٹے 0 سے 24 تک لکھیں۔', roman: 'Rozana ghantay 0 se 24 tak likhein.' },
    watts: { en: 'Watts must be 1 to 20,000.', ur: 'واٹ 1 سے 20,000 تک لکھیں۔', roman: 'Watts 1 se 20,000 tak likhein.' },
  },
  how: { en: 'How we got this', ur: 'یہ کیسے بنا', roman: 'Yeh kaise bana' },
  total: { en: 'Estimated total', ur: 'کل اندازہ', roman: 'Kul andaza' },
  lines: {
    energy: { en: 'Units used', ur: 'استعمال شدہ یونٹ', roman: 'Istemal shuda units' },
    fixed: { en: 'Fixed charge', ur: 'فکسڈ چارج', roman: 'Fixed charge' },
    minimum: { en: 'Minimum monthly charge', ur: 'کم از کم ماہانہ چارج', roman: 'Kam az kam mahana charge' },
    fuel: { en: 'Fuel adjustment', ur: 'فیول ایڈجسٹمنٹ', roman: 'Fuel adjustment' },
    quarterly: { en: 'Quarterly adjustment', ur: 'سہ ماہی ایڈجسٹمنٹ', roman: 'Quarterly adjustment' },
    surcharge: { en: 'Surcharge', ur: 'سرچارج', roman: 'Surcharge' },
    duty: { en: 'Electricity duty', ur: 'بجلی ڈیوٹی', roman: 'Bijli duty' },
    gst: { en: 'Sales tax (GST)', ur: 'سیلز ٹیکس (جی ایس ٹی)', roman: 'Sales tax (GST)' },
  },
  classes: {
    lifeline: { en: 'Lifeline rates', ur: 'لائف لائن ریٹ', roman: 'Lifeline rates' },
    protected: { en: 'Protected rates', ur: 'پروٹیکٹڈ ریٹ', roman: 'Protected rates' },
    unprotected: { en: 'Unprotected rates', ur: 'ان پروٹیکٹڈ ریٹ', roman: 'Unprotected rates' },
  },
  unsure: {
    en: 'We used the higher, unprotected rates. If you used 200 units or less in each of the last 6 months, choose that above.',
    ur: 'ہم نے زیادہ والا، ان پروٹیکٹڈ ریٹ لگایا ہے۔ اگر پچھلے 6 مہینوں میں ہر ماہ 200 یا کم یونٹ تھے تو اوپر وہی چنیں۔',
    roman: 'Hum ne zyada wala, unprotected rate lagaya hai. Agar pichlay 6 mahinon mein har mah 200 ya kam units thay to upar wohi chunein.',
  },
  lostProtected: {
    en: 'This month goes over 200 units, so the protected rates stop. A real month over 200 also keeps you off protected rates for the next 6 months.',
    ur: 'یہ مہینہ 200 یونٹ سے اوپر ہے، اس لیے پروٹیکٹڈ ریٹ ختم ہو جاتا ہے۔ اصل میں 200 سے اوپر جائیں تو اگلے 6 مہینے بھی پروٹیکٹڈ ریٹ نہیں ملتا۔',
    roman: 'Yeh mahina 200 units se upar hai, is liye protected rate khatam ho jata hai. Asal mein 200 se upar jayein to aglay 6 mahine bhi protected rate nahi milta.',
  },
  lostLifeline: {
    en: 'Lifeline rates need a single phase connection of 1 kW or less and 100 units or less, so they do not apply here.',
    ur: 'لائف لائن ریٹ کے لیے سنگل فیز، 1 کلو واٹ یا کم لوڈ اور 100 یا کم یونٹ ضروری ہیں، اس لیے یہاں نہیں لگتا۔',
    roman: 'Lifeline rate ke liye single phase, 1 kW ya kam load aur 100 ya kam units zaroori hain, is liye yahan nahi lagta.',
  },
  leftOut: [
    { en: 'Time-of-use meters', ur: 'ٹائم آف یوز میٹر', roman: 'Time-of-use meter' },
    { en: 'The city charge (MUCT)', ur: 'شہری چارج (MUCT)', roman: 'Shehri charge (MUCT)' },
    { en: 'Income tax of 7.5% on bills of Rs 25,000 or more, if you are not on the active taxpayer list', ur: 'Rs 25,000 یا زیادہ کے بل پر 7.5% انکم ٹیکس، اگر آپ ایکٹو ٹیکس دہندہ نہیں', roman: 'Rs 25,000 ya zyada ke bill par 7.5% income tax, agar aap active taxpayer list mein nahi' },
    { en: 'TV fee, unpaid old bills and late fees', ur: 'ٹی وی فیس، پرانے بقایا جات اور لیٹ فیس', roman: 'TV fee, purane baqaya bill aur late fee' },
    { en: 'Electricity duty may be charged on a slightly smaller amount than we use. On a bill of about Rs 17,700 this changes the total by about Rs 23.', ur: 'بجلی ڈیوٹی ہمارے حساب سے تھوڑی کم رقم پر لگ سکتی ہے۔ تقریباً Rs 17,700 کے بل پر اس سے تقریباً Rs 23 کا فرق پڑتا ہے۔', roman: 'Bijli duty hamare hisaab se thori kam raqam par lag sakti hai. Taqreeban Rs 17,700 ke bill par is se taqreeban Rs 23 ka farq parta hai.' },
  ],
};

const $ = (id) => document.getElementById(id);
const tidy = (number) => Number(number.toFixed(1)).toLocaleString('en-US');

const getJson = async (url) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res.json();
};

try {
  const [tariff, data] = await Promise.all([getJson('/data/tariff.json'), getJson('/data/appliances.json')]);
  start(tariff, data);
} catch (err) {
  console.error(err);
  $('load-error').hidden = false;
}

function start(tariff, { appliances, sample }) {
  const byId = new Map(appliances.map((a) => [a.id, a]));
  let home = loadHome([...byId.keys()]);
  // Unusable entries, kept as typed so that redrawing the page never hides them:
  // the home or an appliance -> { field: text }. The last good value stays in `home`.
  const drafts = new Map();

  function showNumber(input, field, target) {
    const draft = drafts.get(target)?.[field];
    input.value = draft ?? target[field];
    input.setAttribute('aria-invalid', String(draft !== undefined));
  }

  function readNumber(input, field, target) {
    const value = input.value.trim() === '' ? NaN : Number(input.value);
    const { [field]: _, ...others } = drafts.get(target) ?? {};
    if (isValid(field, value)) target[field] = value;
    else others[field] = input.value;
    if (Object.keys(others).length > 0) drafts.set(target, others);
    else drafts.delete(target);
    input.setAttribute('aria-invalid', String(field in others));
    changed();
  }

  function changed() {
    if (drafts.size === 0) saveHome(home);
    renderResult();
  }

  function renderConnection() {
    showNumber($('kw'), 'kw', home);
    document.querySelector(`[name="history"][value="${home.history}"]`).checked = true;
    $('phase').value = home.phase;
  }

  function renderItems() {
    $('items').replaceChildren(...home.items.map((item, index) => {
      const name = itemName(home, index, appliances);
      const units = el('span', { className: 'quiet bill-item-units' });
      const fields = ['count', 'hours', 'watts'].map((field) => {
        const input = el('input', { type: 'number', step: field === 'count' ? 1 : 'any', min: field === 'hours' ? 0 : 1 });
        input.inputMode = field === 'count' ? 'numeric' : 'decimal';
        input.setAttribute('aria-label', `${name}: ${pick(T[field])}`);
        showNumber(input, field, item);
        input.addEventListener('input', () => readNumber(input, field, item));
        return el('label', { className: 'field' }, el('span', { textContent: pick(T[field]) }), input);
      });
      const remove = el('button', { type: 'button', className: 'bill-remove', textContent: pick(T.remove) });
      remove.setAttribute('aria-label', `${pick(T.remove)}: ${name}`);
      remove.addEventListener('click', () => {
        home.items.splice(index, 1);
        drafts.delete(item);
        if (home.items.length === 0) home.isSample = false;
        renderItems();
        changed();
        ($('items').querySelectorAll('.bill-remove')[index] ?? $('add-choice')).focus();
      });
      return el('li', {},
        el('div', { className: 'bill-item-head' }, el('h3', { textContent: name }), units),
        el('div', { className: 'bill-item-fields' }, ...fields), remove);
    }));
  }

  function renderResult() {
    $('tou-note').hidden = home.kw < 5;
    $('phase-field').hidden = home.history !== 'lifeline';
    $('sample-note').hidden = !home.isSample;
    $('sample').hidden = home.items.length > 0;
    $('clear').hidden = home.items.length === 0;
    $('items').querySelectorAll('.bill-item-units').forEach((node, i) =>
      node.replaceChildren(bdi(tidy(itemUnits(home.items[i], home.days))), ` ${pick(T.units)}`));

    const message = drafts.size > 0 ? T.fix : home.items.length === 0 ? T.empty : null;
    $('breakdown').hidden = Boolean(message);
    $('slab').hidden = Boolean(message);
    if (message) {
      const fields = new Set([...drafts.values()].flatMap(Object.keys));
      $('result').replaceChildren(el('p', { textContent: pick(message) }),
        ...[...fields].map((field) => el('p', { textContent: pick(T.ranges[field]) })));
      return;
    }

    const units = roundUnits(homeUnits(home.items, home.days));
    const bill = calculateBill({ ...home, units }, tariff);
    $('result').replaceChildren(
      el('p', { textContent: pick(T.estimate).replace('{days}', home.days) }),
      el('p', { className: 'bill-total' }, el('strong', {}, bdi(rupees(bill.total))), el('span', {}, bdi(units.toLocaleString('en-US')), ` ${pick(T.units)}`)));
    renderBreakdown(bill);
    renderSlab();
  }

  function renderSlab() {
    const { kind, limit, status, index } = slabWarning(home, appliances, tariff);
    $('slab-main').replaceChildren(...slabLine(kind, status));
    $('slab-tip').replaceChildren(...tipLine(home, index, limit, index === -1 ? '' : itemName(home, index, appliances), tariff));
  }

  function renderBreakdown({ units, className, slab, lines, total }) {
    const rates = tariff.classes[className];
    const details = {
      energy: rates.wholeMonthAtOneRate ? `${units} x Rs ${slab.rate.toFixed(2)}` : stepText(units, rates.slabs),
      fixed: `${home.kw} kW x Rs ${slab.fixedPerKw}`,
      fuel: `${units} x Rs ${rates.fuel}`,
      quarterly: `${units} x Rs ${rates.quarterly}`,
      surcharge: `${units} x Rs ${rates.surcharge}`,
      duty: `${tariff.duty.rate * 100}%`,
      gst: `${Math.round(tariff.gst * 100)}%`,
    };
    const rows = Object.entries(lines).filter(([, amount]) => amount > 0).map(([id, amount]) =>
      el('tr', {},
        el('th', { scope: 'row' }, pick(T.lines[id]), el('small', {}, bdi(details[id] ?? ''))),
        el('td', {}, bdi(rupees(amount, 2)))));
    rows.push(el('tr', {}, el('th', { scope: 'row', textContent: pick(T.total) }), el('td', {}, bdi(rupees(total)))));

    const why =
      home.history === 'unsure' ? T.unsure
      : className === 'unprotected' && home.history !== 'none' ? T.lostProtected
      : className === 'protected' && home.history === 'lifeline' ? T.lostLifeline
      : null;
    $('breakdown').hidden = false;
    $('breakdown').replaceChildren(
      el('h2', { textContent: pick(T.how) }),
      el('p', {}, el('strong', { textContent: pick(T.classes[className]) })),
      ...(why ? [el('p', { className: 'notice', textContent: pick(why) })] : []),
      el('table', {}, el('tbody', {}, ...rows)));
  }

  function stepText(units, slabs) {
    let from = 0;
    const parts = [];
    for (const { upTo, rate } of slabs) {
      const used = Math.min(units, upTo) - from;
      if (used > 0) parts.push(`${used} x Rs ${rate.toFixed(2)}`);
      from = upTo;
    }
    return parts.join(' + ');
  }

  function renderTexts() {
    const chosen = $('add-choice').value;
    $('add-choice').replaceChildren(...appliances.map((a) => el('option', { value: a.id, textContent: pick(a) })));
    if (chosen) $('add-choice').value = chosen;
    $('left-out').replaceChildren(...T.leftOut.map((text) => el('li', { textContent: pick(text) })));
    renderItems();
    renderResult();
  }

  $('add').addEventListener('click', () => {
    const { id, watts, hours } = byId.get($('add-choice').value);
    home.items.push({ id, watts, count: 1, hours });
    renderItems();
    changed();
    $('items').lastElementChild.querySelector('input').focus();
  });
  function replaceHome(next) {
    home = next;
    drafts.clear();
    renderConnection();
    renderItems();
    changed();
  }
  $('sample').addEventListener('click', () => {
    replaceHome({ ...structuredClone(sample), isSample: true });
    $('clear').focus();
  });
  $('clear').addEventListener('click', () => {
    replaceHome(emptyHome());
    $('add-choice').focus();
  });
  $('history').addEventListener('change', (event) => { home.history = event.target.value; changed(); });
  $('phase').addEventListener('change', () => { home.phase = $('phase').value; changed(); });
  $('kw').addEventListener('input', () => readNumber($('kw'), 'kw', home));

  $('sources').replaceChildren(...tariff.sources.map((s) =>
    el('li', {}, `${s.for}: `, el('a', { href: s.url, textContent: s.name, target: '_blank', rel: 'noopener' }))));
  $('out-of-date').hidden = !isOutOfDate(tariff, karachiToday());
  onLangChange(renderTexts);
  renderConnection();
  renderTexts();
  $('page').hidden = false;
}
