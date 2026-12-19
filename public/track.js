// Residents follow their reports here. Progress comes from /api/track, which leaves out officers' notes.
import { $, h, TYPES, typeIcon, placeOf, dayTime, calm } from './shared.js';
import { t, getLang } from './strings.js';

let mine = JSON.parse(localStorage.getItem('kg-mine') ?? '[]');
const known = new Map(); // id -> last progress seen
let unseen = 0, visible = false;

const save = () => localStorage.setItem('kg-mine', JSON.stringify(mine));
const stepOf = (v) => (v.review === 'not_confirmed' ? -1 : v.response === 'closed' ? 4 : v.response !== 'pending' ? 3 : v.review === 'verified' ? 2 : v.review === 'under_review' ? 1 : 0);
const newsKey = (v) => (v.review === 'not_confirmed' ? 'not_confirmed' : v.response !== 'pending' ? v.response : v.review);
export const newsText = (v) => { const s = t().news[newsKey(v)]; return typeof s === 'function' ? s(v.unit) : s; };
export const unseenNews = () => unseen;

export function remember(report) {
  mine = [report.id, ...mine.filter((x) => x !== report.id)].slice(0, 20);
  save();
  known.set(report.id, { ...report, updates: [] });
  draw();
}

// Called for every progress event; only reports followed from this browser count.
export function progress(v) {
  if (!mine.includes(v.id)) return;
  const before = known.get(v.id);
  known.set(v.id, v);
  if (before && newsKey(before) !== newsKey(v) && newsText(v)) {
    if (!visible) unseen++;
    dispatchEvent(new CustomEvent('news', { detail: v }));
  }
  draw(v.id);
}

export async function refresh() {
  const list = mine.length ? await (await fetch(`/api/track?ids=${mine.join(',')}`)).json() : [];
  known.clear();
  for (const v of list) known.set(v.id, v);
  mine = mine.filter((id) => known.has(id));
  save();
  draw();
}

function trackCard(v, fresh) {
  const at = stepOf(v), say = t();
  return h('article', { class: `track-card${fresh ? ' fresh' : ''}`, style: { '--c': TYPES[v.type].color, '--at': Math.max(at, 0) } },
    h('header', {}, typeIcon(v.type),
      h('div', {}, h('strong', {}, v.headline), h('span', {}, `${placeOf(v)}, ${dayTime(v.reportedAt)}`)),
      h('span', { class: 'track-ref' }, v.id)),
    at < 0
      ? h('p', { class: 'track-dead', lang: getLang() }, say.news.not_confirmed)
      : h('ol', { class: 'stepper', style: { '--at': at } }, say.steps.map((label, i) => h('li', { class: i < at ? 'done' : i === at ? 'now' : null, lang: getLang() },
        h('span', { class: 'stepper-dot' }), h('span', { class: 'stepper-label' }, label, i === 3 && v.unit && i <= at && h('small', {}, v.unit))))),
    v.updates?.length > 0 && h('p', { class: 'track-last' }, `${v.updates.at(-1).text}, ${dayTime(v.updates.at(-1).at)}`));
}

function draw(fresh) {
  const say = t();
  const badge = $('nav-track-badge');
  badge.hidden = !unseen;
  badge.textContent = unseen;
  if (!$('mine')) return;
  const views = mine.map((id) => known.get(id)).filter(Boolean);
  $('mine').replaceChildren(...(views.length ? views.map((v) => trackCard(v, v.id === fresh)) : [h('p', { class: 'empty-note', lang: getLang() }, say.mineEmpty)]));
}

function texts() {
  const say = t();
  $('track-title').textContent = say.trackTitle;
  $('track-lead').textContent = say.trackLead;
  $('ref-label').textContent = say.refLabel;
  $('ref-go').textContent = say.refGo;
  $('mine-title').textContent = say.mineTitle;
  draw();
}

async function lookUp(e) {
  e.preventDefault();
  const ref = $('ref').value.trim().toUpperCase().replace(/^KG-?/, 'KG-');
  $('ref-msg').textContent = '';
  if (!/^KG-\d{4}$/.test(ref)) { $('ref-msg').textContent = t().refBad; return; }
  const [v] = await (await fetch(`/api/track?ids=${ref}`)).json();
  if (!v) { $('ref-msg').textContent = t().refNone; return; }
  mine = [v.id, ...mine.filter((x) => x !== v.id)];
  save();
  known.set(v.id, v);
  $('ref').value = '';
  draw(v.id);
  if (!calm()) $('mine').firstChild?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

export function showTrack(on) {
  visible = on;
  if (on) { unseen = 0; draw(); }
}

export function initTrack() {
  $('ref-form').onsubmit = lookUp;
  addEventListener('lang', texts);
  texts();
  refresh().catch(console.error);
}
