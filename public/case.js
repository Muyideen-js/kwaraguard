// The case drawer: one report in full, its statuses, related leads, notes and log. Opens over any officer page.
import { $, h, TYPES, typeIcon, placeOf, ago, dayTime, toast, REVIEW, RESPONSE, ui, calm } from './shared.js';
import { reports, byId, on, act, isUrgent } from './data.js';

const DAY = 864e5;
let open = null, showOnMap = () => {}, lastFocus = null;

// The rubber stamp on the file: what the force has decided about this report so far.
const stampOf = (r) => r.review === 'not_confirmed' ? ['Not confirmed', 'grey']
  : r.response === 'closed' ? ['Closed', 'grey']
  : r.response === 'assigned' || r.response === 'in_progress' ? ['Assigned', 'green']
  : r.review === 'verified' ? ['Verified', 'green']
  : r.review === 'under_review' ? ['In review', 'gold'] : ['Received', 'red'];

const km = (a, b) => {
  const rad = Math.PI / 180, dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
  return 2 * 6371 * Math.asin(Math.sqrt(Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2));
};

// Leads for an officer to check, never a finding: the same kind of crime nearby, or anything at the same place, within two weeks.
function similar(r) {
  const out = [];
  for (const x of reports) {
    if (x.id === r.id) continue;
    const days = (Date.parse(x.reportedAt) - Date.parse(r.reportedAt)) / DAY, gap = Math.abs(days);
    if (gap > 14) continue;
    const far = r.lat != null && x.lat != null ? km(r, x) : null;
    const samePlace = Boolean(r.area) && x.area === r.area;
    const sameType = x.type === r.type;
    if (!(sameType && (samePlace || (far != null && far <= 3))) && !(samePlace && gap <= 2)) continue;
    const d = Math.round(gap);
    const when = d < 1 ? 'same day' : `${d} ${d === 1 ? 'day' : 'days'} ${days < 0 ? 'before' : 'after'}`;
    const where = samePlace ? `also at ${x.area}` : `${far < 1 ? 'under 1' : far.toFixed(1)} km away`;
    out.push({ x, score: (sameType ? 2 : 0) + (samePlace ? 1 : 0) - gap / 14, why: [sameType ? 'same type' : TYPES[x.type].label.toLowerCase(), where, when].join(', ') });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 3);
}

function segment(name, options, current, field, r) {
  return h('div', { class: 'status-row' },
    h('span', { class: 'status-name', id: `seg-${field}` }, name),
    h('div', { class: 'seg status', role: 'group', 'aria-labelledby': `seg-${field}`, style: { '--n': Object.keys(options).length, '--at': Object.keys(options).indexOf(current) } },
      h('span', { class: `seg-thumb ${current}`, 'aria-hidden': 'true' }),
      Object.entries(options).map(([k, v]) => h('button', {
        type: 'button', 'aria-pressed': String(current === k),
        onclick: (e) => current !== k && change(r, { [field]: k }, e.currentTarget),
      }, v.label))));
}

async function change(r, c, button) {
  if (button) button.disabled = true;
  try {
    await act(r.id, c);
    if (c.note) toast('Note added to the log');
  } catch (e) {
    toast(e.message);
    if (button) button.disabled = false;
  }
}

function draw(enter) {
  const r = byId(open), panel = $('case');
  if (!r) return close();
  const leads = similar(r);
  const note = h('textarea', { id: 'note', rows: '2', maxlength: '500', placeholder: 'Add a note for the log' });
  panel.classList.toggle('enter', enter);
  panel.style.setProperty('--c', TYPES[r.type].color);
  panel.replaceChildren(
    h('header', { class: 'case-head' },
      h('span', { class: 'case-type' }, typeIcon(r.type), TYPES[r.type].label),
      h('span', { class: 'ref' }, r.sample ? `${r.id} (sample)` : r.id),
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Close case', onclick: close }, ui('close'))),
    h('div', { class: 'case-body' },
      h('div', { class: `stamp ${stampOf(r)[1]}`, 'aria-hidden': 'true' }, stampOf(r)[0]),
      h('h2', { id: 'case-title', tabindex: '-1' }, r.headline),
      h('p', { class: 'case-meta' }, `${placeOf(r)}, reported ${ago(r.reportedAt)}`,
        isUrgent(r) && h('span', { class: 'flag' }, 'Urgent'), !r.sample && h('span', { class: 'flag live' }, 'Live')),
      h('section', { class: 'status-box', 'aria-label': 'Status' },
        segment('Review', REVIEW, r.review, 'review', r),
        segment('Response', RESPONSE, r.response, 'response', r),
        r.unit && h('p', { class: 'unit' }, ui('shield'), `Assigned to ${r.unit}`)),
      h('section', { class: 'block' },
        h('h3', {}, ui('spark'), 'AI summary'),
        h('p', { class: 'ai' }, r.summary),
        h('p', { class: 'hint' }, r.offline
          ? 'Written by the offline rules, not the AI model. Check it against the resident\'s words.'
          : `Written by AI${r.confidence === 'high' ? '' : `, ${r.confidence} confidence on the type`}. Check it against the resident's words.`)),
      r.original && h('section', { class: 'block' },
        h('h3', {}, `Resident's words, ${r.source === 'voice' ? 'from a voice note' : 'typed'} in ${r.lang === 'yo' ? 'Yoruba' : 'English'}`),
        h('blockquote', { lang: r.lang }, r.original),
        r.english && h('p', { class: 'hint' }, h('b', {}, 'In English: '), r.english)),
      h('dl', { class: 'facts-grid' },
        h('div', {}, h('dt', {}, 'When'), h('dd', {}, r.occurredAt ? dayTime(r.occurredAt) : r.timeText ?? 'Not given')),
        h('div', {}, h('dt', {}, 'Where'), h('dd', {}, placeOf(r))),
        r.landmark && h('div', {}, h('dt', {}, 'Near'), h('dd', {}, r.landmark)),
        h('div', {}, h('dt', {}, 'Reported'), h('dd', {}, dayTime(r.reportedAt)))),
      r.lat != null && h('button', { type: 'button', class: 'ghost-btn', onclick: () => showOnMap(r.id) }, ui('pin'), r.precision === 'lga' ? 'Show on map (LGA centre)' : 'Show on map'),
      h('section', { class: 'block' },
        h('h3', {}, 'Possibly related'),
        h('p', { class: 'hint' }, 'Leads to check, not findings: nearby reports of the same kind, or at the same place.'),
        leads.length
          ? h('ul', { class: 'leads' }, leads.map(({ x, why }) => h('li', {},
            h('button', { type: 'button', onclick: () => openCase(x.id) },
              typeIcon(x.type), h('span', {}, h('strong', {}, x.headline), h('small', {}, `${x.id}: ${why}`)), ui('arrow')))))
          : h('p', { class: 'none' }, 'Nothing similar in the two weeks around it.')),
      h('section', { class: 'block' },
        h('h3', {}, 'Activity log'),
        h('form', { class: 'note-form', onsubmit: (e) => { e.preventDefault(); if (note.value.trim()) change(r, { note: note.value }, e.submitter); } },
          note, h('button', { type: 'submit', class: 'btn' }, 'Add note')),
        h('ol', { class: 'log' }, [...r.log].reverse().map((e) => h('li', { class: e.kind },
          h('span', { class: 'log-text' }, e.kind === 'note' ? h('q', {}, e.text) : e.text),
          h('span', { class: 'log-by' }, `${e.who}, ${dayTime(e.at)}`)))))));
}

export function openCase(id) {
  if (!byId(id)) return;
  if (!open) lastFocus = document.activeElement;
  const enter = open !== id;
  open = id;
  $('case').hidden = false;
  $('scrim').hidden = false;
  document.body.classList.add('case-open');
  draw(enter);
  if (enter) {
    $('case').scrollTop = 0;
    $('case-title').focus({ preventScroll: true });
  }
  dispatchEvent(new CustomEvent('case', { detail: id }));
}

export function close() {
  if (!open) return;
  open = null;
  $('case').hidden = true;
  $('scrim').hidden = true;
  document.body.classList.remove('case-open');
  dispatchEvent(new CustomEvent('case', { detail: null }));
  lastFocus?.focus?.({ preventScroll: true });
}

export const openId = () => open;

export function initCase(onMap) {
  showOnMap = (id) => { close(); onMap(id); };
  $('scrim').onclick = close;
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && open && !e.target.closest?.('textarea')) close(); });
  on((kind, r) => {
    if (kind === 'load' && open && !byId(open)) return close();
    if (kind !== 'update' || r.id !== open) return;
    // Keep the scroll place, and anything the officer is still typing.
    const typing = $('note')?.value ?? '', top = $('case').scrollTop;
    const saved = r.log.at(-1)?.kind === 'note' && r.log.at(-1).text === typing.trim();
    const before = $('case').querySelector('.stamp')?.textContent;
    draw(false);
    $('case').scrollTop = top;
    // A new decision thumps down; the drawer stays put otherwise.
    if (before !== stampOf(r)[0] && !calm()) $('case').querySelector('.stamp').classList.add('thump');
    if (typing && !saved) $('note').value = typing;
    if (!calm()) $('case').querySelector('.log li')?.animate([{ background: 'var(--gold-soft)' }, { background: 'transparent' }], { duration: 1400 });
  });
}
