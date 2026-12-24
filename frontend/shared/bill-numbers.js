// The numbers on a bill and their limits. Used by the photo page, the server and the question we ask Gemini.

/** Amounts are rupees. Only the two adjustments can be negative on a real bill. */
export const FIELDS = {
  units: { min: 0, max: 100000, about: 'units consumed this month, in kWh' },
  sanctionedLoadKw: { min: 0.1, max: 1000, about: 'sanctioned load, in kW' },
  billMonth: { month: true, about: 'billing month, as YYYY-MM' },
  energy: { min: 0, max: 1e7, about: 'electricity or variable charges for the units, without fixed charges' },
  fixed: { min: 0, max: 1e7, about: 'fixed charges' },
  fuel: { min: -1e7, max: 1e7, about: 'fuel charges adjustment (FCA); negative if it is a credit' },
  quarterly: { min: -1e7, max: 1e7, about: 'quarterly tariff adjustment (QTA); negative if it is a credit' },
  surcharge: { min: 0, max: 1e7, about: 'PHL or DSS surcharge' },
  duty: { min: 0, max: 1e7, about: 'electricity duty' },
  gst: { min: 0, max: 1e7, about: 'general sales tax (GST)' },
  total: { min: 0, max: 1e7, about: 'total for the current month, before arrears and late payment surcharge' },
};

export const isUsable = ({ min, max, month }, value) =>
  month
    ? typeof value === 'string' && /^20\d\d-(0[1-9]|1[0-2])$/.test(value)
    : typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;

/** Every field, with anything missing or unusable as null. */
export const cleanNumbers = (data) =>
  Object.fromEntries(Object.entries(FIELDS).map(([name, rule]) => [name, isUsable(rule, data?.[name]) ? data[name] : null]));

/** The names of fields that were sent but are not usable. */
export const wrongFields = (data) =>
  Object.keys(FIELDS).filter((name) => data[name] !== null && data[name] !== undefined && !isUsable(FIELDS[name], data[name]));
