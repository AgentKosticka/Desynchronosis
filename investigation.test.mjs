import assert from "node:assert/strict";
import fs from "node:fs";
import { Room } from "./worker.mjs";
import { model, compatible } from "./app/src/main/assets/investigate.mjs";
import { distance } from "./app/src/main/assets/geo.mjs";
import { indexPlaces } from "./app/src/main/assets/places.mjs";
const read = (k) =>
  fs.readFileSync("app/src/main/assets/geo/" + k + ".json", "utf8");

// The phone's repeated lookups must agree with the room's one-off scan,
// including second place (uncertainty), co-located landmarks and exact ties.
const landmarks = JSON.parse(read("p10"));
const indexed = indexPlaces(landmarks);
for (const p of [[50.08, 14.43], [49.195, 16.608], landmarks[0], ...landmarks.slice(100, 110)]) {
  const [first, second] = landmarks
    .map((id) => ({ id, d: distance(p, id) }))
    .sort((a, b) => a.d - b.d);
  assert.deepEqual(indexed(p), {
    id: first.id,
    d: first.d,
    gap: (second.d - first.d) / 2,
  });
}
const tied = [[0, 1, "A"], [0, -1, "B"], [0, 1, "C"]];
const lookup = indexPlaces(tied);
for (const p of [[0, 0], [0, 1]]) {
  assert.equal(lookup(p).id, tied[0]);
  assert.equal(lookup(p).gap, 0);
}

const db = new Map();
let alarm;
const room = new Room(
  {
    blockConcurrencyWhile: (f) => f(),
    storage: {
      get: async (k) => structuredClone(db.get(k)),
      put: async (k, v) => db.set(k, structuredClone(v)),
      delete: async (k) => db.delete(k),
      setAlarm: async (v) => {
        alarm = v;
      },
    },
  },
  {
    ATLAS: {
      fetch: async (url) =>
        new Response(read(new URL(url).pathname.slice(1, -5))),
    },
  },
);
const fix = { lat: 50.08123456789, lng: 14.43123456789, accuracy: 4, turn: 0 };
const keys = [crypto.randomUUID(), crypto.randomUUID()];
async function req(n, op, extra = {}) {
  const r = await room.fetch(
    new Request("https://room/", {
      method: "POST",
      body: JSON.stringify({ op, key: keys[n], ...extra }),
    }),
  );
  const raw = await r.text();
  for (const value of [fix.lat, fix.lng, "privateFix"])
    assert(!raw.includes(String(value)), op);
  return JSON.parse(raw);
}
const orig = Date.now;
let now = orig();
Date.now = () => now;
try {
  const area = { center: [50.08, 14.43], radius: 3000 },
    stops = [
      [50.08, 14.42, "Alpha"],
      [50.07, 14.45, "Beta"],
      [50.09, 14.47, "Gamma"],
    ];
  await req(0, "create", { name: "One", size: 2, rules: true, area, stops });
  await req(1, "join", { name: "Two" });
  const { round: h, until } = await req(0, "start"),
    g = 1 - h;
  await req(h, "lock", { b: 1 });
  const watch = { watch: true, turn: 0 };
  assert.deepEqual(await req(h, "sync", watch), {
    active: true,
    search: false,
  });
  assert.equal((await req(g, "sync", watch)).active, false);
  now = until;
  assert.deepEqual(await req(h, "sync", watch), { active: true, search: true });
  assert.equal((await req(h, "sync", { watch: true, turn: 1 })).active, false);
  await req(0, "rest");
  assert.equal((await req(h, "sync", watch)).active, false);
  await req(0, "rest");
  const point = stops[0].slice(0, 2);
  assert((await req(g, "portrait", { image: "bad" })).error);
  const image = "data:image/jpeg;base64,/9j/2Q==";
  await req(g, "portrait", { image });
  const profile = await req(h, "sync", { revisions: [] });
  assert.equal(profile.images[g], image);
  assert.equal(
    (await req(h, "sync", { revisions: profile.revisions })).images[g],
    null,
  );
  await req(g, "portrait", { image: null });
  const removed = await req(h, "sync", { revisions: profile.revisions });
  assert.notEqual(removed.revisions[g], profile.revisions[g]);
  assert.equal(removed.images[g], null);
  assert((await req(h, "pin", { point })).error);
  await req(g, "pin", { point });
  assert.deepEqual((await req(h, "sync")).tracks, { [g]: [point] });
  await req(g, "sync", { fix });
  assert(!db.has("privateFix"));
  await req(h, "sync", { fix });
  assert.deepEqual(db.get("privateFix").point, [fix.lat, fix.lng]);
  for (const k of [2, 4, 5, 10, 15, 22, 40, 72]) {
    await req(h, "sync", { fix });
    const seeker = await req(g, "ask", { point, k });
    assert(!("staged" in seeker));
    assert.equal(seeker.pending.k, k);
    const hider = await req(h, "sync");
    const q = hider.pending,
      m = await model(q, { area, stops, zone: 400 }, (key) =>
        JSON.parse(read(key)),
      );
    const predicted = m.evaluate(k === 2 ? stops[1] : [fix.lat, fix.lng]);
    if (predicted.margin <= 9) {
      assert(!hider.staged);
      await req(h, "answer", { id: q.id, answer: predicted.answer });
      continue;
    }
    assert.equal(hider.staged.answer, predicted.answer);
    assert.equal(alarm, q.due);
    now = q.due - 1;
    assert((await req(g, "sync")).pending);
    now += 4000;
    await room.alarm();
    const result = await req(g, "sync");
    assert(!result.pending);
    const last = result.history.at(-1);
    assert.equal(last.automatic, true);
    assert.equal(last.answer, predicted.answer);
    assert.equal(last.late, false);
    assert(compatible(m, last, stops[1], 400) || k !== 2);
  }
  await req(h, "sync", { fix });
  const early = await req(g, "ask", { k: 40, point });
  await req(h, "answer", { id: early.pending.id, answer: "Yes" });
  assert.equal((await req(g, "sync")).history.at(-1).answer, "Yes");
  now += 90000;
  const late = await req(g, "ask", { k: 40, point });
  now = late.pending.due + 5000;
  assert((await req(g, "sync")).pending);
  await req(h, "caught");
  assert.deepEqual((await req(g, "sync")).tracks, {});
  assert.equal((await req(h, "sync", watch)).active, false);
  assert(!db.has("privateFix"));
  const boundary = await model({ k: 4, point }, { area, zone: 400 }, (key) =>
    JSON.parse(read(key)),
  );
  assert.equal(boundary.evaluate([50.075, 14.43]).answer, "Yes");
  assert.equal(boundary.evaluate([49.99, 14.1]).answer, "No");
  const radar = await model({ k: 40, point, meters: 400 }, {}, null);
  assert(!compatible(radar, { answer: "Yes" }, [50.1, 14.42], 400));
  assert(compatible(radar, { answer: "Yes" }, [50.085, 14.42], 400));
  console.log(
    "Private GPS, early send, unattended deadline, stale fix fallback, map exclusions and rotation passed",
  );
} finally {
  Date.now = orig;
}
