import { borderTest, boundsFor } from "./geometry.mjs";
import data from "./cz.mjs";
import { distance } from "./geo.mjs";
const fold = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const names = data.map((p) => fold(p[2]));
export function findStops(term) {
  const q = fold(term.trim());
  if (q.length < 2) return [];
  const hits = [];
  for (let i = 0; i < names.length && hits.length < 30; i++)
    if (names[i].includes(q)) hits.push(data[i]);
  return hits;
}
export function nearest(p, level, source = data) {
  let best,
    min = Infinity;
  for (const stop of source) {
    if (stop[3] < level) continue;
    const d = distance(p, stop);
    if (d < min) {
      best = stop;
      min = d;
    }
  }
  return best;
}
export function board(
  center,
  level,
  radius = [0, 3000, 10000, 50000][level],
  source = data,
) {
  const stops = source
    .filter((p) => !(p[3] < level) && distance(center, p) <= radius)
    .map((p) => p.slice(0, 3));
  return { stops, center, radius };
}
export function enclosed(polygons, level, source = data) {
  const test = borderTest(polygons);
  return {
    ...boundsFor(polygons.flat(2)),
    polygons,
    stops: source
      .filter((p) => !(p[3] < level) && test(p))
      .map((p) => p.slice(0, 3)),
  };
}
