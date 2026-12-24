const KEY = 'bb.lang';
export const LANGS = { en: 'English', roman: 'Roman Urdu', ur: 'اردو' };
const listeners = new Set();
let current = read();

function read() {
  try {
    const saved = localStorage.getItem(KEY);
    return Object.hasOwn(LANGS, saved ?? '') ? saved : 'en';
  } catch {
    return 'en'; // Private mode can block storage.
  }
}

export const getLang = () => current;

export function setLang(lang) {
  if (!Object.hasOwn(LANGS, lang)) return;
  current = lang;
  try { localStorage.setItem(KEY, lang); } catch { /* The choice still works for this page. */ }
  applyLang();
  listeners.forEach((fn) => fn(lang));
}

/** Runs fn(lang) whenever the language changes. Returns a function that stops it. */
export function onLangChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Picks from { en, ur, roman }. */
export const pick = (texts) => texts[current] ?? texts.en;

/** Fills every element that has data-en, data-ur and data-roman. */
export function applyLang(root = document) {
  document.documentElement.lang = current === 'roman' ? 'ur-Latn' : current;
  document.documentElement.dir = current === 'ur' ? 'rtl' : 'ltr';
  for (const el of root.querySelectorAll('[data-en]')) {
    el.textContent = el.dataset[current] ?? el.dataset.en;
  }
}
