import { createMask } from "./mask.mjs";
import { model, compatible, supported } from "./investigate.mjs";
let compiled = [],
  version = "",
  dots,
  possible = [];
async function compile(s, stops, signature) {
  const load = async (key) => {
    const res = await fetch("geo/" + key + ".json");
    if (!res.ok) throw Error("Missing atlas layer");
    return res.json();
  };
  const list = [];
  for (const q of s.history) {
    if (!supported(q.k) || ["Null", "Veto"].includes(q.answer)) continue;
    try {
      const m = await model(q, { ...s, stops }, load);
      if (m && !m.empty) list.push([m, q]);
    } catch {}
  }
  if (version !== signature) return;
  compiled = list;
  paint(board, state);
}
import { clue } from "./geo.mjs";
let map,
  points,
  mask,
  you,
  board,
  state,
  routes,
  clean = false;
export function paint(stops, s) {
  board = stops;
  state = s;
  const signature = s.rules ? s.history.map((q) => q.id).join(",") : "";
  if (signature !== version) {
    version = signature;
    compiled = [];
    if (signature) queueMicrotask(() => compile(s, stops, signature));
  }
  if (!map) {
    map = L.map("map", {
      maxZoom: 19,
      attributionControl: false,
      fadeAnimation: false,
    }).fitBounds(
      stops.map((p) => p.slice(0, 2)),
      { padding: [24, 24] },
    );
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
    map.on("zoomend", stations);
  }
  map.invalidateSize();
  points.clearLayers();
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
      const pin = document.createElement("div");
      const badge = document.createElement("i");
      const src = s.portraits?.[member];
      if (src) {
        const image = new Image();
        image.src = src;
        image.alt = "";
        badge.append(image);
      } else {
        const initials = document.createElement("span");
        initials.textContent = s.players[member]
          .trim()
          .slice(0, 2)
          .toUpperCase();
        badge.append(initials);
      }
      const tag = document.createElement("b");
      tag.textContent = s.players[member];
      pin.append(badge, tag);
      L.marker(route.at(-1), {
        icon: L.divIcon({
          className: "seekerPin",
          iconSize: [80, 70],
          iconAnchor: [40, 70],
          html: pin,
        }),
        title: "Last shared seeker pin",
      })
        .bindTooltip("Last shared seeker pin")
        .addTo(routes);
    }
  }
  let left = 0;
  possible = stops.map((p, i) => {
    const ok = s.rules
      ? compiled.every(([m, q]) => compatible(m, q, p, s.zone))
      : s.history.every((q) => clue(stops, q, i) === q.answer);
    if (ok) left++;
    return ok;
  });
  stations();
  mask.updateMask(
    board,
    state,
    compiled,
    possible,
    document.getElementById("smoothBoard").checked,
  );
  const label = document.getElementById("remaining");
  if (label && s.rules)
    label.textContent =
      left +
      " of " +
      board.length +
      " stations possible · " +
      compiled.length +
      " mapped clues";
  return left;
}
function stations() {
  if (!dots) return;
  dots.clearLayers();
  const groups = [];
  const gap = map.getZoom() >= 16 ? 0 : map.getZoom() >= 14 ? 14 : 28;
  board.forEach((p, i) => {
    const target = i === state.target;
    if (!possible[i] && !target) return;
    const pt = map.project(p.slice(0, 2));
    const group =
      !target &&
      gap &&
      groups.find((g) => !g.target && g.pt.distanceTo(pt) < gap);
    if (group) group.ids.push(i);
    else groups.push({ pt, target, ids: [i] });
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
    const label = document.createElement("b");
    label.textContent = p[2];
    L.circleMarker(ll, {
      radius: target ? 7 : map.getZoom() >= 15 ? 5 : 3.5,
      color: "#192637",
      fillColor: target ? "#ff393e" : "white",
      fillOpacity: 1,
      weight: 1.75,
    })
      .bindTooltip(label, { className: "stationTag", direction: "top" })
      .addTo(dots);
    if (target)
      L.circle(ll, {
        radius: state.zone || 250,
        color: "#e02730",
        interactive: false,
      }).addTo(dots);
  }
}
function addControls() {
  const control = L.control({ position: "topright" });
  control.onAdd = () => {
    const div = L.DomUtil.create("div", "mapTools");
    L.DomEvent.disableClickPropagation(div);
    const expand = L.DomUtil.create("button", "", div);
    const home = L.DomUtil.create("button", "", div);
    const layers = L.DomUtil.create("button", "", div);
    layers.textContent = "Hide pins";
    layers.onclick = () => {
      clean = !clean;
      layers.textContent = clean ? "Show pins" : "Hide pins";
      for (const layer of [dots, routes])
        if (clean) layer.remove();
        else layer.addTo(map);
    };
    const fit = () => {
      const live = board.filter((p, i) => possible[i]);
      map.fitBounds(
        (live.length ? live : board).map((p) => p.slice(0, 2)),
        { padding: [36, 40], maxZoom: 16, animate: false },
      );
    };
    expand.textContent = "Expand";
    home.textContent = "Fit stops";
    expand.setAttribute("aria-expanded", "false");
    const container = map.getContainer();
    expand.onclick = () => {
      const big = container.classList.toggle("expanded");
      expand.textContent = big ? "Close" : "Expand";
      expand.setAttribute("aria-expanded", String(big));
      map.invalidateSize({ animate: false });
      fit();
    };
    home.onclick = fit;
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
