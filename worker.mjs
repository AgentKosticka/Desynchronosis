import { model, supported } from "./app/src/main/assets/investigate.mjs";
import { deadline } from "./challenges.mjs";
import {
  validShape,
  validPoint,
  boundsFor,
} from "./app/src/main/assets/geometry.mjs";
import { questions, clue, distance } from "./app/src/main/assets/geo.mjs";
import { setup, advance, action, view as ruleView } from "./rule-room.mjs";
const headers = {
  "Access-Control-Allow-Origin": "https://appassets.androidplatform.net",
  "Cache-Control": "no-store",
};
const reply = (o) => Response.json(o, { headers });
export default {
  async fetch(req, env) {
    if (
      req.method !== "POST" ||
      Number(req.headers.get("Content-Length") || Infinity) > 16_000_000
    )
      return reply({ error: "POST only, max 16 MB" });
    const data = await req.json().catch(() => null);
    if (
      data?.op !== "create" &&
      Number(req.headers.get("Content-Length")) > 100000
    )
      return reply({ error: "Room action exceeds 100 KB" });
    if (
      !/^[A-F0-9]{10}$/.test(data?.code) ||
      !/^[-a-f0-9]{36}$/.test(data?.key)
    )
      return reply({ error: "Check invite code" });
    return env.ROOM.get(env.ROOM.idFromName(data.code)).fetch("https://room/", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },
};
import { take, play, allowed } from "./app/src/main/assets/deck.mjs";
function valid(stops) {
  return (
    Array.isArray(stops) &&
    stops.length >= 3 &&
    stops.every(
      (p) =>
        Array.isArray(p) &&
        p.length === 3 &&
        Number.isFinite(p[0]) &&
        Math.abs(p[0]) < 85 &&
        Number.isFinite(p[1]) &&
        Math.abs(p[1]) <= 180 &&
        typeof p[2] === "string" &&
        p[2].length <= 60,
    )
  );
}
function log(s, line) {
  s.feed = [line, ...s.feed].slice(0, 40);
}
function release(s, now) {
  const q = s.pending;
  q.answer = clue(s.stops, q, s.target);
  s.history.push(q);
  log(s, questions[q.k] + " → " + q.answer);
  s.pending = null;
  s.next = now + 30000;
  s.offer = take(s, q.k === 0 || q.k === 4 ? 3 : 2);
}
export class Room {
  constructor(ctx, env) {
    this.env = env;
    this.ctx = ctx;
    this.db = ctx.storage;
  }
  async suggest(s, now, update) {
    const q = s.pending;
    if (!q?.due || s.rest || q.due <= now || q.k === 2 || !supported(q.k))
      return false;
    const fix = update || (await this.db.get("privateFix"));
    if (!fix || fix.turn !== s.turn || now - fix.at > 60000) return false;
    try {
      const load = async (key) => {
        const response = await this.env.ATLAS.fetch(
          "https://atlas.local/" + key + ".json",
        );
        if (!response.ok) throw Error("Map unavailable");
        return response.json();
      };
      const m = await model(q, s, load, fix.point);
      const guess = m?.evaluate(fix.point);
      if (
        guess &&
        guess.margin > fix.accuracy + 5 &&
        guess.answer.length <= 160
      ) {
        s.staged = { id: q.id, answer: guess.answer };
      } else delete s.staged;
    } catch {
      delete s.staged;
    }
    return true;
  }
  async alarm() {
    await this.run(null);
  }
  async fetch(req) {
    return this.run(await req.json());
  }
  run(d) {
    return this.ctx.blockConcurrencyWhile(async () => {
      const now = Date.now();
      let s = await this.db.get("game");
      if (s && s.expiry <= now) {
        await this.db.deleteAll();
        s = null;
        this.board = null;
      }
      const save = async () => {
        await this.db.setAlarm(
          s.rules ? deadline(s) : s.pending?.due || s.expiry,
        );
        // Keep the immutable board out of ordinary game writes and small sync responses.
        const { stops, polygons, ...game } = s;
        if (!game.boardParts) {
          const json = JSON.stringify({ stops, polygons });
          game.boardParts = s.boardParts = Math.ceil(json.length / 30000);
          for (let i = 0; i < game.boardParts; i++)
            await this.db.put(
              "board:" + i,
              json.slice(i * 30000, (i + 1) * 30000),
            );
        }
        await this.db.put("game", game);
      };
      if (s?.boardParts) {
        if (!this.board) {
          const parts = await Promise.all(
            Array.from({ length: s.boardParts }, (_, i) =>
              this.db.get("board:" + i),
            ),
          );
          this.board = JSON.parse(parts.join(""));
        }
        Object.assign(s, this.board);
      }
      if (!s?.rules && s?.pending?.due <= now) {
        release(s, now);
        await save();
      }
      if (s?.rules && !d) advance(s, now);
      if (!d) {
        if (s) await save();
        return;
      }
      const { op, key, name, k, a, b } = d;
      const fail = (error) => reply({ error });
      if (op === "create" && !s) {
        if (!valid(d.stops)) return fail("Choose at least three valid stops");
        if (
          d.zone != null &&
          (!Number.isFinite(d.zone) || d.zone < 1 || d.zone > 50000)
        )
          return fail("Choose a zone between 1 and 50,000 metres");
        if (d.shape != null && !validShape(d.shape))
          return fail("Invalid zone shape");
        const polygons = d.polygons;
        if (
          polygons != null &&
          !(
            Array.isArray(polygons) &&
            polygons.length &&
            polygons.every(
              (poly) =>
                Array.isArray(poly) &&
                poly.length &&
                poly.every(
                  (r) =>
                    Array.isArray(r) && r.length >= 3 && r.every(validPoint),
                ),
            )
          )
        )
          return fail("Invalid map boundary");
        if (polygons) d.area = boundsFor(polygons.flat(2));
        this.board = null;
        s = {
          polygons,
          shape: d.shape || "circle",
          zone: d.zone || 250,
          stops: d.stops,
          players: [],
          phase: "Lobby",
          round: 0,
          feed: [],
          history: [],
          scores: [],
          expiry: now + 86400000,
        };
        if (d.rules === true) {
          if (![1, 2, 3].includes(d.size)) return fail("Choose a game size");
          setup(s, d, now);
        } else if (
          validPoint(d.area?.center) &&
          Number.isFinite(d.area.radius) &&
          d.area.radius > 0
        )
          s.area = d.area;
      }
      if (!s) return fail("Room missing or expired");
      let me = s.players.findIndex((p) => p.key === key);
      if (me < 0) {
        if (
          !(op === "join" || (op === "create" && !s.players.length)) ||
          s.phase !== "Lobby" ||
          s.players.length >= 8
        )
          return fail("Room closed or code taken");
        if (
          typeof name !== "string" ||
          !name.trim() ||
          name.length > 18 ||
          s.players.some((p) => p.name === name)
        )
          return fail("Choose a unique name");
        me = s.players.push({ name, key }) - 1;
        log(s, name + " joined");
      }
      if (s.rules) {
        const phase = s.phase,
          prior = JSON.stringify(s.active),
          before = s.evidence?.length || 0;
        const waiting = s.pending;
        advance(s, now);
        if (waiting && !s.pending) await save();
        if (
          op === "photo" &&
          (s.evidence?.includes(d.id) ||
            s.history.some(
              (q) => q.id === d.id && q.answer === "Photo attached",
            ))
        )
          return reply({ photo: await this.db.get("photo:" + d.id) });
        if (
          d.photo &&
          (typeof d.photo !== "string" ||
            d.photo.length > 95000 ||
            !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(d.photo))
        )
          return fail("Invalid picture");
        try {
          const previousPin = s.pin;
          action(s, d, me, now);
          if (
            me !== s.round &&
            s.phase === "Search" &&
            s.pin &&
            previousPin !== s.pin &&
            ["ask", "arrive", "pin"].includes(op)
          ) {
            const tracks = (s.tracks ??= {});
            const route = (tracks[me] ??= []);
            route.push(s.pin.point.slice(0, 2));
            if (route.length > 64) route.shift();
          }
        } catch (e) {
          return fail(e.message);
        }
        let fix;
        const gps = d.fix;
        if (
          op === "sync" &&
          me === s.round &&
          s.phase === "Search" &&
          !s.rest &&
          gps &&
          gps.turn === s.turn &&
          Number.isFinite(gps.lat) &&
          Math.abs(gps.lat) <= 90 &&
          Number.isFinite(gps.lng) &&
          Math.abs(gps.lng) <= 180 &&
          Number.isFinite(gps.accuracy) &&
          gps.accuracy > 0 &&
          gps.accuracy <= 60
        ) {
          fix = {
            turn: s.turn,
            point: [gps.lat, gps.lng],
            accuracy: gps.accuracy,
            at: now,
          };
          await this.db.put("privateFix", fix);
        }
        if (
          (phase === "Search" && s.phase !== "Search") ||
          (s.rest && op === "rest")
        )
          await this.db.delete("privateFix");
        const changed =
          (fix ||
            op === "ask" ||
            op === "arrive" ||
            (op === "card" && waiting !== s.pending)) &&
          (await this.suggest(s, now, fix));
        if (d.photo && s.evidence?.length > before)
          await this.db.put("photo:" + s.evidence.at(-1), d.photo);
        if (op === "answer" && d.answer === "Photo attached")
          await this.db.put("photo:" + d.id, d.photo);
        if (
          op !== "sync" ||
          changed ||
          phase !== s.phase ||
          prior !== JSON.stringify(s.active)
        )
          await save();
        if (op === "sync" && d.watch === true)
          return reply({
            active:
              me === s.round &&
              d.turn === s.turn &&
              !s.rest &&
              ["Travel", "Search"].includes(s.phase),
            search: s.phase === "Search",
          });
        const result = ruleView(
          s,
          me,
          now,
          d.board || op === "create" || op === "join",
        );
        if (result.stops) result.polygons = s.polygons;
        if (Array.isArray(d.revisions)) {
          result.revisions = s.players.map((p) => p.revision || null);
          result.images = s.players.map((p, i) =>
            p.revision && d.revisions[i] !== p.revision ? p.image : null,
          );
        }
        return reply(result);
      }
      const hide = me === s.round,
        playing = s.phase === "Search",
        stop = (i) => Number.isInteger(i) && i >= 0 && i < s.stops.length;
      if (
        op === "start" &&
        me === 0 &&
        s.phase === "Lobby" &&
        s.players.length >= 2
      ) {
        s.phase = "Travel";
        log(s, "Everyone wait while the hider travels");
      } else if (op === "lock" && hide && s.phase === "Travel" && stop(b)) {
        Object.assign(s, {
          phase: "Search",
          target: b,
          start: now,
          bonus: 0,
          hand: [],
          offer: [],
          pile: [],
          limit: 4,
          rule: null,
          next: 0,
          history: [],
          blocked: -1,
        });
        s.hand = take(s, 2);
        log(s, "Stop locked • search begins");
      } else if (
        op === "chat" &&
        typeof d.msg === "string" &&
        d.msg.trim() &&
        d.msg.length <= 140
      ) {
        log(s, s.players[me].name + "  ·  " + d.msg);
      } else if (
        op === "ask" &&
        !hide &&
        playing &&
        !s.pending &&
        now >= s.next &&
        stop(b) &&
        Number.isInteger(k) &&
        questions[k] &&
        k !== s.blocked &&
        s.history.length < 30
      ) {
        if (k === 0 && (!stop(a) || distance(s.stops[a], s.stops[b]) < 300))
          return fail("Move at least 300 m from the marked stop");
        s.pending = {
          k,
          b,
          a: k === 0 ? a : null,
          due: now + 60000,
          id: crypto.randomUUID(),
        };
        if (!allowed(s, k, b)) return fail("Restriction active");
        s.rule = null;
        log(
          s,
          "Seekers requested " +
            questions[k] +
            " • " +
            (k === 0 ? s.stops[a][2] + " → " : "") +
            s.stops[b][2],
        );
      } else if (
        op === "answer" &&
        hide &&
        playing &&
        s.pending &&
        s.pending.id === d.id
      )
        release(s, now);
      else if (
        op === "keep" &&
        playing &&
        hide &&
        s.offer.includes(d.card) &&
        s.hand.length < s.limit
      ) {
        s.hand.push(d.card);
        s.offer = [];
      } else if (
        op === "discard" &&
        playing &&
        hide &&
        s.hand.includes(d.card)
      ) {
        s.hand.splice(s.hand.indexOf(d.card), 1);
      } else if (op === "card" && playing && hide) {
        const error = play(s, d.card, now);
        if (error) return fail(error);
        if (d.card === "Express") release(s, now);
        log(s, "Played " + d.card);
      } else if (op === "caught" && playing && hide) {
        const score = Math.floor((now - s.start) / 1000) + s.bonus;
        s.scores.push({ name: s.players[me].name, score });
        log(s, s.players[me].name + " found • " + score + " s");
        s.round++;
        Object.assign(s, {
          phase: s.round === s.players.length ? "Finished" : "Travel",
          target: null,
          pending: null,
          history: [],
          hand: [],
          offer: [],
          pile: [],
          rule: null,
          next: 0,
          blocked: -1,
        });
      } else if (!["create", "join", "sync"].includes(op))
        return fail("Action unavailable • refresh and retry");
      if (op !== "sync") await save();
      const {
        players,
        hand,
        target,
        offer,
        pile,
        stops,
        polygons,
        boardParts,
        ...view
      } = s;
      return reply({
        ...view,
        me,
        now,
        players: players.map((p) => p.name),
        ...(d.board || op === "create" || op === "join"
          ? { stops, polygons }
          : {}),
        ...(me === s.round ? { hand, target, offer, left: pile?.length } : {}),
      });
    });
  }
}
