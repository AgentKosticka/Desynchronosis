import { names, times } from "./app/src/main/assets/pack.mjs";
let alarm;
import assert from "node:assert/strict";
import { Room } from "./worker.mjs";
import { book } from "./app/src/main/assets/book.mjs";
import { distance } from "./app/src/main/assets/geo.mjs";
const data = new Map();
const room = new Room({
  blockConcurrencyWhile: (f) => f(),
  storage: {
    get: async (k) => structuredClone(data.get(k)),
    put: async (k, v) => data.set(k, structuredClone(v)),
    setAlarm: async (time) => {
      alarm = time;
    },
    delete:async k=>data.delete(k),deleteAll: async () => data.clear(),
  },
});
const players = [crypto.randomUUID(), crypto.randomUUID()];
const request = async (me, op, extra = {}) => {
  const result = await room.fetch(
    new Request("https://room/", {
      method: "POST",
      body: JSON.stringify({ op, key: players[me], ...extra }),
    }),
  );
  return result.json();
};
const now = Date.now;
let t = now();
Date.now = () => t;
try {
  for (const size of [1, 2, 3]) {
    data.clear();
    const lobby = await request(0, "create", {
      rules: true,
      size,
      stops: [
        [50, 14, "A"],
        [50, 15, "B"],
        [51, 14, "C"],
      ],
      name: "First",
    });
    assert.equal(lobby.zone, size === 3 ? 800 : 400);
    await request(1, "join", { name: "Second" });
    const { round: h, until } = await request(0, "start");
    const g = 1 - h;
    await request(h, "lock", { b: 1 });
    t = until;
    const search = await request(g, "sync");
    assert.equal(search.phase, "Search");
    assert(!("target" in search));
    const game = data.get("game");
    game.hand = [names[18], times[0], times[1]];
    const cast = await request(h, "card", {
      card: names[18],
      word: "tramv",
      drop: times.slice(0, 2),
    });
    const challengeId = cast.active[0].id;
    assert(!JSON.stringify(await request(g, "sync")).includes("tramv"));
    assert((await request(g, "clear", { id: challengeId })).error);
    for (const guess of "bcdefgh")
      await request(g, "challenge", { id: challengeId, guess });
    assert.equal(alarm, t + 600000);
    t = alarm;
    await room.alarm();
    if (size === 1) assert.equal(data.get("game").active.length, 0);
    else await request(g, "challenge", { id: challengeId, guess: "tramv" });
    assert.equal(data.get("game").active.length, 0);
    data.get("game").hand = [names[0]];
    const image = "data:image/jpeg;base64,/9j/2Q==";
    const car = await request(h, "card", {
      card: names[0],
      price: 1000,
      photo: image,
    });
    assert.equal(
      (await request(g, "photo", { id: car.active[0].id })).photo,
      image,
    );
    assert(
      (
        await request(g, "challenge", {
          id: car.active[0].id,
          price: 200,
          photo: image,
        })
      ).error,
    );
    const cleared = await request(g, "challenge", {
      id: car.active[0].id,
      price: 2000,
      photo: "data:image/jpeg;base64,/9j/AA==",
    });
    assert.equal(cleared.active.length, 0);
    assert.equal(cleared.evidence.length, 2);
    const point = [0, 0];
    const pointAt = (m) => [((m / 6371000) * 180) / Math.PI, 0];
    assert.deepEqual(
      book.slice(40, 49).map((q) => q.meters),
      [400, 800, 1600, 5000, 8000, 16000, 40000, 80000, 160000],
    );
    assert.deepEqual(
      book.slice(50, 54).map((q) => q.meters),
      [800, 5000, 16000, 80000],
    );
    const { pending } = await request(g, "ask", { k: 50, point });
    assert(
      (await request(g, "arrive", { id: pending.id, point: pointAt(799.99) }))
        .error,
    );
    assert(
      (await request(g, "arrive", { id: pending.id, point: pointAt(800.01) }))
        .pending.due,
    );
    const result = await request(h, "answer", {
      id: pending.id,
      answer: "Hotter",
    });
    assert.equal(result.offer.length, 2);
    const photo = (await request(g, "ask", { k: 54, point })).pending;
    const payload = "data:image/jpeg;base64,/9j/2Q==";
    await request(h, "answer", {
      id: photo.id,
      answer: "Photo attached",
      photo: payload,
    });
    assert.equal((await request(g, "photo", { id: photo.id })).photo, payload);
    const next = await request(h, "keep", {
      id: result.deal,
      card: result.offer[0],
    });
    assert.equal(next.offer.length, 1);
    assert.equal(next.hand.length, 1);
    const check = await request(g, "sync");
    assert(!("offer" in check || "hand" in check || "target" in check));
    await request(0, "rest");
    t += 3600000;
    await request(0, "rest");
    const caught = await request(h, "caught");
    assert.equal(caught.phase, "Planning");
    assert(caught.scores[0].score <= 2400);
  }
} finally {
  Date.now = now;
}
console.log(
  "Room integration, metric thresholds, photo relay, reward queue and rest passed",
);
