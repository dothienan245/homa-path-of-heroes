// Path of Heroes: play data, feedback and Hero Board (D1 binding named DB). v1.1.6g
// v1.1.5d: it is part of the Worker con-duong-anh-hung, together with the game's files (wrangler.jsonc). Cloudflare answers with a file when there is one and
// asks this code for everything else. The older Worker homa-telemetry only passes on what open tabs of older games still send there (server/forward.js).
// Routes: POST /e (events), POST /f (feedback), POST /forget (delete a browser's data), GET /config.
// Hero Board (v1.1.1): POST /b/log (Endless clears), POST /b/publish, GET /b/board, GET /b/hero, POST /b/card (v1.1.2c),
//   POST /b/duel (v1.1.3: starts a duel — the server picks the seed), POST /b/battle (v1.1.3: the skills pressed; the server fights the duel again
//   and records its own result), POST /b/report, POST /b/recover (move a hero to a new browser with its recovery code),
//   POST /b/retire (v1.1.4e: a player deleted the hero),
//   POST /b/save (v1.1.3c: a copy of the save, for players who agreed), POST /b/restore (v1.1.3c: the code alone brings the whole hero back).
// No IP address or user agent is stored. v1.1.6g: of players who agreed to it, a one-way code of the network address, for 30 days (see netOf).
const ORIGINS = ["https://con-duong-anh-hung.do-thienan-contact.workers.dev", "https://dothienan245.github.io", "http://localhost:8765"];
// Cloudflare builds the branch "dev" as well, at an address of its own (…-con-duong-anh-hung…). It has no database (wrangler.jsonc) and answers nobody
const HOSTS = /^((con-duong-anh-hung|homa-telemetry)\.do-thienan-contact\.workers\.dev|localhost|127\.0\.0\.1|w)$/;
const KINDS = new Set(["sum", "consent", "off", "stage", "death", "choice", "advisor", "break", "art", "session", "run"]);
const MAX_BODY = 64 * 1024, MAX_SAVE = 200 * 1024, MAX_EV = 200, MAX_CLOUD = 600 * 1024, SAVE_GAP = 15e3, SAVES_KEPT = 5, HOUR = 3600e3;
const PAUSED = false; // set to true and redeploy to make every game stop sending

const GAME_VER = /*{{ver}}*/"";           // the version of the game this server came with; every answer carries it (gv)
const SEASON = "1.1.5b";                // the Hero Board resets with each balance update
const ERA = 2;                          // saves of an earlier era are refused
// v1.1.6d — one question when a copy of this Worker starts instead of a dozen "create if missing": row 4 of the table eras says that the tables of v1.1.6d are there
const NEW_SQL = /*{{schema}}*/[], NEW_E = /*{{schema_e}}*/[], NEW_G = /*{{schema_g}}*/[];   // v1.1.6e: row 6; v1.1.6g: row 8
let made = null;
const eraReady = env => made || (made = (async () => {
  const have = new Set(((await env.DB.prepare("SELECT n FROM eras WHERE n IN (4, 6, 7, 8)").all()).results || []).map(x => x.n));
  if (!have.has(4)) await madeD(env); if (!have.has(6)) await env.DB.batch([...NEW_E.map(q => env.DB.prepare(q)), env.DB.prepare("INSERT OR IGNORE INTO eras (n, t) VALUES (6, ?)").bind(Date.now())]);
  // v1.1.6f: tickets of honest heroes that were marked as a jump only because a stage fell between two of them (see ticket): their gear is known again. Once
  if (!have.has(7)) await env.DB.batch([env.DB.prepare("UPDATE tickets SET st = NULL WHERE st = 'jump' AND hid IN (SELECT s.hid FROM sources s JOIN heroes h ON h.hid = s.hid WHERE s.bad = 0 AND s.ok > 0 AND h.status = 'ok')"), env.DB.prepare("INSERT OR IGNORE INTO eras (n, t) VALUES (7, ?)").bind(Date.now())]);
  // v1.1.6g: whoever is known now is an older hero (see fresh). Except for those the server has known from their first minute: all they had before the first ticket was the art they began
  // with. They do not stand on the board yet, so nobody there gets other rules; what they earned until now is not counted anew, so their purse begins with plenty
  if (!have.has(8)) await env.DB.batch([...NEW_G.map(q => env.DB.prepare(q)), env.DB.prepare("INSERT OR IGNORE INTO fresh (hid, t, has, w) SELECT s.hid, COALESCE(s.made, ?), 200, COALESCE((SELECT SUM(k.n) FROM tickets k WHERE k.hid = s.hid AND (k.st IS NULL OR k.st = 'jump')), 0) FROM sources s WHERE instr(COALESCE(s.old, ','), ',') = 0 AND COALESCE(s.imp, 0) = 0 AND NOT EXISTS (SELECT 1 FROM heroes h WHERE h.hid = s.hid AND h.status = 'ok')").bind(Date.now()),
    env.DB.prepare("UPDATE tickets SET st = NULL WHERE st = 'jump' AND hid IN (SELECT s.hid FROM sources s JOIN fresh f ON f.hid = s.hid WHERE s.bad = 0)"),   // marked so by mistake before v1.1.6f (row 7 mended only those on the board)
    env.DB.prepare("INSERT OR IGNORE INTO elders (hid) SELECT hid FROM (SELECT hid FROM heroes UNION SELECT hid FROM saves UNION SELECT hid FROM sources) WHERE hid NOT IN (SELECT hid FROM fresh)"), env.DB.prepare("INSERT OR IGNORE INTO eras (n, t) VALUES (8, ?)").bind(Date.now())]);
  return true;
})().catch(e => { made = null; throw e }));
const madeD = async env => {
  const key = [...crypto.getRandomValues(new Uint8Array(24))].map(v => v.toString(16).padStart(2, "0")).join("");
  await env.DB.batch(NEW_SQL.map(q => env.DB.prepare(q)).concat(env.DB.prepare("INSERT OR IGNORE INTO vault (k, v) VALUES ('ticket', ?)").bind(key), env.DB.prepare("INSERT OR IGNORE INTO eras (n, t) VALUES (4, ?)").bind(Date.now())));
};
// kept from the rules before v1.1.5b, or single clears whose sum stands in heads: nothing of it can be compared with a battle of today. The nightly clean-up drops them once (row 5)
const EVENTS_ALL = "CREATE VIEW IF NOT EXISTS events_all AS SELECT b.pid, json_extract(e.value, '$.s') AS seq, b.ver, json_extract(e.value, '$.lvl') AS lvl, json_extract(e.value, '$.t') AS t, json_extract(e.value, '$.k') AS k, e.value AS data, b.rcv FROM evb b, json_each(b.data) e";
const STAGES = "CREATE VIEW IF NOT EXISTS stages AS SELECT pid, t, json_extract(data, '$.mode') AS mode, json_extract(data, '$.stage') AS stage, json_extract(data, '$.sec') AS sec, json_extract(data, '$.hpLost') AS hpLost, json_extract(data, '$.cp') AS cp, json_extract(data, '$.tries') AS tries, json_extract(data, '$.art') AS art, json_extract(data, '$.cl') AS cl, json_extract(data, '$.auto') AS auto, COALESCE(json_extract(data, '$.farm'), 1) AS times FROM events_all WHERE k = 'stage' UNION ALL SELECT a.pid, a.t, json_extract(a.data, '$.mode'), json_extract(r.value, '$[0]'), json_extract(r.value, '$[1]'), json_extract(r.value, '$[2]'), json_extract(r.value, '$[3]'), json_extract(r.value, '$[4]'), json_extract(a.data, '$.art'), json_extract(a.data, '$.cl'), json_extract(a.data, '$.auto'), 1 FROM events_all a, json_each(json_extract(a.data, '$.rows')) r WHERE a.k = 'run'";
const OLD_TABLES = ["heroes_1_1_3", "saves_1_1_3", "clears_1_1_3", "reports_1_1_3", "duels_1_1_3", "heroes_1_1_5", "clears_1_1_5", "reports_1_1_5", "duels_1_1_5", "bossruns_1_1_5", "events", "clears"];
const BOARD_FROM = 20, PUB_GAP = 10 * 60e3, NEW_BEST_GAP = 3e3, MIN_SEC = 15, MAX_CLEARS_HOUR = 1200, BACKFILL = 7 * 24 * HOUR, EV_HOUR = 6000, GI_KEPT = 800, LOG_MAX = 50;
// v1.1.5c: games before 1.1.5c (no g in what they send) talk to the server after every single stage. Above this many clears or events in an hour they are asked to
// wait 15 minutes; they keep what they wanted to send
const OLD_CLEARS = 60, OLD_EVENTS = 100, OLD_WAIT = 15 * 60e3;
// season boss, what the server checks besides fighting the battle again: how many battles a browser starts, leaves and gets refused, and how long one took.
// The game cannot press skills faster than one every 150 ms (2× speed), so less than 120 ms a skill was not played.
const RUNS_HOUR = 40, LEFT_HOUR = 10, REFUSED_DAY = 5, ACT_MS = 120, RUN_LIFE = 3 * HOUR;
const STAGE_SEC = 3;                        // Endless: no stage falls faster; a jump of n stages needs at least n times this
const DUELS_HOUR = 60, DUEL_KEEP = 7 * 24 * HOUR;
// The battle engine: the same files as the game (src/engine/), put here by tools/build_worker.js.
/*{{engine}}*/
// what a card may hold, read from the engine's own tables
const RULES = { RARITY_CONFIG: ENGINE.RARITY_CONFIG, BASE_SUB: ENGINE.BASE_SUB, STAT_INCREASE: ENGINE.STAT_INCREASE, SLOT_MAIN: ENGINE.SLOT_MAIN, SLOT_SUBS: ENGINE.SLOT_SUBS,
  SETS: ENGINE.EQUIP_SETS.map(x => x.id).filter(x => x !== "vitality"), SCHOOLS: ENGINE.MARTIAL_SCHOOLS.map(x => x.id), blessProblem: ENGINE.blessProblem,
  ELEMS: ENGINE.ELEMENTS.map(x => x.id), MAX_CL: ENGINE.MAX_CHAR_LV, MAX_ML: ENGINE.MAX_MASTERY };
// One duel fought while the Worker starts (start-up has its own time budget): the first real check is then as fast as the next ones.
const WARM = /*{{warm}}*/null;
if (WARM) for (let i = 0; i < 6; i++) ENGINE.replayDuel(WARM);
// v1.1.4e: heroes their players deleted (table retired). They leave every list at once and cannot come back. With the player's agreement one copy stays for balance work,
// without name and code; without it the row only remembers that this hero is gone.
const isGone = async (env, hid) => { return !!(await env.DB.prepare("SELECT 1 FROM retired WHERE hid = ?").bind(hid).first()) };
const nameless = t => { try { const c = JSON.parse(t); if (!c || typeof c !== "object") return null; delete c.name; delete c.code; delete c.heroName; delete c.heroCode; delete c.charId; delete c.tk; return JSON.stringify(c) } catch { return null } };
// v1.1.4e — reading little. D1 counts every row a question looks at (5 million a day on the free plan). Counting a player's events for the hourly limit looked at all of them,
// for every parcel: 97% of everything that was read. So what is asked often now stands in one row:
//   meter  one row per browser: events in this hour, and whether it shares detailed play data;
//   heads  one row per hero: its last clear, its best clear of the season and the pieces seen in its clears;
//   evb    one row per parcel of events instead of one per event.
const hourOf = t => Math.floor(t / HOUR);
// v1.1.6d: a browser whose clock runs faster than time itself. Tools that speed a page up make everything in it faster, its clock included: one hero had 34 hours of its own
// time within two of ours. The game sends its clock with every question (n); older games give it away by events and clears from the future. A clock that is merely wrong stays
// wrong by the same amount, and one that is set anew jumps once and then stands. Only a lead that grows time after time without a rest (four times, ten minutes in all, a
// quarter faster than time) counts; a clock that was behind and catches up does not (only what lies ahead of the server is counted).
// The heroes of such a browser are taken off the board (status removed, why clock: nothing is deleted, the owner can put them back) and its battles and clears are not taken
const CLOCK = "clock", FAKED = "replay", FORGED = "forged", LOCKED = "locked", BARRED = [CLOCK, FAKED, FORGED, LOCKED], CLOCK_STEP = 30e3, CLOCK_UPS = 4, CLOCK_GAIN = 10 * 60e3;
async function fastClock(env, d, now) { const x = d.$ || (d.$ = {}); return x.fast ??= await clockOf(env, d, now) }   // once for every parcel
async function clockOf(env, d, now) {
  const ts = Array.isArray(d.ev) ? d.ev.map(e => e && e.t).filter(t => typeof t === "number" && isFinite(t)) : [];
  const own = typeof d.n === "number" && isFinite(d.n) ? d.n : ts.length ? Math.max(...ts) : null, lead = own == null ? 0 : Math.round(own - now), known = typeof d.n === "number";
  const x = await env.DB.prepare("SELECT t, lead, up, gain, bad FROM clocks WHERE pid = ?").bind(d.id).first();
  if (x && x.bad) return x.bad === 3 ? LOCKED : x.bad === 2 ? FORGED : CLOCK; if (own == null || !known && lead < 60e3) return false;   // events may have waited for a day: only those from the future tell something
  if (!x) { if (lead > 60e3) await env.DB.prepare("INSERT OR IGNORE INTO clocks (pid, t, lead) VALUES (?, ?, ?)").bind(d.id, now, lead).run(); return false }
  const more = Math.max(0, lead) - Math.max(0, x.lead);
  if (Math.abs(more) < CLOCK_STEP) { if (x.up && now - x.t > 2 * CLOCK_STEP) await env.DB.prepare("UPDATE clocks SET t = ?, lead = ?, up = 0, gain = 0 WHERE pid = ?").bind(now, lead, d.id).run(); return false }
  const runs = more > 0 && more > (now - x.t) / 4, up = x.up + (runs ? 1 : 0), gain = x.gain + (runs ? more : 0), bad = up >= CLOCK_UPS && gain >= CLOCK_GAIN;
  await env.DB.batch([env.DB.prepare("UPDATE clocks SET t = ?, lead = ?, up = ?, gain = ?, bad = ? WHERE pid = ?").bind(now, lead, up, gain, bad ? 1 : 0, d.id),
    ...(bad ? [env.DB.prepare("UPDATE heroes SET status = 'removed', why = ?, upd = ? WHERE pid = ? AND status != 'removed'").bind(CLOCK, now, d.id)] : [])]);
  return bad ? CLOCK : false;
}
// the hero itself is remembered too, so it does not come back through another browser. Only a hero of this browser: anybody could name the hid of another
const barHero = (env, hid, pid, now, why = CLOCK) => env.DB.prepare("INSERT INTO heroes (hid, pid, season, status, why, created, upd) VALUES (?, ?, ?, 'removed', ?, ?, ?) ON CONFLICT(hid) DO UPDATE SET status = 'removed', why = excluded.why, upd = excluded.upd WHERE heroes.pid = excluded.pid AND heroes.why IS NOT excluded.why").bind(hid, pid, SEASON, why, now, now).run();
// v1.1.6f: a save edited by hand climbed the board, because the best stage was taken from the logged clears whatever Power they were fought with. Three things stop that now:
//   forged  a card with a number no piece of gear can carry (ENGINE.cardForged, half as much again as the most there is) takes the hero off at once, the same way as the clock:
//           nothing is deleted, the player reads why, the owner can put it back. It is looked for wherever a card comes in: tickets, entries, battles with the season boss.
//           As with the clock the whole browser is meant (clocks.bad = 2), or a second hero would simply take the place of the first.
//           Deleting the hero clears the mark, so a new one begins clean. v1.1.6g: once a season; whoever edits a save again stays off the board (LOCKED): one player went
//           through three heroes in a day that way
//   POWER_MAX  a fifth above the strongest lawful hero found by simulation (419,950): a clear with more is written down but never counted
//   doubt   as long as a battle of the hero that ended differently is not made good by one that ends as told, or none could be checked for five tickets, its clears are not counted
const POWER_MAX = 500000;
const forged = (...cards) => cards.some(c => { try { return !!ENGINE.cardForged(c) } catch { return false } });
const barForged = async (env, hid, d, now) => {
  // v1.1.6g: the network remembers the first time too (n:code), for a browser is quickly emptied. The second time it is barred for a week: see netOf
  await netOf(env, d, now); const nets = ((await env.DB.prepare("SELECT nid, t FROM nets WHERE pid = ? AND t > ?").bind(d.id, now - 7 * 24 * HOUR).all()).results || []).slice(0, 8), who = [d.id, ...nets.map(x => "n:" + x.nid)];
  const why = await env.DB.prepare(`SELECT 1 FROM pardons WHERE season = ? AND pid IN (${who.map(() => "?").join(",")}) LIMIT 1`).bind(SEASON, ...who).first() ? LOCKED : FORGED; if (d.$) d.$.fast = why;
  await env.DB.batch([...nets.map(x => env.DB.prepare("INSERT OR IGNORE INTO pardons (pid, season, t) VALUES (?, ?, ?)").bind("n:" + x.nid, SEASON, now)),
    ...(why === LOCKED ? nets.filter(x => x.t > now - 3 * 24 * HOUR).map(x => env.DB.prepare("INSERT INTO netbars (nid, t, until) VALUES (?1, ?2, ?3) ON CONFLICT(nid) DO UPDATE SET until = ?3").bind(x.nid, now, now + NET_BAR)) : []),
    env.DB.prepare("INSERT INTO clocks (pid, t, lead, bad) VALUES (?1, ?2, 0, ?3) ON CONFLICT(pid) DO UPDATE SET bad = ?3").bind(d.id, now, why === LOCKED ? 3 : 2), env.DB.prepare("UPDATE heroes SET status = 'removed', why = ?, upd = ? WHERE pid = ? AND status != 'removed'").bind(why, now, d.id)]);
  await barHero(env, hid, d.id, now, why); return why };
async function meterOf(env, d) {
  const x = d.$ || (d.$ = {}); if (x.meter) return x.meter;
  const m = await env.DB.prepare("SELECT hr, n, l2 FROM meter WHERE pid = ?").bind(d.id).first(); if (m) return x.meter = m;
  await env.DB.prepare("INSERT OR IGNORE INTO meter (pid, hr, n, l2) VALUES (?, 0, 0, 0)").bind(d.id).run(); return x.meter = { hr: 0, n: 0, l2: 0 };
}
const HEAD = (env, hid) => env.DB.prepare("SELECT season, seq, h, t, st, hi, hiat, good, gi, hr, n FROM heads WHERE hid = ?").bind(hid);
const HEAD_SET = (env, hid, x) => env.DB.prepare(`INSERT INTO heads (hid, season, seq, h, t, st, hi, hiat, good, gi, hr, n) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
  ON CONFLICT(hid) DO UPDATE SET season = excluded.season, seq = excluded.seq, h = excluded.h, t = excluded.t, st = excluded.st, hi = excluded.hi, hiat = excluded.hiat, good = excluded.good, gi = excluded.gi, hr = excluded.hr, n = excluded.n`)
  .bind(hid, SEASON, x.seq ?? null, x.h ?? null, x.t ?? null, x.st ?? null, x.hi || 0, x.hiat ?? null, x.good ?? null, x.gi || "", x.hr || 0, x.n || 0);
// row = what HEAD found: used as it is, or started again in a new season (the chain goes on)
const headOf = (env, hid, row) => !row ? { season: SEASON, hi: 0, hiat: null, good: null, gi: "", hr: 0, n: 0 } : row.season === SEASON ? row : { ...row, season: SEASON, hi: 0, hiat: null, good: null, gi: "" };
// the pieces seen in clean clears of this season, the newest last
const addFps = (gi, more) => { const set = new Set(gi ? gi.split(",") : []); more.forEach(g => String(g || "").split(",").forEach(f => { if (f && f !== "-") { set.delete(f); set.add(f) } })); return [...set].slice(-GI_KEPT).join(",") };
const newCode = () => [...crypto.getRandomValues(new Uint8Array(10))].map(b => "ABCDEFGHJKMNPQRSTUVWXYZ23456789"[b % 31]).join("");
const codeHash = c => sha256(String(c).toUpperCase().replace(/[^A-Z0-9]/g, ""));
const json = (o, origin, status = 200) => new Response(JSON.stringify({ ...o, gv: GAME_VER }), { status,
  headers: { "content-type": "application/json", "access-control-allow-origin": origin || "*", "vary": "origin", "cache-control": "no-store" } });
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
  if (e.k === "run" && !(Array.isArray(e.rows) && e.rows.length <= 200 && e.rows.every(x => Array.isArray(x) && x.length <= 6 && x.every(v => typeof v === "number" && isFinite(v))))) return false;
  return JSON.stringify(e).length <= (e.k === "run" ? 8000 : 2000);
}

// ---- Hero Board helpers (the same cyrb53 hash as the game)
function cyrb53(str, seed = 0) { let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < str.length; i++) { const ch = str.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677) }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909); h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, "0") }
const hash28 = s => cyrb53(s, 1) + cyrb53(s, 7);
const okHid = h => typeof h === "string" && /^[0-9a-f]{28}$/.test(h);
// v1.1.2: level and proficiency are left out, so levelling after a clear does not change the build
const cardHash = c => { const { elem, art, eq } = c; const a = art ? { ...art, plan: undefined } : null; return hash28(JSON.stringify({ elem, art: a, eq })) };
// v1.1.2: one fingerprint per gear piece and one for the art (the same as cardFps in the game)
const cardFps = c => [...(c.eq || []).map(e => e ? hash28(JSON.stringify(e)).slice(0, 12) : "-"), c.art ? hash28(JSON.stringify({ ...c.art, plan: undefined })).slice(0, 12) : "-"];
const okGi = g => Array.isArray(g) && g.length === 7 && g.every(x => typeof x === "string" && /^([0-9a-f]{12}|-)$/.test(x));
const unseen = (c, set) => cardFps(c).filter(f => f !== "-" && !set.has(f)).length;
// v1.1.4: every question to D1 is a trip over the network, so questions that do not wait for each other go together
// a card waiting on the board (heroes.nxt) takes its place once every piece of it is known; null = nothing to do
function promote(env, hid, nxt, gi, now) {
  let n = null; try { n = JSON.parse(nxt || "null") } catch { }
  if (!n || !n.card || unseen(n.card, fpSet({ gi }))) return null; const c = n.card;
  return env.DB.prepare("UPDATE heroes SET card = ?, gh = ?, pw = ?, name = ?, code = ?, elem = ?, art = ?, cl = ?, nxt = NULL, status = CASE WHEN status = 'wait' THEN 'ok' ELSE status END, why = CASE WHEN why IN ('imported save', 'failed check') OR imp = 1 AND why IS NULL THEN ? WHEN status = 'wait' THEN NULL ELSE why END, upd = ? WHERE hid = ?")
    .bind(JSON.stringify(c), cardHash(c), n.pw | 0, c.name, String(c.code), c.elem, c.art.s, c.cl, verdict(c), now, hid);
}
// a hero takes its place on the board. One entry per browser and season: another hero of the same browser makes room
const enter = (env, x) => [env.DB.prepare("UPDATE heroes SET status = 'removed', why = 'replaced' WHERE pid = ? AND season = ? AND hid != ?").bind(x.pid, SEASON, x.hid),
  env.DB.prepare(`INSERT INTO heroes (hid, pid, season, ver, name, code, elem, art, cl, best, pw, card, gh, status, why, rc, head, imp, pub, upd, created, nxt)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(hid) DO UPDATE SET sea = CASE WHEN heroes.season = excluded.season THEN heroes.sea ELSE 0 END, pid = excluded.pid, season = excluded.season, ver = excluded.ver, name = excluded.name, code = excluded.code, elem = excluded.elem,
        art = excluded.art, cl = excluded.cl, best = excluded.best, pw = excluded.pw, card = excluded.card, gh = excluded.gh, rc = COALESCE(heroes.rc, excluded.rc),
        status = CASE WHEN heroes.status = 'removed' AND heroes.why != 'replaced' THEN 'removed' ELSE excluded.status END, why = excluded.why, head = excluded.head, imp = excluded.imp, pub = excluded.pub, upd = excluded.upd, nxt = excluded.nxt`)
    // v1.1.3: Power is worked out here from the card (without rank blessings), not taken from the browser
    .bind(x.hid, x.pid, SEASON, x.ver, x.c.name, String(x.c.code), x.c.elem, x.c.art.s, x.c.cl, x.best, ENGINE.pvpPower(ENGINE.heroFromCard(x.c)) | 0, JSON.stringify(x.c), cardHash(x.c), x.status, x.why, x.rc, x.head, x.imp ? 1 : 0, x.now, x.now, x.now, x.nxt)];
const ask = async (env, ...q) => (await env.DB.batch(q)).map(r => r.results || []);
const fpSet = x => new Set(x && x.gi ? x.gi.split(",") : []);
async function sha256(t) { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("") }
async function hasL2(env, d) { return !!(await meterOf(env, d)).l2 }
// layer 4: every number on a card must be one the game can roll. Returns the first problem, or null.
function cardProblem(c) {
  const R = RULES; if (!c || typeof c !== "object" || c.v !== 1) return "format";
  if (!R.ELEMS.includes(c.elem)) return "element";
  if (!Number.isInteger(c.cl) || c.cl < 1 || c.cl > R.MAX_CL) return "level";
  if (!Number.isInteger(c.ml) || c.ml < 0 || c.ml > R.MAX_ML) return "proficiency";
  { const b = R.blessProblem(c.buffs, c.cl); if (b) return b }
  if (c.av != null && !(typeof c.av === "string" && /^(f:(fire|water|wood|metal|earth)|s:s1)$/.test(c.av))) return "picture";
  if (typeof c.name !== "string" || c.name.length > 40 || !/^\d{4}$/.test(String(c.code))) return "name";
  const a = c.art; if (!a || !R.SCHOOLS.includes(a.s)) return "martial art";
  if (![1, 2].includes(a.t) || !Number.isInteger(a.lv) || a.lv < 0 || a.lv > 100 || !Array.isArray(a.mv) || a.mv.length !== 3) return "martial art";
  if (a.t === 2 && (!R.SCHOOLS.includes(a.b) || (a.a && !R.SCHOOLS.includes(a.a)))) return "martial art";
  for (const [i, m] of a.mv.entries()) {
    if (!m || !Number.isInteger(m.lv) || m.lv < 0 || m.lv > 15) return "skill level";
    const k = String(m.k || "");
    if (k.startsWith("t2:")) { if (a.t !== 2) return "skill"; const p = k.split(":").slice(1).map(Number); if (p.length !== 4 || p.some(x => !Number.isInteger(x) || x < 0) || p[0] >= R.SCHOOLS.length || p[1] >= R.SCHOOLS.length || p[2] !== i || p[3] > 2) return "skill" }
    else if (k !== `t1:${i}`) return "skill";
    // v1.1.5b: a fused skill belongs to the two arts it names, in that order, and a branch must be one this skill has
    const own = R.SCHOOLS.indexOf(a.a || a.s), body = k.startsWith("t2:") ? ENGINE.getT2Skills(own, R.SCHOOLS.indexOf(a.b)).find(x => k === `t2:${own}:${x.parentB.school}:${x.parentA.slot}:${x.parentB.slot}`) : {};
    if (!body) return "skill";
    if (m.br && (typeof m.br !== "object" || Object.keys(m.br).some(L => +L > m.lv || ![5, 10, 15].includes(+L)))) return "skill branch";
    const tb = ENGINE.skillBranches(R.SCHOOLS[own], i, body); if (m.br && Object.keys(m.br).some(L => !tb[L].some(o => o.n === m.br[L]))) return "skill branch";
  }
  if (!Array.isArray(c.eq) || c.eq.length !== 6) return "gear";
  const slots = new Set();
  for (const e of c.eq) { if (e === null) continue;
    const cfg = R.RARITY_CONFIG[e.r]; if (!cfg) return "gear rarity";
    if (!R.SLOT_MAIN[e.sl] || slots.has(e.sl)) return "gear slot"; slots.add(e.sl);
    if (!R.SLOT_MAIN[e.sl].includes(e.ms)) return "main stat";
    if (!Number.isInteger(e.lv) || e.lv < 0 || e.lv > cfg.maxLv) return "gear level";
    if (e.en && e.lv < 15) return "enhancement";
    if (e.set != null && !R.SETS.includes(e.set)) return "gear set";
    const nSub = e.r === "epic" ? 4 : cfg.subCount; if (!Array.isArray(e.sub) || e.sub.length > nSub) return "substats";
    const keys = new Set(); let rolls = 0, odd = 0;
    for (const [k, v, r] of e.sub) {
      if (k === e.ms || keys.has(k)) return "substat"; keys.add(k);
      // reforging a +15 piece may turn one line into any stat, also one this slot never drops (ATK% on an armor)
      if (!R.SLOT_SUBS[e.sl].includes(k) && (e.lv < 15 || ++odd > 1)) return "substat";
      const base = (R.BASE_SUB[e.r] || {})[k], inc = R.STAT_INCREASE[k]; if (!base || !inc) return "substat";
      const ms = cfg.milestones.filter(L => L <= e.lv).length; if (!Number.isInteger(r) || r < 0 || r > ms) return "substat rolls"; rolls += r;
      const cap = Math.floor((base[1] + r * inc[1]) * 1.02) + 1;   // v1.1.4: the +8% of an enhanced piece is not part of the stored value
      if (typeof v !== "number" || !isFinite(v) || v < 0 || v > cap) return `substat ${k}`;
    }
    if (rolls > cfg.milestones.filter(L => L <= e.lv).length) return "substat rolls";
  }
  return null;
}
// v1.1.6c: an entry that came from an imported save is checked by the server itself, not by hand. What the board shows is covered: the best stage counts logged
// clears only, the boss damage is fought again here, and the gear is held against the tables it is made from. Lawful: the mark goes. Not lawful: it says why
const IMPORTED = "imported save", FAILED = "failed check", UNSEEN = "no clears";   // v1.1.6d: UNSEEN = came by a boss battle, no Endless clear from stage 20 up is known yet
const verdict = c => { try { return cardProblem(c) || ENGINE.cardDoubt(c) ? FAILED : null } catch { return FAILED } };
const cardOf = t => { try { return JSON.parse(t || "null") } catch { return null } };
// rows of heroes as they are read: those still marked are checked and the answer is written down once
async function settle(env, rows) {
  const old = rows.filter(x => x && (x.why === IMPORTED || !x.why && x.best < BOARD_FROM)); if (!old.length) return rows;
  const was = old.map(x => x.why || null); for (const x of old) x.why = x.why ? verdict(cardOf(x.card)) : UNSEEN;
  await env.DB.batch(old.map((x, i) => env.DB.prepare("UPDATE heroes SET why = ? WHERE hid = ? AND why IS ?").bind(x.why, x.hid, was[i]))).catch(() => { });
  return rows;
}
// layer 5 (a stand-in for a fight on the server): Power far below what the bot needed for that stage is looked at by hand
function recPower(stage) { return 3000 + 55 * stage + 9.7 * stage * stage }

// v1.1.2c: lists show a public card — name, level, art and skill levels, gear set / rarity / enhancement — never stats or skill order.
// The full card goes only to a player who shares play data and asks for it to fight a duel (POST /b/card).
function publicCard(c) {
  if (!c) return null;
  const a = c.art ? { ...c.art, plan: undefined, mv: (c.art.mv || []).map(x => x ? { k: x.k, lv: x.lv } : null) } : null;
  return { v: c.v, season: c.season, av: c.av || null, name: c.name, code: c.code, elem: c.elem, cl: c.cl, art: a, eq: (c.eq || []).map(e => e ? { sl: e.sl, r: e.r, lv: e.lv, set: e.set || null } : null) };
}
// the reward picture shows only with the hero who won it
const pubRow = (x, first) => { const card = publicCard(JSON.parse(x.card || "null")); if (card && /^s:/.test(card.av || "") && x.hid !== first) card.av = null; return { ...x, card } };
// the hero with the most damage; from the end of the season on, the owner of the reward picture. A tie goes to whoever dealt it first
const SEA_ORDER = "sea DESC, seat ASC";
const RANK = "SELECT a.sea, (SELECT COUNT(*) + 1 FROM heroes b WHERE b.season = ?1 AND b.status = 'ok' AND (b.sea > a.sea OR (b.sea = a.sea AND b.seat < a.seat))) AS rank FROM heroes a WHERE a.hid = ?2";
const seaFirst = env => env.DB.prepare(`SELECT hid, sea FROM heroes WHERE season = ? AND status = 'ok' AND sea > 0 ORDER BY ${SEA_ORDER} LIMIT 1`).bind(SEASON).first();
// v1.1.5: the board is the 20 heroes with the most damage. Every other hero is stored as before, only not listed.
// v1.1.6d: one list for each minute, the same for everybody. Cloudflare runs many copies of this Worker at once, so the list of a minute is made by whoever asks
// first and written down (table boards); every other copy shows that one. The same time on the board always means the same content, whoever looks, wherever and on
// whatever device. It costs one row read a question instead of twenty. Never keep a list in a copy beyond its minute: that is how two players came to see two boards (v1.1.6b)
const TOP = 20, MINUTE = 5 * 60e3; let list = null;   // {m, j}: the list of slot m. Five minutes (one until v1.1.6d): an open board asked sixty times an hour
// v1.1.6d: whoever has fought the season boss is shown as it stood in its best battle, the one the damage comes from. The board used to show what the hero wore when its player
// last opened the board: with all gear taken off, 42 million damage stood beside six empty places
const COLS = "h.hid, h.name, h.code, h.elem, h.art, h.cl, h.best, h.pw, h.sea, h.card, h.status, h.why, h.upd, (SELECT b.card FROM bossruns b WHERE b.hid = h.hid AND b.st = 1 AND b.acts IS NOT NULL ORDER BY b.dmg DESC LIMIT 1) AS bc";
const asFought = x => { const c = x && x.sea > 0 && cardOf(x.bc); if (x) delete x.bc; if (!c) return x; try { const p = ENGINE.pvpPower(ENGINE.heroFromCard(c)) | 0, av = (cardOf(x.card) || {}).av; return { ...x, card: JSON.stringify({ ...c, av: av || c.av }), elem: c.elem, art: c.art.s, cl: c.cl, pw: p } } catch { return x } };
async function boardList(env) {
  const m = Math.floor(Date.now() / MINUTE); if (list && list.m === m) return list.j;
  try {
    const of = "SELECT j FROM boards WHERE season = ? AND m = ?", x = await env.DB.prepare(of).bind(SEASON, m).first(); let j = x && JSON.parse(x.j);
    if (!j) {
      const over = m * MINUTE >= ENGINE.SEASON.end, r = await env.DB.prepare(`SELECT ${COLS} FROM heroes h WHERE h.season = ? AND h.status = 'ok' AND h.sea > 0 ORDER BY ${SEA_ORDER} LIMIT ${TOP}`).bind(SEASON).all(), rows = (await settle(env, r.results || [])).map(asFought);
      const first = over && rows[0] ? rows[0].hid : null; j = { season: SEASON, t: m * MINUTE, over, first, by: "sea", top: rows.map(x => pubRow(x, first)) };
      // two copies may have made it at the same moment: the one that was written first counts for both
      try { j = JSON.parse((await ask(env, env.DB.prepare("INSERT OR IGNORE INTO boards (season, m, j) VALUES (?, ?, ?)").bind(SEASON, m, JSON.stringify(j)), env.DB.prepare("DELETE FROM boards WHERE m < ?").bind(m - 5), env.DB.prepare(of).bind(SEASON, m))).pop()[0].j) } catch { }
    }
    list = { m, j }; return j;
  } catch (e) { if (list) return { ...list.j, late: 1 }; throw e }   // late: not the newest, and the board says so
}
const seaOver = () => Date.now() >= ENGINE.SEASON.end;
async function boardGet(url, env, origin) {
  if (url.pathname === "/b/near") return json({ season: SEASON, near: [] }, origin);   // v1.1.5: gone; games that have not been reloaded still ask
  await eraReady(env).catch(e => { if (!list) throw e });
  if (url.pathname === "/b/board") return json({ ...await boardList(env), now: Date.now() }, origin);   // now: the game sets its clock for the board by it
  if (url.pathname === "/b/hero") {
    const hid = url.searchParams.get("hid"); if (!okHid(hid)) return json({ error: "hid" }, origin, 400);
    const x = await env.DB.prepare(`SELECT ${COLS} FROM heroes h WHERE h.hid = ?`).bind(hid).first();
    if (!x || x.why === "deleted") return json({ error: "none" }, origin, 404);
    await settle(env, [x]); const first = seaOver() ? await seaFirst(env) : null;
    return json(pubRow(asFought(x), first && first.hid), origin);
  }
  return json({ error: "route" }, origin, 404);
}
// v1.1.6c: a hero that moves to another browser goes on from the server's last clear, not from the one in its copy: the copy can be some minutes older, and every
// clear after it used to be passed over as "off the chain". The entry on the board comes along, so the new browser knows about it
async function handOver(env, hid) {
  const [[row], [h], [k]] = await ask(env, HEAD(env, hid), env.DB.prepare("SELECT best, elem, status, why, season, sea FROM heroes WHERE hid = ?").bind(hid), env.DB.prepare(RANK).bind(SEASON, hid)), hd = headOf(env, hid, row);
  return { chain: hd.h ? { seq: hd.seq, head: hd.h, best: hd.hi || 0, season: SEASON } : null, on: h && h.season === SEASON && h.status !== "removed" ? { ...h, rank: k ? k.rank : null } : null };
}
// ---- v1.1.6d: tickets (src/engine/source.js). All chance of a hero's battles and drops follows from a number the server hands out; the game reports what was won with it and
// gets the next one. sources: one row per hero (k = the open ticket, t = since when, far = best Endless stage told so far, old = the pieces it had before its first ticket,
// ok / bad = battles fought again here with the same / another end). tickets: what was won with each one. The seeds themselves are not stored: they come from the vault key
const WAVE_MS = 250, SLACK = 5 * 60e3, REPLAY_ACTS = 45, PROOF_ACTS = 90, BAD_MAX = 3, MISS_MAX = 5;
let vault = null;
const vaultKey = async env => vault = vault || (await env.DB.prepare("SELECT v FROM vault WHERE k = 'ticket'").first()).v;
const seedFor = async (env, hid, k) => (await sha256(`${await vaultKey(env)}:${hid}:${k}`)).slice(0, 16);
// v1.1.6g: two numbers that go with every ticket and come back with it. Nothing reads them in between
const rateFor = async (env, hid, k) => { const h = await sha256(`${await vaultKey(env)}:rate:${hid}:${k}`), n = i => 1 + (parseInt(h.slice(i, i + 6), 16) % 121 - 40) / 1000; return { drop: n(0), rare: n(6) } };
const okKeys = a => Array.isArray(a) ? a.filter(x => typeof x === "string" && /^[0-9a-z]{1,8}$/.test(x)).slice(0, 900) : [];
async function ticket(env, d, now) {
  const hid = d.hid; if (!okHid(hid)) return { ok: 0, error: "input" };
  const [[src], [h], [sv], [pf]] = await ask(env, env.DB.prepare(SRC_ROW).bind(hid), env.DB.prepare("SELECT pid, status, why FROM heroes WHERE hid = ?").bind(hid), env.DB.prepare("SELECT pid FROM saves WHERE hid = ?").bind(hid), env.DB.prepare("SELECT k, st, r, c, s, miss FROM proofs WHERE hid = ?").bind(hid)), proof = proofOf(pf);
  const own = sv || h || src; if (own && own.pid !== d.id) return { ok: 0, error: "owner" };
  if (h && h.status === "removed" && BARRED.includes(h.why)) return { ok: 0, error: h.why };
  const give = async (k, more) => ({ ok: 1, k, s: await seedFor(env, hid, k), rate: await rateFor(env, hid, k), ...more });
  if (!src) {   // first time: what the hero owns now is written down once. Nothing without a ticket is taken as known after this
    await env.DB.prepare("INSERT OR IGNORE INTO sources (hid, pid, k, t, far, old, imp, made) VALUES (?, ?, 1, ?, ?, ?, ?, ?)").bind(hid, d.id, now, num(d.best, 0, 1e5) ? d.best | 0 : 0, okKeys(d.old).join(","), d.imp ? 1 : 0, now).run();
    await env.DB.prepare("INSERT OR IGNORE INTO fresh (hid, t) SELECT ?1, ?2 WHERE NOT EXISTS (SELECT 1 FROM elders WHERE hid = ?1)").bind(hid, now).run();
    return give(1, { first: 1 });
  }
  if (forged(...(Array.isArray(d.cs) ? d.cs.slice(0, 16) : []).map(x => cardOf(x && x.i)))) return { ok: 0, error: await barForged(env, hid, d, now) };
  if (d.rate !== undefined && Number.isInteger(d.k)) { const a = d.rate || {}, b = await rateFor(env, hid, d.k); if (a.drop !== b.drop || a.rare !== b.rare) return { ok: 0, error: await barForged(env, hid, d, now) } }
  const log = d.k ? ENGINE.readLog(d.log) : null, next = src.k + 1;
  // v1.1.6g: a rest of an earlier ticket (told without tv) may come later than that: the answer to the parcel that told it was lost, and the ticket after it was in the same parcel.
  // It was taken for an older copy of the hero; the open ticket was closed over its head and what had dropped on it was of unknown origin
  const rest = d.tv === undefined && Number.isInteger(d.k) && d.k > 0 && d.k < src.k - 1;
  // an older copy of the hero, or one without its ticket: it goes on with a new one, so nothing can be drawn twice from the old
  if (!rest && (!Number.isInteger(d.k) || d.k > src.k || d.k < src.k - 1)) { await env.DB.prepare("UPDATE sources SET k = ?, t = ?, pid = ? WHERE hid = ? AND k = ?").bind(next, now, d.id, hid, src.k).run(); return give(next) }
  // how far a log leads from the stage known before; jump: it names a stage that had not been reached
  const walk = (l, from) => { let far = from, jump = false; for (const e of l ? l.list : []) if (e.b && e.b.mode === "endless") { if (e.b.stage > far + 1) { jump = true; far = e.b.stage - 1 } if (e.w + e.c > ENGINE.stageWaves("endless", e.b.stage)) far = Math.max(far, e.b.stage) } return { far, jump } };
  if (rest || d.k === src.k - 1) {   // the answer was lost, or something was won with it after it had been told
    const [[x]] = await ask(env, env.DB.prepare("SELECT log, n, st FROM tickets WHERE hid = ? AND k = ?").bind(hid, d.k)), was = x && ENGINE.readLog(JSON.parse(x.log));
    if (x && !x.st && log && log.n > x.n && samePart(was, log) && (log.n - x.n) * WAVE_MS <= now - src.t + SLACK) {
      // v1.1.6f: the stage that fell between two tickets counts as reached too. It was forgotten, so the next ticket of an honest hero was marked as a jump
      const w = walk(log, src.far || 0); await env.DB.batch([env.DB.prepare("UPDATE tickets SET log = ?, n = ? WHERE hid = ? AND k = ?").bind(JSON.stringify(d.log), log.n, hid, d.k), ...(!w.jump && w.far > (src.far || 0) ? [env.DB.prepare("UPDATE sources SET far = MAX(far, ?) WHERE hid = ?").bind(w.far, hid)] : []), ...purse(env, hid, src, d.k, log, was)]);
    }
    return give(src.k, { done: d.k, n: log ? log.n : 0, ...(proof && proof.st === 0 ? { prove: 1 } : null) });
  }
  // what is told must be possible: enough time for so many waves, no stage that was not reached, and the battles end the way they are told when they are fought again
  let st = !log ? "form" : log.n * WAVE_MS > now - src.t + SLACK ? "fast" : null, ok = 0; const way = walk(log, src.far || 0), far = way.far; if (way.jump) st = st || "jump";
  const seed = await seedFor(env, hid, src.k); let own2 = null, st2 = null;   // st2: the battle of an earlier ticket did not end as told. own2 "skills": the game itself says that its skills are not those of the card
  // v1.1.6e: one battle of the ticket, whatever its length, is fought again. A short one here and now; a long one in parts, by the calls of the game to /b/proof and otherwise with
  // the next tickets. As long as one is open no other is chosen, so not answering helps nobody
  const run = proof && proof.st === 0 ? await proofPart(env, hid, proof, REPLAY_ACTS) : null; let open = run && !run.done, ask1 = null, miss = proof ? proof.miss || 0 : 0;
  if (run && run.done) { ok = run.ok ? 1 : 0; if (!run.ok) st2 = "battle" }
  // v1.1.6f: a ticket that is marked as a jump is checked like any other. It was let through unchecked, so whoever skipped a stage now and then was never found out
  if ((!st || st === "jump") && !open && d.tv === ENGINE.ticketVer() && Array.isArray(d.bs)) {
    const whole1 = log.list.some(e => e.b && e.w === 1 && e.c >= ENGINE.stageWaves(e.b.mode, e.b.stage)), can = d.bs.slice(-12).filter(b => b && !b.x && typeof b.a === "string" && b.a.length <= 3000), b = can[crypto.getRandomValues(new Uint8Array(1))[0] % Math.max(1, can.length)];
    if (b) { miss = 0; let c = null; try { c = JSON.parse((Array.isArray(d.cs) ? d.cs : []).find(x => x && x.h === b.c).i) } catch { }
      const at = log.list.find(e => e.b && b.n0 >= e.n && b.n0 < e.n + e.c * e.x), k = ENGINE.readKey(String(b.k || ""));
      const fits = c && k && at && JSON.stringify(at.b) === JSON.stringify(k) && !cardProblem({ ...c, name: "", code: "0000" });
      if (!fits) st = "battle"; else { ask1 = { hid, k: src.k, st: 0, r: { i: b.i, n0: b.n0, k: b.k, l: b.l, a: b.a, f: b.f }, c, s: null };
        const e = !run && b.a.length <= REPLAY_ACTS ? await proofRun(env, hid, ask1, REPLAY_ACTS) : null; if (e && e.done) { if (e.ok) ok = 1; else st = "battle"; ask1.st = e.ok ? 1 : 2 } else open = true } }
    if (st !== "battle" && can.some(b => { let c = null; try { c = JSON.parse(d.cs.find(x => x && x.h === b.c).i) } catch { } return !c || cardProblem({ ...c, name: "", code: "0000" }) })) { st = "battle"; ask1 = null; open = false; ok = 0 }   // v1.1.6f: every card of the ticket must be lawful, not only that of the battle chosen
    if (!b && whole1 && ++miss >= MISS_MAX && !d.bs.some(b => b && b.x === 2)) st = st || "unproven";   // whole battles were won, time after time, but none can be looked at: what they gave does not count as known
  }
  if ((!st || st === "jump") && !ok && Array.isArray(d.bs) && d.bs.some(b => b && b.x === 2)) own2 = "skills";
  // v1.1.6g: what a hero of today wins while it wears a piece of unknown origin does not count as known either, or edited gear would be exchanged for real gear in an hour
  if (!st && src.fresh && (!ruled(d.tv) || d.tv === ENGINE.ticketVer() && log.list.some(e => e.b) && !(Array.isArray(d.cs) && d.cs.some(x => x && cardOf(x.i))) && !await firstDay(env, now))) st = "form";   // the game names a build for every wave it won
  // all a hero has won since its first ticket cannot have taken less time than has passed. A script that plays without the page is no faster than a player this way
  const busy = src.fresh && log ? Math.max(ENGINE.trophies(log).w * 300, (Array.isArray(d.bs) ? d.bs : []).reduce((n, b) => n + (b && typeof b.a === "string" ? b.a.length * 120 : 0), 0)) : 0;
  if (!st && busy && (src.busy || 0) + busy > now - src.since + 10 * 60e3) st = "rush";
  let odd = null; if (!st && src.fresh) { odd = await worn(env, hid, (Array.isArray(d.cs) ? d.cs : []).map(x => x && { c: cardOf(x.i), s: x.s }), { k: src.k, log, v: String(d.tv || ""), c: {} }, now); if (odd) st = SOURCE }
  const paid = purse(env, hid, src, src.k, log, null, st); if (busy && st !== "rush") paid.push(env.DB.prepare("UPDATE fresh SET busy = busy + ? WHERE hid = ?").bind(busy, hid));
  // three in a row take the hero off the board. A battle that was fought again and came out right clears the count: one odd report is no proof of anything
  const bad = ok && !st2 && st !== "battle" ? 0 : (src.bad || 0) + (st === "battle" || st === "fast" || st2 ? 1 : 0);
  await env.DB.batch([env.DB.prepare("INSERT OR IGNORE INTO tickets (hid, k, t, n, log, st, v) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(hid, src.k, now, log ? log.n : 0, JSON.stringify(log ? d.log : []), st, String(d.tv || "").slice(0, 20)),
    env.DB.prepare("UPDATE sources SET k = ?, t = ?, pid = ?, far = ?, ok = ok + ?, bad = ?, note = COALESCE(?, note) WHERE hid = ? AND k = ?").bind(next, now, d.id, far, ok, bad, st || st2 || own2, hid, src.k), ...paid,
    ...(ask1 ? [env.DB.prepare("INSERT OR REPLACE INTO proofs (hid, k, t, st, r, c, s, miss) VALUES (?, ?, ?, ?, ?, ?, ?, 0)").bind(hid, src.k, now, ask1.st, ask1.st ? null : JSON.stringify(ask1.r), ask1.st ? null : JSON.stringify(ask1.c), null)]
      : miss !== (proof ? proof.miss || 0 : 0) ? [env.DB.prepare("INSERT INTO proofs (hid, k, t, st, miss) VALUES (?, ?, ?, 1, ?) ON CONFLICT(hid) DO UPDATE SET miss = excluded.miss").bind(hid, src.k, now, miss)] : [])]);
  if (bad >= BAD_MAX) { await barHero(env, hid, d.id, now, FAKED); return { ok: 0, error: FAKED } }
  const net = src.fresh ? (await netOf(env, d, now)).bar : 0;
  return give(next, { ...(src.fresh ? { net } : null), done: src.k, n: log ? log.n : 0, st: st ? "no" : null, ...(src.fresh ? odd ? { odd } : st ? null : { odd: 0 } : null), ...(open ? { prove: 1 } : null) });
}
// one step of the open battle of a hero: at most n skills. The answer is written down; a wrong end also strikes the ticket the battle belongs to
async function proofRun(env, hid, p, n) {
  try { let o = p.s ? ENGINE.replayOpenPack(p.s) : ENGINE.replayOpen(await seedFor(env, hid, p.k), p.r, p.c); if (!p.s && !o.s) return { done: 1, ok: false };
    o = ENGINE.replayPart(o, p.r.a, n); if (!o.done) p.s = ENGINE.replayPack(o); return { done: !!o.done, ok: !!o.ok, at: o.at } } catch (e) { console.error(e); return { done: 1, ok: false } } }
const proofOf = x => { if (!x) return null; try { return { ...x, r: JSON.parse(x.r || "null"), c: JSON.parse(x.c || "null") } } catch { return { ...x, st: 2 } } };
async function proofPart(env, hid, p, n) {
  const e = await proofRun(env, hid, p, n);
  await env.DB.batch([env.DB.prepare("UPDATE proofs SET st = ?1, s = ?2, r = CASE WHEN ?1 = 0 THEN r ELSE NULL END, c = CASE WHEN ?1 = 0 THEN c ELSE NULL END WHERE hid = ?3 AND k = ?4 AND st = 0").bind(e.done ? e.ok ? 1 : 2 : 0, e.done ? null : p.s, hid, p.k),
    ...(e.done && !e.ok ? [env.DB.prepare("UPDATE tickets SET st = 'battle' WHERE hid = ? AND k = ?").bind(hid, p.k)] : [])]);
  return e;
}
// POST /b/proof: the game asks the server to go on with the battle it is fighting again. Nothing but the name of the hero is sent, so there is nothing to forge
async function proofGo(env, d, now) {
  const hid = d.hid; if (!okHid(hid)) return { ok: 0, error: "input" };
  const [[src], [x]] = await ask(env, env.DB.prepare("SELECT pid, bad FROM sources WHERE hid = ?").bind(hid), env.DB.prepare("SELECT k, st, r, c, s, miss FROM proofs WHERE hid = ?").bind(hid));
  if (!src || src.pid !== d.id) return { ok: 0, error: "owner" }; if (!x || x.st !== 0) return { ok: 1, more: 0 };
  const e = await proofPart(env, hid, proofOf(x), PROOF_ACTS); if (!e.done) return { ok: 1, more: 1 };
  const bad = e.ok ? 0 : (src.bad || 0) + 1; await env.DB.prepare("UPDATE sources SET ok = ok + ?, bad = ?, note = COALESCE(?, note) WHERE hid = ?").bind(e.ok ? 1 : 0, bad, e.ok ? null : "battle", hid).run();
  if (bad >= BAD_MAX) { await barHero(env, hid, d.id, now, FAKED); return { ok: 0, error: FAKED } }
  return { ok: 1, more: 0 };
}
// the log told first is the beginning of the longer one
const flat = l => l.list.flatMap(e => e.buy ? Array(Math.min(e.x, 5e3)).fill("$" + JSON.stringify(e.buy)) : Array(Math.min(e.x, 5e3)).fill(0).flatMap(() => Array.from({ length: e.c }, (_, i) => JSON.stringify(e.b) + (e.w + i))));
const samePart = (a, b) => { if (!a) return false; const x = flat(a), y = flat(b); return x.every((v, i) => v === y[i]) };
// which pieces of a card did not come out of the game? src = origins told by the game, one per place (six pieces, the art). null = nothing is known about this hero yet
// now = a ticket that is being told at this moment. hard: the pieces a hero of today (fresh) may not wear; wait: a piece names a place on a ticket that has not been told yet
async function strangers(env, hid, c, src, now) {
  const C = now && now.c || {};   // several builds of one ticket: the row of the hero and the tickets are asked for once
  const me = C.me || (C.me = await env.DB.prepare("SELECT s.k, s.old, s.imp, f.hid AS fresh, f.over FROM sources s LEFT JOIN fresh f ON f.hid = s.hid WHERE s.hid = ?").bind(hid).first()); if (!me) return null;
  const old = new Set(me.fresh ? [] : (me.old || "").split(",")), over = new Set((me.over || "").split(",")); let wait = false; const all = Array.isArray(src) ? src : [], art = c.art, ks = new Set(), rd = o => { const m = /^(\d{1,7})\.(\d{1,7})\.(\d{1,2})$/.exec(typeof o === "string" ? o : ""); return m ? m.slice(1).map(Number) : null };
  const parts = o => o && Array.isArray(o.f) ? o.f.slice(0, 2) : [o]; all.forEach(x => x && parts(x.o).forEach(o => { const p = rd(o); if (p) ks.add(p[0]) }));
  const logs = C.logs || (C.logs = new Map()); if (now) { logs.set(now.k, { ...now.log, v: now.v }); ks.delete(now.k) } for (const k of [...ks]) if (logs.has(k)) ks.delete(k);
  const rows = ks.size ? (await env.DB.prepare(`SELECT k, log, v FROM tickets WHERE hid = ? AND st IS NULL AND k IN (${[...ks].slice(0, 16).map(() => "?").join(",")})`).bind(hid, ...[...ks].slice(0, 16)).all()).results || [] : []; for (const k of ks) logs.set(k, null); for (const x of rows) logs.set(x.k, { ...ENGINE.readLog(JSON.parse(x.log)), v: x.v });
  const older = o => { const p = rd(o), l = p && logs.get(p[0]); return !!l && l.v !== ENGINE.ticketVer() && (!me.fresh || ruled(l.v)) && p[1] < l.n };   // drawn by other rules: only its place is looked up
  const piece = async o => { const p = rd(o), l = p && logs.get(p[0]); if (p && (l ? p[1] >= l.n && p[0] >= me.k - 1 : p[0] >= me.k)) wait = true; if (!l || over.has(String(p[0])) && l.list.some(e => e.buy && p[1] >= e.n && p[1] < e.n + e.x)) return null; return ENGINE.pieceOf(await seedFor(env, hid, p[0]), logs.get(p[0]), p[1], p[2]) }, had = o => typeof o === "string" && o[0] === "~" && old.has(o.slice(1));
  const out = []; let filed = false; const known = o => { if (had(o)) { if (me.imp) filed = true; return true } return false };
  for (let i = 0; i < 6; i++) { const e = c.eq[i], x = all[i]; if (!e) continue; if (x && (known(x.o) || older(x.o))) continue; const b = x && await piece(x.o); if (!b || !ENGINE.sameGear(e, x, b)) out.push(e.sl) }
  { const x = all[6], ps = x ? parts(x.o) : []; let good = false;
    if (ps.length === 1) { const b = await piece(ps[0]); good = known(ps[0]) || older(ps[0]) || !!b && b.type === "martial" && art.t === 1 && b.schoolId === art.s && b.rarity === art.r || art.t === 1 && ["common", "uncommon"].includes(art.r) }   // the art a hero begins with
    else if (ps.length === 2 && art.t === 2) { const [a, b] = [await piece(ps[0]), await piece(ps[1])];
      if (ps.some(older)) good = ps.every(o => older(o) || known(o)) || !!(a || b);
      else if (a && b) { const f = a.type === "martial" && b.type === "martial" && ENGINE.fuseArts(a, b), m = f && f.success && ENGINE.heroCard({ martial: f.result, equips: [], buffs: [] }).art; good = !!m && m.r === art.r && m.s === art.s && m.b === art.b && m.mv.every((v, i) => v.k === art.mv[i].k) }
      else good = (!!a || known(ps[0])) && (!!b || known(ps[1])) }
    if (!good) out.push("art") }
  // Rare and below never holds anybody back: such pieces may have dropped in the first minute, before the hero had a ticket
  const hard = me.fresh ? out.filter(k => BEST_R.has(k === "art" ? art.r : c.eq.find(e => e && e.sl === k).r)) : [];
  return { bad: out, filed, fresh: !!me.fresh, hard, wait };
}
const SOURCE = "source", FILED = "file";   // marks on the board: a piece that did not drop in the game; pieces that came with an imported file
// ---- v1.1.6g: heroes made from now on. The server knows a hero from its first minute, so everything good it wears must have dropped on one of its tickets. For the heroes from before
// (table elders) that cannot be known, and they keep the mark. fresh also keeps the purse: Trophies come from hunts and milestone bosses alone, so whoever buys more than the
// tickets have earned has edited the number; what was bought with that ticket is then unknown
// A game that says its ticket was drawn by other rules has its pieces only looked up, not drawn again. So a hero of today may say so only of rules there really were:
// when SRC_VER or ENGINE_VER goes up, the former ticketVer() is added here
const OLD_RULES = [], ruled = v => v === ENGINE.ticketVer() || OLD_RULES.length > 0 && (v === "mix" || OLD_RULES.includes(v));
const BEST_R = new Set(["epic", "legend", "mythic"]), SRC_ROW = "SELECT s.pid, s.k, s.t, s.far, s.bad, f.hid AS fresh, f.t AS since, f.busy, f.has, f.ms, f.w, f.over FROM sources s LEFT JOIN fresh f ON f.hid = s.hid WHERE s.hid = ?";
function purse(env, hid, src, k, log, was, st) {
  if (!src.fresh || !log || ["form", "fast", "battle", "unproven", "rush"].includes(st)) return [];
  const a = ENGINE.trophies(log, src.ms || 0), b = was ? ENGINE.trophies(was, src.ms || 0) : { got: 0, spent: 0, w: 0 }, has = (src.has || 0) + (st ? 0 : a.got - b.got) - (a.spent - b.spent);
  return [env.DB.prepare("UPDATE fresh SET has = ?, ms = ?, w = w + ?, over = CASE WHEN ? THEN COALESCE(over || ',', '') || ? ELSE over END WHERE hid = ?").bind(Math.max(0, has), Math.max(src.ms || 0, a.ms), a.w - b.w, has < 0 ? 1 : 0, String(k), hid)];
}
const firstDay = async (env, t) => { const e = await env.DB.prepare("SELECT t FROM eras WHERE n = 8").first(); return !!e && t - e.t < 24 * HOUR };
// what of these builds is of unknown origin? null = nothing. A game from before v1.1.6g tells no origins: for one day such tabs may still be open
async function worn(env, hid, builds, now, t) {
  const all = builds.filter(x => x && x.c).slice(-12), odd = new Set(); if (all.some(x => !Array.isArray(x.s)) && await firstDay(env, t)) return null;
  for (const x of all) { const r = await strangers(env, hid, x.c, x.s, now); (r ? r.hard : []).forEach(k => odd.add(k)) }
  return odd.size ? [...odd] : null;
}
// the level of a hero of today, held against the waves its own tickets tell. Until v1.1.6g the number of foes was taken from the save itself
const grownBy = (x, c) => { try { return !!(x && x.fresh && c && ENGINE.progressDoubt({ cl: c.cl, ml: c.ml, k: x.w || 0, s: x.w || 0, b: Math.min(x.far || 0, x.w || 0) })) } catch { return false } };
const sourceMark = x => !x || x.fresh ? null : x.bad.length ? SOURCE : x.filed ? FILED : null;
// a copy of a save, packed: "z:" + base64 of gzip
const b64 = u => { let t = ""; for (let i = 0; i < u.length; i += 8192) t += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(t) };
const pump = async (u, by) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(by)).arrayBuffer());
const pack = async t => "z:" + b64(await pump(new TextEncoder().encode(t), new CompressionStream("gzip")));
const unpack = async t => { if (typeof t !== "string" || !t.startsWith("z:")) return t; try { return new TextDecoder().decode(await pump(Uint8Array.from(atob(t.slice(2)), c => c.charCodeAt(0)), new DecompressionStream("gzip"))) } catch { return "null" } };
// v1.1.6g — networks. Whoever edits saves again and again starts over with a clean browser, so the mark has to be on something else as well. The address of a request becomes a code
// that cannot be turned back (nid, made with the key of the vault); only that is kept, for 30 days, and only of players who agreed to it (nt).
// Many people share one address (a school, a phone network), so a barred network never touches anybody who was there before: only browsers that appear on it for the first time
// after the bar, and have no older hero, stay off the board until it is over (a week)
const NET_BAR = 7 * 24 * HOUR;
const netCode = async (env, ip) => (await sha256(`${await vaultKey(env)}:net:${ip.includes(":") ? ip.toLowerCase().split("::")[0].split(":").slice(0, 4).join(":") : ip}`)).slice(0, 20);
async function netOf(env, d, now) { const x = d.$ || (d.$ = {}); return x.net ??= await netLook(env, d, now, x.ip) }
async function netLook(env, d, now, ip) {
  const own = env.DB.prepare("SELECT MAX(bar) AS bar FROM nets WHERE pid = ?").bind(d.id);
  if (d.nt !== 1 || !ip) { const m = await own.first(); return { bar: m && m.bar > now ? m.bar : 0 } }
  const nid = await netCode(env, ip), [[me], [b], [m]] = await ask(env, env.DB.prepare("SELECT t FROM nets WHERE nid = ? AND pid = ?").bind(nid, d.id), env.DB.prepare("SELECT t, until FROM netbars WHERE nid = ? AND until > ?").bind(nid, now), own);
  let bar = m && m.bar > now ? m.bar : 0;
  if (!me) { let mine = 0;
    if (b && !await env.DB.prepare("SELECT 1 FROM sources WHERE pid = ?1 AND made < ?2 UNION ALL SELECT 1 FROM heroes WHERE pid = ?1 AND created < ?2 LIMIT 1").bind(d.id, b.t).first()) mine = b.until;
    await env.DB.batch([env.DB.prepare("INSERT OR IGNORE INTO nets (nid, pid, t, first, bar) VALUES (?, ?, ?, ?, ?)").bind(nid, d.id, now, now, mine), env.DB.prepare("INSERT OR IGNORE INTO agreed (pid, ver, t) VALUES (?, ?, ?)").bind(d.id, String(d.v || "").slice(0, 16), now)]); bar = Math.max(bar, mine);
  } else if (now - me.t > 12 * HOUR) await env.DB.prepare("UPDATE nets SET t = ? WHERE nid = ? AND pid = ?").bind(now, nid, d.id).run();
  return { bar };
}
// what holds for every hero of today, whatever it wears: the player has agreed to the text of v1.1.6g, and the browser is not kept off because of its network
async function fair(env, d, now) { const n = await netOf(env, d, now); if (d.nt !== 1 && !await firstDay(env, now)) return { error: "l2", wait: 10 * 60e3 }; return n.bar ? { error: "network", until: n.bar } : null }
const partOf = w => /skill|martial/.test(w) ? "martial art" : /gear|stat|enhance/.test(w) ? "gear" : "hero";   // v1.1.6g: which part of a card was refused, not which rule it broke
// may a hero of today stand on the board like this? null = yes, and always for one from before v1.1.6g. seen: a card without origins (a tab from before) waits for a clear as it always did
async function barFresh(env, hid, c, src, seen, d, now) {
  const [[x], [old]] = await ask(env, env.DB.prepare(SRC_ROW).bind(hid), env.DB.prepare("SELECT 1 AS y FROM elders WHERE hid = ?").bind(hid));
  if (old || x && !x.fresh) return null; if (!x) return { error: "ticket", wait: 30e3 };
  const f = await fair(env, d, now); if (f) return f;
  if (grownBy(x, c)) return { error: "progress" }; if (!Array.isArray(src)) return seen ? null : { error: "version" };
  const r = await strangers(env, hid, c, src); return r.hard.length ? r.wait ? { error: "ticket", wait: 30e3 } : { error: SOURCE, odd: r.hard } : null;
}
async function boardPost(path, d, env, origin, now, ver) {
  const hid = d.hid; await eraReady(env);
  if (d.era !== ERA && path !== "/b/restore") return json({ ok: 0, error: "version" }, origin, 409);
  if (path === "/b/report") {
    if (!okHid(hid)) return json({ error: "hid" }, origin, 400);
    await env.DB.prepare("INSERT OR IGNORE INTO reports (hid, pid, why, rcv) VALUES (?, ?, ?, ?)").bind(hid, d.id, String(d.why || "").slice(0, 200), now).run();
    const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM reports WHERE hid = ?").bind(hid).first();
    // v1.1.2c: three reports mark the entry "unverified"; nothing is hidden until the owner of the board removes it by hand
    await env.DB.prepare("UPDATE heroes SET reports = ?, why = CASE WHEN ? >= 3 AND why IS NULL THEN 'reports' ELSE why END WHERE hid = ?")
      .bind(n.n, n.n, hid).run();
    return json({ ok: 1 }, origin);
  }
  if (path === "/b/recover") {
    if (!okHid(hid) || typeof d.rc !== "string") return json({ error: "input" }, origin, 400);
    const x = await env.DB.prepare("SELECT rc FROM heroes WHERE hid = ?").bind(hid).first();
    if (!x || x.rc !== await sha256(d.rc.trim().toUpperCase())) return json({ ok: 0, error: "code" }, origin, 403);
    await env.DB.batch([env.DB.prepare("UPDATE heroes SET pid = ?, upd = ? WHERE hid = ?").bind(d.id, now, hid), env.DB.prepare("UPDATE saves SET pid = ? WHERE hid = ?").bind(d.id, hid)]);
    return json({ ok: 1, ...await handOver(env, hid) }, origin);
  }
  // v1.1.6c: whether this browser still holds the hero, asked when the game opens: a hero taken with its code to another device was found out only at the next copy
  if (path === "/b/where") {
    if (!okHid(hid)) return json({ error: "hid" }, origin, 400);
    const [[s], [h]] = await ask(env, env.DB.prepare("SELECT pid, t FROM saves WHERE hid = ?").bind(hid), env.DB.prepare("SELECT pid, status, why FROM heroes WHERE hid = ?").bind(hid)), own = s || h;
    return json({ ok: 1, mine: !own || own.pid === d.id ? 1 : 0, t: s ? s.t : null, off: h && h.pid === d.id && h.status === "removed" && BARRED.includes(h.why) ? h.why : null }, origin);
  }
  // v1.1.3c: the code alone finds the hero. The first call only shows what was found; with take = 1 the hero moves to this browser
  if (path === "/b/restore") {
    if (typeof d.rc !== "string" || d.rc.length > 40) return json({ error: "input" }, origin, 400);
    const h = await codeHash(d.rc);
    const s = await env.DB.prepare("SELECT hid, data, t FROM saves WHERE rc = ?").bind(h).first();
    if (!s) return json({ ok: 0, error: await env.DB.prepare("SELECT 1 FROM heroes WHERE rc = ?").bind(h).first() ? "nosave" : "code" }, origin, 404);
    let more = null;
    if (d.take) { await env.DB.batch([env.DB.prepare("UPDATE saves SET pid = ? WHERE hid = ?").bind(d.id, s.hid),
      env.DB.prepare("UPDATE heroes SET pid = ?, upd = ? WHERE hid = ?").bind(d.id, now, s.hid)]); more = await handOver(env, s.hid) }
    return json({ ok: 1, hid: s.hid, t: s.t, ...(d.z && s.data.startsWith("z:") ? { z: s.data.slice(2) } : { save: await unpack(s.data) }), ...more }, origin);
  }
  // v1.1.4e: open to everyone, also to players who stopped sharing: a hero can always be taken off the board
  if (path === "/b/retire") {
    if (!okHid(hid)) return json({ error: "hid" }, origin, 400);
    const [[h], [s], runs] = await ask(env, env.DB.prepare("SELECT pid, elem, cl, best, sea, card FROM heroes WHERE hid = ?").bind(hid), env.DB.prepare("SELECT pid, data FROM saves WHERE hid = ?").bind(hid),
      env.DB.prepare("SELECT sid, card FROM bossruns WHERE hid = ? AND pid = ? AND card IS NOT NULL").bind(hid, d.id));
    if (h && h.pid !== d.id || !h && s && s.pid !== d.id) return json({ ok: 0, error: "owner" }, origin, 403);   // it lives in another browser now
    const keep = !!d.keep && await hasL2(env, d);
    let data = null, p = null;
    if (keep) {
      if (typeof d.save === "string" && d.save.length <= MAX_CLOUD) try { const x = JSON.parse(d.save); if (x && x.era === ERA && RULES.ELEMS.includes(x.elemId) && hash28("poh-hero:" + x.charId) === hid) { p = x; data = nameless(d.save) } } catch { }
      if (!data && s) { const t = await unpack(s.data); data = nameless(t); try { p = JSON.parse(t) } catch { } }
      if (data) data = await pack(data);
    }
    if (!h && !s && !p) return json({ ok: 1, kept: 0 }, origin);   // the server never knew it
    list = null;
    await env.DB.batch([
      env.DB.prepare("INSERT INTO retired (hid, pid, ver, t, elem, cl, best, sea, card, data) VALUES (?,?,?,?,?,?,?,?,?,?) ON CONFLICT(hid) DO NOTHING")
        .bind(hid, d.id, ver, now, keep ? (h ? h.elem : p ? p.elemId : null) : null, keep ? (h ? h.cl : p ? p.cl | 0 : null) : null, keep ? (h ? h.best : p && p.achievements ? p.achievements.endlessBest | 0 : null) : null, keep && h ? h.sea : null, keep && h ? nameless(h.card) : null, data),
      env.DB.prepare("DELETE FROM saves WHERE hid = ? AND pid = ?").bind(hid, d.id), env.DB.prepare("DELETE FROM heads WHERE hid = ?").bind(hid),
      env.DB.prepare("DELETE FROM sources WHERE hid = ?").bind(hid), env.DB.prepare("DELETE FROM tickets WHERE hid = ?").bind(hid), env.DB.prepare("DELETE FROM proofs WHERE hid = ?").bind(hid), env.DB.prepare("DELETE FROM fresh WHERE hid = ?").bind(hid),
      env.DB.prepare("INSERT OR IGNORE INTO pardons (pid, season, t) SELECT pid, ?, ? FROM clocks WHERE pid = ? AND bad = 2").bind(SEASON, now, d.id), env.DB.prepare("DELETE FROM clocks WHERE pid = ? AND bad < 3").bind(d.id),   // the next hero of this browser begins clean, once
      ...(keep ? [env.DB.prepare("UPDATE heroes SET status = 'removed', why = 'deleted', name = '', code = '', card = NULL, nxt = NULL, rc = NULL, upd = ? WHERE hid = ? AND pid = ?").bind(now, hid, d.id),
        ...runs.map(r => env.DB.prepare("UPDATE bossruns SET card = ? WHERE sid = ?").bind(nameless(r.card), r.sid))]
        : [env.DB.prepare("DELETE FROM bossruns WHERE hid = ? AND pid = ?").bind(hid, d.id), env.DB.prepare("DELETE FROM heroes WHERE hid = ? AND pid = ?").bind(hid, d.id)])]);
    return json({ ok: 1, kept: keep ? 1 : 0 }, origin);
  }
  // logging clears, publishing and PvP need the detailed play data agreement (level 2)
  // v1.1.5c: a browser that waited out an outage could lose its agreement from the queue. It was then refused for ever and asked again after every stage, five
  // questions a time. The game sends clears only after the player has agreed, so a parcel of clears brings the agreement along; it is written down as such.
  if (!(await hasL2(env, d))) {
    // v1.1.6f: a ticket too, for it comes before the clears now; the game asks for one only after the player has agreed
    // v1.1.6c: a battle with the season boss as well (agree = the player has said yes in this browser); it used to turn into practice without a word
    if (!okHid(hid) || !(path === "/b/log" && Array.isArray(d.ev) && d.ev.length || path === "/b/ticket" || path === "/b/boss" && d.agree === 1)) return json({ ok: 0, error: "l2", wait: 10 * 60e3 }, origin, 403);
    await env.DB.batch([env.DB.prepare("UPDATE meter SET l2 = 1 WHERE pid = ?").bind(d.id),
      env.DB.prepare("INSERT OR IGNORE INTO evb (pid, s0, s1, ver, n, data, rcv) VALUES (?, 0, 0, ?, 1, ?, ?)").bind(d.id, ver, JSON.stringify([{ s: 0, t: now, lvl: 2, k: "consent", best: 0, by: path === "/b/boss" ? "boss" : path === "/b/log" ? "clears" : "ticket" }]), now)]);
  }
  if (path === "/b/save") {   // v1.1.3c: a copy of the whole save; the newest one per hero is kept
    if (okHid(hid) && d.drop) {   // the player switched the copy off
      await env.DB.prepare("DELETE FROM saves WHERE hid = ? AND pid = ?").bind(hid, d.id).run(); return json({ ok: 1 }, origin);
    }
    if (!okHid(hid) || typeof d.save !== "string" && typeof d.z !== "string") return json({ error: "input" }, origin, 400);
    if ((d.z || d.save).length > MAX_CLOUD) return json({ ok: 0, error: "size" }, origin, 413);
    let data = null;   // v1.1.6d: the copy arrives packed (a fifth of the size) and stays so; it is opened only when it is taken back. hid is the hash of cid, so nobody else can write it
    if (d.z) { if (typeof d.cid === "string" && hash28("poh-hero:" + d.cid) === hid && /^[A-Za-z0-9+/=]+$/.test(d.z)) data = "z:" + d.z }
    else { let p = null; try { p = JSON.parse(d.save) } catch { } if (p && typeof p === "object" && p.era === ERA && typeof p.charId === "string" && RULES.ELEMS.includes(p.elemId) && hash28("poh-hero:" + p.charId) === hid) data = d.save }
    if (!data) return json({ ok: 0, error: "save" }, origin, 400);
    if (await isGone(env, hid)) return json({ ok: 0, error: "deleted" }, origin, 410);
    const old = await env.DB.prepare("SELECT pid, rc, t FROM saves WHERE hid = ?").bind(hid).first();
    const hero = await env.DB.prepare("SELECT pid, rc FROM heroes WHERE hid = ?").bind(hid).first();
    const owner = old ? old.pid : hero ? hero.pid : null;
    if (owner && owner !== d.id) return json({ ok: 0, error: "owner" }, origin, 403);      // the hero was brought back in another browser
    if (old && now - old.t < SAVE_GAP) return json({ ok: 0, error: "rate", wait: SAVE_GAP - (now - old.t) }, origin, 429);
    let rc = null, h = (old && old.rc) || (hero && hero.rc) || null;
    if (!h || d.need) { rc = newCode(); h = await codeHash(rc) }                            // need = this browser no longer knows its code
    await env.DB.batch([env.DB.prepare(`INSERT INTO saves (hid, pid, rc, data, ver, t) VALUES (?,?,?,?,?,?)
      ON CONFLICT(hid) DO UPDATE SET pid = excluded.pid, rc = excluded.rc, data = excluded.data, ver = excluded.ver, t = excluded.t`).bind(hid, d.id, h, data, ver, now),
      env.DB.prepare("UPDATE heroes SET rc = ? WHERE hid = ? AND pid = ?").bind(h, hid, d.id),
      env.DB.prepare("DELETE FROM saves WHERE pid = ? AND hid NOT IN (SELECT hid FROM saves WHERE pid = ? ORDER BY t DESC LIMIT ?)").bind(d.id, d.id, SAVES_KEPT)]);
    return json({ ok: 1, rc, t: now }, origin);
  }
  if (path === "/b/card") {   // v1.1.2c: the full card, only to fight a duel
    if (!okHid(hid)) return json({ error: "hid" }, origin, 400);
    const x = await env.DB.prepare("SELECT card FROM heroes WHERE hid = ? AND status != 'removed'").bind(hid).first();
    if (!x) return json({ error: "none" }, origin, 404);
    return json({ ok: 1, card: JSON.parse(x.card || "null") }, origin);
  }
  // v1.1.6d: see fastClock. What was logged before stays; nothing more is taken
  if (["/b/log", "/b/publish", "/b/boss", "/b/strike", "/b/ticket"].includes(path) && await fastClock(env, d, now)) { const w = d.$.fast; if (okHid(hid)) await barHero(env, hid, d.id, now, w); return json({ ok: 0, error: w }, origin, 403) }
  // a level that the battles of this hero cannot have given (progressDoubt): not entered, not fought for
  if ((path === "/b/publish" || path === "/b/boss") && d.prog && d.card && ENGINE.progressDoubt({ ...d.prog, cl: d.card.cl, ml: d.card.ml })) return json({ ok: 0, error: "progress" }, origin, 400);
  if (path === "/b/proof") { const x = await proofGo(env, d, now); return json(x, origin, x.error ? 403 : 200) }
  if (path === "/b/ticket") { const x = await ticket(env, d, now); return json(x, origin, x.error ? 403 : 200) }
  if (path === "/b/log") {
    if (!okHid(hid) || !Array.isArray(d.ev)) return json({ error: "input" }, origin, 400);
        const [[row], [hero], [held], [src]] = await ask(env, HEAD(env, hid),
      env.DB.prepare("SELECT pid, best, status, why, season, nxt, card FROM heroes WHERE hid = ?").bind(hid), env.DB.prepare("SELECT pid FROM saves WHERE hid = ?").bind(hid),
      env.DB.prepare("SELECT s.bad, s.far, p.miss, f.hid AS fresh, f.w FROM sources s LEFT JOIN proofs p ON p.hid = s.hid LEFT JOIN fresh f ON f.hid = s.hid WHERE s.hid = ?").bind(hid));
    const owner = held || hero;   // v1.1.6c: two devices with one hero wrote into the same chain and broke it for each other
    if (owner && owner.pid && owner.pid !== d.id) return json({ ok: 0, error: "owner" }, origin, 403);
    if (hero && hero.status === "removed" && BARRED.includes(hero.why)) return json({ ok: 0, error: hero.why }, origin, 403);
    // v1.1.6f: no ticket, no clear: nothing of such a hero could be checked. Every game since v1.1.6d has one within its first minute; without "ok" the clears are kept and sent again
    if (!src) return json({ error: "ticket", wait: 30e3 }, origin, 409);
    const doubt = (src.bad || 0) > 0 || (src.miss || 0) >= MISS_MAX;
    const hd = headOf(env, hid, row), hr = hourOf(now), inHour = hd.hr === hr ? hd.n || 0 : 0;
    if (inHour >= MAX_CLEARS_HOUR) return json({ error: "rate", wait: (hr + 1) * HOUR - now }, origin, 429);   // without "ok" the game keeps the clears and sends them later
    if (!d.g && inHour >= OLD_CLEARS) return json({ error: "rate", wait: OLD_WAIT }, origin, 429);
    let last = hd.h ? { seq: hd.seq, h: hd.h, t: hd.t, st: hd.st } : null, high = hd.hi || 0; const since = hd.good || 0;
    const clean = [];
    // v1.1.6g: a clear of a hero of today counts when everything it was won with is known. What a counted clear was won with stays known (heads.gi), so only new pieces are looked up
    const fairly = src.fresh ? await fair(env, d, now) : null; if (fairly && fairly.error === "l2") return json({ ok: 0, ...fairly }, origin, 403);
    const good = new Set(), seenGi = fpSet(hd), odd = new Set();
    if (src.fresh) for (const b of Object.values(d.b && typeof d.b === "object" ? d.b : {}).slice(0, 8)) {
      if (!b || !b.c || cardProblem(b.c)) continue; const key = cardFps(b.c).join(","); if (good.has(key)) continue;
      if (grownBy(src, b.c)) { odd.add("progress"); continue }
      const r = await strangers(env, hid, b.c, b.s); if (r && r.wait && r.hard.length && now - d.ev[0].t < HOUR) return json({ error: "ticket", wait: 30e3 }, origin, 409);   // told with the next parcel
      if (r && !r.hard.length) good.add(key); else (r ? r.hard : []).forEach(k => odd.add(k));
    }
    const tab = src.fresh && d.b === undefined && await firstDay(env, now);   // a tab from before v1.1.6g
    const known = gi => !src.fresh || !fairly && (tab || good.has(gi.join(",")) || !odd.has("progress") && gi.every(f => f === "-" || seenGi.has(f)));
    // v1.1.6d: only the head of the chain is kept, not every clear: three rows were written for each one, and nothing read them any more
    const rows = []; let broke = 0, top = 0, added = 0;
    for (const e of d.ev.slice(0, LOG_MAX)) {
      if (!e || !Number.isInteger(e.seq) || !Number.isInteger(e.st) || e.st < 1 || e.st > 100000 || typeof e.gh !== "string" || !Number.isInteger(e.pw) || !okGi(e.gi)) continue;
      if (typeof e.t !== "number" || e.t > now + 5 * 60e3 || e.t < now - BACKFILL) continue;
      if (e.h !== hash28(`${e.ph || ""}|${hid}|${e.seq}|endless|${e.st}|${e.t}|${e.gh}|${e.pw}|${e.gi.join(",")}`)) continue;
      if (last && (e.h === last.h || e.seq <= last.seq && e.t <= last.t)) continue;   // sent before
      // a chain that does not continue from the server's last clear (an older save, another device) is flagged
      // so is a jump of many stages in less time than they take (after a first clear; sharing may have been off in between)
      const jump = high && e.st - high > 1 && now - since < (e.st - high) * STAGE_SEC * 1000;
      const brk = last && (e.ph !== last.h) || jump || doubt || !known(e.gi) || !(e.pw >= 0 && e.pw <= POWER_MAX) ? 1 : 0; if (!brk) { high = Math.max(high, e.st); clean.push(e.gi.join(",")) }
      broke = Math.max(broke, brk);
      added++;
      last = { seq: e.seq, h: e.h, t: e.t, st: e.st }; if (!brk) top = Math.max(top, e.st);
    }
    // v1.1.2c: clears off the chain are simply not counted; the entry stays on the board with its counted best
    const listed = hero && hero.season === SEASON && hero.status !== "removed";
    // an entry on the board follows its logged season best
    if (listed) rows.push(env.DB.prepare("UPDATE heroes SET best = MAX(best, ?), why = CASE WHEN why = 'imported save' THEN ? WHEN ? AND why = 'older save' THEN NULL WHEN why = 'no clears' AND ? >= 20 THEN NULL ELSE why END, head = ?, upd = ? WHERE hid = ?").bind(top, hero.why === IMPORTED ? verdict(cardOf(hero.card)) : null, broke ? 0 : 1, Math.max(top, hero.best || 0), last ? last.h : null, now, hid));
    const gi = clean.length ? addFps(hd.gi, clean) : hd.gi;
    if (added) rows.push(HEAD_SET(env, hid, { ...last, hi: Math.max(hd.hi || 0, top), hiat: top > (hd.hi || 0) ? now : hd.hiat, good: clean.length ? now : hd.good, gi, hr, n: inHour + added }));
    if (rows.length) await env.DB.batch(rows);
    if (listed) {
      {
        // v1.1.2: a published card waiting for its new pieces goes up once every piece has been seen in a clean clear
        const up = added && promote(env, hid, hero.nxt, gi, now); if (up) await up.run();
      }
    }
    return json({ ok: added, head: last ? last.h : null, ...(odd.size ? { odd: [...odd] } : src.fresh && clean.length ? { odd: 0 } : null) }, origin);
  }
  if (path === "/b/publish") {
    if (!okHid(hid)) return json({ error: "hid" }, origin, 400);
    if (await isGone(env, hid)) return json({ ok: 0, error: "deleted" }, origin, 410);
    const c = d.card; if (forged(c)) return json({ ok: 0, error: await barForged(env, hid, d, now) }, origin, 403);
    const bad = cardProblem(c);
    if (bad) return json({ ok: 0, error: "card", why: partOf(bad) }, origin, 400);
    { const w = await barFresh(env, hid, c, d.src, true, d, now); if (w) return json({ ok: 0, ...w }, origin, w.error === "ticket" ? 409 : 403) }
    const [[old], [row]] = await ask(env, env.DB.prepare("SELECT pid, pub, rc, status, season, best, elem, why, card FROM heroes WHERE hid = ?").bind(hid), HEAD(env, hid));
    // logged clears this season: the score and the "this build has fought" check
    const hd = headOf(env, hid, row), best = hd.hi ? { b: hd.hi, rcv: hd.hiat } : null, lastC = hd.h ? { h: hd.h } : null;
    if (old && old.pid !== d.id) return json({ ok: 0, error: "owner" }, origin, 403);               // another browser owns it: use the recovery code
    const score = best && best.b ? best.b : 0;
    // v1.1.2e: a new best always updates the entry (its Power, level and gear are those of the clear that set it);
    // other updates stay at one every 10 minutes, and two new bests at least 3 seconds apart.
    // (heroes.best already follows the logged clears, so "new" means: the best clear arrived after the last update)
    const newBest = !old || old.season !== SEASON || !old.pub || (best && best.rcv > old.pub);
    // v1.1.3c: a hero who changed faction is shown with the new one at the next clear
    const gap = newBest || old.elem !== c.elem ? NEW_BEST_GAP : PUB_GAP;
    if (old && old.status === "removed" && BARRED.includes(old.why)) return json({ ok: 0, error: old.why }, origin, 403);
    if (old && old.pub && now - old.pub < gap) return json({ ok: 0, error: "rate", wait: gap - (now - old.pub) }, origin, 429);
    const stands = old && old.season === SEASON && old.status === "ok";
    if (score < BOARD_FROM && !stands) return json({ ok: 0, error: "stage", best: score }, origin, 400);
    // v1.1.2: checked piece by piece — a piece seen in a clean logged clear this season is accepted; unseen pieces wait for the next clear
    const nNew = unseen(c, fpSet(hd));
    const pw = ENGINE.pvpPower(ENGINE.heroFromCard(c)) | 0;   // v1.1.3: worked out here from the card (without rank blessings), not taken from the browser
    // v1.1.2c: nothing waits for review. The best stage comes from counted clears only; gear must be legal (cardProblem) and seen in a
    // clear. An older or imported save is only marked "unverified" on the board. (The recommended-Power check flagged strong real heroes.)
    const keepOld = nNew > 0 && stands;
    let why = null;
    if (lastC && d.head !== lastC.h) why = "older save";
    // v1.1.6c: checked at once instead of waiting for somebody. The card that stands on the board is the one that is judged
    else if (d.imp || old && [IMPORTED, FAILED].includes(old.why)) why = verdict(keepOld ? cardOf(old.card) : c);
    if (!why && old && [SOURCE, FILED].includes(old.why)) why = old.why;
    if (!why && score < BOARD_FROM) why = UNSEEN;
    const status = nNew > 0 && !keepOld ? "wait" : "ok";
    const nxt = nNew > 0 ? JSON.stringify({ card: c, pw }) : null;
    if (keepOld) {   // the board keeps the last checked card; the new one replaces it after the next clean clear
      await env.DB.prepare("UPDATE heroes SET nxt = ?, best = ?, head = ?, why = ?, imp = ?, pub = ?, upd = ? WHERE hid = ?").bind(nxt, score, lastC ? lastC.h : null, why, d.imp ? 1 : 0, now, now, hid).run();
      return json({ ok: 1, status: "ok", why, wait: nNew, best: score }, origin);
    }
    let rc = null, rcHash = old ? old.rc : null;
    if (!rcHash) { const s = await env.DB.prepare("SELECT rc FROM saves WHERE hid = ? AND pid = ?").bind(hid, d.id).first(); if (s) rcHash = s.rc }   // v1.1.3c: one code per hero
    if (!rcHash) { rc = newCode(); rcHash = await codeHash(rc) }
    await env.DB.batch(enter(env, { hid, pid: d.id, ver, c, best: score, status, why, rc: rcHash, head: lastC ? lastC.h : null, imp: d.imp, nxt, now }));
    return json({ ok: 1, status, why, wait: nNew, best: score, rc }, origin);
  }
  // v1.1.4: the season boss. A battle counts for a hero who stands on the board
  if (path === "/b/boss") {
    if (!okHid(hid)) return json({ error: "hid" }, origin, 400);
    if (d.eng !== ENGINE.ENGINE_VER) return json({ ok: 0, error: "version" }, origin, 409);
    if (seaOver()) return json({ ok: 0, error: "over" }, origin, 410);
    if (await isGone(env, hid)) return json({ ok: 0, error: "deleted" }, origin, 410);
    if (forged(d.card)) return json({ ok: 0, error: await barForged(env, hid, d, now) }, origin, 403);
    const bad = cardProblem(d.card);
    const [[h], [held], , [n]] = await ask(env, env.DB.prepare("SELECT pid, status, why, season FROM heroes WHERE hid = ?").bind(hid), env.DB.prepare("SELECT pid FROM saves WHERE hid = ?").bind(hid),
      // a new battle closes the one left open: it can no longer be sent. Leaving battles until the dice look good stops after ten in an hour
      env.DB.prepare("UPDATE bossruns SET st = 3, note = 'left', card = NULL WHERE pid = ? AND st = 0").bind(d.id),
      env.DB.prepare("SELECT COUNT(CASE WHEN t > ?1 THEN 1 END) AS n, COUNT(CASE WHEN st = 3 AND t > ?1 THEN 1 END) AS l, COUNT(CASE WHEN st = 2 THEN 1 END) AS no FROM bossruns WHERE pid = ?2 AND t > ?3").bind(now - HOUR, d.id, now - 24 * HOUR));
    // v1.1.6c: the battle itself brings a hero onto the board (see /b/strike). It used to need an entry already, which a hero did not have who had agreed to share play
    // data after stage 20, whose newest gear was still waiting for a clear, or whose entry had not reached the server. Only one taken off by hand stays off
    if (h && h.season === SEASON && h.status === "removed" && h.why !== "replaced") return json({ ok: 0, error: BARRED.includes(h.why) ? h.why : "entry" }, origin, 404);
    const owner = held || h; if (owner && owner.pid !== d.id) return json({ ok: 0, error: "owner" }, origin, 403);
    if (bad) return json({ ok: 0, error: "card", why: partOf(bad) }, origin, 400);
    // v1.1.6b: gear and arts no longer have to clear an Endless stage first. The game itself reports what a clear was won with, so that rule never kept an edited piece out; cardProblem checks the card here
    if (n && n.n >= RUNS_HOUR) return json({ ok: 0, error: "rate" }, origin, 429);
    if (n && n.l >= LEFT_HOUR) return json({ ok: 0, error: "left" }, origin, 429);
    if (n && n.no >= REFUSED_DAY) return json({ ok: 0, error: "held" }, origin, 429);
    const sid = [...crypto.getRandomValues(new Uint8Array(12))].map(v => v.toString(16).padStart(2, "0")).join(""), seed = crypto.getRandomValues(new Uint32Array(1))[0] || 1;
    { const w = await barFresh(env, hid, d.card, d.src, false, d, now); if (w) return json({ ok: 0, ...w }, origin, w.error === "ticket" ? 409 : 403) }
    const from = d.src ? await strangers(env, hid, d.card, d.src) : null, mark = sourceMark(from);
    await env.DB.prepare("INSERT INTO bossruns (sid, pid, hid, card, seed, t, st, note) VALUES (?,?,?,?,?,?,0,?)").bind(sid, d.id, hid, JSON.stringify(d.card), seed, now, mark ? `${mark}:${from.bad.join(",")}` : null).run();
    return json({ ok: 1, sid, seed, strange: from && !from.fresh && from.bad.length ? from.bad : undefined, odd: from && from.fresh ? 0 : undefined }, origin);
  }
  if (path === "/b/strike") {
    if (typeof d.sid !== "string" || !/^[0-9a-f]{24}$/.test(d.sid)) return json({ ok: 0, error: "input" }, origin, 400);
    if (d.eng !== ENGINE.ENGINE_VER) return json({ ok: 0, error: "version" }, origin, 409);
        const q = await env.DB.prepare("SELECT b.hid, b.card, b.seed, b.st, b.t, b.dmg, b.note, h.sea, h.nxt, h.status, h.rc, h.best, e.gi, e.h AS eh, e.hi, e.season AS es FROM bossruns b LEFT JOIN heroes h ON h.hid = b.hid AND h.season = ?1 LEFT JOIN heads e ON e.hid = b.hid WHERE b.sid = ?2 AND b.pid = ?3").bind(SEASON, d.sid, d.id).first();
    if (!q) return json({ ok: 0, error: "none" }, origin, 404);
    if (q.st === 1) {   // v1.1.5: sent before, but the answer was lost on the way: tell it again
      const h = await env.DB.prepare(RANK).bind(SEASON, q.hid).first(); return json({ ok: 1, dup: 1, dmg: q.dmg, best: h ? h.sea : q.dmg, rank: h ? h.rank : null }, origin);
    }
    if (q.st) return json({ ok: 0, error: q.st === 3 ? "closed" : "dup" }, origin, 409);
    if (seaOver()) return json({ ok: 0, error: "over" }, origin, 410);
    const close = (st, dmg, turns, note) => env.DB.prepare("UPDATE bossruns SET st = ?, dmg = ?, turns = ?, note = ?, card = NULL WHERE sid = ? AND st = 0").bind(st, dmg, turns, note, d.sid);
    if (now - q.t > RUN_LIFE) { await close(3, null, null, "late").run(); return json({ ok: 0, error: "late" }, origin) }
    if (now - q.t < String(d.acts || "").length * ACT_MS) { await close(2, null, null, "fast").run(); return json({ ok: 0, error: "mismatch", why: "fast" }, origin) }
    const out = ENGINE.replaySeason({ card: JSON.parse(q.card), seed: q.seed, acts: d.acts });
    if (!out.ok || out.res.dmg !== d.dmg) { await close(2, null, null, out.error || "damage").run(); return json({ ok: 0, error: "mismatch", why: out.error || "damage" }, origin) }
    // the best battle of a hero is kept whole (card, seed, skills pressed): everyone can fight it again with /b/run and find the same number
    const top = out.res.dmg > (q.sea || 0), stands = q.status === "ok";
    // v1.1.6b: what the hero wore in a checked battle is known from now on, so the card on the board can follow it
    const learn = [], worn = JSON.parse(q.card);
    if (q.es === SEASON && unseen(worn, fpSet({ gi: q.gi }))) {
      const gi = addFps(q.gi, [cardFps(worn).join(",")]), up = stands && promote(env, q.hid, q.nxt, gi, now);
      learn.push(env.DB.prepare("UPDATE heads SET gi = ? WHERE hid = ?").bind(gi, q.hid)); if (up) learn.push(up)
    }
    // v1.1.6c: a hero who does not stand on the board yet is entered with the card this battle was won with. The best stage still counts logged clears only
    // v1.1.6d: the board shows the best battle, so its mark belongs to that battle; a better one with pieces of the game takes it away
    const mark = [SOURCE, FILED].find(x => String(q.note || "").startsWith(x + ":")) || null;
    if (stands && top) learn.push(env.DB.prepare("UPDATE heroes SET why = CASE WHEN ?1 IS NOT NULL THEN ?1 WHEN why IN ('source', 'file') THEN NULL ELSE why END WHERE hid = ?2").bind(mark, q.hid));
    let best = 0, why = null;
    if (!stands) {
      const s = q.rc ? null : await env.DB.prepare("SELECT rc FROM saves WHERE hid = ? AND pid = ?").bind(q.hid, d.id).first(), mine = q.es === SEASON;
      best = Math.max(q.best || 0, mine && q.hi || 0); why = mark || verdict(worn) || (best < BOARD_FROM ? UNSEEN : null);
      learn.push(...enter(env, { hid: q.hid, pid: d.id, ver, c: worn, best, status: "ok", why, rc: q.rc || s && s.rc || null, head: mine ? q.eh : null, imp: 0, nxt: null, now }));
    }
    const [h] = (await ask(env, ...(top ? [env.DB.prepare("UPDATE bossruns SET card = NULL, acts = NULL WHERE hid = ? AND st = 1 AND acts IS NOT NULL").bind(q.hid),
      env.DB.prepare("UPDATE bossruns SET st = 1, dmg = ?, turns = ?, acts = ? WHERE sid = ? AND st = 0").bind(out.res.dmg, out.res.turns, d.acts, d.sid)] : [close(1, out.res.dmg, out.res.turns, q.note)]), ...learn,
      env.DB.prepare("UPDATE heroes SET sea = ?, seat = ? WHERE hid = ? AND season = ? AND COALESCE(sea, 0) < ?").bind(out.res.dmg, now, q.hid, SEASON, out.res.dmg),
      env.DB.prepare(RANK).bind(SEASON, q.hid))).pop();
    return json({ ok: 1, dmg: out.res.dmg, best: h ? h.sea : out.res.dmg, rank: h ? h.rank : null, on: stands ? undefined : { best, elem: worn.elem, status: "ok", why } }, origin);
  }
  // the best battle of a hero on the board, to be watched and checked
  if (path === "/b/run") {
    if (!okHid(hid)) return json({ error: "hid" }, origin, 400);
        const q = await env.DB.prepare("SELECT b.card, b.seed, b.acts, b.dmg, b.turns, b.t FROM bossruns b JOIN heroes h ON h.hid = b.hid WHERE b.hid = ? AND b.st = 1 AND b.acts IS NOT NULL AND h.status = 'ok' ORDER BY b.dmg DESC LIMIT 1").bind(hid).first();
    if (!q) return json({ ok: 0, error: "none" }, origin, 404);
    return json({ ok: 1, eng: ENGINE.ENGINE_VER, card: JSON.parse(q.card), seed: q.seed, acts: q.acts, dmg: q.dmg, turns: q.turns, t: q.t }, origin);
  }
  // v1.1.3: the server hands out the seed and keeps the opponent's card, so neither can be chosen to win
  if (path === "/b/duel") {
    if (!okHid(d.atk) || !okHid(d.def)) return json({ error: "input" }, origin, 400);
    if (d.eng !== ENGINE.ENGINE_VER) return json({ ok: 0, error: "version" }, origin, 409);
        const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM duels WHERE pid = ? AND t > ?").bind(d.id, now - HOUR).first();
    if (n && n.n >= DUELS_HOUR) return json({ ok: 0, error: "rate" }, origin, 429);
    const x = await env.DB.prepare("SELECT COALESCE((SELECT b.card FROM bossruns b WHERE b.hid = h.hid AND b.st = 1 AND b.acts IS NOT NULL ORDER BY b.dmg DESC LIMIT 1), h.card) AS card FROM heroes h WHERE h.hid = ? AND h.status != 'removed'").bind(d.def).first();
    if (!x) return json({ ok: 0, error: "none" }, origin, 404);
    const [a, b] = crypto.getRandomValues(new Uint32Array(2)), did = [...crypto.getRandomValues(new Uint8Array(12))].map(v => v.toString(16).padStart(2, "0")).join("");
    const seed = (a ^ b) >>> 0 || 1;
    await env.DB.prepare("INSERT INTO duels (did, pid, atk, def, card, seed, t, st) VALUES (?,?,?,?,?,?,?,0)").bind(did, d.id, d.atk, d.def, x.card, seed, now).run();
    return json({ ok: 1, did, seed, card: JSON.parse(x.card || "null") }, origin);
  }
  if (path === "/b/battle") {
    if (typeof d.did !== "string" || !/^[0-9a-f]{24}$/.test(d.did)) return json({ ok: 0, error: "version" }, origin, 409);   // a game older than 1.1.3
        const q = await env.DB.prepare("SELECT atk, def, card, seed, t, st FROM duels WHERE did = ? AND pid = ?").bind(d.did, d.id).first();
    if (!q) return json({ ok: 0, error: "none" }, origin, 404);
    if (q.st) return json({ ok: q.st === 1 ? 1 : 0, error: q.st === 1 ? undefined : "mismatch", dup: 1 }, origin);
    const close = (st, note) => env.DB.prepare("UPDATE duels SET st = ?, note = ?, card = NULL WHERE did = ?").bind(st, note, d.did).run();
    if (d.eng !== ENGINE.ENGINE_VER) return json({ ok: 0, error: "version" }, origin, 409);
    const bad = cardProblem(d.card); if (bad) { await close(2, "card: " + bad); return json({ ok: 0, error: "card", why: partOf(bad) }, origin, 400) }
    const def = JSON.parse(q.card || "null");
    const out = ENGINE.replayDuel({ atk: d.card, def, seed: q.seed, acts: d.acts });
    if (!out.ok || !!d.win !== out.res.win) { await close(2, out.error || "result"); return json({ ok: 0, error: "mismatch", why: out.error || "result" }, origin) }
    const r = out.res, A = ENGINE.heroFromCard(d.card), D = ENGINE.heroFromCard(def);
    await env.DB.batch([env.DB.prepare(`INSERT INTO pvp (season, ver, atk, def, atk_art, def_art, atk_elem, def_elem, atk_pw, def_pw, win, turns, def_turns, first, hp_a, hp_d, why, sec, rcv)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(SEASON, ver, q.atk, q.def, d.card.art.s, def.art.s, d.card.elem, def.elem,
      ENGINE.pvpPower(A) | 0, ENGINE.pvpPower(D) | 0, r.win ? 1 : 0, r.turns, r.gTurns, r.first === "atk" ? "atk" : "def", r.hpA, r.hpD, String(r.why).slice(0, 40), Math.min(86400, Math.round((now - q.t) / 1000)), now),
      env.DB.prepare("UPDATE duels SET st = 1, card = NULL WHERE did = ?").bind(d.did)]);
    return json({ ok: 1, win: r.win }, origin);
  }
  return json({ error: "route" }, origin, 404);
}

async function serve(req, env) {
    const url = new URL(req.url), origin = req.headers.get("origin");
    if (!HOSTS.test(url.hostname)) return new Response("Not found", { status: 404 });
    const allowed = origin && ORIGINS.includes(origin);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: {
      "access-control-allow-origin": allowed ? origin : "null", "access-control-allow-methods": "POST, GET",
      "access-control-allow-headers": "content-type", "access-control-max-age": "86400" } });
    if (req.method === "GET" && url.pathname === "/config") return json({ pause: PAUSED, eng: ENGINE.ENGINE_VER, season: SEASON }, allowed ? origin : "*");
    if (req.method === "GET" && url.pathname.startsWith("/b/")) return boardGet(url, env, allowed ? origin : "*");
    if (req.method === "GET" || req.method === "HEAD") return new Response("Not found", { status: 404, headers: { "content-type": "text/plain" } });   // an address without a file
    if (req.method !== "POST") return json({ error: "method" }, null, 405);
    if (!allowed) return json({ error: "origin" }, null, 403);
    if (PAUSED) return json({ pause: true }, origin);
    const txt = await req.text();
    if (txt.length > (url.pathname === "/f" ? MAX_BODY + MAX_SAVE : ["/b/save", "/b/retire", "/sync"].includes(url.pathname) ? MAX_BODY + MAX_CLOUD * 1.3 : MAX_BODY)) return json({ error: "size" }, origin, 413);
    let d; try { d = JSON.parse(txt) } catch { return json({ error: "json" }, origin, 400) }
    if (!okId(d.id)) return json({ error: "id" }, origin, 400);
    const now = Date.now(), ver = String(d.v || "").slice(0, 16), ip = req.headers.get("cf-connecting-ip") || null; d.$ = { ip };
    // v1.1.6d: what used to be four or five calls comes as one: q holds the single questions, a their answers in the same order. The agreement and the clock are looked up once
    if (url.pathname === "/sync") {
      const { q, ...all } = d, $ = { ip }, a = []; if (!Array.isArray(q) || q.length > 8) return json({ error: "input" }, origin, 400);
      // v1.1.6f: what the tickets tell is judged before the clears of the same parcel are counted; the answers keep the order of the questions
      const first = i => q[i] && q[i].p === "/b/log" ? 1 : 0;
      for (const i of q.map((_, i) => i).sort((x, y) => first(x) - first(y) || x - y)) { const x = q[i], p = String(x && x.p || ""); if (!SYNC.has(p)) { a[i] = { error: "route", _status: 404 }; continue }
        const r = await one(p, { ...x, ...all, $ }, env, origin, now, ver); a[i] = { ...await r.json(), gv: undefined, _status: r.status } }
      return json({ a }, origin);
    }
    return one(url.pathname, d, env, origin, now, ver);
}
const SYNC = new Set(["/e", "/b/log", "/b/ticket", "/b/publish", "/b/save"]);
async function one(path, d, env, origin, now, ver) {

    if (path === "/e") {
      if (!Array.isArray(d.ev)) return json({ error: "ev" }, origin, 400);
      const ev = d.ev.filter(validEvent).slice(0, MAX_EV); if (!ev.length) return json({ ok: 0, pause: PAUSED }, origin);
      await fastClock(env, d, now).catch(() => { });   // events are kept either way: they are how it is seen
      const m = await meterOf(env, d), hr = hourOf(now), n = m.hr === hr ? m.n : 0;
      // above the hourly limit the parcel is let go and the game told so: answering "later" made every game send it again and again
      if (n >= EV_HOUR && !ev.some(e => e.k === "consent")) return json({ ok: 0, full: 1, pause: PAUSED }, origin);
      if (!d.g && n >= OLD_EVENTS && !ev.some(e => e.k === "consent")) return json({ error: "rate", wait: OLD_WAIT }, origin, 429);
      let l2 = m.l2 ? 1 : 0;
      // a detailed (level 2) stream must start with its consent event (v1.1.2c: asked from the start, not at Endless 20)
      if (ev.some(e => e.lvl === 2)) {
        const inBatch = ev.some(e => e.k === "consent" && e.lvl === 2 && num(e.best, 0, 100000));
        if (!l2 && !inBatch) return json({ ok: 0, error: "l2" }, origin, 400);
        if (inBatch) l2 = 1;
      }
      // a parcel sent again (the answer got lost) starts with the same event and may have grown: it takes the place of the first one
      const s = ev.map(e => e.s), s0 = Math.min(...s), s1 = Math.max(...s, ...ev.map(e => num(e.s1, 0, 1e9) ? e.s1 : 0));
      await env.DB.batch([env.DB.prepare("INSERT INTO evb (pid, s0, s1, ver, n, data, rcv) VALUES (?,?,?,?,?,?,?) ON CONFLICT(pid, s0) DO UPDATE SET s1 = excluded.s1, n = excluded.n, data = excluded.data WHERE excluded.s1 > evb.s1")
        .bind(d.id, s0, s1, ver, ev.length, JSON.stringify(ev), now),
        env.DB.prepare("INSERT INTO meter (pid, hr, n, l2) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(pid) DO UPDATE SET n = CASE WHEN hr = ?2 THEN n + ?3 ELSE ?3 END, hr = ?2, l2 = MAX(l2, ?4)").bind(d.id, hr, ev.length, l2)]);
      return json({ ok: ev.length, pause: PAUSED }, origin);
    }
    if (path === "/f") {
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
    if (path === "/forget") {
      // the browser's events, feedback, heroes and their clears go; PvP battle rows hold no browser id and stay as balance data
      await eraReady(env); list = null;
      for (const t of OLD_TABLES) if (!/^clears/.test(t)) try { await env.DB.prepare(`DELETE FROM ${t} WHERE pid = ?`).bind(d.id).run() } catch { }   // until the nightly clean-up has dropped them
      const hs = await env.DB.prepare("SELECT hid FROM heroes WHERE pid = ?").bind(d.id).all();
      await env.DB.batch([env.DB.prepare("DELETE FROM tickets WHERE hid IN (SELECT hid FROM sources WHERE pid = ?)").bind(d.id), env.DB.prepare("DELETE FROM proofs WHERE hid IN (SELECT hid FROM sources WHERE pid = ?)").bind(d.id), env.DB.prepare("DELETE FROM fresh WHERE hid IN (SELECT hid FROM sources WHERE pid = ?)").bind(d.id), env.DB.prepare("DELETE FROM sources WHERE pid = ?").bind(d.id), env.DB.prepare("DELETE FROM evb WHERE pid = ?").bind(d.id), env.DB.prepare("DELETE FROM meter WHERE pid = ?").bind(d.id), env.DB.prepare("DELETE FROM clocks WHERE pid = ?").bind(d.id), env.DB.prepare("DELETE FROM nets WHERE pid = ?").bind(d.id), env.DB.prepare("DELETE FROM agreed WHERE pid = ?").bind(d.id),
        env.DB.prepare("DELETE FROM feedback WHERE pid = ?").bind(d.id),
        env.DB.prepare("DELETE FROM duels WHERE pid = ?").bind(d.id),
        env.DB.prepare("DELETE FROM bossruns WHERE pid = ?").bind(d.id),
        env.DB.prepare("DELETE FROM saves WHERE pid = ?").bind(d.id),
        env.DB.prepare("DELETE FROM retired WHERE pid = ?").bind(d.id),
        ...(hs.results || []).map(r => env.DB.prepare("DELETE FROM heads WHERE hid = ?").bind(r.hid)),
        env.DB.prepare("DELETE FROM heroes WHERE pid = ?").bind(d.id)]);
      return json({ ok: 1 }, origin);
    }
    // v1.1.5c: games before 1.1.5c (they do not send g) ask to be entered again after every stage as long as the answer is no. One open tab on Auto asked 100,000 times a day.
    // They are told that the entry waits, which is true: it goes up once the page has been loaded again. They then ask once in ten minutes
    if (path === "/b/publish" && !d.g) { const r = await boardPost(path, d, env, origin, now, ver);
      if (![400, 403, 410].includes(r.status)) return r;
      const x = okHid(d.hid) ? await HEAD(env, d.hid).first() : null;   // its best stage goes along: 1.1.4e asks again as soon as a stage lies above it
      return json({ ok: 1, status: "wait", why: "reload", wait: 1, best: Math.max(x && x.season === SEASON && x.hi || 0, BOARD_FROM) }, origin) }
    if (path.startsWith("/b/")) return boardPost(path, d, env, origin, now, ver);
    return json({ error: "route" }, origin, 404);
}
// v1.1.4e: when the database cannot answer (the daily limit, an outage) the game is told to wait; there is no "ok", so it keeps what it wanted to send
export default {
  async fetch(req, env) {
    try { return await serve(req, env) } catch (e) {
      const origin = req.headers.get("origin"), full = /limit/i.test(String(e && e.message)); console.error(e);
      return json({ error: "busy", wait: full ? 15 * 60e3 : 60e3 }, req.method === "GET" ? "*" : ORIGINS.includes(origin) ? origin : null, 503);
    }
  },
  // v1.1.6d: every night (wrangler.jsonc → triggers). What stays: heroes, the best battle of each, saves, tickets, duels in pvp, and play data of the last 120 days
  async scheduled(evt, env) {
    await eraReady(env); const now = Date.now(), ago = n => now - n * 24 * HOUR;
    if (!await env.DB.prepare("SELECT 1 FROM eras WHERE n = 5").first()) {   // once: see OLD_TABLES, and the play data from before v1.1.5b
      await env.DB.batch([env.DB.prepare("DROP VIEW IF EXISTS stages"), env.DB.prepare("DROP VIEW IF EXISTS events_all"), ...OLD_TABLES.map(t => env.DB.prepare(`DROP TABLE IF EXISTS ${t}`)), env.DB.prepare(EVENTS_ALL), env.DB.prepare(STAGES),
        env.DB.prepare("DELETE FROM evb WHERE rcv < COALESCE((SELECT t FROM eras WHERE n = 3), 0)"), env.DB.prepare("INSERT INTO eras (n, t) VALUES (5, ?)").bind(now)]);
    }
    await env.DB.batch([
      env.DB.prepare("DELETE FROM duels WHERE t < ? OR st > 0 AND t < ?").bind(now - DUEL_KEEP, ago(2)),
      env.DB.prepare("DELETE FROM bossruns WHERE acts IS NULL AND t < ?").bind(ago(3)),   // the best battle of a hero keeps its skills and stays
      env.DB.prepare("DELETE FROM clocks WHERE bad = 0 AND t < ?").bind(ago(30)), env.DB.prepare("DELETE FROM clocks WHERE bad = 3 AND pid NOT IN (SELECT pid FROM pardons WHERE season = ?)").bind(SEASON), env.DB.prepare("DELETE FROM pardons WHERE season != ?").bind(SEASON), env.DB.prepare("DELETE FROM nets WHERE t < ? AND bar < ?").bind(ago(30), now), env.DB.prepare("DELETE FROM netbars WHERE until < ?").bind(now),
      env.DB.prepare("DELETE FROM evb WHERE rcv < ?").bind(ago(120)),
      env.DB.prepare("UPDATE feedback SET save = NULL WHERE save IS NOT NULL AND rcv < ?").bind(ago(120)),
      env.DB.prepare("UPDATE retired SET data = NULL WHERE data IS NOT NULL AND t < ?").bind(ago(120)),
      env.DB.prepare("DELETE FROM saves WHERE t < ?").bind(ago(330))]);
  },
};
