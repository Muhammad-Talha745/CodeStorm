export const PKT_OFFSET_MS = 5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const ICS_DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

const pad2 = (n) => String(n).padStart(2, '0');

/** Breaks a JS Date into Asia/Karachi (UTC+5, no DST) calendar parts. */
export function getKarachiParts(date = new Date()) {
  const shifted = new Date(date.getTime() + PKT_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = shifted.getUTCMonth() + 1;
  const day = shifted.getUTCDate();
  const dayOfWeek = shifted.getUTCDay();
  const hour = shifted.getUTCHours();
  const minute = shifted.getUTCMinutes();
  const second = shifted.getUTCSeconds();
  return {
    year,
    month,
    day,
    dayOfWeek,
    hour,
    minute,
    second,
    dateStr: `${year}-${pad2(month)}-${pad2(day)}`,
  };
}

/** Converts a Karachi local date/time into a UTC epoch millisecond timestamp. */
export function karachiToUtcMs(year, month, day, hour = 0, minute = 0, second = 0) {
  return Date.UTC(year, month - 1, day, hour, minute, second) - PKT_OFFSET_MS;
}

export function parseTime(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return { hour: h, minute: m, totalMinutes: h * 60 + m };
}

export function isOvernightSlot(slot) {
  return parseTime(slot.end).totalMinutes < parseTime(slot.start).totalMinutes;
}

export function filterAreas(areas, query) {
  const tokens = String(query ?? '').toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return areas;
  return areas.filter((a) => {
    const hay = `${a.name ?? ''} ${a.nameUr ?? ''} ${a.grid ?? ''} ${a.id ?? ''}`.toLowerCase();
    return tokens.every((t) => hay.includes(t));
  });
}

export function isScheduleExpired(validTo, nowDate = new Date()) {
  if (!validTo) return false;
  return getKarachiParts(nowDate).dateStr > validTo;
}

/**
 * Expands weekly slots over a window of Karachi calendar days relative to today.
 * Returns chronological instances with UTC timestamps.
 */
export function expandSlots(slots, nowDate = new Date(), startOffsetDays = -1, endOffsetDays = 8) {
  const nowParts = getKarachiParts(nowDate);
  const baseMiddayUtc = karachiToUtcMs(nowParts.year, nowParts.month, nowParts.day, 12, 0, 0);
  const instances = [];

  for (let offset = startOffsetDays; offset <= endOffsetDays; offset++) {
    const dayParts = getKarachiParts(new Date(baseMiddayUtc + offset * DAY_MS));
    for (const slot of slots) {
      if (!slot.days.includes(dayParts.dayOfWeek)) continue;
      const startT = parseTime(slot.start);
      const endT = parseTime(slot.end);
      const overnight = endT.totalMinutes < startT.totalMinutes;
      const startUtc = karachiToUtcMs(dayParts.year, dayParts.month, dayParts.day, startT.hour, startT.minute, 0);
      const endDayOffset = overnight ? 1 : 0;
      const endDayParts = overnight
        ? getKarachiParts(new Date(baseMiddayUtc + (offset + endDayOffset) * DAY_MS))
        : dayParts;
      const endUtc = karachiToUtcMs(endDayParts.year, endDayParts.month, endDayParts.day, endT.hour, endT.minute, 0);

      instances.push({
        start: slot.start,
        end: slot.end,
        overnight,
        dayOfWeek: dayParts.dayOfWeek,
        startDateStr: dayParts.dateStr,
        endDateStr: endDayParts.dateStr,
        startUtc,
        endUtc,
      });
    }
  }

  instances.sort((a, b) => a.startUtc - b.startUtc || a.endUtc - b.endUtc);
  return instances;
}

/** Returns cuts that occur during today's Karachi calendar day, including overnight carry-overs from yesterday. */
export function getTodayCuts(slots, nowDate = new Date()) {
  const nowMs = nowDate.getTime();
  const todayStr = getKarachiParts(nowDate).dateStr;
  const instances = expandSlots(slots, nowDate, -1, 1);

  return instances
    .filter((inst) => inst.startDateStr === todayStr || (inst.overnight && inst.endDateStr === todayStr))
    .map((inst) => {
      let status = 'upcoming';
      if (nowMs >= inst.endUtc) status = 'past';
      else if (nowMs >= inst.startUtc) status = 'active';
      return {
        ...inst,
        continuedFromYesterday: inst.startDateStr !== todayStr,
        status,
      };
    });
}

/** Finds any currently active cut and the next upcoming cut in Karachi time. */
export function getNextCutInfo(slots, nowDate = new Date()) {
  const nowMs = nowDate.getTime();
  const instances = expandSlots(slots, nowDate, -1, 8);
  const activeCut = instances.find((inst) => nowMs >= inst.startUtc && nowMs < inst.endUtc) ?? null;
  const nextCut = instances.find((inst) => inst.startUtc > nowMs) ?? null;
  return { activeCut, nextCut };
}

export function formatDurationParts(ms) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { days, hours, minutes, seconds };
}

export function formatTime12h(hhmm) {
  const { hour, minute } = parseTime(hhmm);
  const suffix = hour >= 12 ? 'PM' : 'AM';
  const h12 = hour % 12 || 12;
  return `${h12}:${pad2(minute)} ${suffix}`;
}

function escapeIcsText(str) {
  return String(str ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function formatIcsLocal(year, month, day, hour, minute) {
  return `${year}${pad2(month)}${pad2(day)}T${pad2(hour)}${pad2(minute)}00`;
}

function formatIcsUtc(date) {
  return (
    `${date.getUTCFullYear()}${pad2(date.getUTCMonth() + 1)}${pad2(date.getUTCDate())}` +
    `T${pad2(date.getUTCHours())}${pad2(date.getUTCMinutes())}${pad2(date.getUTCSeconds())}Z`
  );
}

/**
 * Generates an RFC 5545 iCalendar (.ics) file for the area's weekly load-shedding slots.
 * - Uses Asia/Karachi timezone.
 * - Repeats weekly until validTo, or for 4 weeks (28 days) when validTo is null.
 * - Prefixes SUMMARY with "SAMPLE" when schedule.isSample is true.
 */
export function buildIcsContent(schedule, { alertMinutes = 15, nowDate = new Date() } = {}) {
  const { area, slots, validFrom, validTo, isSample } = schedule;
  const mins = Math.max(1, Math.min(180, Math.round(Number(alertMinutes) || 15)));
  const todayStr = getKarachiParts(nowDate).dateStr;
  const startBaseStr = validFrom && validFrom > todayStr ? validFrom : todayStr;
  const [baseY, baseM, baseD] = startBaseStr.split('-').map(Number);
  const baseMiddayUtc = karachiToUtcMs(baseY, baseM, baseD, 12, 0, 0);

  let untilDate;
  if (validTo) {
    const [endY, endM, endD] = validTo.split('-').map(Number);
    // 23:59:59 Asia/Karachi on validTo
    untilDate = new Date(karachiToUtcMs(endY, endM, endD, 23, 59, 59));
  } else {
    // 4 weeks (28 inclusive days: startBaseStr through +27 days)
    const endParts = getKarachiParts(new Date(baseMiddayUtc + 27 * DAY_MS));
    untilDate = new Date(karachiToUtcMs(endParts.year, endParts.month, endParts.day, 23, 59, 59));
  }
  const untilUtcStr = formatIcsUtc(untilDate);
  const dtstamp = formatIcsUtc(nowDate);

  const summaryBase = `Load-shedding: ${area.name} (${area.grid})`;
  const summary = isSample ? `SAMPLE ${summaryBase}` : summaryBase;
  const description = [
    `Feeder: ${area.name}`,
    `Grid station: ${area.grid}`,
    `Schedule from: ${validFrom}`,
    isSample ? 'SAMPLE DATA - for testing only.' : 'Times may vary. Check K-Electric for updates.',
  ].join('\n');

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Bijli Buddy//Karachi Load-Shedding Schedule//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VTIMEZONE',
    'TZID:Asia/Karachi',
    'BEGIN:STANDARD',
    'DTSTART:19700101T000000',
    'TZOFFSETFROM:+0500',
    'TZOFFSETTO:+0500',
    'TZNAME:PKT',
    'END:STANDARD',
    'END:VTIMEZONE',
  ];

  slots.forEach((slot, idx) => {
    const sortedDays = [...new Set(slot.days)].sort((a, b) => a - b);
    // Find first date on or after startBaseStr matching slot.days
    let firstParts = null;
    let firstOffset = 0;
    for (let offset = 0; offset < 7; offset++) {
      const candidate = getKarachiParts(new Date(baseMiddayUtc + offset * DAY_MS));
      if (sortedDays.includes(candidate.dayOfWeek)) {
        firstParts = candidate;
        firstOffset = offset;
        break;
      }
    }
    if (!firstParts) return;

    const startT = parseTime(slot.start);
    const endT = parseTime(slot.end);
    const overnight = endT.totalMinutes < startT.totalMinutes;
    const endParts = overnight
      ? getKarachiParts(new Date(baseMiddayUtc + (firstOffset + 1) * DAY_MS))
      : firstParts;

    const dtStart = formatIcsLocal(firstParts.year, firstParts.month, firstParts.day, startT.hour, startT.minute);
    const dtEnd = formatIcsLocal(endParts.year, endParts.month, endParts.day, endT.hour, endT.minute);
    const byDay = sortedDays.map((d) => ICS_DAYS[d]).join(',');
    const uid = `bijlibuddy-${area.id.replace(/[^a-zA-Z0-9_-]/g, '')}-${idx}-${slot.start.replace(':', '')}@bijlibuddy.local`;

    lines.push(
      'BEGIN:VEVENT',
      `UID:${uid}`,
      `DTSTAMP:${dtstamp}`,
      `DTSTART;TZID=Asia/Karachi:${dtStart}`,
      `DTEND;TZID=Asia/Karachi:${dtEnd}`,
      `RRULE:FREQ=WEEKLY;BYDAY=${byDay};UNTIL=${untilUtcStr}`,
      `SUMMARY:${escapeIcsText(summary)}`,
      `DESCRIPTION:${escapeIcsText(description)}`,
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `TRIGGER:-PT${mins}M`,
      `DESCRIPTION:${escapeIcsText(`${summary} in ${mins} minutes`)}`,
      'END:VALARM',
      'END:VEVENT'
    );
  });

  lines.push('END:VCALENDAR', '');
  return lines.join('\r\n');
}
