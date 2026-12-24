// Words for the slab warning, shared by the bill page and the savings page.
import { rupees } from './bill.js';
import { pick } from './lang.js';
import { cutTip } from './savings.js';

export const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
export const bdi = (text) => el('bdi', { dir: 'ltr', textContent: text });

/** Turns "Saves {rs}" into nodes. Numbers stay left to right inside Urdu; names are plain text. */
export function fill(text, values) {
  // "1 unit", not "1 units". Urdu already uses one form.
  const words = pick(text).replace(/\{(\w+)\} (unit|minute|day|more unit)s/g, (all, key, word) => (values[key] === 1 ? `{${key}} ${word}` : all));
  return words.split(/\{(\w+)\}/).map((part, i) => {
    if (i % 2 === 0) return part;
    const value = values[part];
    return typeof value === 'number' ? bdi(value.toLocaleString('en-US')) : /^Rs /.test(value) ? bdi(value) : value;
  });
}

const T = {
  next: {
    en: 'You can use {left} more units before a higher rate. Going over {limit} units adds about {rs}.',
    ur: 'مہنگے ریٹ سے پہلے آپ {left} یونٹ اور استعمال کر سکتے ہیں۔ {limit} یونٹ سے اوپر جانے پر تقریباً {rs} بڑھ جاتے ہیں۔',
    roman: 'Mehngay rate se pehle aap {left} units aur istemal kar sakte hain. {limit} units se upar jane par taqreeban {rs} barh jate hain.',
  },
  edge: {
    en: 'You are at exactly {limit} units. The next unit moves you to a higher rate and adds about {rs}.',
    ur: 'آپ پورے {limit} یونٹ پر ہیں۔ اگلا یونٹ آپ کو مہنگے ریٹ پر لے جائے گا اور تقریباً {rs} بڑھا دے گا۔',
    roman: 'Aap pooray {limit} units par hain. Agla unit aap ko mehngay rate par le jayega aur taqreeban {rs} barha dega.',
  },
  over: {
    en: 'You are {units} units over {limit}. Coming down to {limit} units saves about {rs}.',
    ur: 'آپ {limit} یونٹ سے {units} یونٹ اوپر ہیں۔ {limit} یونٹ تک آنے سے تقریباً {rs} بچتے ہیں۔',
    roman: 'Aap {limit} units se {units} units upar hain. {limit} units tak aane se taqreeban {rs} bachte hain.',
  },
  top: {
    en: 'You are in the highest rate, {units} units over {limit}.',
    ur: 'آپ سب سے مہنگے ریٹ پر ہیں، {limit} یونٹ سے {units} یونٹ اوپر۔',
    roman: 'Aap sab se mehngay rate par hain, {limit} units se {units} units upar.',
  },
  tip: {
    en: 'Using {name} {minutes} minutes less a day saves about {rs}.',
    ur: '{name} روزانہ {minutes} منٹ کم چلانے سے تقریباً {rs} بچتے ہیں۔',
    roman: '{name} rozana {minutes} minute kam chalane se taqreeban {rs} bachte hain.',
  },
  tipEach: {
    en: 'Using {name} (all {count}) {minutes} minutes less a day saves about {rs}.',
    ur: '{name} (تمام {count}) روزانہ {minutes} منٹ کم چلانے سے تقریباً {rs} بچتے ہیں۔',
    roman: '{name} (tamam {count}) rozana {minutes} minute kam chalane se taqreeban {rs} bachte hain.',
  },
  tiny: {
    en: 'Using {name} {minutes} minutes less a day is too small to change this estimate.',
    ur: '{name} روزانہ {minutes} منٹ کم چلانے سے اس اندازے میں فرق نہیں پڑتا۔',
    roman: '{name} rozana {minutes} minute kam chalane se is andaze mein farq nahi parta.',
  },
  aimLower: {
    en: 'Real use changes from day to day, so aim a little lower.',
    ur: 'اصل استعمال روز بدلتا ہے، اس لیے تھوڑا اور کم رکھیں۔',
    roman: 'Asal istemal roz badalta hai, is liye thora aur kam rakhein.',
  },
  reach: {
    en: 'To come down to {limit} units, use {name} {minutes} minutes less a day.',
    ur: '{limit} یونٹ تک آنے کے لیے {name} روزانہ {minutes} منٹ کم چلائیں۔',
    roman: '{limit} units tak aane ke liye {name} rozana {minutes} minute kam chalayein.',
  },
  noCut: {
    en: 'None of the appliances in your list can be cut enough to reach {limit} units.',
    ur: 'آپ کی فہرست میں کوئی آلہ اتنا کم نہیں کیا جا سکتا کہ {limit} یونٹ تک آ سکیں۔',
    roman: 'Aap ki list mein koi appliance itna kam nahi kiya ja sakta ke {limit} units tak aa sakein.',
  },
  notEnough: {
    en: 'Cutting this alone by up to half is not enough to reach {limit} units.',
    ur: 'صرف اسے آدھا تک کم کرنا {limit} یونٹ تک آنے کے لیے کافی نہیں۔',
    roman: 'Sirf isay aadha tak kam karna {limit} units tak aane ke liye kaafi nahi.',
  },
};

/** The main sentence. `about` is 'next', 'over' or 'top'. */
export function slabLine(about, { next, over }) {
  if (about === 'next') {
    const text = next.left === 0 ? T.edge : T.next;
    return fill(text, { left: next.left, limit: next.limit, rs: rupees(next.costs) });
  }
  const text = about === 'top' ? T.top : T.over;
  return fill(text, { units: over.units, limit: over.limit, rs: rupees(over.saves) });
}

/** The appliance's name, numbered when the list has more than one row of the same kind. */
export function itemName(home, index, appliances) {
  const { id } = home.items[index];
  const name = pick(appliances.find((a) => a.id === id));
  const same = home.items.flatMap((item, i) => (item.id === id ? [i] : []));
  return same.length > 1 ? `${name} ${same.indexOf(index) + 1}` : name;
}

/** How to come down to a limit further away with one appliance, or that it cannot be done. */
export function reachLine(home, index, limit, name, tariff) {
  if (index === -1) return fill(T.noCut, { limit });
  const { minutes, reaches } = cutTip(home, index, limit, tariff);
  return reaches ? fill(T.reach, { limit, name, minutes }) : fill(T.notEnough, { limit });
}

/** What cutting one appliance does, as one or two sentences. */
export function tipLine(home, index, limit, name, tariff) {
  if (index === -1) return limit === null ? [] : fill(T.noCut, { limit });
  const { minutes, reaches, saves } = cutTip(home, index, limit, tariff);
  const { count } = home.items[index];
  const text = saves < 0.5 ? T.tiny : count > 1 ? T.tipEach : T.tip;
  const nodes = fill(text, { name, count, minutes, rs: rupees(saves) });
  if (limit === null) return nodes;
  return [...nodes, ' ', ...(reaches ? fill(T.aimLower, {}) : fill(T.notEnough, { limit }))];
}
