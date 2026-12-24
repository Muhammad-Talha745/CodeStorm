// Savings and slab sums. Every "what if" works out the whole bill again with bill.js.
import { calculateBill, classify, homeUnits, roundUnits } from './bill.js';

/** The full bill for a home, from its appliances. */
export function billFor(home, tariff) {
  return calculateBill({ ...home, units: roundUnits(homeUnits(home.items, home.days)) }, tariff);
}

const withItem = (home, index, change) => ({
  ...home,
  items: home.items.map((item, i) => (i === index ? { ...item, ...change } : item)),
});

/** The home with one appliance used `minutes` less a day. */
export const withCut = (home, index, minutes) =>
  withItem(home, index, { hours: Math.max(0, home.items[index].hours - minutes / 60) });

/** Half of the daily use in whole minutes, the most we ever suggest cutting. The tiny extra absorbs rounding: 4.1 hours is 123. */
const halfMinutes = (hours) => Math.floor(hours * 30 + 1e-6);

/** Steps of 5 minutes, unless the appliance is used too little for that. */
function cutMinutes(hours, wanted) {
  const half = halfMinutes(hours);
  return Math.min(wanted, half < 5 ? half : Math.floor(half / 5) * 5);
}

/**
 * One change at a time, compared with the same starting bill, best first.
 * Each idea is { type: 'cut' | 'replace', index, minutes?, replaceId?, watts?, bill, saves }.
 */
export function savingIdeas(home, appliances, tariff) {
  const byId = new Map(appliances.map((a) => [a.id, a]));
  const now = billFor(home, tariff).total;
  const ideas = [];
  home.items.forEach((item, index) => {
    const { cut, replace } = byId.get(item.id);
    const minutes = cut ? cutMinutes(item.hours, cut) : 0;
    if (minutes > 0) ideas.push({ type: 'cut', index, minutes, bill: billFor(withCut(home, index, minutes), tariff) });
    const watts = byId.get(replace)?.watts;
    if (watts < item.watts) {
      ideas.push({ type: 'replace', index, replaceId: replace, watts, bill: billFor(withItem(home, index, { watts }), tariff) });
    }
  });
  return ideas
    .map((idea) => ({ ...idea, saves: now - idea.bill.total }))
    .filter((idea) => idea.saves >= 0.5)
    .sort((a, b) => b.saves - a.saves);
}

/**
 * Where the home stands between two limits.
 * next: { limit, left, costs } where `costs` is the price of going one unit past the limit, or null at the top.
 * over: { limit, units, saves } where `saves` is the gain from coming down to the limit, or null at the bottom.
 */
export function slabStatus(home, tariff) {
  const units = roundUnits(homeUnits(home.items, home.days));
  const total = (u) => calculateBill({ ...home, units: u }, tariff).total;
  // The 50-unit limit matters only while lifeline rates apply.
  const limitsAt = (u) => tariff.classes[classify({ ...home, units: u }, tariff)].slabs.map((s) => s.upTo);
  const limits = [...new Set(Object.values(tariff.classes).flatMap((c) => c.slabs.map((s) => s.upTo)))]
    .filter((limit) => limit !== null && limitsAt(limit).includes(limit))
    .sort((a, b) => a - b);

  const nextLimit = limits.find((limit) => limit >= units);
  const overLimit = limits.findLast((limit) => limit < units);
  return {
    units,
    next: nextLimit === undefined ? null
      : { limit: nextLimit, left: nextLimit - units, costs: total(nextLimit + 1) - total(nextLimit) },
    over: overLimit === undefined ? null
      : { limit: overLimit, units: units - overLimit, saves: total(units) - total(overLimit) },
  };
}

/**
 * The fewest whole minutes a day to cut from one appliance so the month ends at or under `limit`.
 * Returns null when that would take more than half of its use.
 */
export function minutesToReach(home, index, limit) {
  const most = halfMinutes(home.items[index].hours);
  const reached = (minutes) => roundUnits(homeUnits(withCut(home, index, minutes).items, home.days)) <= limit;
  for (let minutes = 0; minutes <= most; minutes += 1) if (reached(minutes)) return minutes;
  return null;
}

/** The appliance that needs the smallest share of its use cut to reach the limit, or -1. */
export function easiestToCut(home, appliances, limit) {
  const canCut = new Set(appliances.filter((a) => a.cut).map((a) => a.id));
  let best = -1;
  let bestShare = Infinity;
  home.items.forEach((item, index) => {
    const minutes = canCut.has(item.id) ? minutesToReach(home, index, limit) : null;
    if (minutes === null || item.hours === 0) return;
    const share = minutes / (item.hours * 60);
    if (share < bestShare) [best, bestShare] = [index, share];
  });
  return best;
}

/** Indexes of appliances whose use can be cut by at least one minute. */
export function cuttable(home, appliances) {
  const canCut = new Set(appliances.filter((a) => a.cut).map((a) => a.id));
  return home.items.flatMap((item, i) => (canCut.has(item.id) && halfMinutes(item.hours) >= 1 ? [i] : []));
}

/**
 * What using one appliance less would save. With a `limit` it takes the minutes needed to reach it;
 * if that is not realistic, or there is no limit, it takes 20 minutes (or half the use, if that is less).
 */
export function cutTip(home, index, limit, tariff) {
  const needed = limit === null ? null : minutesToReach(home, index, limit);
  const minutes = needed ?? Math.min(20, halfMinutes(home.items[index].hours));
  const bill = billFor(withCut(home, index, minutes), tariff);
  return { minutes, reaches: needed !== null, bill, saves: billFor(home, tariff).total - bill.total };
}

/**
 * The warning to lead with: whichever limit is nearer.
 * Returns { kind: 'over' | 'next' | 'top', limit, status, index } where `index` is the appliance to suggest, or -1.
 */
export function slabWarning(home, appliances, tariff) {
  const status = slabStatus(home, tariff);
  const { next, over } = status;
  const isOver = over !== null && next !== null && over.units < next.left;
  const kind = isOver ? 'over' : next ? 'next' : 'top';
  // Above the last limit, coming back down to it is the useful thing to show.
  const limit = kind === 'next' ? null : over.limit;
  let index = limit === null ? -1 : easiestToCut(home, appliances, limit);
  if (index === -1) {
    let best = -Infinity;
    for (const i of cuttable(home, appliances)) {
      const { saves } = cutTip(home, i, null, tariff);
      if (saves > best) [index, best] = [i, saves];
    }
  }
  return { kind, limit, status, index };
}
