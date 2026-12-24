// The shared limit on calls to Google. A local server stands in for Google, so no real quota is used.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { test } from 'node:test';
import { createApp } from '../backend/app.js';
import { createGemini } from '../backend/bill-photo/gemini.js';
import { openDb } from '../backend/db.js';

const { numbers } = JSON.parse(readFileSync(new URL('../frontend/photo/sample.json', import.meta.url)));
const part = (marker, bytes) => [0xff, marker, (bytes.length + 2) >> 8, (bytes.length + 2) & 255, ...bytes];
const jpeg = Buffer.from([0xff, 0xd8, ...part(0xdb, new Uint8Array(65)),
  ...part(0xc0, [8, 4, 176, 3, 32, 3, 1, 17, 0, 2, 17, 0, 3, 17, 0]), ...part(0xc4, new Uint8Array(17)),
  ...part(0xda, [1, 1, 0, 0, 63, 0]), 1, 2, 3, 0xff, 0xd9]);

/** Starts the app with a stand-in Google that answers with `status`, and counts the calls it gets. */
async function start(t, { callsPerMinute, status = 200 }) {
  t.mock.method(console, 'error', () => {});
  const google = { calls: 0, status };
  const provider = createServer((req, res) => {
    req.resume().on('end', () => {
      google.calls += 1;
      res.writeHead(google.status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(google.status === 200
        ? { id: 'x', status: 'completed', steps: [{ type: 'model_output', content: [{ type: 'text',
          text: JSON.stringify({ isBill: true, units: 201, energy: 'This pays for the electricity you used.' }) }] }] }
        : { error: { message: 'busy', code: google.status } }));
    });
  }).listen(0, '127.0.0.1');
  await once(provider, 'listening');
  const db = openDb(':memory:');
  const gemini = createGemini({ apiKey: 'local-only', baseUrl: `http://127.0.0.1:${provider.address().port}`, callsPerMinute });
  const server = (await createApp({ db, gemini, behindProxy: true })).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => {
    for (const s of [server, provider]) { s.closeAllConnections(); s.close(); }
    db.close();
  });
  const post = async (path, type, body, address) => {
    const res = await fetch(`http://127.0.0.1:${server.address().port}${path}`,
      { method: 'POST', body, headers: { 'content-type': type, 'x-forwarded-for': address } });
    return { status: res.status, body: await res.json() };
  };
  return {
    google,
    photo: (address = '1.1.1.1') => post('/api/bill-photo', 'image/jpeg', jpeg, address),
    explain: (address = '1.1.1.1') => post('/api/bill-explain', 'application/json', JSON.stringify({ numbers, language: 'en' }), address),
  };
}

test('photos and explanations share one limit that made-up addresses cannot avoid', async (t) => {
  const { google, photo, explain } = await start(t, { callsPerMinute: 3 });
  assert.equal((await photo('1.1.1.1')).status, 200);
  assert.equal((await explain('2.2.2.2')).body.source, 'gemini');
  assert.equal((await explain('3.3.3.3')).body.source, 'gemini');

  const words = await explain('4.4.4.4');
  assert.deepEqual([words.status, words.body.source], [200, 'builtin']);
  assert.ok(words.body.lines.every(({ text }) => text));
  const refused = await photo('5.5.5.5');
  assert.deepEqual([refused.status, refused.body.error.code], [429, 'TOO_MANY']);
  assert.equal(google.calls, 3);
});

test('second tries count, and one that is over the limit is not made', async (t) => {
  const { google, photo } = await start(t, { callsPerMinute: 3, status: 503 });
  assert.equal((await photo()).status, 502); // Calls 1 and 2.
  assert.equal((await photo()).status, 429); // Call 3; the second try is refused.
  assert.equal(google.calls, 3);
});

test('the limit is 10 calls by default and opens again after a minute', async (t) => {
  const { google, explain } = await start(t, {});
  const now = Date.now();
  const clock = t.mock.method(Date, 'now', () => now);
  for (let i = 0; i < 12; i++) await explain(`10.0.0.${i}`);
  assert.equal(google.calls, 10);
  clock.mock.mockImplementation(() => now + 60_001);
  assert.equal((await explain('10.0.1.1')).body.source, 'gemini');
  assert.equal(google.calls, 11);
});

test('simultaneous reads and explanations cannot overspend the last shared calls', async (t) => {
  const { google, photo, explain } = await start(t, { callsPerMinute: 3 });
  const results = await Promise.all(Array.from({ length: 10 }, (_, i) =>
    (i % 2 ? photo : explain)('192.0.2.' + (i + 1))));
  assert.equal(google.calls, 3);
  let served = 0;
  results.forEach(({ status, body }, i) => {
    if (i % 2) {
      if (status === 200) {
        assert.equal(body.numbers.units, 201);
        served++;
      } else assert.deepEqual([status, body.error.code], [429, 'TOO_MANY']);
    } else {
      assert.equal(status, 200);
      if (body.source === 'gemini') served++;
      else assert.equal(body.source, 'builtin');
    }
  });
  assert.equal(served, 3);
});

test('only the oldest call expires at the first 60-second boundary', async (t) => {
  const { google, photo, explain } = await start(t, { callsPerMinute: 2 });
  const startMs = Date.now();
  let elapsed = 0;
  t.mock.method(Date, 'now', () => startMs + elapsed);
  assert.equal((await photo()).status, 200);
  elapsed = 30_000;
  assert.equal((await explain()).body.source, 'gemini');
  elapsed = 59_999;
  assert.equal((await explain()).body.source, 'builtin');
  elapsed = 60_000;
  assert.equal((await explain()).body.source, 'gemini');
  assert.equal((await photo()).status, 429);
  elapsed = 90_000;
  assert.equal((await photo()).status, 200);
  assert.equal(google.calls, 4);
});
