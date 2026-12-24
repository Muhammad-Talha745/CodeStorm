import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createApp } from '../backend/app.js';
import { openDb } from '../backend/db.js';

async function run(options, fn) {
  const server = (await createApp({ db: openDb(':memory:'), ...options })).listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  try {
    await fn((path, init) => fetch(`http://127.0.0.1:${server.address().port}${path}`, init));
  } finally {
    server.closeAllConnections();
    server.close();
  }
}

/** A stand-in project folder, so these tests do not depend on the real schedule. */
async function withProject(files, fn) {
  const root = mkdtempSync(join(tmpdir(), 'bijli-'));
  try {
    for (const [name, text] of Object.entries(files)) {
      mkdirSync(join(root, name, '..'), { recursive: true });
      writeFileSync(join(root, name), text);
    }
    await run({ root }, fn);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

const PAGE = { 'frontend/schedule/index.html': '<h1>schedule page</h1>' };
const ROUTER = `export function createScheduleRouter({ db }) {
  return (req, res) => res.json({ url: req.url, body: req.body ?? null, db: typeof db.exec });
}`;

test('home page, shared files and health work', () => run({}, async (get) => {
  const home = await get('/');
  assert.equal(home.status, 200);
  assert.match(await home.text(), /Bijli Buddy/);
  assert.match(home.headers.get('content-security-policy'), /default-src 'self'/);
  for (const file of ['app.css', 'layout.js', 'lang.js']) assert.equal((await get(`/shared/${file}`)).status, 200);
  assert.deepEqual(await (await get('/api/health')).json(), { ok: true });
}));

test('unknown addresses give a JSON error for the API and a page otherwise', () => run({}, async (get) => {
  const api = await get('/api/nothing');
  assert.equal(api.status, 404);
  assert.equal((await api.json()).error.code, 'NOT_FOUND');
  const page = await get('/nothing');
  assert.equal(page.status, 404);
  assert.match(await page.text(), /does not exist/);
}));

test('private files are not served', () => run({}, async (get) => {
  for (const path of ['/.env', '/package.json', '/backend/app.js', '/..%2fpackage.json', '/var/bijli-buddy.db']) {
    assert.notEqual((await get(path)).status, 200, path);
  }
}));

test('schedule is off until both files exist', async () => {
  for (const files of [{}, PAGE, { 'backend/schedule/index.js': ROUTER, 'package.json': '{"type":"module"}' }]) {
    await withProject(files, async (get) => {
      assert.equal((await (await get('/api/config')).json()).scheduleEnabled, false);
      const res = await get('/api/schedule/areas');
      assert.equal(res.status, 503);
      assert.equal((await res.json()).error.code, 'SCHEDULE_OFF');
    });
  }
});

test('schedule connects as the contract says', () =>
  withProject({ ...PAGE, 'backend/schedule/index.js': ROUTER, 'package.json': '{"type":"module"}' }, async (get) => {
    assert.equal((await (await get('/api/config')).json()).scheduleEnabled, true);
    assert.match(await (await get('/schedule/')).text(), /schedule page/);
    const res = await get('/api/schedule/areas', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"a":1}',
    });
    assert.deepEqual(await res.json(), { url: '/areas', body: { a: 1 }, db: 'function' });
    const bad = await get('/api/schedule/areas', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: '{bad',
    });
    assert.equal(bad.status, 400);
    assert.equal((await bad.json()).error.code, 'BAD_INPUT');
  }));

test('a broken schedule does not stop the app', () =>
  withProject({ ...PAGE, 'backend/schedule/index.js': 'throw new Error("broken on purpose")', 'package.json': '{"type":"module"}' }, async (get) => {
    assert.equal((await get('/api/health')).status, 200);
    assert.equal((await get('/api/schedule')).status, 503);
  }));

test('JSON in an unsupported character set is the sender\'s mistake, not a server error', () => run({}, async (get) => {
  const res = await get('/api/missing', {
    method: 'POST', headers: { 'content-type': 'application/json; charset=iso-8859-1' }, body: '{}',
  });
  assert.equal(res.status, 415);
  assert.equal((await res.json()).error.code, 'BAD_TYPE');
}));
