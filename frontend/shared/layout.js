import { LANGS, applyLang, getLang, setLang } from './lang.js';

const PAGES = [
  { href: '/', en: 'Home', ur: 'ہوم', roman: 'Home' },
  { href: '/bill/', en: 'Bill', ur: 'بل', roman: 'Bill' },
  { href: '/savings/', en: 'Save', ur: 'بچت', roman: 'Bachat' },
  { href: '/photo/', en: 'Understand', ur: 'بل سمجھیں', roman: 'Samjhein' },
  { href: '/schedule/', en: 'Load-shedding', ur: 'لوڈ شیڈنگ', roman: 'Load-shedding', needs: 'scheduleEnabled' },
];

const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};

const config = await fetch('/api/config').then((r) => (r.ok ? r.json() : {})).catch(() => ({}));

const select = el('select', { id: 'lang' });
for (const [value, label] of Object.entries(LANGS)) select.append(el('option', { value, textContent: label }));
select.value = getLang();
select.addEventListener('change', () => setLang(select.value));
select.setAttribute('aria-label', 'Language / زبان');

const nav = el('nav', { className: 'site-nav' });
nav.setAttribute('aria-label', 'Main');
for (const page of PAGES) {
  if (page.needs && !config[page.needs]) continue;
  const link = el('a', { href: page.href });
  Object.assign(link.dataset, { en: page.en, ur: page.ur, roman: page.roman });
  if (location.pathname === page.href) link.setAttribute('aria-current', 'page');
  nav.append(link);
}

document.body.prepend(
  el('header', { className: 'site-header' },
    el('div', { className: 'site-header-row' },
      el('a', { className: 'site-name', href: '/', textContent: 'Bijli Buddy' }), select),
    nav));

// An element with data-needs="scheduleEnabled" shows only when that part is ready;
// data-until="scheduleEnabled" shows only while it is not.
for (const node of document.querySelectorAll('[data-needs]')) node.hidden = !config[node.dataset.needs];
for (const node of document.querySelectorAll('[data-until]')) node.hidden = Boolean(config[node.dataset.until]);

applyLang();
