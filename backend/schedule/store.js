import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function validateScheduleData(data) {
  if (!data || typeof data !== 'object') {
    throw new Error('Schedule data must be an object.');
  }
  if (!DATE_RE.test(data.validFrom ?? '')) {
    throw new Error(`Invalid validFrom date: ${data.validFrom}`);
  }
  if (data.validTo !== null && data.validTo !== undefined && !DATE_RE.test(data.validTo)) {
    throw new Error(`Invalid validTo date: ${data.validTo}`);
  }
  if (!Array.isArray(data.areas)) {
    throw new Error('Schedule data.areas must be an array.');
  }
  const seen = new Set();
  for (const area of data.areas) {
    if (!area.id || typeof area.id !== 'string' || seen.has(area.id)) {
      throw new Error(`Invalid or duplicate area id: ${area.id}`);
    }
    seen.add(area.id);
    if (!area.name || typeof area.name !== 'string') {
      throw new Error(`Missing area name for ${area.id}`);
    }
    if (typeof area.grid !== 'string' || !area.grid.trim()) {
      throw new Error(`Missing grid for ${area.id}`);
    }
    if (!Array.isArray(area.slots)) {
      throw new Error(`Missing slots array for ${area.id}`);
    }
    for (const slot of area.slots) {
      if (!Array.isArray(slot.days) || slot.days.length === 0) {
        throw new Error(`Invalid days in slot for ${area.id}`);
      }
      for (const d of slot.days) {
        if (!Number.isInteger(d) || d < 0 || d > 6) {
          throw new Error(`Invalid day ${d} in slot for ${area.id}`);
        }
      }
      if (!TIME_RE.test(slot.start) || !TIME_RE.test(slot.end)) {
        throw new Error(`Invalid time in slot ${slot.start}-${slot.end} for ${area.id}`);
      }
      if (slot.start === slot.end) {
        throw new Error(`Slot start equals end (${slot.start}) for ${area.id}`);
      }
    }
  }
}

export function initScheduleStore(db, dataPath) {
  const raw = readFileSync(dataPath, 'utf8');
  const data = JSON.parse(raw);
  validateScheduleData(data);
  const hash = createHash('sha256').update(raw).digest('hex');

  db.exec(`
    CREATE TABLE IF NOT EXISTS schedule_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS schedule_areas (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      name_ur TEXT NOT NULL,
      grid TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS schedule_slots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      area_id TEXT NOT NULL REFERENCES schedule_areas(id) ON DELETE CASCADE,
      days_json TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_schedule_slots_area ON schedule_slots(area_id);
  `);

  const currentHash = db
    .prepare('SELECT value FROM schedule_meta WHERE key = ?')
    .get('data_hash')?.value;

  if (currentHash !== hash) {
    const insertMeta = db.prepare(
      'INSERT OR REPLACE INTO schedule_meta (key, value) VALUES (?, ?)'
    );
    const insertArea = db.prepare(
      'INSERT INTO schedule_areas (id, name, name_ur, grid) VALUES (?, ?, ?, ?)'
    );
    const insertSlot = db.prepare(
      'INSERT INTO schedule_slots (area_id, days_json, start_time, end_time) VALUES (?, ?, ?, ?)'
    );

    db.exec('BEGIN');
    try {
      db.exec('DELETE FROM schedule_slots; DELETE FROM schedule_areas;');
      for (const area of data.areas) {
        insertArea.run(area.id, area.name, area.nameUr ?? '', area.grid);
        for (const slot of area.slots) {
          insertSlot.run(area.id, JSON.stringify(slot.days), slot.start, slot.end);
        }
      }
      insertMeta.run('validFrom', data.validFrom);
      insertMeta.run('validTo', data.validTo ?? '');
      insertMeta.run('source', data.source ?? '');
      insertMeta.run('updatedAt', data.updatedAt ?? '');
      insertMeta.run('isSample', data.isSample ? '1' : '0');
      insertMeta.run('data_hash', hash);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

  const metaRows = db.prepare('SELECT key, value FROM schedule_meta').all();
  const meta = Object.fromEntries(metaRows.map((r) => [r.key, r.value]));

  const selectAllAreas = db.prepare(
    'SELECT id, name, name_ur AS nameUr, grid FROM schedule_areas ORDER BY name COLLATE NOCASE'
  );
  const selectAreaById = db.prepare(
    'SELECT id, name, name_ur AS nameUr, grid FROM schedule_areas WHERE id = ?'
  );
  const selectSlotsByArea = db.prepare(
    'SELECT days_json AS daysJson, start_time AS start, end_time AS end FROM schedule_slots WHERE area_id = ? ORDER BY start_time, id'
  );

  return {
    listAreas(query) {
      const areas = selectAllAreas.all();
      if (!query) return areas;
      const tokens = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
      if (tokens.length === 0) return areas;
      return areas.filter((a) => {
        const hay = `${a.name} ${a.nameUr} ${a.grid} ${a.id}`.toLowerCase();
        return tokens.every((t) => hay.includes(t));
      });
    },

    getSchedule(areaId) {
      const area = selectAreaById.get(areaId);
      if (!area) return null;
      const slots = selectSlotsByArea.all(areaId).map((s) => ({
        days: JSON.parse(s.daysJson),
        start: s.start,
        end: s.end,
      }));
      return {
        area,
        slots,
        validFrom: meta.validFrom,
        validTo: meta.validTo || null,
        source: meta.source,
        updatedAt: meta.updatedAt,
        isSample: meta.isSample === '1',
      };
    },
  };
}
