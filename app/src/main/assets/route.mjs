import { firstQuestion, questionMenu } from "./question-menu.mjs";
import { book } from "./book.mjs";

const $ = (id) => document.getElementById(id);
function page(host) {
  $("joining").setAttribute("aria-pressed", !host);
  $("hosting").setAttribute("aria-pressed", host);
  $("enter").hidden = host;
  $("host").hidden = !host;
  $("name").enterKeyHint = host ? "done" : "next";
}
$("hosting").onclick = () => page(true);
$("joining").onclick = () => page(false);
$("invite").oninput = ({ target }) => {
  const normalize = (s) => s.toUpperCase().replace(/[\s-]/g, "");
  const value = normalize(target.value);
  if (value !== target.value) {
    const caret = normalize(
      target.value.slice(0, target.selectionStart),
    ).length;
    target.value = value;
    target.setSelectionRange(caret, caret);
  }
};
const labels = {
  mode: "Game rules",
  cycles: "Hiding turns per team",
  center: "Playing area",
  level: "Boundary type",
  shape: "Hiding zone",
  guideSize: "Game size",
  hits: "Matching stops",
  size: "Game size",
  item: "Investigation book",
  topic: "Choose a question",
  q: "Choose a question",
};
const notes = {
  mode: [
    "Full deck, curses and a 5–20 minute answer window.",
    "Short rounds with automatic answers after 60 seconds.",
  ],
  size: [
    "All nearby stops · 30 minutes to hide",
    "Rail, metro, tram and bus hubs · 60 minutes",
    "Rail, metro and major hubs · 3 hours",
  ],
  cycles: [
    "Every team hides once.",
    "Two chances to set your best time.",
    "Three turns each. Allow a full day or more.",
  ],
};
function summary() {
  const book = $("mode").value === "book";
  $("cycles").parentElement.hidden = !book;
  $("duration").textContent = book
    ? ["30", "60", "180"][$("size").selectedIndex] +
      " minutes to hide each turn. The longest run wins."
    : "The server answers from the chosen stop after 60 seconds.";
}
const sheet = document.createElement("dialog");
sheet.id = "sheet";
sheet.setAttribute("aria-labelledby", "sheetTitle");
document.body.append(sheet);
function pick(s) {
  sheet.innerHTML =
    '<div class="top"><strong id="sheetTitle"></strong><button>Cancel</button></div><div class="choices"></div>';
  $("sheetTitle").textContent =
    labels[s.id] || s.getAttribute("aria-label") || "Choose an option";
  sheet.querySelector("button").onclick = () => sheet.close();
  sheet.onclick = (e) => {
    if (e.target === sheet) sheet.close();
  };
  for (const o of s.options) {
    if (o.hidden) continue;
    const b = document.createElement("button");
    b.disabled = o.disabled;
    b.textContent = o.text;
    b.setAttribute("aria-pressed", o.selected);
    const hint = notes[s.id]?.[o.index];
    if (hint && (s.id !== "size" || $("mode").value === "book")) {
      const t = document.createElement("small");
      t.textContent = hint;
      b.append(t);
    }
    b.onclick = () => {
      sheet.close();
      const live = s.isConnected ? s : $(s.id);
      if (
        !live ||
        ![...live.options].some((x) => x.value === o.value && !x.disabled)
      )
        return;
      live.value = o.value;
      live.dispatchEvent(new Event("input", { bubbles: true }));
      live.dispatchEvent(new Event("change", { bubbles: true }));
      refresh();
    };
    sheet.lastChild.append(b);
  }
  sheet.showModal();
  sheet
    .querySelector("[aria-pressed=true]")
    ?.scrollIntoView({ block: "nearest" });
}
function refresh() {
  for (const s of document.querySelectorAll("select:not([multiple])")) {
    let b = s.nextElementSibling;
    if (!b?.classList.contains("picker")) {
      b = document.createElement("button");
      b.type = "button";
      b.className = "picker";
      b.setAttribute("aria-haspopup", "dialog");
      b.onclick = () => pick(s);
      s.after(b);
      s.classList.add("enhanced");
    }
    const name =
      s.selectedOptions[0]?.text ||
      (s.id === "center" ? "Imported stops" : "No matching stops");
    if (b.textContent !== name) b.textContent = name;
    b.setAttribute("aria-label", (labels[s.id] || "Choose") + ", " + name);
    b.hidden = s.hidden;
    b.disabled = s.disabled || !s.options.length;
  }
}
summary();
document.addEventListener("change", () => {
  summary();
  refresh();
});
document.addEventListener("input", (e) => {
  if (["term", "center"].includes(e.target.id)) refresh();
});

new MutationObserver((records) => {
  if (
    records.some(
      (r) =>
        r.target.tagName === "SELECT" ||
        [...r.addedNodes].some(
          (n) => n.tagName === "SELECT" || n.querySelector?.("select"),
        ),
    )
  )
    refresh();
}).observe(document.body, {
  childList: true,
  subtree: true,
  attributes: true,
  attributeFilter: ["disabled", "hidden"],
});
refresh();

const guideSize = () => Number($("guideSize").value);
$("guideSize").onchange = () => browse(0);
$("size").addEventListener("change", () => {
  $("guideSize").value = $("size").value;
  browse(0);
});
function browse(k) {
  const q = book[k];
  $("available").textContent =
    book.filter((item) => item.level <= guideSize()).length +
    " questions · " +
    (guideSize() === 3 ? 20 : 10) +
    " min for photos · 5 min for other answers";
  $("families").innerHTML = questionMenu(
    { size: guideSize(), history: [] },
    k,
    "topic",
  );
  const level = document.createElement("small");
  level.textContent = ["", "All sizes", "Medium and large", "Large only"][
    q.level
  ];
  const help = document.createElement("p");
  help.textContent =
    q.help ||
    (q.cat === "Radar"
      ? "Ask whether the hider is within this radius of your pin."
      : "Move the selected distance, then share your end pin.");
  $("browse").replaceChildren(level, help);
}
$("families").onclick = (e) => {
  e.stopPropagation();
  const b = e.target.closest("[data-do]");
  if (!b) return;
  const category = b.dataset.do === "rules:category";
  browse(
    category
      ? firstQuestion(b.dataset.value, guideSize())
      : Number(b.dataset.value),
  );
  const group = category ? ".families" : ".tiles";
  $("families")
    .querySelector(group + " [aria-pressed=true]")
    ?.focus({ preventScroll: true });
  if (!category) $("browse").scrollIntoView({ block: "nearest" });
};
$("families").onchange = (e) => {
  if (e.target.id === "topic") browse(Number(e.target.value));
};
browse(0);
