// One-off: builds data/lgas.geojson and data/places.json.
//   node scripts/build-places.mjs <path to geoBoundaries NGA ADM2 geojson>
// LGA outlines: geoBoundaries (CC BY 4.0). Place coordinates: OpenStreetMap via Nominatim (ODbL).
// Every place is checked to sit inside the LGA it claims; ones that don't are dropped and printed.
import { readFileSync, writeFileSync } from 'node:fs';
import { pointInFeature, centroid } from '../server/geo.js';

const LGAS = ['Asa', 'Baruten', 'Edu', 'Ekiti', 'Ifelodun', 'Ilorin East', 'Ilorin South', 'Ilorin West',
  'Irepodun', 'Isin', 'Kaiama', 'Moro', 'Offa', 'Oke Ero', 'Oyun', 'Patigi'];

// Neighbourhoods of Ilorin city. Many of these names also exist in other towns (Taiwo Road is in Offa too),
// so they are searched for in Ilorin and must land in one of its three LGAs.
const CITY = ['Tanke', 'Oke Odo', 'Fate', 'Basin', 'GRA', 'Sango', 'Kulende', 'Oja Oba', 'Adewole', 'Taiwo', 'Challenge', 'Post Office',
  'Gaa Akanbi', 'Pipeline', 'Offa Garage', 'Agbo Oba', 'Sabo Oke', 'Oloje', 'Okolowo', 'Ogidi', 'Asa Dam', 'Gambari', 'Ita Amo', 'Maraba',
  'Danialu', 'Sawmill', 'Unity', 'Kuntu', 'Surulere', 'Amilegbe', 'Balogun Fulani'];
// Towns, with the LGA each belongs to. A match anywhere else is a namesake, and is rejected.
// A third entry is the spelling OpenStreetMap uses.
const TOWNS = [['Oke Oyi', 'Ilorin East'], ['Eyenkorin', 'Asa'], ['Afon', 'Asa'], ['Ballah', 'Asa', 'Balah'], ['Offa', 'Offa'],
  ['Erin Ile', 'Oyun'], ['Ilemona', 'Oyun'], ['Ijagbo', 'Oyun'], ['Omu Aran', 'Irepodun'], ['Ajase Ipo', 'Irepodun', 'Ajasse Ipo'], ['Oro', 'Irepodun'],
  ['Share', 'Ifelodun'], ['Igbaja', 'Ifelodun'], ['Idofian', 'Ifelodun'], ['Lafiagi', 'Edu'], ['Shonga', 'Edu'], ['Tsaragi', 'Edu'], ['Bacita', 'Edu'],
  ['Patigi', 'Patigi', 'Pategi'], ['Bode Saadu', 'Moro', "Bode Sa'adu"], ['Malete', 'Moro'], ['Jebba', 'Moro'], ['Kaiama', 'Kaiama'],
  ['Kosubosu', 'Baruten'], ['Okuta', 'Baruten'], ['Ilesha Baruba', 'Baruten', 'Ilesha'], ['Araromi Opin', 'Ekiti'], ['Osi', 'Ekiti'],
  ['Iloffa', 'Oke Ero', 'Ilofa'], ['Odo Owa', 'Oke Ero'], ['Owu Isin', 'Isin'], ['Oke Onigbin', 'Isin']];

const same = (a, b) => a.toLowerCase().replace(/[^a-z]/g, '') === b.toLowerCase().replace(/[^a-z]/g, '');
const all = JSON.parse(readFileSync(process.argv[2], 'utf8')).features;
// Box around Kwara, because other states also have an LGA called Ekiti, Isin and so on.
const inKwara = ([lon, lat]) => lon > 2.6 && lon < 6.3 && lat > 7.8 && lat < 10.2;

const features = LGAS.map((name) => {
  const alias = { Patigi: ['Patigi', 'Pategi'], Baruten: ['Baruten', 'Barutin'], Irepodun: ['Irepodun'] }[name] ?? [name];
  const hits = all.filter((f) => alias.some((a) => same(a, f.properties.shapeName)) && inKwara(centroid(f)));
  if (hits.length !== 1) console.log(`LGA ${name}: ${hits.length} matches`, hits.map((h) => centroid(h)));
  const f = hits.sort((a, b) => centroid(b)[1] - centroid(a)[1])[0];
  const round = (c) => (typeof c[0] === 'number' ? c.map((n) => +n.toFixed(4)) : c.map(round));
  return f && { type: 'Feature', properties: { lga: name }, geometry: { type: f.geometry.type, coordinates: round(f.geometry.coordinates) } };
}).filter(Boolean);
writeFileSync('data/lgas.geojson', JSON.stringify({ type: 'FeatureCollection', features }));
console.log(`${features.length} of 16 LGAs written`);

const places = [];
// Checked by hand: the search's first hit for these sat on the wrong side of town.
const FIXED = {
  Tanke: [8.48321, 4.60521], // University Road, at Tipper Garage
  Afon: [8.35846, 4.55955], // Afon Road, not the Afon motor park in Ilorin
  Idofin: [8.2107, 5.28489], // Oke Ero
};
for (const [area, [lat, lon]] of Object.entries(FIXED)) {
  places.push({ area, lga: features.find((f) => pointInFeature([lon, lat], f)).properties.lga, lat, lon });
}

const search = async (q) => {
  const params = new URLSearchParams({ q, format: 'jsonv2', limit: '5', countrycodes: 'ng' });
  const res = await fetch(`https://nominatim.openstreetmap.org/search?${params}`, { headers: { 'User-Agent': 'place-lookup-script/1.0' } });
  await new Promise((r) => setTimeout(r, 1200)); // Nominatim allows one request a second
  return res.ok ? res.json() : [];
};
for (const [name, lga, spelling] of [...CITY.map((n) => [n]), ...TOWNS]) {
  if (FIXED[name]) continue;
  const right = (f) => (lga ? f?.properties.lga === lga : f?.properties.lga.startsWith('Ilorin'));
  const tries = lga ? [`${spelling ?? name}, Kwara State, Nigeria`, `${name}, ${lga}, Kwara, Nigeria`] : [`${name}, Ilorin, Nigeria`];
  let hit;
  for (const q of tries) {
    hit ??= (await search(q)).map((r) => ({ r, f: features.find((f) => pointInFeature([+r.lon, +r.lat], f)) })).find((x) => right(x.f));
  }
  if (hit) places.push({ area: name, lga: hit.f.properties.lga, lat: +(+hit.r.lat).toFixed(5), lon: +(+hit.r.lon).toFixed(5) });
  console.log(hit ? `ok    ${name} -> ${hit.f.properties.lga}  (${hit.r.type}: ${hit.r.display_name.slice(0, 60)})` : `drop  ${name}`);
}
writeFileSync('data/places.json', JSON.stringify(places, null, 1));
console.log(`${places.length} places written`);
