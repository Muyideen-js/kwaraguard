// The resident's report page: a big voice button (or a text box), the AI pipeline drawn live beside it,
// and a column of cards: what they said, any follow-up question, the draft to check, and the receipt.
import { $, h, TYPES, typeIcon, placeOf, dayTime, clock, calm, post, toast, ui } from './shared.js';
import { startRecording } from './voice.js';
import { t, getLang, setLang } from './strings.js';
import { remember, newsText } from './track.js';

let config;
let sessionId = null, busy = false, recording = null, starting = false;
let pendingVoice = null; // a voice note whose words the resident is typing because speech-to-text failed
const lang = getLang;

// ---- cards ----
function add(card) {
  $('how').hidden = true;
  $('feed').append(card);
  requestAnimationFrame(() => card.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'nearest' }));
  return card;
}
const note = (text, cls = '') => add(h('div', { class: `entry system ${cls}`, lang: lang() }, ui('spark'), h('p', {}, text)));

function youCard(text, voice) {
  const card = h('article', { class: 'entry you' },
    h('header', {}, h('span', { class: 'who' }, voice ? `${t().you}, ${t().voice.toLowerCase()}` : t().you), h('time', {}, clock())),
    voice && voicePlayer(voice),
    text && h('p', { class: 'said' }, text));
  return add(card);
}

function voicePlayer({ blob, seconds, bars }) {
  const sound = new Audio(URL.createObjectURL(blob));
  const length = `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, '0')}`;
  const wave = h('span', { class: 'bars-wave', 'aria-hidden': 'true' }, bars.map((b) => h('i', { style: { '--h': `${Math.round(14 + b * 86)}%` } })));
  const play = h('button', { type: 'button', class: 'play', 'aria-label': 'Play voice note', onclick: () => (sound.paused ? sound.play() : sound.pause()) }, ui('play'));
  sound.onplay = () => play.classList.add('on');
  sound.onpause = sound.onended = () => play.classList.remove('on');
  sound.ontimeupdate = () => [...wave.children].forEach((b, i) => b.classList.toggle('done', i / bars.length < sound.currentTime / seconds && !sound.ended));
  return h('div', { class: 'voice-note' }, play, wave, h('span', { class: 'len' }, length));
}

function questionCard(question) {
  const input = h('input', { type: 'text', class: 'answer', 'aria-label': t().answer, placeholder: t().answer, lang: lang(), maxlength: '1000' });
  const form = h('form', { class: 'answer-form', onsubmit: (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text || busy) return;
    form.remove();
    youCard(text);
    ask(text);
  } }, input, h('button', { type: 'submit', class: 'btn' }, t().answerSend));
  add(h('article', { class: 'entry agent' }, h('header', {}, h('span', { class: 'who' }, ui('spark'), t().agent)), h('p', { class: 'said', lang: lang() }, question), form));
  setTimeout(() => input.focus({ preventScroll: true }), 300);
}

function draftCard(draft, readback, id) {
  const say = t();
  const send = h('button', { type: 'button', class: 'btn go' }, ui('send'), say.send);
  const change = h('button', { type: 'button', class: 'btn quiet' }, say.change);
  const actions = h('div', { class: 'draft-actions' }, send, change);
  const card = add(h('article', { class: 'entry draft', style: { '--c': TYPES[draft.type].color } },
    h('div', { class: 'draft-band' }, typeIcon(draft.type), h('span', {}, TYPES[draft.type].label), h('small', { lang: lang() }, say.draftTitle)),
    h('div', { class: 'draft-body' },
      h('h2', {}, draft.headline),
      h('dl', {},
        h('div', {}, h('dt', { lang: lang() }, say.place), h('dd', {}, placeOf(draft), draft.landmark && h('small', {}, draft.landmark))),
        h('div', {}, h('dt', { lang: lang() }, say.time), h('dd', {}, draft.occurredAt ? dayTime(draft.occurredAt) : draft.timeText ?? say.noTime))),
      h('p', { class: 'readback', lang: lang() }, readback),
      actions)));

  send.onclick = async () => {
    send.disabled = change.disabled = true;
    try {
      const report = await (await post('/api/reports', { sessionId: id })).json();
      remember(report);
      actions.replaceWith(h('p', { class: 'sent-line', lang: lang() }, h('span', { class: 'tick' }, ui('shield')), say.sent));
      receipt(report);
    } catch (e) {
      toast(e.message);
      send.disabled = change.disabled = false;
    }
  };
  change.onclick = () => {
    send.disabled = change.disabled = true;
    actions.remove();
    card.classList.add('dim');
    $('message').value = draft.original;
    syncComposer();
    $('message').focus();
    note(say.edit);
  };
}

function receipt(report) {
  const say = t();
  add(h('article', { class: 'entry receipt' },
    h('span', { class: 'receipt-label', lang: lang() }, say.yourRef),
    h('strong', { class: 'receipt-ref' }, [...report.id].map((ch, i) => h('span', { style: { '--i': i } }, ch))),
    h('p', { lang: lang() }, say.keep),
    h('div', { class: 'receipt-actions' },
      h('a', { class: 'btn go', href: '#track', lang: lang() }, say.track),
      h('button', { type: 'button', class: 'btn quiet', lang: lang(), onclick: () => { $('report-scroll').scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' }); $('message').focus({ preventScroll: true }); } }, say.again))));
}

addEventListener('news', (e) => {
  const v = e.detail;
  add(h('article', { class: 'entry news', style: { '--c': TYPES[v.type].color } },
    h('header', {}, h('span', { class: 'who' }, ui('shield'), t().updateOn(v.id)), h('time', {}, clock())),
    h('p', { class: 'said', lang: lang() }, newsText(v))));
});

// ---- the AI pipeline ----
const STEP_TEXT = {
  transcribe: ['Transcribe', 'Speech to text'], translate: ['Translate', 'Yoruba to English'], classify: ['Classify', 'Pick the crime type'],
  extract: ['Extract', 'Find the place and time'], 'follow up': ['Ask', 'Something is missing, so ask once'], summarise: ['Summarise', 'Write the officer record'],
};
const FIELD = { crime_type: 'type', time_text: 'said', occurred_at: 'time', lga: 'LGA' };
const PLAN = ['transcribe', 'translate', 'classify', 'extract', 'summarise'];

function idlePipeline() {
  $('steps').replaceChildren(...PLAN.map((n, i) => stepRow(n, 'idle', i)));
  $('pipe-state').textContent = 'Waiting for a report';
}
function stepRow(name, state, i = 0) {
  const [title, about] = STEP_TEXT[name];
  return h('li', { 'data-step': name, class: state, style: { '--i': i } },
    h('span', { class: 'node' }, h('b', {}, String(i + 1))),
    h('div', { class: 'step-card' }, h('div', { class: 'step-head' }, h('h3', {}, title), h('span', { class: 'by' })), h('p', { class: 'about' }, about), h('dl', { class: 'facts' })));
}
function showStep(e) {
  let row = $('steps').querySelector(`[data-step="${e.name}"]`);
  if (!row) {
    row = stepRow(e.name, 'idle', 4);
    row.querySelector('.node b').textContent = '?';
    $('steps').querySelector('[data-step="extract"]').after(row);
  }
  row.className = e.status;
  $('pipe-state').textContent = e.status === 'start' ? `${STEP_TEXT[e.name][0]}…` : $('pipe-state').textContent;
  if (e.status === 'start') return;
  row.querySelector('.by').textContent = e.status === 'skipped' ? e.engine : e.ms >= 50 ? `${e.engine}, ${(e.ms / 1000).toFixed(1)} s` : e.engine;
  const pairs = e.status === 'skipped' ? [] : Object.entries(e.output).filter(([, v]) => v !== null && v !== '');
  row.querySelector('.facts').replaceChildren(
    ...pairs.flatMap(([k, v]) => [h('dt', {}, FIELD[k] ?? k.replaceAll('_', ' ')), h('dd', {}, k === 'occurred_at' && Date.parse(v) ? dayTime(v) : String(v).replaceAll('_', ' '))]),
    ...(e.note ? [h('dt', {}, 'fallback'), h('dd', { class: 'warn' }, e.note)] : []));
}

// ---- talking to the agent ----
async function ask(text, { source = 'text', sttEngine, sttMs } = {}) {
  busy = true;
  syncComposer();
  if (!sessionId) idlePipeline();
  else for (const li of $('steps').children) if (li.dataset.step !== 'follow up') li.className = 'idle';
  $('pipeline').classList.add('running');
  const thinking = add(h('div', { class: 'entry thinking', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')));
  const wait = new Promise((r) => setTimeout(r, 900)); // offline rules answer instantly; keep a natural pause
  let last;
  try {
    const res = await post('/api/agent', { sessionId, text, lang: lang(), source, sttEngine, sttMs });
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    for (let rest = '', chunk; !(chunk = await reader.read()).done;) {
      const lines = (rest + chunk.value).split('\n');
      rest = lines.pop();
      for (const e of lines.filter(Boolean).map((l) => JSON.parse(l))) {
        if (e.type) last = e;
        else showStep(e);
      }
    }
  } catch (err) {
    console.error(err);
  }
  await wait;
  thinking.remove();
  $('pipeline').classList.remove('running');
  if (last?.type === 'question') {
    sessionId = last.sessionId;
    $('pipe-state').textContent = 'Asked one question';
    questionCard(last.question);
  } else if (last?.type === 'draft') {
    sessionId = null;
    $('pipe-state').textContent = 'Draft ready for the resident to check';
    draftCard(last.draft, last.readback, last.sessionId);
  } else {
    sessionId = null;
    $('pipe-state').textContent = 'Stopped';
    note(t().fail, 'warn');
    $('message').value ||= text;
  }
  busy = false;
  syncComposer();
}

function sendText() {
  const text = $('message').value.trim();
  if (!text || busy) return;
  youCard(text, pendingVoice);
  $('message').value = '';
  const opts = pendingVoice ? { source: 'voice', sttEngine: 'typed by the resident' } : {};
  pendingVoice = null;
  ask(text, opts);
}

// ---- voice ----
async function beginVoice() {
  if (starting || busy) return;
  starting = true;
  try {
    recording = await startRecording({ lang: lang(), useBrowserStt: config.stt === 'browser', onLevel: level });
    const tick = () => {
      if (!recording) return;
      const s = Math.floor((performance.now() - recording.startedAt) / 1000);
      $('orb-time').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      if (s >= 120) endVoice();
      else setTimeout(tick, 200);
    };
    syncComposer();
    tick();
  } catch (err) {
    console.error(err);
    note(t().noMic, 'warn');
  }
  starting = false;
}

function level(levels) {
  const v = levels.at(-1) ?? 0;
  $('orb').style.setProperty('--lv', v.toFixed(3));
  const bars = $('orb-bars').children, n = bars.length;
  for (let i = 0; i < n; i++) bars[i].style.setProperty('--h', (levels.at(-n + i) ?? 0).toFixed(3));
}

async function endVoice() {
  const rec = recording;
  if (!rec) return;
  recording = null;
  busy = true;
  syncComposer();
  const voiceNote = await rec.stop();
  busy = false;
  syncComposer();
  if (voiceNote.seconds < 0.8) return note(t().short, 'warn');

  let { transcript, sttMs, sttError } = voiceNote, engine = 'browser speech';
  if (config.stt !== 'browser') {
    busy = true;
    syncComposer();
    try {
      const out = await (await post(`/api/transcribe?lang=${lang()}`, voiceNote.blob, { 'Content-Type': voiceNote.blob.type })).json();
      ({ text: transcript, engine, ms: sttMs } = out);
    } catch (e) {
      sttError = e.message;
      transcript = '';
    }
    busy = false;
    syncComposer();
  }
  if (!transcript) {
    console.warn('No transcript:', sttError);
    pendingVoice = voiceNote;
    note(sttError === 'language-not-supported' && lang() === 'yo' ? t().noYoruba : t().noWords, 'warn');
    return $('message').focus();
  }
  youCard(transcript, voiceNote);
  ask(transcript, { source: 'voice', sttEngine: engine, sttMs });
}

// ---- composer ----
function syncComposer() {
  const say = t();
  const state = recording ? 'live' : busy ? 'busy' : 'idle';
  $('orb').dataset.state = state;
  $('orb').disabled = busy;
  $('orb').setAttribute('aria-label', recording ? say.listening : say.tap);
  $('orb-hint').textContent = recording ? say.listening : busy ? say.working : say.tap;
  $('orb-cancel').hidden = !recording;
  $('orb-time').hidden = !recording;
  $('send-text').disabled = busy || !$('message').value.trim();
  $('message').disabled = Boolean(recording);
}

function texts() {
  const say = t();
  $('report-title').textContent = say.title;
  $('report-lead').textContent = say.lead;
  $('privacy').textContent = say.privacy;
  $('danger').textContent = say.danger;
  $('or').textContent = say.or;
  $('message').placeholder = say.placeholder;
  $('message').lang = lang();
  $('send-text').lastChild.textContent = say.sendText;
  $('orb-cancel').textContent = say.cancel;
  $('samples').replaceChildren(h('span', { lang: lang() }, say.sampleTitle), ...say.samples.map((s, i) =>
    h('button', { type: 'button', lang: lang(), style: { '--i': i }, onclick: () => { $('message').value = s; syncComposer(); $('message').focus(); } }, s)));
  $('how').replaceChildren(...say.how.map(([a, b], i) => h('li', { style: { '--i': i } }, h('span', { class: 'how-n' }, String(i + 1)), h('strong', { lang: lang() }, a), h('p', { lang: lang() }, b))));
  syncComposer();
}

export function initReport(cfg) {
  config = cfg;
  for (const b of document.querySelectorAll('[data-lang]')) {
    b.setAttribute('aria-pressed', String(b.dataset.lang === lang()));
    b.onclick = () => {
      if (b.dataset.lang === lang() || busy || recording) return;
      setLang(b.dataset.lang);
      sessionId = pendingVoice = null;
      $('feed').replaceChildren();
      $('how').hidden = false;
      idlePipeline();
    };
  }
  addEventListener('lang', texts);
  $('orb-bars').replaceChildren(...Array.from({ length: 28 }, (_, i) => h('i', { style: { '--r': `${(i / 28) * 360}deg` } })));
  $('orb').onclick = () => (recording ? endVoice() : beginVoice());
  $('orb-cancel').onclick = () => { recording?.cancel(); recording = null; syncComposer(); };
  $('composer').onsubmit = (e) => { e.preventDefault(); sendText(); };
  $('message').oninput = () => {
    syncComposer();
    const m = $('message');
    m.style.height = 'auto';
    m.style.height = `${Math.min(m.scrollHeight, 160)}px`;
  };
  $('message').onkeydown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); sendText(); }
  };
  idlePipeline();
  texts();
}
