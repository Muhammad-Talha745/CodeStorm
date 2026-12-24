import express from 'express';
import { ApiError } from '../errors.js';
import { checkedText, factsAbout, LANGUAGES, linesToExplain, readyText } from './explain.js';
import { cleanJpeg } from './jpeg.js';
import { cleanNumbers, wrongFields } from '../../frontend/shared/bill-numbers.js';

const MAX_PIXELS = 25_000_000;

/** Allows `max` requests a minute from one address, or from everyone together if `address` always gives the same. */
function limitTo(max, address = (req) => req.ip) {
  const seen = new Map();
  return (req, res, next) => {
    const now = Date.now();
    for (const [ip, times] of seen) if (times.at(-1) <= now - 60_000) seen.delete(ip);
    const times = (seen.get(address(req)) ?? []).filter((t) => t > now - 60_000);
    if (times.length >= max) throw new ApiError(429, 'TOO_MANY', 'Too many tries. Please wait a minute.');
    seen.set(address(req), [...times, now]);
    next();
  };
}

/**
 * Runs `call(signal)`. After `ms`, or when the person leaves, it stops waiting and tells the call to stop too,
 * so that nothing more is sent to Google.
 */
async function within(ms, res, call) {
  const stop = new AbortController();
  let onStop;
  const stopped = new Promise((_, reject) => { onStop = () => reject(stop.signal.reason); });
  stop.signal.addEventListener('abort', onStop);
  stopped.catch(() => {}); // It may be rejected when nobody is waiting any more.
  const left = () => stop.abort(new Error('The person left'));
  const timer = setTimeout(() => stop.abort(new Error('Timed out')), ms);
  res.once('close', left);
  try {
    if (res.destroyed) left();
    stop.signal.throwIfAborted();
    return await Promise.race([call(stop.signal), stopped]);
  } finally {
    clearTimeout(timer);
    res.off('close', left);
    stop.signal.removeEventListener('abort', onStop);
  }
}

/**
 * `gemini` is null when there is no key: reading photos is off, and explanations use the ready-made text.
 * People on one Wi-Fi share one address, so the limits for an address leave room for a group. gemini.js protects the key.
 */
export function createBillPhotoRouter({ gemini, timeoutMs = 20_000, perMinute = 10, perMinuteForAll = 30, explainPerMinute = 120 }) {
  const router = express.Router();

  router.post('/bill-photo',
    (req, res, next) => {
      if (!gemini) throw new ApiError(503, 'PHOTO_OFF', 'Reading photos is switched off. Please type the numbers.');
      next();
    },
    limitTo(perMinute),
    limitTo(perMinuteForAll, () => 'everyone'), // Protects the Gemini key if someone fakes many addresses.
    express.raw({ type: 'image/jpeg', limit: '5mb' }),
    async (req, res) => {
      if (!req.is('image/jpeg')) throw new ApiError(415, 'BAD_TYPE', 'Please send a JPEG photo.');
      const photo = cleanJpeg(req.body);
      if (!photo) throw new ApiError(400, 'BAD_INPUT', 'This photo cannot be opened.');
      if (photo.width * photo.height > MAX_PIXELS) throw new ApiError(413, 'TOO_LARGE', 'This photo is too large.');

      let reply;
      try {
        reply = await within(timeoutMs, res, (signal) =>
          gemini.readBill(photo.data, { signal, fakeReply: gemini.isFake ? req.get('X-Fake-Reply') : undefined }));
      } catch (err) {
        if (res.destroyed) return;
        // Only the kind of error: its message could hold part of a reply.
        console.error('Gemini could not read a photo:', err?.name, err?.status ?? '');
        if (err?.status === 429) throw new ApiError(429, 'TOO_MANY', 'The photo reader is busy. Please try later.');
        throw new ApiError(502, 'PHOTO_FAILED', 'The photo could not be read. Please type the numbers.');
      }
      const numbers = cleanNumbers(reply);
      if (reply?.isBill !== true || Object.values(numbers).every((value) => value === null)) {
        throw new ApiError(422, 'NOT_A_BILL', 'We could not find electricity bill numbers in this photo.');
      }
      res.json({ numbers });
    });

  router.post('/bill-explain', limitTo(explainPerMinute), async (req, res) => {
    const { numbers, language } = req.body ?? {};
    if (!LANGUAGES.includes(language)) throw new ApiError(400, 'BAD_INPUT', 'Language must be en, ur or roman.');
    if (!numbers || typeof numbers !== 'object' || Array.isArray(numbers)) throw new ApiError(400, 'BAD_INPUT', 'Please send the numbers.');
    const wrong = wrongFields(numbers);
    if (wrong.length > 0) throw new ApiError(400, 'BAD_INPUT', `Please check: ${wrong.join(', ')}.`);
    const clean = cleanNumbers(numbers);
    const fields = linesToExplain(clean);
    if (fields.length === 0) throw new ApiError(400, 'BAD_INPUT', 'Please send at least one number.');

    let written = {};
    if (gemini && !gemini.isFake) {
      try {
        written = (await within(timeoutMs, res, (signal) =>
          gemini.explain({ fields, facts: factsAbout(clean), language }, { signal }))) ?? {};
      } catch (err) {
        if (res.destroyed) return;
        console.error('Gemini could not explain a bill:', err?.name, err?.status ?? '');
      }
    }
    const checked = fields.map((field) => ({ field, text: checkedText(written[field], language) }));
    res.json({
      lines: checked.map(({ field, text }) => ({ field, text: text ?? readyText(field, language) })),
      source: checked.some(({ text }) => text !== null) ? 'gemini' : 'builtin',
    });
  });

  return router;
}
