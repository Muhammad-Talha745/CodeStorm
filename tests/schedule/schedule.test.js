import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createApp } from '../../backend/app.js';
import { openDb } from '../../backend/db.js';
import { validateScheduleData } from '../../backend/schedule/store.js';
import {
  buildIcsContent,
  filterAreas,
  getKarachiParts,
  getNextCutInfo,
  getTodayCuts,
  isScheduleExpired,
  karachiToUtcMs,
} from '../../frontend/schedule/schedule-logic.js';

async function withServer(fn) {
  const db = openDb(':memory:');
  const app = await createApp({ db });
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    await fn((path, init) => fetch(`${base}${path}`, init));
  } finally {
    server.closeAllConnections();
    server.close();
  }
}

test('schedule page and config are enabled', () => withServer(async (req) => {
  const cfg = await (await req('/api/config')).json();
  assert.equal(cfg.scheduleEnabled, true);

  const page = await req('/schedule/');
  assert.equal(page.status, 200);
  const html = await page.text();
  assert.match(html, /\/shared\/app\.css/);
  assert.match(html, /\/shared\/layout\.js/);
  assert.match(html, /\/schedule\/schedule\.js/);
  assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)[^>]*>/i, 'no inline scripts allowed');
}));

test('GET /api/schedule/areas returns areas with grid and supports filtering', () => withServer(async (req) => {
  const res = await req('/api/schedule/areas');
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.ok(Array.isArray(data.areas) && data.areas.length > 0);

  const first = data.areas[0];
  assert.equal(typeof first.id, 'string');
  assert.equal(typeof first.name, 'string');
  assert.equal(typeof first.nameUr, 'string');
  assert.equal(typeof first.grid, 'string');
  assert.ok(first.grid.length > 0);

  const byGrid = await (await req(`/api/schedule/areas?q=${encodeURIComponent(first.grid)}`)).json();
  assert.ok(byGrid.areas.some((a) => a.id === first.id));

  const empty = await (await req('/api/schedule/areas?q=zzzznotarealfeeder999')).json();
  assert.deepEqual(empty.areas, []);
}));

test('GET /api/schedule returns full contract and proper 400/404 errors', () => withServer(async (req) => {
  const missing = await req('/api/schedule');
  assert.equal(missing.status, 400);
  assert.equal((await missing.json()).error.code, 'BAD_INPUT');

  const notFound = await req('/api/schedule?area=does-not-exist-xyz');
  assert.equal(notFound.status, 404);
  assert.equal((await notFound.json()).error.code, 'NOT_FOUND');

  const { areas } = await (await req('/api/schedule/areas')).json();
  const res = await req(`/api/schedule?area=${encodeURIComponent(areas[0].id)}`);
  assert.equal(res.status, 200);
  const sched = await res.json();

  assert.equal(sched.area.id, areas[0].id);
  assert.equal(sched.area.grid, areas[0].grid);
  assert.ok(Array.isArray(sched.slots) && sched.slots.length > 0);
  assert.match(sched.validFrom, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(sched.validTo === null || /^\d{4}-\d{2}-\d{2}$/.test(sched.validTo));
  assert.equal(typeof sched.source, 'string');
  assert.equal(typeof sched.updatedAt, 'string');
  assert.equal(typeof sched.isSample, 'boolean');

  for (const slot of sched.slots) {
    assert.ok(Array.isArray(slot.days) && slot.days.length > 0);
    assert.notEqual(slot.start, slot.end);
  }
}));

test('validateScheduleData rejects invalid slots', () => {
  assert.throws(() => validateScheduleData({
    validFrom: '2026-10-23',
    validTo: null,
    areas: [{
      id: 'bad-1',
      name: 'Bad Slot',
      grid: 'Test Grid',
      slots: [{ days: [0], start: '10:00', end: '10:00' }],
    }],
  }), /start equals end/);

  assert.throws(() => validateScheduleData({
    validFrom: '2026-10-23',
    validTo: null,
    areas: [{
      id: 'bad-2',
      name: 'Bad Day',
      grid: 'Test Grid',
      slots: [{ days: [7], start: '10:00', end: '11:00' }],
    }],
  }), /Invalid day/);
});

test('filterAreas matches by feeder name, Urdu name, and grid station', () => {
  const list = [
    { id: 'f1', name: 'Gulshan 13-D', nameUr: 'گلشن', grid: 'Gulshan Grid' },
    { id: 'f2', name: 'Sector 32-B', nameUr: 'کورنگی', grid: 'Korangi Town Grid' },
  ];
  assert.equal(filterAreas(list, 'korangi town').length, 1);
  assert.equal(filterAreas(list, 'گلشن').length, 1);
  assert.equal(filterAreas(list, '13-d').length, 1);
  assert.equal(filterAreas(list, 'nonexistent').length, 0);
});

test('Karachi time, overnight cuts, and next cut countdown work accurately', () => {
  // 2026-12-25 is a Friday (dayOfWeek = 5); 00:30 PKT is inside Thursday 23:00-01:00 overnight slot.
  const now = new Date(karachiToUtcMs(2026, 12, 25, 0, 30, 0));
  const parts = getKarachiParts(now);
  assert.equal(parts.dateStr, '2026-12-25');
  assert.equal(parts.dayOfWeek, 5);

  const slots = [
    { days: [4], start: '23:00', end: '01:00' }, // Thursday night into Friday 01:00
    { days: [5], start: '14:00', end: '16:00' }, // Friday afternoon
  ];

  const today = getTodayCuts(slots, now);
  assert.equal(today.length, 2);
  assert.equal(today[0].continuedFromYesterday, true);
  assert.equal(today[0].status, 'active');
  assert.equal(today[1].continuedFromYesterday, false);
  assert.equal(today[1].status, 'upcoming');

  const { activeCut, nextCut } = getNextCutInfo(slots, now);
  assert.ok(activeCut);
  assert.equal(activeCut.start, '23:00');
  assert.equal(activeCut.end, '01:00');
  assert.ok(nextCut);
  assert.equal(nextCut.start, '14:00');
});

test('isScheduleExpired checks validTo in Karachi time', () => {
  const now = new Date(karachiToUtcMs(2026, 12, 24, 12, 0, 0));
  assert.equal(isScheduleExpired(null, now), false);
  assert.equal(isScheduleExpired('2026-12-24', now), false);
  assert.equal(isScheduleExpired('2026-12-23', now), true);
  assert.equal(isScheduleExpired('2027-01-01', now), false);
});

test('buildIcsContent sets Asia/Karachi timezone, alarm, SAMPLE prefix, overnight end, and 4-week cap', () => {
  const now = new Date(karachiToUtcMs(2026, 12, 24, 10, 0, 0)); // Thursday
  const sampleSchedule = {
    area: { id: 'sample-1', name: 'Test Area', grid: 'Test Grid' },
    slots: [{ days: [4], start: '23:00', end: '01:00' }],
    validFrom: '2026-10-23',
    validTo: null,
    isSample: true,
  };

  const ics = buildIcsContent(sampleSchedule, { alertMinutes: 30, nowDate: now });
  assert.match(ics, /BEGIN:VTIMEZONE/);
  assert.match(ics, /TZID:Asia\/Karachi/);
  assert.match(ics, /DTSTART;TZID=Asia\/Karachi:20261224T230000/);
  assert.match(ics, /DTEND;TZID=Asia\/Karachi:20261225T010000/);
  assert.match(ics, /SUMMARY:SAMPLE Load-shedding: Test Area \(Test Grid\)/);
  assert.match(ics, /TRIGGER:-PT30M/);
  // 2026-12-24 + 27 days (28 inclusive days = 4 weeks) = 2027-01-20 23:59:59 PKT = 2027-01-20 18:59:59Z
  assert.match(ics, /RRULE:FREQ=WEEKLY;BYDAY=TH;UNTIL=20270120T185959Z/);

  const realWithEnd = { ...sampleSchedule, isSample: false, validTo: '2027-02-28' };
  const icsReal = buildIcsContent(realWithEnd, { alertMinutes: 15, nowDate: now });
  assert.match(icsReal, /SUMMARY:Load-shedding: Test Area \(Test Grid\)/);
  assert.doesNotMatch(icsReal, /SUMMARY:SAMPLE/);
  assert.match(icsReal, /RRULE:FREQ=WEEKLY;BYDAY=TH;UNTIL=20270228T185959Z/);
});

test('real K-Electric dataset has all 651 feeders and verified timings', () => withServer(async (req) => {
  const { areas } = await (await req('/api/schedule/areas')).json();
  assert.equal(areas.length, 651);

  const block5 = await (await req('/api/schedule?area=airport-block-5-rmu')).json();
  assert.equal(block5.isSample, false);
  assert.equal(block5.validFrom, '2026-10-23');
  assert.equal(block5.validTo, null);
  assert.equal(block5.area.name, 'BLOCK # 5 RMU');
  assert.equal(block5.area.grid, 'AIRPORT');
  assert.deepEqual(
    block5.slots.map((s) => `${s.start}-${s.end}`),
    ['00:35-02:05', '10:35-14:35', '15:35-19:05', '20:05-23:05']
  );

  const lubna = await (await req('/api/schedule?area=gadap-lubna-farm')).json();
  assert.equal(lubna.area.grid, 'GADAP');
  assert.ok(lubna.slots.some((s) => s.start === '23:05' && s.end === '01:35'), 'overnight slot preserved');

  const seaMill = await (await req('/api/schedule?area=west-wharf-sea-mill')).json();
  assert.equal(seaMill.area.name, 'SEA MILL');
  assert.equal(seaMill.area.grid, 'WEST WHARF');
  assert.equal(seaMill.slots.length, 4);

  const cheezalabad = await (await req('/api/schedule?area=hub-chowki-cheezalabad-ex-humayun-saghir-ex-mossa-daw')).json();
  assert.equal(cheezalabad.area.name, 'CHEEZALABAD (Ex-HUMAYUN SAGHIR(Ex-MOSSA DAW');
  assert.equal(cheezalabad.area.grid, 'HUB CHOWKI');

  const adullah = await (await req('/api/schedule?area=kda-adullah-shah-ghazi-goth-ex-al-azhar-garden')).json();
  assert.equal(adullah.area.name, 'ADULLAH SHAH GHAZI GOTH (Ex. AL-AZHAR GARDEN');
  assert.equal(adullah.area.grid, 'KDA');
}));
