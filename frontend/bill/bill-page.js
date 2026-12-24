import { calculateBill, homeUnits, isOutOfDate, itemUnits, karachiToday, roundUnits, rupees } from '/shared/bill.js';
import { emptyHome, isValid, LIMITS, loadHome, saveHome } from '/shared/home.js';
import { icon } from '/shared/icons.js';
import { onLangChange, pick } from '/shared/lang.js';
import { slabWarning } from '/shared/savings.js';
import { bdi, el, fill, itemName, slabLine, tipLine } from '/shared/slab-text.js';

const T = {
  watts: { en: 'Power in watts. This is a typical value. Change it if the label says something else.', ur: 'بجلی کا خرچ، واٹ میں۔ یہ عام اندازہ ہے۔ لیبل پر کچھ اور لکھا ہو تو بدل دیں۔', roman: 'Bijli ka kharch, watts mein. Yeh aam andaza hai. Label par kuch aur likha ho to badal dein.' },
  count: { en: 'How many', ur: 'تعداد', roman: 'Tadaad' },
  hours: { en: 'Hours a day', ur: 'روزانہ گھنٹے', roman: 'Rozana ghantay' },
  less: { en: 'Less', ur: 'کم', roman: 'Kam' },
  more: { en: 'More', ur: 'زیادہ', roman: 'Zyada' },
  minutes: { en: '{n} minutes', ur: '{n} منٹ', roman: '{n} minute' },
  details: { en: 'More details', ur: 'مزید تفصیل', roman: 'Mazeed tafseel' },
  another: { en: 'Add another one with different hours', ur: 'ایک اور شامل کریں جس کے گھنٹے الگ ہوں', roman: 'Ek aur shamil karein jis ke ghantay alag hon' },
  added: { en: '{n} added', ur: '{n} شامل', roman: '{n} shamil' },
  using: {
    kw: { en: 'Load: {kw} kW', ur: 'لوڈ: {kw} کلو واٹ', roman: 'Load: {kw} kW' },
    starting: { en: ' (our starting value, change it if your bill says something else)', ur: ' (یہ ہم نے فرض کیا ہے، بل پر کچھ اور ہو تو بدل دیں)', roman: ' (yeh hum ne farz kiya hai, bill par kuch aur ho to badal dein)' },
    unsure: { en: 'Past months: not known, so we used the higher rates. If you stayed at 200 units or less in each of the last 6 months, change this below.', ur: 'پچھلے مہینے: معلوم نہیں، اس لیے ہم نے زیادہ والا ریٹ لگایا۔ اگر پچھلے 6 مہینوں میں ہر ماہ 200 یا کم یونٹ تھے تو نیچے بدل دیں۔', roman: 'Pichlay mahine: maloom nahi, is liye hum ne zyada wala rate lagaya. Agar pichlay 6 mahinon mein har mah 200 ya kam units thay to neechay badal dein.' },
    none: { en: 'Past months: more than 200 units in at least one of the last 6', ur: 'پچھلے 6 مہینوں میں کم از کم ایک بار 200 سے زیادہ یونٹ', roman: 'Pichlay 6 mahinon mein kam az kam ek baar 200 se zyada units' },
    protected: { en: 'Past months: 200 units or less in each of the last 6', ur: 'پچھلے 6 مہینوں میں ہر ماہ 200 یا کم یونٹ', roman: 'Pichlay 6 mahinon mein har mah 200 ya kam units' },
    lifeline: { en: 'Past months: 100 units or less in each of the last 12', ur: 'پچھلے 12 مہینوں میں ہر ماہ 100 یا کم یونٹ', roman: 'Pichlay 12 mahinon mein har mah 100 ya kam units' },
    single: { en: 'Connection: single phase', ur: 'کنکشن: سنگل فیز', roman: 'Connection: single phase' },
    three: { en: 'Connection: three phase', ur: 'کنکشن: تھری فیز', roman: 'Connection: three phase' },
    days: { en: 'A month of {days} days', ur: '{days} دن کا مہینہ', roman: '{days} din ka mahina' },
    typical: { en: 'Power of each appliance: typical values', ur: 'ہر چیز کا بجلی کا خرچ: عام اندازے', roman: 'Har cheez ka bijli ka kharch: aam andaze' },
    changed: { en: 'Power of each appliance: typical values, except the ones you changed', ur: 'ہر چیز کا بجلی کا خرچ: عام اندازے، سوائے ان کے جو آپ نے بدلے', roman: 'Har cheez ka bijli ka kharch: aam andaze, siwaye un ke jo aap ne badlay' },
  },
  remove: { en: 'Remove', ur: 'ہٹائیں', roman: 'Hatayein' },
  unitsUsed: { en: '{n} units', ur: '{n} یونٹ', roman: '{n} units' },
  estimate: { en: 'Estimate for {days} days', ur: '{days} دن کا اندازہ', roman: '{days} din ka andaza' },
  fix: { en: 'Fix the numbers marked in red to see your estimate.', ur: 'اندازہ دیکھنے کے لیے سرخ خانوں کے نمبر درست کریں۔', roman: 'Andaza dekhne ke liye laal khanon ke number theek karein.' },
  ranges: {
    kw: { en: 'Load must be 0.1 to 50 kW.', ur: 'لوڈ 0.1 سے 50 کلو واٹ تک لکھیں۔', roman: 'Load 0.1 se 50 kW tak likhein.' },
    count: { en: 'How many must be a whole number, 1 to 100.', ur: 'تعداد 1 سے 100 تک پورا نمبر لکھیں۔', roman: 'Tadaad 1 se 100 tak poora number likhein.' },
    hours: { en: 'Hours a day must be 0 to 24.', ur: 'روزانہ گھنٹے 0 سے 24 تک لکھیں۔', roman: 'Rozana ghantay 0 se 24 tak likhein.' },
    watts: { en: 'Watts must be 1 to 20,000.', ur: 'واٹ 1 سے 20,000 تک لکھیں۔', roman: 'Watts 1 se 20,000 tak likhein.' },
  },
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
  lostProtected: {
    en: 'This month goes over 200 units, so the cheaper "protected" rates stop. In real life you would also lose them for the next 6 months.',
    ur: 'یہ مہینہ 200 یونٹ سے اوپر ہے، اس لیے سستا "پروٹیکٹڈ" ریٹ ختم ہو جاتا ہے۔ اصل میں یہ ریٹ اگلے 6 مہینے بھی نہیں ملے گا۔',
    roman: 'Yeh mahina 200 units se upar hai, is liye sasta "protected" rate khatam ho jata hai. Asal mein yeh rate aglay 6 mahine bhi nahi milega.',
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

// The things most homes have come first. The others wait behind "Show more things".
const FIRST = ['fan', 'led', 'fridge', 'ac', 'tv', 'washing', 'iron', 'pump', 'tube'];
const PICTURES = { 'fan-inverter': 'fan', 'led-tube': 'tube', 'ac-inverter': 'ac' };
const pictureOf = (id) => icon(PICTURES[id] ?? id);

/** The next value for the − and + buttons: whole numbers, but quarter hours below one hour. */
function stepped(field, value, up) {
  const size = field === 'hours' && (up ? value < 1 : value <= 1) ? 0.25 : 1;
  const next = up ? Math.floor(value / size + 1e-6) + 1 : Math.ceil(value / size - 1e-6) - 1;
  const { min, max } = LIMITS[field];
  return Math.min(max, Math.max(min, next * size));
}

const $ = (id) => document.getElementById(id);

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
  const opened = new WeakSet(); // Appliances whose "More details" is open.
  let allTiles = false;

  function showNumber(input, field, target) {
    const draft = drafts.get(target)?.[field];
    input.value = draft ?? target[field];
    input.setAttribute('aria-invalid', String(draft !== undefined));
  }

  function readNumber(input, field, target) {
    const value = input.value.trim() === '' ? NaN : Number(input.value);
    clearDraft(target, field);
    if (isValid(field, value)) target[field] = value;
    else drafts.set(target, { ...drafts.get(target), [field]: input.value });
    input.setAttribute('aria-invalid', String(isWrong(target, field)));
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

  function renderTiles() {
    const order = [...FIRST, ...byId.keys()].filter((id, i, all) => all.indexOf(id) === i);
    $('tiles').replaceChildren(...order.map((id, i) => {
      const tile = el('button', { type: 'button', className: 'bill-tile', hidden: !allTiles && i >= FIRST.length },
        pictureOf(id), el('span', { textContent: pick(byId.get(id)) }), el('span', { className: 'bill-tile-count' }));
      tile.dataset.id = id;
      tile.addEventListener('click', () => add(id));
      return tile;
    }));
    $('more-tiles').hidden = allTiles;
  }

  /** The first tap adds a row. More taps on the same picture make it two, three and so on. */
  function add(id) {
    const row = home.items.findLast((item) => item.id === id);
    if (!row) {
      const { watts, hours } = byId.get(id);
      home.items.push({ id, watts, count: 1, hours });
    } else if (isWrong(row, 'count')) {
      // Only the person knows what they meant, so take them to the number to put right.
      $('items').children[home.items.indexOf(row)].querySelector('input').focus();
      return;
    } else {
      row.count = stepped('count', row.count, true);
    }
    renderItems();
    changed();
  }

  const isWrong = (target, field) => drafts.get(target)?.[field] !== undefined;

  function clearDraft(target, field) {
    const { [field]: _, ...others } = drafts.get(target) ?? {};
    if (Object.keys(others).length > 0) drafts.set(target, others);
    else drafts.delete(target);
  }

  function numberInput(item, field, name) {
    const input = el('input', { type: 'number', step: field === 'count' ? 1 : 'any', min: field === 'hours' ? 0 : 1 });
    input.inputMode = field === 'count' ? 'numeric' : 'decimal';
    input.setAttribute('aria-label', `${name}: ${pick(T[field])}`);
    showNumber(input, field, item);
    input.addEventListener('input', () => readNumber(input, field, item));
    return input;
  }

  function stepper(item, field, name) {
    const input = numberInput(item, field, name);
    const hint = el('span', { className: 'quiet bill-step-hint' });
    const [less, more] = [false, true].map((up) => {
      const button = el('button', { type: 'button', className: 'bill-step' }, icon(up ? 'plus' : 'minus'));
      button.setAttribute('aria-label', `${name}: ${pick(T[field])}, ${pick(up ? T.more : T.less)}`);
      button.addEventListener('click', () => {
        if (button.getAttribute('aria-disabled') === 'true') return;
        input.value = stepped(field, item[field], up);
        readNumber(input, field, item);
        update();
      });
      return button;
    });
    const update = () => {
      // There is nothing sensible to count from until a wrong number is put right.
      const wrong = isWrong(item, field);
      less.setAttribute('aria-disabled', String(wrong || item[field] <= LIMITS[field].min));
      more.setAttribute('aria-disabled', String(wrong || item[field] >= LIMITS[field].max));
      // "0.25" hours means little to most people, so say it in minutes too.
      const short = !wrong && field === 'hours' && item.hours > 0 && item.hours < 1;
      hint.replaceChildren(...(short ? fill(T.minutes, { n: Math.round(item.hours * 60) }) : []));
    };
    input.addEventListener('input', update);
    update();
    return el('div', { className: 'bill-stepper' }, el('span', { textContent: pick(T[field]) }), el('div', { className: 'bill-step-row' }, less, input, more), hint);
  }

  function renderItems() {
    $('items').replaceChildren(...home.items.map((item, index) => {
      const name = itemName(home, index, appliances);
      const remove = el('button', { type: 'button', className: 'bill-remove' }, icon('close'));
      remove.setAttribute('aria-label', `${pick(T.remove)}: ${name}`);
      remove.addEventListener('click', () => {
        home.items.splice(index, 1);
        drafts.delete(item);
        if (home.items.length === 0) home.isSample = false;
        renderItems();
        changed();
        ($('items').querySelectorAll('.bill-remove')[index] ?? $('tiles').firstElementChild).focus();
      });

      const another = el('button', { type: 'button', className: 'bill-link', textContent: pick(T.another) });
      another.addEventListener('click', () => {
        const { watts, hours } = byId.get(item.id);
        home.items.splice(index + 1, 0, { id: item.id, watts, count: 1, hours });
        renderItems();
        changed();
        $('items').children[index + 1].querySelector('input').focus();
      });
      const details = el('details', { className: 'bill-details', open: opened.has(item) || isWrong(item, 'watts') },
        el('summary', { textContent: pick(T.details) }),
        el('label', { className: 'field' }, el('span', { textContent: pick(T.watts) }), numberInput(item, 'watts', name)), another);
      details.addEventListener('toggle', () => (details.open ? opened.add(item) : opened.delete(item)));

      return el('li', {},
        el('div', { className: 'bill-item-head' }, pictureOf(item.id), el('h3', { textContent: name }), el('span', { className: 'quiet bill-item-units' }), remove),
        el('div', { className: 'bill-steps' }, stepper(item, 'count', name), stepper(item, 'hours', name)),
        details);
    }));
  }

  function renderUsing() {
    const { kw, history, phase, days, items } = home;
    const typical = items.every((item) => item.watts === byId.get(item.id).watts);
    const lines = [
      [...fill(T.using.kw, { kw }), ...(kw === emptyHome().kw ? [pick(T.using.starting)] : [])],
      [pick(T.using[history])],
      ...(history === 'lifeline' ? [[pick(T.using[phase])]] : []),
      [pick(typical ? T.using.typical : T.using.changed)],
      fill(T.using.days, { days }),
    ];
    $('using').replaceChildren(...lines.map((line) => el('li', {}, ...line)));
  }

  function renderResult() {
    const isEmpty = home.items.length === 0;
    const wrong = drafts.size > 0;
    $('tou-note').hidden = home.kw < 5;
    $('phase-field').hidden = home.history !== 'lifeline';
    $('sample-note').hidden = !home.isSample;
    $('sample').hidden = !isEmpty;
    $('items-section').hidden = isEmpty;
    // A wrong number in here must stay in reach until it is put right.
    $('exact-section').hidden = isEmpty && !wrong;
    if (drafts.has(home)) $('exact').open = true;
    $('items').querySelectorAll('.bill-item-units').forEach((node, i) =>
      node.replaceChildren(...(drafts.has(home.items[i]) ? [] : fill(T.unitsUsed, { n: Number(itemUnits(home.items[i], home.days).toFixed(1)) }))));
    for (const tile of $('tiles').children) {
      const rows = home.items.filter((item) => item.id === tile.dataset.id);
      const n = rows.reduce((sum, item) => sum + item.count, 0);
      tile.classList.toggle('bill-tile-on', n > 0);
      tile.lastElementChild.replaceChildren(...(n > 0 && !rows.some((item) => isWrong(item, 'count')) ? fill(T.added, { n }) : []));
    }
    renderUsing();

    for (const id of ['how', 'slab']) $(id).hidden = wrong || isEmpty;
    $('rate-note').hidden = true;
    $('result').hidden = isEmpty && !wrong;
    if (wrong) {
      const fields = new Set([...drafts.values()].flatMap(Object.keys));
      $('result').replaceChildren(el('p', { textContent: pick(T.fix) }),
        ...[...fields].map((field) => el('p', { textContent: pick(T.ranges[field]) })));
      return;
    }
    if (isEmpty) return;

    const units = roundUnits(homeUnits(home.items, home.days));
    const bill = calculateBill({ ...home, units }, tariff);
    $('result').replaceChildren(
      el('p', {}, ...fill(T.estimate, { days: home.days })),
      el('p', { className: 'bill-total' }, el('strong', {}, bdi(rupees(bill.total))), el('span', {}, ...fill(T.unitsUsed, { n: units }))));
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
      className === 'unprotected' && ['protected', 'lifeline'].includes(home.history) ? T.lostProtected
      : className === 'protected' && home.history === 'lifeline' ? T.lostLifeline
      : null;
    $('rate-note').hidden = !why;
    $('rate-note').textContent = why ? pick(why) : '';
    $('breakdown').replaceChildren(
      el('p', {}, el('strong', { textContent: pick(T.classes[className]) })),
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
    $('left-out').replaceChildren(...T.leftOut.map((text) => el('li', { textContent: pick(text) })));
    renderTiles();
    renderItems();
    renderResult();
  }

  $('more-tiles').addEventListener('click', () => {
    allTiles = true;
    renderTiles();
    renderResult();
    $('tiles').children[FIRST.length].focus();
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
    $('tiles').firstElementChild.focus();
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
