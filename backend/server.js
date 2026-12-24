import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { openDb } from './db.js';
import { loadGemini } from './load-gemini.js';

const port = Number(process.env.PORT) || 3000;
const db = openDb(fileURLToPath(new URL('../var/bijli-buddy.db', import.meta.url)));

// `npm run start:fake` uses a stand-in that never contacts Google.
const gemini = process.argv.includes('--fake-gemini')
  ? (await import('./bill-photo/fake.js')).createFakeGemini()
  : await loadGemini();
const app = await createApp({ db, gemini });

// Express also calls this when the port cannot be used.
app.listen(port, (err) => {
  if (!err) return console.log(`Bijli Buddy is running: http://localhost:${port}`);
  console.error(err.code === 'EADDRINUSE' ? `Port ${port} is already in use.` : err);
  process.exit(1);
});
