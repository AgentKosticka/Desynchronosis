import data from "./cz.mjs";
import { distance } from "./geo.mjs";
const fold = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const names = data.map((p) => fold(p[2]));
export function findStops(term) {
  const q = fold(term.trim());
  if (q.length < 2) return [];
  const hits = [];
  for (let i = 0; i < names.length && hits.length < 30; i++)
    if (names[i].startsWith(q)) hits.push(data[i]);
  return hits;
}
export function board(center, level) {
  const radius = [0, 3000, 10000, 50000][level];
  const list = [];
  for (const p of data) {
    if (p[3] < level || Math.abs(center[0] - p[0]) > radius / 110000) continue;
    const d = distance(center, p);
    if (d <= radius) list.push({ d, p });
  }
  list.sort((a, b) => a.d - b.d);
  const edge = list.length > 400 ? list[400].d : Infinity;
  return {
    stops: list.filter((row) => row.d < edge).map((row) => row.p.slice(0, 3)),
    radius: Math.min(radius, edge),
    limited: list.length > 400,
  };
}
