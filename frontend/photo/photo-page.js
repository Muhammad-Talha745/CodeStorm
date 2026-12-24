import { rupees } from '/shared/bill.js';
import { compareTotal, justOverSlab } from '/shared/bill-check.js';
import { FIELDS, isUsable } from '/shared/bill-numbers.js';
import { isValid as isValidForHome, loadHome, saveHome } from '/shared/home.js';
import { getLang, onLangChange, pick, setLang } from '/shared/lang.js';
import { showToast } from '/shared/layout.js';
import { bdi, el, fill } from '/shared/slab-text.js';
import { drawMarks, finishedPhoto, loadPhoto, toBox } from './cover.js';

const T = {
  fields: {
    units: { en: 'Units used', ur: 'استعمال شدہ یونٹ', roman: 'Istemal shuda units' },
    sanctionedLoadKw: { en: 'Sanctioned load (kW)', ur: 'منظور شدہ لوڈ (کلو واٹ)', roman: 'Sanctioned load (kW)' },
    billMonth: { en: 'Bill month', ur: 'بل کا مہینہ', roman: 'Bill ka mahina' },
    energy: { en: 'Electricity charges', ur: 'بجلی کی قیمت', roman: 'Bijli ki qeemat' },
    fixed: { en: 'Fixed charge', ur: 'فکسڈ چارج', roman: 'Fixed charge' },
    fuel: { en: 'Fuel adjustment (FCA)', ur: 'فیول ایڈجسٹمنٹ (FCA)', roman: 'Fuel adjustment (FCA)' },
    quarterly: { en: 'Quarterly adjustment (QTA)', ur: 'سہ ماہی ایڈجسٹمنٹ (QTA)', roman: 'Quarterly adjustment (QTA)' },
    surcharge: { en: 'Surcharge', ur: 'سرچارج', roman: 'Surcharge' },
    duty: { en: 'Electricity duty', ur: 'بجلی ڈیوٹی', roman: 'Bijli duty' },
    gst: { en: 'Sales tax (GST)', ur: 'سیلز ٹیکس (جی ایس ٹی)', roman: 'Sales tax (GST)' },
    total: { en: 'Total for this month', ur: 'اس مہینے کا کل بل', roman: 'Is mahine ka kul bill' },
  },
  rs: { en: 'Rs', ur: 'روپے', roman: 'Rs' },
  range: { en: 'Write a number from {min} to {max}, or leave it empty.', ur: '{min} سے {max} تک نمبر لکھیں، یا خالی چھوڑ دیں۔', roman: '{min} se {max} tak number likhein, ya khali chhor dein.' },
  month: { en: 'Write the month like 2026-12, or leave it empty.', ur: 'مہینہ یوں لکھیں: 2026-12، یا خالی چھوڑ دیں۔', roman: 'Mahina yun likhein: 2026-12, ya khali chhor dein.' },
  helpRead: {
    en: 'The computer can make mistakes. Compare every number with your bill and correct it. Empty boxes could not be read.',
    ur: 'کمپیوٹر سے غلطی ہو سکتی ہے۔ ہر نمبر اپنے بل سے ملائیں اور درست کریں۔ خالی خانے پڑھے نہیں جا سکے۔',
    roman: 'Computer se ghalti ho sakti hai. Har number apne bill se milayein aur theek karein. Khali khanay parhe nahi ja sake.',
  },
  helpType: {
    en: 'Copy the numbers from your bill. Leave a box empty if you cannot find it.',
    ur: 'اپنے بل سے نمبر لکھیں۔ جو نہ ملے اسے خالی چھوڑ دیں۔',
    roman: 'Apne bill se number likhein. Jo na mile use khali chhor dein.',
  },
  reading: { en: 'Reading the photo. This can take 20 seconds.', ur: 'تصویر پڑھی جا رہی ہے۔ 20 سیکنڈ لگ سکتے ہیں۔', roman: 'Photo parhi ja rahi hai. 20 second lag sakte hain.' },
  errors: {
    open: { en: 'This photo could not be opened. Try a JPEG or PNG photo, or type the numbers.', ur: 'یہ تصویر نہیں کھل سکی۔ JPEG یا PNG تصویر آزمائیں، یا نمبر خود لکھیں۔', roman: 'Yeh photo nahi khul saki. JPEG ya PNG photo try karein, ya number khud likhein.' },
    failed: { en: 'The photo could not be read. Please type the numbers below.', ur: 'تصویر نہیں پڑھی جا سکی۔ نیچے نمبر خود لکھ دیں۔', roman: 'Photo nahi parhi ja saki. Neechay number khud likh dein.' },
    notBill: { en: 'We could not find electricity bill numbers in this photo. Type them below, or start again with a clearer photo.', ur: 'اس تصویر میں بجلی کے بل کے نمبر نہیں ملے۔ نیچے خود لکھیں، یا زیادہ صاف تصویر سے دوبارہ شروع کریں۔', roman: 'Is photo mein bijli ke bill ke number nahi mile. Neechay khud likhein, ya zyada saaf photo se dobara shuru karein.' },
    busy: { en: 'The photo reader is busy. Type the numbers below, or try again in a minute.', ur: 'تصویر پڑھنے والا نظام مصروف ہے۔ نیچے نمبر خود لکھیں، یا ایک منٹ بعد دوبارہ کوشش کریں۔', roman: 'Photo parhne wala system masroof hai. Neechay number khud likhein, ya ek minute baad dobara koshish karein.' },
    empty: { en: 'Write at least one number.', ur: 'کم از کم ایک نمبر لکھیں۔', roman: 'Kam az kam ek number likhein.' },
    fix: { en: 'Please correct the boxes marked in red.', ur: 'سرخ خانے درست کریں۔', roman: 'Laal khanay theek karein.' },
    explainBusy: { en: 'The explanations are busy. Wait a minute, then press "Change the numbers" and confirm them again. Your numbers are shown below.', ur: 'وضاحت کا نظام مصروف ہے۔ ایک منٹ رکیں، پھر "نمبر بدلیں" دبا کر نمبروں کی دوبارہ تصدیق کریں۔ آپ کے نمبر نیچے ہیں۔', roman: 'Wazahat ka system masroof hai. Ek minute rukein, phir "Number badlein" daba kar number dobara confirm karein. Aap ke number neechay hain.' },
    explain: { en: 'The explanations did not load. Check your internet. Your numbers are shown below.', ur: 'وضاحت لوڈ نہیں ہوئی۔ انٹرنیٹ دیکھیں۔ آپ کے نمبر نیچے ہیں۔', roman: 'Wazahat load nahi hui. Internet dekhein. Aap ke number neechay hain.' },
  },
  over: {
    en: 'You used {over} units over {limit}. Staying at {limit} or less next month keeps you out of this higher rate.',
    ur: 'آپ {limit} یونٹ سے {over} یونٹ اوپر گئے۔ اگلے مہینے {limit} یا کم رکھیں تو یہ مہنگا ریٹ نہیں لگے گا۔',
    roman: 'Aap {limit} units se {over} units upar gaye. Aglay mahine {limit} ya kam rakhein to yeh mehnga rate nahi lagega.',
  },
  sumOk: { en: 'The lines add up to the total.', ur: 'سب لائنوں کا جمع کل رقم کے برابر ہے۔', roman: 'Sab lines ka jama kul raqam ke barabar hai.' },
  sumClose: {
    en: 'The lines almost add up to the total. The difference is {gap}, which can come from rounding.',
    ur: 'لائنوں کا جمع کل رقم کے قریب ہے۔ فرق {gap} ہے، جو رقم کو پورا کرنے سے آ سکتا ہے۔',
    roman: 'Lines ka jama kul raqam ke qareeb hai. Farq {gap} hai, jo raqam ko poora karne se aa sakta hai.',
  },
  sumOff: {
    en: 'The lines add up to {sum}, but the total is {total}. Check the numbers. If they are right, your bill has other charges too.',
    ur: 'لائنوں کا جمع {sum} ہے، لیکن کل رقم {total} ہے۔ نمبر چیک کریں۔ اگر درست ہیں تو بل میں اور چارج بھی ہیں۔',
    roman: 'Lines ka jama {sum} hai, lekin kul raqam {total} hai. Number check karein. Agar theek hain to bill mein aur charges bhi hain.',
  },
  byGemini: { en: 'Explanations written by Gemini AI (may contain mistakes). Numbers shown are the ones you verified.', ur: 'وضاحت Gemini AI نے لکھی ہے اور اس میں غلطی ہو سکتی ہے۔ نمبر وہی ہیں جو آپ نے چیک کیے۔', roman: 'Wazahat Gemini AI ne likhi hai aur is mein ghalti ho sakti hai. Number wohi hain jo aap ne check kiye.' },
  byUs: { en: 'Explanations written by Bijli Buddy. Numbers shown are the ones you verified.', ur: 'وضاحت بجلی بڈی نے لکھی ہے۔ نمبر وہی ہیں جو آپ نے چیک کیے۔', roman: 'Wazahat Bijli Buddy ne likhi hai. Number wohi hain jo aap ne check kiye.' },
  useLoad: { en: 'Use {kw} kW in Bill Estimator', ur: 'بل اندازے میں {kw} کلو واٹ لگائیں', roman: 'Bill Estimator mein {kw} kW lagayein' },
  usedLoad: { en: 'Saved {kw} kW to your Bill Estimator.', ur: '{kw} کلو واٹ بل اندازے میں محفوظ ہو گیا۔', roman: '{kw} kW Bill Estimator mein save ho gaya.' },
  openBill: { en: 'Open Bill Estimator →', ur: 'بل کا اندازہ کھولیں ←', roman: 'Bill Estimator kholein →' },
  photo: { en: 'Your bill photo', ur: 'آپ کے بل کی تصویر', roman: 'Aap ke bill ki photo' },
  splitTitle: { en: 'Actual Electricity vs. Taxes, Fuel & Surcharges', ur: 'اصل بجلی بمقابلہ ٹیکسز، فیول اور سرچارجز', roman: 'Asal Bijli vs. Taxes, Fuel aur Surcharges' },
  splitElec: { en: 'Electricity', ur: 'اصل بجلی', roman: 'Asal Bijli' },
  splitTax: { en: 'Taxes & Adjustments', ur: 'ٹیکسز اور ایڈجسٹمنٹ', roman: 'Taxes aur Adjustments' },
  billAnalyzed: { en: 'Bill analysis ready', ur: 'بل کا تجزیہ تیار ہے', roman: 'Bill ka tajziya tayyar hai' },
};

const NAMES = Object.keys(FIELDS);
const NOT_MONEY = ['units', 'sanctionedLoadKw', 'billMonth'];

const $ = (id) => document.getElementById(id);
const getJson = async (url) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res.json();
};

let step = 'start';
let message = null;
let photo = null;
let marks = [];
let finished = null;
let previewUrl = null;
let isSample = false;
let wasRead = false;
let entries = {};
let mistakes = [];
let numbers = null;
let explained = null;
let loadSaved = false;
let tariff = null;
let appliances = null;
let sending = null;
let turn = 0;

function show(next, error = null) {
  turn += 1;
  sending?.abort();
  sending = null;
  step = next;
  message = error;
  for (const node of document.querySelectorAll('[data-step]')) node.hidden = node.id !== `step-${next}`;
  $('send').disabled = !$('agree').checked;
  $('reading').textContent = '';
  renderTexts();
  $(`step-${next}`).querySelector('h2[tabindex]')?.focus();
  window.scrollTo(0, 0);
}

function updateLangTabs() {
  const cur = getLang();
  for (const btn of document.querySelectorAll('[data-lang-tab]')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.langTab === cur));
  }
}

function renderTexts() {
  updateLangTabs();
  $('sample-note').hidden = !isSample || step === 'start';
  $('message').hidden = message === null;
  $('message').textContent = message ? pick(message) : '';
  $('canvas').setAttribute('aria-label', pick(T.photo));
  for (const id of ['preview', 'preview-again']) $(id).alt = pick(T.photo);
  if (step === 'numbers') renderForm();
  if (step === 'result') renderResult();
}

function restart() {
  setFinished(null);
  photo = null;
  marks = [];
  entries = {};
  mistakes = [];
  numbers = null;
  explained = null;
  $('canvas').width = $('canvas').height = 0;
  for (const id of ['fields', 'lines', 'slab-note', 'sum-note', 'used-load', 'use-load', 'split-card']) $(id).replaceChildren();
  $('split-card').hidden = true;
  wasRead = false;
  isSample = false;
  $('file').value = '';
  show('start');
}

// ---- Choosing and covering

async function open(source, sample = false) {
  const mine = ++turn;
  try {
    const loaded = await loadPhoto(source);
    if (mine !== turn) return;
    photo = loaded;
    isSample = sample;
    marks = [];
    document.querySelector('[name="tool"][value="cover"]').checked = true;
    show('cover');
    draw();
  } catch {
    if (mine === turn) show('start', T.errors.open);
  }
  $('file').value = '';
}

function draw(extra) {
  drawMarks($('canvas'), photo, extra ? [...marks, extra] : marks);
  $('undo').disabled = marks.length === 0;
}

let dragFrom = null;
const pointIn = (event) => {
  const canvas = $('canvas');
  const edge = canvas.clientLeft;
  const area = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - area.left - edge) * canvas.width) / canvas.clientWidth,
    y: ((event.clientY - area.top - edge) * canvas.height) / canvas.clientHeight,
  };
};
const markTo = (event) => ({ tool: document.querySelector('[name="tool"]:checked').value, box: toBox(dragFrom, pointIn(event), photo) });

$('canvas').addEventListener('pointerdown', (event) => {
  if (dragFrom || event.button !== 0) return;
  dragFrom = pointIn(event);
  $('canvas').setPointerCapture(event.pointerId);
});
$('canvas').addEventListener('pointermove', (event) => { if (dragFrom && event.isPrimary) draw(markTo(event)); });
$('canvas').addEventListener('pointerup', (event) => {
  if (!dragFrom || !event.isPrimary) return;
  const mark = markTo(event);
  dragFrom = null;
  const least = Math.max(photo.width, photo.height) / 100;
  if (mark.box.w >= least && mark.box.h >= least) marks.push(mark);
  draw();
});
$('canvas').addEventListener('pointercancel', () => { dragFrom = null; draw(); });

// ---- Checking and sending

function setFinished(blob) {
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  finished = blob;
  previewUrl = blob && URL.createObjectURL(blob);
  for (const id of ['preview', 'preview-again']) {
    if (previewUrl) $(id).src = previewUrl;
    else $(id).removeAttribute('src');
  }
}

async function preview() {
  const mine = ++turn;
  const blob = await finishedPhoto(photo, marks).catch(() => null);
  if (mine !== turn) return;
  if (!blob) return show('start', T.errors.open);
  setFinished(blob);
  $('agree').checked = false;
  $('nothing-covered').hidden = marks.length > 0;
  show('send');
}

async function send() {
  if (sending || !$('agree').checked) return;
  const mine = ++turn;
  sending = new AbortController();
  $('send').disabled = true;
  $('reading').textContent = pick(T.reading);
  let read = null;
  let error = null;
  try {
    const headers = { 'content-type': 'image/jpeg' };
    if (!$('test-mode').hidden) headers['X-Fake-Reply'] = $('fake-reply').value;
    const res = await fetch('/api/bill-photo', { method: 'POST', headers, body: finished, signal: AbortSignal.any([sending.signal, AbortSignal.timeout(30_000)]) });
    const body = await res.json();
    if (res.ok) read = body.numbers;
    else error = { NOT_A_BILL: T.errors.notBill, TOO_MANY: T.errors.busy }[body.error?.code] ?? T.errors.failed;
  } catch {
    error = T.errors.failed;
  }
  if (mine !== turn) return;
  if (!$('test-mode').hidden) isSample = true;
  toNumbers(read, error);
}

function toNumbers(read, error) {
  if (!read) isSample = false;
  wasRead = read !== null;
  entries = Object.fromEntries(NAMES.map((name) => [name, read?.[name] ?? '']));
  mistakes = [];
  show('numbers', error);
}

// ---- Correcting

function valueOf(name) {
  const text = String(entries[name]).trim();
  if (text === '') return null;
  const value = FIELDS[name].month ? text : Number(text);
  return isUsable(FIELDS[name], value) ? value : undefined;
}

function renderForm() {
  $('numbers-help').textContent = pick(wasRead ? T.helpRead : T.helpType);
  $('photo-again').hidden = !finished;
  $('fields').replaceChildren(...NAMES.map((name) => {
    const { month, min, max } = FIELDS[name];
    const input = el('input', { name, value: entries[name], type: month ? 'month' : 'number', step: 'any', placeholder: month ? '2026-12' : '' });
    input.dir = 'ltr';
    if (!month) input.inputMode = min < 0 ? 'text' : 'decimal';
    input.addEventListener('input', () => {
      entries[name] = input.validity.badInput ? '?' : input.value;
      if (mistakes.includes(name) && valueOf(name) !== undefined) {
        mistakes = mistakes.filter((other) => other !== name);
        mark();
      }
    });
    const help = el('small', { id: `help-${name}` });
    const mark = () => {
      const wrong = mistakes.includes(name);
      input.setAttribute('aria-invalid', String(wrong));
      if (wrong) input.setAttribute('aria-describedby', help.id);
      else input.removeAttribute('aria-describedby');
      help.hidden = !wrong;
      help.replaceChildren(...(month ? [pick(T.month)] : fill(T.range, { min, max })));
    };
    mark();
    const label = pick(T.fields[name]) + (NOT_MONEY.includes(name) ? '' : ` (${pick(T.rs)})`);
    return el('label', { className: 'field' }, el('span', { textContent: label }), input, help);
  }));
}

function confirmNumbers(event) {
  event.preventDefault();
  mistakes = NAMES.filter((name) => valueOf(name) === undefined);
  const values = Object.fromEntries(NAMES.map((name) => [name, valueOf(name)]));
  if (mistakes.length > 0 || NAMES.every((name) => values[name] === null)) {
    message = mistakes.length > 0 ? T.errors.fix : T.errors.empty;
    renderTexts();
    $('fields').querySelector(mistakes.length > 0 ? '[aria-invalid="true"]' : 'input').focus();
    return;
  }
  numbers = values;
  loadSaved = false;
  show('result');
  explain();
}

// ---- Result

async function explain(silent = false) {
  const mine = ++turn;
  explained = null;
  message = null;
  let problem = T.errors.explain;
  $('explain-skeleton').hidden = false;
  renderTexts();
  try {
    const res = await fetch('/api/bill-explain', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ numbers, language: getLang() }), signal: AbortSignal.timeout(30_000),
    });
    if (res.status === 429) problem = T.errors.explainBusy;
    if (!res.ok) throw new Error(res.status);
    const body = await res.json();
    if (mine !== turn) return;
    explained = body;
    if (!silent) showToast(pick(T.billAnalyzed));
  } catch {
    if (mine !== turn) return;
    message = problem;
  }
  $('explain-skeleton').hidden = true;
  renderTexts();
}

function amountText(name) {
  if (name === 'billMonth') {
    const [year, month] = numbers.billMonth.split('-').map(Number);
    return new Intl.DateTimeFormat(getLang() === 'ur' ? 'ur-PK' : 'en-GB', { month: 'long', year: 'numeric', numberingSystem: 'latn', timeZone: 'UTC' }).format(Date.UTC(year, month - 1));
  }
  const value = numbers[name];
  if (name === 'units') return value.toLocaleString('en-US');
  if (name === 'sanctionedLoadKw') return `${value} kW`;
  return value < 0 ? `- ${rupees(-value, 2)}` : rupees(value, 2);
}

function renderSplitBar() {
  const card = $('split-card');
  const elec = Math.max(0, Number(numbers?.energy) || 0);
  const extras = ['fixed', 'fuel', 'quarterly', 'surcharge', 'duty', 'gst']
    .reduce((sum, key) => sum + Math.max(0, Number(numbers?.[key]) || 0), 0);
  const total = elec + extras;
  if (total <= 0 || elec <= 0) {
    card.hidden = true;
    return;
  }
  const elecPct = Math.round((elec / total) * 100);
  const taxPct = 100 - elecPct;

  const elecBar = el('div', { className: 'photo-split-elec' });
  elecBar.style.width = `${elecPct}%`;
  const taxBar = el('div', { className: 'photo-split-tax' });
  taxBar.style.width = `${taxPct}%`;

  const elecDot = el('span', { className: 'photo-legend-dot' });
  elecDot.style.background = 'var(--navy)';
  const taxDot = el('span', { className: 'photo-legend-dot' });
  taxDot.style.background = 'var(--amber-bright)';

  card.hidden = false;
  card.replaceChildren(
    el('div', { className: 'photo-split-title', textContent: pick(T.splitTitle) }),
    el('div', { className: 'photo-split-bar' }, elecBar, taxBar),
    el('div', { className: 'photo-split-legend' },
      el('span', { className: 'photo-legend-item' }, elecDot, `${pick(T.splitElec)}: `, bdi(`${elecPct}% (${rupees(elec)})`)),
      el('span', { className: 'photo-legend-item' }, taxDot, `${pick(T.splitTax)}: `, bdi(`${taxPct}% (${rupees(extras)})`)))
  );
}

function renderResult() {
  renderSplitBar();

  $('lines').replaceChildren(...NAMES.filter((name) => numbers[name] !== null).map((name) =>
    el('li', {},
      el('div', { className: 'photo-line' }, el('span', { textContent: pick(T.fields[name]) }), name === 'billMonth' ? el('span', { textContent: amountText(name) }) : bdi(amountText(name))),
      el('p', { textContent: explained?.lines.find((line) => line.field === name)?.text ?? '' }))));
  $('source-note').textContent = explained ? pick(explained.source === 'gemini' ? T.byGemini : T.byUs) : '';

  const total = compareTotal(numbers);
  $('sum-note').hidden = total === null;
  if (total) $('sum-note').replaceChildren(...fill({ exact: T.sumOk, close: T.sumClose, off: T.sumOff }[total.match],
    { gap: rupees(total.gap, 2), sum: rupees(total.sum), total: rupees(numbers.total) }));
  const over = tariff && justOverSlab(numbers.units, tariff);
  $('slab-note').hidden = !over;
  if (over) $('slab-note').replaceChildren(...fill(T.over, over));

  const kw = numbers.sanctionedLoadKw;
  $('use-load').hidden = !appliances || kw === null || !isValidForHome('kw', kw) || loadSaved || isSample;
  $('use-load').replaceChildren(el('span', {}, ...fill(T.useLoad, { kw })));
  if (loadSaved) {
    $('used-load').replaceChildren(...fill(T.usedLoad, { kw }), ' ', el('a', { href: '/bill/', textContent: pick(T.openBill) }));
  } else {
    $('used-load').replaceChildren();
  }
}

$('type').addEventListener('click', () => toNumbers(null, null));
$('type-instead').addEventListener('click', () => toNumbers(null, null));
$('try-sample-numbers').addEventListener('click', async () => {
  try {
    const sample = await getJson('/photo/sample.json');
    isSample = true;
    wasRead = false;
    numbers = sample.numbers;
    entries = Object.fromEntries(NAMES.map((name) => [name, sample.numbers[name] ?? '']));
    loadSaved = false;
    show('result');
    explain();
  } catch {
    show('start', T.errors.explain);
  }
});
$('file').addEventListener('change', () => { if ($('file').files[0]) open($('file').files[0]); });
$('sample').addEventListener('click', () => open('/photo/sample-bill.svg', true));
$('undo').addEventListener('click', () => { marks.pop(); draw(); });
$('to-check').addEventListener('click', preview);
$('back').addEventListener('click', () => { show('cover'); draw(); });
$('agree').addEventListener('change', () => { $('send').disabled = sending !== null || !$('agree').checked; });
$('send').addEventListener('click', send);
$('form').addEventListener('submit', confirmNumbers);
$('edit').addEventListener('click', () => show('numbers'));
$('use-load').addEventListener('click', () => {
  const home = loadHome(appliances);
  home.kw = numbers.sanctionedLoadKw;
  saveHome(home);
  loadSaved = true;
  renderResult();
  showToast(pick(T.usedLoad).replace('{kw}', numbers.sanctionedLoadKw));
});
for (const btn of document.querySelectorAll('[data-lang-tab]')) {
  btn.addEventListener('click', () => setLang(btn.dataset.langTab));
}
for (const button of document.querySelectorAll('[data-restart]')) button.addEventListener('click', restart);
onLangChange(() => {
  if ($('reading').textContent) $('reading').textContent = pick(T.reading);
  renderTexts();
  if (step === 'result') explain(true);
});

[tariff, appliances] = await Promise.all([
  getJson('/data/tariff.json').catch(() => null),
  getJson('/data/appliances.json').then((data) => data.appliances.map((a) => a.id)).catch(() => null),
]);
renderTexts();
