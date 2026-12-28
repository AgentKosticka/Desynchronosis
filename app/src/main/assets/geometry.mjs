import { distance } from "./geo.mjs";

export const shapes = ["circle", "square", "diamond", "hexagon"];
export const validPoint = (p) =>
  Array.isArray(p) &&
  p.length === 2 &&
  p.every(Number.isFinite) &&
  Math.abs(p[0]) < 85 &&
  Math.abs(p[1]) <= 180;

export function insideRing([y, x], ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = ring[i],
      [c, d] = ring[j];
    if (a > y !== c > y && x < ((d - b) * (y - a)) / (c - a) + b)
      inside = !inside;
  }
  return inside;
}

export function inBorder(p, polygons) {
  return polygons.some(
    ([outer, ...holes]) =>
      insideRing(p, outer) && !holes.some((r) => insideRing(p, r)),
  );
}

// Only inspect edges which cross the stop's latitude band on large boards.
export function borderTest(polygons) {
  const bands = new Map();
  for (const poly of polygons)
    for (const ring of poly) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [a, b] = ring[i],
          [c, d] = ring[j];
        for (
          let k = Math.floor(Math.min(a, c) * 100);
          k <= Math.floor(Math.max(a, c) * 100);
          k++
        ) {
          if (!bands.has(k)) bands.set(k, []);
          bands.get(k).push([a, b, c, d]);
        }
      }
    }
  return ([y, x]) => {
    let inside = false;
    for (const [a, b, c, d] of bands.get(Math.floor(y * 100)) || [])
      if (a > y !== c > y && x < ((d - b) * (y - a)) / (c - a) + b)
        inside = !inside;
    return inside;
  };
}

export function boundsFor(points) {
  let south = 90,
    north = -90,
    west = 180,
    east = -180;
  for (const [y, x] of points) {
    south = Math.min(south, y);
    north = Math.max(north, y);
    west = Math.min(west, x);
    east = Math.max(east, x);
  }
  const center = [(south + north) / 2, (west + east) / 2];
  return {
    center,
    radius: Math.max(
      1,
      distance(center, [south, west]),
      distance(center, [north, east]),
    ),
  };
}

export function simpleRing(ring) {
  if (ring.length < 3) return false;
  const cross = ([y, x], [b, a], [d, c]) =>
    (a - x) * (d - y) - (c - x) * (b - y);
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i],
      b = ring[(i + 1) % ring.length];
    if (a[0] === b[0] && a[1] === b[1]) return false;
    for (let j = i + 2; j < ring.length; j++) {
      if (!i && j === ring.length - 1) continue;
      const c = ring[j],
        d = ring[(j + 1) % ring.length];
      if (
        cross(a, b, c) * cross(a, b, d) <= 0 &&
        cross(c, d, a) * cross(c, d, b) <= 0 &&
        [0, 1].every(
          (k) =>
            Math.max(a[k], b[k]) >= Math.min(c[k], d[k]) &&
            Math.max(c[k], d[k]) >= Math.min(a[k], b[k]),
        )
      )
        return false;
    }
  }
  return true;
}
export function validShape(shape) {
  return (
    shapes.includes(shape) ||
    (Array.isArray(shape) &&
      shape.length <= 64 &&
      shape.every((p) => validPoint(p) && p.every((n) => Math.abs(n) <= 1)) &&
      simpleRing(shape) &&
      insideRing([0, 0], shape) &&
      shape.every(([y, x], i) => {
        const [b, a] = shape[(i + 1) % shape.length];
        return x * b !== a * y || x * a + y * b > 0;
      }))
  );
}
export function zoneSpan(s) {
  return (
    (s.zone || 250) *
    (s.shape === "square" || Array.isArray(s.shape) ? Math.SQRT2 : 1)
  );
}
const metres = (6371000 * Math.PI) / 180;
function corners(shape) {
  if (Array.isArray(shape)) return shape;
  if (shape === "square")
    return [
      [1, 1],
      [1, -1],
      [-1, -1],
      [-1, 1],
    ];
  if (shape === "diamond")
    return [
      [1, 0],
      [0, -1],
      [-1, 0],
      [0, 1],
    ];
  const h = Math.sqrt(3) / 2;
  return [
    [0, 1],
    [h, 0.5],
    [h, -0.5],
    [0, -1],
    [-h, -0.5],
    [-h, 0.5],
  ];
}
export function zoneRing([lat, lon], s) {
  const dy = s.zone / metres,
    dx = dy / Math.cos((lat * Math.PI) / 180);
  return corners(s.shape).map(([y, x]) => [lat + y * dy, lon + x * dx]);
}
// Signed distance to the nearest side for GPS accuracy checks.
export function zoneGap(p, center, s) {
  if (!s.shape || s.shape === "circle")
    return distance(p, center) - (s.zone || 250);
  const east =
    (p[1] - center[1]) * metres * Math.cos((center[0] * Math.PI) / 180);
  const north = (p[0] - center[0]) * metres;
  if (Array.isArray(s.shape)) {
    const point = [north / s.zone, east / s.zone];
    const distances = s.shape.map(([y, x], i) => {
      const [b, a] = s.shape[(i + 1) % s.shape.length],
        dx = a - x,
        dy = b - y;
      const t = Math.max(
        0,
        Math.min(
          1,
          ((point[0] - y) * dy + (point[1] - x) * dx) / (dx * dx + dy * dy),
        ),
      );
      return Math.hypot(point[0] - y - t * dy, point[1] - x - t * dx);
    });
    return (
      Math.min(...distances) * s.zone * (insideRing(point, s.shape) ? -1 : 1)
    );
  }
  const x = Math.abs(east),
    y = Math.abs(north);
  if (s.shape === "square") return Math.max(x, y) - s.zone;
  if (s.shape === "diamond") return (x + y - s.zone) / Math.SQRT2;
  return Math.max(y, (Math.sqrt(3) * x + y) / 2) - (s.zone * Math.sqrt(3)) / 2;
}
export function zoneLabel(s) {
  if (Array.isArray(s.shape))
    return "Custom polygon · " + 2 * s.zone + " m grid";
  return s.shape === "square"
    ? 2 * s.zone + " m square"
    : (s.zone || 250) + " m " + (s.shape || "circle");
}
