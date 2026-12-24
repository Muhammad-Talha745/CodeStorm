import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { createApp } from '../backend/app.js';
import { checkedText } from '../backend/bill-photo/explain.js';
import { openDb } from '../backend/db.js';

// Blank 8x8 grayscale JPEG with a synthetic EXIF Artist tag.
const jpeg = Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/4QA0RXhpZgAATU0AKgAAAAgAAQE7AAIAAAASAAAAGgAAAABRQS1QUklWQVRFLU1BUktFUgD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAAIAAgBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAAB//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8Af3//2Q==', 'base64');

async function fakeApi(t, gemini) {
  const db = openDb(':memory:');
  const server = (await createApp({ db, gemini })).listen(0, '127.0.0.1');
  t.after(() => {
    server.closeAllConnections();
    server.close();
    db.close();
  });
  await once(server, 'listening');
  return (path, body, type = 'image/jpeg') => fetch(
    'http://127.0.0.1:' + server.address().port + '/api/' + path,
    { method: 'POST', headers: { 'content-type': type }, body },
  );
}

test('a truncated JPEG with dimensions but no scan never reaches the reader', async t => {
  let calls = 0;
  const post = await fakeApi(t, { readBill: async () => { calls++; return { isBill: true, units: 1 }; } });
  const scan = jpeg.indexOf(Buffer.from([0xff, 0xda]));
  assert.ok(scan > 0);
  const response = await post('bill-photo', jpeg.subarray(0, scan));
  assert.deepEqual([response.status, calls], [400, 0]);
});

test('direct uploads never pass EXIF identity data on to the reader', async t => {
  let forwarded = false;
  const post = await fakeApi(t, { readBill: async image => {
    forwarded = image.includes('QA-PRIVATE-MARKER');
    return { isBill: true, units: 1 };
  } });
  assert.ok(jpeg.includes('QA-PRIVATE-MARKER'));
  const response = await post('bill-photo', jpeg);
  assert.ok([200, 400, 415].includes(response.status));
  assert.equal(forwarded, false);
});

test('explanations reject spelled-out amounts in each supported language', () => {
  const examples = [
    ['en', 'This costs twenty rupees.'],
    ['roman', 'Yeh tax das rupay hai.'],
    ['ur', 'یہ ٹیکس دس روپے ہے۔'],
  ];
  assert.deepEqual(examples.map(([lang, text]) => checkedText(text, lang)), [null, null, null]);
});

test('explanations fall back for zero, compound number words and currency symbols', async t => {
  const cases = [
    ['en', 'Your tax is zero this month.'],
    ['ur', 'یہ بل صفر ہے۔'],
    ['ur', 'اس ماہ اکیس یونٹ استعمال ہوئے۔'],
    ['ur', 'آپ نے ساٹھ یونٹ استعمال کیے۔'],
    ['roman', 'Is mahine ikkis unit istemal hue.'],
    ['en', 'Amount shown in ₹.'],
    ['en', 'This charge is in €.'],
  ];
  let reply;
  const post = await fakeApi(t, { explain: async () => ({ units: reply }) });
  const accepted = [];
  for (const [language, text] of cases) {
    reply = text;
    const response = await post('bill-explain', JSON.stringify({ numbers: { units: 201 }, language }), 'application/json');
    assert.equal(response.status, 200);
    const body = await response.json();
    if (body.source !== 'builtin' || body.lines[0].text === text) accepted.push(text);
  }
  assert.deepEqual(accepted, []);
});

test('the default photo limit stops request 11 and leaves explanations available', async t => {
  let reads = 0;
  const post = await fakeApi(t, {
    readBill: async () => { reads++; return { isBill: true, units: 1 }; },
    explain: async () => ({}),
  });
  for (let i = 1; i <= 11; i++) {
    const response = await post('bill-photo', jpeg);
    assert.equal(response.status, i === 11 ? 429 : 200);
    await response.json();
  }
  assert.equal(reads, 10);
  const response = await post('bill-explain', JSON.stringify({ numbers: { units: 1 }, language: 'en' }), 'application/json');
  assert.equal(response.status, 200);
  await response.json();
});

test('the explanation limit stops request 121 before calling the provider', async t => {
  let calls = 0;
  const post = await fakeApi(t, { explain: async () => { calls++; return {}; } });
  for (let i = 1; i <= 121; i++) {
    const response = await post('bill-explain', JSON.stringify({ numbers: { units: 0 }, language: 'en' }), 'application/json');
    assert.equal(response.status, i === 121 ? 429 : 200);
    await response.json();
  }
  assert.equal(calls, 120);
});
