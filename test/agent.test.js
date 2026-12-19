// Runs on the offline rules, so it needs no key and no network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

process.env.KWARAGUARD_MOCK = '1';
process.env.KWARAGUARD_STATE = join(tmpdir(), `kwaraguard-test-${process.pid}.json`);
const { run, takeDraft } = await import('../server/pipeline.js');
const { CENTRES, LGAS, PLACES, lgaShapes, locate } = await import('../server/places.js');
const { pointInFeature } = await import('../server/geo.js');
const store = await import('../server/store.js');
console.log = () => {};
test.after(() => rmSync(process.env.KWARAGUARD_STATE, { force: true }));

const play = async (input) => {
  const events = [];
  for await (const e of run(input)) events.push(e);
  return { events, last: events.at(-1) };
};

test('a Yoruba report goes through all five steps in order', async () => {
  const { events, last } = await play({ text: 'Àwọn ọkùnrin méjì já fóònù mi gbà ní Tanke ní alẹ́ àná.', lang: 'yo' });
  assert.deepEqual(events.filter((e) => e.status === 'done').map((e) => e.name), ['transcribe', 'translate', 'classify', 'extract', 'summarise']);
  assert.equal(last.draft.type, 'robbery');
  assert.equal(last.draft.lga, 'Ilorin South');
  assert.equal(last.draft.offline, true);
});

test('English skips translation', async () => {
  const { events } = await play({ text: 'Someone stole my phone at Oja Oba', lang: 'en' });
  assert.equal(events.find((e) => e.name === 'translate').status, 'skipped');
});

test('Yoruba is translated even when English is selected', async () => {
  const { events } = await play({ text: 'awon ole ji foonu mi ni Tanke', lang: 'en' });
  assert.ok(events.some((e) => e.name === 'translate' && e.status === 'done'));
});

test('a missing place is asked for once, never twice', async () => {
  const first = await play({ text: 'Someone stole my phone', lang: 'en' });
  assert.equal(first.last.type, 'question');
  const second = await play({ sessionId: first.last.sessionId, text: 'I do not know', lang: 'en' });
  assert.equal(second.last.type, 'draft');
  assert.equal(second.last.draft.precision, 'none');
});

test('a draft can be sent only once', async () => {
  const { last } = await play({ text: 'Someone stole my phone at Tanke', lang: 'en' });
  assert.ok(takeDraft(last.sessionId));
  assert.equal(takeDraft(last.sessionId), null);
});

test('every place and every sample pin sits inside its own LGA', async () => {
  const inside = (p) => pointInFeature([p.lon, p.lat], lgaShapes.features.find((f) => f.properties.lga === p.lga));
  assert.equal(LGAS.length, 16);
  for (const p of PLACES) assert.ok(inside(p), p.area);
  await store.load();
  assert.ok(store.list().length >= 30 && store.list().length <= 50);
  for (const r of store.list()) assert.ok(inside(r), r.id);
});

test('"Offa Garage" in Ilorin is not mistaken for the town of Offa', async () => {
  const { last } = await play({ text: 'thief stole my bag at Offa Garage', lang: 'en' });
  assert.equal(last.draft.lga, 'Ilorin South');
  assert.equal(locate({ area: 'Nowhere', lga: 'Asa' }).lat, CENTRES.Asa[1]);
});

test('new reports and officer actions survive a restart', async () => {
  await store.reset();
  const { last } = await play({ text: 'Someone stole my phone at Tanke', lang: 'en' });
  const r = await store.add(takeDraft(last.sessionId));
  assert.equal(r.review, 'unverified');
  assert.equal(r.response, 'pending');
  await store.act(r.id, { review: 'verified', response: 'assigned', note: 'Called the resident back' });
  await store.act('S-01', { response: 'closed' });
  await store.load();
  const back = store.get(r.id);
  assert.equal(back.review, 'verified');
  assert.equal(back.unit, 'Ilorin South division');
  assert.deepEqual(back.log.slice(-3).map((e) => e.text), ['Verified', 'Assigned to Ilorin South division', 'Called the resident back']);
  assert.equal(store.get('S-01').response, 'closed');
});

test('the resident view leaves out officer notes and AI lines', async () => {
  const r = store.list().find((x) => !x.sample);
  const view = store.publicView(r);
  assert.ok(!view.updates.some((u) => u.text === 'Called the resident back'));
  assert.ok(!('log' in view) && !('original' in view) && !('summary' in view));
});

test('sample reports start with a spread of statuses', () => {
  const seen = new Set(store.list().filter((x) => x.sample).map((x) => `${x.review}/${x.response}`));
  assert.ok(seen.size >= 4);
});
