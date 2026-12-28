import { board, enclosed, nearest, findStops } from "./transit.mjs";
import {
  zoneRing,
  validShape,
  simpleRing,
  validPoint,
  zoneLabel,
} from "./geometry.mjs";
import { distance } from "./geo.mjs";

const $ = (id) => document.getElementById(id);
const fold = (s) =>
  s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
const types = {
  2: "Country",
  4: "Kraj",
  5: "Okres",
  6: "ORP",
  7: "POÚ",
  8: "Municipality",
  9: "City district",
  10: "Local division",
};
const read = async (key) => {
  const r = await fetch("borders/" + key + ".json");
  if (!r.ok) throw Error("Boundary data unavailable");
  return r.json();
};

export function planner(london, change) {
  let source,
    center,
    selected,
    vertices = [],
    catalog,
    token = 0,
    waiting,
    nearestOrigin;
  let outline = [],
    preview;
  let name = "",
    network = "",
    customRadius = false,
    customZone = false;
  const mode = () => $("center").value;
  const size = () => +$("size").value;
  const map = L.map("planner", {
    attributionControl: false,
    scrollWheelZoom: false,
  }).setView([49.82, 15.46], 6);
  L.control.attribution({ prefix: false }).addTo(map);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution:
      '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>',
  }).addTo(map);
  const overlay = L.layerGroup().addTo(map);
  const ink = {
    color: "#1d2c3e",
    weight: 2,
    fillOpacity: 0.09,
    interactive: false,
  };
  const dot = (p, c) =>
    L.circleMarker(p, {
      ...ink,
      radius: 5,
      color: "white",
      fillColor: c,
      fillOpacity: 1,
    }).addTo(overlay);
  function reset() {
    if (!customRadius) $("radius").value = [0, 3, 10, 50][size()];
    if (!customZone)
      $("zoneSize").value =
        $("mode").value === "quick" ? 250 : size() === 3 ? 800 : 400;
  }
  function update(fit = false) {
    overlay.clearLayers();
    const kind = mode(),
      zone = +$("zoneSize").value,
      custom = $("shape").value === "custom";
    const shape = custom ? outline : $("shape").value;
    const wasZoomed = $("zoomZone").textContent === "Show playing area";
    const valid =
      $("zoneSize").checkValidity() && zone > 0 && validShape(shape);
    $("customZone").hidden = !custom;
    $("zoneOutline").setAttribute(
      "points",
      outline
        .map(([y, x]) => [100 + 100 * x, 100 - 100 * y].join(","))
        .join(" "),
    );
    preview = null;
    $("zoomZone").hidden = true;
    $("zoomZone").textContent = "Preview zone";
    $("pointTools").hidden = kind !== "point";
    $("adminTools").hidden = kind !== "admin";
    $("drawTools").hidden = kind !== "draw";
    $("zoneLabel").textContent = custom
      ? "Station to grid edge in metres"
      : shape === "square"
        ? "Center to side in metres"
        : shape === "circle"
          ? "Radius in metres"
          : "Center to corner in metres";
    $("zoneHelp").textContent = !validShape(shape)
      ? "Draw 3–64 corners around the dot without crossing edges."
      : valid
        ? zoneLabel({ zone, shape }) +
          " at every playable stop. The red outline previews one zone."
        : "Use a whole number from 1 to 50,000.";
    $("criteria").textContent =
      network && kind !== "london"
        ? network + " · All imported stops eligible"
        : kind === "london"
          ? "Practice stops only"
          : [
              "",
              "All mapped stops",
              "Rail, metro, tram and bus hubs",
              "Rail, metro and major hubs",
            ][size()];
    let result,
      layer,
      title = "";
    if (kind === "point" && center) {
      const r = +$("radius").value * 1000;
      title = name;
      if (r >= 1 && r <= 20000000) {
        result = board(center, size(), r, source);
        layer = L.circle(center, { ...ink, radius: r }).addTo(overlay);
      } else title = "Enter a radius from 0.001 to 20,000 km";
      dot(center, "#1d2c3e");
    } else if (kind === "admin" && selected) {
      result = enclosed(selected.polygons, size(), source);
      layer = L.polygon(selected.polygons, ink).addTo(overlay);
      title = selected.name;
    } else if (kind === "draw") {
      title = vertices.length + " corners";
      vertices.forEach((p) => dot(p, "#1d2c3e"));
      if (simpleRing(vertices)) {
        layer = L.polygon(vertices, ink).addTo(overlay);
        result = enclosed([[vertices]], size(), source);
      } else {
        if (vertices.length >= 3)
          title = "Check the outline for crossing edges";
        L.polyline(vertices, ink).addTo(overlay);
      }
    } else if (kind === "all" || kind === "london") {
      result = { stops: kind === "all" ? source : london };
      title = kind === "all" ? network : "London practice";
    }
    const stops = result?.stops || [];
    if (fit && (layer || stops.length))
      map.fitBounds(layer ? layer.getBounds() : stops, {
        padding: [14, 14],
        maxZoom: 16,
        animate: false,
      });
    if (stops.length) {
      const p = nearest(result.center || stops[0], 1, stops);
      if (valid) {
        const red = { ...ink, color: "#d51c33", fillOpacity: 0.3 };
        $("zoomZone").hidden = false;
        preview = (
          shape === "circle"
            ? L.circle(p, { ...red, radius: zone })
            : L.polygon(zoneRing(p, { zone, shape }), red)
        ).addTo(overlay);
      }
      dot(p, "#d51c33");
      if (!fit && wasZoomed && preview) $("zoomZone").click();
    }
    $("chosenArea").textContent = title;
    $("board").textContent = !result
      ? "Choose a playing area"
      : stops.length +
        " stops" +
        (stops.length < 3 ? " · At least 3 required" : "");
    $("create").disabled = !valid || stops.length < 3;
    change({ ...result, stops, shape, zone });
  }
  function pick(p, label = "", gps = false) {
    center = p.slice(0, 2);
    name = label || center.map((n) => n.toFixed(5)).join(", ");
    if (!gps) nearestOrigin = null;
    $("coords").value = center.join(", ");
    $("stopResults").replaceChildren();
    $("term").value = "";
    update(true);
  }
  const near = () => {
    const p = nearest(nearestOrigin, size(), source);
    if (p)
      pick(
        p,
        p[2] + " · " + Math.round(distance(nearestOrigin, p)) + " m away",
        true,
      );
  };
  function cancel() {
    if (!waiting) return;
    clearTimeout(waiting);
    waiting = null;
    Phone.monitor(false);
    $("near").disabled = false;
  }
  $("near").onclick = () => {
    $("near").disabled = true;
    waiting = setTimeout(() => {
      cancel();
      notice("No GPS fix. Tap the map or search for a stop.");
    }, 20000);
    Phone.monitor(true);
    notice("Finding the nearest eligible stop…");
  };
  map.on("click", ({ latlng: p }) => {
    if (!validPoint([p.lat, p.lng])) return;
    if ($("zoomZone").textContent === "Show playing area") return;
    if (mode() === "point") {
      cancel();
      pick([p.lat, p.lng]);
    }
    if (mode() === "draw") {
      if (vertices.length >= 256) return notice("Up to 256 corners");
      vertices.push([p.lat, p.lng]);
      update();
    }
  });
  $("coords").oninput = () => {
    cancel();
    center = nearestOrigin = null;
    update();
  };
  $("setCoords").onclick = () => {
    const parts = $("coords")
      .value.trim()
      .split(/[,;\s]+/)
      .filter(Boolean)
      .map(Number);
    if (!validPoint(parts))
      return notice("Enter latitude and longitude, e.g. 50.08, 14.43");
    cancel();
    pick(parts);
  };
  function option(parent, label, click) {
    const b = document.createElement("button");
    b.textContent = label;
    b.onclick = click;
    parent.append(b);
  }
  $("term").oninput = () => {
    cancel();
    const q = fold($("term").value),
      box = $("stopResults");
    box.replaceChildren();
    if (q.length < 2) return;
    center = nearestOrigin = null;
    $("coords").value = "";
    update();
    const hits = source
      ? source.filter((p) => fold(p[2]).includes(q)).slice(0, 40)
      : findStops(q);
    hits.forEach((p) =>
      option(box, p[2], () => {
        cancel();
        pick(p, p[2]);
      }),
    );
    if (!hits.length) box.textContent = "No matching stops";
  };
  async function search() {
    const id = ++token,
      box = $("areas"),
      q = fold($("territory").value),
      level = $("level").value;
    box.textContent = "Loading borders…";
    try {
      catalog ??= await read("index");
      if (id !== token) return;
      box.replaceChildren();
      const matches = catalog
        .filter(
          ([n, l]) =>
            (!level || l === +level || (+level === 8 && n === "Praha")) &&
            fold(n).includes(q),
        )
        .sort(
          ([a], [b]) =>
            Number(fold(b) === q) - Number(fold(a) === q) ||
            a.localeCompare(b, "cs"),
        );
      for (const [n, l, file, i, [y, x, Y, X]] of matches.slice(0, 60)) {
        const label = n + " · " + types[l];
        option(
          box,
          label +
            " · " +
            ((y + Y) / 2).toFixed(2) +
            ", " +
            ((x + X) / 2).toFixed(2),
          async () => {
            const key = ++token;
            selected = null;
            update();
            box.textContent = "Loading " + n + "…";
            try {
              const polygons = (await read(file))[i];
              if (key !== token) return;
              selected = { polygons, name: label };
              box.replaceChildren();
              $("territory").value = n;
              update(true);
            } catch {
              if (key === token)
                box.textContent = "Could not load border. Try another name.";
            }
          },
        );
      }
      if (!matches.length) box.textContent = "No matching boundaries";
      if (matches.length > 60)
        box.append("Type more letters to narrow the results.");
    } catch {
      if (id === token) box.textContent = "Boundary data unavailable";
    }
  }
  $("territory").oninput = () => {
    selected = null;
    update();
    search();
  };
  $("level").onchange = () => {
    $("territory").value = "";
    $("territory").oninput();
  };
  $("center").onchange = () => {
    cancel();
    token++;
    update(true);
    if (mode() === "admin") search();
  };
  $("zoomZone").onclick = () => {
    if ($("zoomZone").textContent === "Show playing area") update(true);
    else if (preview) {
      map.fitBounds(preview.getBounds(), {
        padding: [25, 25],
        maxZoom: 19,
        animate: false,
      });
      $("zoomZone").textContent = "Show playing area";
    }
    $("planner").scrollIntoView({ block: "center" });
  };

  $("zoneGrid").onclick = (e) => {
    if (outline.length >= 64) return notice("Up to 64 corners");
    const box = $("zoneGrid").getBoundingClientRect();
    outline.push(
      [
        1 - (2 * (e.clientY - box.top)) / box.height,
        (2 * (e.clientX - box.left)) / box.width - 1,
      ].map((n) => Math.round(n * 100) / 100),
    );
    update();
  };
  $("backZone").onclick = () => {
    outline.pop();
    update();
  };
  $("resetZone").onclick = () => {
    outline = [];
    update();
  };
  $("useCzech").onclick = () => {
    source = undefined;
    network = "";
    center = nearestOrigin = null;
    $("useCzech").hidden = true;
    $("center").querySelector('[value="all"]').disabled = true;
    $("center").value = "point";
    $("coords").value = $("term").value = "";
    $("stopResults").replaceChildren();
    $("center").dispatchEvent(new Event("change", { bubbles: true }));
    map.setView([49.82, 15.46], 6);
  };
  $("undo").onclick = () => {
    vertices.pop();
    update();
  };
  $("clearCorners").onclick = () => {
    vertices = [];
    update();
  };
  $("radius").oninput = () => {
    customRadius = true;
    update();
  };
  $("radius").onchange = () => update(true);
  $("shape").onchange = () => update();
  $("zoneSize").oninput = () => {
    customZone = true;
    update();
  };
  $("size").onchange = $("mode").onchange = () => {
    reset();
    if (nearestOrigin && mode() === "point") near();
    else update(true);
  };
  $("defaults").onclick = () => {
    customZone = customRadius = false;
    $("shape").value = "circle";
    $("shape").dispatchEvent(new Event("change", { bubbles: true }));
    reset();
    update(true);
  };
  $("joining").addEventListener("click", cancel);
  new ResizeObserver(() => map.invalidateSize()).observe($("planner"));
  reset();
  update();
  return {
    cancel,
    fix(p) {
      if (waiting) {
        cancel();
        nearestOrigin = p;
        near();
        notice(name);
      }
    },
    imported(list, file) {
      $("useCzech").hidden = false;
      $("coords").value = $("term").value = "";
      $("stopResults").replaceChildren();
      source = list;
      network = file;
      center = nearestOrigin = null;
      $("center").querySelector('[value="all"]').disabled = false;
      $("center").value = "all";
      $("center").dispatchEvent(new Event("change", { bubbles: true }));
    },
  };
}
