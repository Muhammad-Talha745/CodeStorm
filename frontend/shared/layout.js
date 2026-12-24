import { LANGS, applyLang, getLang, onLangChange, setLang } from './lang.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Clean two-tone / uniform stroke SVG icons. */
export function icon(name) {
  const paths = {
    zap: ['<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>'],
    grid: ['<rect x="3" y="3" width="7" height="7" rx="1"/>', '<rect x="14" y="3" width="7" height="7" rx="1"/>', '<rect x="14" y="14" width="7" height="7" rx="1"/>', '<rect x="3" y="14" width="7" height="7" rx="1"/>'],
    calculator: ['<rect x="4" y="2" width="16" height="20" rx="2"/>', '<line x1="8" y1="6" x2="16" y2="6"/>', '<line x1="8" y1="10" x2="8.01" y2="10"/>', '<line x1="12" y1="10" x2="12.01" y2="10"/>', '<line x1="16" y1="10" x2="16.01" y2="10"/>', '<line x1="8" y1="14" x2="8.01" y2="14"/>', '<line x1="12" y1="14" x2="12.01" y2="14"/>', '<line x1="16" y1="14" x2="16.01" y2="14"/>', '<line x1="8" y1="18" x2="12" y2="18"/>', '<line x1="16" y1="18" x2="16.01" y2="18"/>'],
    trending: ['<polyline points="22 17 13.5 8.5 8.5 13.5 2 7"/>', '<polyline points="16 17 22 17 22 11"/>'],
    scan: ['<path d="M3 7V5a2 2 0 0 1 2-2h2"/>', '<path d="M17 3h2a2 2 0 0 1 2 2v2"/>', '<path d="M21 17v2a2 2 0 0 1-2 2h-2"/>', '<path d="M7 21H5a2 2 0 0 1-2-2v-2"/>', '<line x1="7" y1="12" x2="17" y2="12"/>'],
    pin: ['<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/>', '<circle cx="12" cy="10" r="3"/>'],
    globe: ['<circle cx="12" cy="12" r="10"/>', '<line x1="2" y1="12" x2="22" y2="12"/>', '<path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>'],
    check: ['<polyline points="20 6 9 17 4 12"/>'],
  };
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.85');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = (paths[name] ?? paths.zap).join('');
  return svg;
}

const PAGES = [
  { href: '/', icon: 'grid', en: 'Home', shortEn: 'Home', ur: 'ہوم', shortUr: 'ہوم', roman: 'Home', shortRoman: 'Home' },
  { href: '/bill/', icon: 'calculator', en: 'Bill Estimator', shortEn: 'Bill', ur: 'بل اندازہ', shortUr: 'بل', roman: 'Bill Estimator', shortRoman: 'Bill' },
  { href: '/savings/', icon: 'trending', en: 'Savings Plan', shortEn: 'Save', ur: 'بچت پلان', shortUr: 'بچت', roman: 'Bachat Plan', shortRoman: 'Bachat' },
  { href: '/photo/', icon: 'scan', en: 'Know Your Bill', shortEn: 'Bill AI', ur: 'بل سمجھیں', shortUr: 'بل سمجھیں', roman: 'Bill Samjhein', shortRoman: 'Samjhein' },
  { href: '/schedule/', icon: 'zap', en: 'Load-Shedding', shortEn: 'Schedule', ur: 'لوڈ شیڈنگ', shortUr: 'شیڈول', roman: 'Load-Shedding', shortRoman: 'Schedule', needs: 'scheduleEnabled' },
];

const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};

let toastRegion = null;

/** Displays a clean toast notification. */
export function showToast(message) {
  if (!toastRegion) {
    toastRegion = el('div', { className: 'bb-toast-region', role: 'status', 'aria-live': 'polite' });
    document.body.append(toastRegion);
  }
  const toast = el('div', { className: 'bb-toast' }, icon('check'), el('span', { textContent: message }));
  toastRegion.append(toast);
  requestAnimationFrame(() => toast.classList.add('bb-toast-visible'));
  setTimeout(() => {
    toast.classList.remove('bb-toast-visible');
    setTimeout(() => toast.remove(), 220);
  }, 2800);
}

window.bbToast = showToast;

const config = await fetch('/api/config').then((r) => (r.ok ? r.json() : {})).catch(() => ({}));

const langSelect = el('select', { id: 'lang', className: 'lang-select' });
for (const [value, label] of Object.entries(LANGS)) {
  langSelect.append(el('option', { value, textContent: label }));
}
langSelect.value = getLang();
langSelect.addEventListener('change', () => setLang(langSelect.value));
langSelect.setAttribute('aria-label', 'Language / زبان');
onLangChange((lang) => { langSelect.value = lang; });

let savedLabel = null;
try { savedLabel = localStorage.getItem('bb.schedule.areaLabel'); } catch { /* ignore */ }

const brand = el('a', { className: 'brand-link', href: '/' },
  el('span', { className: 'brand-mark' }, icon('zap')),
  el('span', {}, 'Bijli ', el('span', { className: 'brand-accent', textContent: 'Buddy' })));

const desktopNav = el('nav', { className: 'ke-nav' });
desktopNav.setAttribute('aria-label', 'Main');
for (const page of PAGES) {
  if (page.needs && !config[page.needs]) continue;
  const link = el('a', { href: page.href });
  Object.assign(link.dataset, { en: page.en, ur: page.ur, roman: page.roman });
  if (location.pathname === page.href) link.setAttribute('aria-current', 'page');
  desktopNav.append(link);
}

const ctaText = el('span', { className: 'area-pill-text' });
if (savedLabel) {
  ctaText.textContent = savedLabel;
} else {
  Object.assign(ctaText.dataset, { en: 'Find Feeder', ur: 'فیڈر تلاش کریں', roman: 'Feeder Dhoondein' });
}
const headerCta = el('a', { className: 'ke-header-cta', href: '/schedule/' }, icon('pin'), ctaText);
if (!config.scheduleEnabled) headerCta.hidden = true;

const header = el('header', { className: 'ke-header' },
  el('div', { className: 'ke-header-inner' },
    brand,
    desktopNav,
    el('div', { className: 'ke-header-utils' },
      el('div', { className: 'ke-lang-box' }, icon('globe'), langSelect),
      headerCta)));

const mobileNav = el('nav', { className: 'mobile-bottom-nav' });
mobileNav.setAttribute('aria-label', 'Mobile navigation');
for (const page of PAGES) {
  if (page.needs && !config[page.needs]) continue;
  const label = el('span');
  Object.assign(label.dataset, { en: page.shortEn, ur: page.shortUr, roman: page.shortRoman });
  const link = el('a', { href: page.href }, icon(page.icon), label);
  if (location.pathname === page.href) link.setAttribute('aria-current', 'page');
  mobileNav.append(link);
}

// Clean White KE-Style Footer
const footerAboutDesc = el('p');
Object.assign(footerAboutDesc.dataset, {
  en: 'An independent home energy helper for K-Electric households in Karachi. Free, private, no login required.',
  ur: 'کراچی میں کے الیکٹرک گھروں کے لیے ایک آزاد گھریلو معاون۔ مفت، محفوظ، لاگ ان کی ضرورت نہیں۔',
  roman: 'Karachi mein K-Electric gharon ke liye azaad home energy helper. Muft, mehfooz, login ki zaroorat nahi.',
});

const footerAbout = el('div', {}, el('h3', { textContent: 'Bijli Buddy' }), footerAboutDesc);

const footerLinksList = el('ul', { className: 'ke-footer-links' });
for (const page of PAGES) {
  if (page.needs && !config[page.needs]) continue;
  const a = el('a', { href: page.href });
  Object.assign(a.dataset, { en: page.en, ur: page.ur, roman: page.roman });
  footerLinksList.append(el('li', {}, a));
}

const footerQuickHeading = el('h3');
Object.assign(footerQuickHeading.dataset, { en: 'Quick Links', ur: 'اہم روابط', roman: 'Quick Links' });

const footerKeHeading = el('h3');
Object.assign(footerKeHeading.dataset, { en: 'Official K-Electric Resources', ur: 'سرکاری کے الیکٹرک ذرائع', roman: 'Official K-Electric Links' });

const footerKeList = el('ul', { className: 'ke-footer-links' },
  el('li', {}, el('a', { href: 'https://ke.com.pk/load-shed-schedule/', target: '_blank', rel: 'noopener noreferrer', textContent: 'K-Electric Load-Shed Schedule' })),
  el('li', {}, el('a', { href: 'https://ke.com.pk/tariff-structure/', target: '_blank', rel: 'noopener noreferrer', textContent: 'K-Electric Tariff Structure' })),
  el('li', {}, el('span', { textContent: 'KE Helpline: 118 · KE Live App' })));

const footerDisclaimer = el('span');
Object.assign(footerDisclaimer.dataset, {
  en: 'Independent Karachi community tool · Estimates only, verify final figures on your K-Electric bill.',
  ur: 'آزاد کراچی کمیونٹی ٹول · صرف اندازہ، حتمی رقم اپنے کے الیکٹرک بل پر چیک کریں۔',
  roman: 'Independent Karachi community tool · Sirf andaza, aakhri raqam apne KE bill par check karein.',
});

const footer = el('footer', { className: 'ke-footer' },
  el('div', { className: 'ke-footer-inner' },
    footerAbout,
    el('div', {}, footerQuickHeading, footerLinksList),
    el('div', {}, footerKeHeading, footerKeList)),
  el('div', { className: 'ke-footer-bottom' }, footerDisclaimer, el('span', { textContent: 'Karachi · S.R.O. 279(I)/2026' })));

document.body.prepend(header);
document.body.append(footer, mobileNav);

for (const node of document.querySelectorAll('[data-needs]')) node.hidden = !config[node.dataset.needs];
for (const node of document.querySelectorAll('[data-until]')) node.hidden = Boolean(config[node.dataset.until]);

window.addEventListener('bb:area-changed', (ev) => {
  const name = ev.detail?.name;
  if (!name) return;
  ctaText.removeAttribute('data-en');
  ctaText.textContent = name;
});

applyLang();
