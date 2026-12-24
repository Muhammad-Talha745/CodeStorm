import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import express from 'express';
import { createBillPhotoRouter } from './bill-photo/index.js';
import { ApiError, errorHandler } from './errors.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

/** Returns the schedule router, or null if the schedule is not there or fails to load. */
async function loadSchedule(root, db) {
  const entry = join(root, 'backend/schedule/index.js');
  if (!existsSync(entry) || !existsSync(join(root, 'frontend/schedule/index.html'))) return null;
  try {
    const { createScheduleRouter } = await import(pathToFileURL(entry).href);
    return createScheduleRouter({ db });
  } catch (err) {
    console.error('The schedule could not start, so it is switched off:', err);
    return null;
  }
}

/** `gemini` reads bill photos; null switches that off. `root` and `photoLimits` are only changed by tests. */
export async function createApp({ db, gemini = null, root = ROOT, photoLimits = {}, behindProxy = process.env.BEHIND_PROXY === '1' }) {
  const app = express();
  app.disable('x-powered-by');
  // Behind a host's proxy or tunnel every request comes from it. It adds the visitor's real address at the end of
  // X-Forwarded-For, so only that last one is used: anything before it could be made up by the visitor.
  app.set('trust proxy', behindProxy ? 1 : false);

  app.use((req, res, next) => {
    res.set({
      'Content-Security-Policy':
        "default-src 'self'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; " +
        "object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
    });
    next();
  });

  const schedule = await loadSchedule(root, db);

  app.use('/api', express.json({ limit: '100kb' }));
  app.get('/api/health', (req, res) => res.json({ ok: true }));
  app.get('/api/config', (req, res) =>
    res.json({ photoEnabled: gemini !== null, photoFake: gemini?.isFake === true, scheduleEnabled: schedule !== null }));
  app.use('/api', createBillPhotoRouter({ gemini, ...photoLimits }));
  app.use('/api/schedule', schedule ?? (() => {
    throw new ApiError(503, 'SCHEDULE_OFF', 'The load-shedding schedule is not ready yet.');
  }));
  app.use('/api', () => {
    throw new ApiError(404, 'NOT_FOUND', 'There is nothing at this address.');
  });

  app.use(express.static(join(root, 'frontend')));
  app.use((req, res) => res.status(404).sendFile(join(ROOT, 'frontend/404.html')));
  app.use(errorHandler);
  return app;
}
