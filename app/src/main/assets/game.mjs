import { ask, selectFile, showPhoto } from "./dialogs.mjs";
import { stepSync } from "./challenge-ui.mjs";
import { panel, time, picture, ruleClick, gallery, cardRow } from "./play.mjs";
import { art } from "./print.mjs";
import { questions, distance } from "./geo.mjs";
import { cards, allowed } from "./deck.mjs";
import { paint, locate, showClue } from "./map.mjs";
import { requestStrip } from "./question-menu.mjs";
import { clock, esc as clean, feedLine, leaderboard, lobby, roster } from "./teams.mjs";
const deckSize = Object.values(cards).reduce((sum, c) => sum + c[2], 0);
const $ = (id) => document.getElementById(id);
const btn = (action, text, style = "", off = false) =>
  '<button class="' +
  style +
  '" data-do="' +
  action +
  '" ' +
  (off ? "disabled" : "") +
  ">" +
  clean(text) +
  "</button>";
let stops = [
  [51.5033, -0.1147, "Waterloo"],
  [51.5074, -0.1223, "Embankment"],
  [51.511, -0.1281, "Leicester Square"],
  [51.5152, -0.1419, "Oxford Circus"],
  [51.5226, -0.1571, "Baker Street"],
  [51.501, -0.1254, "Westminster"],
  [51.5054, -0.09, "London Bridge"],
  [51.5133, -0.089, "Bank"],
  [51.5178, -0.0823, "Liverpool Street"],
  [51.4964, -0.1441, "Victoria"],
];
let auth = JSON.parse(localStorage.room || "null"),
  s,
  tab = "Map",
  busy = false,
  offset = 0,
  stamp = "",
  origin,
  at,
  fixTime = 0,
  pos,
  accuracy,
  timer,
  choice = 0;
$("preview").onclick = () => {
  $("sample").innerHTML = gallery(Number($("size").value), "sampleDeck");
  $("gallery").showModal();
};
$("closeGallery").onclick = () => $("gallery").close();
history.scrollRestoration = "manual";
let selectedArea = null, transit;
const london = stops;
// Joining or resuming a game already supplies a board. Only a host needs the Czech stop index.
$("hosting").addEventListener("click", async () => {
  if (transit) return;
  $("board").textContent = "Loading transit stops…";
  try {
    transit = await import("./transit.mjs");
    $("term").oninput();
  } catch {
    $("board").textContent = "Could not load transit stops. Reopen the app to retry.";
  }
});
function chooseBoard() {
  const value = $("center").value,
    level = Number($("size").value);
  if (!value) return; // Keep a custom GTFS board when changing game size.
  $("lookup").hidden = value !== "search";
  if (!transit && value !== "london") {
    $("create").disabled = true;
    return;
  }
  $("size").hidden = false;
  $("criteria").textContent =
    value === "london"
      ? ""
      : [
          "",
          "Every mapped stop in range.",
          "Rail, metro, tram and hubs with 3+ bus or trolleybus routes.",
          "Rail, metro and hubs with 8+ bus or trolleybus routes.",
        ][level];
  const coords = value === "search" ? $("hits").value : value;
  const area =
    coords && value !== "london"
      ? transit.board(coords.split(",").map(Number), level)
      : null;
  selectedArea = area
    ? { center: coords.split(",").map(Number), radius: area.radius }
    : null;
  stops = area ? area.stops : value === "london" ? london : [];
  $("board").textContent =
    stops.length +
    " stops" +
    (area?.limited
      ? " • reduced to " +
        (area.radius / 1000).toFixed(2) +
        " km for room capacity"
      : "") +
    (stops.length < 3 ? " • select another center or size" : "");
  $("create").disabled = stops.length < 3;
}
$("term").oninput = () => {
  if (!transit) return;
  $("hits").replaceChildren(
    ...transit.findStops($("term").value).map(
      ([lat, lon, name]) => new Option(name, lat + "," + lon),
    ),
  );
  chooseBoard();
};
for (const id of ["center", "size", "hits"]) $(id).onchange = chooseBoard;
window.notice = (t) => {
  $("notice").textContent = t;
  clearTimeout(timer);
  timer = setTimeout(() => ($("notice").textContent = ""), 4000);
};
const now = () => Date.now() + offset;
const secs = (t) => Math.max(0, Math.ceil((t - now()) / 1000));
window.fix = (lat, lng, acc) => {
  pos = [lat, lng];
  fixTime = Date.now();
  accuracy = acc;
  if (s) locate(pos);
  monitor();
};
function monitor() {
  if (!s) return;
  const old = at;
  at = undefined;
  let text = "Waiting for precise GPS…";
  if (pos && Date.now() - fixTime < 20000) {
    let min = Infinity;
    stops.forEach((p, i) => {
      const d = distance(pos, p);
      if (d < min) {
        min = d;
        at = i;
      }
    });
    text =
      stops[at][2] +
      " • " +
      Math.round(min) +
      " m away (±" +
      Math.round(accuracy) +
      " m)";
    if (min > 150 || accuracy > 60) {
      at = undefined;
      text += " • check-in unavailable";
    }
    if (s.target != null) {
      const d = distance(pos, stops[s.target]);
      text =
        (d > (s.zone || 250) + accuracy
          ? "Outside hiding zone"
          : d + accuracy <= (s.zone || 250)
            ? "In zone"
            : "Zone uncertain") +
        " • " +
        Math.round(d) +
        " m from " +
        stops[s.target][2];
    }
  }
  if ($("fixText").textContent !== text) $("fixText").textContent = text;
  if (old !== at) render();
}
$("file").onclick = async () => {
  try {
    const f = await selectFile("file");
    if (!f) return;
    if (f.size > 15000000) throw Error("Use a smaller stops file");
    const rows = Papa.parse(await f.text(), {
      header: true,
      skipEmptyLines: true,
    }).data;
    const stations = new Set(
      rows.filter((r) => r.location_type === "1").map((r) => r.stop_id),
    );
    let list = rows
      .filter(
        (r) =>
          ["", "0", "1"].includes(r.location_type || "") &&
          !stations.has(r.parent_station) &&
          r.stop_lat &&
          r.stop_lon &&
          r.stop_name,
      )
      .map((r) => [+r.stop_lat, +r.stop_lon, r.stop_name.slice(0, 60)])
      .filter((p) => Math.abs(p[0]) < 85 && Math.abs(p[1]) <= 180);
    if (list.length < 3) throw Error("Need three valid stops");
    if (list.length > 400) {
      Phone.monitor(true);
      if (!pos) {
        setTimeout(() => {
          if (!s?.localGPS) Phone.monitor(false);
        }, 30000);
        throw Error("Allow GPS, then select the file again");
      }
      list.sort((a, b) => distance(pos, a) - distance(pos, b));
      Phone.monitor(false);
    }
    selectedArea = null;
    stops = list.slice(0, 400);
    $("center").selectedIndex = -1;
    $("center").dispatchEvent(new Event("input", { bubbles: true }));
    $("lookup").hidden = true;
    $("criteria").textContent = "Custom GTFS board";
    $("create").disabled = false;
    $("board").textContent = stops.length + " stops • " + f.name;
  } catch (err) {
    notice(err.message);
  }
};
let leaving = false;
let lastSent = 0,
  revisions = [],
  portraits = [];
async function send(op, extra = {}) {
  if (leaving) return;
  if (busy) {
    if (op !== "sync") notice("Syncing • tap again");
    return;
  }
  busy = true;
  try {
    const transmit =
      op === "sync" &&
      s?.rules &&
      s.me === s.round &&
      s.phase === "Search" &&
      !s.rest &&
      pos &&
      accuracy <= 60 &&
      Date.now() - fixTime < 15000 &&
      fixTime > lastSent &&
      (s.pending || fixTime - lastSent > 15000);
    const privateUpdate = transmit
      ? { fix: { turn: s.turn, lat: pos[0], lng: pos[1], accuracy } }
      : {};
    const sampledAt = fixTime;
    const response = await fetch(
      "https://switchyard-transit-7df2.bosejyolak.workers.dev",
      {
        method: "POST",
        body: JSON.stringify({
          ...auth,
          op,
          board: !s,
          revisions,
          ...extra,
          ...privateUpdate,
        }),
        signal: AbortSignal.timeout(10000),
      },
    );
    const v = await response.json();
    if (leaving) return;
    if (v.error) {
      if (v.error === "Room missing or expired") {
        Phone.hider?.("", "", 0);
        Phone.monitor(false);
        localStorage.removeItem("room");
        if (s) {
          location.reload();
          return;
        }
      }
      if (!s) {
        auth = null;
        localStorage.removeItem("room");
        $("home").hidden = false;
      }
      notice(v.error);
      return;
    }
    if (op === "photo") {
      if (v.photo) showPhoto(v.photo);
      return;
    }
    if (transmit) lastSent = sampledAt;
    if (v.revisions) {
      portraits = v.revisions.map((id, i) =>
        id === revisions[i] ? portraits[i] : v.images[i],
      );
      revisions = v.revisions;
      v.portraits = portraits;
      delete v.images;
    }
    if (v.stops) {
      stops = v.stops;
      delete v.stops;
    }
    offset = v.now - Date.now();
    delete v.now;
    if (!s) {
      localStorage.room = JSON.stringify(auth);
      Phone.monitor(false);
      scrollTo(0, 0);
    }
    const needGPS =
      !v.rest &&
      ["Travel", "Search"].includes(v.phase) &&
      (v.me === v.round || v.phase === "Search");
    if (needGPS !== !!s?.localGPS) {
      Phone.monitor(needGPS);
      $("fixText").textContent = "Waiting for precise GPS…";
      pos = undefined;
      at = undefined;
      fixTime = 0;
    }
    v.localGPS = needGPS;
    if (s?.round !== v.round || s?.turn !== v.turn) {
      origin = undefined;
      tab = "Map";
      scrollTo(0, 0);
    }
    if (
      v.rules &&
      v.pending?.due &&
      v.me === v.round &&
      v.pending.id !== s?.pending?.id
    ) {
      tab = "Map";
      scrollTo(0, 0);
    }
    if (v.offer?.length && !s?.offer?.length && !v.pending) {
      tab = "Deck";
      scrollTo(0, 0);
    }
    const tracking =
      v.rules &&
      v.me === v.round &&
      !v.rest &&
      ["Travel", "Search"].includes(v.phase);
    Phone.hider?.(
      tracking ? auth.code : "",
      tracking ? auth.key : "",
      v.turn || 0,
    );
    s = v;
    $("home").hidden = true;
    $("broadcast").hidden = false;
    $("game").hidden = false;
    $("tabs").hidden = false;
    if (op === "chat") $("msg").value = "";
    const key = JSON.stringify(v);
    if (key !== stamp) {
      stamp = key;
      render();
    }
    stepSync(s, send);
    tick();
  } catch (e) {
    notice(localStorage.room ? "Connection lost. Retrying…" : "Could not connect. Check your connection and try again.");
  } finally {
    busy = false;
  }
}
function connect(host) {
  if (busy) return;
  if (!$("name").value.trim()) {
    $("name").focus();
    return notice("Enter a team name first");
  }
  if (!host && !/^[0-9A-F]{10}$/i.test($("invite").value.trim())) {
    $("invite").focus();
    return notice("Enter the 10-character code from your host");
  }
  auth = {
    code: host
      ? crypto.randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase()
      : $("invite").value.trim().toUpperCase(),
    key: crypto.randomUUID(),
  };
  send(host ? "create" : "join", {
    name: $("name").value.trim(),
    ...(host
      ? {
          stops,
          area: selectedArea,
          rules: $("mode").value === "book",
          size: Number($("size").value),
          cycles: Number($("cycles").value),
        }
      : {}),
  });
}
$("create").onclick = () => connect(true);
$("join").onclick = () => connect(false);
$("name").onkeydown = (event) => {
  if (event.key !== "Enter" || event.isComposing) return;
  if ($("host").hidden) $("invite").focus();
  else $("name").blur();
};
$("invite").onkeydown = (event) => {
  if (event.key === "Enter" && !event.isComposing) connect(false);
};
$("chat").onsubmit = (e) => {
  e.preventDefault();
  send("chat", { msg: $("msg").value });
};
$("leave").onclick = () => {
  $("exitCode").textContent = auth.code;
  $("disconnectInfo").textContent =
    "This phone will forget your seat and stop GPS updates. " +
    (s.phase === "Lobby"
      ? "You can join with a different team name while the lobby is open."
      : s.phase === "Finished"
        ? "You won’t be able to reopen these results."
        : "You won’t be able to rejoin this game.");
  $("disconnect").showModal();
};
$("settings").onclick = () => {
  $("mapOptions").hidden = !$("mapOptions").hidden;
  $("settings").setAttribute("aria-expanded", !$("mapOptions").hidden);
};
function reveal(id) {
  $(id)?.focus({ preventScroll: true });
  $(id)?.scrollIntoView();
}
$("review").onclick = () => reveal("clueBoard");
new ResizeObserver(() => {
  document.documentElement.style.setProperty("--header-height", $("broadcast").offsetHeight + "px");
}).observe($("broadcast"));
$("stay").onclick = () => $("disconnect").close();
$("disconnect").onclick = (e) => {
  if (e.target === $("disconnect")) $("disconnect").close();
};
$("confirmLeave").onclick = () => {
  leaving = true;
  Phone.hider?.("", "", 0);
  Phone.monitor(false);
  localStorage.removeItem("room");
  location.reload();
};
function card(c, mode, i, total) {
  const [kind, desc, count] = cards[c];
  const odds = ((100 * count) / deckSize).toFixed(2) + "%";
  const label = { Time: "Time bonus", Power: "Power-up", Curse: "Curse" }[kind];
  if (!mode)
    return (
      '<details class="entry ' +
      kind +
      '"><summary><span>' +
      c +
      "</span><span>×" +
      count +
      "</span><span>" +
      odds +
      "</span></summary><p>" +
      label +
      " · " +
      desc +
      "</p></details>"
    );
  const buttons =
    mode === "hand"
      ? btn("card:" + c, "Play") + btn("discard:" + c, "Discard")
      : btn("keep:" + c, "Keep", "", s.hand.length >= s.limit);
  return (
    '<article class="' +
    kind +
    '"><div class="folio">' +
    label +
    "<span>" +
    (i + 1) +
    " / " +
    total +
    "</span></div>" +
    art(c) +
    "<h2>" +
    c +
    "</h2><p>" +
    desc +
    "</p><footer><div>" +
    count +
    " copies · " +
    odds +
    ' first draw</div><div class="actions">' +
    buttons +
    "</div></footer></article>"
  );
}
function strip(list, mode) {
  return cardRow(
    mode,
    mode === "offer" ? "Keep one" : "Your cards",
    list.map((c, i) => card(c, mode, i, list.length)),
  );
}
function cardIndex(row) {
  const [first, second] = row.children;
  return second ? Math.round(row.scrollLeft / (second.offsetLeft - first.offsetLeft)) : 0;
}
document.addEventListener("scroll", ({ target }) => {
  if (!target.classList?.contains("strip") || target.childElementCount < 2) return;
  const index = cardIndex(target);
  const header = target.previousElementSibling;
  const count = target.childElementCount;
  const label = header.querySelector(".cardIndex");
  const value = index + 1 + " / " + count;
  if (label.textContent === value) return;
  label.textContent = value;
  header.querySelector(".prev").disabled = index === 0;
  header.querySelector(".next").disabled = index === count - 1;
}, true);
function render() {
  const hide = s.me === s.round,
    playing = s.phase === "Search",
    done = s.phase === "Finished";
  $("match").dataset.team = s.round;
  $("phase").textContent = s.rest ? "Rest" : s.phase;
  $("room").textContent = auth.code;
  $("assignment").textContent =
    s.phase === "Lobby"
      ? s.players.length + (s.players.length === 1 ? " team" : " teams")
      : done
        ? "Final scores"
        : hide
          ? "You hide"
          : "Find " + s.players[s.round];
  $("tabs").innerHTML = ["Map", "Deck", "Chat", "Crew"]
    .map((t) =>
      btn(
        "tab:" + t,
        t + (t === "Deck" && s.offer?.length ? " •" : ""),
        tab === t ? "active" : "",
      ),
    )
    .join("");
  const paths = [
    "M3 5l6-3 6 3 6-3v17l-6 3-6-3-6 3z M9 2v17M15 5v17",
    "M8 3h12v16H8zM4 6v16h13M11 8h6M11 12h4",
    "M4 4h16v13H9l-5 4zM8 9h8M8 13h5",
    "M15 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M3 21v-2a8 6 0 0 1 16 0v2M18 5q6 3 0 7",
  ];
  [...$("tabs").children].forEach((button, i) => {
    if (button.classList.contains("active"))
      button.setAttribute("aria-current", "page");
    button.insertAdjacentHTML(
      "afterbegin",
      '<svg aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="' +
        paths[i] +
        '"/></svg>',
    );
  });
  $("game").dataset.page = tab;
  $("game").dataset.phase = s.phase;
  $("request").classList.toggle("quick", !s.rules);
  $("request").innerHTML = !s.pending || s.rest
    ? ""
    : s.rules
      ? requestStrip(s.pending)
      : (hide ? btn("answer", "Answer") : "") +
        "Seekers requested<br><b>" + questions[s.pending.k] +
        ' · <span id="requestTime" role="timer"></span></b>';
  if (tab !== "Map" && $("map").classList.contains("expanded"))
    $("map").querySelector(".mapTools button").click();
  $("map").hidden = tab !== "Map";
  $("mapStrip").hidden = tab !== "Map";
  $("mapOptions").hidden = tab !== "Map" || $("settings").getAttribute("aria-expanded") !== "true";
  $("gps").hidden = tab !== "Map" || !s.localGPS;
  $("sharePin").hidden = !playing || hide || !s.rules || !!s.rest;
  $("review").hidden = !s.rules || !s.history.length || !playing || !!s.rest;
  $("review").textContent = s.history.length + (s.history.length === 1 ? " clue" : " clues");
  $("boardInfo").textContent = s.rules
    ? ["", "Small", "Medium", "Large"][s.size] + " · " + s.zone + " m zone · " + stops.length + " stops"
    : "Quick game · 250 m zone · " + stops.length + " stops";
  $("chat").hidden = tab !== "Chat";
  $("feed").innerHTML = (
    tab === "Chat" ? s.feed : tab === "Map" ? s.feed.slice(0, 3) : []
  )
    .map((t) => tab === "Chat" ? feedLine(s, t) : "<div class=line>" + clean(t) + "</div>")
    .join("");
  let html = "";
  if (s.rules) {
    if (tab === "Map") {
      paint(stops, s);
      if (pos) locate(pos);
    }
    html = panel({ ...s, code: auth.code }, tab, stops, at);
  } else if (tab === "Map") {
    paint(stops, s);
    if (pos) locate(pos);
    if (s.phase === "Lobby") html = lobby(s, auth.code);
    if (s.phase === "Travel")
      html += hide
        ? "<p>Ride to a stop. Check in within 150 m, then stay within 250 m.</p>" +
          btn("lock", "Lock nearest stop", "go wide", at == null)
        : "<p>Stay put until the hider locks a stop.</p>";
    if (playing) {
      if (s.rule)
        html += "<section>" + s.rule + " • " + cards[s.rule][1] + "</section>";
      if (hide)
        html +=
          "<p>Private stop • " +
          clean(stops[s.target][2]) +
          "</p>" +
          btn("caught", "Confirm I was found", "wide");
      else if (!s.pending)
        html +=
          "<section><b>Ask from your nearest stop</b><small>For hotter / colder, mark a stop and move 300 m or more to another.</small>" +
          btn(
            "mark",
            origin == null
              ? "Mark start"
              : "From " + stops[origin][2] + " • remark",
            "",
            at == null,
          ) +
          "<select id=q>" +
          questions
            .map(
              (t, i) =>
                "<option value=" +
                i +
                (choice === i ? " selected" : "") +
                ">" +
                t +
                "</option>",
            )
            .join("") +
          "</select>" +
          btn("ask", "Request", "go wide") +
          "</section>";
      html += s.history
        .slice()
        .reverse()
        .map(
          (q) =>
            "<div class=line>" +
            questions[q.k] +
            " • " +
            clean(stops[q.b][2]) +
            " → <b>" +
            q.answer +
            "</b></div>",
        )
        .join("");
    }
  }
  if (!s.rules && (tab === "Crew" || (done && tab === "Map")))
    html +=
      leaderboard(s) +
      (tab === "Crew" ? "<h2>Hiding order</h2>" + roster(s) : "") +
      "<p>Take turns hiding. Seekers travel together. Find the hider in person. Longest search plus banked time wins.</p>";
  if (!s.rules && tab === "Deck") {
    if (playing && hide) {
      html =
        "<h2>Hand " +
        s.hand.length +
        "/" +
        s.limit +
        "</h2>" +
        s.left +
        " left • +" +
        s.bonus +
        " s banked";
      if (s.offer.length)
        html +=
          "<small>Make space if full. The next answer replaces these cards.</small>" +
          strip(s.offer, "offer");
      html += strip(s.hand, "hand");
    }
    html +=
      "<details " +
      (hide && playing ? "" : "open") +
      "><summary>Card guide • 15 types</summary><p>Percentages show the first draw from a fresh " +
      deckSize +
      "-card pile. Each draw removes one copy until the pile refills. Unplayed cards expire at capture.</p>" +
      Object.keys(cards)
        .map((c) => card(c))
        .join("") +
      "</details>";
  }
  updatePanel(html);
  tick();
}
let lastPanel;
function updatePanel(html) {
  // A chat message or a location refresh should not interrupt typing or card browsing.
  if (html === lastPanel) return;
  const panel = $("panel");
  const scroll = [...panel.querySelectorAll(".strip")].map((row) => [row.id, row.scrollLeft]);
  const opened = new Map([...panel.querySelectorAll("details")].map(
    (d) => [d.querySelector("summary").textContent, d.open],
  ));
  const radius = $("meters")?.value;
  const editing = document.activeElement === $("meters");
  panel.innerHTML = html;
  lastPanel = html;
  for (const [id, x] of scroll) if ($(id)) $(id).scrollLeft = x;
  for (const d of panel.querySelectorAll("details")) {
    const key = d.querySelector("summary").textContent;
    if (opened.has(key)) d.open = opened.get(key);
  }
  if (radius && $("meters")) $("meters").value = radius;
  if (editing) $("meters")?.focus({ preventScroll: true });
  stepSync(s, send);
}
function tick() {
  if (!s) return;
  if (s.rules) return time(s, now());
  $("clock").textContent =
    s.phase === "Search" ? clock(Math.max(0, Math.floor((now() - s.start) / 1000))) : "";
  if (s.pending) $("requestTime").textContent = secs(s.pending.due) + " s";
  const ask = document.querySelector("[data-do=ask]");
  if (ask) {
    ask.disabled =
      at == null ||
      secs(s.next) > 0 ||
      !allowed(s, choice, at) ||
      (choice === 0 && origin == null);
    ask.textContent = secs(s.next)
      ? "Wait " + secs(s.next) + " s"
      : "Request • 60 s";
  }
}
async function uploadPortrait(file) {
  if (!file) return;
  const image = await createImageBitmap(file);
  const c = document.createElement("canvas");
  c.width = c.height = 96;
  const side = Math.min(image.width, image.height);
  c.getContext("2d").drawImage(
    image,
    (image.width - side) / 2,
    (image.height - side) / 2,
    side,
    side,
    0,
    0,
    96,
    96,
  );
  image.close();
  send("portrait", { image: c.toDataURL("image/jpeg", 0.72) });
}
document.onchange = (e) => {
  if (e.target.id === "item")
    return ruleClick("select", e.target.value, s, send, render);
  if (e.target.id === "q") {
    choice = +e.target.value;
    tick();
  }
};
document.onclick = async (e) => {
  const step = e.target.closest("[data-step]");
  if (step) {
    const row = $(step.getAttribute("aria-controls"));
    const index = cardIndex(row) + Number(step.dataset.step);
    row.children[index]?.scrollIntoView({ block: "nearest", inline: "center" });
    return;
  }
  if (e.target.id === "portrait" || e.target.id === "picture") {
    const kind = e.target.id,
      original = s;
    const file = await selectFile(kind);
    if (!file) return;
    if (kind === "picture" && original.pending?.id !== s.pending?.id)
      return notice("This question has closed");
    try {
      if (kind === "portrait") await uploadPortrait(file);
      else await picture(file, send, original);
    } catch {
      notice("Cannot read photo");
    }
    return;
  }
  if (e.target.id === "removePortrait") {
    if (
      await ask(
        "Remove team portrait?",
        "Remove photo",
        "Your seeker pin will show your initials instead.",
        "Crew",
      )
    )
      send("portrait", { image: null });
    return;
  }
  if (e.target.id === "copyCode") {
    try {
      await navigator.clipboard.writeText(auth.code);
      notice("Room code copied");
    } catch {
      notice("Room code · " + auth.code);
    }
    return;
  }
  const action = e.target.closest("[data-do]")?.dataset.do;
  if (!action) return;
  const [op, v] = action.split(":");
  if (op === "showQuestion") {
    if (tab !== "Map") {
      tab = "Map";
      render();
    }
    reveal("answerCard");
    return;
  }
  if (op === "showClue") {
    const index = Number(e.target.closest("[data-do]").dataset.value);
    showClue(s.history[index]);
    scrollTo(0, 0);
    return;
  }
  if (op === "tab") {
    tab = v;
    render();
    scrollTo(0, 0);
    return;
  }
  if (op === "rules")
    return ruleClick(
      v,
      e.target.closest("[data-do]").dataset.value,
      s,
      send,
      render,
      Date.now() - fixTime < 20000 ? pos : null,
      at,
    );
  if (op === "mark") {
    origin = at;
    render();
    return;
  }
  if (
    op === "caught" &&
    !(await ask(
      "End your turn?",
      "End turn",
      "Your banked time will be added to your score.",
      "Capture",
    ))
  )
    return;
  if (
    op === "discard" &&
    !(await ask("Discard this card?", "Discard", v, "Hider deck"))
  )
    return;
  send(
    op,
    op === "ask"
      ? { k: choice, b: at, a: origin }
      : op === "lock"
        ? { b: at }
        : op === "answer"
          ? { id: s.pending?.id }
          : { card: v },
  );
};
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && localStorage.room) send("sync");
});
if (auth) send("sync");
setInterval(() => {
  if (localStorage.room && !document.hidden) send("sync");
}, 4000);
setInterval(() => {
  tick();
  monitor();
}, 1000);
