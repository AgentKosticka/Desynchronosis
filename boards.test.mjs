import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import worker, { Room } from "./worker.mjs";
import { book } from "./app/src/main/assets/book.mjs";
import { questionMenu } from "./app/src/main/assets/question-menu.mjs";
import { nearest, enclosed } from "./app/src/main/assets/transit.mjs";
import {
  validShape,
  zoneGap,
  zoneRing,
  borderTest,
} from "./app/src/main/assets/geometry.mjs";
const read = (key) =>
  JSON.parse(
    readFileSync("app/src/main/assets/borders/" + key + ".json", "utf8"),
  );
const index = read("index");
function border(name, level) {
  const [, , key, i] = index.find(([n, l]) => n === name && l === level);
  return read(key)[i];
}
const prague = enclosed(border("Praha", 4), 1);
assert(prague.stops.length > 400);
assert(enclosed(border("Praha 1", 9), 1).stops.length > 3);
assert(enclosed(border("okres Brno-venkov", 5), 1).stops.length > 400);
assert(enclosed(border("Brno", 8), 1).stops.length > 3);
assert.equal(
  nearest([0, 0], 2, [
    [0, 0, "A", 1],
    [0, 1, "B", 2],
  ])[2],
  "B",
);
const contains = borderTest([
  [
    [
      [0, 0],
      [0, 1],
      [1, 1],
      [1, 0],
    ],
    [
      [0.3, 0.3],
      [0.3, 0.6],
      [0.6, 0.6],
      [0.6, 0.3],
    ],
  ],
]);
assert(contains([0.2, 0.2]));
assert(!contains([0.5, 0.5]));
const custom = [
  [0.9, 0.8],
  [-0.7, 0.7],
  [-0.95, -0.85],
  [0.6, -0.6],
];
assert(validShape(custom));
assert(!validShape([custom[0], custom[2], custom[1], custom[3]]));
assert(
  !validShape([
    [1, 1],
    [0.5, 1],
    [1, 0.5],
  ]),
);
for (const shape of ["circle", "square", "diamond", "hexagon", custom]) {
  const config = { shape, zone: 750 },
    p = [50, 14];
  assert(zoneGap(p, p, config) < 0);
  assert(zoneGap([50.02, 14], p, config) > 0);
  if (shape !== "circle")
    for (const corner of zoneRing(p, config))
      assert(Math.abs(zoneGap(corner, p, config)) < 0.001);
}
for (const size of [1, 2, 3]) {
  const counts = [
    "Matching",
    "Measuring",
    "Radar",
    "Thermometer",
    "Photo",
    "Tentacle",
  ].map((cat) => {
    const k = book.findIndex((q) => q.cat === cat && q.level <= size);
    if (k < 0) return 0;
    return questionMenu({ history: [], size }, k, "item").match(
      /class="questionTile"/g,
    ).length;
  });
  assert.deepEqual(counts, [
    20,
    20,
    10,
    size + 1,
    [6, 14, 18][size - 1],
    4 * (size - 1),
  ]);
}
const country = enclosed(border("Česko", 2), 1);
assert(country.stops.length > 37000);
for (const rules of [true, false]) {
  const db = new Map();
  const ctx = {
    blockConcurrencyWhile: (f) => f(),
    storage: {
      get: (k) => structuredClone(db.get(k)),
      put: (k, v) => db.set(k, structuredClone(v)),
      setAlarm: () => {},
    },
  };
  let room = new Room(ctx);
  const env = {
    ROOM: {
      get: () => ({ fetch: (url, o) => room.fetch(new Request(url, o)) }),
      idFromName: (k) => k,
    },
  };
  const host = crypto.randomUUID(),
    guest = crypto.randomUUID();
  async function call(op, key, extra = {}) {
    const body = JSON.stringify({ code: "0123456789", op, key, ...extra });
    const response = await worker.fetch(
      new Request("https://example.org", {
        method: "POST",
        body,
        headers: { "Content-Length": Buffer.byteLength(body) },
      }),
      env,
    );
    return response.json();
  }
  const board = rules ? country : prague;
  const create = await call("create", host, {
    rules,
    name: "Host",
    stops: board.stops,
    polygons: board.polygons,
    shape: custom,
    zone: 750,
    size: 1,
  });
  assert(!create.error, create.error);
  assert(db.get("game").boardParts > 1);
  assert(!db.get("game").stops);
  room = new Room(ctx);
  const join = await call("join", guest, { name: "Guest" });
  assert.deepEqual(join.stops, board.stops);
  assert.deepEqual(join.polygons, board.polygons);
  assert.deepEqual(join.shape, custom);
  assert.equal(join.zone, 750);
  const sync = await call("sync", guest);
  assert(!sync.stops && !sync.polygons);
  assert.deepEqual(
    (await call("sync", guest, { board: true })).stops,
    board.stops,
  );
}
console.log(
  "Offline boundaries, zone geometry, question sizes and large room recovery passed",
);
