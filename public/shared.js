// Small DOM and formatting helpers. Text always goes in as text, never as markup.
export const $ = (id) => document.getElementById(id);

export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style') for (const [p, x] of Object.entries(v)) el.style.setProperty(p, x);
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat().filter((x) => x != null && x !== false));
  return el;
}

const ICONS = {
  kidnapping: '<circle cx="12" cy="7.5" r="3.5"/><path d="M5 20c0-4.5 3-7 7-7s7 2.5 7 7"/><path d="M8 17.5h8"/>',
  robbery: '<path d="M3 9c3-2 6-1 9 0c3-1 6-2 9 0c0 5-2 7-5 7c-2 0-3-2-4-2s-2 2-4 2c-3 0-5-2-5-7z"/><path d="M7.5 11.5h2M14.5 11.5h2"/>',
  theft: '<path d="M5 9h14l1 11H4z"/><path d="M9 12V7a3 3 0 0 1 6 0v5"/>',
  assault: '<path d="M12 3l2 5.5L19.5 6l-2 5.5L22 14l-5 1.5l.5 5l-4.5-3L9 21l-.5-5L3 14.5l4.5-3L5 6.5l5 2z"/>',
  suspicious_activity: '<path d="M2.5 12C5 7.5 8.3 5.5 12 5.5s7 2 9.5 6.5c-2.5 4.5-5.8 6.5-9.5 6.5S5 16.5 2.5 12z"/><circle cx="12" cy="12" r="2.5"/>',
  other: '<path d="M12 5v9M12 18.5v.5"/>',
};
const icon = (t) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[t]}</svg>`;

export const TYPES = {
  kidnapping: { label: 'Kidnapping', color: '#b3123b' },
  robbery: { label: 'Robbery', color: '#cf4a0a' },
  theft: { label: 'Theft', color: '#7a45c4' },
  assault: { label: 'Assault', color: '#0b7a84' },
  suspicious_activity: { label: 'Suspicious activity', color: '#8f6a00' },
  other: { label: 'Other', color: '#545d6b' },
};

// These icons are fixed strings from this file, so innerHTML is safe here.
export const typeIcon = (t) => {
  const el = h('span', { class: 'type-icon', style: { '--c': TYPES[t].color } });
  el.innerHTML = icon(t);
  return el;
};
export const pinHtml = (t) => `<span class="pin" style="--c:${TYPES[t].color};--d:${Math.round(Math.random() * 350)}ms">${icon(t)}</span>`;

export const placeOf = (r) => (r.area ? (r.lga && r.lga !== r.area ? `${r.area}, ${r.lga}` : r.area) : r.lga ?? 'Location unknown');

export function ago(iso) {
  const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60e3));
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  if (m < 24 * 60) return `${Math.round(m / 60)} h ago`;
  const d = Math.round(m / 1440);
  return d === 1 ? 'yesterday' : `${d} days ago`;
}

const fmt = (o) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', ...o });
export const clock = (d = new Date()) => fmt({ hour: '2-digit', minute: '2-digit' }).format(d);
export const dayTime = (iso) => fmt({ weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export async function post(url, body, headers = { 'Content-Type': 'application/json' }) {
  const res = await fetch(url, { method: 'POST', headers, body: body instanceof Blob ? body : JSON.stringify(body ?? {}) });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? `The server answered ${res.status}.`);
  return res;
}

let toastTimer;
export function toast(text) {
  $('toast').textContent = text;
  $('toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('show'), 4000);
}

// Two statuses per report, as the proposal sets out. Officers see these words.
export const REVIEW = {
  unverified: { label: 'Unverified', short: 'New' },
  under_review: { label: 'In review', short: 'In review' },
  verified: { label: 'Verified', short: 'Verified' },
  not_confirmed: { label: 'Not confirmed', short: 'Not confirmed' },
};
export const RESPONSE = {
  pending: { label: 'Pending' },
  assigned: { label: 'Assigned' },
  in_progress: { label: 'In progress' },
  closed: { label: 'Closed' },
};
// One word for a list row: how far along this report is.
export function stage(r) {
  if (r.review === 'not_confirmed') return ['Not confirmed', 'dead'];
  if (r.response === 'closed') return ['Closed', 'dead'];
  if (r.response === 'in_progress') return ['In progress', 'act'];
  if (r.response === 'assigned') return ['Assigned', 'act'];
  if (r.review === 'verified') return ['Verified', 'ok'];
  if (r.review === 'under_review') return ['In review', 'wait'];
  return ['New', 'new'];
}

// Interface icons, fixed strings from this file.
const UI = {
  overview: '<rect x="3" y="3" width="7" height="9" rx="2"/><rect x="14" y="3" width="7" height="5" rx="2"/><rect x="14" y="12" width="7" height="9" rx="2"/><rect x="3" y="16" width="7" height="5" rx="2"/>',
  report: '<path d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>',
  track: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
  board: '<rect x="3" y="4" width="5" height="16" rx="1.5"/><rect x="10" y="4" width="5" height="11" rx="1.5"/><rect x="17" y="4" width="4" height="7" rx="1.5"/>',
  map: '<path d="M9 4L3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5z"/><path d="M9 4v13.5M15 6.5V20"/>',
  send: '<path d="M4 12l16-8-5 16-3.5-6.5z"/>',
  stop: '<rect x="7" y="7" width="10" height="10" rx="2"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  pin: '<path d="M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8.5-8 9.5c-4.5-1-8-4.5-8-9.5V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6"/>',
  trash: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>',
  play: '<path d="M8 5v14l11-7z"/>',
};
export const ui = (name, cls = 'ui') => {
  const el = h('span', { class: cls, 'aria-hidden': 'true' });
  el.innerHTML = `<svg viewBox="0 0 24 24">${UI[name]}</svg>`;
  return el;
};

export const greeting = () => {
  const hr = +new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', hour: 'numeric', hourCycle: 'h23' }).format(new Date());
  return hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
};
export const today = () => new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
export const lagosDay = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(new Date(iso));
