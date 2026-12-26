// Path of Heroes — TRIAL ROOM for matches between two people (v1.1.6e). It is not part of the game: no page links here, and wrangler.jsonc of the game does not know it.
// It is there to measure what a live match costs and how long an order takes. Run it here:  node tools/build_room.js && npx wrangler dev -c server/room/wrangler.jsonc
// Putting it on Cloudflare makes a second Worker with a name of its own; that is Ân's decision (npx wrangler deploy -c server/room/wrangler.jsonc).
//
// One room = one Durable Object. Both browsers and the room fight the same match with the same engine (src/engine/match.js); only orders and dice travel, never states.
//   POST /room {card}            → {code, key}     the first player
//   POST /room/CODE/join {card}  → {key}           the second one
//   GET  /room/CODE/ws           a WebSocket; its first message is {t:"hi", key}
//     → {t:"o", i, mi}           order i: skill mi
//     ← {t:"open", you, a, b, dice, orders, commit, left}     everything so far: also after a lost connection
//     ← {t:"o", i, o, d, m, left, late}                       order i, its dice, the mark of the state afterwards
//     ← {t:"end", res, secret}   the secret all dice came from: its SHA-256 was sent before the first order, so anybody can check that no die was chosen
// THE DICE: number i is the start of HMAC(secret, i). Nobody outside the room can know it before order i has been given.
// WHAT IT COSTS on the free plan: twenty messages count as one request, an order writes one row. Time is the narrow part: a room stays awake while it is played, so a match
// of seven minutes takes about 52 of the 13,000 GB-seconds of a day, 250 matches. One object that holds all rooms would be awake once for all of them (10,800 a day at
// most): that is how the real arena should be built.
// Before players may enter: the main server has to vouch for a card (here it only has to be lawful, not to be the player's own) and rooms per browser need a limit.
import { DurableObject } from "cloudflare:workers";
/*{{engine}}*/
/*{{card}}*/
const PAGE = /*{{page}}*/"", CLIENT = /*{{client}}*/"";
const TURN = 30e3, LATE_MAX = 3, KEEP = 10 * 60e3, MAX_CARD = 8 * 1024, CODE = /^[A-HJKMNP-Z2-9]{8}$/;
const hex = b => [...new Uint8Array(b)].map(v => v.toString(16).padStart(2, "0")).join(""), rnd = n => hex(crypto.getRandomValues(new Uint8Array(n)));
const json = (x, st = 200) => new Response(JSON.stringify(x), { status: st, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const goodCard = c => { try { return !!c && JSON.stringify(c).length <= MAX_CARD && !cardProblem(c) && !!ENGINE.heroFromCard(c) && !ENGINE.cardDoubt(c) } catch { return false } };
const shown = c => c && c.art ? { ...c, art: { ...c.art, plan: undefined } } : c;   // how the other one's AI is set is nobody's business

export default {
  async fetch(req, env) {
    const u = new URL(req.url), p = u.pathname, o = req.headers.get("origin");
    if (o && new URL(o).host !== u.host) return json({ error: "origin" }, 403);
    if (p === "/") return new Response(PAGE, { headers: { "content-type": "text/html; charset=utf-8" } });
    if (p === "/client.js") return new Response(CLIENT, { headers: { "content-type": "text/javascript; charset=utf-8" } });
    if (p === "/ping") return json({ ok: 1 });
    if (p === "/room" && req.method === "POST") {
      const abc = "ABCDEFGHJKMNPQRSTUVWXYZ23456789", code = [...crypto.getRandomValues(new Uint8Array(8))].map(v => abc[v % 31]).join("");
      return env.ROOM.getByName(code).fetch(new Request("http://room/make?code=" + code, req));
    }
    const m = /^\/room\/(\w+)\/(join|ws)$/.exec(p); if (!m || !CODE.test(m[1])) return json({ error: "route" }, 404);
    return env.ROOM.getByName(m[1]).fetch(new Request("http://room/" + m[2], req));
  }
};

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.q = Promise.resolve(); this.s = null;
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));   // answered without waking the room
  }
  // what is written down: k "room" (cards, keys, secret, deadline) and one row for every order. The state itself is never stored: it follows from them
  db(q, ...a) { return this.ctx.storage.sql.exec(q, ...a).toArray() }
  load() {
    if (this.r !== undefined) return this.r;
    this.db("CREATE TABLE IF NOT EXISTS room (k TEXT PRIMARY KEY, v TEXT)"); this.db("CREATE TABLE IF NOT EXISTS orders (i INTEGER PRIMARY KEY, o TEXT, d INTEGER)");
    const x = this.db("SELECT v FROM room WHERE k = 'room'")[0]; this.r = x ? JSON.parse(x.v) : null;
    this.os = this.db("SELECT o, d FROM orders ORDER BY i"); return this.r;
  }
  keep() { this.db("INSERT OR REPLACE INTO room (k, v) VALUES ('room', ?)", JSON.stringify(this.r)) }
  async die(i) {
    this.mac ||= crypto.subtle.importKey("raw", new TextEncoder().encode(this.r.secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    return new DataView(await crypto.subtle.sign("HMAC", await this.mac, new TextEncoder().encode(String(i)))).getUint32(0) || 1;
  }
  // after a pause Cloudflare may have put the room to sleep: the match is fought again from its orders
  state() {
    if (this.s) return this.s;
    const z = ENGINE.replayMatch({ a: this.r.a, b: this.r.b, dice: [this.r.d0, ...this.os.map(x => x.d)], orders: this.os.map(x => x.o) });
    if (!z.ok) throw new Error("replay " + z.error); return this.s = z.s;
  }
  async fetch(req) {
    const u = new URL(req.url), r = this.load(), body = req.method === "POST" ? await req.text() : "";
    if (u.pathname === "/make" || u.pathname === "/join") {
      let c = null; try { c = body.length <= 2 * MAX_CARD && JSON.parse(body).card } catch { } if (!goodCard(c)) return json({ error: "card" }, 400);
      if (u.pathname === "/make") {
        if (r) return json({ error: "taken" }, 409); const code = u.searchParams.get("code");
        this.r = { code, a: c, b: null, ka: rnd(12), kb: null, secret: rnd(32), d0: 0, late: { a: 0, b: 0 }, t: Date.now(), by: 0, end: null }; this.keep(); await this.ctx.storage.setAlarm(Date.now() + KEEP);
        return json({ code, key: this.r.ka });
      }
      if (!r) return json({ error: "none" }, 404); if (r.b) return json({ error: "full" }, 409);
      r.b = c; r.kb = rnd(12); r.d0 = await this.die(0); r.commit = hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(r.secret))); r.by = Date.now() + TURN; this.keep(); await this.ctx.storage.setAlarm(r.by);
      for (const ws of this.ctx.getWebSockets()) this.hello(ws); return json({ key: r.kb });
    }
    if (!r) return json({ error: "none" }, 404); if (req.headers.get("upgrade") !== "websocket") return json({ error: "ws" }, 426);
    const [mine, theirs] = Object.values(new WebSocketPair()); this.ctx.acceptWebSocket(theirs); return new Response(null, { status: 101, webSocket: mine });
  }
  who(ws) { return (ws.deserializeAttachment() || {}).by || null }
  tell(x, ws) { const t = JSON.stringify(x); for (const w of ws ? [ws] : this.ctx.getWebSockets()) if (ws || this.who(w)) try { w.send(t) } catch { } }
  hello(ws) {
    const by = this.who(ws), r = this.r; if (!by) return; if (!r.b) return this.tell({ t: "wait", code: r.code }, ws);
    this.tell({ t: "open", you: by, a: shown(r.a), b: shown(r.b), dice: [r.d0, ...this.os.map(x => x.d)], orders: this.os.map(x => x.o), commit: r.commit, left: Math.max(0, r.by - Date.now()), end: r.end || undefined, secret: r.end ? r.secret : undefined }, ws);
  }
  webSocketMessage(ws, m) { return this.q = this.q.then(() => this.heard(ws, m)).catch(e => { console.error(String(e)); try { ws.close(1011, "error") } catch { } }) }
  async heard(ws, m) {
    let x = null; try { x = typeof m === "string" && m.length < 200 && JSON.parse(m) } catch { } const r = this.load(); if (!x || !r) return ws.close(1008, "form");
    if (x.t === "hi") {
      const by = x.key === r.ka ? "a" : r.kb && x.key === r.kb ? "b" : null; if (!by) return ws.close(1008, "key");
      for (const w of this.ctx.getWebSockets()) if (w !== ws && this.who(w) === by) w.close(1000, "elsewhere");   // the newest window counts
      ws.serializeAttachment({ by }); return this.hello(ws);
    }
    const by = this.who(ws); if (!by) return ws.close(1008, "key"); if (x.t !== "o" || !r.b || r.end) return;
    const s = this.state(), i = this.os.length; if (x.i !== i || !ENGINE.matchCan(s, by).includes(x.mi)) return this.tell({ t: "no", i }, ws);
    r.late[by] = 0; await this.act(s, by, x.mi);
  }
  async act(s, by, mi, late) {
    const r = this.r, i = this.os.length, d = await this.die(i + 1), z = ENGINE.matchAct(s, by, mi, d); if (!z) throw new Error("order " + by + mi);
    this.s = z; this.os.push({ o: by + mi, d }); this.db("INSERT INTO orders (i, o, d) VALUES (?, ?, ?)", i, by + mi, d); r.by = Date.now() + TURN;
    this.tell({ t: "o", i, o: by + mi, d, m: ENGINE.matchMark(z), left: TURN, late });
    if (!ENGINE.matchTurn(z)) await this.over({ win: z.pvpResult.win ? "a" : "b" });
  }
  async over(res) { const r = this.r; r.end = res; this.keep(); this.tell({ t: "end", res, secret: r.secret }); await this.ctx.storage.setAlarm(Date.now() + KEEP) }
  // one alarm for a whole turn, not one for every order: it looks at the time and, if somebody has played since, sets itself again
  alarm() { return this.q = this.q.then(() => this.rang()) }
  async rang() {
    const r = this.load(); if (!r || !r.b || r.end) { for (const w of this.ctx.getWebSockets()) w.close(1000, "over"); await this.ctx.storage.deleteAll(); this.r = undefined; this.s = null; return }
    if (r.by <= Date.now() + 50) {
      const s = this.state(), by = ENGINE.matchTurn(s);
      if (++r.late[by] >= LATE_MAX) return this.over({ win: by === "a" ? "b" : "a", left: 1 });
      this.keep(); await this.act(s, by, ENGINE.matchAuto(s), 1); if (r.end) return;
    }
    await this.ctx.storage.setAlarm(r.by);
  }
  webSocketClose(ws, code) { try { ws.close(code === 1005 || code === 1006 ? 1000 : code) } catch { } }
}
