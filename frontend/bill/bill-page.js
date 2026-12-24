import { calculateBill, homeUnits, isOutOfDate, itemUnits, karachiToday, roundUnits, rupees } from '/shared/bill.js';
import { emptyHome, isValid, loadHome, saveHome } from '/shared/home.js';
import { onLangChange, pick } from '/shared/lang.js';
import { showToast } from '/shared/layout.js';
import { slabWarning } from '/shared/savings.js';
import { bdi, el, itemName, slabLine, tipLine } from '/shared/slab-text.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

const T = {
  watts: { en: 'Watts', ur: 'واٹ', roman: 'Watts' },
  count: { en: 'Qty', ur: 'تعداد', roman: 'Tadaad' },
  hours: { en: 'Hrs / day', ur: 'گھنٹے / دن', roman: 'Ghantay / din' },
  remove: { en: 'Remove', ur: 'ہٹائیں', roman: 'Hatayein' },
  units: { en: 'kWh', ur: 'یونٹ', roman: 'units' },
  estimate: { en: '{days}-day estimate', ur: '{days} دن کا اندازہ', roman: '{days} din ka andaza' },
  empty: { en: 'Add an appliance or try the sample home to see your estimate.', ur: 'اندازہ دیکھنے کے لیے آلہ شامل کریں یا نمونہ گھر دیکھیں۔', roman: 'Andaza dekhne ke liye appliance shamil karein ya sample ghar dekhein.' },
  fix: { en: 'Fix the numbers marked in red to see your estimate.', ur: 'اندازہ دیکھنے کے لیے سرخ خانوں کے نمبر درست کریں۔', roman: 'Andaza dekhne ke liye laal khanon ke number theek karein.' },
  sampleLoaded: { en: 'Loaded 201-unit sample Karachi home', ur: '201 یونٹ والا فرضی کراچی گھر لوڈ ہو گیا', roman: '201-unit wala sample Karachi ghar load ho gaya' },
  addedItem: { en: 'Appliance added', ur: 'آلہ شامل کر دیا گیا', roman: 'Appliance shamil kar diya gaya' },
  shieldProtected: (left) => ({
    en: `Protected Slab (<200 units) — ${left} units left before tariff jumps.`,
    ur: `پروٹیکٹڈ سلیب (200 سے کم) — ریٹ بڑھنے سے ${left} یونٹ کم ہیں۔`,
    roman: `Protected Slab (<200 units) — rate barhne se ${left} units kam hain.`,
  }),
  shieldUnprotected: {
    en: 'Unprotected Slab (201–300 units) — Crossing 200 units significantly raises your rate.',
    ur: 'ان پروٹیکٹڈ سلیب (201–300 یونٹ) — 200 یونٹ سے اوپر جانے پر ریٹ کافی بڑھ جاتا ہے۔',
    roman: 'Unprotected Slab (201–300 units) — 200 units paar karne se bill kaafi barh jata hai.',
  },
  shieldHigh: {
    en: 'High Tariff Slab (301+ units) — Open Savings Plan to see how to drop a slab.',
    ur: 'زیادہ ٹیرف سلیب (301+ یونٹ) — سلیب نیچے لانے کے لیے بچت پلان دیکھیں۔',
    roman: 'High Tariff Slab (301+ units) — slab neeche laane ke liye Savings Plan dekhein.',
  },
  ranges: {
    kw: { en: 'Load must be 0.1 to 50 kW.', ur: 'لوڈ 0.1 سے 50 کلو واٹ تک لکھیں۔', roman: 'Load 0.1 se 50 kW tak likhein.' },
    count: { en: 'Qty must be a whole number, 1 to 100.', ur: 'تعداد 1 سے 100 تک پورا نمبر لکھیں۔', roman: 'Tadaad 1 se 100 tak poora number likhein.' },
    hours: { en: 'Hours a day must be 0 to 24.', ur: 'روزانہ گھنٹے 0 سے 24 تک لکھیں۔', roman: 'Rozana ghantay 0 se 24 tak likhein.' },
    watts: { en: 'Watts must be 1 to 20,000.', ur: 'واٹ 1 سے 20,000 تک لکھیں۔', roman: 'Watts 1 se 20,000 tak likhein.' },
  },
  how: { en: 'Tariff breakdown', ur: 'بل کی تفصیل', roman: 'Bill ki tafseel' },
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
    en: 'We used the higher, unprotected rates. If you used 200 units or less in each of the last 6 months, choose that in Meter & History.',
    ur: 'ہم نے زیادہ والا، ان پروٹیکٹڈ ریٹ لگایا ہے۔ اگر پچھلے 6 مہینوں میں ہر ماہ 200 یا کم یونٹ تھے تو نیچے وہی چنیں۔',
    roman: 'Hum ne zyada wala, unprotected rate lagaya hai. Agar pichlay 6 mahinon mein har mah 200 ya kam units thay to neechay wohi chunein.',
  },
  lostProtected: {
    en: 'This month goes over 200 units, so protected rates stop — and remain off for the next 6 months.',
    ur: 'یہ مہینہ 200 یونٹ سے اوپر ہے، اس لیے پروٹیکٹڈ ریٹ ختم ہو جاتا ہے اور اگلے 6 مہینے نہیں ملتا۔',
    roman: 'Yeh mahina 200 units se upar hai, is liye protected rate khatam ho jata hai aur aglay 6 mahine nahi milta.',
  },
  lostLifeline: {
    en: 'Lifeline rates need a single phase connection of 1 kW or less and 100 units or less, so they do not apply here.',
    ur: 'لائف لائن ریٹ کے لیے سنگل فیز، 1 کلو واٹ یا کم لوڈ اور 100 یا کم یونٹ ضروری ہیں۔',
    roman: 'Lifeline rate ke liye single phase, 1 kW ya kam load aur 100 ya kam units zaroori hain.',
  },
  leftOut: [
    { en: 'Time-of-use meters', ur: 'ٹائم آف یوز میٹر', roman: 'Time-of-use meter' },
    { en: 'The city charge (MUCT)', ur: 'شہری چارج (MUCT)', roman: 'Shehri charge (MUCT)' },
    { en: 'Income tax of 7.5% on bills of Rs 25,000 or more, if you are not on the active taxpayer list', ur: 'Rs 25,000 یا زیادہ کے بل پر 7.5% انکم ٹیکس، اگر آپ ایکٹو ٹیکس دہندہ نہیں', roman: 'Rs 25,000 ya zyada ke bill par 7.5% income tax, agar aap active taxpayer list mein nahi' },
    { en: 'TV fee, unpaid old bills and late fees', ur: 'ٹی وی فیس، پرانے بقایا جات اور لیٹ فیس', roman: 'TV fee, purane baqaya bill aur late fee' },
    { en: 'Electricity duty may be charged on a slightly smaller amount than we use (~Rs 23 difference on a Rs 17,700 bill).', ur: 'بجلی ڈیوٹی ہمارے حساب سے تھوڑی کم رقم پر لگ سکتی ہے (تقریباً Rs 23 کا فرق)۔', roman: 'Bijli duty hamare hisaab se thori kam raqam par lag sakti hai (taqreeban Rs 23 ka farq).' },
  ],
};

const $ = (id) => document.getElementById(id);
const tidy = (number) => Number(number.toFixed(1)).toLocaleString('en-US');

const getJson = async (url) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res.json();
};

function makeGaugeSvg(units, color) {
  const pct = Math.min(1, Math.max(0, units / 400));
  const arcLen = Math.PI * 84; // ~263.89
  const offset = arcLen * (1 - pct);

  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 240 128');
  svg.setAttribute('class', 'bill-gauge-svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML =
    `<path class="bill-gauge-track" d="M 36 112 A 84 84 0 0 1 204 112" />` +
    `<path class="bill-gauge-fill" d="M 36 112 A 84 84 0 0 1 204 112" stroke="${color}" stroke-dasharray="${arcLen.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}" />` +
    `<text x="12" y="116" font-size="11" fill="#64748b" font-family="ui-monospace, monospace">0</text>` +
    `<text x="120" y="13" text-anchor="middle" font-size="11" fill="#64748b" font-family="ui-monospace, monospace">200</text>` +
    `<text x="228" y="116" text-anchor="end" font-size="11" fill="#64748b" font-family="ui-monospace, monospace">400+</text>`;
  return svg;
}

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
      const unitsSpan = el('span', { className: 'quiet mono bill-item-units' });
      const shareSpan = el('span', { className: 'mono bill-item-share' });

      // Quantity with - / + steppers
      const countInput = el('input', { type: 'number', step: 1, min: 1, max: 100 });
      countInput.inputMode = 'numeric';
      countInput.setAttribute('aria-label', `${name}: ${pick(T.count)}`);
      showNumber(countInput, 'count', item);
      countInput.addEventListener('input', () => readNumber(countInput, 'count', item));

      const decBtn = el('button', { type: 'button', className: 'bill-step-btn', textContent: '−' });
      decBtn.setAttribute('aria-label', `Decrease ${name}`);
      decBtn.addEventListener('click', () => {
        const next = Math.max(1, (Number(item.count) || 1) - 1);
        countInput.value = String(next);
        readNumber(countInput, 'count', item);
      });

      const incBtn = el('button', { type: 'button', className: 'bill-step-btn', textContent: '+' });
      incBtn.setAttribute('aria-label', `Increase ${name}`);
      incBtn.addEventListener('click', () => {
        const next = Math.min(100, (Number(item.count) || 1) + 1);
        countInput.value = String(next);
        readNumber(countInput, 'count', item);
      });

      const countField = el('label', { className: 'field' },
        el('span', { textContent: pick(T.count) }),
        el('div', { className: 'bill-stepper' }, decBtn, countInput, incBtn));

      // Hours input + synced smooth slider
      const hoursInput = el('input', { type: 'number', step: 'any', min: 0, max: 24 });
      hoursInput.inputMode = 'decimal';
      hoursInput.setAttribute('aria-label', `${name}: ${pick(T.hours)}`);
      showNumber(hoursInput, 'hours', item);

      const hoursSlider = el('input', {
        type: 'range',
        className: 'bb-slider',
        min: 0,
        max: 24,
        step: 0.5,
        value: Math.min(24, Math.max(0, Number(item.hours) || 0)),
      });
      hoursSlider.setAttribute('aria-label', `${name}: ${pick(T.hours)} slider`);

      hoursInput.addEventListener('input', () => {
        readNumber(hoursInput, 'hours', item);
        const v = Number(hoursInput.value);
        if (Number.isFinite(v)) hoursSlider.value = String(Math.min(24, Math.max(0, v)));
      });
      hoursSlider.addEventListener('input', () => {
        hoursInput.value = hoursSlider.value;
        readNumber(hoursInput, 'hours', item);
      });

      const hoursField = el('label', { className: 'field' },
        el('span', { textContent: pick(T.hours) }),
        hoursInput);

      // Watts input
      const wattsInput = el('input', { type: 'number', step: 'any', min: 1 });
      wattsInput.inputMode = 'decimal';
      wattsInput.setAttribute('aria-label', `${name}: ${pick(T.watts)}`);
      showNumber(wattsInput, 'watts', item);
      wattsInput.addEventListener('input', () => readNumber(wattsInput, 'watts', item));
      const wattsField = el('label', { className: 'field' },
        el('span', { textContent: pick(T.watts) }),
        wattsInput);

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
        el('div', { className: 'bill-item-head' },
          el('h3', { textContent: name }),
          el('div', { className: 'bill-item-stats' }, unitsSpan, shareSpan)),
        el('div', { className: 'bill-item-fields' }, countField, hoursField, wattsField),
        el('div', { className: 'bill-slider-row' }, hoursSlider, remove));
    }));
  }

  function renderResult() {
    $('tou-note').hidden = home.kw < 5;
    $('phase-field').hidden = home.history !== 'lifeline';
    $('sample-note').hidden = !home.isSample;
    $('sample').hidden = home.items.length > 0;
    $('clear').hidden = home.items.length === 0;

    const totalRawUnits = homeUnits(home.items, home.days);
    const validForCalc = drafts.size === 0 && home.items.length > 0;
    const roundedUnits = validForCalc ? roundUnits(totalRawUnits) : 0;
    const bill = validForCalc ? calculateBill({ ...home, units: roundedUnits }, tariff) : null;

    $('items').querySelectorAll('.bill-item-units').forEach((node, i) => {
      const u = itemUnits(home.items[i], home.days);
      node.replaceChildren(bdi(tidy(u)), ` ${pick(T.units)}`);
    });
    $('items').querySelectorAll('.bill-item-share').forEach((node, i) => {
      const u = itemUnits(home.items[i], home.days);
      const share = bill && totalRawUnits > 0 ? Math.round((u / totalRawUnits) * bill.total) : 0;
      node.textContent = bill ? `~${rupees(share)}` : '—';
    });

    const message = drafts.size > 0 ? T.fix : home.items.length === 0 ? T.empty : null;
    $('breakdown').hidden = Boolean(message);
    $('slab').hidden = Boolean(message);
    if (message) {
      const fields = new Set([...drafts.values()].flatMap(Object.keys));
      $('result').replaceChildren(
        el('p', { className: 'quiet', textContent: pick(message) }),
        ...[...fields].map((field) => el('p', { className: 'error', textContent: pick(T.ranges[field]) }))
      );
      return;
    }

    const isProtected = roundedUnits <= 200 && bill.className !== 'unprotected';
    const isHigh = roundedUnits > 300;
    const gaugeColor = isProtected ? '#10b981' : isHigh ? '#dc2626' : '#f59e0b';
    const shieldClass = isProtected ? 'bill-shield-emerald' : isHigh ? 'bill-shield-danger' : 'bill-shield-amber';
    const shieldText = isProtected
      ? pick(T.shieldProtected(Math.max(0, 200 - roundedUnits)))
      : isHigh
        ? pick(T.shieldHigh)
        : pick(T.shieldUnprotected);

    $('result').replaceChildren(
      el('div', { className: 'bill-gauge-wrap' },
        makeGaugeSvg(roundedUnits, gaugeColor),
        el('div', { className: 'bill-gauge-readout' },
          el('div', { className: 'bill-gauge-total mono' }, bdi(rupees(bill.total))),
          el('div', { className: 'bill-gauge-units mono' },
            bdi(roundedUnits.toLocaleString('en-US')),
            ` ${pick(T.units)} · ${pick(T.estimate).replace('{days}', home.days)}`))),
      el('div', { className: `bill-shield ${shieldClass}`, textContent: shieldText }));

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
      el('p', {}, el('span', { className: `badge ${className === 'unprotected' ? 'badge-amber' : 'badge-emerald'}`, textContent: pick(T.classes[className]) })),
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
    showToast(pick(T.addedItem));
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
    showToast(pick(T.sampleLoaded));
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
