// Runs the API as one Vercel Function. Vercel serves the pages in frontend/ itself (see vercel.json).
// On a laptop, backend/server.js runs everything instead.
import { createApp } from '../backend/app.js';
import { openDb } from '../backend/db.js';
import { loadGemini } from '../backend/load-gemini.js';

// Vercel's disk is read-only, so the database lives in memory. It only holds the schedule, which is loaded from data.json.
// Vercel replaces X-Forwarded-For with the visitor's own address, so it can be trusted.
export default await createApp({ db: openDb(':memory:'), gemini: await loadGemini(), behindProxy: true });
