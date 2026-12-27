globalThis.window = {};
const { panel } = await import("./app/src/main/assets/play.mjs");
import assert from "node:assert/strict";
import { setup, advance, action, view, elapsed } from "./rule-room.mjs";
import {
  pack,
  bonus,
  times,
  names,
  curse,
} from "./app/src/main/assets/pack.mjs";
import { book } from "./app/src/main/assets/book.mjs";
assert.equal(pack.length, 100);
assert.equal(book.length, 80);
assert.equal(bonus([...times, "Duplicate"], 3), 110);
for (const size of [1, 2, 3]) {
  const s = {
    stops: [
      [50, 14, "A"],
      [51, 15, "B"],
    ],
    players: [{ name: "a" }, { name: "b" }],
    round: 0,
    feed: [],
    history: [],
    scores: [],
    phase: "Lobby",
  };
  setup(s, { size }, 0);
  action(s, { op: "start" }, 0, 0);
  const h = s.round,
    g = 1 - h,
    t = s.until;
  assert.equal(t, [30, 60, 180][size - 1] * 60000);
  action(s, { op: "lock", b: 0 }, h, 100);
  advance(s, t);
  assert.equal(s.phase, "Search");
  const point = [50, 14];
  for (const [k, q] of book.entries()) {
    const ask = { op: "ask", point, k, meters: 123, moving: true };
    if (q.level > size) {
      assert.throws(() => action(s, ask, g, t));
      continue;
    }
    const sample = structuredClone(s);
    action(sample, ask, g, t);
    const id = sample.pending.id;
    assert.throws(() => action(sample, ask, g, t));
    if (q.cat === "Thermometer") {
      assert.throws(() => action(sample, { op: "arrive", point, id }, g, t));
      action(sample, { op: "arrive", point: [51, 14], id }, g, t);
    }
    assert.equal(
      sample.pending.due - t,
      (q.cat === "Photo" ? (size === 3 ? 20 : 10) : 5) * 60000,
    );
    const answer = {
      Thermometer: "Hotter",
      Matching: "Yes",
      Measuring: "Further",
      Photo: "I cannot answer the question",
      Radar: "No",
      Tentacle: "Out of reach",
    }[q.cat];
    action(sample, { op: "answer", id, answer }, h, t + 2000);
    assert.equal(sample.offer.length, q.draw);
    assert.equal(sample.keep, q.keep);
    const publicView = view(sample, g, t, false);
    for (const key of ["target", "hand", "offer", "rewards", "pile"])
      assert(!(key in publicView));
    for (let i = 0; i < q.keep; i++)
      action(
        sample,
        { op: "keep", id: sample.deal, card: sample.offer[0] },
        h,
        t + 3000,
      );
    assert.equal(sample.hand.length, q.keep);
    assert.equal(sample.offer.length, 0);
  }
  for (let i = 1; i <= 3; i++) {
    action(s, { op: "ask", k: 40, point }, g, t);
    action(s, { op: "answer", id: s.pending.id, answer: "No" }, h, t);
    assert.equal(s.rewards[0].times, i);
    for (let j = 0; j < i; j++) {
      assert.equal(s.offer.length, 2);
      action(s, { op: "skip", id: s.deal }, h, t);
    }
  }
  action(s, { op: "ask", k: 40, point }, g, t);
  assert.equal(elapsed(s, t + 340000), 300000);
  action(s, { op: "answer", id: s.pending.id, answer: "Yes" }, h, t + 340000);
  assert.equal(s.offer.length, 0);
  assert.equal(elapsed(s, t + 350000), 310000);
  for (const c of names) {
    const copy = structuredClone(s);
    const { drop, n } = curse(c, size);
    const extra = Array(drop).fill(n === 16 ? "Move" : times[0]);
    copy.hand = [c, ...extra];
    const now = t + 350000;
    if ([8, 14, 23].includes(n))
      action(copy, { op: "prepare", n }, h, now - 6000);
    copy.pin = { point, at: now };
    action(
      copy,
      {
        op: "card",
        card: c,
        physical: true,
        drop: extra,
        ban: [0, 20, 40],
        word: "train",
        inRange: true,
        pin: now,
        farther: true,
        destination: [50.001, 14],
        grid: "0".repeat(144),
        price: 4000,
        animal: "bird",
        photo: [0, 4, 9, 10].includes(n)
          ? "data:image/jpeg;base64,/9j/2Q=="
          : undefined,
      },
      h,
      t + 350000,
    );
    assert.equal(copy.hand.length, 0);
    for (const me of [g, h]) {
      const room = view(copy, me, now, true);
      const html = panel(room, "Map", room.stops);
      assert(!html.includes("undefined"));
      if (me === g && copy.active.some((a) => a.block !== "none"))
        assert(!html.includes("rules:ask"));
      if (me === g && n === 18) assert(!html.includes("train</"));
    }
  }
  s.hand = [times[0], "Duplicate"];
  action(s, { op: "caught" }, h, t + 350000);
  assert.equal(s.scores[0].score, 310 + 120 * [2, 3, 5][size - 1]);
  assert.equal(s.phase, "Planning");
}
console.log(
  "All 80 questions, size gates, batches, timers, casting and score checks passed",
);
