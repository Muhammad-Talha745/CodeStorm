import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { openDb } from './db.js';

const port = Number(process.env.PORT) || 3000;
const db = openDb(fileURLToPath(new URL('../var/bijli-buddy.db', import.meta.url)));

/** The real Gemini needs a key in .env. `npm run start:fake` uses a stand-in that never contacts Google. */
async function loadGemini() {
  if (process.argv.includes('--fake-gemini')) return (await import('./bill-photo/fake.js')).createFakeGemini();
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  return apiKey ? (await import('./bill-photo/gemini.js')).createGemini({ apiKey }) : null;
}

const gemini = await loadGemini();
const app = await createApp({ db, gemini });

const server = app.listen(port, () => console.log(`Bijli Buddy is running: http://localhost:${port}`));
server.on('error', (err) => {
  console.error(err.code === 'EADDRINUSE' ? `Port ${port} is already in use.` : err);
  process.exit(1);
});
