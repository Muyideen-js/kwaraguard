// Reports live in memory. Sample reports are rebuilt from data/seed.json at every start, with times
// counted back from now, so the desk never looks stale. New reports and every officer action
// are saved in data/state.json.
//
// Each report carries two statuses, as in the K-SMART proposal:
//   review:   unverified -> under_review -> verified, or not_confirmed
//   response: pending -> assigned -> in_progress -> closed
// and a log of who did what, and when.
import { readFileSync } from 'node:fs';
import { readFile, rename, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const STATE = process.env.KWARAGUARD_STATE || fileURLToPath(new URL('../data/state.json', import.meta.url));
const seed = JSON.parse(readFileSync(new URL('../data/seed.json', import.meta.url), 'utf8'));

export const REVIEW = ['unverified', 'under_review', 'verified', 'not_confirmed'];
export const RESPONSE = ['pending', 'assigned', 'in_progress', 'closed'];
export const OFFICER = 'Desk officer (demo)';
const unitFor = (r) => (r.lga ? `${r.lga} division` : 'State command');

let reports = [];
let nextId = 1;

const HOUR = 3600e3, MIN = 60e3;
const iso = (t) => new Date(t).toISOString();
const say = (at, who, text, kind = 'status') => ({ at: iso(at), who, text, kind });

const received = (r, at) => [
  say(at, 'Resident', `Report sent (${r.source === 'voice' ? 'voice note' : 'text'}, ${r.lang === 'yo' ? 'Yoruba' : 'English'})`, 'received'),
  say(at, r.offline ? 'Offline rules' : 'AI agent', `Drafted as ${r.type.replaceAll('_', ' ')}, ${r.confidence} confidence; resident confirmed the draft`, 'ai'),
];

// Gives the sample reports a believable spread of statuses, older ones further along.
function fromSeed() {
  return seed.map(({ hoursAgo, reportedAfterMin, verifiedAt, ...r }) => {
    const at = Date.now() - hoursAgo * HOUR;
    const out = { ...r, occurredAt: iso(at - reportedAfterMin * MIN), reportedAt: iso(at), sample: true };
    const log = received(r, at);
    const step = (h, text) => log.push(say(Math.min(at + h * HOUR, Date.now() - MIN), OFFICER, text));
    let review = 'unverified', response = 'pending', unit = null;
    if (verifiedAt) {
      step(0.3, 'Started review');
      step(0.8, 'Verified');
      review = 'verified';
      if (hoursAgo > 3) { unit = unitFor(r); step(1, `Assigned to ${unit}`); response = 'assigned'; }
      if (hoursAgo > 20) { step(4, 'Marked in progress'); response = 'in_progress'; }
      if (hoursAgo > 90) { step(30, 'Closed'); response = 'closed'; }
    } else if (hoursAgo > 40 && r.type === 'other') {
      step(2, 'Started review');
      step(6, 'Could not confirm');
      review = 'not_confirmed';
    } else if (hoursAgo > 6) {
      step(1.5, 'Started review');
      review = 'under_review';
    }
    return { ...out, review, response, unit, log };
  });
}

const sort = () => reports.sort((a, b) => b.reportedAt.localeCompare(a.reportedAt));
const changed = new Set(); // sample reports an officer has touched

let saving = Promise.resolve();
const save = () => {
  const body = JSON.stringify({
    nextId,
    added: reports.filter((r) => !r.sample),
    samples: Object.fromEntries(reports.filter((r) => changed.has(r.id)).map(({ id, review, response, unit, log }) => [id, { review, response, unit, log }])),
  }, null, 1);
  saving = saving.catch(() => {}).then(async () => {
    await writeFile(`${STATE}.tmp`, body);
    await rename(`${STATE}.tmp`, STATE);
  });
  return saving;
};

// Saves from before statuses existed only knew "verified".
const upgrade = (r) => {
  if (r.review) return r;
  const { verifiedAt, ...rest } = r;
  const log = received(r, Date.parse(r.reportedAt));
  if (verifiedAt) log.push(say(Date.parse(verifiedAt), OFFICER, 'Verified'));
  return { ...rest, review: verifiedAt ? 'verified' : 'unverified', response: 'pending', unit: null, log };
};

export async function load() {
  reports = fromSeed();
  nextId = 1;
  changed.clear();
  try {
    const s = JSON.parse(await readFile(STATE, 'utf8'));
    nextId = s.nextId;
    for (const r of reports) {
      if (s.samples?.[r.id]) { Object.assign(r, s.samples[r.id]); changed.add(r.id); }
      else if (s.verified?.[r.id] !== undefined && Boolean(s.verified[r.id]) !== (r.review === 'verified')) {
        Object.assign(r, upgrade({ ...r, review: null, verifiedAt: s.verified[r.id] }));
        changed.add(r.id);
      }
    }
    reports.push(...s.added.map(upgrade));
  } catch (e) {
    if (e.code !== 'ENOENT') console.error('Could not read saved reports, starting from the sample set:', e.message);
  }
  sort();
}

export const list = () => reports;
export const get = (id) => reports.find((r) => r.id === id) ?? null;

// Reports from one area share its coordinates. Step each new one a little further out, so every pin can be seen.
function spread({ lat, lon, ...rest }) {
  if (lat == null) return { lat, lon, ...rest };
  const n = reports.filter((r) => !r.sample && Math.hypot(r.lat - lat, r.lon - lon) < 0.006).length;
  const far = 0.0011 * Math.sqrt(n), turn = n * 2.4;
  return { ...rest, lat: +(lat + far * Math.sin(turn)).toFixed(5), lon: +(lon + far * Math.cos(turn)).toFixed(5) };
}

export async function add(draft) {
  const now = Date.now();
  const report = {
    id: `KG-${String(nextId++).padStart(4, '0')}`, ...spread(draft), reportedAt: iso(now), sample: false,
    review: 'unverified', response: 'pending', unit: null, log: received(draft, now),
  };
  reports.unshift(report);
  await save();
  return report;
}

const REVIEW_TEXT = { unverified: 'Moved back to unverified', under_review: 'Started review', verified: 'Verified', not_confirmed: 'Could not confirm' };
const RESPONSE_TEXT = { pending: 'Moved back to pending', assigned: 'Assigned to', in_progress: 'Marked in progress', closed: 'Closed' };

// One officer action: a status change, a note, or both. Returns null if nothing changed.
export async function act(id, { review, response, note }) {
  const r = get(id);
  if (!r) return null;
  const before = r.log.length;
  if (review && REVIEW.includes(review) && review !== r.review) {
    r.review = review;
    r.log.push(say(Date.now(), OFFICER, REVIEW_TEXT[review]));
  }
  if (response && RESPONSE.includes(response) && response !== r.response) {
    r.response = response;
    if (response === 'assigned') r.unit = unitFor(r);
    if (response === 'pending') r.unit = null;
    r.log.push(say(Date.now(), OFFICER, response === 'assigned' ? `Assigned to ${r.unit}` : RESPONSE_TEXT[response]));
  }
  const text = typeof note === 'string' ? note.trim().slice(0, 500) : '';
  if (text) r.log.push(say(Date.now(), OFFICER, text, 'note'));
  if (r.log.length === before) return r;
  if (r.sample) changed.add(r.id);
  await save();
  return r;
}

// What the resident who sent a report may see: its progress, never officers' notes.
export const publicView = (r) => ({
  id: r.id, type: r.type, headline: r.headline, area: r.area, lga: r.lga, reportedAt: r.reportedAt,
  review: r.review, response: r.response, unit: r.unit,
  updates: r.log.filter((e) => e.kind !== 'note' && e.kind !== 'ai').map(({ at, text }) => ({ at, text })),
});

export async function reset() {
  reports = fromSeed();
  nextId = 1;
  changed.clear();
  sort();
  await save();
}
