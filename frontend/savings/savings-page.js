import { isOutOfDate, karachiToday, rupees } from '/shared/bill.js';
import { loadHome } from '/shared/home.js';
import { onLangChange, pick } from '/shared/lang.js';
import { billFor, cuttable, savingIdeas, slabWarning } from '/shared/savings.js';
import { bdi, el, fill, itemName, reachLine, slabLine, tipLine } from '/shared/slab-text.js';

const T = {
  best: {
    cut: { en: 'Use {name} {minutes} minutes less a day and save about {rs} a month', ur: '{name} روزانہ {minutes} منٹ کم چلائیں اور مہینے میں تقریباً {rs} بچائیں', roman: '{name} rozana {minutes} minute kam chalayein aur mahine mein taqreeban {rs} bachayein' },
    cutEach: { en: 'Use {name} (all {count}) {minutes} minutes less a day and save about {rs} a month', ur: '{name} (تمام {count}) روزانہ {minutes} منٹ کم چلائیں اور مہینے میں تقریباً {rs} بچائیں', roman: '{name} (tamam {count}) rozana {minutes} minute kam chalayein aur mahine mein taqreeban {rs} bachayein' },
    replace: { en: 'Change {name} to {other} and save about {rs} a month', ur: '{name} کی جگہ {other} لگائیں اور مہینے میں تقریباً {rs} بچائیں', roman: '{name} ki jagah {other} lagayein aur mahine mein taqreeban {rs} bachayein' },
    replaceEach: { en: 'Change {name} (all {count}) to {other} and save about {rs} a month', ur: '{name} (تمام {count}) کی جگہ {other} لگائیں اور مہینے میں تقریباً {rs} بچائیں', roman: '{name} (tamam {count}) ki jagah {other} lagayein aur mahine mein taqreeban {rs} bachayein' },
  },
  now: { en: 'Estimate now: {rs} for {units} units in {days} days', ur: 'ابھی کا اندازہ: {days} دن میں {units} یونٹ کے {rs}', roman: 'Abhi ka andaza: {days} din mein {units} units ke {rs}' },
  cut: { en: '{name}: {minutes} minutes less a day', ur: '{name}: روزانہ {minutes} منٹ کم', roman: '{name}: rozana {minutes} minute kam' },
  cutEach: { en: '{name} (all {count}): {minutes} minutes less a day', ur: '{name} (تمام {count}): روزانہ {minutes} منٹ کم', roman: '{name} (tamam {count}): rozana {minutes} minute kam' },
  replace: { en: 'Change {name} to {other}', ur: '{name} کی جگہ {other} لگائیں', roman: '{name} ki jagah {other} lagayein' },
  replaceEach: { en: 'Change {name} (all {count}) to {other}', ur: '{name} (تمام {count}) کی جگہ {other} لگائیں', roman: '{name} (tamam {count}) ki jagah {other} lagayein' },
  watts: { en: 'From {from} to {to} watts (typical value).', ur: '{from} سے {to} واٹ (عام اندازہ)۔', roman: '{from} se {to} watts (aam andaza).' },
  saves: { en: 'Saves about {rs}', ur: 'تقریباً {rs} کی بچت', roman: 'Taqreeban {rs} ki bachat' },
  after: { en: 'New estimate: {rs} for {units} units', ur: 'نیا اندازہ: {units} یونٹ کے {rs}', roman: 'Naya andaza: {units} units ke {rs}' },
};

const TOP = 3; // Ideas shown before "Show more".

const $ = (id) => document.getElementById(id);
const getJson = async (url) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res.json();
};

try {
  const [tariff, { appliances }] = await Promise.all([getJson('/data/tariff.json'), getJson('/data/appliances.json')]);
  start(tariff, appliances);
} catch (err) {
  console.error(err);
  $('load-error').hidden = false;
}

function start(tariff, appliances) {
  const byId = new Map(appliances.map((a) => [a.id, a]));
  const home = loadHome([...byId.keys()]);
  if (home.items.length === 0) {
    $('empty').hidden = false;
    return;
  }
  const nameOf = (index) => (index === -1 ? '' : itemName(home, index, appliances));
  const bill = billFor(home, tariff);
  const warning = slabWarning(home, appliances, tariff);
  const ideas = savingIdeas(home, appliances, tariff);
  const choices = cuttable(home, appliances);
  let chosen = warning.index;

  function renderScale() {
    const { units, next, over } = warning.status;
    $('scale').hidden = !next;
    if (!next) return;
    const from = over?.limit ?? 0;
    const mark = el('span', { className: 'save-scale-fill' });
    mark.style.width = `${((units - from) / (next.limit - from)) * 100}%`;
    $('scale').replaceChildren(el('span', { className: 'save-scale-bar' }, mark), bdi(String(from)), bdi(String(next.limit)));
  }

  function renderTip() {
    const { kind, limit, status } = warning;
    $('tip').replaceChildren(...tipLine(home, chosen, limit, nameOf(chosen), tariff));
    // When the next limit is nearer, the one below is a second, harder goal.
    const lower = kind === 'next' && status.over;
    $('slab-reach').hidden = !lower;
    if (lower) $('slab-reach').replaceChildren(...reachLine(home, chosen, lower.limit, nameOf(chosen), tariff));
  }

  function renderSlab() {
    const { kind, limit, status, index } = warning;
    $('slab-main').replaceChildren(...slabLine(kind, status));
    $('slab-tip').replaceChildren(...tipLine(home, index, limit, nameOf(index), tariff));
    const other = kind === 'over' ? 'next' : kind === 'next' && status.over ? 'over' : null;
    $('slab-other').hidden = !other;
    if (other) $('slab-other').replaceChildren(...slabLine(other, status));
    $('protected-note').hidden = home.history !== 'protected';
    $('tip-field').hidden = chosen === -1;
    $('tip-choice').replaceChildren(...choices.map((index) => el('option', { value: index, textContent: nameOf(index) })));
    $('tip-choice').value = chosen;
    renderTip();
  }

  function renderIdeas() {
    $('no-ideas').hidden = ideas.length > 0;
    $('best').hidden = ideas.length === 0;
    $('top-section').hidden = ideas.length === 0;
    $('rest-section').hidden = ideas.length <= TOP;
    if (ideas.length > 0) {
      const { type, index, minutes, replaceId, saves } = ideas[0];
      const { count } = home.items[index];
      $('best').replaceChildren(...fill(T.best[count > 1 ? `${type}Each` : type],
        { name: nameOf(index), count, minutes, other: replaceId && pick(byId.get(replaceId)), rs: rupees(saves) }));
    }
    const rows = ideas.map(({ type, index, minutes, replaceId, watts, saves, bill: after }) => {
      const { count, watts: from } = home.items[index];
      const title = T[count > 1 ? `${type}Each` : type];
      const other = replaceId && pick(byId.get(replaceId));
      return el('li', {}, el('div', {},
        el('h3', {}, ...fill(title, { name: nameOf(index), count, minutes, other })),
        el('p', { className: 'save-amount' }, ...fill(T.saves, { rs: rupees(saves) })),
        el('p', { className: 'quiet' }, ...fill(T.after, { rs: rupees(after.total), units: after.units }),
          ...(type === 'replace' ? ['. ', ...fill(T.watts, { from, to: watts })] : []))));
    });
    $('ideas').replaceChildren(...rows.slice(0, TOP));
    $('ideas-rest').replaceChildren(...rows.slice(TOP));
  }

  function render() {
    $('now').replaceChildren(...fill(T.now, { rs: rupees(bill.total), units: bill.units, days: home.days }));
    renderSlab();
    renderIdeas();
  }

  $('tip-choice').addEventListener('change', () => { chosen = Number($('tip-choice').value); renderTip(); });
  $('sample-note').hidden = !home.isSample;
  $('unsure-note').hidden = home.history !== 'unsure';
  $('out-of-date').hidden = !isOutOfDate(tariff, karachiToday());
  renderScale();
  onLangChange(render);
  render();
  $('page').hidden = false;
}
