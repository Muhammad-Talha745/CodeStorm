// A stand-in for Gemini, for building and testing without a key. Started with `npm run start:fake`.
// It never looks at the photo: it always answers with the made-up sample bill.
import { readFileSync } from 'node:fs';

const sample = JSON.parse(readFileSync(new URL('../../frontend/photo/sample.json', import.meta.url)));
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** What the test menu on the page can ask for. */
export const FAKE_REPLIES = {
  ok: () => ({ isBill: true, ...sample.numbers }),
  partly: () => ({ isBill: true, ...sample.numbers, fuel: null, quarterly: 'unclear', total: null }),
  notbill: () => ({ isBill: false }),
  fail: () => { throw new Error('Fake failure'); },
  busy: () => { throw Object.assign(new Error('Fake limit'), { status: 429 }); },
  slow: () => new Promise(() => {}),
};

export const createFakeGemini = () => ({
  isFake: true,
  async readBill(jpeg, { fakeReply = 'ok' } = {}) {
    await wait(600);
    return (FAKE_REPLIES[fakeReply] ?? FAKE_REPLIES.ok)();
  },
  // No real words to offer, so the ready-made explanations are shown.
  async explain() { throw new Error('The fake Gemini does not write explanations'); },
});
