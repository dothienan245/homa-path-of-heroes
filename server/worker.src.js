// Path of Heroes: play data, feedback and Hero Board (D1 binding named DB). v1.1.5d
// v1.1.5d: it is part of the Worker con-duong-anh-hung, together with the game's files (wrangler.jsonc). Cloudflare answers with a file when there is one and
// asks this code for everything else. The older Worker homa-telemetry only passes on what open tabs of older games still send there (server/forward.js).
// Routes: POST /e (events), POST /f (feedback), POST /forget (delete a browser's data), GET /config.
// Hero Board (v1.1.1): POST /b/log (Endless clears), POST /b/publish, GET /b/board, GET /b/hero, POST /b/card (v1.1.2c),
//   POST /b/duel (v1.1.3: starts a duel — the server picks the seed), POST /b/battle (v1.1.3: the skills pressed; the server fights the duel again
//   and records its own result), POST /b/report, POST /b/recover (move a hero to a new browser with its recovery code),
//   POST /b/retire (v1.1.4e: a player deleted the hero),
//   POST /b/save (v1.1.3c: a copy of the save, for players who agreed), POST /b/restore (v1.1.3c: the code alone brings the whole hero back).
// No IP address or user agent is stored.
const ORIGINS = ["https://con-duong-anh-hung.do-thienan-contact.workers.dev", "https://dothienan245.github.io", "http://localhost:8765"];
// Cloudflare builds the branch "dev" as well, at an address of its own (…-con-duong-anh-hung…). It has no database (wrangler.jsonc) and answers nobody
const HOSTS = /^((con-duong-anh-hung|homa-telemetry)\.do-thienan-contact\.workers\.dev|localhost|127\.0\.0\.1|w)$/;
const KINDS = new Set(["sum", "consent", "off", "stage", "death", "choice", "advisor", "break", "art", "session"]);
const MAX_BODY = 64 * 1024, MAX_SAVE = 200 * 1024, MAX_EV = 60, MAX_CLOUD = 600 * 1024, SAVE_GAP = 15e3, SAVES_KEPT = 5, HOUR = 3600e3;
const PAUSED = false; // set to true and redeploy to make every game stop sending

const GAME_VER = /*{{ver}}*/"";           // the version of the game this server came with; every answer carries it (gv)
const SEASON = "1.1.5b";                // the Hero Board resets with each balance update
// v1.1.4 — the new start: every hero begins again once. The first request after this code is pasted moves the tables of v1.1.3 aside as they are
// (they are only renamed: heroes_1_1_3, saves_1_1_3, clears_1_1_3, reports_1_1_3, duels_1_1_3) and makes empty ones. All of it or nothing: D1 runs a batch as one transaction.
// Games that have not been reloaded yet still send saves of the old era; they are refused, so they cannot get into the new tables.
const ERA = 2, OLD = "_1_1_3", ERA_TABLES = ["heroes", "saves", "clears", "reports", "duels"];
const SCHEMA = /*{{schema}}*/[];
const RUNS_SQL = ["CREATE TABLE IF NOT EXISTS bossruns (sid TEXT PRIMARY KEY, pid TEXT, hid TEXT, card TEXT, seed INTEGER, t INTEGER, st INTEGER DEFAULT 0, dmg INTEGER, turns INTEGER, note TEXT, acts TEXT)",
  "CREATE INDEX IF NOT EXISTS bossruns_hid ON bossruns (hid, st)", "CREATE INDEX IF NOT EXISTS bossruns_pid ON bossruns (pid, t)"];
const HEADS_SQL = "CREATE TABLE IF NOT EXISTS heads (hid TEXT PRIMARY KEY, season TEXT, seq INTEGER, h TEXT, t INTEGER, st INTEGER, hi INTEGER DEFAULT 0, hiat INTEGER, good INTEGER, gi TEXT, hr INTEGER, n INTEGER) WITHOUT ROWID";
let eraMade = null;
const eraFirst = env => eraMade || (eraMade = (async () => {
  const all = async () => new Set(((await env.DB.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all()).results || []).map(x => x.name));
  for (let i = 0; i < 2; i++) {
    const have = await all(); if (have.has("eras")) return true;
    const idx = ((await env.DB.prepare("SELECT name, tbl_name FROM sqlite_master WHERE type = 'index' AND sql IS NOT NULL").all()).results || []).filter(x => ERA_TABLES.includes(x.tbl_name));
    try {
      await env.DB.batch([...idx.map(x => env.DB.prepare(`DROP INDEX "${x.name}"`)), ...ERA_TABLES.filter(t => have.has(t)).map(t => env.DB.prepare(`ALTER TABLE ${t} RENAME TO ${t}${OLD}`)),
        env.DB.prepare("DROP TABLE IF EXISTS heads"), ...SCHEMA.map(q => env.DB.prepare(q)), env.DB.prepare("CREATE TABLE eras (n INTEGER PRIMARY KEY, t INTEGER)"), env.DB.prepare("INSERT INTO eras (n, t) VALUES (?, ?)").bind(ERA, Date.now())]);
      return true;
    } catch (e) { if (i) throw e }   // another Worker was faster: look again
  }
})().catch(e => { eraMade = null; throw e }));
// v1.1.5b — new rules for fused skills and branches, so battles fought under the old ones cannot be compared (or fought again) any more. The board, the ranking of the
// season boss and the clears begin empty; the old tables are kept beside them (heroes_1_1_5, clears_1_1_5, reports_1_1_5, duels_1_1_5, bossruns_1_1_5).
// Copies of saves and their recovery codes stay where they are. The season itself goes on: its end is in the engine (SEASON.end).
const PAST = "_1_1_5", RESET_TABLES = ["heroes", "clears", "reports", "duels", "bossruns"];
let pastMade = null;
const resetReady = env => pastMade || (pastMade = (async () => {
  for (let i = 0; i < 2; i++) {
    if (await env.DB.prepare("SELECT 1 FROM eras WHERE n = 3").first()) return true;
    const idx = ((await env.DB.prepare("SELECT name, tbl_name FROM sqlite_master WHERE type = 'index' AND sql IS NOT NULL").all()).results || []).filter(x => RESET_TABLES.includes(x.tbl_name));
    try {
      await env.DB.batch([...RUNS_SQL.slice(0, 1), ...SCHEMA.filter(q => /^CREATE TABLE/.test(q) && !/ saves /.test(q)).map(q => q.replace("CREATE TABLE", "CREATE TABLE IF NOT EXISTS")), ...idx.map(x => `DROP INDEX "${x.name}"`),
        ...RESET_TABLES.map(t => `ALTER TABLE ${t} RENAME TO ${t}${PAST}`), HEADS_SQL, "DELETE FROM heads", ...SCHEMA.filter(q => !/ saves[ _(]/.test(q)), ...RUNS_SQL].map(q => env.DB.prepare(q)).concat(env.DB.prepare("INSERT INTO eras (n, t) VALUES (3, ?)").bind(Date.now())));
      return true;
    } catch (e) { if (i) throw e }
  }
})().catch(e => { pastMade = null; throw e }));
const eraReady = env => eraFirst(env).then(() => resetReady(env));
const archived = async (env, h) => { for (const t of ["saves", "heroes"]) { try { if (await env.DB.prepare(`SELECT 1 FROM ${t}${OLD} WHERE rc = ?`).bind(h).first()) return true } catch { } } return false };
const BOARD_FROM = 20, PUB_GAP = 10 * 60e3, NEW_BEST_GAP = 3e3, MIN_SEC = 15, MAX_CLEARS_HOUR = 1200, BACKFILL = 7 * 24 * HOUR, EV_HOUR = 6000, GI_KEPT = 800, CLEAR_ROWS = 150, LOG_MAX = 50;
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
// v1.1.3: the table for running duels is made here on first use, so a new version only needs its code pasted
let duelsMade = null;
const duelsReady = env => duelsMade || (duelsMade = env.DB.batch([
  env.DB.prepare("CREATE TABLE IF NOT EXISTS duels (did TEXT PRIMARY KEY, pid TEXT, atk TEXT, def TEXT, card TEXT, seed INTEGER, t INTEGER, st INTEGER DEFAULT 0, note TEXT)"),
  env.DB.prepare("CREATE INDEX IF NOT EXISTS duels_pid ON duels (pid, t)")]).catch(e => { duelsMade = null; throw e }));
// v1.1.3c: the saves that recovery codes bring back; made on first use as well
let savesMade = null;
const savesReady = env => savesMade || (savesMade = env.DB.batch([
  env.DB.prepare("CREATE TABLE IF NOT EXISTS saves (hid TEXT PRIMARY KEY, pid TEXT, rc TEXT, data TEXT, ver TEXT, t INTEGER)"),
  env.DB.prepare("CREATE INDEX IF NOT EXISTS saves_rc ON saves (rc)"),
  env.DB.prepare("CREATE INDEX IF NOT EXISTS saves_pid ON saves (pid, t)")]).catch(e => { savesMade = null; throw e }));
// v1.1.4: battles against the season boss. The server gives the seed, keeps the hero card, fights the battle again and records its own damage.
let runsMade = null;
const runsReady = env => runsMade || (runsMade = env.DB.batch(RUNS_SQL.map(q => env.DB.prepare(q))).catch(e => { runsMade = null; throw e }));
// v1.1.4e: heroes their players deleted. They leave every list at once and cannot come back. With the player's agreement one copy stays for balance work,
// without name and code; without it the row only remembers that this hero is gone.
let goneMade = null;
const goneReady = env => goneMade || (goneMade = env.DB.prepare("CREATE TABLE IF NOT EXISTS retired (hid TEXT PRIMARY KEY, pid TEXT, ver TEXT, t INTEGER, elem TEXT, cl INTEGER, best INTEGER, sea INTEGER, card TEXT, data TEXT)").run().catch(e => { goneMade = null; throw e }));
const isGone = async (env, hid) => { await goneReady(env); return !!(await env.DB.prepare("SELECT 1 FROM retired WHERE hid = ?").bind(hid).first()) };
const nameless = t => { try { const c = JSON.parse(t); if (!c || typeof c !== "object") return null; delete c.name; delete c.code; delete c.heroName; delete c.heroCode; delete c.charId; return JSON.stringify(c) } catch { return null } };
// v1.1.4e — reading little. D1 counts every row a question looks at (5 million a day on the free plan). Counting a player's events for the hourly limit looked at all of them,
// for every parcel: 97% of everything that was read. So what is asked often now stands in one row:
//   meter  one row per browser: events in this hour, and whether it shares detailed play data;
//   heads  one row per hero: its last clear, its best clear of the season and the pieces seen in its clears;
//   evb    one row per parcel of events instead of one per event (the older events stay where they are; the view events_all shows both as before).
// A browser or hero without its row yet gets it once from the older tables. All of this is made on first use.
let leanMade = null;
const leanReady = env => leanMade || (leanMade = env.DB.batch([
  "CREATE TABLE IF NOT EXISTS meter (pid TEXT PRIMARY KEY, hr INTEGER, n INTEGER, l2 INTEGER DEFAULT 0) WITHOUT ROWID",
  HEADS_SQL,
  "CREATE TABLE IF NOT EXISTS evb (pid TEXT NOT NULL, s0 INTEGER NOT NULL, s1 INTEGER, ver TEXT, n INTEGER, data TEXT, rcv INTEGER, PRIMARY KEY (pid, s0)) WITHOUT ROWID",
  "CREATE INDEX IF NOT EXISTS evb_rcv ON evb (rcv)",
  "CREATE INDEX IF NOT EXISTS heroes_sea ON heroes (season, status, sea DESC, seat)",
  "CREATE INDEX IF NOT EXISTS feedback_pid ON feedback (pid, rcv)",
  "CREATE VIEW IF NOT EXISTS events_all AS SELECT pid, seq, ver, lvl, t, k, data, rcv FROM events UNION ALL SELECT b.pid, json_extract(e.value, '$.s'), b.ver, json_extract(e.value, '$.lvl'), json_extract(e.value, '$.t'), json_extract(e.value, '$.k'), e.value, b.rcv FROM evb b, json_each(b.data) e",
].map(q => env.DB.prepare(q))).catch(e => { leanMade = null; throw e }));
const hourOf = t => Math.floor(t / HOUR);
async function meterOf(env, pid) {
  await leanReady(env);
  const m = await env.DB.prepare("SELECT hr, n, l2 FROM meter WHERE pid = ?").bind(pid).first(); if (m) return m;
  const l2 = await env.DB.prepare("SELECT 1 FROM events WHERE pid = ? AND k = 'consent' AND lvl = 2 LIMIT 1").bind(pid).first() ? 1 : 0;
  await env.DB.prepare("INSERT OR IGNORE INTO meter (pid, hr, n, l2) VALUES (?, 0, 0, ?)").bind(pid, l2).run();
  return { hr: 0, n: 0, l2 };
}
const HEAD = (env, hid) => env.DB.prepare("SELECT season, seq, h, t, st, hi, hiat, good, gi, hr, n FROM heads WHERE hid = ?").bind(hid);
const HEAD_SET = (env, hid, x) => env.DB.prepare(`INSERT INTO heads (hid, season, seq, h, t, st, hi, hiat, good, gi, hr, n) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
  ON CONFLICT(hid) DO UPDATE SET season = excluded.season, seq = excluded.seq, h = excluded.h, t = excluded.t, st = excluded.st, hi = excluded.hi, hiat = excluded.hiat, good = excluded.good, gi = excluded.gi, hr = excluded.hr, n = excluded.n`)
  .bind(hid, SEASON, x.seq ?? null, x.h ?? null, x.t ?? null, x.st ?? null, x.hi || 0, x.hiat ?? null, x.good ?? null, x.gi || "", x.hr || 0, x.n || 0);
// row = what HEAD found: used as it is, started again in a new season (the chain goes on), or built once from the clears logged before v1.1.4e
async function headOf(env, hid, row) {
  if (row) return row.season === SEASON ? row : { ...row, season: SEASON, hi: 0, hiat: null, good: null, gi: "" };
  const [[last], [best], [good], gi] = await ask(env, env.DB.prepare("SELECT seq, h, t, st FROM clears WHERE hid = ? ORDER BY rcv DESC, rowid DESC LIMIT 1").bind(hid),
    env.DB.prepare("SELECT st, rcv FROM clears WHERE hid = ? AND season = ? AND brk = 0 ORDER BY st DESC, rcv ASC LIMIT 1").bind(hid, SEASON),
    env.DB.prepare("SELECT MAX(rcv) AS t FROM clears WHERE hid = ? AND season = ? AND brk = 0").bind(hid, SEASON),
    env.DB.prepare("SELECT DISTINCT gi FROM clears WHERE hid = ? AND season = ? AND brk = 0 AND gi IS NOT NULL").bind(hid, SEASON));
  const x = { season: SEASON, ...(last || {}), hi: best ? best.st : 0, hiat: best ? best.rcv : null, good: good ? good.t : null, gi: addFps("", gi.map(r => r.gi)), hr: 0, n: 0 };
  if (last) await HEAD_SET(env, hid, x).run();
  return x;
}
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
  return JSON.stringify(e).length <= 2000;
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
async function hasL2(env, pid) { return !!(await meterOf(env, pid)).l2 }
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
const IMPORTED = "imported save", FAILED = "failed check";
const verdict = c => { try { return cardProblem(c) || ENGINE.cardDoubt(c) ? FAILED : null } catch { return FAILED } };
const cardOf = t => { try { return JSON.parse(t || "null") } catch { return null } };
// rows of heroes as they are read: those still marked are checked and the answer is written down once
async function settle(env, rows) {
  const old = rows.filter(x => x && x.why === IMPORTED); if (!old.length) return rows;
  for (const x of old) x.why = verdict(cardOf(x.card));
  await env.DB.batch(old.map(x => env.DB.prepare("UPDATE heroes SET why = ? WHERE hid = ? AND why = ?").bind(x.why, x.hid, IMPORTED))).catch(() => { });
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
// v1.1.6c: the list is read anew for every question. Cloudflare runs many copies of this Worker at once, and each used to keep a list of its own for five minutes:
// two players saw two boards, and a new name was missing wherever the battle had not been sent to. The index heroes_sea keeps it at twenty rows. Only when the
// database cannot answer is the last list shown, with the time it was made
const TOP = 20; let list = null;
const COLS = "hid, name, code, elem, art, cl, best, pw, sea, card, status, why, upd";
async function boardList(env) {
  const now = Date.now(), over = seaOver();
  try {
    const r = await env.DB.prepare(`SELECT ${COLS} FROM heroes WHERE season = ? AND status = 'ok' AND sea > 0 ORDER BY ${SEA_ORDER} LIMIT ${TOP}`).bind(SEASON).all(), rows = await settle(env, r.results || []);
    const first = over && rows[0] ? rows[0].hid : null;
    return list = { season: SEASON, t: now, over, first, by: "sea", top: rows.map(x => pubRow(x, first)) };
  } catch (e) { if (list) return list; throw e }
}
const seaOver = () => Date.now() >= ENGINE.SEASON.end;
async function boardGet(url, env, origin) {
  if (url.pathname === "/b/near") return json({ season: SEASON, near: [] }, origin);   // v1.1.5: gone; games that have not been reloaded still ask
  await eraReady(env).catch(e => { if (!list) throw e });
  if (url.pathname === "/b/board") return json(await boardList(env), origin);
  if (url.pathname === "/b/hero") {
    const hid = url.searchParams.get("hid"); if (!okHid(hid)) return json({ error: "hid" }, origin, 400);
    const x = await env.DB.prepare(`SELECT ${COLS} FROM heroes WHERE hid = ?`).bind(hid).first();
    if (!x || x.why === "deleted") return json({ error: "none" }, origin, 404);
    await settle(env, [x]); const first = seaOver() ? await seaFirst(env) : null;
    return json(pubRow(x, first && first.hid), origin);
  }
  return json({ error: "route" }, origin, 404);
}
// v1.1.6c: a hero that moves to another browser goes on from the server's last clear, not from the one in its copy: the copy can be some minutes older, and every
// clear after it used to be passed over as "off the chain". The entry on the board comes along, so the new browser knows about it
async function handOver(env, hid) {
  const [[row], [h]] = await ask(env, HEAD(env, hid), env.DB.prepare("SELECT best, elem, status, why, season FROM heroes WHERE hid = ?").bind(hid)), hd = await headOf(env, hid, row);
  return { chain: hd.h ? { seq: hd.seq, head: hd.h, best: hd.hi || 0, season: SEASON } : null, on: h && h.season === SEASON && h.status !== "removed" ? h : null };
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
    await savesReady(env);
    await env.DB.batch([env.DB.prepare("UPDATE heroes SET pid = ?, upd = ? WHERE hid = ?").bind(d.id, now, hid), env.DB.prepare("UPDATE saves SET pid = ? WHERE hid = ?").bind(d.id, hid)]);
    return json({ ok: 1, ...await handOver(env, hid) }, origin);
  }
  // v1.1.6c: whether this browser still holds the hero, asked when the game opens: a hero taken with its code to another device was found out only at the next copy
  if (path === "/b/where") {
    if (!okHid(hid)) return json({ error: "hid" }, origin, 400);
    await savesReady(env);
    const [[s], [h]] = await ask(env, env.DB.prepare("SELECT pid, t FROM saves WHERE hid = ?").bind(hid), env.DB.prepare("SELECT pid FROM heroes WHERE hid = ?").bind(hid)), own = s || h;
    return json({ ok: 1, mine: !own || own.pid === d.id ? 1 : 0, t: s ? s.t : null }, origin);
  }
  // v1.1.3c: the code alone finds the hero. The first call only shows what was found; with take = 1 the hero moves to this browser
  if (path === "/b/restore") {
    if (typeof d.rc !== "string" || d.rc.length > 40) return json({ error: "input" }, origin, 400);
    await savesReady(env);
    const h = await codeHash(d.rc);
    const s = await env.DB.prepare("SELECT hid, data, t FROM saves WHERE rc = ?").bind(h).first();
    if (!s) return json({ ok: 0, error: await env.DB.prepare("SELECT 1 FROM heroes WHERE rc = ?").bind(h).first() || await env.DB.prepare(`SELECT 1 FROM heroes${PAST} WHERE rc = ?`).bind(h).first() ? "nosave" : await archived(env, h) ? "era" : "code" }, origin, 404);
    let more = null;
    if (d.take) { await env.DB.batch([env.DB.prepare("UPDATE saves SET pid = ? WHERE hid = ?").bind(d.id, s.hid),
      env.DB.prepare("UPDATE heroes SET pid = ?, upd = ? WHERE hid = ?").bind(d.id, now, s.hid)]); more = await handOver(env, s.hid) }
    return json({ ok: 1, hid: s.hid, t: s.t, save: s.data, ...more }, origin);
  }
  // v1.1.4e: open to everyone, also to players who stopped sharing: a hero can always be taken off the board
  if (path === "/b/retire") {
    if (!okHid(hid)) return json({ error: "hid" }, origin, 400);
    await savesReady(env); await runsReady(env); await goneReady(env);
    const [[h0], [h1], old, [s], runs] = await ask(env, env.DB.prepare("SELECT pid, elem, cl, best, sea, card FROM heroes WHERE hid = ?").bind(hid),
      env.DB.prepare(`SELECT pid, elem, cl, best, sea, card FROM heroes${PAST} WHERE hid = ?`).bind(hid), env.DB.prepare(`SELECT sid, card FROM bossruns${PAST} WHERE hid = ? AND card IS NOT NULL`).bind(hid), env.DB.prepare("SELECT pid, data FROM saves WHERE hid = ?").bind(hid),
      env.DB.prepare("SELECT sid, card FROM bossruns WHERE hid = ? AND pid = ? AND card IS NOT NULL").bind(hid, d.id)), h = h0 || (!s || s.pid === d.id ? h1 : null);
    if (h && h.pid !== d.id || !h && s && s.pid !== d.id) return json({ ok: 0, error: "owner" }, origin, 403);   // it lives in another browser now
    const keep = !!d.keep && await hasL2(env, d.id);
    let data = null, p = null;
    if (keep) {
      if (typeof d.save === "string" && d.save.length <= MAX_CLOUD) try { const x = JSON.parse(d.save); if (x && x.era === ERA && RULES.ELEMS.includes(x.elemId) && hash28("poh-hero:" + x.charId) === hid) { p = x; data = nameless(d.save) } } catch { }
      if (!data && s) { data = nameless(s.data); try { p = JSON.parse(s.data) } catch { } }
    }
    if (!h && !s && !p) return json({ ok: 1, kept: 0 }, origin);   // the server never knew it
    await leanReady(env); list = null;
    await env.DB.batch([
      env.DB.prepare("INSERT INTO retired (hid, pid, ver, t, elem, cl, best, sea, card, data) VALUES (?,?,?,?,?,?,?,?,?,?) ON CONFLICT(hid) DO NOTHING")
        .bind(hid, d.id, ver, now, keep ? (h ? h.elem : p ? p.elemId : null) : null, keep ? (h ? h.cl : p ? p.cl | 0 : null) : null, keep ? (h ? h.best : p && p.achievements ? p.achievements.endlessBest | 0 : null) : null, keep && h ? h.sea : null, keep && h ? nameless(h.card) : null, data),
      env.DB.prepare("DELETE FROM saves WHERE hid = ? AND pid = ?").bind(hid, d.id), env.DB.prepare("DELETE FROM heads WHERE hid = ?").bind(hid),
      env.DB.prepare(`DELETE FROM heroes${PAST} WHERE hid = ?`).bind(hid),
      ...(keep ? old.map(r => env.DB.prepare(`UPDATE bossruns${PAST} SET card = ? WHERE sid = ?`).bind(nameless(r.card), r.sid)) : ["clears", "bossruns"].map(t => env.DB.prepare(`DELETE FROM ${t}${PAST} WHERE hid = ?`).bind(hid))),
      ...(keep ? [env.DB.prepare("UPDATE heroes SET status = 'removed', why = 'deleted', name = '', code = '', card = NULL, nxt = NULL, rc = NULL, upd = ? WHERE hid = ? AND pid = ?").bind(now, hid, d.id),
        ...runs.map(r => env.DB.prepare("UPDATE bossruns SET card = ? WHERE sid = ?").bind(nameless(r.card), r.sid))]
        : [env.DB.prepare("DELETE FROM clears WHERE hid = ?").bind(hid), env.DB.prepare("DELETE FROM bossruns WHERE hid = ? AND pid = ?").bind(hid, d.id), env.DB.prepare("DELETE FROM heroes WHERE hid = ? AND pid = ?").bind(hid, d.id)])]);
    return json({ ok: 1, kept: keep ? 1 : 0 }, origin);
  }
  // logging clears, publishing and PvP need the detailed play data agreement (level 2)
  // v1.1.5c: a browser that waited out an outage could lose its agreement from the queue. It was then refused for ever and asked again after every stage, five
  // questions a time. The game sends clears only after the player has agreed, so a parcel of clears brings the agreement along; it is written down as such.
  if (!(await hasL2(env, d.id))) {
    // v1.1.6c: a battle with the season boss as well (agree = the player has said yes in this browser); it used to turn into practice without a word
    if (!okHid(hid) || !(path === "/b/log" && Array.isArray(d.ev) && d.ev.length || path === "/b/boss" && d.agree === 1)) return json({ ok: 0, error: "l2", wait: 10 * 60e3 }, origin, 403);
    await env.DB.batch([env.DB.prepare("UPDATE meter SET l2 = 1 WHERE pid = ?").bind(d.id),
      env.DB.prepare("INSERT OR IGNORE INTO evb (pid, s0, s1, ver, n, data, rcv) VALUES (?, 0, 0, ?, 1, ?, ?)").bind(d.id, ver, JSON.stringify([{ s: 0, t: now, lvl: 2, k: "consent", best: 0, by: path === "/b/log" ? "clears" : "boss" }]), now)]);
  }
  if (path === "/b/save") {   // v1.1.3c: a copy of the whole save; the newest one per hero is kept
    if (okHid(hid) && d.drop) {   // the player switched the copy off
      await savesReady(env); await env.DB.prepare("DELETE FROM saves WHERE hid = ? AND pid = ?").bind(hid, d.id).run(); return json({ ok: 1 }, origin);
    }
    if (!okHid(hid) || typeof d.save !== "string") return json({ error: "input" }, origin, 400);
    if (d.save.length > MAX_CLOUD) return json({ ok: 0, error: "size" }, origin, 413);
    let p = null; try { p = JSON.parse(d.save) } catch { }
    if (!p || typeof p !== "object" || p.era !== ERA || typeof p.charId !== "string" || !RULES.ELEMS.includes(p.elemId) || hash28("poh-hero:" + p.charId) !== hid) return json({ ok: 0, error: "save" }, origin, 400);
    await savesReady(env); if (await isGone(env, hid)) return json({ ok: 0, error: "deleted" }, origin, 410);
    const old = await env.DB.prepare("SELECT pid, rc, t FROM saves WHERE hid = ?").bind(hid).first();
    const hero = await env.DB.prepare("SELECT pid, rc FROM heroes WHERE hid = ?").bind(hid).first();
    const owner = old ? old.pid : hero ? hero.pid : null;
    if (owner && owner !== d.id) return json({ ok: 0, error: "owner" }, origin, 403);      // the hero was brought back in another browser
    if (old && now - old.t < SAVE_GAP) return json({ ok: 0, error: "rate", wait: SAVE_GAP - (now - old.t) }, origin, 429);
    let rc = null, h = (old && old.rc) || (hero && hero.rc) || null;
    if (!h || d.need) { rc = newCode(); h = await codeHash(rc) }                            // need = this browser no longer knows its code
    await env.DB.batch([env.DB.prepare(`INSERT INTO saves (hid, pid, rc, data, ver, t) VALUES (?,?,?,?,?,?)
      ON CONFLICT(hid) DO UPDATE SET pid = excluded.pid, rc = excluded.rc, data = excluded.data, ver = excluded.ver, t = excluded.t`).bind(hid, d.id, h, d.save, ver, now),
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
  if (path === "/b/log") {
    if (!okHid(hid) || !Array.isArray(d.ev)) return json({ error: "input" }, origin, 400);
    await savesReady(env);
    const [[row], old, [hero], [held]] = await ask(env, HEAD(env, hid),
      env.DB.prepare("SELECT h FROM clears WHERE hid = ? AND h IN (SELECT value FROM json_each(?))").bind(hid, JSON.stringify(d.ev.slice(0, LOG_MAX).map(e => String(e && e.h || "")))),
      env.DB.prepare("SELECT pid, best, status, why, season, nxt, card FROM heroes WHERE hid = ?").bind(hid), env.DB.prepare("SELECT pid FROM saves WHERE hid = ?").bind(hid));
    const owner = held || hero;   // v1.1.6c: two devices with one hero wrote into the same chain and broke it for each other
    if (owner && owner.pid && owner.pid !== d.id) return json({ ok: 0, error: "owner" }, origin, 403);
    const hd = await headOf(env, hid, row), hr = hourOf(now), inHour = hd.hr === hr ? hd.n || 0 : 0;
    if (inHour >= MAX_CLEARS_HOUR) return json({ error: "rate", wait: (hr + 1) * HOUR - now }, origin, 429);   // without "ok" the game keeps the clears and sends them later
    if (!d.g && inHour >= OLD_CLEARS) return json({ error: "rate", wait: OLD_WAIT }, origin, 429);
    let last = hd.h ? { seq: hd.seq, h: hd.h, t: hd.t, st: hd.st } : null, high = hd.hi || 0; const since = hd.good || 0;
    const clean = [];
    const seen = new Set(old.map(x => x.h));
    // v1.1.5c: the first 150 clears of an hour and every new best are kept as rows; the others only move the head on. One very fast browser used up the day's writes
    const rows = []; let broke = 0, top = 0, added = 0; const many = inHour >= CLEAR_ROWS;
    for (const e of d.ev.slice(0, LOG_MAX)) {
      if (!e || !Number.isInteger(e.seq) || !Number.isInteger(e.st) || e.st < 1 || e.st > 100000 || typeof e.gh !== "string" || !Number.isInteger(e.pw) || !okGi(e.gi)) continue;
      if (typeof e.t !== "number" || e.t > now + 5 * 60e3 || e.t < now - BACKFILL) continue;
      if (e.h !== hash28(`${e.ph || ""}|${hid}|${e.seq}|endless|${e.st}|${e.t}|${e.gh}|${e.pw}|${e.gi.join(",")}`)) continue;
      if (seen.has(e.h) || many && last && (e.h === last.h || e.seq <= last.seq && e.t <= last.t)) continue; seen.add(e.h);
      // a chain that does not continue from the server's last clear (an older save, another device) is flagged
      // so is a jump of many stages in less time than they take (after a first clear; sharing may have been off in between)
      const jump = high && e.st - high > 1 && now - since < (e.st - high) * STAGE_SEC * 1000;
      const brk = last && (e.ph !== last.h) || jump ? 1 : 0, best = e.st > high; if (!brk) { high = Math.max(high, e.st); clean.push(e.gi.join(",")) }
      // v1.1.2b: a fast clear still counts (strong heroes clear early stages in 5–9 s); it is only marked for reading in D1
      const fast = last && e.ph === last.h && e.t - last.t < MIN_SEC * 1000 ? 1 : 0;
      broke = Math.max(broke, brk);
      added++; if (inHour + added <= CLEAR_ROWS || best) rows.push(env.DB.prepare("INSERT OR IGNORE INTO clears (hid, seq, season, ver, st, t, gh, gi, pw, h, ph, brk, fast, rcv) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
        .bind(hid, e.seq, SEASON, ver, e.st, e.t, e.gh, e.gi.join(","), e.pw, e.h, e.ph || "", brk, fast, now));
      last = { seq: e.seq, h: e.h, t: e.t, st: e.st }; if (!brk) top = Math.max(top, e.st);
    }
    // v1.1.2c: clears off the chain are simply not counted; the entry stays on the board with its counted best
    const listed = hero && hero.season === SEASON && hero.status !== "removed";
    // an entry on the board follows its logged season best
    if (listed) rows.push(env.DB.prepare("UPDATE heroes SET best = MAX(best, ?), why = CASE WHEN why = 'imported save' THEN ? WHEN ? AND why = 'older save' THEN NULL ELSE why END, head = ?, upd = ? WHERE hid = ?").bind(top, hero.why === IMPORTED ? verdict(cardOf(hero.card)) : null, broke ? 0 : 1, last ? last.h : null, now, hid));
    const gi = clean.length ? addFps(hd.gi, clean) : hd.gi;
    if (added) rows.push(HEAD_SET(env, hid, { ...last, hi: Math.max(hd.hi || 0, top), hiat: top > (hd.hi || 0) ? now : hd.hiat, good: clean.length ? now : hd.good, gi, hr, n: inHour + added }));
    if (rows.length) await env.DB.batch(rows);
    if (listed) {
      {
        // v1.1.2: a published card waiting for its new pieces goes up once every piece has been seen in a clean clear
        const up = added && promote(env, hid, hero.nxt, gi, now); if (up) await up.run();
      }
    }
    return json({ ok: added, head: last ? last.h : null }, origin);
  }
  if (path === "/b/publish") {
    if (!okHid(hid)) return json({ error: "hid" }, origin, 400);
    if (await isGone(env, hid)) return json({ ok: 0, error: "deleted" }, origin, 410);
    const c = d.card; const bad = cardProblem(c);
    if (bad) return json({ ok: 0, error: "card", why: bad }, origin, 400);
    const [[old], [row]] = await ask(env, env.DB.prepare("SELECT pid, pub, rc, status, season, best, elem, why, card FROM heroes WHERE hid = ?").bind(hid), HEAD(env, hid));
    // logged clears this season: the score and the "this build has fought" check
    const hd = await headOf(env, hid, row), best = hd.hi ? { b: hd.hi, rcv: hd.hiat } : null, lastC = hd.h ? { h: hd.h } : null;
    if (old && old.pid !== d.id) return json({ ok: 0, error: "owner" }, origin, 403);               // another browser owns it: use the recovery code
    const score = best && best.b ? best.b : 0;
    // v1.1.2e: a new best always updates the entry (its Power, level and gear are those of the clear that set it);
    // other updates stay at one every 10 minutes, and two new bests at least 3 seconds apart.
    // (heroes.best already follows the logged clears, so "new" means: the best clear arrived after the last update)
    const newBest = !old || old.season !== SEASON || !old.pub || (best && best.rcv > old.pub);
    // v1.1.3c: a hero who changed faction is shown with the new one at the next clear
    const gap = newBest || old.elem !== c.elem ? NEW_BEST_GAP : PUB_GAP;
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
    const status = nNew > 0 && !keepOld ? "wait" : "ok";
    const nxt = nNew > 0 ? JSON.stringify({ card: c, pw }) : null;
    if (keepOld) {   // the board keeps the last checked card; the new one replaces it after the next clean clear
      await env.DB.prepare("UPDATE heroes SET nxt = ?, best = ?, head = ?, why = ?, imp = ?, pub = ?, upd = ? WHERE hid = ?").bind(nxt, score, lastC ? lastC.h : null, why, d.imp ? 1 : 0, now, now, hid).run();
      return json({ ok: 1, status: "ok", why, wait: nNew, best: score }, origin);
    }
    let rc = null, rcHash = old ? old.rc : null;
    if (!rcHash) { await savesReady(env); const s = await env.DB.prepare("SELECT rc FROM saves WHERE hid = ? AND pid = ?").bind(hid, d.id).first(); if (s) rcHash = s.rc }   // v1.1.3c: one code per hero
    if (!rcHash) { rc = newCode(); rcHash = await codeHash(rc) }
    await env.DB.batch(enter(env, { hid, pid: d.id, ver, c, best: score, status, why, rc: rcHash, head: lastC ? lastC.h : null, imp: d.imp, nxt, now }));
    return json({ ok: 1, status, why, wait: nNew, best: score, rc }, origin);
  }
  // v1.1.4: the season boss. A battle counts for a hero who stands on the board
  if (path === "/b/boss") {
    if (!okHid(hid)) return json({ error: "hid" }, origin, 400);
    if (d.eng !== ENGINE.ENGINE_VER) return json({ ok: 0, error: "version" }, origin, 409);
    if (seaOver()) return json({ ok: 0, error: "over" }, origin, 410);
    await runsReady(env); await savesReady(env); if (await isGone(env, hid)) return json({ ok: 0, error: "deleted" }, origin, 410);
    const bad = cardProblem(d.card);
    const [[h], [held], , [n]] = await ask(env, env.DB.prepare("SELECT pid, status, why, season FROM heroes WHERE hid = ?").bind(hid), env.DB.prepare("SELECT pid FROM saves WHERE hid = ?").bind(hid),
      // a new battle closes the one left open: it can no longer be sent. Leaving battles until the dice look good stops after ten in an hour
      env.DB.prepare("UPDATE bossruns SET st = 3, note = 'left', card = NULL WHERE pid = ? AND st = 0").bind(d.id),
      env.DB.prepare("SELECT COUNT(CASE WHEN t > ?1 THEN 1 END) AS n, COUNT(CASE WHEN st = 3 AND t > ?1 THEN 1 END) AS l, COUNT(CASE WHEN st = 2 THEN 1 END) AS no FROM bossruns WHERE pid = ?2 AND t > ?3").bind(now - HOUR, d.id, now - 24 * HOUR));
    // v1.1.6c: the battle itself brings a hero onto the board (see /b/strike). It used to need an entry already, which a hero did not have who had agreed to share play
    // data after stage 20, whose newest gear was still waiting for a clear, or whose entry had not reached the server. Only one taken off by hand stays off
    if (h && h.season === SEASON && h.status === "removed" && h.why !== "replaced") return json({ ok: 0, error: "entry" }, origin, 404);
    const owner = held || h; if (owner && owner.pid !== d.id) return json({ ok: 0, error: "owner" }, origin, 403);
    if (bad) return json({ ok: 0, error: "card", why: bad }, origin, 400);
    // v1.1.6b: gear and arts no longer have to clear an Endless stage first. The game itself reports what a clear was won with, so that rule never kept an edited piece out; cardProblem checks the card here
    if (n && n.n >= RUNS_HOUR) return json({ ok: 0, error: "rate" }, origin, 429);
    if (n && n.l >= LEFT_HOUR) return json({ ok: 0, error: "left" }, origin, 429);
    if (n && n.no >= REFUSED_DAY) return json({ ok: 0, error: "held" }, origin, 429);
    const sid = [...crypto.getRandomValues(new Uint8Array(12))].map(v => v.toString(16).padStart(2, "0")).join(""), seed = crypto.getRandomValues(new Uint32Array(1))[0] || 1;
    await env.DB.prepare("INSERT INTO bossruns (sid, pid, hid, card, seed, t, st) VALUES (?,?,?,?,?,?,0)").bind(sid, d.id, hid, JSON.stringify(d.card), seed, now).run();
    return json({ ok: 1, sid, seed }, origin);
  }
  if (path === "/b/strike") {
    if (typeof d.sid !== "string" || !/^[0-9a-f]{24}$/.test(d.sid)) return json({ ok: 0, error: "input" }, origin, 400);
    if (d.eng !== ENGINE.ENGINE_VER) return json({ ok: 0, error: "version" }, origin, 409);
    await runsReady(env);
    const q = await env.DB.prepare("SELECT b.hid, b.card, b.seed, b.st, b.t, b.dmg, h.sea, h.nxt, h.status, h.rc, h.best, e.gi, e.h AS eh, e.hi, e.season AS es FROM bossruns b LEFT JOIN heroes h ON h.hid = b.hid AND h.season = ?1 LEFT JOIN heads e ON e.hid = b.hid WHERE b.sid = ?2 AND b.pid = ?3").bind(SEASON, d.sid, d.id).first();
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
    if (!stands) {
      const s = q.rc ? null : await env.DB.prepare("SELECT rc FROM saves WHERE hid = ? AND pid = ?").bind(q.hid, d.id).first(), mine = q.es === SEASON;
      learn.push(...enter(env, { hid: q.hid, pid: d.id, ver, c: worn, best: Math.max(q.best || 0, mine && q.hi || 0), status: "ok", why: verdict(worn), rc: q.rc || s && s.rc || null, head: mine ? q.eh : null, imp: 0, nxt: null, now }));
    }
    const [h] = (await ask(env, ...(top ? [env.DB.prepare("UPDATE bossruns SET card = NULL, acts = NULL WHERE hid = ? AND st = 1 AND acts IS NOT NULL").bind(q.hid),
      env.DB.prepare("UPDATE bossruns SET st = 1, dmg = ?, turns = ?, acts = ? WHERE sid = ? AND st = 0").bind(out.res.dmg, out.res.turns, d.acts, d.sid)] : [close(1, out.res.dmg, out.res.turns, null)]), ...learn,
      env.DB.prepare("UPDATE heroes SET sea = ?, seat = ? WHERE hid = ? AND season = ? AND COALESCE(sea, 0) < ?").bind(out.res.dmg, now, q.hid, SEASON, out.res.dmg),
      env.DB.prepare(RANK).bind(SEASON, q.hid))).pop();
    return json({ ok: 1, dmg: out.res.dmg, best: h ? h.sea : out.res.dmg, rank: h ? h.rank : null, on: stands ? undefined : { best: Math.max(q.best || 0, q.es === SEASON && q.hi || 0), elem: worn.elem, status: "ok", why: verdict(worn) } }, origin);
  }
  // the best battle of a hero on the board, to be watched and checked
  if (path === "/b/run") {
    if (!okHid(hid)) return json({ error: "hid" }, origin, 400);
    await runsReady(env);
    const q = await env.DB.prepare("SELECT b.card, b.seed, b.acts, b.dmg, b.turns, b.t FROM bossruns b JOIN heroes h ON h.hid = b.hid WHERE b.hid = ? AND b.st = 1 AND b.acts IS NOT NULL AND h.status = 'ok' ORDER BY b.dmg DESC LIMIT 1").bind(hid).first();
    if (!q) return json({ ok: 0, error: "none" }, origin, 404);
    return json({ ok: 1, eng: ENGINE.ENGINE_VER, card: JSON.parse(q.card), seed: q.seed, acts: q.acts, dmg: q.dmg, turns: q.turns, t: q.t }, origin);
  }
  // v1.1.3: the server hands out the seed and keeps the opponent's card, so neither can be chosen to win
  if (path === "/b/duel") {
    if (!okHid(d.atk) || !okHid(d.def)) return json({ error: "input" }, origin, 400);
    if (d.eng !== ENGINE.ENGINE_VER) return json({ ok: 0, error: "version" }, origin, 409);
    await duelsReady(env);
    const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM duels WHERE pid = ? AND t > ?").bind(d.id, now - HOUR).first();
    if (n && n.n >= DUELS_HOUR) return json({ ok: 0, error: "rate" }, origin, 429);
    const x = await env.DB.prepare("SELECT card FROM heroes WHERE hid = ? AND status != 'removed'").bind(d.def).first();
    if (!x) return json({ ok: 0, error: "none" }, origin, 404);
    const [a, b] = crypto.getRandomValues(new Uint32Array(2)), did = [...crypto.getRandomValues(new Uint8Array(12))].map(v => v.toString(16).padStart(2, "0")).join("");
    const seed = (a ^ b) >>> 0 || 1;
    await env.DB.prepare("INSERT INTO duels (did, pid, atk, def, card, seed, t, st) VALUES (?,?,?,?,?,?,?,0)").bind(did, d.id, d.atk, d.def, x.card, seed, now).run();
    return json({ ok: 1, did, seed, card: JSON.parse(x.card || "null") }, origin);
  }
  if (path === "/b/battle") {
    if (typeof d.did !== "string" || !/^[0-9a-f]{24}$/.test(d.did)) return json({ ok: 0, error: "version" }, origin, 409);   // a game older than 1.1.3
    await duelsReady(env);
    const q = await env.DB.prepare("SELECT atk, def, card, seed, t, st FROM duels WHERE did = ? AND pid = ?").bind(d.did, d.id).first();
    if (!q) return json({ ok: 0, error: "none" }, origin, 404);
    if (q.st) return json({ ok: q.st === 1 ? 1 : 0, error: q.st === 1 ? undefined : "mismatch", dup: 1 }, origin);
    const close = (st, note) => env.DB.prepare("UPDATE duels SET st = ?, note = ?, card = NULL WHERE did = ?").bind(st, note, d.did).run();
    if (d.eng !== ENGINE.ENGINE_VER) return json({ ok: 0, error: "version" }, origin, 409);
    const bad = cardProblem(d.card); if (bad) { await close(2, "card: " + bad); return json({ ok: 0, error: "card", why: bad }, origin, 400) }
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
    if (txt.length > (url.pathname === "/f" ? MAX_BODY + MAX_SAVE : url.pathname === "/b/save" || url.pathname === "/b/retire" ? MAX_BODY + MAX_CLOUD * 1.3 : MAX_BODY)) return json({ error: "size" }, origin, 413);
    let d; try { d = JSON.parse(txt) } catch { return json({ error: "json" }, origin, 400) }
    if (!okId(d.id)) return json({ error: "id" }, origin, 400);
    const now = Date.now(), ver = String(d.v || "").slice(0, 16);

    if (url.pathname === "/e") {
      if (!Array.isArray(d.ev)) return json({ error: "ev" }, origin, 400);
      const ev = d.ev.filter(validEvent).slice(0, MAX_EV); if (!ev.length) return json({ ok: 0, pause: PAUSED }, origin);
      const m = await meterOf(env, d.id), hr = hourOf(now), n = m.hr === hr ? m.n : 0;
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
      const s = ev.map(e => e.s), s0 = Math.min(...s), s1 = Math.max(...s);
      await env.DB.batch([env.DB.prepare("INSERT INTO evb (pid, s0, s1, ver, n, data, rcv) VALUES (?,?,?,?,?,?,?) ON CONFLICT(pid, s0) DO UPDATE SET s1 = excluded.s1, n = excluded.n, data = excluded.data WHERE excluded.s1 > evb.s1")
        .bind(d.id, s0, s1, ver, ev.length, JSON.stringify(ev), now),
        env.DB.prepare("INSERT INTO meter (pid, hr, n, l2) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(pid) DO UPDATE SET n = CASE WHEN hr = ?2 THEN n + ?3 ELSE ?3 END, hr = ?2, l2 = MAX(l2, ?4)").bind(d.id, hr, ev.length, l2)]);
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
      // the browser's events, feedback, heroes and their clears go; PvP battle rows hold no browser id and stay as balance data
      await eraReady(env); await duelsReady(env); await savesReady(env); await runsReady(env); await goneReady(env); await leanReady(env); list = null;
      // the archives forget the browser too
      await env.DB.batch([env.DB.prepare(`DELETE FROM clears${PAST} WHERE hid IN (SELECT hid FROM heroes${PAST} WHERE pid = ?)`).bind(d.id), ...["duels", "bossruns", "reports", "heroes"].map(t => env.DB.prepare(`DELETE FROM ${t}${PAST} WHERE pid = ?`).bind(d.id))]);
      try { await env.DB.batch([env.DB.prepare(`DELETE FROM clears${OLD} WHERE hid IN (SELECT hid FROM heroes${OLD} WHERE pid = ?)`).bind(d.id), ...["duels", "saves", "reports", "heroes"].map(t => env.DB.prepare(`DELETE FROM ${t}${OLD} WHERE pid = ?`).bind(d.id))]) } catch { }
      const hs = await env.DB.prepare("SELECT hid FROM heroes WHERE pid = ?").bind(d.id).all();
      await env.DB.batch([env.DB.prepare("DELETE FROM events WHERE pid = ?").bind(d.id), env.DB.prepare("DELETE FROM evb WHERE pid = ?").bind(d.id), env.DB.prepare("DELETE FROM meter WHERE pid = ?").bind(d.id),
        env.DB.prepare("DELETE FROM feedback WHERE pid = ?").bind(d.id),
        env.DB.prepare("DELETE FROM duels WHERE pid = ?").bind(d.id),
        env.DB.prepare("DELETE FROM bossruns WHERE pid = ?").bind(d.id),
        env.DB.prepare("DELETE FROM saves WHERE pid = ?").bind(d.id),
        env.DB.prepare("DELETE FROM retired WHERE pid = ?").bind(d.id),
        ...(hs.results || []).map(r => env.DB.prepare("DELETE FROM clears WHERE hid = ?").bind(r.hid)), ...(hs.results || []).map(r => env.DB.prepare("DELETE FROM heads WHERE hid = ?").bind(r.hid)),
        env.DB.prepare("DELETE FROM heroes WHERE pid = ?").bind(d.id)]);
      return json({ ok: 1 }, origin);
    }
    // v1.1.5c: games before 1.1.5c (they do not send g) ask to be entered again after every stage as long as the answer is no. One open tab on Auto asked 100,000 times a day.
    // They are told that the entry waits, which is true: it goes up once the page has been loaded again. They then ask once in ten minutes
    if (url.pathname === "/b/publish" && !d.g) { const r = await boardPost(url.pathname, d, env, origin, now, ver);
      if (![400, 403, 410].includes(r.status)) return r;
      const x = okHid(d.hid) ? await HEAD(env, d.hid).first() : null;   // its best stage goes along: 1.1.4e asks again as soon as a stage lies above it
      return json({ ok: 1, status: "wait", why: "reload", wait: 1, best: Math.max(x && x.season === SEASON && x.hi || 0, BOARD_FROM) }, origin) }
    if (url.pathname.startsWith("/b/")) return boardPost(url.pathname, d, env, origin, now, ver);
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
  // daily clean-up (add a Cron Trigger such as "17 3 * * *"): data older than 12 months is removed
  async scheduled(evt, env) {
    await eraReady(env); await duelsReady(env); await savesReady(env); await runsReady(env); await goneReady(env); await leanReady(env);
    // running battles every day; the rest on the first of the month, because looking for old rows reads whole tables. 330 days, so nothing is older than 12 months
    await env.DB.batch([env.DB.prepare("DELETE FROM duels WHERE t < ?").bind(Date.now() - DUEL_KEEP),
      env.DB.prepare("DELETE FROM bossruns WHERE t < ?").bind(Date.now() - 60 * 24 * HOUR)]);
    if (new Date(evt && evt.scheduledTime || Date.now()).getUTCDate() !== 1) return;
    const cut = Date.now() - 330 * 24 * HOUR;
    await env.DB.batch([...[...KINDS].map(k => env.DB.prepare("DELETE FROM events WHERE k = ? AND rcv < ?").bind(k, cut)), env.DB.prepare("DELETE FROM evb WHERE rcv < ?").bind(cut),
      env.DB.prepare("DELETE FROM feedback WHERE rcv < ?").bind(cut),
      env.DB.prepare("DELETE FROM clears WHERE rcv < ?").bind(cut),
      env.DB.prepare(`DELETE FROM clears${PAST} WHERE rcv < ?`).bind(cut), env.DB.prepare(`DELETE FROM bossruns${PAST} WHERE t < ?`).bind(cut), env.DB.prepare(`DELETE FROM duels${PAST} WHERE t < ?`).bind(cut), env.DB.prepare(`DELETE FROM heroes${PAST} WHERE upd < ?`).bind(cut),
      env.DB.prepare("DELETE FROM saves WHERE t < ?").bind(cut),
      env.DB.prepare("DELETE FROM retired WHERE t < ?").bind(cut)]);
    // PvP battles are kept by season and version for balance work (they hold no browser id)
  },
};
