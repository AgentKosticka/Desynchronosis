import assert from "node:assert/strict";
import { board, findStops } from "./app/src/main/assets/transit.mjs";
import data from "./app/src/main/assets/cz.mjs";
import { distance } from "./app/src/main/assets/geo.mjs";
assert(findStops("ceske budejovice").length);
for (const center of [
  [50.08, 14.43],
  [49.195, 16.608],
  [49.83, 18.29],
  [49.747, 13.377],
  [49.594, 17.251],
  [48.974, 14.474],
]) {
  for (const level of [1, 2, 3]) {
    const { stops, radius } = board(center, level);
    assert(stops.length >= 3);
    assert.equal(radius, [0, 3000, 10000, 50000][level]);
    const expected = data.filter(
      (p) => p[3] >= level && distance(center, p) <= radius,
    );
    assert.deepEqual(
      stops.map((p) => JSON.stringify(p)).sort(),
      expected.map((p) => JSON.stringify(p.slice(0, 3))).sort(),
    );
  }
}
console.log("18 Czech boards passed");
