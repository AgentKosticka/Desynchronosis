export const esc = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

export const clock = (seconds) =>
  [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");

export function initials(name) {
  const words = name.trim().split(/\s+/);
  const letters = words.length > 1
    ? [Array.from(words[0])[0], Array.from(words.at(-1))[0]]
    : Array.from(name.trim()).slice(0, 2);
  return letters.join("").toUpperCase();
}

export function portrait(s, i) {
  const src = s.portraits?.[i];
  return src
    ? `<img class="portrait" src="${esc(src)}" alt="">`
    : `<span class="portrait" aria-hidden="true">${esc(initials(s.players[i]))}</span>`;
}

// The room sends chat and game events as plain text in the same feed.
export function feedLine(s, line) {
  const separator = s.rules ? " · " : "  ·  ";
  const matches = s.players.filter((name) => line.startsWith(name + separator));
  if (matches.length !== 1) return `<div class="line">${esc(line)}</div>`;
  const [name] = matches;
  const i = s.players.indexOf(name);
  const message = line.slice(name.length + separator.length);
  return `<div class="message" data-team="${i}">${portrait(s, i)}
    <p><b>${esc(name)}${i === s.me ? " (you)" : ""}</b>${esc(message)}</p>
  </div>`;
}

// Keep team colours tied to the original seat, even after the host shuffles turns.
export function roster(s) {
  const order = s.order?.length ? s.order : s.players.map((_, i) => i);
  const rows = order.map((i, index) => {
    const role =
      s.phase === "Lobby" ? (i === 0 ? "Host" : "Joined")
      : s.phase === "Finished" ? "Team " + (index + 1)
      : i === s.round ? "Hider" : "Seeker";
    return `<li data-team="${i}">${portrait(s, i)}
      <div>${esc(s.players[i])}${i === s.me ? " (you)" : ""}
        <strong>${role}</strong></div></li>`;
  });
  return `<ol class="roster">${rows.join("")}</ol>`;
}

export function lobby(s, code) {
  const start = s.me !== 0
    ? "<p>Waiting for the host to start</p>"
    : s.players.length < 2
      ? "<p>Waiting for another team to join</p>"
      : s.rules
        ? '<button data-do="rules:start" class="wide">Shuffle and start</button>'
        : `<button data-do="start" class="go wide">Start with ${s.players.length} teams</button>`;
  return `<section class="inviteBox">
    <h2>Room code</h2>
    <div class="invite"><strong>${esc(code)}</strong>
      <button id="copyCode" aria-label="Copy room code">Copy</button>
    </div>
    ${roster(s)}${start}
  </section>`;
}

// Rank the longest single run for each team. A shared place skips the next place.
export function standings(scores) {
  const best = new Map();
  for (const { name, score } of scores)
    if (!best.has(name) || score > best.get(name)) best.set(name, score);
  let rank;
  return Array.from(best)
    .sort((a, b) => b[1] - a[1])
    .map(([name, score], i, sorted) => {
      if (!i || score !== sorted[i - 1][1]) rank = i + 1;
      return { name, score, rank };
    });
}

export function leaderboard(s) {
  if (!s.scores.length) return "";
  const best = standings(s.scores);
  const rows = best.map(({ name, score, rank }) => {
    const i = s.players.indexOf(name);
    const suffix = ["", "st", "nd", "rd"][rank] || "th";
    return `<li data-team="${i}">
      <span class="place" data-rank="${rank}">${rank}<sup>${suffix}</sup></span>
      <div><b>${clock(score)}</b><span>${esc(name)}</span></div>
      ${portrait(s, i)}
    </li>`;
  });
  const runs = best.length === s.scores.length ? "" : `<details class="runs">
    <summary>All hiding runs</summary>
    <ol>${s.scores.map(({ name, score }) =>
      `<li>${esc(name)} · ${clock(score)}</li>`).join("")}</ol>
    </details>`;
  return `<section class="leaderboard">
    <h2>${s.phase === "Finished" ? "Final scores" : "Leaderboard"}</h2>
    <ol>${rows.join("")}</ol>
  </section>${runs}`;
}
