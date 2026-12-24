import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { openDb } from './db.js';

const port = Number(process.env.PORT) || 3000;
const db = openDb(fileURLToPath(new URL('../var/bijli-buddy.db', import.meta.url)));
const app = await createApp({ db });

const server = app.listen(port, () => console.log(`Bijli Buddy is running: http://localhost:${port}`));
server.on('error', (err) => {
  console.error(err.code === 'EADDRINUSE' ? `Port ${port} is already in use.` : err);
  process.exit(1);
});
