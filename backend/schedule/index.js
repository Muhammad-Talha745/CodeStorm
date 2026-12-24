import { fileURLToPath } from 'node:url';
import express from 'express';
import { ApiError } from '../errors.js';
import { initScheduleStore } from './store.js';

const DEFAULT_DATA_PATH = fileURLToPath(new URL('./data.json', import.meta.url));

export function createScheduleRouter({ db, dataPath = DEFAULT_DATA_PATH }) {
  const store = initScheduleStore(db, dataPath);
  const router = express.Router();

  router.get('/areas', (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    res.json({ areas: store.listAreas(q) });
  });

  router.get('/', (req, res) => {
    const areaId = typeof req.query.area === 'string' ? req.query.area.trim() : '';
    if (!areaId) {
      throw new ApiError(400, 'BAD_INPUT', 'Please provide an area id in the "area" query parameter.');
    }
    const schedule = store.getSchedule(areaId);
    if (!schedule) {
      throw new ApiError(404, 'NOT_FOUND', 'This area was not found in the load-shedding schedule.');
    }
    res.json(schedule);
  });

  return router;
}
