import { isOutOfDate, karachiToday, rupees } from '/shared/bill.js';
import { loadHome } from '/shared/home.js';
import { onLangChange, pick } from '/shared/lang.js';
import { showToast } from '/shared/layout.js';
import { billFor, cuttable, savingIdeas, slabWarning } from '/shared/savings.js';
import { bdi, el, fill, itemName, reachLine, slabLine, tipLine } from '/shared/slab-text.js';

const T = {
  now: { en: '{rs} · {units} kWh ({days}d)', ur: '{days} دن میں {units} یونٹ · {rs}', roman: '{rs} · {units} units ({days} din)' },
  cut: { en: '{name}: {minutes} min less / day', ur: '{name}: روزانہ {minutes} منٹ کم', roman: '{name}: rozana {minutes} minute kam' },
  cutEach: { en: '{name} (all {count}): {minutes} min less / day', ur: '{name} (تمام {count}): روزانہ {minutes} منٹ کم', roman: '{name} (tamam {count}): rozana {minutes} minute kam' },
  replace: { en: 'Switch {name} to {other}', ur: '{name} کی جگہ {other} لگائیں', roman: '{name} ki jagah {other} lagayein' },
  replaceEach: { en: 'Switch {name} (all {count}) to {other}', ur: '{name} (تمام {count}) کی جگہ {other} لگائیں', roman: '{name} (tamam {count}) ki jagah {other} lagayein' },
  watts: { en: '{from}W → {to}W typical', ur: '{from} سے {to} واٹ (عام اندازہ)', roman: '{from}W se {to}W (aam andaza)' },
  saves: { en: 'Saves ~{rs}/mo', ur: 'بچت ~{rs}/ماہ', roman: 'Bachat ~{rs}/mah' },
  after: { en: 'Single-change estimate: {rs} ({units} kWh)', ur: 'نیا اندازہ: {units} یونٹ کے {rs}', roman: 'Naya andaza: {units} units ke {rs}' },
  simulate: { en: 'Simulate fix', ur: 'لاگو کر کے دیکھیں', roman: 'Simulate karein' },
  simSaved: (rs, units) => ({
    en: `Saves ${rs} · ${units} kWh`,
    ur: `${rs} بچت · ${units} یونٹ`,
    roman: `${rs} bachat · ${units} units`,
  }),
  simApplied: { en: 'Simulation updated', ur: 'نیا متوقع بل اپ ڈیٹ ہو گیا', roman: 'Naya projected bill update ho gaya' },
};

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
  const activeSims = new Set();

  function renderSimulationBar() {
    if (activeSims.size === 0) {
      $('sim-box').hidden = true;
      return;
    }
    const simHome = structuredClone(home);
    for (const ideaIdx of activeSims) {
      const idea = ideas[ideaIdx];
      if (!idea) continue;
      const target = simHome.items[idea.index];
      if (idea.type === 'cut') {
        target.hours = Math.max(0, target.hours - idea.minutes / 60);
      } else if (idea.type === 'replace') {
        target.watts = Math.min(target.watts, idea.watts);
      }
    }
    const simBill = billFor(simHome, tariff);
    const savedRs = Math.max(0, bill.total - simBill.total);
    $('sim-box').hidden = false;
    $('sim-total').textContent = `${rupees(simBill.total)} · ${simBill.units} kWh`;
    $('sim-saved').textContent = pick(T.simSaved(rupees(savedRs), Math.max(0, bill.units - simBill.units)));
    $('sim-protected').hidden = !(bill.units > 200 && simBill.units <= 200 && home.history === 'protected');
  }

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
    const lower = kind === 'next' && status.over;
    $('slab-reach').hidden = !lower;
    if (lower) $('slab-reach').replaceChildren(...reachLine(home, chosen, lower.limit, nameOf(chosen), tariff));
  }

  function renderSlab() {
    const { kind, status } = warning;
    $('slab-main').replaceChildren(...slabLine(kind, status));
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
    $('ideas-note').hidden = ideas.length === 0;
    $('ideas').replaceChildren(...ideas.map((idea, ideaIdx) => {
      const { type, index, minutes, replaceId, watts, saves, bill: after } = idea;
      const { count, watts: from } = home.items[index];
      const title = type === 'cut' ? (count > 1 ? T.cutEach : T.cut) : (count > 1 ? T.replaceEach : T.replace);
      const other = replaceId && pick(byId.get(replaceId));
      const isOn = activeSims.has(ideaIdx);

      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = isOn;
      cb.addEventListener('change', () => {
        if (cb.checked) activeSims.add(ideaIdx);
        else activeSims.delete(ideaIdx);
        renderSimulationBar();
        renderIdeas();
        showToast(pick(T.simApplied));
      });

      const toggle = el('label', { className: 'bb-switch' },
        cb,
        el('span', { className: 'bb-switch-track' }),
        el('span', { textContent: pick(T.simulate) }));

      const li = el('li', { className: isOn ? 'save-idea-active' : '' },
        el('div', {},
          el('div', { className: 'save-idea-head' },
            el('h3', {}, ...fill(title, { name: nameOf(index), count, minutes, other })),
            el('span', { className: 'badge badge-emerald mono' }, ...fill(T.saves, { rs: rupees(saves) }))),
          el('p', { className: 'quiet' },
            ...fill(T.after, { rs: rupees(after.total), units: after.units }),
            ...(type === 'replace' ? [' · ', ...fill(T.watts, { from, to: watts })] : [])),
          el('div', { className: 'save-idea-foot' }, toggle)));
      return li;
    }));
  }

  function render() {
    $('now').replaceChildren(...fill(T.now, { rs: rupees(bill.total), units: bill.units, days: home.days }));
    renderSimulationBar();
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
