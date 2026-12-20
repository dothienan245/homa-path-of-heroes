// HoMa telemetry + feedback receiver (Cloudflare Worker, D1 binding named DB). v1.1.0
// Routes: POST /e (events), POST /f (feedback), POST /forget (delete a browser's events), GET /config.
// No IP address or user agent is stored.
const ORIGINS = ["https://dothienan245.github.io", "http://localhost:8765"];
const KINDS = new Set(["sum", "consent", "off", "stage", "death", "choice", "advisor", "break", "art", "session"]);
const MAX_BODY = 64 * 1024, MAX_SAVE = 200 * 1024, MAX_EV = 60, HOUR = 3600e3;
const PAUSED = false; // set to true and redeploy to make every game stop sending

const json = (o, origin, status = 200) => new Response(JSON.stringify(o), { status,
  headers: { "content-type": "application/json", "access-control-allow-origin": origin || "*", "vary": "origin" } });
const okId = id => typeof id === "string" && /^[a-z0-9]{12,24}$/.test(id);
const num = (x, lo, hi) => typeof x === "number" && isFinite(x) && x >= lo && x <= hi;

function validEvent(e) {
  if (!e || typeof e !== "object" || !KINDS.has(e.k) || !num(e.s, 0, 1e9) || !num(e.t, 1.6e12, 4e12)) return false;
  if (e.lvl !== 1 && e.lvl !== 2) return false;
  if (e.stage != null && !num(e.stage, 0, 100000)) return false;
  if (e.sec != null && !num(e.sec, 0, 86400)) return false;
  if (e.cl != null && !num(e.cl, 1, 1000)) return false;
  // a stage cleared faster than one second is not a real fight
  if (e.k === "stage" && e.sec != null && e.sec < 1) return false;
  return JSON.stringify(e).length <= 2000;
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), origin = req.headers.get("origin");
    const allowed = origin && ORIGINS.includes(origin);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: {
      "access-control-allow-origin": allowed ? origin : "null", "access-control-allow-methods": "POST, GET",
      "access-control-allow-headers": "content-type", "access-control-max-age": "86400" } });
    if (req.method === "GET" && url.pathname === "/config") return json({ pause: PAUSED }, allowed ? origin : "*");
    if (req.method !== "POST") return json({ error: "method" }, null, 405);
    if (!allowed) return json({ error: "origin" }, null, 403);
    if (PAUSED) return json({ pause: true }, origin);
    const txt = await req.text();
    if (txt.length > (url.pathname === "/f" ? MAX_BODY + MAX_SAVE : MAX_BODY)) return json({ error: "size" }, origin, 413);
    let d; try { d = JSON.parse(txt) } catch { return json({ error: "json" }, origin, 400) }
    if (!okId(d.id)) return json({ error: "id" }, origin, 400);
    const now = Date.now(), ver = String(d.v || "").slice(0, 16);

    if (url.pathname === "/e") {
      if (!Array.isArray(d.ev)) return json({ error: "ev" }, origin, 400);
      const recent = await env.DB.prepare("SELECT COUNT(*) AS n FROM events WHERE pid = ? AND rcv > ?").bind(d.id, now - HOUR).first();
      if (recent && recent.n > 1500) return json({ error: "rate" }, origin, 429);
      const ev = d.ev.filter(validEvent).slice(0, MAX_EV);
      // a detailed (level 2) stream must start with the "reached Endless 20" consent event
      if (ev.some(e => e.lvl === 2)) {
        const has = await env.DB.prepare("SELECT 1 FROM events WHERE pid = ? AND k = 'consent' AND lvl = 2 LIMIT 1").bind(d.id).first();
        const inBatch = ev.some(e => e.k === "consent" && e.lvl === 2 && num(e.best, 20, 100000));
        if (!has && !inBatch) return json({ ok: 0, error: "l2" }, origin, 400);
      }
      if (ev.length) await env.DB.batch(ev.map(e => env.DB.prepare(
        "INSERT OR IGNORE INTO events (pid, seq, ver, lvl, t, k, data, rcv) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(d.id, e.s, ver, e.lvl, e.t, e.k, JSON.stringify(e), now)));
      return json({ ok: ev.length, pause: PAUSED }, origin);
    }
    if (url.pathname === "/f") {
      const kind = ["bug", "idea", "balance", "other"].includes(d.kind) ? d.kind : "other";
      const text = String(d.text || "").slice(0, 2000).trim();
      if (text.length < 3) return json({ error: "text" }, origin, 400);
      const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM feedback WHERE pid = ? AND rcv > ?").bind(d.id, now - HOUR).first();
      if (n && n.n >= 10) return json({ error: "rate" }, origin, 429);
      const info = d.info ? JSON.stringify(d.info).slice(0, 4000) : null;
      const save = d.save ? String(d.save).slice(0, MAX_SAVE) : null;
      await env.DB.prepare("INSERT INTO feedback (pid, ver, kind, text, info, save, rcv) VALUES (?, ?, ?, ?, ?, ?, ?)")
        .bind(d.id, ver, kind, text, info, save, now).run();
      return json({ ok: 1 }, origin);
    }
    if (url.pathname === "/forget") {
      await env.DB.batch([env.DB.prepare("DELETE FROM events WHERE pid = ?").bind(d.id),
        env.DB.prepare("DELETE FROM feedback WHERE pid = ?").bind(d.id)]);
      return json({ ok: 1 }, origin);
    }
    return json({ error: "route" }, origin, 404);
  },
  // daily clean-up (add a Cron Trigger such as "17 3 * * *"): data older than 12 months is removed
  async scheduled(evt, env) {
    const cut = Date.now() - 365 * 24 * HOUR;
    await env.DB.batch([env.DB.prepare("DELETE FROM events WHERE rcv < ?").bind(cut),
      env.DB.prepare("DELETE FROM feedback WHERE rcv < ?").bind(cut)]);
  },
};
