import { book } from "./book.mjs";

// All paths use the same 24-unit grid so the small menu tiles and large clues match.
const paths = {
  Matching: "M8 3a5 5 0 0 0-5 5c0 3 5 9 5 9s5-6 5-9a5 5 0 0 0-5-5ZM8 7v2M15 10a4 4 0 1 1 6 4l-4 5-3-4M3 21h18",
  Measuring: "M12 2v20M2 12h20M9 5l3-3 3 3M5 9l-3 3 3 3M19 9l3 3-3 3M9 19l3 3 3-3",
  Radar: "M21 12a9 9 0 1 1-9-9M17 12a5 5 0 1 1-5-5M12 12l8-9M11 12h2",
  Thermometer: "M10 4a3 3 0 0 0-6 0v9a5 5 0 1 0 6 0ZM7 8v9M14 5h6M14 9h3M14 13h6",
  Tentacle: "M4 20C19 19 9 4 18 5c5 1 0 7-1 3M4 16c10 0 3-13 13-14M10 19l2 2m1-5 2 1m0-5 3 1",
  Photo: "M3 7h4l2-3h6l2 3h4v13H3ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z",
  plane: "M3 9l1-2 4 1 5-2-5-4 3-1 7 3 2-1q3-1 2 2L8 12H5ZM3 21h18M15 21V15h5v6M14 15h7",
  train: "M5 16V6q0-3 3-3h8q3 0 3 3v10q0 2-2 2H7q-2 0-2-2ZM5 11h14M12 3v8M8 14.5h1M15 14.5h1M8 18l-3 3M16 18l3 3",
  letters: "M2 14l4-10 4 10M4 10h4M14 14V4h4a2.5 2.5 0 0 1 0 5h-4 5a2.5 2.5 0 0 1 0 5ZM3 20h18M3 18v4M21 18v4",
  road: "M8 3L3 21M16 3l5 18M12 4v2M12 10v3M12 17v4",
  region: "M3 5l6-2 4 3 5-3 3 5-3 4H13v6l-4 3-6-4 2-6Z",
  mountain: "M2 20L11 4l5 9 2-4 5 11ZM7 11l3 2 3-3 2 1",
  island: "M3 18q9-7 18 0M2 21h20M13 14Q13 7 9 5M3 8q1-6 6-3 5-5 9 0M6 11l3-6 7 4",
  tree: "M12 2l7 9h-3l5 6H3l5-6H5ZM12 17v5M7 22h10",
  wheel: "M12 2a8 8 0 1 0 0 16 8 8 0 1 0 0-16ZM12 2v8M4 10h16M6.4 4.4l11.2 11.2M6.4 15.6L17.6 4.4M6 22l6-12 6 12",
  paw: "M8 13q4-6 8 0l3 4q1 6-7 3-8 3-7-3ZM4 8v2M9 4v3M15 4v3M20 8v2",
  fish: "M3 12q6-10 14-2l5-3v10l-5-3Q9 22 3 12ZM9 11v2M12 7l2-4M13 17l2 3",
  golf: "M9 16V3l11 4-11 4M5 14q-7 4 1 6t14-1q5-4-4-5M16 17h1",
  museum: "M2 9l10-6 10 6ZM5 12v6M10 12v6M14 12v6M19 12v6M2 21h20",
  movie: "M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18ZM12 21h10M11 7h2M11 17h2M6 12h2M16 12h2",
  hospital: "M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z",
  library: "M3 19V5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1ZM12 6v14",
  flag: "M5 22V4q4-3 8 0t8 0v10q-4 3-8 0t-8 0",
  speed: "M3 6h10q4 0 8 8 1 3-4 3H4M14 7l2 5h4M8 10H2M6 13H1M5 21h15",
  station: "M2 8l10-5 10 5M4 10v11h16V10M8 21v-6h8v6M12 8v3l2 1",
  border: "M3 3v18M21 3v18M12 2v3M12 10v4M12 19v3M3 7l6 2M21 17l-6-2",
  sea: "M3 13q2 3 5 0 3 3 7 0 3 3 6 0M3 18q2 3 5 0 3 3 7 0 3 3 6 0M12 3v6M9 6l3 3 3-3",
  water: "M12 2S5 10 5 14a7 7 0 1 0 14 0C19 10 12 2 12 2ZM9 14q0 3 3 3",
  coast: "M3 3h15Q9 6 13 10t-4 6q-4 1-5 5M16 15h5M12 20h9",
  building: "M5 21V3h14v18M3 21h18M9 7h1M14 7h1M9 11h1M14 11h1M10 21v-6h4v6",
  width: "M3 3v18M21 3v18M6 12h12M9 8l-3 4 3 4M15 8l3 4-3 4",
  tower: "M12 2v5M9 7h6l2 5H7ZM10 12L8 21M14 12l2 9M6 21h12",
  person: "M12 3a4 4 0 1 0 0 8 4 4 0 1 0 0-8ZM4 21q0-7 8-7t8 7Z",
  sky: "M6 18a4 4 0 1 1 0-8 6 6 0 0 1 12 1 3.5 3.5 0 1 1 0 7Z",
  highrise: "M2 21h20M4 21V11h6V4h9v17M10 11v10M14 8h1M14 12h1M14 16h1",
  trail: "M4 18v-6h6V5h10M3 18h3v3H3ZM18 3h4v4h-4",
  houses: "M2 12l6-6 6 6v9H2ZM12 7l4-4 6 6v10h-5M6 20v-5h4v5",
  food: "M4 3v6q0 3 4 3t4-3V3M8 3v18M19 21V3q-4 4-4 11h4",
  shop: "M2 4h3l3 12h11l3-9H6M9 20h1M17 20h1",
  church: "M12 2v6M9 4h6M3 21h18M5 21V13l7-5 7 5v8M10 21v-5h4v5",
  platform: "M3 21V4h16l3 4H4M4 17h17M8 21h2M14 21h2M20 21h1M12 9v4h7V9",
  metro: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20ZM7 16V8l5 6 5-6v8",
  expand: "M9 4H4v5M15 4h5v5M20 15v5h-5M9 20H4v-5",
  close: "M5 5l14 14M19 5L5 19",
  fit: "M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0ZM2 12h5M17 12h5M12 2v5M12 17v5",
  pins: "M12 22S4 14 4 9a8 8 0 0 1 16 0c0 5-8 13-8 13ZM9 9a3 3 0 1 0 6 0 3 3 0 1 0-6 0Z",
  hidePins: "M3 3l18 18M9 2a8 8 0 0 1 11 7q0 2-2 5M15 18l-3 4S4 14 4 9V7",
  curse: "M7 14V11Q4 10 5 6Q6 2 12 2t7 4q1 4-2 5v3H7ZM9 8h1M14 8h1M4 17l16 5M4 22l16-5",
};

const subjects = [
  // Matching
  "plane", "train", "letters", "road", "region", "region", "region", "region",
  "mountain", "island", "tree", "wheel", "paw", "fish", "golf", "museum",
  "movie", "hospital", "library", "flag",
  // Measuring
  "plane", "speed", "station", "border", "region", "region", "sea", "water",
  "coast", "mountain", "tree", "wheel", "paw", "fish", "golf", "museum",
  "movie", "hospital", "library", "flag",
];
const photos = [
  "building", "width", "tree", "tower", "person", "sky", "highrise", "trail",
  "houses", "food", "tree", "shop", "church", "platform", "trail", "mountain",
  "water", "houses",
];
const tentacles = [
  "museum", "library", "movie", "hospital", "metro", "paw", "fish", "wheel",
];

export function icon(name) {
  return `<svg aria-hidden="true" class="picto" viewBox="0 0 24 24"><path d="${paths[name]}"/></svg>`;
}

export function questionSymbol(k) {
  const q = book[k];
  if (q.cat === "Radar") return `<b>${q.meters ? q.title : "?"}</b>`;
  if (q.cat === "Thermometer") return icon(q.cat) + `<b>${q.title}</b>`;
  if (q.cat === "Tentacle") return icon(tentacles[k - 72]);
  const name = subjects[k] ?? photos[k - 54];
  const index = name === "region" || k === 62 || k === 71 ? q.title[0] : "";
  return icon(name) + (index ? `<i>${index}</i>` : "");
}
