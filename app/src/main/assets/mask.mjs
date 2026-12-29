import {
  detailed,
  overviewBounds,
  remainingFraction,
  spatialTest,
} from "./area.mjs";
import { zoneRing, zoneSpan } from "./geometry.mjs";
import { compatible } from "./investigate.mjs";
import { distance } from "./geo.mjs";

// Leaflet transforms the mask with the basemap on every gesture frame.
export function createMask(map) {
  const pane = map.createPane("hatching");
  pane.style.zIndex = "350";
  pane.style.pointerEvents = "none";
  const size = 240;
  let board, state, compiled, key, overview, valid;
  const Mask = L.GridLayer.extend({
    _setZoomTransform(level, center, zoom) {
      L.GridLayer.prototype._setZoomTransform.call(this, level, center, zoom);
      // Unlike opaque street tiles, two translucent levels would darken the map.
      level.el.style.visibility =
        level.zoom === this._tileZoom ? "visible" : "hidden";
    },
    _getTiledPixelBounds(center) {
      // Pad only our local canvases, without requesting extra OSM tiles.
      const bounds = L.GridLayer.prototype._getTiledPixelBounds.call(
        this,
        center,
      );
      const pad = L.point(96, 96);
      return L.bounds(bounds.min.subtract(pad), bounds.max.add(pad));
    },
    createTile(coords) {
      const tile = document.createElement("canvas");
      shade(map, tile, board, state, compiled, coords, size, overview, valid);
      return tile;
    },
    updateMask(stops, next, models, possible, enabled) {
      const signature = JSON.stringify([
        enabled,
        next.zone,
        next.shape,
        next.area,
        next.rules,
        next.rules ? models.map(([, q]) => [q.id, q.answer]) : next.history,
      ]);
      if (board === stops && signature === key) return;
      board = stops;
      state = next;
      compiled = models;
      valid = possible;
      overview = null;
      if (enabled) {
        const left = valid.filter(Boolean).length;
        const bounds = overviewBounds(board, state);
        const ratio =
          left < 10
            ? null
            : remainingFraction(bounds, spatialTest(board, state, compiled));
        if (!detailed(left, ratio ?? 0)) overview = bounds;
        document.getElementById("zoneStatus").textContent = overview
          ? "Full area · about " + Math.round(ratio * 100) + "% remains"
          : "Stop zones · " +
            (left < 10
              ? "fewer than 10 stops"
              : "under 10% of the area remains");
      } else
        document.getElementById("zoneStatus").textContent =
          "Stop zones from the start";
      key = signature;
      if (!map.hasLayer(this)) this.addTo(map);
      else this.redraw();
    },
  });
  const layer = new Mask({
    pane: "hatching",
    tileSize: size,
    updateWhenIdle: false,
    updateWhenZooming: true,
    updateInterval: 16,
    keepBuffer: 1,
    noWrap: true,
    maxZoom: 19,
  });
  layer.on("tileunload", (e) => {
    e.tile.retired = true;
  });
  return layer;
}
function shade(
  map,
  mask,
  board,
  state,
  compiled,
  coords,
  size,
  overview,
  valid,
) {
  const w = size,
    h = size,
    origin = L.point(coords.x * size, coords.y * size);
  const scale = Math.min(2, window.devicePixelRatio || 1);
  const zone = state.zone || 250;
  const questions = state.rules ? compiled.filter(([m]) => !m.station) : [];
  const other = questions.filter(([, q]) => q.k < 40 || q.k > 49);
  const quick =
    overview && !state.rules ? spatialTest(board, state, compiled) : null;
  const projected = (p) => map.project(p, coords.z).subtract(origin);
  const at = (x, y) => {
    const p = map.unproject(origin.add([x, y]), coords.z);
    return [p.lat, p.lng];
  };
  const middle = at(w / 2, h / 2);
  const unit = distance(middle, at(w / 2 + 1, h / 2));
  const equatorScale = Math.cos((middle[0] * Math.PI) / 180) / unit;
  function disk(path, p, r) {
    const rad = Math.PI / 180,
      lat = p[0] * rad,
      angle = r / 6371000;
    if (angle >= Math.PI) {
      path.rect(-1, -1, w + 2, h + 2);
      return true;
    }
    const { x, y } = projected([p[0], p[1]]);
    // Mercator scale increases towards the poles. Bound the projected disk
    // using its most poleward latitude, before tracing any off-tile rings.
    const radius = (r * equatorScale) / Math.cos(lat);
    const poleward = Math.abs(lat) + angle;
    const extent =
      poleward < Math.PI / 2 ? (r * equatorScale) / Math.cos(poleward) : Infinity;
    if (x + extent < 0 || y + extent < 0 || x - extent > w || y - extent > h)
      return false;
    // At low zoom even a large hiding zone can be just a pixel across.
    if (extent - radius > 0.1) {
      const count = Math.max(
        128,
        Math.min(4096, Math.ceil(Math.PI * Math.sqrt((5 * r) / unit))),
      );
      for (let i = 0; i < count; i++) {
        const t = (2 * Math.PI * i) / count;
        const north = Math.asin(
          Math.sin(lat) * Math.cos(angle) +
            Math.cos(lat) * Math.sin(angle) * Math.cos(t),
        );
        const east = Math.atan2(
          Math.sin(t) * Math.sin(angle) * Math.cos(lat),
          Math.cos(angle) - Math.sin(lat) * Math.sin(north),
        );
        const q = projected([north / rad, p[1] + east / rad]);
        if (i === 0) path.moveTo(q.x, q.y);
        else path.lineTo(q.x, q.y);
      }
      path.closePath();
      return true;
    }
    path.moveTo(x + radius, y);
    path.arc(x, y, radius, 0, Math.PI * 2);
    return true;
  }
  // Bound the size of overlapping paths on national boards.
  const batches = [];
  let zones = new Path2D();
  let covered = false;
  function trace(path, ring) {
    ring.forEach((p, i) => {
      const pt = projected(p);
      if (i) path.lineTo(pt.x, pt.y);
      else path.moveTo(pt.x, pt.y);
    });
    path.closePath();
  }
  const boundary = new Path2D();
  for (const poly of state.polygons || [])
    for (const ring of poly) trace(boundary, ring);
  if (overview) {
    if (!state.polygons) disk(zones, overview.center, overview.radius);
    covered = true;
  } else
    for (let i = 0; i < board.length; i++) {
      if (
        !valid[i] ||
        distance(board[i], middle) > zoneSpan(state) + unit * w * 1.5
      )
        continue;
      if (i && i % 128 === 0) {
        batches.push(zones);
        zones = new Path2D();
      }
      if (state.shape && state.shape !== "circle") {
        trace(zones, zoneRing(board[i], state));
        covered = true;
      } else if (disk(zones, board[i], zone)) covered = true;
    }
  function draw(contour) {
    if (mask.retired) return;
    mask.width = Math.round(w * scale);
    mask.height = Math.round(h * scale);
    mask.style.width = w + "px";
    mask.style.height = h + "px";
    const ctx = mask.getContext("2d");
    ctx.scale(scale, scale);
    ctx.fillStyle = "rgba(39,73,92,.73)";
    ctx.fillRect(0, 0, w, h);
    ctx.beginPath();
    for (let x = -h / 2; x < w; x += 5) {
      ctx.moveTo(x, h);
      ctx.lineTo(x + h / 2, 0);
    }
    ctx.strokeStyle = "rgba(16,39,55,.52)";
    ctx.lineWidth = 0.85;
    ctx.stroke();
    if (!covered) return;
    if (state.polygons) ctx.clip(boundary, "evenodd");
    for (const [, q] of questions) {
      if (q.k < 40 || q.k > 49 || !["Yes", "No"].includes(q.answer)) continue;
      const ring = new Path2D();
      if (q.answer === "No") ring.rect(-1, -1, w + 2, h + 2);
      disk(ring, q.point, q.meters);
      ctx.clip(ring, "evenodd");
    }
    if (contour) ctx.clip(contour);
    if (overview && state.polygons) ctx.clearRect(-1, -1, w + 2, h + 2);
    else {
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = "#000";
      for (const batch of batches) ctx.fill(batch);
      ctx.fill(zones);
    }
  }
  if (!covered || (!other.length && !quick)) return draw();
  // Contour the intersection of irregular clues. Refine each crossing
  // to subpixel accuracy and fill all adjoining polygons as one path.
  const path = new Path2D();
  const inside = (x, y) => {
    const p = at(x, y);
    if (quick) return quick(p);
    return other.every(([m, q]) => compatible(m, q, p, 0));
  };
  const step = other.every(([, q]) => q.k >= 50 && q.k <= 53) ? 12 : 4;
  function edge(a, b) {
    let lo = a,
      hi = b;
    for (let i = 0; i < 7; i++) {
      const x = (lo[0] + hi[0]) / 2,
        y = (lo[1] + hi[1]) / 2;
      const m = [x, y, inside(x, y)];
      if (m[2] === lo[2]) lo = m;
      else hi = m;
    }
    return [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2];
  }
  function triangle(a, b, c) {
    const out = [];
    let last = c;
    for (const p of [a, b, c]) {
      if (last[2] !== p[2]) out.push(edge(last, p));
      if (p[2]) out.push(p);
      last = p;
    }
    if (!out.length) return;
    path.moveTo(out[0][0], out[0][1]);
    for (const p of out.slice(1)) path.lineTo(p[0], p[1]);
    path.closePath();
  }
  function row(y) {
    const result = [];
    for (let x = 0; x < w + step; x += step) result.push([x, y, inside(x, y)]);
    return result;
  }
  let upper = row(0),
    y = 0;
  function batch() {
    if (mask.retired) return;
    const start = performance.now();
    for (; y < h; y += step) {
      const lower = row(y + step);
      for (let i = 1; i < upper.length; i++) {
        const a = upper[i - 1],
          b = upper[i],
          c = lower[i],
          d = lower[i - 1];
        if (a[2] && b[2] && c[2] && d[2]) path.rect(a[0], y, step, step);
        else if (a[2] || b[2] || c[2] || d[2]) {
          triangle(a, b, c);
          triangle(a, c, d);
        }
      }
      upper = lower;
      if (performance.now() - start > 3) {
        y += step;
        requestAnimationFrame(batch);
        return;
      }
    }
    draw(path);
  }
  batch();
}
