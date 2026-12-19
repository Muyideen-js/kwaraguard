// Runs sample reports through the agent and prints each step. Run: npm run try
// Uses your Anthropic key if one is set. Add --offline to test the keyword rules.
if (process.argv.includes('--offline')) process.env.KWARAGUARD_MOCK = '1';
const { run } = await import('../server/pipeline.js');
console.log = () => {}; // the pipeline logs too; this prints its own summary
const say = (...a) => process.stdout.write(a.join(' ') + '\n');

const CASES = [
  { lang: 'yo', text: 'Àwọn ọkùnrin méjì lórí ọ̀kadà já fóònù mi gbà ní Tanke ní alẹ́ àná. Ọ̀kan nínú wọn mú ọ̀bẹ dání.' },
  { lang: 'yo', text: 'awon ole ji okada mi niwaju ile mi laaro yii', answer: 'Offa Garage ni' },
  { lang: 'en', text: 'Please some guys dey follow people for Challenge area since morning, them carry black jeep' },
  { lang: 'en', text: 'something bad happened at Oja Oba', answer: 'two men beat up a tricycle driver this afternoon' },
];
for (const c of CASES) {
  say(`\n=== ${c.text}`);
  let sessionId, text = c.text, t0 = performance.now();
  for (let turn = 0; turn < 2; turn++) {
    let asked = false;
    for await (const e of run({ sessionId, text, lang: c.lang })) {
      if (e.status === 'done') say(`  ${e.step} ${e.name} [${e.engine}] ${e.ms ?? 0} ms`, JSON.stringify(e.output), e.note ?? '');
      if (e.type === 'question') { asked = true; sessionId = e.sessionId; text = c.answer; say(`  ? ${e.question}\n  > ${text}`); }
      if (e.type === 'draft') say(`  = ${e.draft.type} | ${e.draft.area} | ${e.draft.lga} | ${e.draft.occurredAt}\n  readback: ${e.readback}`);
    }
    if (!asked || !text) break;
  }
  say(`  total ${Math.round(performance.now() - t0)} ms`);
}
