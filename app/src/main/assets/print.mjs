import { cards } from "./deck.mjs";
const marks = {
  "Wide pockets": "M-38 -32H38V19L0 40L-38 19Z M-28 -21H28 M0 -10V20 M-15 5H15",
  "Platform swap":
    "M-42 -16H38L18 -36 M38 -16L18 4 M42 16H-38L-18 36 M-38 16L-18 -4",
  "Second look":
    "M-47 0Q0 -58 47 0Q0 58 -47 0Z M-15 0A15 15 0 1 1 15 0A15 15 0 1 1 -15 0 M-22 -32L-27 -40 M0 -35V-45 M22 -32L27 -40",
  Transfer:
    "M-42 28V12Q-42 0 -30 0H30Q42 0 42 -12V-28 M-42 -32V-20Q-42 -10 -32 -10 M42 32V20Q42 10 32 10 M28 -20L42 -34L56 -20",
  "Signal hold":
    "M-20 -42H20V25H-20Z M0 25V41 M-14 41H14 M-8 -24A8 8 0 1 1 8 -24A8 8 0 1 1 -8 -24 M-8 7A8 8 0 1 1 8 7A8 8 0 1 1 -8 7",
  Detour:
    "M-32 35V-14Q-32 -30 -16 -30H16Q32 -30 32 -14V28 M15 12L32 30L49 12 M-44 35H-20",
  "Closed platform":
    "M-48 -16H48V12H-48Z M-36 12V34 M36 12V34 M-42 -16L-25 12 M-18 -16L-1 12 M6 -16L23 12 M30 -16L47 12 M-9 -32L9 -32",
  "Local service":
    "M-34 -25Q0 -44 34 -25V27H-34Z M-34 4H34 M-20 15H-16 M16 15H20 M-24 27L-34 40 M24 27L34 40 M0 -30V4 M-12 -43H12",
  "Long way round":
    "M-40 30H18A15 15 0 0 0 18 0H-18A15 15 0 0 1 -18 -30H40 M25 -43L40 -30L25 -17",
  "Rush hour":
    "M-38 -32H-12M-38 0H-20M-38 32H-12M15 -32A32 32 0 1 0 15 32A32 32 0 1 0 15 -32M15 -17V0L29 10",
};
export function art(name) {
  const value = ["+60", "+120", "+150", "+15×", "+45"][
    Object.keys(cards).indexOf(name)
  ];
  if (value) return '<div class="value">' + value + "<span>sec</span></div>";
  return (
    '<svg class="print" aria-hidden="true" viewBox="-120 -62 240 124"><g fill="currentColor"><circle r="60" opacity=".12"/><path d="M-90 -32l4 10 10 4-10 4-4 10-4-10-10-4 10-4ZM79 3l4 10 10 4-10 4-4 10-4-10-10-4 10-4Z"/></g><g stroke="currentColor" fill="none" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    marks[name] +
    '"/></g></svg>'
  );
}
