import { LANGS, applyLang, getLang, onLangChange, setLang } from './lang.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Crisp Lucide-style inline SVG icons (stroke-width="1.75"). */
export function icon(name) {
  const paths = {
    zap: ['<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>'],
    grid: ['<rect x="3" y="3" width="7" height="7" rx="1"/>', '<rect x="14" y="3" width="7" height="7" rx="1"/>', '<rect x="14" y="14" width="7" height="7" rx="1"/>', '<rect x="3" y="14" width="7" height="7" rx="1"/>'],
    calculator: ['<rect x="4" y="2" width="16" height="20" rx="2"/>', '<line x1="8" y1="6" x2="16" y2="6"/>', '<line x1="8" y1="10" x2="8.01" y2="10"/>', '<line x1="12" y1="10" x2="12.01" y2="10"/>', '<line x1="16" y1="10" x2="16.01" y2="10"/>', '<line x1="8" y1="14" x2="8.01" y2="14"/>', '<line x1="12" y1="14" x2="12.01" y2="14"/>', '<line x1="16" y1="14" x2="16.01" y2="14"/>', '<line x1="8" y1="18" x2="12" y2="18"/>', '<line x1="16" y1="18" x2="16.01" y2="18"/>'],
    trending: ['<polyline points="22 17 13.5 8.5 8.5 13.5 2 7"/>', '<polyline points="16 17 22 17 22 11"/>'],
    scan: ['<path d="M3 7V5a2 2 0 0 1 2-2h2"/>', '<path d="M17 3h2a2 2 0 0 1 2 2v2"/>', '<path d="M21 17v2a2 2 0 0 1-2 2h-2"/>', '<path d="M7 21H5a2 2 0 0 1-2-2v-2"/>', '<line x1="7" y1="12" x2="17" y2="12"/>'],
    pin: ['<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/>', '<circle cx="12" cy="10" r="3"/>'],
    check: ['<polyline points="20 6 9 17 4 12"/>'],
  };
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.75');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = (paths[name] ?? paths.zap).join('');
  return svg;
}

const PAGES = [
  { href: '/', icon: 'grid', en: 'Overview', shortEn: 'Home', ur: 'جائزہ', shortUr: 'ہوم', roman: 'Overview', shortRoman: 'Home' },
  { href: '/bill/', icon: 'calculator', en: 'Bill Estimator', shortEn: 'Bill', ur: 'بل اندازہ', shortUr: 'بل', roman: 'Bill Estimator', shortRoman: 'Bill' },
  { href: '/savings/', icon: 'trending', en: 'Savings Plan', shortEn: 'Save', ur: 'بچت پلان', shortUr: 'بچت', roman: 'Savings Plan', shortRoman: 'Bachat' },
  { href: '/photo/', icon: 'scan', en: 'AI Bill Explainer', shortEn: 'AI Scan', ur: 'بل سمجھیں', shortUr: 'اسکین', roman: 'Bill Explainer', shortRoman: 'Scan' },
  { href: '/schedule/', icon: 'zap', en: 'Load-Shedding', shortEn: 'Outages', ur: 'لوڈ شیڈنگ', shortUr: 'شیڈول', roman: 'Load-Shedding', shortRoman: 'Schedule', needs: 'scheduleEnabled' },
];

const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};

let toastRegion = null;

/** Displays a subtle, accessible toast notification. */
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

function makeLangSelect(id) {
  const select = el('select', { className: 'lang-select' });
  if (id) select.id = id;
  for (const [value, label] of Object.entries(LANGS)) {
    select.append(el('option', { value, textContent: label }));
  }
  select.value = getLang();
  select.addEventListener('change', () => setLang(select.value));
  select.setAttribute('aria-label', 'Language / زبان');
  return select;
}

const langDesktop = makeLangSelect('lang');
const langMobile = makeLangSelect('lang-mobile');
onLangChange((lang) => {
  langDesktop.value = lang;
  langMobile.value = lang;
});

function makeBrand() {
  return el('a', { className: 'brand-link', href: '/' },
    el('span', { className: 'brand-mark' }, icon('zap')),
    el('span', { textContent: 'Bijli Buddy' }));
}

function readSavedAreaLabel() {
  try {
    const label = localStorage.getItem('bb.schedule.areaLabel');
    if (label) return label;
  } catch { /* private mode */ }
  return null;
}

const savedLabel = readSavedAreaLabel();

function makeAreaText() {
  const span = el('span', { className: 'area-pill-text' });
  if (savedLabel) {
    span.textContent = savedLabel;
  } else {
    Object.assign(span.dataset, { en: 'Karachi Feeders', ur: 'کراچی فیڈرز', roman: 'Karachi Feeders' });
  }
  return span;
}

// 1. Desktop Fixed Left Sidebar
const sidebarNav = el('nav', { className: 'sidebar-nav' });
sidebarNav.setAttribute('aria-label', 'Main');
for (const page of PAGES) {
  if (page.needs && !config[page.needs]) continue;
  const label = el('span');
  Object.assign(label.dataset, { en: page.en, ur: page.ur, roman: page.roman });
  const link = el('a', { href: page.href }, icon(page.icon), label);
  if (location.pathname === page.href) link.setAttribute('aria-current', 'page');
  sidebarNav.append(link);
}

const sidebarAreaLabel = el('span');
Object.assign(sidebarAreaLabel.dataset, { en: 'Karachi Feeder', ur: 'کراچی فیڈر', roman: 'Karachi Feeder' });

const sidebarAreaValue = el('span', { className: 'sidebar-area-value' });
if (savedLabel) {
  sidebarAreaValue.textContent = savedLabel;
} else {
  Object.assign(sidebarAreaValue.dataset, { en: 'Select your area →', ur: 'علاقہ چنیں ←', roman: 'Apna ilaqa chunein →' });
}

const sidebarAreaCard = el('a', { className: 'sidebar-area-card', href: '/schedule/' },
  el('span', { className: 'sidebar-area-label' }, icon('pin'), sidebarAreaLabel),
  sidebarAreaValue);
if (!config.scheduleEnabled) sidebarAreaCard.hidden = true;

const sidebar = el('aside', { className: 'desktop-sidebar' },
  el('div', { className: 'sidebar-brand' }, makeBrand()),
  sidebarNav,
  el('div', { className: 'sidebar-footer' }, sidebarAreaCard, langDesktop));

// 2. Mobile Compact Top Bar
const mobileAreaPill = el('a', { className: 'area-pill-link', href: '/schedule/' }, icon('pin'), makeAreaText());
if (!config.scheduleEnabled) mobileAreaPill.hidden = true;

const mobileHeader = el('header', { className: 'mobile-header' },
  makeBrand(),
  el('div', { className: 'mobile-header-actions' }, mobileAreaPill, langMobile));

// 3. Mobile Fixed Bottom Navigation Bar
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

document.body.prepend(sidebar, mobileHeader);
document.body.append(mobileNav);

// Wrap main contents cleanly for max-width alignment on wide desktop screens
const main = document.querySelector('main');
if (main && !main.querySelector(':scope > .page-shell')) {
  const shell = el('div', { className: 'page-shell' });
  while (main.firstChild) shell.append(main.firstChild);
  main.append(shell);
}

// Keep data-needs / data-until contract working across all pages
for (const node of document.querySelectorAll('[data-needs]')) node.hidden = !config[node.dataset.needs];
for (const node of document.querySelectorAll('[data-until]')) node.hidden = Boolean(config[node.dataset.until]);

// Allow schedule page to update the sidebar/header area label live
window.addEventListener('bb:area-changed', (ev) => {
  const name = ev.detail?.name;
  if (!name) return;
  sidebarAreaValue.removeAttribute('data-en');
  sidebarAreaValue.textContent = name;
  const pillText = mobileAreaPill.querySelector('.area-pill-text');
  if (pillText) {
    pillText.removeAttribute('data-en');
    pillText.textContent = name;
  }
});

applyLang();
