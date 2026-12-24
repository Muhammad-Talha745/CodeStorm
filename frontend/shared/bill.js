// All bill sums live here. Every rate comes from /data/tariff.json.

/** Units for one appliance in a month, not rounded. */
export const itemUnits = ({ watts, count, hours }, days) => (watts * count * hours * days) / 1000;

/** Units for the whole home, not rounded. */
export const homeUnits = (items, days) => items.reduce((sum, item) => sum + itemUnits(item, days), 0);

/** Rounds to a whole unit, half up. The tiny extra hides floating-point noise such as 200.49999999999997. */
export const roundUnits = (units) => Math.floor(units + 0.5 + 1e-9);

/**
 * Which rates apply to a month of `units`.
 * history: 'lifeline' (100 or less in each of the last 12 months),
 *          'protected' (200 or less in each of the last 6 months), or 'none'.
 */
export function classify({ units, kw, history, phase }, tariff) {
  const top = (name) => tariff.classes[name].slabs.at(-1).upTo;
  if (history === 'lifeline' && phase === 'single' && kw <= tariff.lifelineMaxKw && units <= top('lifeline')) return 'lifeline';
  if ((history === 'lifeline' || history === 'protected') && units <= top('protected')) return 'protected';
  return 'unprotected';
}

function energyCharge(units, { slabs, wholeMonthAtOneRate }, slab) {
  if (wholeMonthAtOneRate) return units * slab.rate;
  let from = 0;
  let sum = 0;
  for (const { upTo, rate } of slabs) {
    sum += Math.max(0, Math.min(units, upTo ?? Infinity) - from) * rate;
    from = upTo;
  }
  return sum;
}

/** `home` is { units, kw, history, phase } with whole units. Amounts are rupees, not rounded. */
export function calculateBill(home, tariff) {
  const { units, kw, phase } = home;
  const className = classify(home, tariff);
  const rates = tariff.classes[className];
  const slab = rates.slabs.find(({ upTo }) => upTo === null || units <= upTo);

  const energy = energyCharge(units, rates, slab);
  const fixed = slab.fixedPerKw * kw;
  const minimum = Math.max(0, (rates.minimumCharge?.[phase] ?? 0) - energy);
  const fuel = units * rates.fuel;
  const quarterly = units * rates.quarterly;
  const surcharge = units * rates.surcharge;
  const duty = units > tariff.duty.freeUpToUnits ? (energy + minimum + fuel + quarterly) * tariff.duty.rate : 0;
  const gst = (energy + fixed + minimum + fuel + quarterly + surcharge + duty) * tariff.gst;

  const lines = { energy, fixed, minimum, fuel, quarterly, surcharge, duty, gst };
  return { units, className, slab, lines, total: Object.values(lines).reduce((a, b) => a + b, 0) };
}

/** True when today (YYYY-MM-DD) is outside the months these rates cover. */
export const isOutOfDate = (tariff, today) => today < tariff.validFrom || today > tariff.validTo;

/** Today's date in Karachi as YYYY-MM-DD. */
export const karachiToday = (now = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi' }).format(now);

/** 10536.65 becomes "Rs 10,537". */
export const rupees = (amount, decimals = 0) =>
  `Rs ${amount.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}`;
