// Finds words that could state an amount in English, Roman Urdu or Urdu.
// It is strict on purpose: a harmless sentence is sometimes refused, and then our ready-made one is shown.

const ENGLISH = `zero nil one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen
  seventeen eighteen nineteen twenty thirty forty fourty fifty sixty seventy eighty ninety hundred hundreds thousand thousands
  lakh lakhs lac million billion crore dozen half double twice triple percent percentage
  rs pkr re rupee rupees paisa paise dollar dollars usd euro euros`;

// Spelled the way squash() leaves them, so "ikkis", "ikees" and "ikis" are all found.
const ROMAN = `sifar sifr do tin char panch pach che chay chah sat ath nau das gyarah giyarah gyara barah bara terah tera chaudah chauda
  pandrah pandra solah sola satrah satra atharah athara unis bis ikis bais bayis teis tais teyis chaubis chobis pachis chabis
  satais satayis athais athayis tis unchas pachas bawan tirpan trepan pachpan chapan satar asi nabe nave navay nabay
  sau so sekra hazar hazaron lakhon karor adha adhi dugna dugni dogna tigna sawa derh dhai paune pauna darjan
  fisad fesad rupay rupaye rupaiya rupiya rupiyah rupia rupe rupai paisay paise paisa`;
const ROMAN_ENDINGS = /(ntis|ktis|atis|rtis|htis|chatis|alis|awan|sath|hatar|chatar|tatar|asi|anve|anwe|anway|anave)$/;

const URDU = `صفر دو تین چار پانچ چھ چھے چھہ سات آٹھ نو دس گیارہ بارہ تیرہ چودہ پندرہ سولہ سترہ اٹھارہ انیس بیس اکیس بائیس تئیس تیئیس تیئس
  چوبیس پچیس چھبیس ستائیس اٹھائیس انتیس تیس بتیس چھتیس انچاس پچاس اکاون باون ترپن تریپن چون پچپن چھپن ستاون اٹھاون ساٹھ
  ستر ستتر اٹھتر نوے سو سینکڑا سینکڑوں ہزار ہزاروں لاکھ لاکھوں کروڑ کروڑوں آدھا آدھی آدھے دگنا دگنی دوگنا دوگنی سوا ڈیڑھ ڈھائی پونے درجن
  فیصد فیصدی روپے روپیہ روپیے روپئے روپیوں روپوں پیسہ پیسے پیسوں`;
const URDU_ENDINGS = /(تیس|بیس|الیس|سٹھ|ہتر|انوے|یاسی|راسی|ناسی|تاسی|ٹھاسی|واسی|چاسی)$/;

/** "Ikkees" and "ikis" become the same word. */
const squash = (word) => word.replace(/ee/g, 'i').replace(/oo/g, 'u').replace(/(.)\1+/g, '$1');

const list = (text) => text.trim().split(/\s+/);
const english = new Set(list(ENGLISH));
const roman = new Set(list(ROMAN).map(squash));
const urdu = new Set(list(URDU));

/** One spelling for letters that look the same, without vowel marks or invisible characters. */
const tidy = (text) => text.normalize('NFKC').toLowerCase()
  .replace(/[\p{M}\p{Cf}\u0640]/gu, '').replace(/[يىې]/g, 'ی').replace(/ك/g, 'ک').replace(/[ةۃە]/g, 'ہ');

/** language: 'en', 'roman' or 'ur'. */
export function mentionsAmount(text, language) {
  const clean = tidy(text);
  if (/[\p{N}\p{Sc}%٪‰]/u.test(clean)) return true;
  // "ek" and "ایک" also mean "a", and "اسی" also means "this same", so they count only before a unit.
  if (/(^|[^\p{L}])(ek|aik|ایک|اسی)\s+(units?|yunit|kw|kilowatts?|یونٹ|کلو)/u.test(clean)) return true;
  return clean.split(/[^\p{L}]+/u).some((word) =>
    english.has(word)
    || (language === 'roman' && (roman.has(squash(word)) || ROMAN_ENDINGS.test(squash(word))))
    || (language === 'ur' && (urdu.has(word) || URDU_ENDINGS.test(word))));
}
