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

const logo = el('img', {
  className: 'site-logo',
  src: '/shared/icon.svg',
  alt: '',
  width: 30,
  height: 30,
});

const brand = el('a', { className: 'site-name', href: '/' }, logo, el('span', { textContent: 'Bijli Buddy' }));
const langWrap = el('div', { className: 'site-lang-wrap' }, select);

document.body.prepend(
  el('header', { className: 'site-header' },
    el('div', { className: 'site-header-inner' },
      el('div', { className: 'site-header-row' }, brand, langWrap),
      nav)));

const footerLeft = el('span');
Object.assign(footerLeft.dataset, {
  en: 'Bijli Buddy — Built for Karachi K-Electric households. Free, private, no login required.',
  ur: 'بجلی بڈی — کراچی کے کے الیکٹرک گھروں کے لیے۔ مفت، محفوظ، لاگ ان کی ضرورت نہیں۔',
  roman: 'Bijli Buddy — Karachi ke K-Electric gharon ke liye. Muft, mehfooz, login ki zaroorat nahi.',
});

const footerRight = el('span');
Object.assign(footerRight.dataset, {
  en: 'Estimates only · Verify final figures on your KE bill',
  ur: 'صرف اندازہ · حتمی رقم اپنے کے الیکٹرک بل پر چیک کریں',
  roman: 'Sirf andaza · Aakhri raqam apne KE bill par check karein',
});

document.body.append(
  el('footer', { className: 'site-footer' },
    el('div', { className: 'site-footer-inner' }, footerLeft, footerRight)));

// An element with data-needs="scheduleEnabled" shows only when that part is ready;
// data-until="scheduleEnabled" shows only while it is not.
for (const node of document.querySelectorAll('[data-needs]')) node.hidden = !config[node.dataset.needs];
for (const node of document.querySelectorAll('[data-until]')) node.hidden = Boolean(config[node.dataset.until]);

applyLang();

const activeTab = nav.querySelector('a[aria-current="page"]');
if (activeTab) activeTab.scrollIntoView({ inline: 'nearest', block: 'nearest' });
