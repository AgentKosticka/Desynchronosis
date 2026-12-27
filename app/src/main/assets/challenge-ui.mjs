import { ask, choose, entry, destination, selectFile } from "./dialogs.mjs";
import { names, curse } from "./pack.mjs";
import { distance } from "./geo.mjs";
const escape = (x) =>
  String(x)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const button = (op, v, label) =>
  '<button data-do="rules:' +
  op +
  '" data-value="' +
  v +
  '">' +
  escape(label) +
  "</button>";
const countdown = (t) => '<strong data-end="' + t + '"></strong>';
const mazes = new Map();
let watching = false,
  remaining = 0,
  previousRoll,
  stepAction;
function stepsLabel() {
  const label = document.getElementById("stepsLeft");
  if (label)
    label.textContent = watching
      ? remaining + " steps left · foreground sensor"
      : "Count steps manually or enable the phone sensor";
}
window.stepStatus = (ok) => {
  watching = ok;
  if (!ok)
    notice("Step detector unavailable or permission denied. Count manually.");
  stepsLabel();
};
window.stepTaken = () => {
  if (!watching || !stepAction || remaining <= 0) return;
  remaining--;
  stepsLabel();
  if (!remaining) stepAction();
};
export function stepSync(s, send) {
  const a =
    s?.rules &&
    s.me !== s.round &&
    !s.rest &&
    s.phase === "Search" &&
    s.active.find((x) => x.card === names[17]);
  if (!a) {
    if (watching) {
      watching = false;
      Phone.watchSteps(false);
    }
    stepAction = null;
    return;
  }
  const key = a.id + ":" + (a.rolls || 0);
  if (key !== previousRoll) {
    remaining = a.steps || 0;
    previousRoll = key;
  }
  stepAction = () =>
    send("challenge", { id: a.id, task: "steps", roll: a.rolls || 0 });
  stepsLabel();
}
function grid(key, walls) {
  if (!mazes.has(key)) mazes.set(key, walls ? [0] : Array(144).fill("0"));
  const data = mazes.get(key);
  return (
    "<p>" +
    (walls
      ? "Trace from A to B. Tap an earlier tile to backtrack."
      : "Tap cells to add or remove walls. Leave a path from A to B.") +
    '</p><div class="maze">' +
    Array.from(
      { length: 144 },
      (_, i) =>
        '<button class="' +
        ((walls ? walls[i] : data[i]) === "1"
          ? "wall"
          : walls && data.includes(i)
            ? "route"
            : "") +
        '" data-do="rules:cell" data-value="' +
        key +
        "_" +
        i +
        '">' +
        (i === 0 ? "A" : i === 143 ? "B" : "") +
        "</button>",
    ).join("") +
    "</div>"
  );
}
export function prepPanel(s) {
  const p = s.prep;
  if (!p) return "";
  const id = "draft" + p.since;
  return (
    '<section class="task"><h2>' +
    escape(names[p.n]) +
    "</h2>" +
    (p.n === 23
      ? countdown(p.until) + grid(id)
      : p.n === 8
        ? "Filming limit · " + countdown(p.until)
        : p.height +
          " rocks · stable in " +
          countdown(p.placed + 5000) +
          button("prepare", 14, "Add rock")) +
    "<p>Play the card again to finish.</p></section>"
  );
}
export function timers(now) {
  for (const el of document.querySelectorAll("[data-end]")) {
    const t = Math.max(0, Math.ceil((Number(el.dataset.end) - now) / 1000));
    el.textContent = Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0");
  }
}
export function challengePanel(s, hide) {
  let html = hide ? "" : button("pin", "", "Share current pin with hider");
  for (const a of s.active) {
    const n = names.indexOf(a.card),
      b = (task, label) => button("challenge", a.id + "_" + task, label);
    let body = "<p>" + escape(curse(a.card, s.size).effect) + "</p>";
    if (a.block !== "none")
      body +=
        "<b>" +
        (a.block === "both"
          ? "Transit and questions blocked"
          : "Questions blocked") +
        "</b>";
    if (a.expires) body += "<p>Remaining · " + countdown(a.expires) + "</p>";
    if (a.result) body += "<p>" + escape(a.result) + "</p>";
    if (a.price) body += "<p>Beat MSRP " + a.price + "</p>";
    if (a.animal) body += "<p>Match · " + escape(a.animal) + "</p>";
    if (n === 3)
      body +=
        "<p>At least " +
        (s.players.length - 1) * 2 +
        " L for " +
        (s.players.length - 1) +
        " solo seekers. Add 2 L for each additional team member.</p>";
    if (a.left) body += "<p>" + a.left + " questions remaining</p>";
    if (n === 6)
      for (const d of a.doors || [])
        body +=
          "<div>" + escape(d.door) + " · " + countdown(d.until) + "</div>";
    if (n === 18 && a.pattern)
      body +=
        "<h2>" +
        escape(a.pattern) +
        "</h2><p>Misses " +
        a.errors +
        "/7 · " +
        escape(a.guesses.join(", ")) +
        "</p>" +
        (a.retry
          ? (a.losses >= s.size ? "Automatic clear" : "Retry") +
            " in " +
            countdown(a.retry)
          : "");
    if (n === 8)
      body +=
        "<p>Target " +
        Math.ceil(a.duration / 1000) +
        " s " +
        (a.since ? countdown(a.since + a.duration) : "") +
        "</p>";
    if (n === 11 && a.destination)
      body +=
        "<p>Visit " +
        a.destination.join(", ") +
        " · " +
        a.photos.length +
        "/3 photos</p>" +
        (a.arrival ? countdown(a.arrival + a.duration) : "");
    if (n === 14)
      body +=
        "<p>Rocks " +
        a.height +
        "/" +
        a.goal +
        " " +
        (a.placed ? countdown(a.placed + 5000) : "") +
        "</p>";
    if (!hide && a.n == null && a.block !== "none")
      body += b("legacy", "Confirm pre-update physical challenge");
    else if (!hide) {
      if (n === 6) body += b("door", "Roll for visible entrance");
      if (n === 17)
        body +=
          "<p id=stepsLeft></p>" +
          b("steps", "Roll next steps") +
          button("sensor", "", "Toggle step detector");
      if (n === 18 && a.pattern && !a.retry)
        body += b("guess", "Guess letter or word");
      if (n === 23 && a.grid)
        body += grid(a.id, a.grid) + b("solve", "Submit route");
      if (n === 8)
        body +=
          b("start", a.since ? "Restart filming" : "Start filming") +
          (a.since ? b("finish", "Bird stayed in frame") : "");
      if (n === 11 && a.destination)
        body += !a.arrival
          ? b("arrive", "Check in at destination")
          : a.photos.length < 3
            ? b("photo", "Send visit photo")
            : b("finish", "Collected souvenir");
      if (n === 14)
        body +=
          (a.height < a.goal
            ? b("layer", "Placed rock")
            : b("finish", "Stack standing")) + b("reset", "Stack fell");
      if ([0, 4, 9].includes(n)) body += b("photo", "Send matching photo");
      if (n === 19) body += b("roll", "Report physical roll");
      const labels = {
        3: "Acquired required liquid",
        5: "Egg acquired",
        12: "Purchase or entry completed",
        13: "Exited at next stop",
        15: "Visited qualifying restaurant",
        16: "Lemons attached",
      };
      if (labels[n]) body += b("physical", labels[n]);
    }
    html +=
      '<details class="task" open><summary>' +
      escape(a.card) +
      "</summary>" +
      body +
      "</details>";
  }
  if (s.evidence?.length)
    html +=
      "<details><summary>Challenge photos (" +
      s.evidence.length +
      ")</summary>" +
      s.evidence
        .map((id, i) => button("photo", id, "Photo " + (i + 1)))
        .join(" ") +
      "</details>";
  return html;
}
async function attach(send, op, data, encode) {
  const file = await selectFile("proof");
  if (!file) return;
  try {
    send(op, { ...data, photo: await encode(file) });
  } catch {
    notice("Cannot read image");
  }
}
const animal = () =>
  choose(
    ["fish", "bird", "mammal", "reptile", "amphibian", "bug"],
    "Animal group",
    "Choose the group shown in the photo.",
    "Curse challenge",
  );
export async function controls(op, v, s, send, render, pos, encode) {
  if (op === "sensor") {
    if (watching) {
      watching = false;
      Phone.watchSteps(false);
      stepsLabel();
    } else Phone.watchSteps(true);
    return true;
  }
  if (op === "pin") {
    if (pos) send(op, { point: pos });
    else notice("Waiting for current GPS");
    return true;
  }
  if (op === "prepare") {
    send(op, { n: Number(v) });
    return true;
  }
  if (op === "cell") {
    const [key, index] = v.split("_"),
      i = Number(index),
      data = mazes.get(key);
    if (key.startsWith("draft")) {
      if (i && i !== 143) data[i] = data[i] === "0" ? "1" : "0";
    } else {
      const a = s.active.find((a) => a.id === key),
        last = data.at(-1);
      if (data.includes(i)) data.splice(data.indexOf(i) + 1);
      else if (
        a.grid[i] === "0" &&
        Math.abs((i % 12) - (last % 12)) +
          Math.abs(Math.floor(i / 12) - Math.floor(last / 12)) ===
          1
      )
        data.push(i);
    }
    render();
    return true;
  }
  if (op !== "challenge") return false;
  const [id, task] = v.split("_"),
    a = s.active.find((x) => x.id === id),
    data = { id, task };
  if (task === "steps") {
    if (watching && remaining > 0) {
      notice("Finish the current steps first");
      return true;
    }
    data.roll = a.rolls || 0;
  }
  if (task === "door" && !(data.door = await entry("door"))) return true;
  if (task === "guess" && !(data.guess = await entry("guess"))) return true;
  if (task === "solve") data.path = mazes.get(id);
  if (task === "roll") {
    data.result = await choose(
      [1, 2, 3, 4, 5, 6],
      "What did you roll?",
      "Select the face of the physical die after it travelled at least 30 m.",
      "Dice",
    );
    if (!data.result) return true;
    data.travelled = true;
  }
  if (task === "physical" || task === "finish" || task === "legacy")
    data.physical = true;
  if (a.destination) data.point = pos;
  if (task === "photo") {
    if (
      a.price &&
      !(data.price = await entry(
        "price",
        "Use the same currency as the original car.",
      ))
    )
      return true;
    if (a.animal && !(data.animal = await animal())) return true;
    attach(send, op, data, encode);
  } else send(op, data);
  return true;
}
export async function castCard(s, info, data, pos, send, encode) {
  const n = info.n;
  if ([8, 14, 23].includes(n)) {
    if (s.prep?.n !== n) {
      send("prepare", { n });
      return;
    }
    if (n === 23) data.grid = mazes.get("draft" + s.prep.since).join("");
  }
  if ([1, 11].includes(n)) {
    if (!s.pin || !pos)
      return notice("Need current GPS and a recent seeker pin");
    data.pin = s.pin.at;
    const d = distance(pos, s.pin.point);
    if (n === 1) {
      if (d < [1600, 8000, 48000][s.size - 1])
        return notice("Seekers are too close");
      data.inRange = true;
    } else {
      data.destination = await destination(s.pin.point, s.zone, pos);
      if (!data.destination) return;
      data.farther = true;
    }
  }
  if (n === 18) {
    data.word = await entry("word");
    if (!data.word) return;
  }
  if ([3, 9, 10, 11, 13, 15].includes(n)) {
    if (
      !(await ask(
        {
          3: "Are seekers within 300 m of water?",
          5: "Is the end game still to come?",
          9: "Are seekers outside?",
          10: "Have you assembled the printed cutouts?",
          11: "Is the place public and are seekers off transit?",
          13: "Are seekers travelling away from you?",
          15: "Are you at a qualifying restaurant?",
          16: "Is the end game still to come?",
        }[n],
        "Yes, continue",
        "",
        "Casting condition",
      ))
    )
      return;
    data.physical = true;
  }
  if (n === 0 && !(data.price = await entry("price"))) return;
  if (n === 4 && !(data.animal = await animal())) return;
  if ([0, 4, 9, 10].includes(n)) attach(send, "card", data, encode);
  else send("card", data);
}
