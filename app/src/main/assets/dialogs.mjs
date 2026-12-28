import { distance } from "./geo.mjs";

function element(parent, tag, text = "", style = "") {
  const node = document.createElement(tag);
  node.className = style;
  node.textContent = text;
  parent.append(node);
  return node;
}

// A dismissed sheet returns null, including hardware Back and backdrop taps.
function sheet(title, help, setup, section = "Game") {
  return new Promise((resolve) => {
    const dialog = element(document.body, "dialog", "", "gameSheet");
    const body = element(dialog, "div", "", "exitBody");
    const route = element(body, "div", "", "exitRoute");
    element(route, "span", section);
    element(body, "h2", title).id = "actionHeading";
    dialog.setAttribute("aria-labelledby", "actionHeading");
    if (help) element(body, "p", help);
    const main = element(body, "div", "", "actionFields");
    const error = element(body, "small", "", "sheetError");
    error.setAttribute("role", "alert");
    const actions = element(body, "div", "", "sheetActions");
    const cancel = element(actions, "button", "Cancel", "wide secondary");
    cancel.autofocus = true;
    let result = null,
      dispose;
    function finish(value) {
      result = value;
      dialog.close();
    }
    const primary = (label, fn) => {
      const button = element(actions, "button", label, "wide go");
      actions.prepend(button);
      button.onclick = fn;
      return button;
    };
    cancel.onclick = () => dialog.close();
    dialog.onclick = (e) => {
      if (e.target === dialog) dialog.close();
    };
    dialog.onclose = () => {
      dispose?.();
      dialog.remove();
      resolve(result);
    };
    dialog.showModal();
    try {
      dispose = setup({ main, finish, primary, error, cancel });
    } catch (e) {
      dialog.close();
      throw e;
    }
  });
}

export function ask(title, label = "Confirm", help = "", section = "Game") {
  return sheet(
    title,
    help,
    ({ primary, finish }) => {
      primary(label, () => finish(true));
    },
    section,
  );
}

export function choose(list, title, help = "", section = "Choose one") {
  return sheet(
    title,
    help,
    ({ main, finish }) => {
      const search = list.length > 10 ? element(main, "input") : null;
      const box = element(
        main,
        "div",
        "",
        section === "Dice" ? "dieChoices" : "optionRows",
      );
      for (const value of new Set(list)) {
        const b = element(
          box,
          "button",
          section === "Curse challenge"
            ? value.charAt(0).toUpperCase() + value.slice(1)
            : String(value),
        );
        b.onclick = () => finish(value);
        if (section === "Dice") {
          b.setAttribute("aria-label", "Rolled " + value);
          const face = element(b, "span", "", "dieFace");
          face.setAttribute("aria-hidden", "true");
          for (const n of [
            [],
            [5],
            [1, 9],
            [1, 5, 9],
            [1, 3, 7, 9],
            [1, 3, 5, 7, 9],
            [1, 3, 4, 6, 7, 9],
          ][value]) {
            element(face, "i").style.gridArea =
              Math.ceil(n / 3) + " / " + (((n - 1) % 3) + 1);
          }
          b.prepend(face);
        }
      }
      if (search) {
        search.placeholder = "Search choices";
        search.setAttribute("aria-label", search.placeholder);
        search.oninput = () => {
          for (const b of box.children)
            b.hidden = !b.textContent
              .toLowerCase()
              .includes(search.value.trim().toLowerCase());
          box.scrollTop = 0;
          box.classList.toggle(
            "noMatches",
            ![...box.children].some((b) => !b.hidden),
          );
        };
      }
    },
    section,
  );
}

export function entry(kind, help = "") {
  const [title, hint, button, limit] = {
    place: [
      "Name the nearest place",
      "Enter the place or line name shown on your map.",
      "Send answer",
      160,
    ],
    door: [
      "Name the entrance",
      "Use the same visible name if you retry.",
      "Roll for entry",
      60,
    ],
    word: [
      "Secret word",
      "Choose a five-letter dictionary word. Only you can see it.",
      "Set word",
      5,
    ],
    guess: [
      "Make a guess",
      "Enter one letter or a five-letter word.",
      "Submit guess",
      5,
    ],
    price: [
      "Car price",
      "Enter the manufacturer’s suggested retail price.",
      "Continue",
      14,
    ],
  }[kind];
  return sheet(
    title,
    help || hint,
    ({ main, primary, finish, error }) => {
      const input = element(main, "input");
      input.setAttribute("aria-label", title);
      input.maxLength = limit;
      input.autocomplete = "off";
      input.spellcheck = false;
      input.setAttribute("autocorrect", "off");
      input.placeholder = {
        place: "Place or transit line",
        door: "Building or entrance",
        word: "Five letters",
        guess: "Letter or word",
        price: "0.00",
      }[kind];
      if (kind === "price") input.inputMode = "decimal";
      if (kind === "word") input.type = "password";
      const submit = () => {
        const value = input.value.trim().normalize("NFC");
        if (kind === "price") {
          const n = value.replace(",", ".");
          if (!/^\d+(?:\.\d{1,2})?$/.test(n) || Number(n) <= 0)
            error.textContent = "Enter a price greater than zero.";
          else finish(Number(n));
        } else if (!value) error.textContent = "Enter a value first.";
        else if (
          kind !== "door" &&
          !/^\p{L}{5}$/u.test(value) &&
          !(kind === "guess" && /^\p{L}$/u.test(value))
        )
          error.textContent = hint;
        else finish(value);
      };
      primary(button, submit);
      input.onkeydown = (e) => {
        if (e.key === "Enter" && !e.isComposing) {
          e.preventDefault();
          submit();
        }
      };
      input.focus();
    },
    kind === "place" ? "Tentacle" : "Curse challenge",
  );
}

export function destination(pin, zone, pos) {
  return sheet(
    "Pick a destination",
    "Tap a public place within " +
      zone +
      " m of the seekers, farther from you than their pin.",
    ({ main, primary, error, finish }) => {
      const div = element(main, "div", "", "destinationMap");
      const map = L.map(div, { attributionControl: false, maxZoom: 19 });
      L.control.attribution({ prefix: false }).addTo(map);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution:
          '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>',
      }).addTo(map);
      L.circle(pin, { radius: zone, color: "#192637", weight: 2 }).addTo(map);
      L.circleMarker(pin, {
        radius: 6,
        color: "#192637",
        fillOpacity: 1,
      }).addTo(map);
      let point, marker;
      const submit = primary("Use destination", () => finish(point));
      submit.disabled = true;
      requestAnimationFrame(() => {
        if (div.isConnected)
          map
            .invalidateSize()
            .fitBounds(L.latLng(pin).toBounds(zone * 2), { padding: [8, 8] });
      });
      map.on("click", ({ latlng }) => {
        point = [latlng.lat, latlng.lng];
        if (marker) marker.remove();
        marker = L.circleMarker(point, {
          radius: 8,
          color: "white",
          fillColor: "#df2434",
          fillOpacity: 1,
        }).addTo(map);
        error.textContent =
          distance(point, pin) > zone
            ? "Choose a point inside the circle."
            : distance(pos, point) <= distance(pos, pin)
              ? "Choose a point farther from you."
              : "";
        submit.disabled = !!error.textContent;
      });
      return () => map.remove();
    },
    "Curse challenge",
  );
}

export function selectFile(kind) {
  const text = kind === "file";
  const [title, hint, label] = {
    file: [
      "Import transit stops",
      "Choose a GTFS stops.txt file up to 15 MB, or paste its contents.",
      "Import stops",
    ],
    portrait: [
      "Team portrait",
      "Everyone in the room can see this photo on your seeker pin.",
      "Use portrait",
    ],
    picture: [
      "Photo answer",
      "Check the image before sharing it with the room.",
      "Send answer",
    ],
    proof: [
      "Challenge photo",
      "Check the evidence before sharing it with the room.",
      "Send photo",
    ],
  }[kind];
  return sheet(
    title,
    hint,
    ({ main, primary, finish, error }) => {
      const input = element(main, "input");
      input.hidden = true;
      input.type = "file";
      input.accept = text ? ".txt,.csv,text/plain,text/csv" : "image/*";
      const open = element(
        main,
        "button",
        text ? "Browse files" : "Choose from photos",
        "wide",
      );
      open.onclick = () => input.click();
      const preview = element(
        main,
        text ? "textarea" : "img",
        "",
        "filePreview " + kind,
      );
      if (text) {
        preview.placeholder = "Or paste GTFS rows here";
        preview.setAttribute("aria-label", preview.placeholder);
      } else {
        preview.hidden = true;
        preview.alt = "Selected photo";
      }
      let selected;
      const submit = primary(label, () => {
        if (selected) finish(selected);
      });
      submit.disabled = true;
      if (text)
        preview.oninput = () => {
          selected = preview.value.trim()
            ? new File([preview.value], "stops.txt", { type: "text/plain" })
            : null;
          submit.disabled = !selected;
          error.textContent = "";
        };
      input.onchange = () => {
        const file = input.files[0];
        if (!file) return;
        selected = null;
        submit.disabled = true;
        error.textContent = "";
        if (text) {
          preview.value = "";
          if (file.size > 15000000) {
            error.textContent = "Choose a file smaller than 15 MB.";
            return;
          }
          open.textContent = file.name + " · Change";
          selected = file;
          submit.disabled = false;
        } else {
          const reader = new FileReader();
          reader.onerror = () =>
            (error.textContent = "Cannot read this photo.");
          reader.onload = () => {
            if (!main.isConnected || file !== input.files[0]) return;
            preview.onload = () => {
              selected = file;
              submit.disabled = false;
              preview.hidden = false;
              open.textContent = "Change photo";
            };
            preview.onerror = () =>
              (error.textContent = "Choose a readable photo.");
            preview.src = reader.result;
          };
          reader.readAsDataURL(file);
        }
      };
    },
    "Share with room",
  );
}

export function showPhoto(src) {
  return sheet(
    "Shared photo",
    "",
    ({ main, cancel }) => {
      const image = element(main, "img", "", "filePreview");
      image.alt = "Shared room photo";
      image.src = src;
      cancel.textContent = "Close";
    },
    "Game log",
  );
}
