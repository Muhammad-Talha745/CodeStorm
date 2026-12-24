import { calculateBill, homeUnits, roundUnits, rupees } from '/shared/bill.js';
import { loadHome } from '/shared/home.js';
import { getLang, onLangChange, pick } from '/shared/lang.js';
import { showToast } from '/shared/layout.js';
import {
  formatDurationParts,
  formatTime12h,
  getKarachiParts,
  getNextCutInfo,
  getTodayCuts,
} from '/schedule/schedule-logic.js';

const STORAGE_AREA = 'bb.schedule.areaId';
const STORAGE_LABEL = 'bb.schedule.areaLabel';
const FEATURED_IDS = [
  'airport-block-5-rmu',
  'korangi-town-abu-zar-bakery',
  'north-nazimabad-nazimabad-post-office',
  'orangi-town-rk-studio',
  'baldia-mominabad',
  'kda-fancy-height',
  'landhi-ali-brohi-rmu',
  'west-wharf-sea-mill',
];

const DAYS = {
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  roman: ['Itwaar', 'Peer', 'Mangal', 'Budh', 'Jumerat', 'Jummah', 'Hafta'],
  ur: ['اتوار', 'پیر', 'منگل', 'بدھ', 'جمعرات', 'جمعہ', 'ہفتہ'],
};

const T = {
  protected: {
    en: 'Protected home (≤200 units in each of last 6 months)',
    ur: 'پروٹیکٹڈ گھر (پچھلے 6 مہینوں میں ہر ماہ 200 یا کم یونٹ)',
    roman: 'Protected ghar (pichlay 6 mahinon mein har mah 200 ya kam units)',
  },
  none: { en: 'Unprotected home', ur: 'ان پروٹیکٹڈ گھر', roman: 'Unprotected ghar' },
  units: { en: 'units', ur: 'یونٹ', roman: 'units' },
  cost: { en: 'One more unit costs', ur: 'ایک یونٹ زیادہ کا خرچ', roman: 'Ek unit zyada ka kharcha' },
  powerOn: { en: 'Power ON', ur: 'بجلی موجود ہے', roman: 'Bijli ON hai' },
  outageActive: { en: 'Outage Active', ur: 'لوڈ شیڈنگ جاری', roman: 'Load-shedding jari' },
  nextOutageIn: { en: 'Next scheduled outage in', ur: 'اگلی لوڈ شیڈنگ میں باقی وقت', roman: 'Agli load-shedding mein baqi waqt' },
  powerBackIn: { en: 'Scheduled power return in', ur: 'بجلی بحال ہونے میں باقی وقت', roman: 'Bijli wapas aane mein baqi waqt' },
  effectiveFrom: (d) => ({
    en: `K-Electric schedule effective ${d} · Times may vary`,
    ur: `کے الیکٹرک شیڈول از ${d} · اوقات میں فرق ممکن`,
    roman: `K-Electric schedule ${d} se · Waqt badal sakta hai`,
  }),
  cyclesTag: (n) => ({
    en: `${n} Daily Cycles · K-Electric`,
    ur: `روزانہ ${n} سائیکل · کے الیکٹرک`,
    roman: `Rozana ${n} cycles · K-Electric`,
  }),
  remind: { en: 'Remind (15m)', ur: 'الرٹ (15م)', roman: 'Alert (15m)' },
  reminderSet: (time) => ({
    en: `Reminder set 15 min before ${time}`,
    ur: `${time} سے 15 منٹ پہلے یاد دہانی سیٹ ہو گئی`,
    roman: `${time} se 15 minute pehle reminder set ho gaya`,
  }),
  reminderOff: (time) => ({
    en: `Reminder turned off for ${time}`,
    ur: `${time} کا الرٹ بند کر دیا گیا`,
    roman: `${time} ka reminder band kar diya gaya`,
  }),
  statusActive: { en: 'Active', ur: 'جاری', roman: 'Jari' },
  statusUpcoming: { en: 'Upcoming', ur: 'آنے والا', roman: 'Aane wala' },
  statusPast: { en: 'Completed', ur: 'مکمل', roman: 'Mukammal' },
  snapProtected: { en: 'Protected Slab', ur: 'پروٹیکٹڈ سلیب', roman: 'Protected Slab' },
  snapUnprotected: { en: 'Unprotected Slab', ur: 'ان پروٹیکٹڈ سلیب', roman: 'Unprotected Slab' },
  snapHigh: { en: 'High Tariff Slab', ur: 'زیادہ ٹیرف سلیب', roman: 'High Tariff Slab' },
  snapSampleNote: {
    en: 'Showing the 201-unit sample Karachi home. Add your own appliances in the Estimator.',
    ur: 'یہ 201 یونٹ والے فرضی کراچی گھر کا حساب ہے۔ اپنے آلات شامل کریں۔',
    roman: 'Yeh 201-unit wale sample Karachi ghar ka hisaab hai. Apne appliances add karein.',
  },
  snapLiveNote: (kw, left) => ({
    en: left > 0
      ? `${kw} kW meter · ${left} units left before the 200-unit protected limit.`
      : `${kw} kW meter · Over 200 units. Open Savings Plan to see how to drop a slab.`,
    ur: left > 0
      ? `${kw} کلو واٹ میٹر · 200 یونٹ کی حد سے ${left} یونٹ کم ہیں۔`
      : `${kw} کلو واٹ میٹر · 200 یونٹ سے زیادہ۔ بچت پلان دیکھیں۔`,
    roman: left > 0
      ? `${kw} kW meter · 200 units ki hadd se ${left} units kam hain.`
      : `${kw} kW meter · 200 units se zyada. Slab neeche laane ke liye Savings Plan dekhein.`,
  }),
};

const el = (tag, className, ...children) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
};
const ltr = (text) => Object.assign(el('bdi', '', text), { dir: 'ltr' });

function fmtCountdown(ms) {
  const { days, hours, minutes, seconds } = formatDurationParts(ms);
  const pad = (n) => String(n).padStart(2, '0');
  if (days > 0) return `${days}d ${pad(hours)}h ${pad(minutes)}m`;
  return `${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`;
}

// ---- 1. Tariff Jump Comparison & Home Bill Snapshot
const box = document.getElementById('jump');
let tariffData = null;
let appliancesData = null;

function renderJump() {
  if (!tariffData || !box) return;
  const bill = (units, history) => calculateBill({ units, kw: 2, history, phase: 'single' }, tariffData).total;
  const tallest = bill(201, 'none');

  box.replaceChildren(...['protected', 'none'].map((history) => {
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
}

function renderSnapshot() {
  if (!tariffData || !appliancesData) return;
  const ids = appliancesData.appliances.map((a) => a.id);
  const saved = loadHome(ids);
  const usingSample = saved.items.length === 0;
  const home = usingSample ? appliancesData.sample : saved;
  const units = roundUnits(homeUnits(home.items, home.days));
  const bill = calculateBill({ ...home, units }, tariffData);

  document.getElementById('snap-total').textContent = rupees(bill.total);
  document.getElementById('snap-units').textContent = `${units} kWh`;

  const badge = document.getElementById('snap-badge');
  if (units <= 200 && bill.className !== 'unprotected') {
    badge.className = 'badge badge-emerald';
    badge.textContent = pick(T.snapProtected);
  } else if (units <= 300) {
    badge.className = 'badge badge-amber';
    badge.textContent = pick(T.snapUnprotected);
  } else {
    badge.className = 'badge badge-danger';
    badge.textContent = pick(T.snapHigh);
  }

  const note = document.getElementById('snap-note');
  note.textContent = usingSample ? pick(T.snapSampleNote) : pick(T.snapLiveNote(home.kw, Math.max(0, 200 - units)));
}

try {
  const [tariffRes, appRes] = await Promise.all([fetch('/data/tariff.json'), fetch('/data/appliances.json')]);
  if (tariffRes.ok) tariffData = await tariffRes.json();
  if (appRes.ok) appliancesData = await appRes.json();
  renderJump();
  renderSnapshot();
} catch (err) {
  console.error(err);
  document.getElementById('jump-section').hidden = true;
}

// ---- 2. Live Power Status & Today's Timeline (wired to real 651 KE feeders)
const feederSelect = document.getElementById('overview-feeder');
let activeSchedule = null;
const remindedSlots = new Set();

function renderPowerCard() {
  if (!activeSchedule) return;
  const now = new Date();
  const lang = getLang();
  const dayNames = DAYS[lang] ?? DAYS.en;
  const { activeCut, nextCut } = getNextCutInfo(activeSchedule.slots, now);

  document.getElementById('power-feeder-label')?.remove();
  const titleEl = document.getElementById('power-status-title');
  titleEl.replaceChildren(ltr(`${activeSchedule.area.name} · ${activeSchedule.area.grid}`));
  document.getElementById('power-category').textContent = pick(T.cyclesTag(activeSchedule.slots.length));
  document.getElementById('power-effective').textContent = pick(T.effectiveFrom(activeSchedule.validFrom));

  const pill = document.getElementById('power-badge');
  const dot = document.getElementById('power-dot');
  const statusText = document.getElementById('power-status-text');
  const kicker = document.getElementById('power-countdown-label');
  const clock = document.getElementById('power-countdown');
  const win = document.getElementById('power-window');

  if (activeCut) {
    pill.className = 'power-pill power-pill-outage';
    dot.className = 'status-dot status-dot-amber';
    statusText.textContent = pick(T.outageActive);
    kicker.textContent = pick(T.powerBackIn);
    clock.classList.add('power-countdown-active');
    clock.textContent = fmtCountdown(activeCut.endUtc - now.getTime());
    win.replaceChildren(ltr(`${formatTime12h(activeCut.start)} – ${formatTime12h(activeCut.end)}`));
  } else if (nextCut) {
    pill.className = 'power-pill power-pill-on';
    dot.className = 'status-dot status-dot-emerald';
    statusText.textContent = pick(T.powerOn);
    kicker.textContent = pick(T.nextOutageIn);
    clock.classList.remove('power-countdown-active');
    clock.textContent = fmtCountdown(nextCut.startUtc - now.getTime());
    win.replaceChildren(`${dayNames[nextCut.dayOfWeek]} · `, ltr(`${formatTime12h(nextCut.start)} – ${formatTime12h(nextCut.end)}`));
  }

  const todayParts = getKarachiParts(now);
  document.getElementById('overview-date').textContent = todayParts.dateStr;

  const list = document.getElementById('overview-timeline');
  const todayCuts = getTodayCuts(activeSchedule.slots, now);
  list.replaceChildren(...todayCuts.map((cut) => {
    const key = `${activeSchedule.area.id}-${cut.start}-${cut.end}`;
    const rangeStr = `${formatTime12h(cut.start)} – ${formatTime12h(cut.end)}`;
    const li = el('li', `timeline-item timeline-item-${cut.status}`);

    const badgeClass = cut.status === 'active' ? 'badge-amber' : cut.status === 'upcoming' ? 'badge-slate' : 'badge-slate';
    const badgeLabel = cut.status === 'active' ? pick(T.statusActive) : cut.status === 'upcoming' ? pick(T.statusUpcoming) : pick(T.statusPast);

    const left = el('div', 'timeline-time-col',
      el('span', 'timeline-time mono', rangeStr),
      el('span', `badge ${badgeClass}`, badgeLabel));

    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = remindedSlots.has(key);
    cb.disabled = cut.status === 'past';
    cb.addEventListener('change', () => {
      if (cb.checked) {
        remindedSlots.add(key);
        showToast(pick(T.reminderSet(formatTime12h(cut.start))));
      } else {
        remindedSlots.delete(key);
        showToast(pick(T.reminderOff(formatTime12h(cut.start))));
      }
    });

    const toggle = el('label', 'bb-switch',
      cb,
      el('span', 'bb-switch-track'),
      el('span', '', pick(T.remind)));

    li.append(left, toggle);
    return li;
  }));
}

async function loadFeeder(areaId, persist = false) {
  try {
    const res = await fetch(`/api/schedule?area=${encodeURIComponent(areaId)}`);
    if (!res.ok) return;
    activeSchedule = await res.json();
    if (persist) {
      try {
        localStorage.setItem(STORAGE_AREA, areaId);
        localStorage.setItem(STORAGE_LABEL, activeSchedule.area.name);
      } catch { /* ignore */ }
      window.dispatchEvent(new CustomEvent('bb:area-changed', { detail: { name: activeSchedule.area.name } }));
    }
    renderPowerCard();
  } catch { /* schedule optional */ }
}

async function initPowerCard() {
  if (!feederSelect) return;
  try {
    const res = await fetch('/api/schedule/areas');
    if (!res.ok) return;
    const { areas } = await res.json();
    if (!areas?.length) return;

    let savedId = null;
    try { savedId = localStorage.getItem(STORAGE_AREA); } catch { /* ignore */ }

    const byId = new Map(areas.map((a) => [a.id, a]));
    const picks = [];
    if (savedId && byId.has(savedId)) picks.push(byId.get(savedId));
    for (const id of FEATURED_IDS) {
      if (byId.has(id) && !picks.some((p) => p.id === id)) picks.push(byId.get(id));
    }
    if (picks.length === 0) picks.push(...areas.slice(0, 8));

    feederSelect.replaceChildren(...picks.map((a) => {
      const opt = document.createElement('option');
      opt.value = a.id;
      opt.textContent = `${a.grid} — ${a.name}`;
      return opt;
    }));

    const initialId = picks[0].id;
    feederSelect.value = initialId;
    feederSelect.addEventListener('change', () => loadFeeder(feederSelect.value, true));
    await loadFeeder(initialId, false);
    setInterval(renderPowerCard, 1000);
  } catch { /* ignore */ }
}

initPowerCard();

onLangChange(() => {
  renderJump();
  renderSnapshot();
  renderPowerCard();
});
