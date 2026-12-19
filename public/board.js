// The case board: four columns by status. Drag a card to another column to change its status;
// cards glide to their new place. The keyboard route is the status controls in the case drawer.
import { $, h, TYPES, typeIcon, placeOf, ago, calm, toast, ui, stage } from './shared.js';
import { reports, on, act, byId, COLUMNS, columnOf, moveTo, isUrgent } from './data.js';
import { openCase, openId } from './case.js';

const DAY = 864e5;
const WINDOWS = { 1: '24 hours', 7: '7 days', 30: '30 days' };
let filter = { days: 7, lga: '', type: null, q: '' };
let visible = false, dragging = null;

const matches = (r) => Date.now() - Date.parse(r.reportedAt) <= filter.days * DAY
  && (!filter.lga || r.lga === filter.lga) && (!filter.type || r.type === filter.type)
  && (!filter.q || `${r.id} ${r.headline} ${r.area ?? ''} ${r.lga ?? ''}`.toLowerCase().includes(filter.q));

function card(r) {
  const [word, tone] = stage(r);
  return h('li', {
    class: `kcard${openId() === r.id ? ' on' : ''}`, draggable: 'true', 'data-id': r.id,
    style: { '--c': TYPES[r.type].color, 'view-transition-name': `k-${r.id}` },
    ondragstart: (e) => { dragging = r.id; e.dataTransfer.setData('text/plain', r.id); e.dataTransfer.effectAllowed = 'move'; e.currentTarget.classList.add('lifted'); },
    ondragend: (e) => { dragging = null; e.currentTarget.classList.remove('lifted'); document.querySelectorAll('.col.over').forEach((c) => c.classList.remove('over')); },
  },
  h('button', { type: 'button', class: 'kcard-open', onclick: () => openCase(r.id), 'aria-label': `${r.headline}, ${word}. Open case` },
    h('span', { class: 'kcard-top' }, typeIcon(r.type), h('span', { class: 'kcard-type' }, TYPES[r.type].label), h('span', { class: 'kcard-id' }, r.id)),
    h('strong', {}, r.headline),
    h('span', { class: 'kcard-place' }, ui('pin'), placeOf(r)),
    h('span', { class: 'kcard-foot' },
      h('span', { class: 'kcard-ago' }, ago(r.reportedAt)),
      (r.response === 'assigned' || r.response === 'in_progress') && h('span', { class: `pill ${tone}` }, word),
      isUrgent(r) && r.review === 'unverified' && h('span', { class: 'flag' }, 'Urgent'),
      !r.sample && h('span', { class: 'flag live' }, 'Live'))));
}

function drawColumns() {
  const shown = reports.filter(matches);
  $('columns').replaceChildren(...Object.entries(COLUMNS).map(([k, c]) => {
    const items = shown.filter((r) => columnOf(r) === k);
    return h('section', {
      class: `col col-${k}`, 'data-col': k, 'aria-label': c.label,
      ondragover: (e) => { if (!dragging) return; e.preventDefault(); e.currentTarget.classList.add('over'); },
      ondragleave: (e) => { if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.classList.remove('over'); },
      ondrop: (e) => { e.preventDefault(); e.currentTarget.classList.remove('over'); drop(e.dataTransfer.getData('text/plain'), k); },
    },
    h('header', { class: 'col-head' }, h('span', { class: 'col-dot' }), h('h2', {}, c.label), h('span', { class: 'col-n' }, String(items.length)), h('p', {}, c.about)),
    items.length ? h('ol', { class: 'col-list' }, items.map(card)) : h('p', { class: 'col-empty' }, 'Drop a card here'));
  }));
}

async function drop(id, col) {
  const r = byId(id);
  if (!r || columnOf(r) === col) return;
  try {
    await act(id, moveTo(r, col));
    toast(`${id} moved to ${COLUMNS[col].label}`);
  } catch (e) { toast(e.message); }
}

// Cards glide between columns when the browser can animate the change.
function redraw() {
  if (!visible) return;
  if (document.startViewTransition && !calm() && !document.querySelector('.kcard.lifted')) document.startViewTransition(drawColumns);
  else drawColumns();
}

function drawToolbar() {
  const lgas = [...new Set(reports.map((r) => r.lga).filter(Boolean))].sort();
  $('board-time').replaceChildren(...Object.entries(WINDOWS).map(([d, label]) =>
    h('button', { type: 'button', 'aria-pressed': String(filter.days === +d), onclick: () => { filter.days = +d; drawToolbar(); redraw(); } }, label)));
  const sel = $('board-lga');
  sel.replaceChildren(h('option', { value: '' }, 'All LGAs'), ...lgas.map((l) => h('option', { value: l, selected: filter.lga === l }, l)));
  $('board-types').replaceChildren(...Object.entries(TYPES).map(([k, v]) =>
    h('button', { type: 'button', class: 'type-chip', 'aria-pressed': String(filter.type === k), title: v.label, style: { '--c': v.color },
      onclick: () => { filter.type = filter.type === k ? null : k; drawToolbar(); redraw(); } }, typeIcon(k), h('span', {}, v.label))));
}

export function showBoard(on) {
  visible = on;
  if (on) { drawToolbar(); drawColumns(); }
}

export function initBoard() {
  $('board-lga').onchange = (e) => { filter.lga = e.target.value; redraw(); };
  $('board-search').oninput = (e) => { filter.q = e.target.value.trim().toLowerCase(); drawColumns(); };
  on((kind, r) => {
    if (!visible) return;
    if (kind === 'add' && !matches(r)) { filter = { ...filter, lga: '', type: null, q: '', days: Math.max(filter.days, 1) }; $('board-search').value = ''; drawToolbar(); }
    if (kind === 'load') drawToolbar();
    redraw();
    if (kind === 'add') setTimeout(() => document.querySelector(`.kcard[data-id="${r.id}"]`)?.classList.add('arrived'), 50);
  });
  addEventListener('case', () => visible && document.querySelectorAll('.kcard').forEach((c) => c.classList.toggle('on', c.dataset.id === openId())));
  setInterval(() => visible && !document.querySelector('.kcard.lifted') && drawColumns(), 60e3); // keeps "5 min ago" honest
}
