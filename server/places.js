// The gazetteer: turns the place names a report mentions into an LGA and a map point.
import { readFileSync } from 'node:fs';
import { centroid } from './geo.js';

const read = (name) => JSON.parse(readFileSync(new URL(`../data/${name}`, import.meta.url), 'utf8'));

export const lgaShapes = read('lgas.geojson');
export const PLACES = read('places.json');
export const LGAS = lgaShapes.features.map((f) => f.properties.lga).sort();
export const CENTRES = Object.fromEntries(lgaShapes.features.map((f) => [f.properties.lga, centroid(f)]));

// Accents and spacing vary a lot between writers: "Tánkẹ́", "oja-oba", "Oja Oba".
export const fold = (s) =>
  s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

const byArea = new Map(PLACES.map((p) => [fold(p.area), p]));
// Longest first, so "Offa Garage" wins over "Offa".
const names = [...byArea.keys()].sort((a, b) => b.length - a.length);

export const findArea = (name) => (name ? byArea.get(fold(name)) ?? null : null);

export const findAreaInText = (text) => {
  const t = ` ${fold(text)} `;
  const hit = names.find((n) => t.includes(` ${n} `));
  return hit ? byArea.get(hit) : null;
};

export const findLgaInText = (text) => {
  const t = ` ${fold(text)} `;
  return [...LGAS].sort((a, b) => b.length - a.length).find((l) => t.includes(` ${fold(l)} `)) ?? null;
};

// A known area beats whatever LGA the model named, because the gazetteer is checked against boundaries.
export const locate = ({ area, lga }) => {
  const p = findArea(area);
  if (p) return { area: p.area, lga: p.lga, lat: p.lat, lon: p.lon, precision: 'area' };
  if (lga && CENTRES[lga]) {
    const [lon, lat] = CENTRES[lga];
    return { area: area || null, lga, lat, lon, precision: 'lga' };
  }
  return { area: area || null, lga: null, lat: null, lon: null, precision: 'none' };
};
