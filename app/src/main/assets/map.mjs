import { zoneRing, zoneSpan } from "./geometry.mjs";
import { createMask } from "./mask.mjs";
import { compatible, supported } from "./investigate.mjs";
import { localModel } from "./atlas.mjs";
import { initials } from "./teams.mjs";
import { icon } from "./pictograms.mjs";
import { book } from "./book.mjs";
import { clueTitle } from "./question-menu.mjs";
import { clue } from "./geo.mjs";
let compiled = [],
  version = "",
  compiling = false,
  dots,
  possible = [];
async function compile(s, stops, signature) {
  const list = [];
  for (const q of s.history) {
    if (!supported(q.k) || ["Null", "Veto"].includes(q.answer)) continue;
    const m = await localModel(q, { ...s, stops });
    if (!m || m.empty) continue;
    if (
      m.options &&
      !m.options.includes(q.answer) &&
      q.answer !== "Out of reach"
    )
      continue;
    list.push([m, q]);
  }
  if (version !== signature) return;
  compiling = false;
  compiled = list;
  paint(board, state);
}
let map,
  points,
  mask,
  you,
  board,
  state,
  routes,
  highlight,
  fitOnLoad = true,
  clean = false;
export function paint(stops, s) {
  if (state?.phase !== s.phase) fitOnLoad = true;
  board = stops;
  state = s;
  if (highlight && !s.history.some((q) => q.id === highlight.id))
    highlight.popup.remove();
  const signature = s.rules ? s.history.map((q) => q.id).join(",") : "";
  if (signature !== version) {
    version = signature;
    compiled = [];
    compiling = !!signature;
    if (signature) queueMicrotask(() => compile(s, stops, signature));
  }
  if (!map) {
    map = L.map("map", {
      maxZoom: 19,
      zoomSnap: 0.25,
      attributionControl: false,
      fadeAnimation: false,
    });
    fitStops();
    L.control.attribution({ prefix: false }).addTo(map);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '<a href="https://www.openstreetmap.org/copyright" aria-label="OpenStreetMap copyright and licence">© OpenStreetMap</a>',
    }).addTo(map);
    points = L.layerGroup().addTo(map);
    mask = createMask(map);
    const toggle = document.getElementById("smoothBoard");
    toggle.checked = localStorage.getItem("smoothBoard") !== "0";
    toggle.onchange = () => {
      localStorage.setItem("smoothBoard", toggle.checked ? "1" : "0");
      mask.updateMask(board, state, compiled, possible, toggle.checked);
    };
    dots = L.layerGroup().addTo(map);
    routes = L.layerGroup().addTo(map);
    addControls();
    map.on("moveend", stations);
    map.on("dragstart zoomstart", () => {
      fitOnLoad = false;
    });
  }
  map.invalidateSize();
  points.clearLayers();
  if (s.polygons)
    L.polygon(s.polygons, {
      color: "#192637",
      weight: 2,
      fill: false,
      interactive: false,
    }).addTo(points);
  routes.clearLayers();
  if (you && !s.localGPS) {
    you.remove();
    you = null;
  }
  if (s.rules) {
    for (const a of s.active)
      if (a.destination)
        L.circle(a.destination, {
          radius: 50,
          color: "#de2530",
          fillOpacity: 0.22,
        })
          .bindTooltip("Visit destination")
          .addTo(points);
    for (const [member, route] of Object.entries(s.tracks || {})) {
      if (!route.length || Number(member) === s.round) continue;
      if (route.length > 1) {
        L.polyline(route, {
          color: "#192637",
          weight: 5,
          interactive: false,
        }).addTo(routes);
        L.polyline(route, {
          color: "white",
          weight: 2,
          dashArray: "5 7",
          interactive: false,
        }).addTo(routes);
      }
      playerPin(
        s,
        Number(member),
        route.at(-1),
        "Last shared seeker pin",
      ).addTo(routes);
    }
  }
  let left = 0;
  possible = stops.map((p, i) => {
    const ok = s.rules
      ? compiled.every(([m, q]) => compatible(m, q, p, zoneSpan(s)))
      : s.history.every((q) => clue(stops, q, i) === q.answer);
    if (ok) left++;
    return ok;
  });
  if (fitOnLoad) {
    fitStops();
    // On rejoining a search the atlas can still be loading. Fit again once ready.
    fitOnLoad = compiling;
  }
  stations();
  mask.updateMask(
    board,
    state,
    compiled,
    possible,
    document.getElementById("smoothBoard").checked,
  );
  const stats = document.getElementById("remaining");
  const count = document.createElement("b");
  count.textContent = left + " of " + board.length + " stops possible";
  stats.replaceChildren(count);
  if (s.rules && s.history.length) {
    const mapped = document.createElement("span");
    mapped.textContent =
      compiled.length +
      (compiled.length === 1 ? " mapped clue" : " mapped clues");
    stats.append(mapped);
  }
  return left;
}

// Replay only the public positions recorded with a released question.
export function showClue(q) {
  if (!map || !q?.point) return;
  fitOnLoad = false;
  highlight?.popup.remove();
  const cat = book[q.k].cat;
  const drawing = L.featureGroup().addTo(map);
  const ink = { color: "#1d2c3e", weight: 3, interactive: false };
  const point = (p) =>
    L.circleMarker(p, {
      ...ink,
      radius: 7,
      fillColor: "white",
      fillOpacity: 1,
    }).addTo(drawing);
  if (cat === "Radar") {
    L.circle(q.point, {
      ...ink,
      radius: q.meters,
      fillOpacity: 0.06,
      dashArray: "6 4",
    }).addTo(drawing);
  } else if (q.to) {
    L.polyline([q.point, q.to], { ...ink, weight: 5 }).addTo(drawing);
    L.polyline([q.point, q.to], {
      ...ink,
      color: "#ffbf40",
      dashArray: "6 5",
    }).addTo(drawing);
    point(q.to);
  }
  point(q.point);
  map.fitBounds(drawing.getBounds(), {
    paddingTopLeft: [55, 94],
    paddingBottomRight: [65, 30],
    maxZoom: 15,
    animate: false,
  });
  const text = document.createElement("b");
  text.textContent = cat + " · " + clueTitle(q) + " · " + q.answer;
  const popup = L.popup({
    className: "clueTag",
    maxWidth: 198,
    offset: [0, -6],
  })
    .setContent(text)
    .setLatLng(q.point)
    .openOn(map);
  highlight = { id: q.id, popup };
  popup.once("remove", () => {
    drawing.remove();
    highlight = null;
  });
}

function playerPin(s, member, point, title, privateStop = false) {
  const pin = document.createElement("div");
  const badge = document.createElement("i");
  const src = s.portraits?.[member];
  if (src) {
    const photo = new Image();
    photo.src = src;
    photo.alt = "";
    badge.append(photo);
  } else {
    const letters = document.createElement("span");
    letters.textContent = initials(s.players[member]);
    badge.append(letters);
  }
  const tag = document.createElement("b");
  tag.textContent = privateStop ? "Hider" : s.players[member];
  pin.append(badge, tag);
  const label = document.createElement("b");
  label.textContent = title;
  return L.marker(point, {
    icon: L.divIcon({
      className: privateStop ? "playerPin privateStop" : "playerPin",
      iconSize: [76, 77],
      iconAnchor: [38, 77],
      tooltipAnchor: [0, -76],
      html: pin,
    }),
    zIndexOffset: 500,
    title,
  }).bindTooltip(label, { className: "stationTag", direction: "top" });
}
function stations() {
  if (!dots) return;
  dots.clearLayers();
  const groups = [];
  const cells = new Map();
  const viewport = map.getBounds().pad(0.35);
  const gap = map.getZoom() >= 16 ? 0 : map.getZoom() >= 14 ? 14 : 28;
  board.forEach((p, i) => {
    const target = state.me === state.round && i === state.target;
    if (
      (!possible[i] && !target) ||
      (!target && !viewport.contains([p[0], p[1]]))
    )
      return;
    const pt = map.project(p.slice(0, 2));
    if (target || !gap) {
      groups.push({ pt, target, ids: [i] });
      return;
    }
    // Count only nearby clusters. Scanning every group for each stop scales poorly on national boards.
    const x = Math.floor(pt.x / gap),
      y = Math.floor(pt.y / gap);
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++) {
        const group = cells
          .get(x + dx + "," + (y + dy))
          ?.find((g) => g.pt.distanceTo(pt) < gap);
        if (group) {
          group.ids.push(i);
          return;
        }
      }
    const group = { pt, target, ids: [i] },
      key = x + "," + y;
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(group);
    groups.push(group);
  });
  for (const { ids, target } of groups) {
    const p = board[ids[0]],
      ll = p.slice(0, 2);
    if (ids.length > 1) {
      const count = String(ids.length);
      L.marker(ll, {
        icon: L.divIcon({
          className: "stopCount",
          html: count,
          iconSize: [24, 24],
        }),
        title: count + " possible stops. Tap to zoom",
        zIndexOffset: -1500,
      })
        .on("click", () => map.setView(ll, map.getZoom() + 2))
        .addTo(dots);
      continue;
    }
    if (target) {
      // Only the hider receives a target. This pin is their chosen station, never a GPS fix.
      const pin = playerPin(
        state,
        state.me,
        ll,
        "Private stop · " + p[2],
        true,
      ).addTo(dots);
      const options = { color: "#e02730", interactive: false };
      const zone = (
        state.shape && state.shape !== "circle"
          ? L.polygon(zoneRing(ll, state), options)
          : L.circle(ll, { ...options, radius: state.zone || 250 })
      ).addTo(dots);
      pin.on("click", () =>
        map.fitBounds(zone.getBounds(), { padding: [35, 35], maxZoom: 19 }),
      );
      continue;
    }
    const label = document.createElement("b");
    label.textContent = p[2];
    L.circleMarker(ll, {
      radius: map.getZoom() >= 15 ? 5 : 3.5,
      color: "#192637",
      fillColor: "white",
      fillOpacity: 1,
      weight: 1.75,
    })
      .bindTooltip(label, { className: "stationTag", direction: "top" })
      .addTo(dots);
  }
}
function fitStops() {
  highlight?.popup.remove();
  const live = board.filter((p, i) => possible[i]);
  map.fitBounds(
    (live.length ? live : board).map((p) => p.slice(0, 2)),
    { padding: [30, 30], maxZoom: 16, animate: false },
  );
}
function addControls() {
  const control = L.control({ position: "topright" });
  control.onAdd = () => {
    const div = L.DomUtil.create("div", "mapTools");
    L.DomEvent.disableClickPropagation(div);
    const expand = L.DomUtil.create("button", "", div);
    const home = L.DomUtil.create("button", "", div);
    const layers = L.DomUtil.create("button", "", div);
    function name(button, symbol, label) {
      button.innerHTML = icon(symbol);
      button.title = label;
      button.setAttribute("aria-label", label);
    }
    name(layers, "hidePins", "Hide pins");
    layers.onclick = () => {
      highlight?.popup.remove();
      clean = !clean;
      name(
        layers,
        clean ? "pins" : "hidePins",
        clean ? "Show pins" : "Hide pins",
      );
      for (const layer of [dots, routes])
        if (clean) layer.remove();
        else layer.addTo(map);
    };
    name(expand, "expand", "Expand map");
    name(home, "fit", "Fit stops");
    expand.setAttribute("aria-expanded", "false");
    const container = map.getContainer();
    expand.onclick = () => {
      const big = container.classList.toggle("expanded");
      name(expand, big ? "close" : "expand", big ? "Close map" : "Expand map");
      expand.setAttribute("aria-expanded", String(big));
      map.invalidateSize({ animate: false });
      fitStops();
    };
    home.onclick = fitStops;
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && container.classList.contains("expanded"))
        expand.click();
    });
    return div;
  };
  control.addTo(map);
}
export function locate(p) {
  if (!map) return;
  if (!you)
    you = L.circleMarker(p, {
      radius: 6,
      color: "white",
      fillOpacity: 1,
      fillColor: "#166beb",
    }).addTo(map);
  you.setLatLng(p);
}
