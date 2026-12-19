// What residents read, in Yoruba and English. Officers' pages are in English.
// The Yoruba was written by the AI that built this prototype and needs checking by a fluent speaker.
export const T = {
  en: {
    title: 'Report an incident', lead: 'Say what happened in your own words, by voice or by typing. The AI writes it up as a report for officers. You check it before it is sent.',
    privacy: 'No name or phone number needed', danger: 'In danger right now? Call 112',
    tap: 'Tap to speak', listening: 'Listening… tap to finish', working: 'Writing your report…', or: 'or type it',
    placeholder: 'What happened, where, and when?', sendText: 'Send', sampleTitle: 'Try an example',
    how: [['Speak or type', 'In Yoruba or English, as you would tell a friend.'], ['The AI writes it up', 'It finds what happened, where and when, and asks if something is missing.'], ['You check, then send', 'Officers review it. You get a number to follow it.']],
    you: 'You', voice: 'Voice note', agent: 'KwaraGuard asks', answer: 'Your answer', answerSend: 'Answer',
    draftTitle: 'Check your report', send: 'Send to officers', change: 'Change it', sent: 'Sent to officers',
    yourRef: 'Your report number', keep: 'Keep this number. You can follow your report on the Track page.',
    track: 'Follow my report', again: 'Send another report',
    edit: 'Change the text in the box above, then send it again.',
    noWords: 'I could not turn that recording into text. Please type what you said.',
    noYoruba: 'This browser cannot turn Yoruba speech into text. Please type what you said.',
    noMic: 'I cannot use the microphone. Allow it in the browser, or type your report.',
    short: 'That recording was too short. Hold on a little longer.',
    fail: 'Something went wrong and the report was not processed. Please send it again.',
    time: 'When', place: 'Where', noTime: 'Not given', cancel: 'Cancel',
    samples: [
      'Two men on a motorcycle snatched my phone at Tanke last night. One of them had a knife.',
      'Some guys dey follow people for Challenge area since morning. Dem dey inside one black jeep.',
      'Somebody broke into my shop and stole two phones.',
    ],
    // tracking
    trackTitle: 'Track a report', trackLead: 'See what officers have done with a report you sent. Officers\' private notes are never shown here.',
    refLabel: 'Report number', refGo: 'Track', refBad: 'Report numbers look like KG-0001.', refNone: 'No report with that number.',
    mineTitle: 'Your reports on this phone', mineEmpty: 'Reports you send from this phone appear here.',
    steps: ['Received', 'Being checked', 'Confirmed', 'Officers assigned', 'Closed'],
    updateOn: (id) => `Update on ${id}`,
    news: {
      under_review: 'Officers are checking your report.', verified: 'Officers have confirmed your report.',
      assigned: (u) => `It has been passed to the ${u}.`, in_progress: 'Officers are working on it.',
      closed: 'The case has been closed. Thank you for reporting.',
      not_confirmed: 'Officers could not confirm it. If you know more, please send a new report.',
    },
  },
  yo: {
    title: 'Ròyìn ìṣẹ̀lẹ̀', lead: 'Ẹ sọ ohun tó ṣẹlẹ̀ ní ọ̀rọ̀ ara yín, ní ohùn tàbí kí ẹ kọ ọ́. AI máa kọ ọ́ sílẹ̀ fún àwọn ọlọ́pàá. Ẹ máa yẹ̀ ẹ́ wò kí ẹ tó fi ránṣẹ́.',
    privacy: 'Ẹ ò nílò orúkọ tàbí nọ́ńbà fóònù', danger: 'Ẹ wà nínú ewu báyìí? Ẹ pe 112',
    tap: 'Ẹ tẹ̀ ẹ́ kí ẹ sọ̀rọ̀', listening: 'Mo ń gbọ́… ẹ tẹ̀ ẹ́ tí ẹ bá parí', working: 'Ó ń kọ ìròyìn yín…', or: 'tàbí kí ẹ kọ ọ́',
    placeholder: 'Kí ló ṣẹlẹ̀, níbo, àti nígbà wo?', sendText: 'Fi ránṣẹ́', sampleTitle: 'Ẹ dán àpẹẹrẹ wò',
    how: [['Ẹ sọ tàbí ẹ kọ', 'Ní Yorùbá tàbí Gẹ̀ẹ́sì, bí ẹ ṣe máa sọ fún ọ̀rẹ́ yín.'], ['AI máa kọ ọ́ sílẹ̀', 'Ó máa wá ohun tó ṣẹlẹ̀, ibi àti ìgbà, ó sì máa béèrè ohun tó kù.'], ['Ẹ yẹ̀ ẹ́ wò, ẹ fi ránṣẹ́', 'Àwọn ọlọ́pàá máa wò ó. Ẹ máa gba nọ́ńbà láti tẹ̀lé e.']],
    you: 'Ẹ̀yin', voice: 'Ohùn', agent: 'KwaraGuard béèrè', answer: 'Ìdáhùn yín', answerSend: 'Dáhùn',
    draftTitle: 'Ẹ yẹ ìròyìn yín wò', send: 'Fi ránṣẹ́', change: 'Ṣe àtúnṣe', sent: 'A ti fi ránṣẹ́ sí àwọn ọlọ́pàá',
    yourRef: 'Nọ́ńbà ìròyìn yín', keep: 'Ẹ pa nọ́ńbà yìí mọ́. Ẹ lè tẹ̀lé ìròyìn yín ní ojú-ìwé “Tẹ̀lé”.',
    track: 'Tẹ̀lé ìròyìn mi', again: 'Fi ìròyìn mìíràn ránṣẹ́',
    edit: 'Ẹ ṣe àtúnṣe ọ̀rọ̀ náà lókè, kí ẹ tún fi ránṣẹ́.',
    noWords: 'Mi ò lè sọ ohùn yẹn di ọ̀rọ̀. Ẹ jọ̀wọ́, ẹ kọ ohun tí ẹ sọ.',
    noYoruba: 'Ẹ̀rọ yìí ò lè sọ ohùn Yorùbá di ọ̀rọ̀. Ẹ jọ̀wọ́, ẹ kọ ohun tí ẹ sọ.',
    noMic: 'Mi ò lè lo makirofóònù. Ẹ gbà á láàyè, tàbí kí ẹ kọ ìròyìn yín.',
    short: 'Ohùn yẹn kúrú jù. Ẹ jọ̀wọ́, ẹ tún un sọ.',
    fail: 'Nǹkan kan ṣẹlẹ̀, ìròyìn yín ò lọ. Ẹ jọ̀wọ́, ẹ tún fi ránṣẹ́.',
    time: 'Ìgbà', place: 'Ibi', noTime: 'A ò sọ', cancel: 'Fagilé',
    samples: [
      'Àwọn ọkùnrin méjì lórí ọ̀kadà já fóònù mi gbà ní Tanke ní alẹ́ àná. Ọ̀kan nínú wọn mú ọ̀bẹ dání.',
      'Àwọn olè jí ọ̀kadà mi níwájú ilé mi láàárọ̀ yìí.',
      'Mo rí àwọn ọkùnrin tí mi ò mọ̀ tí wọ́n ń wo ilé wa ní Offa Garage.',
    ],
    trackTitle: 'Tẹ̀lé ìròyìn', trackLead: 'Ẹ wo ohun tí àwọn ọlọ́pàá ti ṣe sí ìròyìn tí ẹ fi ránṣẹ́. A kì í fi àkọsílẹ̀ àṣírí àwọn ọlọ́pàá hàn níbí.',
    refLabel: 'Nọ́ńbà ìròyìn', refGo: 'Tẹ̀lé', refBad: 'Nọ́ńbà ìròyìn máa ń dà bí KG-0001.', refNone: 'Kò sí ìròyìn tó ní nọ́ńbà yẹn.',
    mineTitle: 'Àwọn ìròyìn yín lórí fóònù yìí', mineEmpty: 'Àwọn ìròyìn tí ẹ bá fi ránṣẹ́ láti fóònù yìí máa hàn níbí.',
    steps: ['A ti gbà á', 'À ń yẹ̀ ẹ́ wò', 'A ti fìdí rẹ̀ múlẹ̀', 'A ti yan ọlọ́pàá', 'A ti parí rẹ̀'],
    updateOn: (id) => `Ìròyìn ${id}`,
    news: {
      under_review: 'Àwọn ọlọ́pàá ń yẹ ìròyìn yín wò.', verified: 'Àwọn ọlọ́pàá ti fìdí ìròyìn yín múlẹ̀.',
      assigned: (u) => `A ti fi ránṣẹ́ sí ${u}.`, in_progress: 'Àwọn ọlọ́pàá ń ṣiṣẹ́ lé e lórí.',
      closed: 'A ti parí ọ̀rọ̀ náà. Ẹ ṣé tí ẹ ròyìn.',
      not_confirmed: 'Àwọn ọlọ́pàá kò lè fìdí rẹ̀ múlẹ̀. Tí ẹ bá mọ̀ sí i, ẹ fi ìròyìn tuntun ránṣẹ́.',
    },
  },
};

let lang = localStorage.getItem('kg-lang') === 'en' ? 'en' : 'yo';
export const getLang = () => lang;
export const t = () => T[lang];
export function setLang(next) {
  lang = next;
  localStorage.setItem('kg-lang', lang);
  document.querySelectorAll('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
  dispatchEvent(new CustomEvent('lang'));
}
