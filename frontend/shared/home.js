// The user's home, saved only on this phone. Used by the bill page and the savings page.
const KEY = 'bb.home';

export const LIMITS = {
  kw: { min: 0.1, max: 50 },
  days: { min: 1, max: 62 },
  watts: { min: 1, max: 20000 },
  count: { min: 1, max: 100, whole: true },
  hours: { min: 0, max: 24 },
};
export const HISTORIES = ['unsure', 'none', 'protected', 'lifeline'];

export const isValid = (field, value) => {
  const { min, max, whole } = LIMITS[field];
  return Number.isFinite(value) && value >= min && value <= max && (!whole || Number.isInteger(value));
};

export const emptyHome = () => ({ kw: 2, history: 'unsure', phase: 'single', days: 30, items: [], isSample: false });

/** Returns a safe copy of saved data. Anything unusable falls back to a default. */
export function cleanHome(data, knownIds) {
  const home = emptyHome();
  if (!data || typeof data !== 'object') return home;
  if (isValid('kw', data.kw)) home.kw = data.kw;
  if (isValid('days', data.days)) home.days = data.days;
  if (HISTORIES.includes(data.history)) home.history = data.history;
  if (['single', 'three'].includes(data.phase)) home.phase = data.phase;
  home.isSample = data.isSample === true;
  if (Array.isArray(data.items)) {
    home.items = data.items
      .filter((i) => i && knownIds.includes(i.id) && ['watts', 'count', 'hours'].every((f) => isValid(f, i[f])))
      .map(({ id, watts, count, hours }) => ({ id, watts, count, hours }));
  }
  return home;
}

export function loadHome(knownIds) {
  try {
    return cleanHome(JSON.parse(localStorage.getItem(KEY)), knownIds);
  } catch {
    return emptyHome();
  }
}

export function saveHome(home) {
  try { localStorage.setItem(KEY, JSON.stringify(home)); } catch { /* The page still works without saving. */ }
}
