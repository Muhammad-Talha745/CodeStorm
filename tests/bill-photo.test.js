import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { test } from 'node:test';
import { createApp } from '../backend/app.js';
import { mentionsAmount } from '../backend/bill-photo/amount-words.js';
import { checkedText, factsAbout, LANGUAGES, readyText } from '../backend/bill-photo/explain.js';
import { createFakeGemini } from '../backend/bill-photo/fake.js';
import { createGemini } from '../backend/bill-photo/gemini.js';
import { cleanJpeg } from '../backend/bill-photo/jpeg.js';
import { cleanNumbers, FIELDS } from '../frontend/shared/bill-numbers.js';
import { openDb } from '../backend/db.js';
import { toBox } from '../frontend/photo/cover.js';
import { calculateBill } from '../frontend/shared/bill.js';
import { compareTotal, justOverSlab } from '../frontend/shared/bill-check.js';

const { numbers: sample } = JSON.parse(readFileSync(new URL('../frontend/photo/sample.json', import.meta.url)));

/** One part of a JPEG: its marker, its length and its bytes. */
const part = (marker, bytes) => Buffer.concat([Buffer.from([0xff, marker, (bytes.length + 2) >> 8, (bytes.length + 2) & 255]), Buffer.from(bytes)]);
/** Every part a JPEG needs, in order. The picture inside is not a real one. */
const jpeg = (width = 800, height = 1200) => {
  const size = Buffer.alloc(19);
  size.writeUInt16BE(0xffc0, 0); size.writeUInt16BE(17, 2); size[4] = 8;
  size.writeUInt16BE(height, 5); size.writeUInt16BE(width, 7);
  return Buffer.concat([Buffer.from([0xff, 0xd8]), part(0xdb, new Uint8Array(65)), size, part(0xc4, new Uint8Array(17)),
    part(0xda, [1, 1, 0, 0, 63, 0]), Buffer.from([1, 2, 0xff, 0, 3, 0xff, 0xd0, 4, 0xff, 0xd9])]);
};

async function run(gemini, fn, photoLimits, options) {
  const server = (await createApp({ db: openDb(':memory:'), gemini, photoLimits: { perMinute: 100, perMinuteForAll: 100, ...photoLimits }, ...options })).listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const call = async (path, init) => {
    const res = await fetch(`http://127.0.0.1:${server.address().port}${path}`, init);
    return { status: res.status, body: await res.json() };
  };
  try {
    await fn({
      get: call,
      photo: (body = jpeg(), headers = {}) => call('/api/bill-photo', { method: 'POST', body, headers: { 'content-type': 'image/jpeg', ...headers } }),
      explain: (data) => call('/api/bill-explain', { method: 'POST', body: JSON.stringify(data), headers: { 'content-type': 'application/json' } }),
    });
  } finally {
    server.closeAllConnections();
    server.close();
  }
}
/** Runs with console.error replaced, and returns what it was given. */
async function quietly(fn) {
  const real = console.error;
  const said = [];
  console.error = (...args) => said.push(args.join(' '));
  try { await fn(); } finally { console.error = real; }
  return said.join('\n');
}

test('without a key: photo reading is off, explanations still work', () => run(null, async ({ get, photo, explain }) => {
  const config = (await get('/api/config')).body;
  assert.equal(config.photoEnabled, false);
  assert.equal(config.photoFake, false);
  const off = await photo();
  assert.deepEqual([off.status, off.body.error.code], [503, 'PHOTO_OFF']);
  for (const language of LANGUAGES) {
    const { status, body } = await explain({ numbers: sample, language });
    assert.equal(status, 200);
    assert.equal(body.source, 'builtin');
    assert.deepEqual(body.lines.map((l) => l.field), Object.keys(FIELDS));
    for (const { field, text } of body.lines) assert.equal(text, readyText(field, language));
  }
}));

test('fake Gemini gives the sample numbers and says it is fake', () => run(createFakeGemini(), async ({ get, photo }) => {
  assert.equal((await get('/api/config')).body.photoFake, true);
  assert.deepEqual(await photo(), { status: 200, body: { numbers: sample } });
  const partly = (await photo(jpeg(), { 'X-Fake-Reply': 'partly' })).body.numbers;
  assert.deepEqual([partly.units, partly.fuel, partly.quarterly, partly.total], [201, null, null, null]);
}));

test('each failure gives a clear code and nothing private is logged', async () => {
  const said = await quietly(() => run(createFakeGemini(), async ({ photo }) => {
    for (const [reply, status, code] of [['notbill', 422, 'NOT_A_BILL'], ['fail', 502, 'PHOTO_FAILED'], ['busy', 429, 'TOO_MANY'], ['slow', 502, 'PHOTO_FAILED']]) {
      const { status: got, body } = await photo(jpeg(), { 'X-Fake-Reply': reply });
      assert.deepEqual([got, body.error.code], [status, code], reply);
    }
  }, { timeoutMs: 900 }));
  assert.doesNotMatch(said, /Fake failure|Fake limit|201/);
});

test('only real JPEG photos of a sensible size are sent on', async () => {
  let calls = 0;
  await run({ readBill: async () => { calls += 1; return { isBill: true, units: 5 }; } }, async ({ photo }) => {
    const png = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
    assert.equal((await photo(png)).status, 400);
    assert.equal((await photo(png, { 'content-type': 'image/png' })).status, 415);
    assert.equal((await photo('')).status, 400);
    assert.equal((await photo(jpeg(6000, 6000))).status, 413);
    assert.equal((await photo(Buffer.concat([jpeg(), Buffer.alloc(5.1 * 1024 * 1024)]))).status, 413);
    assert.equal(calls, 0);
    assert.equal((await photo()).body.numbers.units, 5);
  });
});

test('strange replies become empty fields or a clear error', async () => {
  for (const [reply, status] of [[null, 422], [{}, 422], [[], 422], [{ isBill: true }, 422], [{ isBill: 'true', units: 5 }, 422], [{ isBill: false, units: 5 }, 422], [{ isBill: true, units: -5, total: '900', gst: 10 }, 200]]) {
    await run({ readBill: async () => reply }, async ({ photo }) => {
      const { status: got, body } = await photo();
      assert.equal(got, status, JSON.stringify(reply));
      if (got === 200) assert.deepEqual([body.numbers.units, body.numbers.total, body.numbers.gst], [null, null, 10]);
    });
  }
});

test('too many tries are slowed down', () => run(createFakeGemini(), async ({ photo }) => {
  const codes = [];
  for (let i = 0; i < 3; i++) codes.push((await photo(jpeg(), { 'X-Fake-Reply': 'notbill' })).status);
  assert.deepEqual(codes, [422, 422, 429]);
}, { perMinute: 2 }));

test('only BEHIND_PROXY=1 enables proxy trust by default', async () => {
  const original = process.env.BEHIND_PROXY;
  try {
    for (const value of [undefined, '', '0', '1', 'true', 'false', '01', '1 ', '2']) {
      if (value === undefined) delete process.env.BEHIND_PROXY;
      else process.env.BEHIND_PROXY = value;
      const db = openDb(':memory:');
      try {
        const app = await createApp({ db });
        assert.equal(app.get('trust proxy'), value === '1' ? 1 : false, String(value));
      } finally {
        db.close();
      }
    }
  } finally {
    if (original === undefined) delete process.env.BEHIND_PROXY;
    else process.env.BEHIND_PROXY = original;
  }
});

test('behind a proxy each visitor has their own limit, and there is one for everyone', async () => {
  const from = (address) => ({ 'X-Fake-Reply': 'notbill', 'X-Forwarded-For': address });
  const codes = async (photo, addresses) => { const all = []; for (const a of addresses) all.push((await photo(jpeg(), from(a))).status); return all; };
  await run(createFakeGemini(), async ({ photo }) => assert.deepEqual(await codes(photo, ['1.1.1.1', '1.1.1.1', '2.2.2.2']), [422, 429, 422]), { perMinute: 1 }, { behindProxy: true });
  await run(createFakeGemini(), async ({ photo }) => assert.deepEqual(await codes(photo, ['1.1.1.1', '2.2.2.2', '3.3.3.3']), [422, 422, 429]), { perMinuteForAll: 2 }, { behindProxy: true });
  await run(createFakeGemini(), async ({ photo }) => assert.deepEqual(await codes(photo, ['1.1.1.1', '2.2.2.2']), [422, 429]), { perMinute: 1 }, { behindProxy: false });
});

test('a made-up address in front of the real one does not give a visitor more tries', () => run(createFakeGemini(), async ({ photo }) => {
  const codes = [];
  for (const address of ['9.9.9.1, 1.1.1.1', '9.9.9.2, 1.1.1.1', '9.9.9.2, 2.2.2.2']) {
    codes.push((await photo(jpeg(), { 'X-Fake-Reply': 'notbill', 'X-Forwarded-For': address })).status);
  }
  assert.deepEqual(codes, [422, 429, 422]);
}, { perMinute: 1 }, { behindProxy: true }));

test('explanations refuse bad input', () => run(null, async ({ explain }) => {
  for (const data of [{}, { numbers: sample }, { numbers: sample, language: 'fr' }, { numbers: [], language: 'en' }, { numbers: {}, language: 'en' },
    { numbers: { units: '201' }, language: 'en' }, { numbers: { units: 5, energy: -1 }, language: 'en' }, { numbers: { billMonth: '2026-13' }, language: 'en' }]) {
    assert.equal((await explain(data)).status, 400, JSON.stringify(data));
  }
}));

test('Gemini explains without seeing a number, and bad lines are replaced one by one', async () => {
  let asked;
  const good = 'This pays for the electricity you used this month.';
  const gemini = { explain: async (input) => { asked = input; return { energy: good, fixed: 'You pay Rs 700 every month for this.', total: 7 }; } };
  await run(gemini, async ({ explain }) => {
    const { body } = await explain({ numbers: { energy: 6653.1, fixed: 700, fuel: -50, total: 10536 }, language: 'en' });
    assert.equal(body.source, 'gemini');
    assert.deepEqual(body.lines, [
      { field: 'energy', text: good }, { field: 'fixed', text: readyText('fixed', 'en') },
      { field: 'fuel', text: readyText('fuel', 'en') }, { field: 'total', text: readyText('total', 'en') }]);
  });
  assert.doesNotMatch(JSON.stringify(asked), /\d/);
  assert.deepEqual(asked.facts, ['fuel is a credit that lowers this bill', 'energy is the largest charge']);
});

test('if Gemini cannot explain, the ready-made text is shown', async () => {
  await quietly(async () => {
    for (const explainBadly of [async () => { throw new Error('no'); }, () => new Promise(() => {}), async () => null]) {
      await run({ explain: explainBadly }, async ({ explain }) => {
        const { status, body } = await explain({ numbers: sample, language: 'ur' });
        assert.deepEqual([status, body.source, body.lines.length], [200, 'builtin', 11]);
      }, { timeoutMs: 200 });
    }
  });
});

test('text with a number or in the wrong script is thrown away', () => {
  for (const text of ['You pay 700 rupees here.', 'یہ ۷۰۰ روپے کا چارج ہے۔', 'This is eighteen percent tax.', 'short', 'x'.repeat(301), null, 5]) {
    for (const language of LANGUAGES) assert.equal(checkedText(text, language), null, String(text));
  }
  assert.equal(checkedText(readyText('duty', 'ur'), 'en'), null);
  assert.equal(checkedText(readyText('duty', 'en'), 'ur'), null);
  for (const field of Object.keys(FIELDS)) for (const language of LANGUAGES) assert.doesNotMatch(readyText(field, language), /\p{N}/u);
});

test('number words are found in many spellings, and plain sentences are left alone', () => {
  const amounts = {
    en: ['It is zero now.', 'Costs Twenty-five more.', 'Pay ₹ now', 'Pay € now', 'About PKR many'],
    roman: ['ikkis unit', 'ikees unit', 'bayalis unit', 'paintalees unit', 'pachattar unit', 'ninanway unit', 'chausath unit', 'teen sau', 'ek unit', 'twenty unit', 'Rupaye zyada'],
    ur: ['اکیس یونٹ', 'بیالیس یونٹ', 'پینسٹھ یونٹ', 'ننانوے یونٹ', 'چوراسی یونٹ', 'صفر ہے', 'ایک یونٹ', 'اسی یونٹ', 'بيس یونٹ', 'روپے زیادہ', '٪ زیادہ'],
  };
  for (const [language, texts] of Object.entries(amounts)) for (const text of texts) assert.equal(mentionsAmount(text, language), true, text);
  // Every number from 0 to 100, except 1, which also means "a".
  const urdu = `صفر دو تین چار پانچ چھ سات آٹھ نو دس گیارہ بارہ تیرہ چودہ پندرہ سولہ سترہ اٹھارہ انیس بیس اکیس بائیس تئیس چوبیس پچیس چھبیس ستائیس اٹھائیس انتیس تیس
    اکتیس بتیس تینتیس چونتیس پینتیس چھتیس سینتیس اڑتیس انتالیس چالیس اکتالیس بیالیس تینتالیس چوالیس پینتالیس چھیالیس سینتالیس اڑتالیس انچاس پچاس اکاون باون ترپن چون پچپن
    چھپن ستاون اٹھاون انسٹھ ساٹھ اکسٹھ باسٹھ ترسٹھ چونسٹھ پینسٹھ چھیاسٹھ سڑسٹھ اڑسٹھ انہتر ستر اکہتر بہتر تہتر چوہتر پچہتر چھہتر ستتر اٹھتر اناسی اسی اکیاسی بیاسی تراسی
    چوراسی پچاسی چھیاسی ستاسی اٹھاسی نواسی نوے اکانوے بانوے ترانوے چورانوے پچانوے چھیانوے ستانوے اٹھانوے ننانوے سو`.split(/\s+/);
  const roman = `sifar do teen char paanch chhe saat aath nau das gyarah barah terah chaudah pandrah solah satrah atharah unnees bees ikkees baees teis chaubees pachees chhabbees
    sattaees athaees untees tees ikattees battees taintees chauntees paintees chhattees saintees artees untalees chalees iktalees bayalees taintalees chawalees paintalees chhiyalees
    saintalees artalees unchas pachas ikyawan bawan tirpan chawwan pachpan chhappan sattawan athawan unsath saath iksath basath tirsath chausath painsath chhiyasath sarsath arsath
    unhattar sattar ikhattar bahattar tihattar chauhattar pachhattar chhihattar satattar athattar unasi assi ikyasi bayasi tirasi chaurasi pachasi chhiyasi sattasi athasi nawasi
    nabbay ikyanway banway tiranway chauranway pachanway chhiyanway sattanway athanway ninyanway sau`.split(/\s+/);
  assert.deepEqual([urdu.length, roman.length], [100, 100]);
  assert.deepEqual(urdu.filter((word) => !mentionsAmount(`${word} یونٹ`, 'ur')), []);
  assert.deepEqual(roman.filter((word) => !mentionsAmount(`${word} unit`, 'roman')), []);
  for (const [language, text] of [['en', 'This pays for the electricity you used, so do save some.'], ['roman', 'Yeh ek sarkari tax hai jo bijli ke istemal par lagta hai.'], ['ur', 'یہ ایک سرکاری ٹیکس ہے جو بجلی کے استعمال پر لگتا ہے۔']]) assert.equal(mentionsAmount(text, language), false, text);
  const ready = Object.keys(FIELDS).flatMap((field) => LANGUAGES.map((language) => [field, language])).filter(([field, language]) => mentionsAmount(readyText(field, language), language));
  assert.deepEqual(ready, [], 'Too strict for normal sentences');
});

test('the real client sends what Google documents, and tries the second model only when that can help', async () => {
  const seen = [];
  const answers = []; // What the stand-in does next: a status, or 'silent'
  const google = createServer((req, res) => {
    let body = '';
    req.on('data', (d) => { body += d; }).on('end', () => {
      seen.push({ url: req.url, body: JSON.parse(body) });
      const status = answers.shift() ?? 200;
      if (status === 'silent') return;
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(status === 200
        ? { id: 'x', status: 'completed', steps: [{ type: 'model_output', content: [{ type: 'text', text: JSON.stringify({ isBill: true, units: 201 }) }] }] }
        : { error: { message: 'limit', code: status } }));
    });
  }).listen(0);
  await new Promise((resolve) => google.once('listening', resolve));
  try {
    const gemini = createGemini({ apiKey: 'not-a-real-key', baseUrl: `http://127.0.0.1:${google.address().port}` });
    assert.deepEqual(await gemini.readBill(jpeg()), { isBill: true, units: 201 });
    const { body } = seen[0];
    assert.deepEqual([body.model, body.store, body.response_format.mime_type], ['gemini-3.5-flash-lite', false, 'application/json']);
    assert.deepEqual(body.input[1], { type: 'image', data: jpeg().toString('base64'), mime_type: 'image/jpeg' });
    assert.equal(body.generation_config.thinking_level, 'minimal');
    const used = async (...next) => {
      seen.length = 0;
      answers.push(...next);
      const result = await quick.readBill(jpeg()).then((reply) => reply.units, (err) => err.status);
      return [result, ...seen.map((s) => s.body.model)];
    };
    const quick = createGemini({ apiKey: 'not-a-real-key', baseUrl: `http://127.0.0.1:${google.address().port}`, models: [{ model: 'one', ms: 400 }, { model: 'two', ms: 400 }], callsPerMinute: 100 });
    await quietly(async () => {
      assert.deepEqual(await used(), [201, 'one']);
      for (const problem of [500, 503, 429, 'silent']) assert.deepEqual(await used(problem), [201, 'one', 'two'], String(problem));
      assert.deepEqual(await used(503, 429), [429, 'one', 'two']);
      for (const status of [400, 401, 403]) assert.deepEqual(await used(status), [status, 'one']);
    });
  } finally {
    google.closeAllConnections();
    google.close();
  }
});

test('a disconnected photo request does not start a second upload', { timeout: 5000 }, async t => {
  const models = [];
  const first = Promise.withResolvers();
  const release = Promise.withResolvers();
  const finished = Promise.withResolvers();
  const provider = createServer(async (req, res) => {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    models.push(JSON.parse(raw).model);
    first.resolve();
    await release.promise;
    res.writeHead(503, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error: { code: 503, message: 'busy' } }));
  }).listen(0, '127.0.0.1');
  const db = openDb(':memory:');
  const servers = [provider];
  t.after(() => {
    release.resolve();
    for (const server of servers) { server.closeAllConnections(); server.close(); }
    db.close();
  });
  await once(provider, 'listening');
  const client = createGemini({ apiKey: 'local-only', baseUrl: 'http://127.0.0.1:' + provider.address().port });
  const gemini = { readBill: (...args) => client.readBill(...args).finally(finished.resolve) };
  const app = (await createApp({ db, gemini })).listen(0, '127.0.0.1');
  servers.push(app);
  await once(app, 'listening');
  const closed = new Promise(resolve => app.once('request', (_, res) => {
    res.once('close', () => resolve(!res.writableFinished));
  }));
  const controller = new AbortController();
  const request = fetch('http://127.0.0.1:' + app.address().port + '/api/bill-photo', {
    method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: jpeg(), signal: controller.signal,
  });
  await first.promise;
  controller.abort();
  await assert.rejects(request, { name: 'AbortError' });
  assert.equal(await closed, true);
  release.resolve();
  await finished.promise;
  assert.deepEqual(models, ['gemini-3.5-flash-lite']);
});

test('running out of time tells Gemini to stop', async () => {
  let signal;
  const gemini = { readBill: (photo, options) => { signal = options.signal; return new Promise(() => {}); } };
  await quietly(() => run(gemini, async ({ photo }) => {
    assert.equal((await photo(jpeg())).status, 502);
    assert.equal(signal.aborted, true);
  }, { timeoutMs: 200 }));
});

test('the sample bill matches our own rates, its picture and its own total', () => {
  const tariff = JSON.parse(readFileSync(new URL('../frontend/data/tariff.json', import.meta.url)));
  const { lines, total } = calculateBill({ units: 201, kw: 2, history: 'none', phase: 'single' }, tariff);
  for (const name of ['energy', 'fixed', 'fuel', 'quarterly', 'surcharge', 'duty', 'gst']) assert.ok(Math.abs(lines[name] - sample[name]) < 0.01, name);
  assert.ok(Math.abs(total - sample.total) < 0.02);
  const svg = readFileSync(new URL('../frontend/photo/sample-bill.svg', import.meta.url), 'utf8');
  for (const name of ['energy', 'fuel', 'quarterly', 'surcharge', 'duty', 'gst', 'total']) assert.ok(svg.includes(sample[name].toLocaleString('en-US', { minimumFractionDigits: 2 })), name);
  assert.match(svg, /SAMPLE electricity bill/);
});

test('helpers handle odd input', () => {
  assert.deepEqual(cleanJpeg(jpeg(800, 1200)), { width: 800, height: 1200, data: jpeg(800, 1200) });
  for (const bad of [null, Buffer.alloc(0), Buffer.from([0xff, 0xd8]), Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]), jpeg(0, 5)]) assert.equal(cleanJpeg(bad), null);
  // Cut off anywhere, it is refused.
  for (let end = 0; end < jpeg().length; end++) assert.equal(cleanJpeg(jpeg().subarray(0, end)), null, String(end));
  // Extra details anywhere, and bytes after the end, are left out.
  const secret = part(0xe1, Buffer.from('SECRET'));
  const plain = jpeg();
  const scan = plain.indexOf(Buffer.from([0xff, 0xda]));
  const withExtras = Buffer.concat([plain.subarray(0, 2), secret, part(0xfe, Buffer.from('SECRET')), plain.subarray(2, scan), secret, plain.subarray(scan, -2), secret, plain.subarray(-2), Buffer.from('SECRET')]);
  assert.deepEqual(cleanJpeg(withExtras).data, plain);
  assert.ok(Object.values(cleanNumbers(undefined)).every((v) => v === null));
  assert.deepEqual(factsAbout(cleanNumbers({})), []);
});

test('our own sums on a bill: total check and just over a slab', () => {
  const tariff = JSON.parse(readFileSync(new URL('../frontend/data/tariff.json', import.meta.url)));
  assert.equal(compareTotal(sample).match, 'exact');
  for (const more of [0.01, 0.25, 4]) assert.equal(compareTotal({ ...sample, total: sample.total + more }).match, 'close', String(more));
  assert.equal(compareTotal({ ...sample, total: 12000 }).match, 'off');
  assert.equal(compareTotal({ ...sample, gst: null }), null);
  assert.deepEqual(justOverSlab(201, tariff), { over: 1, limit: 200 });
  for (const units of [null, 0, 1, 100, 200, 200.1, 221]) assert.equal(justOverSlab(units, tariff), null, String(units));
  assert.deepEqual(justOverSlab(701, tariff), { over: 1, limit: 700 });
});

test('covering boxes are whole pixels inside the photo, from any drag direction', () => {
  const size = { width: 100, height: 200 };
  assert.deepEqual(toBox({ x: 50.4, y: 60.6 }, { x: 10.6, y: 20.2 }, size), { x: 10, y: 20, w: 41, h: 41 });
  assert.deepEqual(toBox({ x: -5, y: -5 }, { x: 500, y: 500 }, size), { x: 0, y: 0, w: 100, h: 200 });
});
