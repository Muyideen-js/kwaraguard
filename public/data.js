// One copy of the reports for every officer page, kept fresh by server events.
import { post } from './shared.js';

export let reports = [];
const subs = new Set();
export const on = (fn) => subs.add(fn);
const emit = (kind, r) => subs.forEach((fn) => fn(kind, r));
export const byId = (id) => reports.find((r) => r.id === id);

export async function load() {
  reports = await (await fetch('/api/reports')).json();
  emit('load');
}

const sig = (r) => `${r.review}|${r.response}|${r.log.length}`;
function apply(r) {
  const i = reports.findIndex((x) => x.id === r.id);
  if (i < 0 || sig(reports[i]) === sig(r)) return; // the server event repeats what an action already returned
  reports[i] = r;
  emit('update', r);
}

// change: { review?, response?, note? }
export async function act(id, change) {
  const r = await (await post('/api/act', { id, ...change })).json();
  apply(r);
  return r;
}

export function listen({ progress, reset }) {
  const events = new EventSource('/api/events');
  let dropped = false;
  events.addEventListener('report', (e) => {
    const r = JSON.parse(e.data);
    if (byId(r.id)) return;
    reports.unshift(r);
    emit('add', r);
  });
  events.addEventListener('update', (e) => apply(JSON.parse(e.data)));
  events.addEventListener('progress', (e) => progress(JSON.parse(e.data)));
  events.addEventListener('reset', async () => { await load(); reset(); });
  events.onerror = () => { dropped = true; };
  events.onopen = () => { if (dropped) { dropped = false; load().then(reset); } }; // catch up on anything missed
}

// Which board column a report sits in, and what moving it to another column changes.
export const COLUMNS = {
  new: { label: 'New', about: 'Not yet looked at', has: (r) => r.review === 'unverified' && r.response !== 'closed' },
  review: { label: 'In review', about: 'An officer is checking it', has: (r) => r.review === 'under_review' && r.response !== 'closed' },
  verified: { label: 'Verified', about: 'Confirmed, being handled', has: (r) => r.review === 'verified' && r.response !== 'closed' },
  done: { label: 'Done', about: 'Closed, or could not be confirmed', has: (r) => r.response === 'closed' || r.review === 'not_confirmed' },
};
export const columnOf = (r) => Object.keys(COLUMNS).find((k) => COLUMNS[k].has(r));
export function moveTo(r, col) {
  const reopen = r.response === 'closed' ? { response: 'pending' } : {};
  if (col === 'new') return { review: 'unverified', response: 'pending' };
  if (col === 'review') return { review: 'under_review', ...reopen };
  if (col === 'verified') return { review: 'verified', ...(r.response === 'closed' ? { response: 'in_progress' } : {}) };
  return { response: 'closed' };
}

export const URGENT = new Set(['kidnapping', 'robbery']);
export const isUrgent = (r) => URGENT.has(r.type) && r.response !== 'closed' && r.review !== 'not_confirmed';
