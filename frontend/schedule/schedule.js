import { getLang, onLangChange, pick } from '/shared/lang.js';
import { renderNoMatch } from './no-match.js';
import {
  buildIcsContent,
  filterAreas,
  formatDurationParts,
  formatTime12h,
  getKarachiParts,
  getNextCutInfo,
  getTodayCuts,
  isScheduleExpired,
} from './schedule-logic.js';

const STORAGE_AREA = 'bb.schedule.areaId';
const STORAGE_ALERT = 'bb.schedule.alertMinutes';
const KE_URL = 'https://ke.com.pk/load-shed-schedule/';
const MAX_VISIBLE_RESULTS = 60;
const URDU_SCRIPT_RE = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;
const IS_ANDROID = typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);

const DAYS = {
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  roman: ['Itwaar', 'Peer', 'Mangal', 'Budh', 'Jumerat', 'Jummah', 'Hafta'],
  ur: ['اتوار', 'پیر', 'منگل', 'بدھ', 'جمعرات', 'جمعہ', 'ہفتہ'],
};

const T = {
  searchPlaceholder: { en: 'For example: Korangi', roman: 'Jaise: Korangi', ur: 'جیسے: Korangi' },
  typeInEnglish: {
    en: 'Please type the name in English letters (for example: Korangi, Airport, Baldia).',
    roman: 'Barah-e-karam naam English huroof mein likhein (maslan: Korangi, Airport, Baldia).',
    ur: 'براہ کرم نام انگریزی حروف میں لکھیں (مثلاً: Korangi، Airport، Baldia)۔',
  },
  loadingAreas: {
    en: 'Loading feeders…',
    roman: 'Feeders load ho rahe hain…',
    ur: 'فیڈرز لوڈ ہو رہے ہیں…',
  },
  showingCount: (shown, total) => ({
    en: shown < total ? `Showing ${shown} of ${total} matching areas. Type more to narrow down.` : `${total} area${total === 1 ? '' : 's'} found.`,
    roman: shown < total ? `${total} mein se ${shown} areas dikh rahe hain. Mazeed likhein.` : `${total} area${total === 1 ? '' : 's'} mile.`,
    ur: shown < total ? `${total} میں سے ${shown} علاقے دکھائے جا رہے ہیں۔ مزید لکھیں۔` : `${total} علاقے ملے۔`,
  }),
  gridLabel: (grid) => ({
    en: `Grid: ${grid}`,
    roman: `Grid: ${grid}`,
    ur: `گرڈ: ${grid}`,
  }),
  startDate: (date) => ({
    en: `This schedule started on ${date}.`,
    roman: `Yeh schedule ${date} se laagu hai.`,
    ur: `یہ شیڈول ${date} سے نافذ ہے۔`,
  }),
  timesMayVary: {
    en: 'Real times can change.',
    roman: 'Asal waqt badal sakta hai.',
    ur: 'اصل وقت بدل سکتا ہے۔',
  },
  checkKeLink: {
    en: 'Check K-Electric for a newer schedule',
    roman: 'Naye schedule ke liye K-Electric ki website dekhein',
    ur: 'نئے شیڈول کے لیے کے الیکٹرک کی ویب سائٹ دیکھیں',
  },
  expiredWarning: (validTo) => ({
    en: `This schedule ended on ${validTo} and may be out of date. Please check K-Electric.`,
    roman: `Yeh schedule ${validTo} ko khatam ho chuka hai aur purana ho sakta hai. K-Electric se check karein.`,
    ur: `یہ شیڈول ${validTo} کو ختم ہو چکا ہے اور پرانا ہو سکتا ہے۔ براہ کرم کے الیکٹرک سے تصدیق کریں۔`,
  }),
  sampleNotice: {
    en: 'This is sample data for testing, not real K-Electric timings.',
    roman: 'Yeh sirf test ke liye sample data hai, asal K-Electric timings nahi hain.',
    ur: 'یہ صرف جانچ کے لیے نمونہ ڈیٹا ہے، اصل کے الیکٹرک اوقات نہیں۔',
  },
  cutHappeningNow: {
    en: 'Power cut time now',
    roman: 'Abhi bijli band hone ka waqt hai',
    ur: 'ابھی بجلی بند ہونے کا وقت ہے',
  },
  nextCut: { en: 'Next power cut', roman: 'Agli baar bijli jayegi', ur: 'اگلی بار بجلی جائے گی' },
  startsIn: { en: 'Starts in', roman: 'Baqi waqt', ur: 'باقی وقت' },
  endsIn: { en: 'Should end in', roman: 'Khatam hone mein baqi waqt', ur: 'ختم ہونے میں باقی وقت' },
  until: (time) => ({ en: `Until ${time}`, roman: `${time} tak`, ur: `${time} تک` }),
  afterThat: (nextInfo) => ({ en: `Next one: ${nextInfo}`, roman: `Agli baar: ${nextInfo}`, ur: `اگلی بار: ${nextInfo}` }),
  today: { en: 'Today', roman: 'Aaj', ur: 'آج' },
  tomorrow: { en: 'Tomorrow', roman: 'Kal', ur: 'کل' },
  alertNote: (m) => ({
    en: `Once added, your phone reminds you ${m} minutes before each cut.`,
    roman: `Shamil karne ke baad phone har baar ${m} minute pehle yaad dilayega.`,
    ur: `شامل کرنے کے بعد فون ہر بار ${m} منٹ پہلے یاد دلائے گا۔`,
  }),
  startsAt: (dayName, start, end, overnight) => ({
    en: `${dayName}, ${start} – ${end}${overnight ? ' (next day)' : ''}`,
    roman: `${dayName}, ${start} – ${end}${overnight ? ' (agla din)' : ''}`,
    ur: `${dayName}، ${start} تا ${end}${overnight ? ' (اگلا دن)' : ''}`,
  }),
  statusActive: { en: 'Now', roman: 'Abhi', ur: 'ابھی' },
  statusUpcoming: { en: 'Upcoming', roman: 'Aane wala', ur: 'آنے والا' },
  statusPast: { en: 'Passed', roman: 'Guzar gaya', ur: 'گزر گیا' },
  fromLastNight: {
    en: 'Started last night',
    roman: 'Kal raat shuru hua',
    ur: 'گزشتہ رات شروع ہوا',
  },
  untilTomorrow: {
    en: 'Ends after midnight',
    roman: 'Raat 12 ke baad khatam',
    ur: 'آدھی رات کے بعد ختم',
  },
  noCutsToday: {
    en: 'No cuts listed for today in this schedule. Times may still vary.',
    roman: 'Is schedule mein aaj ke liye koi waqt darj nahi. Phir bhi waqt badal sakta hai.',
    ur: 'اس شیڈول میں آج کے لیے کوئی وقت درج نہیں۔ پھر بھی اوقات بدل سکتے ہیں۔',
  },
  everyDay: { en: 'Every day', roman: 'Rozana', ur: 'روزانہ' },
  minutesBefore: (m) => ({
    en: `${m} minutes before`,
    roman: `${m} minute pehle`,
    ur: `${m} منٹ پہلے`,
  }),
  icsDownloaded: (validTo) => ({
    en: validTo
      ? `Calendar file downloaded. Repeats weekly until ${validTo}.`
      : 'Calendar file downloaded. Repeats weekly for 4 weeks.',
    roman: validTo
      ? `Calendar file download ho gayi. ${validTo} tak har hafte repeat hogi.`
      : 'Calendar file download ho gayi. 4 hafte tak har hafte repeat hogi.',
    ur: validTo
      ? `کیلنڈر فائل ڈاؤن لوڈ ہو گئی۔ ${validTo} تک ہر ہفتے دہرائی جائے گی۔`
      : 'کیلنڈر فائل ڈاؤن لوڈ ہو گئی۔ 4 ہفتوں تک ہر ہفتے دہرائی جائے گی۔',
  }),
  notifyUnsupported: {
    en: 'Alerts do not work in this browser. Use "Add to calendar" instead.',
    roman: 'Is browser mein alert nahi chalta. "Calendar mein add karein" istemal karein.',
    ur: 'یہاں براؤزر الرٹ دستیاب نہیں ہے۔ اس کے بجائے کیلنڈر میں شامل کریں۔',
  },
  notifyDenied: {
    en: 'Alerts are blocked in this browser. Use "Add to calendar" instead.',
    roman: 'Is browser mein alert block hain. "Calendar mein add karein" istemal karein.',
    ur: 'براؤزر نوٹیفکیشن بند ہیں۔ اس کے بجائے کیلنڈر میں شامل کریں۔',
  },
  notifySet: (mins, time) => ({
    en: `Browser alert set for ${mins} minutes before ${time} (works only while this tab stays open).`,
    roman: `${time} se ${mins} minute pehle browser alert lag gaya (sirf jab yeh tab khula ho).`,
    ur: `${time} سے ${mins} منٹ پہلے براؤزر الرٹ سیٹ ہو گیا (صرف اس صفحے کے کھلے رہنے تک)۔`,
  }),
  loadError: {
    en: 'Could not load the schedule right now. Please try again.',
    roman: 'Is waqt schedule load nahi ho saka. Dobara koshish karein.',
    ur: 'اس وقت شیڈول لوڈ نہیں ہو سکا۔ براہ کرم دوبارہ کوشش کریں۔',
  },
};

const els = {
  search: document.getElementById('area-search'),
  feederHelp: document.getElementById('feeder-help'),
  clearSearch: document.getElementById('clear-search'),
  searchStatus: document.getElementById('search-status'),
  emptyResult: document.getElementById('empty-result'),
  loadError: document.getElementById('load-error'),
  areaResults: document.getElementById('area-results'),
  scheduleView: document.getElementById('schedule-view'),
  sampleTag: document.getElementById('sample-tag'),
  selectedAreaName: document.getElementById('selected-area-name'),
  selectedAreaGrid: document.getElementById('selected-area-grid'),
  expiredBanner: document.getElementById('expired-banner'),
  metaBanner: document.getElementById('meta-banner'),
  countdownCard: document.getElementById('countdown-card'),
  countdownLabel: document.getElementById('countdown-label'),
  countdownTime: document.getElementById('countdown-time'),
  countdownWhen: document.getElementById('countdown-when'),
  countdownLeft: document.getElementById('countdown-left'),
  alertNote: document.getElementById('alert-note'),
  notifyStatus: document.getElementById('notify-status'),
  countdownDetail: document.getElementById('countdown-detail'),
  todayDate: document.getElementById('today-date'),
  todayList: document.getElementById('today-list'),
  todayEmpty: document.getElementById('today-empty'),
  alertMinutes: document.getElementById('alert-minutes'),
  downloadIcs: document.getElementById('download-ics'),
  browserNotify: document.getElementById('browser-notify'),
  reminderStatus: document.getElementById('reminder-status'),
  weeklyList: document.getElementById('weekly-list'),
};

let allAreas = [];
let areasLoaded = false;
let currentSchedule = null;
let countdownTimer = null;
let browserNotifyTimer = null;
let selectRequestSeq = 0;
let selectController = null;
let lastReminderStatusFn = null;
let statusBox = null; // Where the last reminder message is shown: beside the button that was pressed.

function cancelBrowserNotify() {
  if (browserNotifyTimer) {
    clearTimeout(browserNotifyTimer);
    browserNotifyTimer = null;
  }
}

function setReminderStatus(fn, box = els.reminderStatus) {
  lastReminderStatusFn = fn;
  statusBox = box;
  els.reminderStatus.textContent = '';
  els.notifyStatus.textContent = '';
  if (fn) box.textContent = fn();
}

function ltrSpan(text) {
  const span = document.createElement('bdi');
  span.className = 'schedule-ltr';
  span.dir = 'ltr';
  span.textContent = text;
  return span;
}

/** Replaces a placeholder token in text with an LTR-isolated <bdi> element. */
function appendWithLtrTokens(parent, text, tokens) {
  let remaining = text;
  for (const token of tokens) {
    if (!token) continue;
    const idx = remaining.indexOf(token);
    if (idx === -1) continue;
    if (idx > 0) parent.append(document.createTextNode(remaining.slice(0, idx)));
    parent.append(ltrSpan(token));
    remaining = remaining.slice(idx + token.length);
  }
  if (remaining) parent.append(document.createTextNode(remaining));
}

function readStorage(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

function writeStorage(key, value) {
  try { localStorage.setItem(key, value); } catch { /* ignore private mode */ }
}

function formatCountdown(ms) {
  const { days, hours, minutes, seconds } = formatDurationParts(ms);
  const words = {
    en: ['days', 'hr', 'min', 'sec'], roman: ['din', 'ghantay', 'min', 'sec'], ur: ['دن', 'گھنٹے', 'منٹ', 'سیکنڈ'],
  }[getLang()];
  const parts = [];
  if (days > 0) parts.push(`${days} ${days === 1 && getLang() === 'en' ? 'day' : words[0]}`);
  if (hours > 0 || days > 0) parts.push(`${hours} ${words[1]}`);
  parts.push(`${minutes} ${words[2]}`);
  if (days === 0) parts.push(`${seconds} ${words[3]}`);
  return parts.join(' ');
}

function getAreaDisplayName(area) {
  if (getLang() === 'ur' && area.nameUr) return area.nameUr;
  return area.name;
}

function updateAlertOptions() {
  for (const opt of els.alertMinutes.options) {
    opt.textContent = pick(T.minutesBefore(opt.value));
  }
  els.alertNote.textContent = pick(T.alertNote(els.alertMinutes.value));
}

/** The schedule steps aside while someone is searching, so there is one thing to look at. */
function updateView() {
  els.scheduleView.hidden = !currentSchedule || els.search.value.trim() !== '';
  els.feederHelp.hidden = !els.scheduleView.hidden;
}

function renderSearchResults() {
  const q = els.search.value;
  els.clearSearch.hidden = !q;

  els.areaResults.replaceChildren();
  els.emptyResult.hidden = true;
  updateView();

  // Nothing but the search box until the person types.
  if (!q.trim()) {
    els.searchStatus.textContent = '';
    return;
  }

  if (!areasLoaded) {
    els.searchStatus.textContent = els.loadError.hidden ? pick(T.loadingAreas) : '';
    return;
  }

  const matches = filterAreas(allAreas, q);

  if (matches.length === 0) {
    els.searchStatus.textContent = '';
    if (URDU_SCRIPT_RE.test(q)) {
      els.emptyResult.replaceChildren();
      const p = document.createElement('p');
      appendWithLtrTokens(p, pick(T.typeInEnglish), ['Korangi', 'Airport', 'Baldia']);
      els.emptyResult.append(p);
    } else {
      renderNoMatch(els.emptyResult, {
        areas: allAreas,
        query: q,
        pick,
        onPick: (name) => {
          els.search.value = name;
          renderSearchResults();
          els.search.focus();
        },
      });
    }
    els.emptyResult.hidden = false;
    return;
  }

  const visible = matches.slice(0, MAX_VISIBLE_RESULTS);
  els.searchStatus.textContent = pick(T.showingCount(visible.length, matches.length));

  const frag = document.createDocumentFragment();
  for (const area of visible) {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'schedule-area-btn';
    btn.setAttribute('aria-pressed', String(currentSchedule?.area.id === area.id));
    btn.addEventListener('click', () => selectArea(area.id, true));

    const nameEl = document.createElement('span');
    nameEl.className = 'schedule-area-name';
    if (getLang() === 'ur' && area.nameUr) {
      nameEl.textContent = area.nameUr;
    } else {
      nameEl.append(ltrSpan(area.name));
    }

    const gridEl = document.createElement('span');
    gridEl.className = 'schedule-area-grid';
    appendWithLtrTokens(gridEl, pick(T.gridLabel(area.grid)), [area.grid]);

    btn.append(nameEl, gridEl);
    li.append(btn);
    frag.append(li);
  }
  els.areaResults.append(frag);
}

function renderMeta() {
  const { validFrom, validTo, isSample } = currentSchedule;
  els.sampleTag.hidden = !isSample;

  if (isScheduleExpired(validTo)) {
    els.expiredBanner.replaceChildren();
    appendWithLtrTokens(els.expiredBanner, pick(T.expiredWarning(validTo)), [validTo]);
    els.expiredBanner.hidden = false;
  } else {
    els.expiredBanner.hidden = true;
  }

  els.metaBanner.replaceChildren();

  const p1 = document.createElement('p');
  p1.className = 'schedule-meta-line';
  appendWithLtrTokens(p1, `${pick(T.startDate(validFrom))} ${pick(T.timesMayVary)}`, [validFrom]);
  els.metaBanner.append(p1);

  if (isSample) {
    const pSample = document.createElement('p');
    pSample.className = 'schedule-meta-line';
    pSample.textContent = pick(T.sampleNotice);
    els.metaBanner.append(pSample);
  }

  if (!validTo) {
    const pLink = document.createElement('p');
    pLink.className = 'schedule-meta-line';
    const a = document.createElement('a');
    a.href = KE_URL;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.textContent = pick(T.checkKeLink);
    pLink.append(a);
    els.metaBanner.append(pLink);
  }
}

/** "Today", "Tomorrow" or the name of the day a cut starts on, in Karachi. */
function dayLabel(cut, now) {
  const dateOf = (ms) => getKarachiParts(new Date(ms)).dateStr;
  const starts = dateOf(cut.startUtc);
  if (starts === dateOf(now.getTime())) return pick(T.today);
  if (starts === dateOf(now.getTime() + 24 * 60 * 60 * 1000)) return pick(T.tomorrow);
  return (DAYS[getLang()] ?? DAYS.en)[cut.dayOfWeek];
}

function renderCountdownAndToday() {
  if (!currentSchedule) return;
  const now = new Date();
  const lang = getLang();
  const dayNames = DAYS[lang] ?? DAYS.en;
  const { activeCut, nextCut } = getNextCutInfo(currentSchedule.slots, now);

  if (activeCut) {
    els.countdownCard.classList.add('schedule-countdown-active');
    els.countdownLabel.textContent = pick(T.cutHappeningNow);
    els.countdownLeft.textContent = pick(T.endsIn);
    els.countdownTime.textContent = formatCountdown(activeCut.endUtc - now.getTime());
    const endFmt = formatTime12h(activeCut.end);
    const nextStartFmt = nextCut ? formatTime12h(nextCut.start) : '';
    const nextSummary = nextCut ? `${dayLabel(nextCut, now)} ${nextStartFmt}` : '';
    els.countdownWhen.replaceChildren();
    appendWithLtrTokens(els.countdownWhen, pick(T.until(endFmt)), [endFmt]);
    els.countdownDetail.replaceChildren();
    if (nextCut) appendWithLtrTokens(els.countdownDetail, pick(T.afterThat(nextSummary)), [nextStartFmt]);
  } else if (nextCut) {
    els.countdownCard.classList.remove('schedule-countdown-active');
    els.countdownLabel.textContent = pick(T.nextCut);
    els.countdownLeft.textContent = pick(T.startsIn);
    els.countdownTime.textContent = formatCountdown(nextCut.startUtc - now.getTime());
    const [startFmt, endFmt] = [formatTime12h(nextCut.start), formatTime12h(nextCut.end)];
    els.countdownDetail.replaceChildren();
    els.countdownWhen.replaceChildren();
    appendWithLtrTokens(els.countdownWhen, pick(T.startsAt(dayLabel(nextCut, now), startFmt, endFmt, nextCut.overnight)), [startFmt, endFmt]);
  } else {
    els.countdownCard.classList.remove('schedule-countdown-active');
    els.countdownLabel.textContent = '';
    els.countdownWhen.textContent = '';
    els.countdownLeft.textContent = '';
    els.countdownTime.textContent = '—';
    els.countdownDetail.textContent = pick(T.timesMayVary);
  }

  const todayParts = getKarachiParts(now);
  els.todayDate.replaceChildren();
  appendWithLtrTokens(els.todayDate, `${dayNames[todayParts.dayOfWeek]}, ${todayParts.dateStr}`, [todayParts.dateStr]);

  const todayCuts = getTodayCuts(currentSchedule.slots, now);
  els.todayList.replaceChildren();
  if (todayCuts.length === 0) {
    els.todayEmpty.textContent = pick(T.noCutsToday);
    els.todayEmpty.hidden = false;
  } else {
    els.todayEmpty.hidden = true;
    const frag = document.createDocumentFragment();
    for (const cut of todayCuts) {
      const li = document.createElement('li');
      li.className = cut.status === 'past' ? 'schedule-cut-past' : '';

      const row = document.createElement('div');
      row.className = 'schedule-cut-row';

      const timeWrap = document.createElement('div');
      const timeEl = document.createElement('div');
      timeEl.className = 'schedule-cut-time';
      timeEl.textContent = `${formatTime12h(cut.start)} – ${formatTime12h(cut.end)}`;
      timeWrap.append(timeEl);

      if (cut.continuedFromYesterday) {
        const note = document.createElement('div');
        note.className = 'quiet';
        note.textContent = pick(T.fromLastNight);
        timeWrap.append(note);
      } else if (cut.overnight) {
        const note = document.createElement('div');
        note.className = 'quiet';
        note.textContent = pick(T.untilTomorrow);
        timeWrap.append(note);
      }

      const badge = document.createElement('span');
      badge.className = `schedule-badge schedule-badge-${cut.status}`;
      badge.textContent =
        cut.status === 'active'
          ? pick(T.statusActive)
          : cut.status === 'upcoming'
            ? pick(T.statusUpcoming)
            : pick(T.statusPast);

      row.append(timeWrap, badge);
      li.append(row);
      frag.append(li);
    }
    els.todayList.append(frag);
  }
}

function renderWeekly() {
  els.weeklyList.replaceChildren();
  const lang = getLang();
  const dayNames = DAYS[lang] ?? DAYS.en;

  const allDaily =
    currentSchedule.slots.length > 0 &&
    currentSchedule.slots.every((s) => s.days.length === 7);

  if (allDaily) {
    const li = document.createElement('li');
    li.className = 'schedule-week-row';
    const dayEl = document.createElement('span');
    dayEl.className = 'schedule-week-day';
    dayEl.textContent = pick(T.everyDay);
    const slotsEl = document.createElement('span');
    slotsEl.className = 'schedule-week-slots';
    slotsEl.textContent = currentSchedule.slots
      .map((s) => `${formatTime12h(s.start)} – ${formatTime12h(s.end)}`)
      .join('  •  ');
    li.append(dayEl, slotsEl);
    els.weeklyList.append(li);
    return;
  }

  const frag = document.createDocumentFragment();
  for (let d = 0; d < 7; d++) {
    const daySlots = currentSchedule.slots.filter((s) => s.days.includes(d));
    const li = document.createElement('li');
    li.className = 'schedule-week-row';

    const dayEl = document.createElement('span');
    dayEl.className = 'schedule-week-day';
    dayEl.textContent = dayNames[d];

    const slotsEl = document.createElement('span');
    slotsEl.className = 'schedule-week-slots';
    slotsEl.textContent =
      daySlots.length > 0
        ? daySlots.map((s) => `${formatTime12h(s.start)} – ${formatTime12h(s.end)}`).join('  •  ')
        : '—';

    li.append(dayEl, slotsEl);
    frag.append(li);
  }
  els.weeklyList.append(frag);
}

function renderSchedule() {
  updateView();
  if (!currentSchedule) return;
  els.selectedAreaName.replaceChildren();
  if (getLang() === 'ur' && currentSchedule.area.nameUr) {
    els.selectedAreaName.textContent = currentSchedule.area.nameUr;
  } else {
    els.selectedAreaName.append(ltrSpan(currentSchedule.area.name));
  }
  els.selectedAreaGrid.replaceChildren();
  appendWithLtrTokens(els.selectedAreaGrid, pick(T.gridLabel(currentSchedule.area.grid)), [currentSchedule.area.grid]);

  renderMeta();
  renderCountdownAndToday();
  renderWeekly();
}

function startCountdownLoop() {
  if (countdownTimer) clearInterval(countdownTimer);
  countdownTimer = setInterval(renderCountdownAndToday, 1000);
}

/** `byHand` is true when the person tapped a result, not when the saved feeder opens by itself. */
async function selectArea(areaId, byHand = false) {
  const typed = els.search.value;
  const reqId = ++selectRequestSeq;
  selectController?.abort();
  selectController = new AbortController();

  cancelBrowserNotify();
  currentSchedule = null;
  if (countdownTimer) {
    clearInterval(countdownTimer);
    countdownTimer = null;
  }
  els.scheduleView.hidden = true;
  els.loadError.hidden = true;
  setReminderStatus(null);

  try {
    const res = await fetch(`/api/schedule?area=${encodeURIComponent(areaId)}`, {
      signal: selectController.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (reqId !== selectRequestSeq) return;

    currentSchedule = data;
    writeStorage(STORAGE_AREA, areaId);
    // Put the list away, unless they have started another search.
    if (byHand && els.search.value === typed) els.search.value = '';
    renderSearchResults();
    renderSchedule();
    startCountdownLoop();
    if (byHand && !els.scheduleView.hidden) {
      els.selectedAreaName.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  } catch (err) {
    if (err?.name === 'AbortError' || reqId !== selectRequestSeq) return;
    currentSchedule = null;
    if (countdownTimer) {
      clearInterval(countdownTimer);
      countdownTimer = null;
    }
    els.scheduleView.hidden = true;
    setReminderStatus(null);
    renderSearchResults();
    els.loadError.textContent = pick(T.loadError);
    els.loadError.hidden = false;
  }
}

function handleDownloadIcs() {
  if (!currentSchedule) return;
  const alertMinutes = Number(els.alertMinutes.value) || 15;
  const ics = buildIcsContent(currentSchedule, { alertMinutes, nowDate: new Date() });
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `bijli-buddy-${currentSchedule.area.id}.ics`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  const validTo = currentSchedule.validTo;
  setReminderStatus(() => pick(T.icsDownloaded(validTo)));
}

async function handleBrowserNotify() {
  const schedule = currentSchedule;
  if (!schedule) return;
  if (IS_ANDROID || typeof Notification === 'undefined') {
    setReminderStatus(() => pick(T.notifyUnsupported), els.notifyStatus);
    return;
  }
  let perm;
  try {
    perm = Notification.permission === 'granted'
      ? 'granted'
      : await Notification.requestPermission();
    if (schedule !== currentSchedule) return;
  } catch {
    if (schedule !== currentSchedule) return;
    setReminderStatus(() => pick(T.notifyUnsupported), els.notifyStatus);
    return;
  }
  if (perm !== 'granted') {
    setReminderStatus(() => pick(T.notifyDenied), els.notifyStatus);
    return;
  }
  const mins = Number(els.alertMinutes.value) || 15;
  const { nextCut } = getNextCutInfo(schedule.slots, new Date());
  if (!nextCut) return;

  cancelBrowserNotify();
  const delayMs = Math.max(0, nextCut.startUtc - mins * 60 * 1000 - Date.now());
  const areaName = schedule.area.name;
  const areaGrid = schedule.area.grid;
  const isSample = schedule.isSample;
  const startFmt = formatTime12h(nextCut.start);
  const endFmt = formatTime12h(nextCut.end);
  const title = isSample
    ? `SAMPLE Load-shedding: ${areaName}`
    : `Load-shedding: ${areaName}`;

  browserNotifyTimer = setTimeout(() => {
    browserNotifyTimer = null;
    try {
      new Notification(title, {
        body: `${startFmt} – ${endFmt} (${areaGrid})`,
      });
    } catch {
      setReminderStatus(() => pick(T.notifyUnsupported), els.notifyStatus);
    }
  }, delayMs);

  setReminderStatus(() => pick(T.notifySet(mins, startFmt)), els.notifyStatus);
}

function renderAll() {
  els.search.placeholder = pick(T.searchPlaceholder);
  updateAlertOptions();
  renderSearchResults();
  if (currentSchedule) renderSchedule();
  if (lastReminderStatusFn) statusBox.textContent = lastReminderStatusFn();
}

async function init() {
  const savedAlert = readStorage(STORAGE_ALERT);
  if (savedAlert && [...els.alertMinutes.options].some((o) => o.value === savedAlert)) {
    els.alertMinutes.value = savedAlert;
  }

  els.search.addEventListener('input', renderSearchResults);
  els.clearSearch.addEventListener('click', () => {
    els.search.value = '';
    renderSearchResults();
    els.search.focus();
  });
  els.alertMinutes.addEventListener('change', () => {
    writeStorage(STORAGE_ALERT, els.alertMinutes.value);
    updateAlertOptions();
  });
  if (IS_ANDROID || typeof Notification === 'undefined') {
    els.browserNotify.hidden = true;
  }

  els.downloadIcs.addEventListener('click', handleDownloadIcs);
  els.browserNotify.addEventListener('click', handleBrowserNotify);

  onLangChange(renderAll);
  renderAll();

  try {
    const res = await fetch('/api/schedule/areas');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    allAreas = data.areas ?? [];
    areasLoaded = true;
    renderSearchResults();

    const savedArea = readStorage(STORAGE_AREA);
    if (savedArea && allAreas.some((a) => a.id === savedArea)) {
      await selectArea(savedArea);
    }
  } catch {
    els.loadError.textContent = pick(T.loadError);
    els.loadError.hidden = false;
    renderSearchResults();
  }
}

init();
