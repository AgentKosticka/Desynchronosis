export const cards = {
  "Spare minute": ["Time", "Bank 60 seconds.", 5],
  "Night fare": ["Time", "Bank 120 seconds after three clues.", 3],
  "Last seat": ["Time", "Bank 150 seconds if this is your only card.", 2],
  "Compound fare": [
    "Time",
    "Bank 15 seconds per answered question, up to 180.",
    3,
  ],
  Express: ["Time", "Answer a pending request now for 45 bonus seconds.", 4],
  "Wide pockets": ["Power", "Increase hand capacity by one, up to six.", 2],
  "Platform swap": [
    "Power",
    "Draw two directly into your hand. Needs one free slot.",
    3,
  ],
  "Second look": [
    "Power",
    "Replace the current offer with three new choices.",
    2,
  ],
  Transfer: [
    "Power",
    "Trade the rest of your hand for the same number of fresh cards.",
    2,
  ],
  "Signal hold": ["Curse", "Add 60 seconds to the next question cooldown.", 3],
  Detour: [
    "Curse",
    "Block the last question type until a different one is asked.",
    3,
  ],
  "Closed platform": [
    "Curse",
    "Force the next question to come from a different stop.",
    3,
  ],
  "Local service": [
    "Curse",
    "The next request must be a name parity check.",
    2,
  ],
  "Long way round": ["Curse", "The next request must be hotter / colder.", 2],
  "Rush hour": [
    "Curse",
    "Discard another card to add 150 seconds of cooldown.",
    2,
  ],
};
export function take(s, count) {
  const result = [];
  while (result.length < count) {
    if (!s.pile.length)
      s.pile = Object.keys(cards).flatMap((c) => Array(cards[c][2]).fill(c));
    result.push(s.pile.splice(Math.floor(Math.random() * s.pile.length), 1)[0]);
  }
  return result;
}
export function play(s, c, now) {
  const err = "Check card conditions";
  if (!Object.hasOwn(cards, c) || !s.hand.includes(c)) return err;
  const n = s.history.length;
  if (s.pending && c !== "Express")
    return "Only Express can be played during a request";
  if (cards[c][0] === "Curse" && s.rule)
    return "A restriction is already active";
  s.hand.splice(s.hand.indexOf(c), 1);
  switch (c) {
    case "Spare minute":
      s.bonus += 60;
      break;
    case "Night fare":
      if (n < 3) return err;
      s.bonus += 120;
      break;
    case "Last seat":
      if (s.hand.length) return err;
      s.bonus += 150;
      break;
    case "Compound fare":
      if (!n) return err;
      s.bonus += Math.min(n * 15, 180);
      break;
    case "Express":
      if (!s.pending) return err;
      s.bonus += 45;
      break;
    case "Wide pockets":
      if (s.limit >= 6) return err;
      s.limit++;
      break;
    case "Platform swap":
      if (s.hand.length + 2 > s.limit) return err;
      s.hand.push(...take(s, 2));
      break;
    case "Second look":
      if (!s.offer.length) return err;
      s.offer = take(s, 3);
      break;
    case "Transfer":
      if (!s.hand.length) return err;
      s.hand = take(s, s.hand.length);
      break;
    case "Signal hold":
      s.next = Math.max(now, s.next) + 60000;
      break;
    case "Rush hour":
      if (!s.hand.length) return err;
      s.hand.pop();
      s.next = Math.max(now, s.next) + 150000;
      break;
    default:
      if (!n) return err;
      s.rule = c;
  }
}
export function allowed(s, k, b) {
  const last = s.history.at(-1);
  switch (s.rule) {
    case "Closed platform":
      return b !== last.b;
    case "Detour":
      return k !== last.k;
    case "Local service":
      return k === 3;
    case "Long way round":
      return k === 0;
    default:
      return true;
  }
}
