import assert from "node:assert/strict";
import {
  overviewBounds,
  detailed,
  remainingFraction,
  spatialTest,
} from "./app/src/main/assets/area.mjs";
import { compatible, model } from "./app/src/main/assets/investigate.mjs";
import { distance } from "./app/src/main/assets/geo.mjs";
import { board } from "./app/src/main/assets/transit.mjs";
import fs from "node:fs";
for (const [count, ratio, want] of [
  [10, 0.1, false],
  [9, 0.6, true],
  [11, 0.099, true],
  [10, 0.09, true],
  [400, 1, false],
])
  assert.equal(detailed(count, ratio), want);
const center = [50.08, 14.43],
  s = { rules: true, area: { center, radius: 3000 }, zone: 400 };
const bounds = overviewBounds([], s);
assert.equal(bounds.radius, 3400);
assert.equal(remainingFraction(bounds, null), 1);
const q = { k: 41, point: center, meters: 800, answer: "Yes" };
const r = await model(q, s);
const test = spatialTest([], s, [[r, q]]);
const fraction = remainingFraction(bounds, test);
assert(Math.abs(fraction - (800 / 3400) ** 2) < 0.001);
assert(detailed(189, fraction));

// The same released clue drives the station count and the hatched map.
const prague = board(center, 1).stops;
const measuring = { k: 31, point: center, answer: "Closer" };
const parks = await model(measuring, s, (key) =>
  JSON.parse(fs.readFileSync("app/src/main/assets/geo/" + key + ".json")),
);
const closer = spatialTest(prague, s, [[parks, measuring]]);
const threshold = Math.min(...parks.features.map((p) => distance(p, center)));
for (const stop of prague) {
  const expected = parks.features.some(
    (park) => distance(stop, park) <= threshold + s.zone,
  );
  assert.equal(compatible(parks, measuring, stop, s.zone), expected, stop[2]);
}
assert(closer(parks.features[0]));
assert(!closer([50.1, 14.45]));

const places = [
  [50.08, 14.41, "West"],
  [50.08, 14.45, "East"],
];
const same = { k: 15, point: places[0].slice(0, 2), answer: "Yes" };
const museums = await model(same, s, () => places);
assert(compatible(museums, same, places[0], s.zone));
assert(!compatible(museums, same, places[1], s.zone));
assert(compatible(museums, same, center, s.zone)); // Near the dividing line
assert(!spatialTest(prague, s, [[museums, same]])(places[1]));
for (const answer of ["Null", "Veto"])
  assert(compatible(museums, { ...same, answer }, places[1], 0));

// A seeker pin just west of the midpoint is ambiguous for automatic GPS
// answers. Once answered, though, an entire zone can be too far east to match.
const close = { ...same, point: [50.08, 14.4299] };
const ambiguous = await model(close, s, () => places);
assert(ambiguous.evaluate(places[1]).margin < 10);
assert(!compatible(ambiguous, close, places[1], s.zone));
assert(!compatible(ambiguous, { ...close, answer: "No" }, places[0], s.zone));
assert(compatible(ambiguous, close, [50.08, 14.431], s.zone));
const crowded = await model(close, s, () => [...places, [50.08, 14.451, "East 2"]]);
assert(!compatible(crowded, close, places[1], s.zone));

// Tentacle answers can be typed manually. Unknown names must not rule out stops.
const tentacle = { k: 72, point: center, answer: "West" };
const nearby = await model(tentacle, s, () => places);
assert(!compatible(nearby, tentacle, places[1], 0));
assert(compatible(nearby, { ...tentacle, answer: "Other" }, places[1], 0));
const unnamed = await model(tentacle, s, () => [[...center, "OSM 1"]]);
assert(compatible(unnamed, tentacle, [50.11, 14.43], 0));

const quick = [center, [50.09, 14.43], [50.08, 14.41]];
const b = overviewBounds(quick, {});
assert(quick.every((p) => distance(p, b.center) + 250 <= b.radius));
assert(
  spatialTest(quick, { history: [{ k: 4, answer: "Yes", b: 0 }] }, [])(center),
);
for (const f of ["game", "play", "challenge-ui", "route", "dialogs"]) {
  const js = fs.readFileSync("app/src/main/assets/" + f + ".mjs", "utf8");
  assert(!/\b(?:confirm|prompt|alert)\s*\(/.test(js), f);
}
console.log(
  "Map thresholds, area sampling, Quick boards and dialog audit passed",
);
