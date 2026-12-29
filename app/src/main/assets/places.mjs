import { distance } from "./geo.mjs";

// Index points on the globe, so crossing a longitude seam never splits nearby
// places far apart. A difference on any Cartesian axis is a lower bound on
// surface distance. Use the same great-circle distance as the room for ranking.
function xyz([lat, lon]) {
  const y = (lat * Math.PI) / 180,
    x = (lon * Math.PI) / 180,
    r = 6371000 * Math.cos(y);
  return [r * Math.cos(x), r * Math.sin(x), 6371000 * Math.sin(y)];
}

function split(nodes, axis) {
  if (!nodes.length) return null;
  nodes.sort((a, b) => a.pos[axis] - b.pos[axis]);
  const mid = Math.floor(nodes.length / 2),
    node = nodes[mid],
    next = (axis + 1) % 3;
  node.left = split(nodes.slice(0, mid), next);
  node.right = split(nodes.slice(mid + 1), next);
  return node;
}

// A map needs the closest place and the runner-up at every stop and sample.
// The gap between them determines whether a whole hiding zone can be excluded.
export function indexPlaces(places) {
  const root = split(places.map((p, i) => ({ pos: xyz(p), i })), 0);
  return (point) => {
    const pos = xyz(point);
    let best = Infinity,
      second = Infinity,
      index = -1;
    function visit(node, axis) {
      if (!node) return;
      const delta = pos[axis] - node.pos[axis],
        next = (axis + 1) % 3;
      visit(delta < 0 ? node.left : node.right, next);
      if (Math.abs(delta) > second) return;
      const d = distance(point, places[node.i]);
      // Resolve exact ties in atlas order, just like a linear scan.
      if (d < best || (d === best && node.i < index)) {
        second = best;
        best = d;
        index = node.i;
      } else if (d < second) second = d;
      if (Math.abs(delta) <= second) visit(delta < 0 ? node.right : node.left, next);
    }
    visit(root, 0);
    return { id: places[index], d: best, gap: (second - best) / 2 };
  };
}
