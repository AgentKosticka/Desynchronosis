import assert from "node:assert/strict";
const code = crypto.randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase(),
  h = crypto.randomUUID(),
  s = crypto.randomUUID();
const call = async (key, op, extra = {}) => {
  const r = await fetch(
    "https://switchyard-transit-7df2.bosejyolak.workers.dev",
    { method: "POST", body: JSON.stringify({ code, key, op, ...extra }) },
  );
  console.log(op, r.status);
  if (!r.ok) throw Error((await r.text()).slice(0, 350));
  const v = await r.json();
  if (key === s && v.round === 0)
    assert(
      !(
        "target" in v ||
        "hand" in v ||
        "pile" in v ||
        "offer" in v ||
        JSON.stringify(v).includes(h)
      ),
    );
  if (v.error) throw Error(v.error);
  return v;
};
await call(h, "create", {
  name: "A",
  stops: [
    [51, 0, "One"],
    [51.01, 0, "Two"],
    [51.02, 0, "Three"],
  ],
});
await call(s, "join", { name: "B" });
await call(h, "start");
await call(h, "lock", { b: 2 });
let q = await call(s, "ask", { k: 0, a: 0, b: 1 });
assert(!q.pending.answer);
await assert.rejects(call(s, "answer", { id: q.pending.id }));
console.log("private and pending");
await new Promise((r) => setTimeout(r, 61000));
assert.equal((await call(s, "sync")).history[0].answer, "Hotter");
const hand = await call(h, "sync");
assert.equal(hand.offer.length, 3);
assert.equal((await call(h, "keep", { card: hand.offer[0] })).hand.length, 3);
await call(h, "caught");
await call(s, "lock", { b: 0 });
q = await call(h, "ask", { k: 1, b: 2 });
assert.equal(
  (await call(s, "answer", { id: q.pending.id })).history[0].answer,
  "No",
);
assert.equal((await call(s, "caught")).phase, "Finished");
console.log("timeout, rotation, manual release and finish passed");
