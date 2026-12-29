import { borderTest, zoneSpan } from "./geometry.mjs";
import { distance } from "./geo.mjs";
import { indexPlaces } from "./places.mjs";
const poi = {
  0: 0,
  8: 8,
  10: 10,
  11: 11,
  12: 12,
  13: 13,
  14: 14,
  15: 15,
  16: 16,
  17: 17,
  18: 18,
  19: 19,
  20: 0,
  22: 22,
  27: 27,
  29: 8,
  30: 10,
  31: 11,
  32: 12,
  33: 13,
  34: 14,
  35: 15,
  36: 16,
  37: 17,
  38: 18,
  39: 19,
  72: 15,
  73: 18,
  74: 16,
  75: 17,
  77: 12,
  78: 13,
  79: 11,
};
const levels = { 4: 4, 5: 6, 6: 8, 7: 10, 23: 2, 24: 4, 25: 6 };
export function supported(k) {
  return (
    k in poi ||
    k in levels ||
    k === 2 ||
    k === 3 ||
    k === 76 ||
    (k >= 40 && k <= 53)
  );
}
const yn = (b) => (b ? "Yes" : "No");
const result = (answer, margin = Infinity) => ({ answer, margin });
function ringContains([y, x], ring) {
  let inside = false;
  for (let i = 1; i < ring.length; i++) {
    const [a, b] = ring[i - 1],
      [c, d] = ring[i];
    if (a > y !== c > y && x < ((d - b) * (y - a)) / (c - a) + b)
      inside = !inside;
  }
  return inside;
}
function nearBox([y, x], [a, b, c, d], r) {
  return (
    y >= a - r / 110000 &&
    y <= c + r / 110000 &&
    x >= b - r / 69000 &&
    x <= d + r / 69000
  );
}
function segment(p, a, b, cos) {
  const x = (a[1] - p[1]) * cos,
    y = a[0] - p[0],
    dx = (b[1] - a[1]) * cos,
    dy = b[0] - a[0];
  const t = Math.max(
    0,
    Math.min(1, -(x * dx + y * dy) / (dx * dx + dy * dy || 1)),
  );
  return Math.hypot(x + t * dx, y + t * dy) * 111195;
}
function lineDistance(p, line) {
  let best = Infinity;
  const cos = Math.cos((p[0] * Math.PI) / 180);
  for (let i = 1; i < line.length; i++)
    best = Math.min(best, segment(p, line[i - 1], line[i], cos));
  return best;
}
function regionAt(p, areas) {
  return areas.find(
    ([, bounds, rings]) =>
      nearBox(p, bounds, 0) &&
      ringContains(p, rings[0]) &&
      !rings.slice(1).some((r) => ringContains(p, r)),
  );
}
function edge(p, area) {
  return Math.min(...area[2].map((ring) => lineDistance(p, ring)));
}
function nearest(p, features, linear = false) {
  let best = Infinity,
    second = Infinity,
    key = null;
  for (const f of features) {
    const d = linear ? lineDistance(p, f[1]) : distance(p, f);
    const id = linear ? f[0] : f;
    if (d < best) {
      if (id !== key) second = best;
      key = id;
      best = d;
    } else if (d < second && id !== key) second = d;
  }
  return { id: key, d: best, gap: (second - best) / 2 };
}
async function tileData(load, key, scope, scale) {
  const keys = await load("keys"),
    wanted = new Set();
  for (const {
    center: [y, x],
    radius: r,
  } of scope) {
    for (
      let a = Math.floor((y - r / 110000) * scale);
      a <= Math.floor((y + r / 110000) * scale);
      a++
    )
      for (
        let b = Math.floor((x - r / 69000) * scale);
        b <= Math.floor((x + r / 69000) * scale);
        b++
      ) {
        const name = (key === "s" ? "s" : key + "_") + a + "_" + b;
        if (keys.includes(name)) wanted.add(name);
      }
  }
  const tiles = [];
  for (const name of wanted) tiles.push(...(await load(name)));
  return tiles;
}
const nullModel = { evaluate: () => result("Null"), empty: true };
export async function model(q, s, load, fix) {
  const { k, point, meters, to } = q;
  if (!supported(k)) return null;
  if (k === 2) {
    if (q.station == null || !s.stops[q.station]) return null;
    const len = [...s.stops[q.station][2]].length;
    return {
      station: true,
      evaluate: (p) => result(yn([...p[2]].length === len)),
    };
  }
  if (k >= 40 && k <= 49)
    return {
      evaluate: (p) => {
        const diff = distance(p, point) - meters;
        return result(yn(diff <= 0), Math.abs(diff));
      },
    };
  if (k >= 50 && k <= 53)
    return to
      ? {
          evaluate: (p) => {
            const diff = distance(p, point) - distance(p, to);
            return result(diff > 0 ? "Hotter" : "Colder", Math.abs(diff) / 2);
          },
        }
      : null;
  const tentacle = k >= 72,
    reach = k >= 76 ? 24000 : 1600;
  const area = s.area;
  if (!area) return null;
  const { center, radius } = area;
  if (
    center[0] < 48.5 ||
    center[0] > 51.1 ||
    center[1] < 12 ||
    center[1] > 18.9
  )
    return null;
  const within = s.polygons
    ? borderTest(s.polygons)
    : (p) => distance(center, p) <= radius;
  const scope = fix
    ? [point, fix].map((p) => ({ center: p, radius: 1500 }))
    : [{ center, radius: radius + zoneSpan(s) + 1500 }];
  if (k in levels) {
    const level = levels[k];
    const areas =
      level <= 4
        ? await load("a" + level)
        : await tileData(load, "a" + level, scope, 2);
    const origin = regionAt(point, areas);
    if (!origin) return null;
    const d0 = edge(point, origin);
    if (
      k >= 23 &&
      regionAt(center, areas) &&
      edge(center, regionAt(center, areas)) > radius
    )
      return nullModel;
    return {
      evaluate(p, fast = false) {
        const r = regionAt(p, areas);
        if (!r) return null;
        if (k < 23)
          return result(
            yn(r === origin || (r[3] != null && r[3] === origin[3])),
            fast ? Infinity : Math.min(d0, edge(p, r)) - 20,
          );
        const diff = edge(p, r) - d0;
        return result(diff < 0 ? "Closer" : "Further", Math.abs(diff) - 25);
      },
    };
  }
  const linear = k === 3 || k === 76;
  let features;
  if (k === 3) {
    if (!fix && radius > 10000) return null;
    const lines = await tileData(load, "s", scope, 4);
    features = lines.filter((f) =>
      scope.some((a) =>
        nearBox(f[1][0], [...a.center, ...a.center], a.radius + 2000),
      ),
    );
  } else if (k === 76) {
    features = (await load("metro")).filter(
      (f) =>
        lineDistance(point, f[1]) <= reach &&
        lineDistance(center, f[1]) <= radius,
    );
  } else {
    features = (await load("p" + poi[k])).filter(
      (p) =>
        Math.abs(p[0] - center[0]) < radius / 110000 &&
        within(p) &&
        (!tentacle || distance(p, point) <= reach),
    );
  }
  if (!features.length && !tentacle) return k === 3 ? null : nullModel;
  const buckets = new Map();
  if (k === 3) {
    for (const f of features) {
      const lats = f[1].map((p) => p[0]),
        lngs = f[1].map((p) => p[1]);
      for (
        let y = Math.floor(Math.min(...lats) * 200) - 1;
        y <= Math.floor(Math.max(...lats) * 200) + 1;
        y++
      )
        for (
          let x = Math.floor(Math.min(...lngs) * 200) - 1;
          x <= Math.floor(Math.max(...lngs) * 200) + 1;
          x++
        ) {
          const key = y * 10000 + x;
          if (!buckets.has(key)) buckets.set(key, []);
          buckets.get(key).push(f);
        }
    }
  }
  const nearby = (p) =>
    k === 3
      ? buckets.get(Math.floor(p[0] * 200) * 10000 + Math.floor(p[1] * 200)) ||
        []
      : features;
  // Only repeated map queries justify building an index. The room evaluates
  // one private fix at a time, and streets and metro lines use segments.
  const lookup =
    !fix && !linear && features.length > 32
      ? indexPlaces(features)
      : (p) => nearest(p, nearby(p), linear);
  const origin = lookup(point);
  if (k === 3 && origin.d > 75) return null;
  // Only Tentacle answers must match an atlas name. An empty list still
  // means no names are known, so a typed answer cannot exclude any stops.
  const options = tentacle
    ? [...new Set(features.map((f) => (linear ? f[0] : f[2])))].filter(
        (n) => !n.startsWith("OSM "),
      )
    : undefined;
  return {
    options,
    features,
    linear,
    evaluate(p, fast = false) {
      const radial = tentacle ? distance(point, p) - reach : 0;
      if (radial > 0) return result("Out of reach", radial);
      if (!features.length) return null;
      const other = lookup(p);
      if (tentacle) {
        const label = linear ? other.id : other.id[2];
        return label.startsWith("OSM ")
          ? null
          : result(label, Math.min(-radial, other.gap));
      }
      if (k === 3 && other.d > 75) return null;
      if (k < 20) {
        const same = origin.id === other.id;
        const r = result(yn(same), Math.min(origin.gap, other.gap));
        // GPS suggestions need confidence at both pins. For a released clue
        // the seeker pin is fixed. Moving r metres from a stop can change the
        // difference between distances to two landmarks by at most 2r.
        if (!linear && !fast)
          r.zoneMargin = same
            ? other.gap
            : (distance(p, origin.id) - other.d) / 2;
        return r;
      }
      const diff = other.d - origin.d;
      return result(diff < 0 ? "Closer" : "Further", Math.abs(diff));
    },
  };
}
export function compatible(m, q, p, margin) {
  if (!m || m.empty || q.answer === "Null" || q.answer === "Veto") return true;
  if (m.station && !p[2]) return true;
  if (m.options && !m.options.includes(q.answer) && q.answer !== "Out of reach")
    return true;
  const r = m.evaluate(p, !margin);
  return (
    !r ||
    r.answer === q.answer ||
    (margin > 0 && (r.zoneMargin ?? r.margin) <= margin)
  );
}
