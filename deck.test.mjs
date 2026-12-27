import assert from "node:assert/strict";
import { cards, play, take, allowed } from "./app/src/main/assets/deck.mjs";
let pile = take({ pile: [] }, 41);
for (const [card, [kind, desc, n]] of Object.entries(cards)) {
  assert.equal(pile.filter((c) => c === card).length, n);
  const state = {
    hand: [card],
    history: [
      { k: 1, b: 1 },
      { k: 1, b: 1 },
      { k: 1, b: 1 },
    ],
    next: 0,
    limit: 4,
    bonus: 0,
    offer: ["Transfer"],
    pile: [],
  };
  if (card === "Express") state.pending = {};
  if (["Transfer", "Rush hour"].includes(card)) state.hand.push("Express");
  assert.equal(play(state, card, 1000), undefined, card);
  if (kind === "Time") assert(state.bonus > 0);
  if (kind === "Curse") assert(state.next > 0 || !allowed(state, 1, 1));
  if (card === "Wide pockets") assert.equal(state.limit, 5);
  if (card === "Platform swap") assert.equal(state.hand.length, 2);
  if (card === "Transfer") assert.equal(state.hand.length, 1);
  if (card === "Second look") assert.equal(state.offer.length, 3);
}
console.log("All 15 card types passed");
