import { zoneSpan, borderTest } from "./geometry.mjs";
import { compatible } from "./investigate.mjs";
import { distance, clue } from "./geo.mjs";

export function detailed(stops, fraction) {
  return stops < 10 || fraction < 0.1;
}

export function overviewBounds(board, s) {
  const center =
    s.area?.center ??
    [0, 1].map((i) => board.reduce((sum, p) => sum + p[i], 0) / board.length);
  const radius =
    s.area?.radius ??
    board.reduce((r, p) => Math.max(r, distance(center, p)), 0);
  return s.polygons
    ? { center, radius, contains: borderTest(s.polygons) }
    : { center, radius: radius + zoneSpan(s) };
}

export function spatialTest(board, state, models) {
  if (state.rules) {
    const constraints = models.filter(([m]) => !m.station);
    if (!constraints.length) return null;
    return (p) => constraints.every(([m, q]) => compatible(m, q, p, 0));
  }
  const questions = state.history.filter((q) => q.k !== 3);
  if (!questions.length) return null;
  const test = board.slice();
  return (p) => {
    test[board.length] = p;
    return questions.every((q) => clue(test, q, board.length) === q.answer);
  };
}

// Sample equal areas across the original spherical cap, independent of pan or zoom.
export function remainingFraction({ center, radius, contains }, inside) {
  if (!inside) return 1;
  const rad = Math.PI / 180,
    lat = center[0] * rad,
    span = 1 - Math.cos(radius / 6371000);
  const sin = Math.sin(lat),
    cos = Math.cos(lat);
  function sample(n) {
    let count = 0,
      total = 0;
    for (let i = 0; i < n; i++) {
      const angle = i * 2.399963229728653,
        ca = 1 - (span * (i + 0.5)) / n,
        sa = Math.sqrt(1 - ca * ca);
      const y = Math.asin(sin * ca + cos * sa * Math.cos(angle));
      const x = Math.atan2(Math.sin(angle) * sa * cos, ca - sin * Math.sin(y));
      const p = [y / rad, center[1] + x / rad];
      if (contains && !contains(p)) continue;
      total++;
      if (inside(p)) count++;
    }
    return total ? count / total : 0;
  }
  const fraction = sample(4096);
  return Math.abs(fraction - 0.1) < 0.01 ? sample(32768) : fraction;
}
