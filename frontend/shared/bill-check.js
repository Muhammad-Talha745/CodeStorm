// Sums on the numbers from a real bill. Gemini never does these.

const AMOUNTS = ['energy', 'fixed', 'fuel', 'quarterly', 'surcharge', 'duty', 'gst'];

/** Compares the lines with the printed total. Null unless every amount is known. */
export function compareTotal(numbers) {
  if ([...AMOUNTS, 'total'].some((name) => numbers[name] === null)) return null;
  const sum = AMOUNTS.reduce((all, name) => all + numbers[name], 0);
  return { sum, gap: numbers.total - sum, matches: Math.abs(numbers.total - sum) <= 5 }; // Bills round each line.
}

/** If a few units pushed the bill into a higher rate: how many, and past which limit. Otherwise null. */
export function justOverSlab(units, tariff, few = 20) {
  if (units === null) return null;
  const limit = tariff.classes.unprotected.slabs.map(({ upTo }) => upTo).filter((upTo) => upTo !== null && upTo < units).at(-1);
  return limit !== undefined && units - limit <= few ? { over: Math.ceil(units - limit), limit } : null;
}
