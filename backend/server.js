import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { openDb } from './db.js';

const port = Number(process.env.PORT) || 3000;
const db = openDb(fileURLToPath(new URL('../var/bijli-buddy.db', import.meta.url)));

/** The real Gemini needs a key in .env. `npm run start:fake` uses a stand-in that never contacts Google. */
async function loadGemini() {
  if (process.argv.includes('--fake-gemini')) return (await import('./bill-photo/fake.js')).createFakeGemini();
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  const callsPerMinute = Number(process.env.GEMINI_CALLS_PER_MINUTE);
  return (await import('./bill-photo/gemini.js')).createGemini({
    apiKey, ...(Number.isInteger(callsPerMinute) && callsPerMinute > 0 && { callsPerMinute }),
  });
}

const gemini = await loadGemini();
const app = await createApp({ db, gemini });

// Express also calls this when the port cannot be used.
app.listen(port, (err) => {
  if (!err) return console.log(`Bijli Buddy is running: http://localhost:${port}`);
  console.error(err.code === 'EADDRINUSE' ? `Port ${port} is already in use.` : err);
  process.exit(1);
});
