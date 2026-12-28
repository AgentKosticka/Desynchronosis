import { book } from "./book.mjs";
import { icon, questionSymbol } from "./pictograms.mjs";
import { esc, portrait } from "./teams.mjs";

const categories = ["Matching", "Measuring", "Radar", "Thermometer", "Tentacle", "Photo"];

export function firstQuestion(category, size) {
  const index = book.findIndex((q) => q.cat === category && q.level <= size);
  return index < 0 ? 0 : index;
}

export function questionName(k) {
  return k === 49 ? "Custom radius" : book[k].title;
}

export function clueTitle(q) {
  if (q.k === 49) return q.meters >= 1000 ? q.meters / 1000 + " km" : q.meters + " m";
  return questionName(q.k);
}

export function requestStrip(q) {
  const cat = book[q.k].cat;
  const symbol = cat === "Radar" || cat === "Thermometer" ? icon(cat) : questionSymbol(q.k);
  return `<button data-do="showQuestion" data-value="${cat}" aria-controls="answerCard" title="Go to question">
    <span class="requestIcon" aria-hidden="true">${symbol}</span>
    <span class="requestTitle"><b>${cat}</b>${esc(clueTitle(q))}</span>
    <span id="requestTime" role="timer"></span>
  </button>`;
}

export function clueBoard(s) {
  if (!s.history.length) return "";
  const notes = s.history.map((q, index) => {
    const cat = book[q.k].cat;
    const photo = q.answer === "Photo attached";
    const action = photo ? "rules:photo" : "showClue";
    const value = photo ? esc(q.id) : index;
    const label = photo ? "View photo" : esc(q.answer);
    const detail = q.automatic ? " · Auto" : q.late ? " · Late" : "";
    return `<button class="note${photo ? " printPhoto" : ""}" data-do="${action}" data-value="${value}">
      <span class="noteType">${icon(cat)} ${cat}</span>
      <strong>${esc(clueTitle(q))}</strong>
      <span class="finding">${label}${detail}</span>
    </button>`;
  });
  return `<div id="clueBoard" tabindex="-1">
    <h2>Clue board</h2>
    <p>Tap a clue to see its question pin or open a photo.</p>
    <div class="evidence">
      <div class="wanted" data-team="${s.round}">
        <strong>Wanted</strong>${portrait(s, s.round)}<b>${esc(s.players[s.round])}</b>
      </div>
      ${notes.reverse().join("")}
    </div>
  </div>`;
}

export function reward(question, state, used = 0) {
  if (state.free) return "No draw";
  const draw = question.draw + (state.extra > 0 ? 1 : 0);
  return used
    ? `${used + 1} draws of ${draw} · Keep ${question.keep} each`
    : `Draw ${draw} · Keep ${question.keep}`;
}

// Both the guide and the live menu use the book's original indices, including repeats.
export function questionMenu(state, current, field) {
  const { size, history } = state;
  const chosen = book[current].cat;
  const groups = categories.map((cat) => {
    const q = book.find((item) => item.cat === cat && item.level <= size);
    if (!q) return "";
    return `<button data-do="rules:category" data-value="${cat}" aria-pressed="${cat === chosen}">
      ${icon(cat)}<span>${cat}<small>${state.disabled === cat ? "Blocked" : reward(q, state)}</small></span>
    </button>`;
  });
  const tiles = [], options = [];
  book.forEach((q, k) => {
    if (q.cat !== chosen || q.level > size) return;
    const used = history.filter((entry) => entry.k === k).length;
    const title = esc(questionName(k)) + (used ? " · " + used + " used" : "");
    tiles.push(`<button class="questionTile" data-do="rules:select" data-value="${k}"
      aria-pressed="${k === current}" aria-label="${title}" title="${title}">
      ${questionSymbol(k)}${used ? `<span class="uses">×${used}</span>` : ""}
    </button>`);
    options.push(`<option value="${k}" ${k === current ? "selected" : ""}>${title}</option>`);
  });
  return `<div class="questionMenu" data-value="${chosen}">
    <h2>Question menu</h2>
    <div class="families" role="group" aria-label="Categories">${groups.join("")}</div>
    <div class="tiles" role="group" aria-label="${chosen} questions">${tiles.join("")}</div>
    <select id="${field}" aria-label="Choose a question">${options.join("")}</select>
  </div>`;
}
