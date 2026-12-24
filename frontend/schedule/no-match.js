// What the search shows when nothing matches: help finding the feeder name, and up to 3 close names.
// Never say or suggest here that there will be no power cuts.

export const NO_MATCH = {
  en: "No match found. Check the spelling, or look for your feeder name at the top of your KE bill, in the KE Live app (Power tab), or by calling 118. If the name is right, it isn't in the K-Electric list we use, so check with K-Electric.",
  ur: 'کوئی نام نہیں ملا۔ ہجے دیکھ لیں، یا اپنے فیڈر کا نام کے الیکٹرک کے بل کے اوپر والے حصے میں یا KE Live ایپ (Power ٹیب) میں دیکھیں، یا 118 پر کال کر کے پوچھیں۔ اگر نام درست ہے تو یہ کے الیکٹرک کی اُس فہرست میں نہیں جو ہم استعمال کرتے ہیں، اس لیے کے الیکٹرک سے معلوم کریں۔',
  roman: 'Koi naam nahi mila. Spelling dekh lein, ya apne feeder ka naam KE bill ke upar walay hissay mein ya KE Live app (Power tab) mein dekhein, ya 118 par call kar ke poochein. Agar naam theek hai to yeh K-Electric ki us list mein nahi jo hum istemal karte hain, is liye K-Electric se maloom karein.',
};

export const DID_YOU_MEAN = { en: 'Did you mean…?', ur: 'کیا آپ کا مطلب یہ تھا؟', roman: 'Kya aap ka matlab yeh tha?' };

const tidy = (text) => String(text ?? '').toUpperCase().replace(/\s+/g, ' ').trim();

/** How many letters must be added, removed, changed or swapped with a neighbour to turn `a` into `b`. */
function distance(a, b) {
  let before = [];
  let last = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
    }
    [before, last] = [last, row];
  }
  return last[b.length];
}

/**
 * Up to `max` grid names, feeder names or words from them that are close to `query`, best first.
 * Searching for any of them finds at least one area. Short text gets no guesses: too many would fit.
 */
export function closeMatches(areas, query, max = 3) {
  const wanted = tidy(query);
  if (wanted.length < 4) return [];
  const allowed = wanted.length < 7 ? 1 : 2;

  const uses = new Map(); // name or word -> how many areas have it
  for (const area of areas) {
    const names = [tidy(area.grid), tidy(String(area.name ?? '').replace(/\(.*$/, ''))];
    const words = names.flatMap((name) => name.split(/[^A-Z0-9]+/)).filter((word) => /^[A-Z]{4,}$/.test(word));
    for (const text of new Set([...names, ...words])) if (text) uses.set(text, (uses.get(text) ?? 0) + 1);
  }

  return [...uses]
    .filter(([text]) => Math.abs(text.length - wanted.length) <= allowed)
    .map(([text, count]) => ({ text, count, off: distance(wanted, text) }))
    .filter(({ off }) => off <= allowed)
    .sort((a, b) => a.off - b.off || b.count - a.count || a.text.localeCompare(b.text))
    .slice(0, max)
    .map(({ text }) => text);
}

/**
 * Fills `box` with the message and a button for each close name.
 * `pick` is the one from /shared/lang.js; `onPick(name)` runs when a button is pressed.
 */
export function renderNoMatch(box, { areas, query, pick, onPick }) {
  const add = (tag, props, parent = box) => {
    const node = Object.assign(document.createElement(tag), props);
    parent.append(node);
    return node;
  };
  box.replaceChildren();
  const close = closeMatches(areas, query);
  if (close.length > 0) {
    add('p', { textContent: pick(DID_YOU_MEAN) }).style.fontWeight = '700';
    const row = add('p', {});
    Object.assign(row.style, { display: 'flex', flexWrap: 'wrap', gap: '0.6rem' });
    for (const name of close) {
      const button = add('button', { type: 'button', className: 'btn btn-secondary' }, row);
      add('bdi', { dir: 'ltr', textContent: name }, button).style.whiteSpace = 'normal';
      button.addEventListener('click', () => onPick(name));
    }
  }
  add('p', { textContent: pick(NO_MATCH) });
}
