import { curses } from "./book.mjs";
export const powers = [
  "Veto",
  "Randomize",
  "Discard 1, draw 2",
  "Discard 2, draw 3",
  "Expand",
  "Duplicate",
  "Move",
];
export const times = [5, 10, 15, 20, 30].map((n) => "Time bonus " + n);
export const names = Object.keys(curses);
export const counts = Object.fromEntries(
  [...times, ...powers, ...names].map((c, i) => [
    c,
    [25, 15, 10, 3, 2, 4, 4, 4, 4, 2, 2, 1][i] ?? 1,
  ]),
);
export const pack = Object.keys(counts).flatMap((c) =>
  Array(counts[c]).fill(c),
);
export const face = (c) =>
  times.includes(c)
    ? "time_bonus_" + c.split(" ")[2]
    : "powerup_" +
      [
        "veto_question",
        "randomize_question",
        "discard_1_draw_2",
        "discard_2_draw_3",
        "draw_1_expand_1",
        "duplicate_another_card",
        "move",
      ][powers.indexOf(c)];
export function bonus(hand, size) {
  const values = hand
    .filter((c) => times.includes(c))
    .map((c) => Number(c.split(" ")[2]) * [0.4, 0.6, 1][size - 1]);
  return (
    values.reduce((a, b) => a + b, 0) +
    Math.max(0, ...values) * hand.filter((c) => c === "Duplicate").length
  );
}
export function curse(c, size, zone) {
  const n = names.indexOf(c),
    i = size - 1,
    m = [20, 40, 60][i],
    b = [30, 45, 60][i],
    z = zone ?? [400, 400, 800][i];
  const [cost, effect, block = "none", drop = 0] = [
    [
      "Photograph a car",
      "Seekers must photograph a more expensive car before asking.",
      "questions",
    ],
    [
      "Seekers at least " + [1.6, 8, 48][i] + " km away",
      "Ask the next question under a bridge.",
    ],
    [
      "Discard your hand",
      "Ban three questions from three different categories for the run.",
    ],
    [
      "Seekers within 300 m of water",
      "Acquire 2 L per seeker before asking. Carry it for the run or add " +
        [30, 30, 60][i] +
        " min.",
      "questions",
    ],
    [
      "Photograph a wild animal",
      "Seekers must photograph the same category of wild animal before asking.",
      "questions",
    ],
    [
      "Discard two cards before end game",
      "Acquire an egg before asking. If it cracks or any team member is abandoned, add " +
        b +
        " min.",
      "questions",
      2,
    ],
    [
      "Discard two cards",
      "For " +
        [30, 60, 180][i] +
        " min roll two dice before entering a doorway. Below 7, wait " +
        [5, 10, 15][i] +
        " min before retrying.",
      "none",
      2,
    ],
    [
      "Discard a time bonus",
      "Disable a random category. Roll again after each question.",
      "none",
      1,
    ],
    [
      "Film a bird",
      "Film continuously up to " +
        [5, 10, 15][i] +
        " min. Seekers must match the duration before asking.",
      "questions",
    ],
    [
      "Seekers outside",
      "Send a level, unzoomed Street View scene within 150 m with a built structure. Seekers must find and photograph it without internet research before transit or questions.",
      "both",
    ],
    [
      "Spell “ransom note” with printed cutouts",
      "Next question must use at least five words assembled from printed cutouts.",
    ],
    [
      "Seekers off transit. Destination farther from hider",
      "Pick a public destination within " +
        z +
        " m of seekers. Stay " +
        [5, 5, 10][i] +
        " min, send three photos and bring a souvenir. Loss adds " +
        b +
        " min.",
      "questions",
    ],
    [
      "Next question free",
      "Seekers must enter or buy something advertised in public at least 30 m from the place or product.",
      "questions",
    ],
    [
      "Seekers heading away",
      "Get off at the next station if another service stops within " +
        [30, 30, 60][i] +
        " min.",
    ],
    [
      "Build a rock tower",
      "Match the highest stable stack before asking. Hold each layer five seconds and disperse the rocks afterward.",
      "questions",
    ],
    [
      "At a restaurant serving foreign cuisine",
      "Seekers visit a restaurant serving food from an equally distant or more distant country.",
      "questions",
    ],
    [
      "Discard a power-up before end game",
      "Each seeker attaches a lemon to clothing or skin before asking. Loss of contact adds " +
        b +
        " min.",
      "questions",
      1,
    ],
    [
      "Roll a die. Even cancels",
      "For " +
        m +
        " min roll a die before walking and take only that many steps.",
    ],
    [
      "Discard two cards",
      "Win five-letter hangman before transit or questions. Seven errors lose. Retry after 10 min. Clear 10 min after " +
        (i + 1) +
        " losses. Respond within 30 seconds.",
      "both",
      2,
    ],
    [
      "Roll a die. 5 or 6 cancels",
      "Roll a die unaided for 30 m onto 5 or 6 before asking. Accidental contact adds " +
        [10, 20, 30][i] +
        " min.",
      "questions",
    ],
    [
      "Discard a card",
      "For " +
        m +
        " min only turn right. Reverse if no forward or right path for 300 m.",
      "none",
      1,
    ],
    [
      "Discard two cards",
      "No questions on transit or inside stations for the rest of the run.",
      "none",
      2,
    ],
    [
      "Discard a card",
      "Draw one extra card, with unchanged keep count, on the next three questions.",
      "none",
      1,
    ],
    [
      "Draw a solvable maze without research",
      "Spend up to " +
        [10, 20, 30][i] +
        " min drawing. Send a photo. Seekers must solve it before asking.",
      "questions",
    ],
  ][n];
  return { cost, effect, block, drop, n };
}
