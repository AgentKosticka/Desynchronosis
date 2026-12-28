import { ask, choose, entry } from "./dialogs.mjs";
import { supported } from "./investigate.mjs";
import { localModel } from "./atlas.mjs";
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
import { clock, esc, leaderboard, lobby, roster } from "./teams.mjs";
import { clueBoard, firstQuestion, questionMenu, reward } from "./question-menu.mjs";
import { icon } from "./pictograms.mjs";
const $ = (id) => document.getElementById(id);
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
let current = 0;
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
  if (q && !s.rest)
    $("requestTime").textContent = !q.due
      ? "Travelling"
      : q.due <= now
        ? "Paused · no draw"
        : clock(Math.ceil((q.due - now) / 1000));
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
function question(s) {
  if (book[current].level > s.size)
    current = firstQuestion(book[current].cat, s.size);
  const q = book[current],
    selected = q.cat;
  const disabled =
    s.disabled === selected ||
    s.banned?.includes(current) ||
    (s.urban && current === 1);
  return (
    questionMenu(s, current, "item") +
    `<div class="questionInfo" data-value="${selected}">` +
    '<p class="prompt">' +
    esc(questionText({ k: current, meters: q.meters })) +
    "</p>" +
    (q.help.length > 180
      ? "<details><summary>What counts?</summary><small>" + esc(q.help) + "</small></details>"
      : q.help ? "<small>" + esc(q.help) + "</small>" : "") +
    '<p class="price">' +
    reward(q, s, s.history.filter((x) => x.k === current).length) +
    " · " +
    (selected === "Photo" ? (s.size === 3 ? 20 : 10) : 5) +
    " min</p>" +
    (current === 49
      ? '<label for="meters">Custom radius in metres</label><input id="meters" type="number" inputmode="decimal" step="any" min="0" max="40100000" required>'
      : "") +
    (disabled
      ? "<p>Disabled by a curse</p>"
      : button(
          "ask",
          selected === "Thermometer"
            ? "Share start pin"
            : "Ask and share seeker pin",
        )) +
    "</div>"
  );
}
function questionText(q) {
  const x = book[q.k];
  if (q.k === 2)
    return "Does your station name have the same number of characters as ours?";
  if (q.k === 1) return "Does our current line stop at your station?";
  if (q.k >= 4 && q.k <= 7) return "Are we in the same " + x.title.toLowerCase() + "?";
  if (q.k === 9) return "Are we on the same landmass?";
  if (q.k === 49 && !q.meters) return "Are you within the chosen radius of us?";
  if (x.cat === "Matching")
    return "Is your nearest " + x.title.toLowerCase() + " the same as ours?";
  if (x.cat === "Measuring")
    return "Compared with us, are you closer to or further from " +
      (q.k === 26 ? "sea level" : "the nearest " + x.title.toLowerCase()) + "?";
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
    `<section id="answerCard" data-value="${x.cat}" tabindex="-1"><h2>` +
    esc(questionText(q)) +
    "</h2>" +
    (x.help ? "<p>" + esc(x.help) + "</p>" : "") +
    "<small>Seeker pin " +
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
          (x.cat === "Tentacle" ? button("place", "Name a place or line") : "") +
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
          (size === i + 1 ? '<div aria-current="true">' : "<div>") +
          "<b>" +
          ["S", "M", "L"][i] +
          "</b><strong>" +
          v +
          "</strong>min</div>",
      )
      .join("") +
    "</div>"
  );
}
function printed(c, size, zone) {
  if (names.includes(c)) {
    const info = curse(c, size, zone);
    return (
      '<div class="printed spell">' +
      icon("curse") +
      "<h2>Curse of the<br>" +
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
// A row is swipeable and has buttons so every card is reachable without a gesture.
export function cardRow(id, label, cards) {
  if (!cards.length) return "";
  const controls = cards.length > 1 ? `
    <button class="prev" data-step="-1" aria-controls="${id}" aria-label="Previous card" disabled></button>
    <span class="cardIndex" aria-live="polite">1 / ${cards.length}</span>
    <button class="next" data-step="1" aria-controls="${id}" aria-label="Next card"></button>` : "";
  return `<div class="cardTray">
    <div class="trayHead"><h2>${label}</h2>${controls}</div>
    <div class="strip" id="${id}" role="group" aria-label="${label}">${cards.join("")}</div>
  </div>`;
}

export function gallery(size, id = "catalog", zone) {
  const list = [
    times[0],
    powers[0],
    names[1],
    ...Object.keys(counts).filter(
      (c) => ![times[0], powers[0], names[1]].includes(c),
    ),
  ];
  return cardRow(
    id,
    "Hider deck",
    list.map((c) =>
      `<div class="sleeve">${printed(c, size, zone)}
        <small>${counts[c]} of 100 · ${counts[c]}% on the first draw</small>
      </div>`,
    ),
  );
}
function deck(s, hide) {
  const card = (c, i, offer) =>
    '<div class="sleeve">' +
    printed(c, s.size, s.zone) +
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
  let html = "";
  if (hide && s.phase === "Search") {
    const held = s.hand.length;
    html += `<div class="handInfo">
      <strong>Hand ${held}/${s.limit}</strong>
      <b>+${bonus(s.hand, s.size)} min</b>
      <span>${s.left || 0} in pile</span>
    </div>`;
    if (s.offer.length) {
      const batches = s.rewards.reduce((a, r) => a + r.times, 0);
      if (batches > 1) html += "<p>" + batches + " draws left including this one.</p>";
      if (held >= s.limit) html += "<p>Play or discard a card to make room.</p>";
      html += cardRow("offer", "Keep " + s.keep, s.offer.map((c, i) => card(c, i, true))) +
        button("skip", "Decline remaining cards");
    }
    if (held)
      html += cardRow("hand", "Your cards", s.hand.map((c, i) => card(c, i, false)));
    else if (!s.offer.length)
      html += "<p>Your hand is empty. Answer a question in time to draw cards.</p>";
  }
  return (
    html +
    (hide && s.phase === "Search" ? "" : gallery(s.size, "catalog", s.zone)) +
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
          printed(c, s.size, s.zone) +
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
      leaderboard(s) +
      (s.phase === "Lobby"
        ? "<h2>Teams</h2><small>The host shuffles the hiding order when everyone is ready.</small>"
        : "<h2>Hiding order</h2>") +
      roster(s) +
      "<p>" +
      s.cycles +
      (s.cycles === 1 ? " turn" : " turns") +
      " per team. Best single run wins.</p>" +
      '<section class="teamPhoto">' +
      (s.portraits?.[s.me]
        ? '<img alt="Team portrait" src="' +
          s.portraits[s.me] +
          '"><button id="removePortrait">Remove photo</button>'
        : "") +
      '<button class="file" id="portrait">Choose team portrait</button><small>Optional. Everyone in the room can see this photo on your seeker pin. Dashed lines connect only the pins you share.</small></section>' +
      library()
    );
  if (tab !== "Map") return "";
  if (s.rest)
    return "<h2>Rest period</h2>Return to the same positions before resuming.";
  let html =
    hide && s.phase === "Search"
      ? "<small>Keep precise GPS on, even when locked. Send an answer early or let the server send a prepared answer at timeout.</small>"
      : "";
  if (s.phase === "Lobby") return lobby(s, s.code) + html + library();
  if (s.phase === "Finished") return leaderboard(s) + html;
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
  return html + clueBoard(s);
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
  if (op === "category" || op === "select") {
    current = op === "category" ? firstQuestion(v, s.size) : Number(v);
    render();
    const group = op === "category" ? ".families" : ".tiles";
    document.querySelector("#panel " + group + " [aria-pressed=true]")
      ?.focus({ preventScroll: true });
    const target = op === "category" ? ".questionMenu" : ".questionInfo";
    document.querySelector("#panel " + target)?.scrollIntoView({ block: "nearest" });
    return;
  }
  if (op === "ask" || op === "arrive") {
    const radius = $("meters");
    if (op === "ask" && radius && (!radius.validity.valid || radius.valueAsNumber <= 0)) {
      radius.focus();
      return notice("Choose a radius above 0 and up to 40,100,000 metres");
    }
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
      meters: radius?.valueAsNumber,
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
  if (op === "place") {
    const title = book[s.pending.k].title;
    const local = await localModel(s.pending, s);
    const names = local?.options?.filter((name) => name.length <= 160) || [];
    const other = "Enter another name…";
    let answer = names.length
      ? await choose([other, ...names.sort((a, b) => a.localeCompare(b))],
          title, "Choose the place or line nearest to you.", "Tentacle")
      : other;
    if (answer === other) answer = await entry("place", title);
    if (answer) send("answer", { id, answer });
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
      info = names.includes(c) ? curse(c, s.size, s.zone) : null;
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
