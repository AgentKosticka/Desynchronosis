import assert from "node:assert/strict";
import {
  overviewBounds,
  detailed,
  remainingFraction,
  spatialTest,
} from "./app/src/main/assets/area.mjs";
import { model } from "./app/src/main/assets/investigate.mjs";
import { distance } from "./app/src/main/assets/geo.mjs";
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
