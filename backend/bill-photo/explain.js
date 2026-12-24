// Ready-made explanations, and the check on what Gemini writes. Amounts are added by the page, never here.
import { FIELDS } from '../../frontend/shared/bill-numbers.js';

export const LANGUAGES = ['en', 'ur', 'roman'];

const READY = {
  units: {
    en: 'This is how much electricity your home used in the month. More units can move you to a higher rate.',
    ur: 'یہ وہ بجلی ہے جو آپ کے گھر نے مہینے میں استعمال کی۔ زیادہ یونٹ آپ کو مہنگے ریٹ پر لے جا سکتے ہیں۔',
    roman: 'Yeh woh bijli hai jo aap ke ghar ne mahine mein istemal ki. Zyada units aap ko mehngay rate par le ja sakte hain.',
  },
  sanctionedLoadKw: {
    en: 'This is the load K-Electric approved for your home. Your fixed charge depends on it.',
    ur: 'یہ وہ لوڈ ہے جو کے الیکٹرک نے آپ کے گھر کے لیے منظور کیا ہے۔ فکسڈ چارج اسی پر لگتا ہے۔',
    roman: 'Yeh woh load hai jo K-Electric ne aap ke ghar ke liye manzoor kiya hai. Fixed charge isi par lagta hai.',
  },
  billMonth: {
    en: 'This is the month the bill is for.',
    ur: 'یہ بل اس مہینے کا ہے۔',
    roman: 'Yeh bill is mahine ka hai.',
  },
  energy: {
    en: 'This is the price of the units you used.',
    ur: 'یہ آپ کے استعمال کیے ہوئے یونٹوں کی قیمت ہے۔',
    roman: 'Yeh aap ke istemal kiye hue units ki qeemat hai.',
  },
  fixed: {
    en: 'You pay this every month for the connection. It depends on your sanctioned load and your rate.',
    ur: 'یہ رقم کنکشن کے لیے ہر مہینے لگتی ہے۔ یہ آپ کے منظور شدہ لوڈ اور ریٹ پر منحصر ہے۔',
    roman: 'Yeh raqam connection ke liye har mahine lagti hai. Yeh aap ke sanctioned load aur rate par munhasir hai.',
  },
  fuel: {
    en: 'The cost of fuel for making electricity goes up and down. This line adds or takes away the difference.',
    ur: 'بجلی بنانے کے ایندھن کی قیمت گھٹتی بڑھتی ہے۔ یہ لائن وہی فرق جمع یا کم کرتی ہے۔',
    roman: 'Bijli banane ke fuel ki qeemat ghatti barhti hai. Yeh line wohi farq jama ya kam karti hai.',
  },
  quarterly: {
    en: 'The government reviews power costs every few months. This line adds or takes away the difference.',
    ur: 'حکومت ہر چند مہینے بعد بجلی کے خرچ کا جائزہ لیتی ہے۔ یہ لائن وہی فرق جمع یا کم کرتی ہے۔',
    roman: 'Hukumat har chand mahine baad bijli ke kharchay ka jaiza leti hai. Yeh line wohi farq jama ya kam karti hai.',
  },
  surcharge: {
    en: 'This is an extra government charge on each unit. It helps pay the debt of the power sector.',
    ur: 'یہ ہر یونٹ پر حکومت کا اضافی چارج ہے۔ اس سے بجلی کے شعبے کا قرض ادا ہوتا ہے۔',
    roman: 'Yeh har unit par hukumat ka izafi charge hai. Is se bijli ke shobay ka qarz ada hota hai.',
  },
  duty: {
    en: 'This is a provincial tax on electricity.',
    ur: 'یہ بجلی پر صوبائی ٹیکس ہے۔',
    roman: 'Yeh bijli par subai tax hai.',
  },
  gst: {
    en: 'This is the general sales tax, charged on the other lines of the bill.',
    ur: 'یہ جنرل سیلز ٹیکس ہے، جو بل کی باقی لائنوں پر لگتا ہے۔',
    roman: 'Yeh general sales tax hai, jo bill ki baqi lines par lagta hai.',
  },
  total: {
    en: 'This is the total printed for this month. Old unpaid bills and late fees are separate.',
    ur: 'یہ اس مہینے کی کل رقم ہے جو بل پر لکھی ہے۔ پرانے بقایا جات اور لیٹ فیس الگ ہیں۔',
    roman: 'Yeh is mahine ki kul raqam hai jo bill par likhi hai. Purane baqaya bill aur late fee alag hain.',
  },
};

export const readyText = (field, language) => READY[field][language];

const AMOUNTS = ['energy', 'fixed', 'fuel', 'quarterly', 'surcharge', 'duty', 'gst'];

/** Plain facts worked out by our code, so Gemini can be helpful without seeing any number. */
export function factsAbout(numbers) {
  const facts = [];
  for (const name of ['fuel', 'quarterly']) if (numbers[name] < 0) facts.push(`${name} is a credit that lowers this bill`);
  const largest = AMOUNTS.filter((name) => numbers[name] > 0).sort((a, b) => numbers[b] - numbers[a])[0];
  if (largest) facts.push(`${largest} is the largest charge`);
  return facts;
}

// Words that could state an amount. A good sentence is sometimes refused too; then the ready-made one is shown.
// "ek" and "ایک" are allowed, because they also mean "a".
const AMOUNT_WORDS = {
  en: 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred hundreds thousand thousands lakh lakhs million crore half double twice triple percent rs pkr rupee rupees paisa',
  roman: 'do teen char chaar panch paanch chay chhe chhay saat aath nau das gyarah barah baara terah chaudah pandrah solah satrah atharah unnees bees pachees pachis tees chalees pachas pachaas saath sattar assi nabbay nabbe sau so hazar hazaar lakh karor crore aadha adha dugna fisad feesad percent rs rupay rupee rupees rupaye rupiya paisa paisay hundred thousand',
  ur: 'دو تین چار پانچ چھ چھے سات آٹھ نو دس گیارہ بارہ تیرہ چودہ پندرہ سولہ سترہ اٹھارہ انیس بیس پچیس تیس چالیس پچاس ساٹھ ستر نوے سو ہزار لاکھ کروڑ آدھا آدھی دگنا دوگنا فیصد فی‌صد روپے روپیہ روپیے روپئے پیسے پیسہ',
};
const amountWords = Object.fromEntries(Object.entries(AMOUNT_WORDS).map(([language, words]) => [language, new Set(words.split(' '))]));

/** Gemini's text for one line, or null if it breaks our rules: too long, has a number, or is in the wrong script. */
export function checkedText(text, language) {
  if (typeof text !== 'string') return null;
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length < 10 || clean.length > 300) return null;
  if (/[\p{N}%$₨]/u.test(clean)) return null;
  if (clean.toLowerCase().split(/[^\p{L}\p{M}\u200c]+/u).some((word) => amountWords[language].has(word))) return null;
  if (/[\u0600-\u06ff]/.test(clean) !== (language === 'ur')) return null;
  return clean;
}

export const linesToExplain = (numbers) => Object.keys(FIELDS).filter((name) => numbers[name] !== null);
