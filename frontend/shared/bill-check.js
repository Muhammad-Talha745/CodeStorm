// Sums on the numbers from a real bill. Gemini never does these.
import { roundUnits } from './bill.js';

const AMOUNTS = ['energy', 'fixed', 'fuel', 'quarterly', 'surcharge', 'duty', 'gst'];

/** Compares the lines with the printed total. Null unless every amount is known. */
export function compareTotal(numbers) {
  if ([...AMOUNTS, 'total'].some((name) => numbers[name] === null)) return null;
  const sum = AMOUNTS.reduce((all, name) => all + numbers[name], 0);
  const gap = Math.abs(numbers.total - sum);
  return { sum, gap, match: gap < 0.005 ? 'exact' : gap <= 5 ? 'close' : 'off' }; // Bills round each line a little.
}

/** If a few units pushed the bill into a higher rate: how many, and past which limit. Otherwise null. */
export function justOverSlab(printed, tariff, few = 20) {
  if (printed === null) return null;
  const units = roundUnits(printed);
  const limit = tariff.classes.unprotected.slabs.map(({ upTo }) => upTo).filter((upTo) => upTo !== null && upTo < units).at(-1);
  return limit !== undefined && units - limit <= few ? { over: units - limit, limit } : null;
}
