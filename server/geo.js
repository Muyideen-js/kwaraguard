// Small geometry helpers. Points are [lon, lat], as in GeoJSON.
const polygons = (f) => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates);

const inRing = ([x, y], ring) => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};

export const pointInFeature = (pt, f) =>
  polygons(f).some(([outer, ...holes]) => inRing(pt, outer) && !holes.some((h) => inRing(pt, h)));

// Area-weighted centre of the largest polygon.
export const centroid = (f) => {
  let best = { area: 0, at: [0, 0] };
  for (const [ring] of polygons(f)) {
    let a = 0, cx = 0, cy = 0;
    for (let i = 0; i < ring.length - 1; i++) {
      const k = ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
      a += k;
      cx += (ring[i][0] + ring[i + 1][0]) * k;
      cy += (ring[i][1] + ring[i + 1][1]) * k;
    }
    if (Math.abs(a) > best.area) best = { area: Math.abs(a), at: [cx / (3 * a), cy / (3 * a)] };
  }
  return best.at;
};
