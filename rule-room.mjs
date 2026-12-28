import {
  cast,
  challenge,
  beforeAsk,
  afterAsk,
  visible,
  shift,
  tickChallenges,
} from "./challenges.mjs";
import { book, curses } from "./app/src/main/assets/book.mjs";
import { distance } from "./app/src/main/assets/geo.mjs";
const minute = 60000,
  categories = [...new Set(book.map((q) => q.cat))];
import {
  pack,
  times,
  powers,
  bonus,
  curse,
  names,
} from "./app/src/main/assets/pack.mjs";
const log = (s, msg) => (s.feed = [msg, ...s.feed].slice(0, 40));
const pick = (n) => Math.floor(Math.random() * n);
const validPoint = (p) =>
  Array.isArray(p) &&
  p.length === 2 &&
  p.every(Number.isFinite) &&
  Math.abs(p[0]) <= 90 &&
  Math.abs(p[1]) <= 180;
const text = (v, len = 160) =>
  typeof v === "string" && v.trim() && v.length <= len;
function need(ok, msg = "Action unavailable") {
  if (!ok) throw Error(msg);
}
export function setup(s, d, now) {
  need([1, 2, 3].includes(d.size));
  Object.assign(s, {
    rules: true,
    area:
      validPoint(d.area?.center) &&
      Number.isFinite(d.area.radius) &&
      d.area.radius > 0 &&
      d.area.radius <= 21000000
        ? { center: d.area.center, radius: d.area.radius }
        : null,
    size: d.size,
    cycles: [1, 2, 3].includes(d.cycles) ? d.cycles : 1,
    turn: 0,
    zone: d.zone ?? (d.size === 3 ? 800 : 400),
    shape: d.shape || "circle",
    expiry: now + 7 * 86400000,
    hand: [],
    offer: [],
    rewards: [],
    active: [],
    prep: null,
    pin: null,
    tracks: {},
    evidence: [],
    limit: 6,
    elapsed: 0,
  });
}
function travel(s, now, minutes = [30, 60, 180][s.size - 1]) {
  Object.assign(s, {
    phase: "Travel",
    until: now + minutes * minute,
    target: null,
    history: [],
    pending: null,
    active: [],
    prep: null,
    pin: null,
    tracks: {},
    evidence: [],
    end: false,
    hand: [],
    pile: [],
    offer: [],
    rewards: [],
    limit: 6,
  });
  log(s, s.players[s.round].name + " hides • " + minutes + " minutes");
}
export function advance(s, now) {
  if (s.rest) return;
  tickChallenges(s, now);
  if (s.pending?.due && now >= s.pending.due && s.staged?.id === s.pending.id) {
    s.pending.automatic = true;
    finish(s, s.pending.due, s.staged.answer);
  }
  if (s.phase === "Planning" && now >= s.until) travel(s, s.until);
  if (s.phase === "Travel" && now >= s.until && s.target != null) {
    s.phase = "Search";
    s.start = s.until;
    log(s, "Search started");
  }
}
function draw(s, n) {
  const result = [];
  while (result.length < n) {
    if (!s.pile.length) s.pile = [...pack];
    result.push(s.pile.splice(pick(s.pile.length), 1)[0]);
  }
  return result;
}
function deal(s) {
  if (s.offer.length || !s.rewards.length) return;
  const reward = s.rewards[0];
  s.offer = draw(s, reward.draw);
  s.keep = reward.keep;
  s.deal = crypto.randomUUID();
}
function finish(s, now, answer, veto = false) {
  const q = s.pending;
  delete s.staged;
  const late = q.due ? Math.max(0, now - q.due) : 0;
  s.start += late;
  s.history.push({ ...q, answer, late: late > 0 });
  s.pending = null;
  log(
    s,
    book[q.k].title + " → " + answer + (late ? " • overdue, no draw" : ""),
  );
  if (!late && !veto && !q.free) {
    const { draw, keep } = book[q.k];
    s.rewards.push({ draw: draw + (q.extra ? 1 : 0), keep, times: q.times });
    deal(s);
  }
}
function ask(s, k, point, meters, now) {
  const item = book[k];
  need(
    Number.isInteger(k) && item && item.level <= s.size && validPoint(point),
  );
  const custom = item.cat === "Radar" && !item.meters;
  if (custom)
    need(
      Number.isFinite(meters) && meters > 0 && meters <= 40100000,
      "Choose a radius in metres",
    );
  const times = 1 + s.history.filter((q) => q.k === k).length;
  const duration = item.cat === "Photo" ? (s.size === 3 ? 20 : 10) : 5;
  delete s.staged;
  s.pending = {
    id: crypto.randomUUID(),
    k,
    point,
    meters: custom ? meters : item.meters,
    times,
    due: item.cat === "Thermometer" ? null : now + duration * minute,
  };
  if (k === 2) {
    const nearest = s.stops
      .map((p, i) => [distance(p, point), i])
      .sort((a, b) => a[0] - b[0]);
    if (nearest[0][0] <= 150 && nearest[1][0] - nearest[0][0] > 30) {
      const idx = (s.pending.station = nearest[0][1]);
      s.staged = {
        id: s.pending.id,
        answer:
          [...s.stops[idx][2]].length === [...s.stops[s.target][2]].length
            ? "Yes"
            : "No",
      };
    }
  }
  log(s, "Seekers requested " + item.cat + " • " + item.title + " ×" + times);
}
export function elapsed(s, now) {
  return (
    s.elapsed +
    (s.phase === "Search"
      ? Math.max(0, Math.min(now, s.pending?.due ?? Infinity) - s.start)
      : 0)
  );
}
export function action(s, d, me, now) {
  const { op, k, point, card } = d,
    hide = me === s.round,
    playing = s.phase === "Search",
    q = s.pending;
  if (["sync", "join", "create"].includes(op)) return;
  if (op === "portrait") {
    need(
      d.image === null ||
        (typeof d.image === "string" &&
          d.image.length <= 12000 &&
          /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(d.image)),
      "Choose a smaller portrait",
    );
    s.players[me].image = d.image;
    s.players[me].revision = crypto.randomUUID();
    return;
  }
  if (op === "chat" && text(d.msg, 140)) {
    log(s, s.players[me].name + " · " + d.msg);
    return;
  }
  if (op === "rest" && me === 0 && !["Lobby", "Finished"].includes(s.phase)) {
    if (s.rest) {
      const diff = now - s.rest;
      if (s.start) s.start += diff;
      if (s.until) s.until += diff;
      if (s.pending?.due) s.pending.due += diff;
      shift(s, diff);
      s.rest = null;
      log(s, "Resumed at original positions");
    } else {
      s.rest = now;
      log(s, "Rest period • return to the same positions");
    }
    return;
  }
  need(!s.rest, "Rest period");
  if (
    op === "start" &&
    me === 0 &&
    s.phase === "Lobby" &&
    s.players.length >= 2
  ) {
    s.order = s.players.map((_, i) => i);
    for (let i = s.order.length - 1; i > 0; i--) {
      let j = pick(i + 1);
      [s.order[i], s.order[j]] = [s.order[j], s.order[i]];
    }
    s.round = s.order[0];
    travel(s, now);
    return;
  }
  if (op === "ready" && s.phase === "Planning" && hide) {
    travel(s, now);
    return;
  }
  if (
    op === "lock" &&
    s.phase === "Travel" &&
    hide &&
    Number.isInteger(d.b) &&
    s.stops[d.b]
  ) {
    s.target = d.b;
    advance(s, now);
    return;
  }
  need(playing);
  if (challenge(s, d, me, now)) return;
  if (op === "end" && hide && !s.end) {
    s.end = true;
    log(s, "End game • hider stays put");
    return;
  }
  if (op === "ask" && !hide && !q) {
    need(
      !s.active.some((a) => a.block === "questions" || a.block === "both"),
      "Clear the question restriction first",
    );
    need(k !== 1 || d.moving === true, "Transit must be moving");
    need(
      !s.banned?.includes(k) && book[k]?.cat !== s.disabled,
      "Question disabled",
    );
    need(!s.urban || d.outside === true, "Leave transit and the station");
    beforeAsk(s, d);
    ask(s, k, point, d.meters, now);
    s.pin = { point, at: now };
    s.pending.free = !!s.free;
    s.free = false;
    s.pending.extra = s.extra > 0;
    if (s.extra) s.extra--;
    afterAsk(s);
    return;
  }
  if (op === "arrive" && !hide && q && q.id === d.id && !q.due) {
    need(
      validPoint(point) && distance(q.point, point) >= q.meters,
      "Travel farther in a straight line",
    );
    q.to = point;
    s.pin = { point, at: now };
    q.due = now + 5 * minute;
    log(s, "Thermometer finished • answer due in 5 minutes");
    return;
  }
  if (op === "penalty" && !hide) {
    const claim = s.claims?.find((x) => x.id === d.id);
    need(claim);
    s.penalty = (s.penalty || 0) + claim.minutes;
    s.claims = s.claims.filter((x) => x !== claim);
    log(s, "Seekers confirmed +" + claim.minutes + " min");
    return;
  }
  need(hide);
  if (op === "answer" && q && q.id === d.id && q.due) {
    need(text(d.answer));
    const cat = book[q.k].cat;
    const options = {
      Matching: ["Yes", "No", "Null"],
      Measuring: ["Closer", "Further", "Null"],
      Radar: ["Yes", "No"],
      Thermometer: ["Hotter", "Colder"],
      Photo: ["I cannot answer the question", "Photo attached"],
    };
    if (options[cat]) need(options[cat].includes(d.answer));
    if (d.answer === "Photo attached")
      need(
        cat === "Photo" &&
          typeof d.photo === "string" &&
          d.photo.length < 95000 &&
          /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(d.photo),
      );
    finish(s, now, d.answer);
    return;
  }
  if (op === "keep" || op === "skip") {
    need(s.offer.length && s.deal === d.id);
    if (op === "keep") {
      need(
        s.offer.includes(card) && s.hand.length < s.limit,
        "Play or discard a card first",
      );
      s.hand.push(card);
      s.offer.splice(s.offer.indexOf(card), 1);
      if (--s.keep > 0) return;
    }
    s.offer = [];
    if (--s.rewards[0].times === 0) s.rewards.shift();
    deal(s);
    return;
  }
  if (op === "caught") {
    delete s.staged;
    const score =
      Math.floor(elapsed(s, now) / 1000) +
      60 * (bonus(s.hand, s.size) + (s.penalty || 0));
    s.scores.push({ name: s.players[me].name, score });
    log(s, s.players[me].name + " found • " + score + " s");
    s.turn++;
    s.round = s.order[s.turn % s.order.length];
    Object.assign(s, {
      phase: s.turn >= s.order.length * s.cycles ? "Finished" : "Planning",
      elapsed: 0,
      until: now + 10 * minute,
      target: null,
      pending: null,
      active: [],
      prep: null,
      pin: null,
      tracks: {},
      evidence: [],
      hand: [],
      offer: [],
      rewards: [],
      history: [],
      end: false,
      pile: [],
      banned: [],
      disabled: null,
      free: false,
      extra: 0,
      urban: false,
      penalty: 0,
      claims: [],
    });
    return;
  }
  need(s.hand.includes(card));
  s.hand.splice(s.hand.indexOf(card), 1);
  if (op === "discard") {
    if (s.prep && names[s.prep.n] === card) delete s.prep;
    return;
  }
  need(op === "card");
  let c = card;
  if (c === "Duplicate") {
    need(s.hand.includes(d.copy) && d.copy !== "Duplicate");
    c = d.copy;
  }
  if (c === "Veto" || c === "Randomize") {
    need(q && (!q.due || now <= q.due), "No open response window");
    if (c === "Veto") {
      finish(s, now, "Veto", true);
      return;
    }
    const choices = book
      .map((_, i) => i)
      .filter(
        (i) =>
          book[i].cat === book[q.k].cat &&
          i !== q.k &&
          book[i].level <= s.size &&
          !s.banned?.includes(i) &&
          !(s.urban && i === 1) &&
          !s.history.some((h) => h.k === i),
      );
    need(choices.length, "No unused alternatives");
    const next = choices[pick(choices.length)];
    ask(s, next, q.point, q.meters, now);
    s.pending.free = q.free;
    s.pending.extra = q.extra;
    return;
  }
  if (c === "Move") {
    need(!s.end && !q, "Finish any request and enter the printed move time");
    log(s, "Move from " + s.stops[s.target][2] + " • seekers wait");
    const ongoing = s.active;
    s.elapsed = elapsed(s, now);
    travel(s, now, [10, 20, 60][s.size - 1]);
    s.active = ongoing;
    return;
  }
  if (c === "Expand") {
    s.limit++;
    s.hand.push(...draw(s, 1));
    return;
  }
  if (c.startsWith("Discard ")) {
    const n = Number(c[8]);
    need(
      Array.isArray(d.drop) && d.drop.length === n,
      "Choose the required discards",
    );
    for (const item of d.drop) {
      need(s.hand.includes(item));
      s.hand.splice(s.hand.indexOf(item), 1);
    }
    s.hand.push(...draw(s, n + 1));
    return;
  }
  need(
    Object.hasOwn(curses, c) && !s.active.some((a) => a.block !== "none"),
    "Confirm casting cost and clear blocking curses",
  );
  const { n, block, drop } = curse(c, s.size);
  if ([5, 16].includes(n)) need(!s.end, "Unavailable in end game");
  if (drop) {
    need(Array.isArray(d.drop) && d.drop.length === drop);
    for (const x of d.drop) {
      need(
        s.hand.includes(x) &&
          (n !== 7 || times.includes(x)) &&
          (n !== 16 || powers.includes(x)),
        "Wrong discard type",
      );
      s.hand.splice(s.hand.indexOf(x), 1);
    }
  }
  if (n === 2) {
    delete s.prep;
    need(
      Array.isArray(d.ban) &&
        d.ban.length === 3 &&
        d.ban.every((k) => Number.isInteger(k) && book[k]?.level <= s.size) &&
        new Set(d.ban.map((k) => book[k].cat)).size === 3,
      "Pick three categories",
    );
    s.banned = [...(s.banned || []), ...d.ban];
    s.hand = [];
  }
  if (n === 17 || n === 19) {
    const die = pick(6) + 1;
    log(s, c + " rolled " + die);
    if (n === 17 ? die % 2 === 0 : die >= 5) return;
  }

  if (n === 12) s.free = true;
  if (n === 21) s.urban = true;
  if (n === 22) s.extra = 3;
  const id = crypto.randomUUID();
  const minutes = {
    3: [30, 30, 60],
    5: [30, 45, 60],
    11: [30, 45, 60],
    16: [30, 45, 60],
    19: [10, 20, 30],
  }[n]?.[s.size - 1];
  if (minutes) (s.claims ??= []).push({ id, minutes, card: c });
  const duration = { 6: [30, 60, 180], 17: [20, 40, 60], 20: [20, 40, 60] }[
    n
  ]?.[s.size - 1];
  s.active.push({
    id,
    card: c,
    block,
    expires: duration ? now + duration * minute : 0,
  });
  const a = s.active.at(-1);
  cast(s, d, a, now);
  if (d.photo) {
    need(a.photos?.[0] === id);
    (s.evidence ??= []).push(id);
  }
  log(s, c);
}
export function view(s, me, now, board) {
  const {
    players,
    active,
    prep,
    pin,
    hand,
    offer,
    rewards,
    target,
    pile,
    stops,
    deal,
    keep,
    staged,
  } = s;
  return {
    ...Object.fromEntries(
      [
        "rules",
        "area",
        "size",
        "cycles",
        "turn",
        "zone",
        "shape",
        "expiry",
        "phase",
        "round",
        "order",
        "feed",
        "history",
        "tracks",
        "scores",
        "elapsed",
        "start",
        "until",
        "pending",
        "limit",
        "end",
        "banned",
        "disabled",
        "free",
        "extra",
        "urban",
        "penalty",
        "claims",
        "evidence",
        "rest",
      ].map((k) => [k, s[k]]),
    ),
    active: active.map(visible),
    now,
    me,
    players: players.map((p) => p.name),
    ...(board ? { stops } : {}),
    ...(me === s.round
      ? {
          hand,
          offer,
          rewards,
          target,
          deal,
          keep,
          prep,
          pin,
          staged,
          left: pile?.length,
        }
      : {}),
  };
}
