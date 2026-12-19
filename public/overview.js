// The overview: headline numbers, three small charts and the latest activity across every report.
import { $, h, TYPES, typeIcon, ago, calm, ui, greeting, today, lagosDay } from './shared.js';
import { reports, on, isUrgent, COLUMNS, columnOf } from './data.js';
import { openCase } from './case.js';

const DAY = 864e5;
let visible = false;
const within = (r, from, to = 0) => { const a = Date.now() - Date.parse(r.reportedAt); return a <= from * DAY && a > to * DAY; };

// Numbers count up from where they were.
const shownNumbers = new Map();
function countUp(el, key, n, fmt = String) {
  const from = shownNumbers.get(key) ?? 0, t0 = performance.now(), ms = calm() ? 0 : 900;
  shownNumbers.set(key, n);
  const tick = (now) => {
    const p = ms ? Math.min(1, (now - t0) / ms) : 1;
    el.textContent = fmt(Math.round(from + (n - from) * (1 - (1 - p) ** 3)));
    if (p < 1) requestAnimationFrame(tick);
  };
  tick(t0);
}

function hoursToVerify() {
  const times = reports.filter((r) => within(r, 30)).map((r) => {
    const v = r.log.find((e) => e.text === 'Verified');
    return v ? (Date.parse(v.at) - Date.parse(r.reportedAt)) / 36e5 : null;
  }).filter((x) => x != null).sort((a, b) => a - b);
  return times.length ? times[Math.floor(times.length / 2)] : null;
}

function tile(key, label, value, note, tone, icon, fmt) {
  const num = h('output', {}, '0');
  const el = h('article', { class: `kpi ${tone}` }, h('span', { class: 'kpi-icon' }, ui(icon)), h('p', { class: 'kpi-label' }, label), num, h('p', { class: 'kpi-note' }, note));
  if (value == null) num.textContent = '–';
  else countUp(num, key, value, fmt);
  return el;
}

// A chart and its table: the same numbers, either way.
function chartCard(title, sub, chart, rows, cls = '') {
  const table = h('table', { class: 'data-table', hidden: true },
    h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, rows.head[0]), h('th', { scope: 'col' }, rows.head[1]))),
    h('tbody', {}, rows.body.map(([a, b]) => h('tr', {}, h('th', { scope: 'row' }, a), h('td', {}, String(b))))));
  const flip = h('button', { type: 'button', class: 'mini-btn', 'aria-pressed': 'false', onclick: () => {
    const t = table.hidden; table.hidden = !t; chart.hidden = t; flip.setAttribute('aria-pressed', String(t)); flip.textContent = t ? 'Chart' : 'Table';
  } }, 'Table');
  return h('article', { class: `chart-card ${cls}` }, h('header', {}, h('div', {}, h('h2', {}, title), h('p', {}, sub)), flip), chart, table);
}

function perDay() {
  const days = [...Array(14)].map((_, i) => lagosDay(new Date(Date.now() - (13 - i) * DAY).toISOString()));
  const counts = days.map((d) => reports.filter((r) => lagosDay(r.reportedAt) === d).length);
  const max = Math.max(4, ...counts), top = Math.ceil(max / 2) * 2;
  const label = (d) => new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${d}T12:00:00Z`));
  const chart = h('div', { class: 'cols-chart', role: 'img', 'aria-label': `Reports per day over the last 14 days, from ${counts[0]} to ${counts.at(-1)}` },
    h('div', { class: 'grid-lines', 'aria-hidden': 'true' }, h('span', { 'data-v': top }), h('span', { 'data-v': top / 2 }), h('span', { 'data-v': 0 })),
    h('div', { class: 'cols' }, counts.map((n, i) => h('div', { class: `col-bar${i === 13 ? ' today' : ''}`, style: { '--v': n / top, '--i': i } },
      h('i'), h('span', { class: 'tip' }, h('b', {}, `${n} ${n === 1 ? 'report' : 'reports'}`), label(days[i])),
      h('small', {}, i % 2 === 1 || i === 13 ? (i === 13 ? 'Today' : label(days[i]).split(' ').slice(1, 2)[0]) : '')))));
  return chartCard('Reports per day', 'Last 14 days, all of Kwara', chart,
    { head: ['Day', 'Reports'], body: days.map((d, i) => [label(d), counts[i]]) }, 'wide');
}

function barList(title, sub, pairs, iconFor) {
  const max = Math.max(1, ...pairs.map((p) => p[1]));
  const chart = h('ol', { class: 'bars' }, pairs.map(([label, n, key], i) => h('li', { style: { '--v': n / max, '--i': i } },
    h('span', { class: 'bar-label' }, iconFor?.(key), label),
    h('span', { class: 'bar-track' }, h('i')),
    h('span', { class: 'bar-n' }, String(n)))));
  return chartCard(title, sub, chart, { head: [title.startsWith('By') ? 'Type' : 'LGA', 'Reports'], body: pairs.map(([a, b]) => [a, b]) });
}

function feed() {
  const events = reports.flatMap((r) => r.log.map((e) => ({ ...e, r }))).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 9);
  return h('article', { class: 'chart-card feed-card' },
    h('header', {}, h('div', {}, h('h2', {}, 'Latest activity'), h('p', {}, 'Every step is logged, by residents, the AI and officers'))),
    h('ol', { class: 'activity' }, events.map((e, i) => h('li', { class: e.kind, style: { '--i': i } },
      h('button', { type: 'button', onclick: () => openCase(e.r.id) },
        h('span', { class: 'act-dot' }),
        h('span', { class: 'act-text' }, h('strong', {}, e.text), h('small', {}, `${e.r.id} ${e.r.headline}, by ${e.who.toLowerCase() === 'resident' ? 'the resident' : e.who}`)),
        h('time', {}, ago(e.at)))))));
}

function draw() {
  const week = reports.filter((r) => within(r, 7)), before = reports.filter((r) => within(r, 14, 7));
  const waiting = reports.filter((r) => r.review === 'unverified');
  const urgent = waiting.filter(isUrgent).length;
  const handling = reports.filter((r) => r.response === 'assigned' || r.response === 'in_progress').length;
  const hrs = hoursToVerify();
  const diff = week.length - before.length;
  $('ov-hello').textContent = `${greeting()}, desk officer`;
  $('ov-date').textContent = today();
  $('ov-kpis').replaceChildren(
    tile('week', 'Reports this week', week.length, diff === 0 ? 'Same as last week' : `${Math.abs(diff)} ${diff > 0 ? 'more' : 'fewer'} than last week`, 'main', 'overview'),
    tile('wait', 'Waiting for review', waiting.length, urgent ? `${urgent} urgent: kidnapping or robbery` : 'None urgent', urgent ? 'alert' : 'calm', 'track'),
    tile('handle', 'Officers on it', handling, 'Assigned or in progress', 'calm', 'shield'),
    tile('verify', 'Typical time to verify', hrs == null ? null : Math.round(hrs * 10), 'Median, last 30 days', 'calm', 'spark', (n) => `${(n / 10).toFixed(1)} h`));
  const month = reports.filter((r) => within(r, 30));
  const types = Object.keys(TYPES).map((k) => [TYPES[k].label, month.filter((r) => r.type === k).length, k]).sort((a, b) => b[1] - a[1]);
  const lgas = Object.entries(Object.groupBy(month.filter((r) => r.lga), (r) => r.lga)).map(([l, rs]) => [l, rs.length, l]).sort((a, b) => b[1] - a[1]).slice(0, 6);
  $('ov-charts').replaceChildren(perDay(), barList('By type', 'Last 30 days', types, (k) => typeIcon(k)), barList('Busiest LGAs', 'Last 30 days, top 6', lgas), feed());
  const cols = Object.fromEntries(Object.keys(COLUMNS).map((k) => [k, reports.filter((r) => columnOf(r) === k).length]));
  $('ov-board-n').textContent = `${cols.new} new and ${cols.review} in review`;
}

export function showOverview(on) {
  visible = on;
  if (on) draw();
}

export function initOverview() {
  let timer;
  on(() => { if (visible) { clearTimeout(timer); timer = setTimeout(draw, 120); } });
}
