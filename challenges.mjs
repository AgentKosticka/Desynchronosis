import { names, curse } from "./app/src/main/assets/pack.mjs";
import { book } from "./app/src/main/assets/book.mjs";
import { distance } from "./app/src/main/assets/geo.mjs";
const min = 60000;
const die = () => 1 + Math.floor(Math.random() * 6);
const check = (x, msg = "Invalid challenge action") => {
  if (!x) throw Error(msg);
};
const say = (s, t) => (s.feed = [t, ...s.feed].slice(0, 40));
const point = (p) =>
  Array.isArray(p) &&
  p.length === 2 &&
  p.every(Number.isFinite) &&
  Math.abs(p[0]) <= 90 &&
  Math.abs(p[1]) <= 180;
const active = (s, n) => s.active.find((a) => names[n] === a.card);
const word = (x) =>
  typeof x === "string" ? x.normalize("NFC").trim().toLowerCase() : "";
function done(s, a) {
  s.active = s.active.filter((x) => x.id !== a.id);
  say(s, a.card + " cleared");
}
export function memory(s) {
  const categories = [
    "Matching",
    "Measuring",
    "Thermometer",
    "Radar",
    "Photo",
    "Tentacle",
  ];
  const roll = s.size === 1 ? 1 + Math.floor(Math.random() * 5) : die();
  s.disabled = categories[roll - 1];
  say(s, "Spotty Memory rolled " + roll + " · " + s.disabled + " disabled");
}
export function tickChallenges(s, now) {
  if (s.rest) return;
  for (const a of s.active) {
    if (a.expires && a.expires <= now) {
      done(s, a);
      continue;
    }
    if (a.retry && now >= a.retry) {
      if (a.losses >= s.size) {
        done(s, a);
        continue;
      }
      delete a.retry;
      a.guesses = [];
      a.errors = 0;
      say(s, "Hangman rematch available");
    }
  }
  if (s.prep?.until && now >= s.prep.until && s.prep.n === 23) {
    delete s.prep;
    say(s, "Maze drawing time expired");
  }
}
export function deadline(s) {
  if (s.rest) return s.expiry;
  return Math.min(
    s.expiry,
    s.staged && s.pending?.due ? s.pending.due : Infinity,
    ...s.active.flatMap((a) => [a.expires, a.retry]).filter(Boolean),
    s.prep?.n === 23 ? s.prep.until : Infinity,
  );
}
export function shift(s, ms) {
  for (const a of s.active) {
    for (const field of ["expires", "retry", "since", "placed", "arrival"])
      if (a[field]) a[field] += ms;
    for (const door of a.doors || []) door.until += ms;
  }
  if (s.prep)
    for (const key of ["since", "until", "placed"])
      if (s.prep[key]) s.prep[key] += ms;
}
function adjacent(a, b) {
  return (
    Math.abs((a % 12) - (b % 12)) +
      Math.abs(Math.floor(a / 12) - Math.floor(b / 12)) ===
    1
  );
}
function maze(grid) {
  check(
    typeof grid === "string" && /^[01]{144}$/.test(grid) && grid[0] === "0",
    "Draw a 12 × 12 maze",
  );
  const seen = new Set([0]);
  for (const p of seen)
    for (const x of [p - 12, p + 12, p - 1, p + 1])
      if (grid[x] === "0" && adjacent(p, x)) seen.add(x);
  check(seen.has(143), "No open route to the exit");
}
function ready(s, n, now) {
  const p = s.prep;
  check(p && p.n === n, "Start this challenge from your hand first");
  if (n === 23) check(p.until >= now, "Maze expired");
  if (n === 14)
    check(
      p.height && now >= p.placed + 5000,
      "Wait five seconds for this layer",
    );
  delete s.prep;
  return p;
}
export function cast(s, d, a, now) {
  const n = names.indexOf(a.card);
  a.n = n;
  if ([3, 9, 10, 11, 13, 15].includes(n))
    check(d.physical === true, "Verify the physical condition on the card");
  if (n === 1) {
    check(
      s.pin &&
        now - s.pin.at <= 90000 &&
        d.pin === s.pin.at &&
        d.inRange === true,
      "Check distance against a fresh seeker pin",
    );
  }
  if (n === 0 || n === 4 || n === 9 || n === 10) {
    check(d.photo, "Attach the required picture");
    a.photos = [a.id];
  }
  if (n === 0) {
    check(Number.isFinite(d.price) && d.price > 0, "Enter MSRP");
    a.price = d.price;
  }
  if (n === 4) {
    check(
      ["fish", "bird", "mammal", "reptile", "amphibian", "bug"].includes(
        d.animal,
      ),
      "Select animal group",
    );
    a.animal = d.animal;
  }
  if (n === 8) {
    const p = ready(s, n, now);
    a.duration = Math.max(1000, Math.min(now, p.until) - p.since);
  }
  if (n === 11) {
    check(
      s.pin &&
        now - s.pin.at <= 90000 &&
        d.pin === s.pin.at &&
        d.farther &&
        point(d.destination) &&
        distance(s.pin.point, d.destination) <= s.zone,
      "Use a fresh pin and an eligible destination",
    );
    a.destination = d.destination;
    a.duration = (s.size === 3 ? 10 : 5) * min;
    a.photos = [];
  }
  if (n === 14) {
    a.goal = ready(s, n, now).height;
    a.height = 0;
  }
  if (n === 18) {
    const w = word(d.word);
    check(/^\p{L}{5}$/u.test(w), "Enter five letters");
    a.secret = w;
    a.errors = 0;
    a.guesses = [];
    a.losses = 0;
  }
  if (n === 23) {
    ready(s, n, now);
    maze(d.grid);
    a.grid = d.grid;
    a.path = [0];
  }
  if (n === 7) memory(s);
  if (n === 22) a.left = 3;
}
export function beforeAsk(s, d) {
  const has = (n) => active(s, n);
  check(!has(1) || d.bridge, "All seekers must be under a bridge");
  check(!has(10) || d.ransom, "Assemble a five-word printed question first");
  check(
    !(
      d.k === 1 &&
      (s.urban ||
        s.active.some((a) => a.block === "both" || a.block === "transit"))
    ),
    "Moving transit unavailable",
  );
}
export function afterAsk(s) {
  for (const a of s.active) {
    const n = names.indexOf(a.card);
    if ([1, 10, 12].includes(n)) done(s, a);
    if (n === 22 && !--a.left) done(s, a);
  }
  if (s.disabled) memory(s);
}
export function challenge(s, d, me, now) {
  const h = me === s.round;
  if (d.op === "pin") {
    check(!h && point(d.point));
    s.pin = { point: d.point, at: now };
    return true;
  }
  if (d.op === "prepare") {
    check(
      h &&
        [8, 14, 23].includes(d.n) &&
        s.hand.includes(names[d.n]) &&
        !s.active.some((a) => a.block !== "none"),
    );
    if (s.prep) {
      check(
        s.prep.n === 14 && d.n === 14 && now - s.prep.placed >= 5000,
        "Finish the current task first",
      );
      s.prep.height++;
      s.prep.placed = now;
      return true;
    }
    const duration =
      d.n === 23 ? s.size * 10 * min : d.n === 8 ? s.size * 5 * min : 0;
    s.prep = {
      n: d.n,
      since: now,
      until: duration ? now + duration : null,
      height: 1,
      placed: now,
    };
    return true;
  }
  if (d.op !== "challenge") return false;
  const a = s.active.find((x) => x.id === d.id);
  check(a && !h);
  const n = names.indexOf(a.card),
    i = s.size - 1;
  const task = d.task;
  if (a.n == null && task === "legacy" && a.block !== "none" && d.physical) {
    done(s, a);
    return true;
  }
  if (n === 6) {
    const door = word(d.door);
    check(door && door.length <= 60, "Name a visible entrance");
    a.doors = (a.doors || []).filter((x) => x.until > now);
    check(!a.doors.some((x) => x.door === door), "Entrance is on cooldown");
    const dice = [die(), die()],
      pass = dice[0] + dice[1] >= 7;
    if (!pass) a.doors.push({ door, until: now + [5, 10, 15][i] * min });
    a.result =
      door + " · " + dice.join(" + ") + (pass ? " · enter" : " · blocked");
    say(s, a.result);
  } else if (n === 17) {
    check(d.roll === (a.rolls || 0), "Already rolled");
    a.steps = die();
    a.rolls = (a.rolls || 0) + 1;
    a.result = "Roll " + a.rolls + " · walk " + a.steps + " steps";
    say(s, a.result);
  } else if (n === 18) {
    check(!a.retry, "Rematch locked");
    const g = word(d.guess);
    check(
      /^(?:\p{L}|\p{L}{5})$/u.test(g) && !a.guesses.includes(g),
      "Guess a new letter or a five-letter word",
    );
    a.guesses.push(g);
    if (!a.secret.includes(g)) a.errors++;
    if (g === a.secret || [...a.secret].every((x) => a.guesses.includes(x)))
      done(s, a);
    else if (a.errors === 7) {
      a.losses++;
      a.retry = now + 10 * min;
      say(s, "Hangman lost · 10 minute wait");
    }
  } else if (n === 23) {
    check(
      Array.isArray(d.path) &&
        d.path.length <= 144 &&
        d.path[0] === 0 &&
        d.path.at(-1) === 143 &&
        d.path.every(
          (v, j) =>
            Number.isInteger(v) &&
            a.grid[v] === "0" &&
            (!j || adjacent(v, d.path[j - 1])),
        ),
      "Trace a continuous route to the exit",
    );
    done(s, a);
  } else if (n === 14) {
    if (task === "reset") {
      a.height = 0;
      delete a.placed;
    } else if (task === "layer") {
      check(!a.placed || now >= a.placed + 5000, "Wait five seconds");
      check(a.height < a.goal);
      a.height++;
      a.placed = now;
    } else {
      check(
        a.height === a.goal && now >= a.placed + 5000,
        "Finish the stack first",
      );
      done(s, a);
    }
  } else if (n === 8) {
    if (task === "start") a.since = now;
    else {
      check(
        a.since && now - a.since >= a.duration && d.physical,
        "Match the full filming time",
      );
      done(s, a);
    }
  } else if (n === 11) {
    check(point(d.point));
    if (task === "arrive") {
      check(
        distance(a.destination, d.point) <= 50,
        "Get within 50 m of the destination",
      );
      a.arrival = now;
      a.photos = [];
    } else if (task === "photo") {
      check(
        a.arrival &&
          d.photo &&
          a.photos.length < 3 &&
          distance(a.destination, d.point) <= 50,
      );
      a.photos.push(crypto.randomUUID());
    } else {
      check(
        a.arrival &&
          now - a.arrival >= a.duration &&
          a.photos.length === 3 &&
          distance(a.destination, d.point) <= 50 &&
          d.physical,
        "Finish the visit and collect a souvenir",
      );
      done(s, a);
    }
  } else if ([0, 4, 9].includes(n)) {
    check(d.photo, "Submit a photo");
    if (n === 0)
      check(
        Number.isFinite(d.price) && d.price > a.price,
        "Find a more expensive car",
      );
    if (n === 4) check(d.animal === a.animal, "Match the animal group");
    a.photos.push(crypto.randomUUID());
    done(s, a);
  } else {
    check(
      [3, 5, 12, 13, 15, 16, 19].includes(n) && d.physical,
      "Verify the physical task",
    );
    if (n === 19)
      check(
        [5, 6].includes(d.result) && d.travelled,
        "A physical 30 m roll must land on 5 or 6",
      );
    done(s, a);
  }
  if (d.photo && a.photos) {
    const id = a.photos.at(-1);
    check(id && id !== a.id && !s.evidence?.includes(id));
    (s.evidence ??= []).push(id);
    say(s, "Photo received · " + a.card);
  }
  return true;
}
export function visible(a) {
  const { secret, ...safe } = a;
  if (secret)
    safe.pattern = [...secret]
      .map((x) => (a.guesses.includes(x) ? x : "_"))
      .join(" ");
  return safe;
}
