// The map page: every report as a pin over the 16 LGAs, with a floating panel of filters and a list.
import { $, h, TYPES, typeIcon, pinHtml, placeOf, ago, calm, stage } from './shared.js';
import { reports, on, byId } from './data.js';
import { openCase, openId } from './case.js';

const DAY = 864e5;
const WINDOWS = { 1: ['24 hours', 'in the last 24 hours'], 7: ['7 days', 'this week'], 30: ['30 days', 'in the last 30 days'] };
let map, cluster, shapes, visible = false, pending = null;
let filter = { lga: null, type: null, days: 7 };
const markers = new Map();

const matches = (r, f = filter) => (!f.lga || r.lga === f.lga) && (!f.type || r.type === f.type) && Date.now() - Date.parse(r.reportedAt) <= f.days * DAY;
const shown = () => reports.filter((r) => matches(r));

function initMap(geojson) {
  map = L.map('map', { zoomControl: false, zoomSnap: 0.25, minZoom: 6.5, maxZoom: 18, maxBounds: [[6.5, 1], [11.5, 8]] });
  L.control.zoom({ position: 'bottomright' }).addTo(map);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, LGA outlines <a href="https://www.geoboundaries.org">geoBoundaries</a>',
  }).addTo(map);
  shapes = L.geoJSON(geojson, {
    style: () => ({ color: '#0a6b3c', weight: 1.5, opacity: 0.6, fillColor: '#0a6b3c', fillOpacity: 0.05 }),
    onEachFeature: (f, layer) => {
      layer.bindTooltip(f.properties.lga, { sticky: true, className: 'lga-tip' });
      layer.on('click', () => setFilter({ lga: filter.lga === f.properties.lga ? null : f.properties.lga }));
    },
  }).addTo(map);
  cluster = L.markerClusterGroup({
    showCoverageOnHover: false, maxClusterRadius: 44, animate: !calm(),
    iconCreateFunction: (c) => L.divIcon({ className: '', iconSize: [42, 42], html: `<span class="cluster">${c.getChildCount()}</span>` }),
  }).addTo(map);
}

// The floating panel covers the left of the map on wide screens, so frame things to its right.
// On phones it is a sheet over the bottom instead.
const cover = () => (innerWidth > 900 ? $('map-panel').offsetWidth + 24 : 0);
const coverBottom = () => (innerWidth > 900 ? 0 : $('map-panel').offsetHeight);
const fitAll = (animate) => map.fitBounds((shapes.getLayers().find((l) => l.feature.properties.lga === filter.lga) ?? shapes).getBounds(),
  { paddingTopLeft: [24 + cover(), 70], paddingBottomRight: [24, 24 + coverBottom()], animate, duration: 0.8, maxZoom: 14 });

function markerFor(r) {
  if (r.lat == null) return null;
  if (!markers.has(r.id)) {
    const m = L.marker([r.lat, r.lon], {
      icon: L.divIcon({ className: '', html: pinHtml(r.type), iconSize: [34, 47], iconAnchor: [17, 47] }),
      title: r.headline, alt: `${TYPES[r.type].label}: ${r.headline}`, riseOnHover: true,
    });
    m.on('click', () => { focusPin(r); openCase(r.id); });
    markers.set(r.id, m);
  }
  return markers.get(r.id);
}

function focusPin(r, drop = false) {
  const m = markerFor(r);
  if (!m) return;
  const mark = () => {
    document.querySelectorAll('.pin.on').forEach((p) => p.classList.remove('on'));
    const pin = m.getElement()?.querySelector('.pin');
    pin?.classList.add('on');
    if (drop && pin) { pin.classList.remove('drop'); void pin.offsetWidth; pin.classList.add('drop'); }
  };
  const zoom = Math.max(map.getZoom(), r.lga?.startsWith('Ilorin') ? 14 : 11);
  const target = map.unproject(map.project(m.getLatLng(), zoom).subtract([cover() / 2, -coverBottom() / 2]), zoom);
  const open = () => (cluster.hasLayer(m) ? cluster.zoomToShowLayer(m, mark) : null);
  if (calm()) { map.setView(target, zoom, { animate: false }); open(); }
  else { map.once('moveend', open); map.flyTo(target, zoom, { duration: 0.9 }); }
}

const chip = (label, on, onclick, extra = {}) => h('button', { type: 'button', 'aria-pressed': String(on), onclick, ...extra }, label);

function draw() {
  const now = shown();
  // counter
  $('map-count').textContent = now.length;
  $('map-count-label').textContent = `${filter.type ? `${TYPES[filter.type].label.toLowerCase()} ` : ''}${now.length === 1 ? 'report' : 'reports'} ${WINDOWS[filter.days][1]} in ${filter.lga ?? 'Kwara'}`;
  // filters
  const keep = $('map-lgas').scrollLeft;
  const lgas = shapes.getLayers().map((l) => l.feature.properties.lga).map((l) => [l, reports.filter((r) => matches(r, { ...filter, lga: l })).length]).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  $('map-lgas').replaceChildren(chip('All Kwara', !filter.lga, () => setFilter({ lga: null })),
    ...lgas.map(([l, c]) => chip([l, h('small', {}, String(c))], filter.lga === l, () => setFilter({ lga: filter.lga === l ? null : l }), { class: c ? null : 'zero' })));
  $('map-lgas').scrollLeft = keep;
  $('map-time').replaceChildren(...Object.entries(WINDOWS).map(([d, [label]]) => chip(label, filter.days === +d, () => setFilter({ days: +d }))));
  $('map-types').replaceChildren(...Object.entries(TYPES).map(([k, v]) =>
    chip([typeIcon(k), h('span', {}, v.label)], filter.type === k, () => setFilter({ type: filter.type === k ? null : k }), { class: 'type-chip', style: { '--c': v.color }, title: v.label })));
  // list
  $('map-list').replaceChildren(...now.map((r) => h('li', { class: openId() === r.id ? 'on' : null, style: { '--c': TYPES[r.type].color } },
    h('button', { type: 'button', onclick: () => { focusPin(r); openCase(r.id); } },
      typeIcon(r.type), h('span', {}, h('strong', {}, r.headline), h('small', {}, `${placeOf(r)}, ${ago(r.reportedAt)}`)),
      h('span', { class: `pill ${stage(r)[1]}` }, stage(r)[0])))));
  $('map-empty').hidden = now.length > 0;
  // pins
  const want = new Set(now.map(markerFor).filter(Boolean));
  cluster.removeLayers(cluster.getLayers().filter((m) => !want.has(m)));
  cluster.addLayers([...want].filter((m) => !cluster.hasLayer(m)));
  shapes.setStyle((f) => (filter.lga === f.properties.lga ? { weight: 3, opacity: 1, fillOpacity: 0.12 } : { weight: 1.5, opacity: 0.6, fillOpacity: filter.lga ? 0 : 0.05 }));
}

function setFilter(change) {
  const moved = 'lga' in change && change.lga !== filter.lga;
  filter = { ...filter, ...change };
  draw();
  if (moved) fitAll(!calm());
}

// Opens the map on one report, from the case drawer or the overview.
export function focusOn(id) {
  const r = byId(id);
  if (!r) return;
  if (!matches(r)) filter = { lga: null, type: null, days: 30 };
  if (!visible) { pending = r; return; }
  draw();
  focusPin(r, true);
}

export function showMap(on) {
  visible = on;
  if (!on) return;
  map.invalidateSize();
  draw();
  if (!map._fitted) { map._fitted = true; fitAll(false); }
  if (pending) { const r = pending; pending = null; setTimeout(() => focusPin(r, true), 250); }
}

export async function initMapView() {
  initMap(await (await fetch('/api/lgas.geojson')).json());
  $('map-clear').onclick = () => setFilter({ lga: null, type: null, days: 30 });
  on((kind, r) => {
    if (kind === 'load') { cluster.clearLayers(); markers.clear(); }
    if (!visible) return;
    draw();
    if (kind === 'add') { if (!matches(r)) setFilter({ lga: null, type: null }); focusPin(r, true); }
  });
  addEventListener('case', () => visible && draw());
}
