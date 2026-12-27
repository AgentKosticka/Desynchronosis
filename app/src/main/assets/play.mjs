import { ask, choose } from "./dialogs.mjs";
import { supported } from "./investigate.mjs";
import {
  prepPanel,
  timers,
  challengePanel,
  controls,
  castCard,
} from "./challenge-ui.mjs";
import { book, curses } from "./book.mjs";
import manual from "./manual.mjs";
import { times, powers, names, bonus, counts, curse, face } from "./pack.mjs";
import { distance } from "./geo.mjs";
const $ = (id) => document.getElementById(id);
const esc = (x) =>
  String(x)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const button = (op, label, v = "") =>
  '<button data-do="rules:' +
  op +
  '" data-value="' +
  v +
  '">' +
  esc(label) +
  "</button>";
const metric = (m) =>
  m >= 1000
    ? Number((m / 1000).toFixed(3)) + " km"
    : Number(m.toFixed(3)) + " m";
const categories = [
  "Matching",
  "Measuring",
  "Thermometer",
  "Radar",
  "Tentacle",
  "Photo",
];
let selected = "Matching",
  current = 0;
const clock = (t) =>
  [Math.floor(t / 3600), Math.floor(t / 60) % 60, t % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
export function time(s, now) {
  now = s.rest || now;
  timers(now);
  const q = s.pending;
  const elapsed =
    s.elapsed +
    (s.phase === "Search"
      ? Math.max(0, Math.min(now, q?.due ?? Infinity) - s.start)
      : 0);
  $("clock").textContent = ["Planning", "Travel"].includes(s.phase)
    ? clock(Math.max(0, Math.ceil((s.until - now) / 1000)))
    : s.phase === "Search"
      ? clock(Math.floor(elapsed / 1000))
      : "";
  $("request").dataset.value = q ? book[q.k].cat : "";
  $("request").textContent = q
    ? book[q.k].cat +
      " • " +
      book[q.k].title +
      " • " +
      (!q.due
        ? "Travelling"
        : q.due <= now
          ? "Clock paused · no reward"
          : clock(Math.ceil((q.due - now) / 1000)))
    : "";
}
function library() {
  return (
    "<details><summary>Rulebook · 26 chapters</summary>" +
    Object.entries(manual)
      .map(
        ([title, paras]) =>
          "<details><summary>" +
          esc(title) +
          "</summary>" +
          paras.map((p) => "<p>" + esc(p) + "</p>").join("") +
          "</details>",
      )
      .join("") +
    "</details>"
  );
}
const symbols = {
  Matching:
    "M8 3a5 5 0 0 0-5 5c0 3 5 9 5 9s5-6 5-9a5 5 0 0 0-5-5ZM8 7v2M15 10a4 4 0 1 1 6 4l-4 5-3-4M3 21h18",
  Measuring:
    "M12 2v20M2 12h20M9 5l3-3 3 3M5 9l-3 3 3 3M19 9l3 3-3 3M9 19l3 3 3-3",
  Radar: "M21 12a9 9 0 1 1-9-9M17 12a5 5 0 1 1-5-5M12 12l8-9M11 12h2",
  Thermometer: "M9 14V5a3 3 0 0 1 6 0v9a5 5 0 1 1-6 0ZM12 9v9M18 5h3M18 9h2",
  Tentacle:
    "M4 20C19 19 9 4 18 5c5 1 0 7-1 3M4 16c10 0 3-13 13-14M10 19l2 2m1-5 2 1m0-5 2 1",
  Photo: "M2 7h5l2-3h6l2 3h5v13H2ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z",
};
export function categoriesPanel(size, chosen) {
  return (
    '<div class="families">' +
    Object.entries(symbols)
      .filter(([c]) => c !== "Tentacle" || size > 1)
      .map(([c, path]) => {
        const q = book.find((x) => x.cat === c);
        return (
          '<button data-do="rules:category" data-value="' +
          c +
          '" aria-pressed="' +
          (c === chosen) +
          '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="' +
          path +
          '"/></svg><span>' +
          c +
          "<small>Draw " +
          q.draw +
          " · Keep " +
          q.keep +
          "</small></span></button>"
        );
      })
      .join("") +
    "</div>"
  );
}
function question(s) {
  if (s.size === 1 && selected === "Tentacle") selected = "Matching";
  const items = book
    .map((item, k) => ({ ...item, k }))
    .filter((x) => x.level <= s.size && x.cat === selected);
  if (!items.some((x) => x.k === current)) current = items[0].k;
  const q = book[current],
    times = s.history.filter((x) => x.k === current).length + 1;
  const disabled =
    s.disabled === selected ||
    s.banned?.includes(current) ||
    (s.urban && current === 1);
  return (
    "<h2>Investigation book</h2>" +
    categoriesPanel(s.size, selected) +
    '<label for="item">Choose a question</label><select id="item">' +
    items
      .map(
        (x) =>
          '<option value="' +
          x.k +
          '" ' +
          (x.k === current ? "selected" : "") +
          ">" +
          esc(x.title) +
          " · " +
          s.history.filter((y) => y.k === x.k).length +
          " used</option>",
      )
      .join("") +
    "</select>" +
    "<p>" +
    esc(manual[selected + " Questions"][0].split(". ")[0]) +
    "</p><small>" +
    esc(q.help) +
    "</small>" +
    "<p>" +
    (s.free
      ? "Free"
      : times +
        " × (draw " +
        (q.draw + (s.extra > 0 ? 1 : 0)) +
        ", keep " +
        q.keep +
        ")") +
    " · " +
    (selected === "Photo" ? (s.size === 3 ? 20 : 10) : 5) +
    " min</p>" +
    (current === 49
      ? '<input id="meters" type="number" placeholder="Custom radius in metres">'
      : "") +
    (disabled
      ? "<p>Disabled by a curse</p>"
      : button(
          "ask",
          selected === "Thermometer"
            ? "Share start pin"
            : "Ask and share seeker pin",
        ))
  );
}
function questionText(q) {
  const x = book[q.k];
  if (q.k === 2)
    return "Does your station name have the same number of characters as ours?";
  if (q.k === 1) return "Does our current line stop at your station?";
  if (x.cat === "Matching")
    return "Is your nearest " + x.title + " the same as ours?";
  if (x.cat === "Measuring")
    return "Are you closer to or further from " + x.title + " than us?";
  if (x.cat === "Thermometer")
    return "After " + metric(q.meters) + ", are we hotter or colder?";
  if (x.cat === "Radar")
    return "Are you within " + metric(q.meters) + " of us?";
  if (x.cat === "Tentacle") return "Which are you nearest to? " + x.title;
  return "Send a photo · " + x.title;
}
function answerPanel(s, hide) {
  const q = s.pending,
    x = book[q.k];
  const choices = {
    Matching: ["Yes", "No", "Null"],
    Measuring: ["Closer", "Further", "Null"],
    Radar: ["Yes", "No"],
    Thermometer: ["Hotter", "Colder"],
    Photo: ["I cannot answer the question"],
    Tentacle: ["Out of reach"],
  };
  return (
    "<section><h2>" +
    esc(questionText(q)) +
    "</h2><p>" +
    esc(x.help) +
    "</p><small>Seeker pin " +
    q.point.join(", ") +
    (q.to ? " → " + q.to.join(", ") : "") +
    (q.meters ? " · " + metric(q.meters) : "") +
    "</small>" +
    (!q.due
      ? !hide
        ? button("arrive", "Share end pin")
        : "Waiting for the end pin"
      : !hide
        ? "Waiting for the hider"
        : (s.staged?.id === q.id
            ? '<div class="suggestion"><small>Automatic at timeout</small><strong>' +
              esc(s.staged.answer) +
              "</strong>" +
              button("sendSuggestion", "Send now") +
              "</div>"
            : supported(q.k)
              ? "<small>No reliable automatic answer yet. Waiting for GPS or map coverage.</small>"
              : "") +
          choices[x.cat].map((a) => button("answer", a, a)).join(" ") +
          (x.cat === "Photo"
            ? '<button class="file" id="picture">Send photo</button>'
            : "") +
          "") +
    "</section>"
  );
}
const powerText = {
  Veto: [
    "Veto",
    "Reject a pending question. It still counts as asked. You receive no cards.",
  ],
  Randomize: [
    "Randomize question",
    "Replace the request with a random unused question from its category. The original does not count.",
  ],
  "Discard 1, draw 2": [
    "Discard 1, draw 2",
    "Discard one other card. Draw and keep two cards.",
  ],
  "Discard 2, draw 3": [
    "Discard 2, draw 3",
    "Discard two other cards. Draw and keep three cards.",
  ],
  Expand: [
    "Draw 1, expand 1",
    "Draw one card. Increase your hand limit by one for the rest of the run.",
  ],
  Duplicate: [
    "Duplicate a card",
    "Copy another card in your hand. At capture, copy your highest time bonus.",
  ],
  Move: [
    "Move",
    "Reveal your station and discard your hand. The clock pauses and seekers wait while you relocate. Unavailable in end game.",
  ],
};
function sizes(values, size) {
  return (
    '<div class="scales">' +
    values
      .map(
        (v, i) =>
          '<div class="' +
          (size === i + 1 ? "chosen" : "") +
          '"><b>' +
          ["S", "M", "L"][i] +
          "</b><strong>" +
          v +
          "</strong>min</div>",
      )
      .join("") +
    "</div>"
  );
}
function printed(c, size) {
  if (names.includes(c)) {
    const info = curse(c, size);
    return (
      '<div class="printed spell"><h2>Curse of the<br>' +
      esc(c.slice(13)) +
      "</h2><p>" +
      esc(info.effect) +
      "</p><strong>Casting cost · " +
      esc(info.cost) +
      "</strong></div>"
    );
  }
  const isTime = times.includes(c);
  return (
    '<div class="printed"><div class="symbol"><img alt="" src="cards/' +
    face(c) +
    '.png"></div><h2>' +
    (isTime ? "Time<br>bonus" : powerText[c][0]) +
    "</h2>" +
    (isTime
      ? sizes(
          [1, 2, 3].map((n) => bonus([c], n)),
          size,
        )
      : "<p>" +
        powerText[c][1] +
        "</p>" +
        (c === "Move" ? sizes([10, 20, 60], size) : "")) +
    "</div>"
  );
}
export function gallery(size) {
  const list = [
    times[0],
    powers[0],
    names[1],
    ...Object.keys(counts).filter(
      (c) => ![times[0], powers[0], names[1]].includes(c),
    ),
  ];
  return (
    '<h2>Hider deck</h2><small>100 cards · swipe to browse</small><div class="strip gallery">' +
    list
      .map(
        (c) =>
          '<div class="sleeve">' +
          printed(c, size) +
          "<small>" +
          counts[c] +
          " of 100 · " +
          counts[c] +
          "% on the first draw</small></div>",
      )
      .join("") +
    "</div>"
  );
}
function deck(s, hide) {
  const card = (c, i, offer) =>
    '<div class="sleeve">' +
    printed(c, s.size) +
    '<div class="actions">' +
    (offer
      ? button("keep", "Keep", i)
      : (times.includes(c)
          ? ""
          : button(
              "card",
              [8, 14, 23].includes(names.indexOf(c))
                ? s.prep?.n === names.indexOf(c)
                  ? "Finish & cast"
                  : "Begin task"
                : "Play",
              i,
            )) + button("discard", "Discard", i)) +
    "</div></div>";
  const strip = (list, offer) =>
    '<div id="' +
    (offer ? "offer" : "hand") +
    '" class="strip">' +
    list.map((c, i) => card(c, i, offer)).join("") +
    "</div>";
  let html = "";
  if (hide && s.phase === "Search") {
    html +=
      "<h2>Hand " +
      s.hand.length +
      "/" +
      s.limit +
      "</h2><small>Held bonus +" +
      bonus(s.hand, s.size) +
      " min · " +
      (s.left || 0) +
      " in pile</small>";
    if (s.offer.length)
      html +=
        "<h2>Keep " +
        s.keep +
        "</h2><small>" +
        s.rewards.reduce((a, r) => a + r.times, 0) +
        " batches including this one. Make space before keeping.</small>" +
        strip(s.offer, true) +
        button("skip", "Decline remaining cards");
    html += strip(s.hand, false);
  }
  return (
    html +
    (hide && s.phase === "Search" ? "" : gallery(s.size)) +
    "<details " +
    (!hide || s.phase !== "Search" ? "open" : "") +
    "><summary>100 cards · first draw odds</summary>" +
    Object.keys(counts)
      .map(
        (c) =>
          "<details><summary>" +
          esc(
            times.includes(c)
              ? "Time bonus +" + bonus([c], s.size) + " min"
              : c,
          ) +
          " · " +
          counts[c] +
          "%</summary>" +
          printed(c, s.size) +
          (names.includes(c) ? "<p>" + esc(curses[c]) + "</p>" : "") +
          "</details>",
      )
      .join("") +
    "</details>"
  );
}
export function panel(s, tab, stops, at) {
  const hide = s.me === s.round;
  if (tab === "Deck") return prepPanel(s) + deck(s, hide);
  if (tab === "Crew")
    return (
      (s.me === 0 && !["Lobby", "Finished"].includes(s.phase)
        ? button("rest", s.rest ? "Resume game" : "Begin rest period")
        : "") +
      (s.phase === "Lobby"
        ? "<h2>Teams</h2><small>The hiding order is drawn when everyone joins and the host starts.</small>"
        : "<h2>Hiding order</h2>") +
      '<section class="teamPhoto">' +
      (s.portraits?.[s.me]
        ? '<img alt="Team portrait" src="' +
          s.portraits[s.me] +
          '"><button id="removePortrait">Remove photo</button>'
        : "") +
      '<button class="file" id="portrait">Choose team portrait</button><small>Optional. Everyone in the room can see this photo on your seeker pin. Dashed lines connect only the pins you share.</small></section>' +
      '<section class="roster">' +
      (s.order?.length ? s.order : s.players.map((_, i) => i))
        .map(
          (i) =>
            "<div><b>" +
            esc(s.players[i]) +
            (s.me === i ? " (you)" : "") +
            "</b><small>" +
            (s.phase === "Lobby"
              ? i === 0
                ? "Host"
                : "Joined"
              : s.phase === "Finished"
                ? ""
                : i === s.round
                  ? "Hider"
                  : "Seeker") +
            "</small></div>",
        )
        .join("") +
      "</section>" +
      "<p>" +
      s.cycles +
      (s.cycles === 1 ? " turn" : " turns") +
      " per team. Best single run wins.</p>" +
      score(s) +
      library()
    );
  if (tab !== "Map") return "";
  if (s.rest)
    return "<h2>Rest period</h2>Return to the same positions before resuming.";
  let html =
    "<small>" +
    ["", "Small", "Medium", "Large"][s.size] +
    " · " +
    metric(s.zone) +
    " zone · " +
    stops.length +
    " stops</small>" +
    (hide && s.phase === "Search"
      ? "<small>Keep precise GPS on, even when locked. Send an answer early or let the server send a prepared answer at timeout.</small>"
      : "");
  if (s.phase === "Lobby")
    return (
      html +
      '<section class="inviteBox"><small>Share this room code</small><h2 class="invite">' +
      s.code +
      '<button id="copyCode">Copy</button></h2><p>' +
      s.players.map(esc).join(" · ") +
      "</p>" +
      (s.me === 0
        ? s.players.length < 2
          ? "Waiting for another team to join"
          : button("start", "Shuffle and start")
        : "Waiting for the host to start") +
      "</section>" +
      library()
    );
  if (s.phase === "Finished") return html + score(s);
  if (s.phase === "Planning")
    return (
      html +
      "<p>Plan at the last hiding spot for up to 10 minutes.</p>" +
      (hide ? button("ready", "Begin hiding") : "")
    );
  if (s.phase === "Travel")
    return (
      html +
      (hide
        ? "<p>Reach a station before time runs out. Stay in its zone.</p>" +
          (s.target != null
            ? "<p>Private station · " + esc(stops[s.target][2]) + "</p>"
            : "") +
          button("lock", "Choose nearest stop")
        : "<p>Wait at the starting point until the hiding period ends.</p>")
    );
  if (s.end) html += "<p>End game · stay in the final hiding spot</p>";
  html += challengePanel(s, hide);
  if (!hide)
    for (const claim of s.claims || [])
      html += button(
        "penalty",
        claim.card + " · report penalty +" + claim.minutes + " min",
        claim.id,
      );
  if (s.disabled) html += "<p>Disabled · " + s.disabled + "</p>";
  if (s.pending) html = answerPanel(s, hide) + html;
  else if (
    !hide &&
    !s.active.some((a) => a.block === "questions" || a.block === "both")
  )
    html += question(s);
  if (hide)
    html +=
      "<p>Private station · " +
      esc(stops[s.target][2]) +
      "</p>" +
      (!s.end ? button("end", "Seekers in zone and off transit") : "") +
      button("caught", "Confirm capture");
  return (
    html +
    "<h2>Investigation log</h2>" +
    s.history
      .slice()
      .reverse()
      .map(
        (q) =>
          '<div class="line">' +
          book[q.k].cat +
          " · " +
          esc(book[q.k].title) +
          " → " +
          esc(q.answer) +
          (q.automatic ? " · auto" : "") +
          (q.answer === "Photo attached" ? button("photo", "View", q.id) : "") +
          "</div>",
      )
      .join("")
  );
}
function score(s) {
  return s.scores
    .slice()
    .sort((a, b) => b.score - a.score)
    .map(
      (p) => "<section>" + esc(p.name) + " · " + clock(p.score) + "</section>",
    )
    .join("");
}
export async function picture(file, send, s) {
  if (!file || !s.pending) return;
  send("answer", {
    id: s.pending.id,
    answer: "Photo attached",
    photo: await encode(file),
  });
}
async function encode(file) {
  const img = await createImageBitmap(file),
    canvas = document.createElement("canvas");
  let data;
  for (let max = 1200; max >= 200; max -= 100) {
    const scale = Math.min(1, max / Math.max(img.width, img.height));
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
    data = canvas.toDataURL("image/jpeg", 0.78);
    if (data.length < 95000) break;
  }
  img.close();
  return data;
}
export async function ruleClick(op, v, s, send, render, pos, at) {
  if (await controls(op, v, s, send, render, pos, encode)) return;
  const id = s.pending?.id;
  if (
    op === "rest" &&
    !(await ask(
      s.rest ? "Resume the game?" : "Start a rest period?",
      s.rest ? "Resume game" : "Pause game",
      s.rest
        ? "All teams should be back at their previous positions."
        : "This pauses timers and hider GPS for everyone.",
      "Crew",
    ))
  )
    return;
  if (op === "category") {
    selected = v;
    render();
    document.querySelector(".families")?.scrollIntoView({ block: "nearest" });
    return;
  }
  if (op === "select") {
    current = Number(v);
    render();
    return;
  }
  if (op === "ask" || op === "arrive") {
    if (!pos) return notice("Waiting for current GPS");
    const bridge = op === "ask" && s.active.some((a) => a.card === names[1]);
    const ransom = op === "ask" && s.active.some((a) => a.card === names[10]);
    const moving = op === "ask" && current === 1;
    const outside = op === "ask" && !!s.urban;
    const requirements = [
      bridge && "Every seeker is under the bridge.",
      ransom && "The question uses at least five printed words.",
      moving && "You are on moving transit.",
      outside && "You are off transit and outside the station.",
    ].filter(Boolean);
    if (
      requirements.length &&
      !(await ask(
        "Ready to ask?",
        "Confirm and ask",
        requirements.join("\n"),
        "Question requirements",
      ))
    )
      return;
    send(op, {
      k: current,
      meters: Number($("meters")?.value),
      moving,
      bridge,
      ransom,
      outside,
      point: pos,
      id,
    });
    return;
  }
  if (op === "lock") {
    if (at == null) return notice("Check in within 150 m of a stop");
    send(op, { b: at });
    return;
  }
  if (op === "sendSuggestion" && s.staged?.id === id) {
    send("answer", { id, answer: s.staged.answer });
    return;
  }
  if (op === "answer") {
    send("answer", { id, answer: v });
    return;
  }
  if (op === "keep" || op === "skip") {
    send(op, { id: s.deal, card: s.offer[v] });
    return;
  }
  if (op === "discard" || op === "card") {
    const card = s.hand[v],
      remaining = s.hand.filter((_, i) => i !== Number(v));
    if (op === "discard") {
      if (await ask("Discard this card?", "Discard", card, "Hider deck"))
        send(op, { card });
      return;
    }
    const copy =
      card === "Duplicate" ? await choose(remaining, "Copy which card?") : null;
    if (card === "Duplicate" && !copy) return;
    const c = copy || card,
      info = names.includes(c) ? curse(c, s.size) : null;
    if (info && s.active.some((a) => a.block !== "none"))
      return notice("Clear the blocking curse first");
    if (info && [5, 16].includes(info.n) && s.end)
      return notice("Not available in end game");
    if (info && [8, 14, 23].includes(info.n) && s.prep?.n !== info.n) {
      send("prepare", { n: info.n });
      return;
    }
    if (
      c === "Move" &&
      !(await ask(
        "Move hiding spots?",
        "Reveal and move",
        "Your station will be revealed and your entire hand discarded.",
        "Hider deck",
      ))
    )
      return;
    const n = info?.drop || Number(c.match(/^Discard (\d)/)?.[1] || 0),
      drop = [];
    for (let i = 0; i < n; i++) {
      const eligible = remaining.filter((x) =>
        info?.n === 7
          ? times.includes(x)
          : info?.n === 16
            ? powers.includes(x)
            : true,
      );
      if (!eligible.length) return notice("Missing required discard");
      const x =
        eligible.length === n - i || new Set(eligible).size === 1
          ? eligible[0]
          : await choose(
              eligible,
              "Choose a discard",
              "Card " + (i + 1) + " of " + n,
              "Casting cost",
            );
      if (!x) return;
      drop.push(x);
      remaining.splice(remaining.indexOf(x), 1);
    }
    let ban = [];
    if (info?.n === 2) {
      for (let i = 0; i < 3; i++) {
        const list = book.filter(
          (q) => q.level <= s.size && !ban.some((k) => book[k].cat === q.cat),
        );
        const x = await choose(
          list.map((q) => q.cat + " · " + q.title),
          "Ban a question",
          "Choose " + (i + 1) + " of 3 from different categories.",
          "Curse",
        );
        if (!x) return;
        ban.push(book.indexOf(list.find((q) => q.cat + " · " + q.title === x)));
      }
    }
    const data = { card, copy, drop, ban };
    if (info) castCard(s, info, data, pos, send, encode);
    else send(op, data);
    return;
  }
  if (
    op === "caught" &&
    !(await ask(
      "Were you spotted?",
      "End run",
      "Only end this run if the seekers spotted you within 1.5 m.",
      "Capture",
    ))
  )
    return;
  if (
    op === "penalty" &&
    !(await ask("Apply this time penalty?", "Apply penalty", "", "Scoring"))
  )
    return;
  send(op, { id: v });
}
