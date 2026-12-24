import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const config = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));

test('the Vercel function answers the API without a disk or a Gemini key', async () => {
  const key = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  const { default: app } = await import('../api/index.js');
  if (key !== undefined) process.env.GEMINI_API_KEY = key;
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  try {
    const get = (path) => fetch(`http://127.0.0.1:${server.address().port}${path}`);
    assert.deepEqual(await (await get('/api/config')).json(), { photoEnabled: false, photoFake: false, scheduleEnabled: true });
    const { areas } = await (await get('/api/schedule/areas')).json();
    assert.equal(areas.length, 651);
    assert.equal((await get(`/api/schedule?area=${encodeURIComponent(areas[0].id)}`)).status, 200);
    assert.equal((await get('/api/nothing')).status, 404);

    // Vercel serves the pages itself, so vercel.json must repeat the safety headers that Express sets.
    const { headers } = await get('/');
    for (const { key: name, value } of config.headers[0].headers) assert.equal(headers.get(name), value);
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
