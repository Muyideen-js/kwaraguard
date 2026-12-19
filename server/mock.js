// Keyword rules standing in for Claude when there is no key or no network.
// Same steps, same shapes. Everything it returns is marked "offline rules" in the interface.
import { fold, findAreaInText, findLgaInText } from './places.js';

const ENGINE = 'offline rules';

// Yoruba phrases it can gloss into English. This is a word list, not a translator.
const GLOSS = [
  ['ji foonu', 'stole a phone'], ['ja foonu', 'snatched a phone'], ['gba foonu', 'took a phone'], ['foonu', 'phone'],
  ['ji okada', 'stole a motorcycle'], ['okada', 'motorcycle'], ['alupupu', 'motorcycle'], ['moto', 'car'],
  ['ji gbe', 'kidnapped'], ['jigbe', 'kidnapped'], ['ajinigbe', 'kidnappers'], ['adigunjale', 'armed robbers'],
  ['ole', 'thief'], ['ibon', 'gun'], ['obe', 'knife'], ['ada', 'machete'], ['ja', 'fight'], ['lu', 'beat'], ['ji', 'stole'],
  ['awon okunrin meji', 'two men'], ['awon okunrin', 'men'], ['okunrin', 'man'], ['obinrin', 'woman'], ['omo', 'child'],
  ['ile itaja', 'shop'], ['oja', 'market'], ['ile', 'house'], ['owo', 'money'], ['lale ana', 'last night'], ['ana', 'yesterday'],
  ['laaro yii', 'this morning'], ['laaaro yii', 'this morning'], ['laaro', 'in the morning'], ['laaaro', 'in the morning'], ['loni', 'today'], ['lale', 'at night'], ['nisinsin yii', 'just now'],
];

const RULES = [
  ['kidnapping', /\b(kidnap\w*|abduct\w*|ji gbe|jigbe|ajinigbe|taken away by force)\b/],
  ['robbery', /\b(rob\w*|snatch\w*|gunpoint|armed|adigunjale|ibon|ja foonu|(at|with) (a )?(gun|knife))\b/],
  ['theft', /\b(stole\w*|steal\w*|theft|thief|burgl\w*|broke into|broken into|ole|ji)\b/],
  ['assault', /\b(assault\w*|beat\w*|attack\w*|fight\w*|stab\w*|slap\w*|lu|ija)\b/],
  ['suspicious_activity', /\b(suspicious|strange|lurking|loiter\w*|watching|follow\w*|unknown (men|people|car|vehicle))\b/],
];

const TIMES = [
  [/\b(last night|lale ana)\b/, 'last night', 14], [/\b(yesterday|ana)\b/, 'yesterday', 24],
  [/\b(this morning|laaro yii)\b/, 'this morning', 4], [/\b(just now|now|nisinsin yii)\b/, 'just now', 0],
  [/\b(today|loni)\b/, 'today', 2], [/\bthis afternoon\b/, 'this afternoon', 1],
];

export const translate = (text) => {
  const t = ` ${fold(text)} `;
  const words = [];
  let rest = t;
  for (const [yo, en] of GLOSS) if (rest.includes(` ${yo} `)) { words.push(en); rest = rest.replaceAll(` ${yo} `, '  '); }
  const place = findAreaInText(text)?.area ?? findLgaInText(text);
  if (place) words.push(`at ${place}`);
  return { language: 'yoruba', english: words.length ? `Key words: ${words.join(', ')}.` : text, _engine: ENGINE };
};

export const classify = (english) => {
  const hit = RULES.find(([, re]) => re.test(fold(english)));
  return {
    crime_type: hit?.[0] ?? 'other',
    confidence: hit ? 'medium' : 'low',
    reason: hit ? `Matched the word "${fold(english).match(hit[1])[0]}"` : 'No known crime word found',
    _engine: ENGINE,
  };
};

export const extract = (english, now) => {
  const p = findAreaInText(english);
  const when = TIMES.find(([re]) => re.test(fold(english)));
  return {
    area: p?.area ?? null,
    lga: p?.lga ?? findLgaInText(english),
    landmark: null,
    time_text: when?.[1] ?? null,
    occurred_at: when ? new Date(Date.parse(now) - when[2] * 3600e3).toISOString() : null,
    _engine: ENGINE,
  };
};

const ASK = {
  location: { en: 'Where did this happen? Please name the area or a place nearby.', yo: 'Níbo ni ó ti ṣẹlẹ̀? Ẹ jọ̀wọ́, ẹ sọ orúkọ àdúgbò náà.' },
  event: { en: 'Can you tell me a little more about what happened?', yo: 'Ẹ jọ̀wọ́, kí ló ṣẹlẹ̀ gan-an?' },
};
export const question = (_english, missing, lang) => ({ question: ASK[missing.includes('where') ? 'location' : 'event'][lang], _engine: ENGINE });

const NAMES = {
  kidnapping: ['Kidnapping reported', 'ìjínigbé'], robbery: ['Robbery reported', 'ìdigunjalè'], theft: ['Theft reported', 'olè jíjà'],
  assault: ['Assault reported', 'ìkọlù'], suspicious_activity: ['Suspicious activity reported', 'ìṣe tó fura'], other: ['Incident reported', 'ìṣẹ̀lẹ̀'],
};

export const summarise = (f, lang) => {
  const where = f.area ?? f.lga;
  const [headline, yo] = NAMES[f.crime_type];
  return {
    headline,
    summary: `The resident reports: "${f.report_in_english.replace(/\n\nAsked:.*\nResident answered: /s, '. ')}" Location: ${where ?? 'not given'}. Time: ${f.time_text ?? 'not given'}.`,
    readback: lang === 'yo' ? `Mo gbọ́ pé ${yo} ṣẹlẹ̀${where ? ` ní ${where}` : ''}. Ṣé bẹ́ẹ̀ ni?` : `I understood: ${headline.toLowerCase()}${where ? ` at ${where}` : ''}. Is that right?`,
    _engine: ENGINE,
  };
};
