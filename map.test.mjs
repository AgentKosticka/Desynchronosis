import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { board } from "./app/src/main/assets/transit.mjs";

// Use the real Leaflet layer and mobile UI, without contacting the live room
// service or requesting street tiles. No Android SDK or Gradle step required.
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const origin = "https://appassets.androidplatform.net";
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === "tile.openstreetmap.org")
      return route.fulfill({ status: 204 });
    if (url.origin !== origin || route.request().method() !== "GET") {
      errors.push("Unexpected request to " + url.origin);
      return route.abort();
    }
    const path = url.pathname
      .replace(/^\/vendor\/leaflet\./, "/node_modules/leaflet/dist/leaflet.")
      .replace(/^\/vendor\/papaparse\./, "/node_modules/papaparse/papaparse.")
      .replace(
        /^\/vendor\/files\/(.+?)-latin/,
        "/node_modules/@fontsource/$1/files/$1-latin",
      );
    return route.fulfill({
      path: (path.startsWith("/node_modules/") ? "." : "app/src/main/assets") + path,
    });
  });
  await page.goto(origin + "/index.html");
  await page.evaluate(() => {
    document.getElementById("home").hidden = true;
    document.getElementById("game").hidden = false;
  });
  async function draw(state) {
    await page.evaluate(async ({ stops, ...s }) => {
      const { paint } = await import("./map.mjs");
      if (stops) window.board = stops;
      paint(window.board, {
        rules: true,
        me: 1,
        round: 0,
        phase: "Search",
        active: [],
        history: [],
        shape: "circle",
        zone: 400,
        ...s,
      });
    }, state);
    await page.waitForFunction(
      () => !document.getElementById("remaining").textContent.includes("Mapping"),
    );
  }

  // The middle station should be clear, across a range of radii
  // covering both screen-space arcs and geodesic polygons.
  for (const zone of [1500, 1501, 2000, 50000]) {
    await draw({ zone, stops: [[50, 14, "West"], [50, 14.1, "Mid"], [50, 14.2, "East"]] });
    const alpha = await page.evaluate(() => {
      const map = document.getElementById("map").getBoundingClientRect();
      const x = map.left + map.width / 2, y = map.top + map.height / 2;
      for (const tile of document.querySelectorAll(".leaflet-hatching-pane canvas")) {
        const box = tile.getBoundingClientRect();
        if (x >= box.left && x < box.right && y >= box.top && y < box.bottom)
          return tile.getContext("2d").getImageData(
            (x - box.left) * tile.width / box.width,
            (y - box.top) * tile.height / box.height,
            1, 1,
          ).data[3];
      }
    });
    assert.equal(alpha, 0, "Station shaded at " + zone + " m");
  }

  const point = [50.08, 14.43];
  const area = { center: point, radius: 3000 };
  const history = [{ id: "park", k: 31, point, answer: "Closer" }];
  const count = () => page.locator("#remaining b").innerText();
  await draw({ area, stops: board(point, 1).stops, history });
  assert.equal(await count(), "26 of 189 stops possible");
  await page.click("#settings");
  const park = page.getByRole("switch", { name: /Amusement Park/ });
  await park.uncheck();
  assert.equal(await count(), "189 of 189 stops possible");

  // A new answer must not re-enable a clue set aside locally.
  history.push({ id: "radar", k: 41, point, meters: 800, answer: "Yes" });
  await draw({ area, history });
  assert.equal(await park.isChecked(), false);
  assert.equal(await count(), "42 of 189 stops possible");
  await page.click("#restoreClues");
  assert.equal(await count(), "16 of 189 stops possible");
  assert(await park.isChecked());
  await draw({ area, history: [], phase: "Planning" });
  assert(await page.locator("#mapClues").isHidden());
  assert.equal(await count(), "189 of 189 stops possible");
  assert.deepEqual(errors, []);
  console.log("Large zone hatching, Prague clues and local map switches passed");
} finally {
  await browser.close();
}
