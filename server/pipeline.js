// The agent: five chained steps, each fed by the one before, plus one decision.
// If the report lacks a place, or it is unclear what happened, it asks one question and runs again.
import { randomUUID } from 'node:crypto';
import * as claude from './claude.js';
import * as mock from './mock.js';
import { fold, locate } from './places.js';

const sessions = new Map(); // conversations in progress, and drafts waiting for the resident to confirm
const MAX_SESSIONS = 200;

const YORUBA_LETTERS = /[ẹọṣẸỌṢ]/;
const YORUBA_WORDS = /\b(ni|mo|awon|won|kan|ti|fun|mi|ole|ji|lana|ana|oko|ile|omo|okunrin|obinrin|gbe|ibon|foonu|ejowo|lati|pelu|sele)\b/g;
export const looksYoruba = (text) =>
  YORUBA_LETTERS.test(text.normalize('NFC')) || (fold(text).match(YORUBA_WORDS) ?? []).length >= 3;

const kwaraNow = () => new Date(Date.now() + 3600e3).toISOString().slice(0, 19) + '+01:00';

// A model-made time is only kept if it is a real moment in the past 90 days.
const saneTime = (iso) => {
  const t = Date.parse(iso ?? '');
  return t > Date.now() - 90 * 864e5 && t < Date.now() + 3600e3 ? new Date(Math.min(t, Date.now())).toISOString() : null;
};

export async function* run({ sessionId, text, lang, source = 'text', sttEngine = null, sttMs = null }) {
  const prior = sessions.get(sessionId);
  const s = prior?.state === 'asked' ? prior : { id: randomUUID(), state: 'new', turns: [], lang, source };
  s.turns.push(text);
  let offline = !claude.hasClaude();

  async function* step(n, name, input, fn) {
    yield { step: n, name, status: 'start', input };
    const t0 = performance.now();
    let out, note;
    try {
      if (offline) throw null;
      out = await fn(claude);
    } catch (err) {
      if (err) {
        note = err.message.slice(0, 160);
        console.error(`[agent] step ${n} ${name} failed, using offline rules:`, err.message);
      }
      offline = true; // stay on one engine for the rest of this run
      out = await fn(mock);
    }
    const { _engine: engine, ...output } = out;
    const ms = Math.round(performance.now() - t0);
    console.log(`[agent] step ${n} ${name} (${engine}, ${ms} ms)`, JSON.stringify(output));
    yield { step: n, name, status: 'done', output, engine, ms, note };
    return output;
  }

  // 1. Transcribe. Already done by the time text gets here; logged so the chain is complete.
  const heard = { text };
  const engine = source === 'voice' ? sttEngine : 'typed';
  console.log(`[agent] step 1 transcribe (${engine})`, JSON.stringify(heard));
  yield { step: 1, name: 'transcribe', status: 'done', output: heard, engine, ms: sttMs };

  // 2. Translate, only when there is Yoruba to translate.
  const full = s.turns.length > 1 ? `${s.turns[0]}\n\nAsked: ${s.question}\nResident answered: ${s.turns[1]}` : text;
  let english = full;
  if (lang === 'yo' || s.turns.some(looksYoruba)) {
    english = (yield* step(2, 'translate', full, (e) => e.translate(full))).english;
  } else {
    yield { step: 2, name: 'translate', status: 'skipped', output: { english }, engine: 'already English', ms: 0 };
  }

  // 3. Classify.  4. Extract.
  const kind = yield* step(3, 'classify', english, (e) => e.classify(english));
  const now = kwaraNow();
  const found = yield* step(4, 'extract', english, (e) => e.extract(english, now));
  const place = locate(found);

  // The decision: ask once, never twice.
  const missing = place.precision === 'none' ? 'where it happened' : kind.confidence === 'low' ? 'what happened' : null;
  if (missing && s.state !== 'asked') {
    const { question } = yield* step('?', 'follow up', missing, (e) => e.question(english, missing, lang));
    Object.assign(s, { state: 'asked', question });
    keep(s);
    yield { type: 'question', sessionId: s.id, question };
    return;
  }

  // 5. Summarise.
  const facts = {
    report_in_english: english, crime_type: kind.crime_type,
    area: place.area, lga: place.lga, landmark: found.landmark, time_text: found.time_text,
  };
  const text5 = yield* step(5, 'summarise', facts, (e) => e.summarise(facts, lang));

  const draft = {
    type: kind.crime_type, confidence: kind.confidence, ...place,
    landmark: found.landmark, timeText: found.time_text, occurredAt: saneTime(found.occurred_at),
    headline: text5.headline, summary: text5.summary,
    original: s.turns.join('\n'), english: english === full ? null : english, lang, source: s.source, offline,
  };
  Object.assign(s, { state: 'draft', draft });
  keep(s);
  yield { type: 'draft', sessionId: s.id, draft, readback: text5.readback };
}

function keep(s) {
  sessions.delete(s.id);
  sessions.set(s.id, s);
  if (sessions.size > MAX_SESSIONS) sessions.delete(sessions.keys().next().value);
}

// Hands over a confirmed draft exactly once.
export function takeDraft(id) {
  const s = sessions.get(id);
  if (s?.state !== 'draft') return null;
  sessions.delete(id);
  return s.draft;
}
