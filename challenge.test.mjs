import assert from "node:assert/strict";
import { setup, action, advance, view } from "./rule-room.mjs";
import { names, times } from "./app/src/main/assets/pack.mjs";
import { deadline } from "./challenges.mjs";
let s,
  t = 1e7;
function game(size = 1) {
  s = {
    pile: [],
    players: [{ name: "a" }, { name: "b" }],
    round: 0,
    feed: [],
    history: [],
    scores: [],
    phase: "Search",
    start: t,
  };
  setup(s, { size }, t);
}
function run(me, op, data = {}) {
  const x = structuredClone(s);
  advance(x, t);
  action(x, { op, ...data }, me, t);
  s = x;
}
function cast(n, extra = {}, drops = []) {
  s.hand = [names[n], ...drops];
  run(0, "card", { card: names[n], drop: drops, ...extra });
}
const act = (data = {}) => run(1, "challenge", { id: s.active[0].id, ...data });
const ask = (k = 40, extra = {}) =>
  run(1, "ask", { k, point: [50, 14], ...extra });
const answer = () => run(0, "answer", { answer: "Yes", id: s.pending.id });
const skip = () => run(0, "skip", { id: s.deal });
const random = Math.random;
try {
  game();
  cast(18, { word: "trams" }, times.slice(0, 2));
  assert(!JSON.stringify(view(s, 1, t, true)).includes("trams"));
  assert.throws(() => run(1, "clear", { id: s.active[0].id }));
  assert.throws(() => ask());
  assert.throws(() => cast(7, {}, [times[0]]));
  act({ guess: "a" });
  assert.equal(view(s, 1, t, false).active[0].pattern, "_ _ a _ _");
  assert.throws(() => act({ guess: "a" }));
  act({ guess: "trams" });
  assert.equal(s.active.length, 0);
  cast(18, { word: "trams" }, times.slice(0, 2));
  for (const guess of "bcdefgh") act({ guess });
  assert.throws(() => act({ guess: "trams" }));
  assert.equal(deadline(s), t + 600000);
  t += 600000;
  advance(s, t);
  assert.equal(s.active.length, 0);
  game();
  Math.random = () => 0;
  cast(6, {}, times.slice(0, 2));
  act({ door: "Station" });
  assert.throws(() => act({ door: " station " }));
  act({ door: "Different" });
  run(0, "rest");
  t += 1234567;
  run(0, "rest");
  assert.throws(() => act({ door: "station" }));
  t += 300000;
  Math.random = () => 0.99;
  act({ door: "Station" });
  assert.match(s.active[0].result, /enter/);
  t += 1500000;
  advance(s, t);
  assert.equal(s.active.length, 0);
  game();
  cast(17);
  assert.equal(s.active.length, 0);
  Math.random = () => 0;
  cast(17);
  act({ roll: 0 });
  assert.equal(s.active[0].steps, 1);
  assert.throws(() => act({ roll: 0 }));
  game();
  cast(7, {}, [times[0]]);
  assert.throws(() => ask(0));
  assert.throws(() => cast(1));
  run(1, "pin", { point: [50, 14] });
  cast(1, { pin: t, inRange: true });
  assert.throws(() => ask());
  ask(40, { bridge: true });
  answer();
  skip();
  assert(!s.active.some((a) => a.card === names[1]));
  game();
  cast(22, {}, [times[0]]);
  for (let k = 40; k < 44; k++) {
    ask(k);
    answer();
    assert.equal(s.offer.length, k === 43 ? 2 : 3);
    skip();
  }
  game();
  cast(12);
  act({ physical: true });
  ask();
  answer();
  assert.equal(s.offer.length, 0);
  game();
  cast(21, {}, times.slice(0, 2));
  assert.throws(() => ask());
  assert.throws(() => ask(1, { outside: true, moving: true }));
  ask(40, { outside: true });
  game();
  s.hand = [names[23]];
  run(0, "prepare", { n: 23 });
  assert.throws(() => cast(23, { grid: "1".repeat(144) }));
  cast(23, { grid: "0".repeat(144) });
  assert.throws(() => act({ path: [0, 143] }));
  act({
    path: [
      ...Array.from({ length: 12 }, (_, i) => i),
      ...Array.from({ length: 11 }, (_, i) => 23 + i * 12),
    ],
  });
  assert.equal(s.active.length, 0);
  game();
  s.hand = [names[8]];
  run(0, "prepare", { n: 8 });
  t += 4000;
  cast(8);
  act({ task: "start" });
  assert.throws(() => act({ physical: true }));
  t += 4000;
  act({ physical: true });
  game();
  s.hand = [names[14]];
  run(0, "prepare", { n: 14 });
  assert.throws(() => cast(14));
  t += 5000;
  cast(14);
  act({ task: "layer" });
  assert.throws(() => act());
  t += 5000;
  act();
  game();
  run(1, "pin", { point: [50, 14] });
  const point = [50.001, 14];
  cast(11, { pin: t, physical: true, destination: point, farther: true });
  assert.throws(() => act({ task: "arrive", point: [51, 14] }));
  act({ task: "arrive", point });
  for (let i = 0; i < 3; i++) act({ task: "photo", point, photo: "pic" + i });
  assert.throws(() => act({ physical: true, point }));
  t += 300000;
  act({ physical: true, point });
  game();
  cast(19);
  assert.throws(() => act({ physical: true, result: 4, travelled: true }));
  act({ physical: true, result: 5, travelled: true });
} finally {
  Math.random = random;
}
console.log(
  "Challenge enforcement, timing, dice, physical evidence, routing and secret isolation passed",
);
