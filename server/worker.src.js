// Path of Heroes: play data, feedback and Hero Board (D1 binding named DB). v1.1.7b
// v1.1.5d: it is part of the Worker con-duong-anh-hung, together with the game's files (wrangler.jsonc). Cloudflare answers with a file when there is one and
// asks this code for everything else. The older Worker homa-telemetry only passes on what open tabs of older games still send there (server/forward.js).
// Routes: POST /e (events), POST /f (feedback), POST /forget (delete a browser's data), GET /config.
// Hero Board (v1.1.1): POST /b/log (Endless clears), POST /b/publish, GET /b/board, GET /b/hero, POST /b/card (v1.1.2c),
//   POST /b/duel (v1.1.3: starts a duel — the server picks the seed), POST /b/battle (v1.1.3: the skills pressed; the server fights the duel again
//   and records its own result), POST /b/report, POST /b/recover (move a hero to a new browser with its recovery code),
//   POST /b/retire (v1.1.4e: a player deleted the hero),
//   POST /b/save (v1.1.3c: a copy of the save, for players who agreed), POST /b/restore (v1.1.3c: the code alone brings the whole hero back),
//   POST /b/code (v1.1.6h: a new code for the same hero), POST /b/proof (battles to be fought again). POST /x (v1.1.6h: an error of the game in the browser).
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
const NEW_SQL = /*{{schema}}*/[], NEW_E = /*{{schema_e}}*/[], NEW_G = /*{{schema_g}}*/[], NEW_H = /*{{schema_h}}*/[], NEW_I = /*{{schema_i}}*/[], NEW_J = /*{{schema_j}}*/[], NEW_K = /*{{schema_k}}*/[];   // v1.1.6e: row 6; v1.1.6g: row 8; v1.1.6h: row 9
let made = null;
const eraReady = env => made || (made = (async () => {
  const have = new Set(((await env.DB.prepare("SELECT n FROM eras WHERE n IN (4, 6, 7, 8, 9, 10, 11, 12)").all()).results || []).map(x => x.n));
  if (!have.has(4)) await madeD(env); if (!have.has(6)) await env.DB.batch([...NEW_E.map(q => env.DB.prepare(q)), env.DB.prepare("INSERT OR IGNORE INTO eras (n, t) VALUES (6, ?)").bind(Date.now())]);
  // v1.1.6f: tickets of honest heroes that were marked as a jump only because a stage fell between two of them (see ticket): their gear is known again. Once
  if (!have.has(7)) await env.DB.batch([env.DB.prepare("UPDATE tickets SET st = NULL WHERE st = 'jump' AND hid IN (SELECT s.hid FROM sources s JOIN heroes h ON h.hid = s.hid WHERE s.bad = 0 AND s.ok > 0 AND h.status = 'ok')"), env.DB.prepare("INSERT OR IGNORE INTO eras (n, t) VALUES (7, ?)").bind(Date.now())]);
  // v1.1.6g: whoever is known now is an older hero (see fresh). Except for those the server has known from their first minute: all they had before the first ticket was the art they began
  // with. They do not stand on the board yet, so nobody there gets other rules; what they earned until now is not counted anew, so their purse begins with plenty
  if (!have.has(8)) await env.DB.batch([...NEW_G.map(q => env.DB.prepare(q)), env.DB.prepare("INSERT OR IGNORE INTO fresh (hid, t, has, w) SELECT s.hid, COALESCE(s.made, ?), 200, COALESCE((SELECT SUM(k.n) FROM tickets k WHERE k.hid = s.hid AND (k.st IS NULL OR k.st = 'jump')), 0) FROM sources s WHERE instr(COALESCE(s.old, ','), ',') = 0 AND COALESCE(s.imp, 0) = 0 AND NOT EXISTS (SELECT 1 FROM heroes h WHERE h.hid = s.hid AND h.status = 'ok')").bind(Date.now()),
    env.DB.prepare("UPDATE tickets SET st = NULL WHERE st = 'jump' AND hid IN (SELECT s.hid FROM sources s JOIN fresh f ON f.hid = s.hid WHERE s.bad = 0)"),   // marked so by mistake before v1.1.6f (row 7 mended only those on the board)
    env.DB.prepare("INSERT OR IGNORE INTO elders (hid) SELECT hid FROM (SELECT hid FROM heroes UNION SELECT hid FROM saves UNION SELECT hid FROM sources) WHERE hid NOT IN (SELECT hid FROM fresh)"), env.DB.prepare("INSERT OR IGNORE INTO eras (n, t) VALUES (8, ?)").bind(Date.now())]);
  if (!have.has(9)) await madeH(env);
  // v1.1.6i: agreements were written down only for a browser on a network not seen before, so those who agreed to a newer text at home are missing. Their answer stands in the play data
  if (!have.has(10)) await env.DB.batch([...NEW_I.map(q => env.DB.prepare(q)), env.DB.prepare("INSERT OR IGNORE INTO agreed (pid, ver, t) SELECT b.pid, b.ver, MIN(json_extract(e.value, '$.t')) FROM evb b, json_each(b.data) e WHERE b.ver >= '1.1.6g' AND json_extract(e.value, '$.k') = 'consent' GROUP BY b.pid, b.ver"),
    env.DB.prepare("INSERT OR IGNORE INTO eras (n, t) VALUES (10, ?)").bind(Date.now())]);
  // v1.1.6j: battles with the season boss that were refused only because they were long are fought again (see again). Whoever is barred now keeps the rules of then: the row in pardons
  // says so, and it holds the bar in place until the season is over, also in a browser that took such a hero with its code
  if (!have.has(11)) await env.DB.batch([...NEW_J.map(q => env.DB.prepare(q)), env.DB.prepare("INSERT OR IGNORE INTO todo (k, j) SELECT sid, NULL FROM bossruns WHERE st = 2 AND note = 'acts' AND length(acts) > 400"),
    env.DB.prepare("INSERT OR IGNORE INTO eras (n, t) VALUES (11, ?)").bind(Date.now())]);
  // v1.1.7b: one rule for everybody (Ân, 28 December). Battles recorded before the limit of 400 turns count with their first 400 as well: what they were is kept in trims, then they go
  // the way of the refused ones (see again)
  if (!have.has(12)) { const max = ENGINE.SEASON.maxActs; await env.DB.batch([...NEW_K.map(q => env.DB.prepare(q)),
    env.DB.prepare("INSERT OR IGNORE INTO trims (sid, hid, season, t, turns, dmg, sea, acts) SELECT b.sid, b.hid, h.season, ?, b.turns, b.dmg, h.sea, b.acts FROM bossruns b JOIN heroes h ON h.hid = b.hid WHERE b.st = 1 AND b.turns > ? AND b.acts IS NOT NULL AND h.season = ?").bind(Date.now(), max, SEASON),
    env.DB.prepare("INSERT OR IGNORE INTO todo (k, j) SELECT sid, NULL FROM bossruns WHERE st = 1 AND turns > ? AND acts IS NOT NULL AND card IS NOT NULL").bind(max), env.DB.prepare("INSERT OR IGNORE INTO eras (n, t) VALUES (12, ?)").bind(Date.now())]) }
  return true;
})().catch(e => { made = null; throw e }));
// v1.1.6h: tables for cases, older copies and so on (schema.sql), three indexes less, and a case for every hero punished before there were any
const madeH = async env => {
  await env.DB.batch(NEW_H.map(q => env.DB.prepare(q)));
  const old = (await env.DB.prepare(`SELECT hid, pid, season, why, upd, cl, pw, best, sea, card FROM heroes WHERE status = 'removed' AND why IN (${BARRED.map(() => "?").join(",")})`).bind(...BARRED).all()).results || [];
  await env.DB.batch([...["heroes_board", "saves_pid", "evb_rcv"].map(x => env.DB.prepare(`DROP INDEX IF EXISTS ${x}`)), env.DB.prepare(EVENTS_ALL), env.DB.prepare(STAGES),
    env.DB.prepare("UPDATE proofs SET st = 1, miss = 0, r = NULL, c = NULL, s = NULL"),   // s held a battle half done; now it is the list of tickets owed
    ...old.flatMap(x => caseRows(env, x.hid, x.pid, x.why, x.upd || Date.now(), { cl: x.cl, pw: x.pw, best: x.best, sea: x.sea }, cardOf(x.card))), env.DB.prepare("INSERT OR IGNORE INTO eras (n, t) VALUES (9, ?)").bind(Date.now())]);
};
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
const RUNS_HOUR = 40, LEFT_HOUR = 10, REFUSED_DAY = 5, ACT_MS = 10, RUN_LIFE = 8 * HOUR, SEA_PART = 250;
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
// v1.1.6h: a browser that has been punished is known by one row, and that is all it costs from then on: nothing it sends is looked at or written down (see shut in serve)
const WHY = [null, CLOCK, FORGED, LOCKED];
async function shutOf(env, d) { const x = d.$ || (d.$ = {}); if (x.clk === undefined) x.clk = await env.DB.prepare("SELECT t, lead, up, gain, bad FROM clocks WHERE pid = ?").bind(d.id).first() || null; return x.clk && x.clk.bad ? WHY[x.clk.bad] || CLOCK : null }
async function clockOf(env, d, now) {
  const ts = Array.isArray(d.ev) ? d.ev.map(e => e && e.t).filter(t => typeof t === "number" && isFinite(t)) : [];
  const own = typeof d.n === "number" && isFinite(d.n) ? d.n : ts.length ? Math.max(...ts) : null, lead = own == null ? 0 : Math.round(own - now), known = typeof d.n === "number";
  const shut = await shutOf(env, d), x = d.$.clk; if (shut) return shut; if (own == null || !known && lead < 60e3) return false;   // events may have waited for a day: only those from the future tell something
  if (!x) { if (lead > 60e3) await env.DB.prepare("INSERT OR IGNORE INTO clocks (pid, t, lead) VALUES (?, ?, ?)").bind(d.id, now, lead).run(); return false }
  const more = Math.max(0, lead) - Math.max(0, x.lead);
  if (Math.abs(more) < CLOCK_STEP) { if (x.up && now - x.t > 2 * CLOCK_STEP) await env.DB.prepare("UPDATE clocks SET t = ?, lead = ?, up = 0, gain = 0 WHERE pid = ?").bind(now, lead, d.id).run(); return false }
  const runs = more > 0 && more > (now - x.t) / 4, up = x.up + (runs ? 1 : 0), gain = x.gain + (runs ? more : 0), bad = up >= CLOCK_UPS && gain >= CLOCK_GAIN;
  await env.DB.prepare("UPDATE clocks SET t = ?, lead = ?, up = ?, gain = ? WHERE pid = ?").bind(now, lead, up, gain, d.id).run();
  return bad ? punish(env, d.hid, d, now, CLOCK, `clock ahead by ${Math.round(gain / 60e3)} minutes in ${up} steps`) : false;
}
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
// v1.1.6h — one place for every punishment, and one short record of it. What has to stay so that the same player cannot simply begin again is small: the browser (clocks.bad), a one-way
// code of the network (pardons, netbars), the hero (cases) and marks of its grown gear (marks). The heavy rows are cleared away after three days (see scheduled).
// v1.1.6j — three degrees, none of them longer than the season, and nobody's hero is ever deleted:
//   1  not explained: gear of unknown origin, a level or materials beyond what the tickets tell, a new best stage without its battle. It does not count, and that is all
//   2  wrong again and again (SOFT): battles that end differently, three tickets in a row. The hero loses what it has reached this season and is off the board for seven days (why = "pause:" and
//      until when). A second time in the season: the browser stays off until the season is over
//   3  impossible: an edited save, a level that cannot have been reached in the time, a sped-up page, gear of a punished hero. The browser and all its heroes are off until the season is
//      over; a new hero does not help. Again, in another browser of the same network: that network is barred for a week as well, for browsers that are new on it
const SOFT = [FAKED], PAUSE = 7 * 24 * HOUR;
const barred = (why, now) => typeof why === "string" && (BARRED.includes(why) || why.startsWith("pause:") && +why.slice(6) > now);
const GROWN = 9, SAME_GEAR = 3;
const gearMarks = c => (c && Array.isArray(c.eq) ? c.eq : []).filter(e => e && e.lv >= GROWN && Array.isArray(e.sub) && BEST_R.has(e.r)).map(e => hash28(JSON.stringify([e.sl, e.r, e.ms, e.set || null, e.sub])).slice(0, 20));
const caseRows = (env, hid, pid, why, now, ev, card) => [env.DB.prepare("INSERT INTO cases (hid, pid, season, why, t, ev, light) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(hid) DO UPDATE SET why = excluded.why, t = excluded.t, ev = excluded.ev, light = excluded.light WHERE cases.why LIKE 'pause:%'").bind(hid, pid, SEASON, why, now, JSON.stringify(ev).slice(0, 600), /^pause:/.test(why) ? 1 : 0),   // light = 1: nothing of a hero that comes back in a week is cleared away
  ...gearMarks(card).map(m => env.DB.prepare("INSERT OR IGNORE INTO marks (m, hid) VALUES (?, ?)").bind(m, hid))];
async function punish(env, hid0, d, now, kind, ev, card) {
  // v1.1.6g: the network remembers the first time too (n:code), for a browser is quickly emptied. The second time it is barred for a week: see netOf
  await netOf(env, d, now); const soft = SOFT.includes(kind), nets = soft ? [] : ((await env.DB.prepare("SELECT nid, t FROM nets WHERE pid = ? AND t > ?").bind(d.id, now - 7 * 24 * HOUR).all()).results || []).slice(0, 8);
  const [h] = hid0 ? [{ hid: hid0 }] : (await env.DB.prepare("SELECT hid FROM heroes WHERE pid = ? AND status = 'ok' LIMIT 1").bind(d.id).all()).results || [], hid = h && okHid(h.hid) ? h.hid : null;
  const who = soft ? ["2:" + d.id, "2:" + hid] : [d.id, ...nets.map(x => "n:" + x.nid)];
  const [[old], [x], [src]] = await ask(env, env.DB.prepare(`SELECT 1 AS y FROM pardons WHERE season = ? AND pid IN (${who.map(() => "?").join(",")}) LIMIT 1`).bind(SEASON, ...who),
    env.DB.prepare("SELECT pid, cl, pw, best, sea, card FROM heroes WHERE hid = ?").bind(hid), env.DB.prepare("SELECT k, ok, bad, note FROM sources WHERE hid = ?").bind(hid));
  const why = old ? LOCKED : soft ? "pause:" + (now + PAUSE) : kind, bad = WHY.indexOf(why); if (d.$) { d.$.fast = why; if (bad > 0) d.$.clk = { ...(d.$.clk || {}), bad } }
  const c = card || x && cardOf(x.card), mine = hid && (!x || x.pid === d.id), remember = k => env.DB.prepare("INSERT OR IGNORE INTO pardons (pid, season, t) VALUES (?, ?, ?)").bind(k, SEASON, now);
  await env.DB.batch([...(soft ? who.filter(k => k !== "2:null") : nets.map(x => "n:" + x.nid)).concat(bad > 0 ? [d.id] : []).map(remember),   // the browser too: this row holds its bar in place until the season is over
    ...(why === LOCKED ? nets.filter(x => x.t > now - 3 * 24 * HOUR).map(x => env.DB.prepare("INSERT INTO netbars (nid, t, until) VALUES (?1, ?2, ?3) ON CONFLICT(nid) DO UPDATE SET until = ?3").bind(x.nid, now, now + NET_BAR)) : []),
    ...(bad > 0 ? [env.DB.prepare("INSERT INTO clocks (pid, t, lead, bad) VALUES (?1, ?2, 0, ?3) ON CONFLICT(pid) DO UPDATE SET t = ?2, bad = ?3").bind(d.id, now, bad), env.DB.prepare("UPDATE heroes SET status = 'removed', why = ?, upd = ? WHERE pid = ? AND status != 'removed'").bind(why, now, d.id)] : []),
    // only a hero of this browser: anybody could name the hid of another. What it has reached this season goes; the numbers stay in its case, and its battles for three days (st = 4), so it can be put back
    ...(mine ? [env.DB.prepare("INSERT INTO heroes (hid, pid, season, status, why, created, upd) VALUES (?, ?, ?, 'removed', ?, ?, ?) ON CONFLICT(hid) DO UPDATE SET status = 'removed', why = excluded.why, upd = excluded.upd, best = 0, sea = 0").bind(hid, d.id, SEASON, why, now, now),
      env.DB.prepare("UPDATE bossruns SET st = 4 WHERE hid = ? AND st = 1").bind(hid), env.DB.prepare("UPDATE heads SET hi = 0, hiat = NULL, good = NULL WHERE hid = ?").bind(hid), env.DB.prepare("UPDATE sources SET bad = 0 WHERE hid = ?").bind(hid),
      ...caseRows(env, hid, d.id, why, now, { found: String(ev || kind).slice(0, 200), cl: c && c.cl, ml: c && c.ml, pw: x && x.pw, best: x && x.best, sea: x && x.sea, tickets: src && src.k, ok: src && src.ok, bad: src && src.bad, note: src && src.note }, soft && !old ? null : c)] : [])]);
  list = null; return why }
const barForged = (env, hid, d, now, card, ev) => punish(env, hid, d, now, FORGED, ev || (() => { try { return "impossible number: " + ENGINE.cardForged(card) } catch { return "card" } })(), card);
// the grown gear of a punished hero on another one: no two heroes ever get three pieces alike in every line, so this save was made from that one. Only for heroes made since v1.1.6g:
// before that a file could be passed on in good faith
async function carried(env, hid, c) {
  const m = gearMarks(c); if (m.length < SAME_GEAR) return null;
  const x = await env.DB.prepare(`SELECT hid, COUNT(*) AS n FROM marks WHERE m IN (${m.map(() => "?").join(",")}) AND hid != ? GROUP BY hid HAVING n >= ${SAME_GEAR} LIMIT 1`).bind(...m, hid).first(); return x ? x.hid : null }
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
        status = CASE WHEN heroes.status = 'removed' AND heroes.why != 'replaced' AND heroes.why NOT LIKE 'pause:%' THEN 'removed' ELSE excluded.status END, why = excluded.why, head = excluded.head, imp = excluded.imp, pub = excluded.pub, upd = excluded.upd, nxt = excluded.nxt`)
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
// v1.1.6i — every midnight (Vietnam) the server looks at the heroes on the board by itself. Each one is held against the tables of the game. One with a mark is watched from its first
// midnight on: when a day later nothing speaks against it and enough of its battles since then have ended as told, the mark goes. What it wore then is remembered (gi), so the same
// gear does not bring the mark back. Heroes of today with gear of unknown origin do not get this far (fresh): their battles do not count until they wear something else
const WATCH = 23 * HOUR, PROVEN = 5, NIGHT = 40;
async function nightCheck(env, now) {
  const L = (await env.DB.prepare(`SELECT h.hid, h.pid, h.why, h.card, h.upd, c.t, c.n, c.done, COALESCE(s.ok, 0) + (SELECT COUNT(*) FROM bossruns b WHERE b.hid = h.hid AND b.st = 1) AS ok, COALESCE(s.bad, 0) AS bad, s.k, f.hid AS fresh,
    COALESCE(p.st, 1) AS st, COALESCE(p.miss, 0) AS miss, COALESCE((SELECT k.bad FROM clocks k WHERE k.pid = h.pid), 0) AS fast, (SELECT 1 FROM cases x WHERE x.hid = h.hid) AS caught, (SELECT b.card FROM bossruns b WHERE b.hid = h.hid AND b.st = 1 AND b.acts IS NOT NULL ORDER BY b.dmg DESC LIMIT 1) AS bc
    FROM heroes h LEFT JOIN checks c ON c.hid = h.hid LEFT JOIN sources s ON s.hid = h.hid LEFT JOIN fresh f ON f.hid = h.hid LEFT JOIN proofs p ON p.hid = h.hid
    WHERE h.season = ? AND h.status = 'ok' AND (h.why IS NOT NULL OR h.upd > ?) ORDER BY h.why IS NULL, COALESCE(c.t, 0) LIMIT ${NIGHT}`).bind(SEASON, now - 25 * HOUR).all()).results || [], out = [];
  for (const x of L) {
    const cards = [cardOf(x.card), cardOf(x.bc)].filter(Boolean), odd = !cards.length || cards.some(c => verdict(c));
    if (odd) { if (cards.length && x.why !== FAILED) out.push(env.DB.prepare("UPDATE heroes SET why = ? WHERE hid = ?").bind(FAILED, x.hid)); if (x.t) out.push(env.DB.prepare("DELETE FROM checks WHERE hid = ?").bind(x.hid)); continue }
    if (!x.why) continue;
    const clean = !x.bad && x.st !== 2 && !x.miss && !x.fast && !x.caught && !(x.fresh && x.why === SOURCE);
    if (!clean) { if (x.t) out.push(env.DB.prepare("DELETE FROM checks WHERE hid = ?").bind(x.hid)); continue }   // the day begins again
    if (!x.t || x.done) out.push(env.DB.prepare("INSERT INTO checks (hid, t, n, done) VALUES (?1, ?2, ?3, 0) ON CONFLICT(hid) DO UPDATE SET t = ?2, n = ?3, done = 0").bind(x.hid, now, x.ok));
    else if (now - x.t >= WATCH && x.ok - x.n >= PROVEN) out.push(env.DB.prepare("UPDATE heroes SET why = NULL, reports = 0 WHERE hid = ? AND why IS ?").bind(x.hid, x.why), env.DB.prepare("UPDATE checks SET done = ?, gi = ? WHERE hid = ?").bind(now, addFps(null, cards.map(c => cardFps(c).join(","))), x.hid));
  }
  if (out.length) { await env.DB.batch(out); list = null }
  return out.length;
}
// a mark that was taken away stays away as long as the hero wears nothing else
const vouched = async (env, hid, c) => { const x = await env.DB.prepare("SELECT gi FROM checks WHERE hid = ? AND done > 0").bind(hid).first(); return !!x && !unseen(c, fpSet(x)) };
const verdict = c => { try { return cardProblem(c) || ENGINE.cardDoubt(c) ? FAILED : null } catch { return FAILED } };
const cardOf = t => { try { return JSON.parse(t || "null") } catch { return null } };
// rows of heroes as they are read: those still marked are checked and the answer is written down once
async function settle(env, rows) {
  const old = rows.filter(x => x && (x.why === IMPORTED || !x.why && !x.ck && x.best < BOARD_FROM)); if (!old.length) return rows;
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
const COLS = "(SELECT k.done FROM checks k WHERE k.hid = h.hid) AS ck, h.hid, h.name, h.code, h.elem, h.art, h.cl, h.best, h.pw, h.sea, h.card, h.status, h.why, h.upd, (SELECT b.card FROM bossruns b WHERE b.hid = h.hid AND b.st = 1 AND b.acts IS NOT NULL ORDER BY b.dmg DESC LIMIT 1) AS bc";
const asFought = x => { const c = x && x.sea > 0 && cardOf(x.bc); if (x) { delete x.bc; delete x.ck } if (!c) return x; try { const p = ENGINE.pvpPower(ENGINE.heroFromCard(c)) | 0, av = (cardOf(x.card) || {}).av; return { ...x, card: JSON.stringify({ ...c, av: av || c.av }), elem: c.elem, art: c.art.s, cl: c.cl, pw: p } } catch { return x } };
// v1.1.6j: battles that a mistake of the server had refused (table todo) are fought again here, a part every time a new list is made, and recorded as they would have been then
let rested = false;
async function again(env) {
  if (rested) return; const x = await env.DB.prepare("SELECT t.k, t.j, b.hid, b.card, b.seed, b.acts, b.t, b.st, b.turns, h.sea, h.status FROM todo t LEFT JOIN bossruns b ON b.sid = t.k LEFT JOIN heroes h ON h.hid = b.hid AND h.season = ? ORDER BY b.st LIMIT 1").bind(SEASON).first(); if (!x) { rested = true; return }
  const gone = env.DB.prepare("DELETE FROM todo WHERE k = ?").bind(x.k); const a = ENGINE.seasonCut(x.acts), was = x.j ? JSON.parse(x.j) : null, trim = x.st === 1 && x.turns > ENGINE.SEASON.maxActs; if (x.st !== 2 && !trim || !x.card || !a || !ENGINE.SEASON_ACTS.test(a) || x.status !== "ok") return void await gone.run();
  const o = was && was.at <= a.length ? was : ENGINE.seasonOpen({ card: JSON.parse(x.card), seed: x.seed }), r = o.s ? ENGINE.seasonPart(o, a, SEA_PART) : { done: 1 };
  if (!r.done) return void await env.DB.prepare("UPDATE todo SET j = ? WHERE k = ?").bind(ENGINE.seasonPack(r), x.k).run();
  // v1.1.7b: a battle on record is worth its first 400 turns; the hero keeps the best of what it did within them
  if (trim) return void await env.DB.batch([gone, ...(r.ok ? [env.DB.prepare("UPDATE bossruns SET dmg = ?, turns = ?, acts = ? WHERE sid = ? AND st = 1").bind(r.res.dmg, r.res.turns, a, x.k),
    env.DB.prepare("UPDATE heroes SET sea = (SELECT MAX(dmg) FROM bossruns WHERE hid = ?1 AND st = 1 AND turns <= ?2), seat = ?3 WHERE hid = ?1 AND season = ?4").bind(x.hid, ENGINE.SEASON.maxActs, x.t, SEASON)] : [])]);
  const top = r.ok && r.res.dmg > (x.sea || 0);
  await env.DB.batch([gone, ...(top ? [env.DB.prepare("UPDATE bossruns SET card = NULL, acts = NULL WHERE hid = ? AND st = 1 AND acts IS NOT NULL").bind(x.hid), env.DB.prepare("UPDATE bossruns SET st = 1, dmg = ?, turns = ?, acts = ?, note = NULL WHERE sid = ? AND st = 2").bind(r.res.dmg, r.res.turns, a, x.k),
    env.DB.prepare("UPDATE heroes SET sea = ?, seat = ? WHERE hid = ? AND season = ? AND status = 'ok' AND COALESCE(sea, 0) < ?").bind(r.res.dmg, x.t, x.hid, SEASON, r.res.dmg)] : [])]);
}
async function boardList(env) {
  const m = Math.floor(Date.now() / MINUTE); if (list && list.m === m) return list.j;
  try {
    const of = "SELECT j FROM boards WHERE season = ? AND m = ?", x = await env.DB.prepare(of).bind(SEASON, m).first(); let j = x && JSON.parse(x.j);
    if (!j) {
      await again(env).catch(e => console.error(e));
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
const WAVE_MS = 250, SLACK = 5 * 60e3, REPLAY_ACTS = 45, PROOF_ACTS = 120, BAD_MAX = 3, MISS_MAX = 5, TICKETS_HOUR = 120;   // the most any player has come to in an hour is 59
let vault = null;
const vaultKey = async env => vault = vault || (await env.DB.prepare("SELECT v FROM vault WHERE k = 'ticket'").first()).v;
const seedFor = async (env, hid, k) => (await sha256(`${await vaultKey(env)}:${hid}:${k}`)).slice(0, 16);
// v1.1.6g: two numbers that go with every ticket and come back with it. Nothing reads them in between
const rateFor = async (env, hid, k) => { const h = await sha256(`${await vaultKey(env)}:rate:${hid}:${k}`), n = i => 1 + (parseInt(h.slice(i, i + 6), 16) % 121 - 40) / 1000; return { drop: n(0), rare: n(6) } };
const okKeys = a => Array.isArray(a) ? a.filter(x => typeof x === "string" && /^[0-9a-z]{1,8}$/.test(x)).slice(0, 900) : [];
async function ticket(env, d, now) {
  const hid = d.hid; if (!okHid(hid)) return { ok: 0, error: "input" };
  const [[src], [h], [sv], [pf]] = await ask(env, env.DB.prepare(SRC_ROW).bind(hid), env.DB.prepare("SELECT pid, status, why FROM heroes WHERE hid = ?").bind(hid), env.DB.prepare("SELECT pid FROM saves WHERE hid = ?").bind(hid), env.DB.prepare("SELECT miss, s FROM proofs WHERE hid = ?").bind(hid));
  const own = sv || h || src; if (own && own.pid !== d.id) return { ok: 0, error: "owner" };
  if (h && h.status === "removed" && barred(h.why, now)) return { ok: 0, error: h.why };
  const give = async (k, more) => ({ ok: 1, k, s: await seedFor(env, hid, k), rate: await rateFor(env, hid, k), ...more });
  if (!src) {   // first time: what the hero owns now is written down once. Nothing without a ticket is taken as known after this
    await env.DB.prepare("INSERT OR IGNORE INTO sources (hid, pid, k, t, far, old, imp, made) VALUES (?, ?, 1, ?, ?, ?, ?, ?)").bind(hid, d.id, now, num(d.best, 0, 1e5) ? d.best | 0 : 0, okKeys(d.old).join(","), d.imp ? 1 : 0, now).run();
    await env.DB.prepare("INSERT OR IGNORE INTO fresh (hid, t) SELECT ?1, ?2 WHERE NOT EXISTS (SELECT 1 FROM elders WHERE hid = ?1)").bind(hid, now).run();
    return give(1, { first: 1 });
  }
  if (forged(...(Array.isArray(d.cs) ? d.cs.slice(0, 16) : []).map(x => cardOf(x && x.i)))) return { ok: 0, error: await barForged(env, hid, d, now, d.cs.map(x => cardOf(x && x.i)).find(c => forged(c))) };
  if (d.rate !== undefined && Number.isInteger(d.k)) { const a = d.rate || {}, b = await rateFor(env, hid, d.k); if (a.drop !== b.drop || a.rare !== b.rare) return { ok: 0, error: await barForged(env, hid, d, now, null, "ticket changed") } }
  const log = d.k ? ENGINE.readLog(d.log) : null, next = src.k + 1;
  // v1.1.6g: a rest of an earlier ticket (told without tv) may come later than that: the answer to the parcel that told it was lost, and the ticket after it was in the same parcel.
  // It was taken for an older copy of the hero; the open ticket was closed over its head and what had dropped on it was of unknown origin
  const rest = d.tv === undefined && Number.isInteger(d.k) && d.k > 0 && d.k < src.k - 1;
  // an older copy of the hero, or one without its ticket
  // v1.1.6j: it goes on with the ticket that is open. Nothing has been told of that one, so nothing is drawn twice; and leaving a ticket for a better one leads nowhere, it is the same again
  if (!rest && (!Number.isInteger(d.k) || d.k > src.k || d.k < src.k - 1) || d.k === src.k && log && !log.n) { if (src.pid !== d.id) await env.DB.prepare("UPDATE sources SET pid = ? WHERE hid = ?").bind(d.id, hid).run(); return give(src.k) }
  if (d.k === src.k && src.k > TICKETS_HOUR) { const x = await env.DB.prepare("SELECT t FROM tickets WHERE hid = ? AND k = ?").bind(hid, src.k - TICKETS_HOUR).first(); if (x && x.t > now - HOUR) return { ok: 0, error: "rate", wait: 10 * 60e3 } }
  // how far a log leads from the stage known before; jump: it names a stage that had not been reached
  const walk = (l, from) => { let far = from, jump = false; for (const e of l ? l.list : []) if (e.b && e.b.mode === "endless") { if (e.b.stage > far + 1) { jump = true; far = e.b.stage - 1 } if (e.w + e.c > ENGINE.stageWaves("endless", e.b.stage)) far = Math.max(far, e.b.stage) } return { far, jump } };
  if (rest || d.k === src.k - 1) {   // the answer was lost, or something was won with it after it had been told
    const [[x]] = await ask(env, env.DB.prepare("SELECT log, n, st FROM tickets WHERE hid = ? AND k = ?").bind(hid, d.k)), was = x && ENGINE.readLog(JSON.parse(x.log));
    if (x && !x.st && log && log.n > x.n && samePart(was, log) && (log.n - x.n) * WAVE_MS <= now - src.t + SLACK) {
      // v1.1.6f: the stage that fell between two tickets counts as reached too. It was forgotten, so the next ticket of an honest hero was marked as a jump
      const w = walk(log, src.far || 0); await env.DB.batch([env.DB.prepare("UPDATE tickets SET log = ?, n = ? WHERE hid = ? AND k = ?").bind(JSON.stringify(d.log), log.n, hid, d.k), ...(!w.jump && w.far > (src.far || 0) ? [env.DB.prepare("UPDATE sources SET far = MAX(far, ?) WHERE hid = ?").bind(w.far, hid)] : []), ...purse(env, hid, src, d.k, log, was)]);
    }
    // the list of battles was in the answer that got lost: the same parcel gets it again
    return give(src.k, { done: d.k, n: log ? log.n : 0, ...(rest || !x || x.st === "battle" || !Array.isArray(d.bs) ? null : { prove: (await battles(env, hid, d.k, was, d, src, now)).prove }) });
  }
  // what is told must be possible: enough time for so many waves, no stage that was not reached, and the battles end the way they are told when they are fought again
  let st = !log ? "form" : log.n * WAVE_MS > now - src.t + SLACK ? "fast" : null, ok = 0, bad0 = null; const way = walk(log, src.far || 0), far = way.far; if (way.jump) st = st || "jump";
  let own2 = null, prove = null, clean = false;   // own2 "skills": the game itself says that its skills are not those of the card
  // the receipts for earlier tickets. owed: tickets whose battles have not all been handed in; a whole ticket also pays for one that got lost for good
  const owed0 = pf && pf.s ? String(pf.s).split(",").map(Number) : [], got = new Set(); let owed = owed0;
  for (const o of Array.isArray(d.done) ? d.done.slice(0, 8) : []) if (o && Number.isInteger(o.k) && (o.k === src.k - 1 || owed0.includes(o.k)) && Array.isArray(o.l) && o.l.length <= 30 && Array.isArray(o.r) && o.own === await sign(env, "own", hid, o.k, o.l.join())
    && (await Promise.all(o.l.map(async (i, n) => o.r[n] === await sign(env, "ok", hid, o.k, i)))).every(Boolean)) { got.add(o.k); ok += o.l.length; if (o.k === src.k - 1 && o.l.length) clean = true }
  // a tab of v1.1.6g knows nothing of receipts. For a day after the change nothing is held against it
  if (src.k > 1 && (Array.isArray(d.done) || !await newDay(env, now))) owed = (got.has(src.k - 1) ? owed0.filter(k => !got.has(k)).slice(1) : [...owed0.filter(k => !got.has(k)), src.k - 1]).slice(-MISS_MAX - 1);
  if (!st || st === "jump") {
    const e = d.tv === ENGINE.ticketVer() && Array.isArray(d.bs) ? await battles(env, hid, src.k, log, d, src, now, true) : { prove: await owes(env, hid, src.k, [], null) };
    prove = e.prove; if (e.bad) { st = "battle"; bad0 = e.bad } else if (e.ok) { ok++; if (!prove || !prove.l.length) clean = true }
    if (owed.length >= MISS_MAX) st = st || "unproven";   // time after time: what these tickets gave does not count as known
  }
  if ((!st || st === "jump") && !ok && Array.isArray(d.bs) && d.bs.some(b => b && b.x === 2)) own2 = "skills";
  // v1.1.6g: what a hero of today wins while it wears a piece of unknown origin does not count as known either, or edited gear would be exchanged for real gear in an hour
  if (!st && src.fresh && (!ruled(d.tv) || d.tv === ENGINE.ticketVer() && log.list.some(e => e.b) && !(Array.isArray(d.cs) && d.cs.some(x => x && cardOf(x.i))) && !await firstDay(env, now))) st = "form";   // the game names a build for every wave it won
  // all a hero has won since its first ticket cannot have taken less time than has passed. A script that plays without the page is no faster than a player this way
  const busy = src.fresh && log ? Math.max(ENGINE.trophies(log).w * 300, (Array.isArray(d.bs) ? d.bs : []).reduce((n, b) => n + (b && typeof b.a === "string" ? b.a.length * ACT_MS : 0), 0)) : 0;
  if (!st && busy && (src.busy || 0) + busy > now - src.since + 10 * 60e3) st = "rush";
  let odd = null; if (!st && src.fresh) { odd = await worn(env, hid, (Array.isArray(d.cs) ? d.cs : []).map(x => x && { c: cardOf(x.i), s: x.s }), { k: src.k, log, v: String(d.tv || ""), c: {} }, now); if (odd) st = SOURCE }
  const paid = purse(env, hid, src, src.k, log, null, st, st === "rush" ? 0 : busy);
  // three in a row take the hero off the board. A whole ticket that came out right clears the count: one odd report is no proof of anything
  const bad = st === "battle" || st === "fast" ? (src.bad || 0) + 1 : clean ? 0 : src.bad || 0;
  await env.DB.batch([env.DB.prepare("INSERT OR IGNORE INTO tickets (hid, k, t, n, log, st, v) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(hid, src.k, now, log ? log.n : 0, JSON.stringify(log ? d.log : []), st, String(d.tv || "").slice(0, 20)),
    env.DB.prepare(`UPDATE sources SET k = ?1, t = ?2, ${src.pid === d.id ? "" : "pid = ?8, "}far = ?3, ok = ok + ?4, bad = ?5, note = COALESCE(?6, note) WHERE hid = ?7 AND k = ?1 - 1`).bind(next, now, far, ok, bad, bad0 || st || own2, hid, ...(src.pid === d.id ? [] : [d.id])), ...paid,
    ...(owed.join() !== owed0.join() ? [env.DB.prepare("INSERT INTO proofs (hid, k, t, st, miss, s) VALUES (?, ?, ?, 1, ?, ?) ON CONFLICT(hid) DO UPDATE SET miss = excluded.miss, s = excluded.s").bind(hid, src.k, now, owed.length, owed.join())] : [])]);
  if (bad >= BAD_MAX) return { ok: 0, error: await punish(env, hid, d, now, FAKED, bad0 || st) };
  const net = src.fresh ? (await netOf(env, d, now)).bar : 0;
  return give(next, { ...(src.fresh ? { net } : null), done: src.k, n: log ? log.n : 0, st: st ? "no" : null, ...(src.fresh ? odd ? { odd } : st ? null : { odd: 0 } : null), ...(prove ? { prove } : null) });
}
// v1.1.6h: every battle of a ticket is fought again, not one of them. A short one at once, chosen by chance, so something is checked even if the game never comes back. For the others the
// game gets a signed list; it hands each battle in at /b/proof and gets a signed receipt, which it shows with the next ticket. Nothing of this is written down as long as all is well: an
// honest hero costs no row at all. Whoever leaves battles out, or does not hand them in, owes that ticket (proofs.s); five owed tickets and nothing counts any more
async function battles(env, hid, k, log, d, src, now, look) {
  const all = d.bs.slice(-30).filter(b => b && typeof b === "object"), can = all.filter(b => !b.x && typeof b.a === "string" && b.a.length <= 3000), cards = new Map();
  for (const x of Array.isArray(d.cs) ? d.cs : []) if (x && !cards.has(x.h)) { const c = cardOf(x.i); cards.set(x.h, c && !cardProblem({ ...c, name: "", code: "0000" }) ? { c, i: x.i } : null) }
  // v1.1.6f: every card must be lawful, and every battle has its place in the log
  const at = b => log.list.find(e => e.b && b.n0 >= e.n && b.n0 < e.n + e.c * e.x), key = b => ENGINE.readKey(String(b.k || "")), fits = b => { const e = at(b), q = key(b); return !!cards.get(b.c) && !!q && !!e && JSON.stringify(e.b) === JSON.stringify(q) && ownLevel(b, cards.get(b.c).c) };
  if (!can.every(fits)) return { bad: "a battle without its place or its card" };
  const short = can.filter(b => b.a.length <= REPLAY_ACTS), one = look && short.length ? short[rand(short.length)] : null, e = one && await proofRun(env, hid, k, one, cards.get(one.c).c, null, REPLAY_ACTS + 1);
  if (e && !e.ok) return { bad: `battle ${one.k}: ${e.why || "end"} at ${e.at} of ${one.a.length}` };
  // how many were won from the first wave to the last, and are they all told? A change of gear in the middle (x: 1) happens now and then, not every time. x: 2: an older hero, whose skills
  // carry numbers of older tables
  const n = Math.min(30, log.list.reduce((n, e) => n + (e.b && e.w === 1 && e.c >= ENGINE.stageWaves(e.b.mode, e.b.stage) ? e.x : 0), 0)), told = all.length >= n && (n - can.length <= Math.max(2, n / 4) || !src.fresh && all.some(b => b.x === 2));
  let due = can.filter(b => b !== one);
  if (due.length > 1 && await loadOf(env, now) > 0 && !(list && list.j.top || []).some(x => x.hid === hid)) {   // a busy day: one by chance, and the one that reached the highest new stage
    const hi = Math.max(0, ...due.map(b => key(b).mode === "endless" ? key(b).stage : 0)), any = due[rand(due.length)]; due = due.filter(b => b === any || hi > (src.far || 0) && key(b).mode === "endless" && key(b).stage === hi) }
  return { ok: e ? 1 : 0, prove: told ? await owes(env, hid, k, due, cards) : null };
}
// v1.1.6j: the level and the proficiency a battle was fought with are those of its card, for the battle is fought again with them
const ownLevel = (b, c) => Array.isArray(b.l) && b.l[0] === (c.cl || 1) && b.l[2] === (c.ml || 0);
const owes = async (env, hid, k, due, cards) => ({ k, own: await sign(env, "own", hid, k, due.map(b => b.i).join()), l: await Promise.all(due.map(async b => [b.i, await sign(env, "due", hid, k, battleOf(b, cards.get(b.c).i))])) });
// what the server signs it knows again without having written it down
const sign = async (env, ...a) => (await sha256(`${await vaultKey(env)}:sign:${a.join(":")}`)).slice(0, 20);
const battleOf = (b, card) => hash28(JSON.stringify([b.i, b.n0, b.k, b.l, b.a, b.f || 0, card]));
const rand = n => crypto.getRandomValues(new Uint32Array(1))[0] % Math.max(1, n);
// a battle of ticket k, fought again from its start or from where the last step stood (s), for at most n skills
async function proofRun(env, hid, k, b, c, s, n) {
  try { let o = s ? ENGINE.replayOpenPack(s) : ENGINE.replayOpen(await seedFor(env, hid, k), b, c); if (!s && !o.s) return { done: 1, ok: false, at: 0, why: o.why };
    const from = o.at; o = ENGINE.replayPart(o, b.a, n); return { done: !!o.done, ok: !!o.ok, at: o.at, why: o.why, used: o.at - from, s: o.done ? null : ENGINE.replayPack(o) } } catch (e) { console.error(e); return { done: 1, ok: false, at: 0, why: "error" } } }
// POST /b/proof: battles of a ticket, handed in one after the other: k, l: [{b, c, s: signature}] and, for a long battle that was begun, p: {s: where it stands, g: signature}.
// The signatures say that these are the battles of the ticket and that the state is the one from here, so the database is asked for nothing. Only a battle that ends differently is
// written down: its ticket does not count, and the third such ticket in a row takes the hero off
async function proofGo(env, d, now) {
  const hid = d.hid; if (!okHid(hid)) return { ok: 0, error: "input" }; if (!Array.isArray(d.l)) return { ok: 1, more: 0 };   // a tab from before v1.1.6h
  if (d.best === 1) return bestGo(env, d, hid);
  const r = []; let left = PROOF_ACTS, p = null;
  for (const [n, x] of d.l.slice(0, 30).entries()) {
    if (left <= 0) break; const b = x && x.b; if (!b || typeof b !== "object" || typeof x.c !== "string" || typeof b.a !== "string" || x.s !== await sign(env, "due", hid, d.k, battleOf(b, x.c))) return { ok: 0, error: "input" };
    let from = null; if (n === 0 && d.p) { if (typeof d.p.s !== "string" || d.p.g !== await sign(env, "at", hid, d.k, b.i, hash28(d.p.s))) return { ok: 0, error: "input" }; from = d.p.s }
    const e = await proofRun(env, hid, d.k, b, cardOf(x.c), from, Math.max(left, 20)); left -= e.used || 0;
    if (!e.done) { p = { s: e.s, g: await sign(env, "at", hid, d.k, b.i, hash28(e.s)) }; break }
    if (e.ok) { r.push([b.i, await sign(env, "ok", hid, d.k, b.i)]); continue }
    // not as told. Once for a ticket, whatever is handed in again
    const note = `battle ${b.k}: ${e.why || "end"} at ${e.at} of ${b.a.length}`, [, [src]] = await ask(env, env.DB.prepare("UPDATE sources SET bad = bad + 1, note = ?1 WHERE hid = ?2 AND EXISTS (SELECT 1 FROM tickets WHERE hid = ?2 AND k = ?3 AND st IS NOT 'battle')").bind(note, hid, d.k | 0),
      env.DB.prepare("SELECT pid, bad FROM sources WHERE hid = ?").bind(hid), env.DB.prepare("UPDATE tickets SET st = 'battle' WHERE hid = ? AND k = ?").bind(hid, d.k | 0),
      env.DB.prepare("INSERT INTO proofs (hid, k, t, st, r, c) VALUES (?, ?, ?, 2, ?, ?) ON CONFLICT(hid) DO UPDATE SET k = excluded.k, t = excluded.t, st = 2, r = excluded.r, c = excluded.c").bind(hid, d.k | 0, now, JSON.stringify(b), x.c));   // kept to be looked at
    if (src && src.pid === d.id && src.bad >= BAD_MAX) return { ok: 0, error: await punish(env, hid, d, now, FAKED, note) };
    return { ok: 1, r, bad: 1 };
  }
  return { ok: 1, r, ...(p ? { p } : null) };
}
// v1.1.6j — a new best stage needs its battle. The game hands in the battle that won it (d.l[0]: b, c, as with the others), in parts when it is long, and gets a receipt for hero, stage and
// gear, which goes along with the clear (rp in /b/log). It needs no signature beforehand: the dice are those of the ticket, so whatever ends as told here was won
const bestSign = (env, hid, st, c) => sign(env, "best", SEASON, hid, st, cardFps(c).join(","));
async function bestGo(env, d, hid) {
  const x = d.l[0] || {}, b = x.b, c = typeof x.c === "string" && x.c.length < 6000 ? cardOf(x.c) : null, q = b && typeof b === "object" && ENGINE.readKey(String(b.k || ""));
  if (!q || q.mode !== "endless" || !c || !Number.isInteger(d.k) || d.k < 1 || typeof b.a !== "string" || cardProblem({ ...c, name: "", code: "0000" }) || !ownLevel(b, c)) return { ok: 0, error: "input" };
  if (!d.p && grownBy(await env.DB.prepare(SRC_ROW).bind(hid).first(), c)) return { ok: 1, bad: 1 };
  const id = battleOf(b, x.c); let from = null; if (d.p) { if (typeof d.p.s !== "string" || d.p.g !== await sign(env, "at", hid, d.k, id, hash28(d.p.s))) return { ok: 0, error: "input" }; from = d.p.s }
  const e = await proofRun(env, hid, d.k, b, c, from, PROOF_ACTS);
  if (!e.done) return { ok: 1, p: { s: e.s, g: await sign(env, "at", hid, d.k, id, hash28(e.s)) } };
  return e.ok ? { ok: 1, st: q.stage, g: await bestSign(env, hid, q.stage, c) } : { ok: 1, bad: 1 };
}
// v1.1.6h — how full the day is. The free plan ends at 100,000 rows written and 100,000 calls a day, counted from 00:00 UTC. Every copy of the Worker adds up what it does and writes it down
// in steps (metered). loadOf: 0 = at ease, 1 = busy: the day would use more than 70% of either at this pace, or has used 80% already, 2 = nearly over (90%): the games send half as often
const FULL = 1e5, DAY = 24 * HOUR; let count = { w: 0, c: 0 }, level = null;
const metered = env => { const add = r => { count.w += r && r.meta && (r.meta.rows_written ?? 0) || 0; return r }, of = s => ({ _s: s, bind: (...a) => of(s.bind(...a)), first: () => s.first(), all: () => s.all(), run: async () => add(await s.run()) });
  return { ...env, DB: { prepare: q => of(env.DB.prepare(q)), batch: async l => { const r = await env.DB.batch(l.map(x => x._s)); r.forEach(add); return r } } } };
// v1.1.6i: a copy of the Worker that is hardly asked goes to sleep before it has 60 calls to tell, and a quiet day read 0. So while the day is far from full it tells in small steps
async function tell(env, now) { const few = !level || Math.max(level.w, level.c) < FULL * .2; if (count.w < (few ? 15 : 150) && count.c < (few ? 6 : 60)) return; const { w, c } = count; count = { w: 0, c: 0 };
  await env.DB.prepare("INSERT INTO gauge (day, w, c) VALUES (?1, ?2, ?3) ON CONFLICT(day) DO UPDATE SET w = w + ?2, c = c + ?3").bind(Math.floor(now / DAY), w + 1, c).run().catch(() => { count.w += w; count.c += c }) }
async function gaugeOf(env, now) { const x = await env.DB.prepare("SELECT w, c FROM gauge WHERE day = ?").bind(Math.floor(now / DAY)).first().catch(() => null) || { w: 0, c: 0 }, used = Math.max(x.w, x.c) / FULL, soFar = Math.max(.15, now % DAY / DAY);
  return { w: x.w, c: x.c, v: used >= .9 ? 2 : used >= .8 || used / soFar > .7 && used > .1 ? 1 : 0 } }
async function loadOf(env, now) { if (!level || now - level.t > 5 * 60e3 || now < level.t) level = { t: now, ...await gaugeOf(env, now) }; return level.v }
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
const OLD_RULES = ["1.1.5b/1"], ruled = v => v === ENGINE.ticketVer() || OLD_RULES.length > 0 && (v === "mix" || OLD_RULES.includes(v));
const BEST_R = new Set(["epic", "legend", "mythic"]), SRC_ROW = "SELECT s.pid, s.k, s.t, s.far, s.bad, f.hid AS fresh, f.t AS since, f.busy, f.has, f.ms, f.w, f.over FROM sources s LEFT JOIN fresh f ON f.hid = s.hid WHERE s.hid = ?";
function purse(env, hid, src, k, log, was, st, busy = 0) {
  if (!src.fresh || !log || ["form", "fast", "battle", "unproven", "rush"].includes(st)) return src.fresh && busy ? [env.DB.prepare("UPDATE fresh SET busy = busy + ? WHERE hid = ?").bind(busy, hid)] : [];
  const a = ENGINE.trophies(log, src.ms || 0), b = was ? ENGINE.trophies(was, src.ms || 0) : { got: 0, spent: 0, w: 0 }, has = (src.has || 0) + (st ? 0 : a.got - b.got) - (a.spent - b.spent);
  return [env.DB.prepare("UPDATE fresh SET has = ?, ms = ?, w = w + ?, over = CASE WHEN ? THEN COALESCE(over || ',', '') || ? ELSE over END, busy = busy + ? WHERE hid = ?").bind(Math.max(0, has), Math.max(src.ms || 0, a.ms), a.w - b.w, has < 0 ? 1 : 0, String(k), busy, hid)];
}
const newDay = async (env, t) => { const e = await env.DB.prepare("SELECT t FROM eras WHERE n = 9").first(); return !!e && t - e.t < 24 * HOUR };
const lateTab = async (env, t) => { const e = await env.DB.prepare("SELECT t FROM eras WHERE n = 11").first(); return !!e && t - e.t < 24 * HOUR };
const firstDay = async (env, t) => { const e = await env.DB.prepare("SELECT t FROM eras WHERE n = 8").first(); return !!e && t - e.t < 24 * HOUR };
// what of these builds is of unknown origin? null = nothing. A game from before v1.1.6g tells no origins: for one day such tabs may still be open
async function worn(env, hid, builds, now, t) {
  const all = builds.filter(x => x && x.c).slice(-12), odd = new Set(); if (all.some(x => !Array.isArray(x.s)) && await firstDay(env, t)) return null;
  for (const x of all) { const r = await strangers(env, hid, x.c, x.s, now); (r ? r.hard : []).forEach(k => odd.add(k)) }
  return odd.size ? [...odd] : null;
}
// the level of a hero of today, held against the waves its own tickets tell. Until v1.1.6g the number of foes was taken from the save itself
// v1.1.6j: and what went into its gear and art (spentDoubt)
const grownBy = (x, c, src) => { try { return !!(x && x.fresh && c && (ENGINE.progressDoubt({ cl: c.cl, ml: c.ml, k: x.w || 0, s: x.w || 0, b: Math.min(x.far || 0, x.w || 0) }) || ENGINE.spentDoubt(c, src, x.w || 0))) } catch { return false } };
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
const NET_BAR = 7 * 24 * HOUR, BACK = 7 * 24 * HOUR;
const netCode = async (env, ip) => (await sha256(`${await vaultKey(env)}:net:${ip.includes(":") ? ip.toLowerCase().split("::")[0].split(":").slice(0, 4).join(":") : ip}`)).slice(0, 20);
async function netOf(env, d, now) { const x = d.$ || (d.$ = {}); return x.net ??= await netLook(env, d, now, x.ip) }
async function netLook(env, d, now, ip) {
  const own = env.DB.prepare("SELECT MAX(bar) AS bar FROM nets WHERE pid = ?").bind(d.id);
  if (d.nt !== 1 || !ip) { const m = await own.first(); return { bar: m && m.bar > now ? m.bar : 0 } }
  const nid = await netCode(env, ip), ver = String(d.v || "").slice(0, 16), [[me], [b], [m], [told]] = await ask(env, env.DB.prepare("SELECT t FROM nets WHERE nid = ? AND pid = ?").bind(nid, d.id), env.DB.prepare("SELECT t, until FROM netbars WHERE nid = ? AND until > ?").bind(nid, now), own, env.DB.prepare("SELECT 1 FROM agreed WHERE pid = ? AND ver = ?").bind(d.id, ver));
  if (!told) await env.DB.prepare("INSERT OR IGNORE INTO agreed (pid, ver, t) VALUES (?, ?, ?)").bind(d.id, ver, now).run();   // v1.1.6i: once for every text, wherever the browser is
  let bar = m && m.bar > now ? m.bar : 0;
  if (!me) { let mine = 0;
    if (b && !await env.DB.prepare("SELECT 1 FROM sources WHERE pid = ?1 AND made < ?2 UNION ALL SELECT 1 FROM heroes WHERE pid = ?1 AND created < ?2 LIMIT 1").bind(d.id, b.t).first()) mine = b.until;
    await env.DB.prepare("INSERT OR IGNORE INTO nets (nid, pid, t, first, bar) VALUES (?, ?, ?, ?, ?)").bind(nid, d.id, now, now, mine).run(); bar = Math.max(bar, mine);
  } else if (now - me.t > 12 * HOUR) await env.DB.prepare("UPDATE nets SET t = ? WHERE nid = ? AND pid = ?").bind(now, nid, d.id).run();
  return { bar };
}
// what holds for every hero of today, whatever it wears: the player has agreed to the text of v1.1.6g, and the browser is not kept off because of its network
async function fair(env, d, now) { const n = await netOf(env, d, now); if (d.nt !== 1 && !await firstDay(env, now)) return { error: "l2", wait: 10 * 60e3 }; return n.bar ? { error: "network", until: n.bar } : null }
// v1.1.6j — a save of a hero of today against the clock of the server. Only when its level is far beyond what its tickets tell (or it holds an amount no bag can hold) is the copy before it
// opened: no wave takes less than a quarter of a second, so between two copies a level cannot rise by more than the time allows. The first time the copy is only refused, the sound one stays;
// when the next one still says so, somebody has edited it. null = all is well, true = refused, a text = what to punish for
async function tooFast(env, hid, p, old, young, wrong, now) {
  const need = b => q => ENGINE.progressNeed({ cl: q.cl || 1, exp: q.exp, ml: q.masteryLv || 0, fl: q.factionLevels, b }), best = q => { const v = (q.achievements || {}).endlessBest; return num(v, 0, 1e5) ? v : 0 }, odd = wrong.find(x => x === "bag amount");
  if (!odd && need(best(p))(p) <= 2 * (young.w || 0) + 500 && best(p) <= 2 * (young.w || 0) + 100) return null;
  const s = old ? await env.DB.prepare("SELECT data, t FROM saves WHERE hid = ?").bind(hid).first() : null; let was = null; if (s) try { was = JSON.parse(await unpack(s.data)) } catch { }
  if (!was && !odd) return null;   // no copy before it: the hero may have been played for hours while the server could not be reached. Its level does not count until the tickets tell it, and that is all
  const t0 = was ? s.t : young.t, dt = Math.max(0, now - t0), b0 = was ? best(was) : 0, b = Math.min(best(p), b0 + 100 + Math.floor(dt / (STAGE_SEC * 1000))), w = need(b)(p) - (was ? need(b)(was) : 0);
  const key = "s:" + hid, seen = await env.DB.prepare("SELECT t FROM pardons WHERE pid = ? AND season = ?").bind(key, SEASON).first();
  if (seen && seen.t > t0) return `level ${was ? was.cl || 1 : 1} to ${p.cl}${odd ? ", " + odd : ""}: ${w} waves in ${Math.round(dt / 60e3)} minutes, told again`;
  if (!odd && w * WAVE_MS <= dt + SLACK) return null;
  await env.DB.prepare("INSERT INTO pardons (pid, season, t) VALUES (?, ?, ?) ON CONFLICT(pid, season) DO UPDATE SET t = excluded.t").bind(key, SEASON, now).run(); return true;
}
const partOf = w => /skill|martial/.test(w) ? "martial art" : /gear|stat|enhance/.test(w) ? "gear" : "hero";   // v1.1.6g: which part of a card was refused, not which rule it broke
// may a hero of today stand on the board like this? null = yes, and always for one from before v1.1.6g. seen: a card without origins (a tab from before) waits for a clear as it always did
async function barFresh(env, hid, c, src, seen, d, now) {
  const [[x], [old]] = await ask(env, env.DB.prepare(SRC_ROW).bind(hid), env.DB.prepare("SELECT 1 AS y FROM elders WHERE hid = ?").bind(hid));
  if (old || x && !x.fresh) return null; if (!x) return { error: "ticket", wait: 30e3 };
  { const from = await carried(env, hid, c); if (from) return { error: await barForged(env, hid, d, now, c, `gear of ${from.slice(0, 8)}`) } }
  const f = await fair(env, d, now); if (f) return f;
  if (grownBy(x, c, src)) return { error: "progress" }; if (!Array.isArray(src)) return seen ? null : { error: "version" };
  const r = await strangers(env, hid, c, src); return r.hard.length ? r.wait ? { error: "ticket", wait: 30e3 } : { error: SOURCE, odd: r.hard } : null;
}
async function boardPost(path, d, env, origin, now, ver) {
  const hid = d.hid; await eraReady(env);
  if (d.era !== ERA && path !== "/b/restore") return json({ ok: 0, error: "version" }, origin, 409);
  if (path === "/b/proof") { const x = await proofGo(env, d, now); return json(x, origin, x.error ? 403 : 200) }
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
    // v1.1.6h: back: this browser had the hero until it was taken with the code, and may take it back without one
    const back = own && own.pid !== d.id ? await env.DB.prepare("SELECT t FROM moves WHERE hid = ? AND was = ? AND t > ?").bind(hid, d.id, now - BACK).first() : null;
    return json({ ok: 1, mine: !own || own.pid === d.id ? 1 : 0, t: s ? s.t : null, back: back ? back.t + BACK : undefined, off: h && h.pid === d.id && h.status === "removed" && barred(h.why, now) ? h.why : null }, origin);
  }
  // v1.1.3c: the code alone finds the hero. The first call only shows what was found; with take = 1 the hero moves to this browser
  // v1.1.6h: k = d or w: the copy from yesterday or last week instead of the newest; back = 1 with hid: the browser the hero was taken from fetches it again within seven days, without
  // the code, and gets a new one, so whoever took it cannot do so twice. A punishment goes along with the hero: the browser that takes it stands off the board as well
  if (path === "/b/restore") {
    const back = d.back === 1 && okHid(hid); if (!back && (typeof d.rc !== "string" || d.rc.length > 40)) return json({ error: "input" }, origin, 400);
    if (back && !await env.DB.prepare("SELECT 1 FROM moves WHERE hid = ? AND was = ? AND t > ?").bind(hid, d.id, now - BACK).first()) return json({ ok: 0, error: "code" }, origin, 403);
    const h = back ? null : await codeHash(d.rc);
    const s = await env.DB.prepare(`SELECT hid, pid, data, t FROM saves WHERE ${back ? "hid" : "rc"} = ?`).bind(back ? hid : h).first();
    if (!s) return json({ ok: 0, error: !back && await env.DB.prepare("SELECT 1 FROM heroes WHERE rc = ?").bind(h).first() ? "nosave" : back ? "nosave" : "code" }, origin, 404);
    const [marks, [x]] = await ask(env, env.DB.prepare("SELECT k, t FROM copies WHERE hid = ? ORDER BY t DESC").bind(s.hid), env.DB.prepare("SELECT status, why FROM heroes WHERE hid = ?").bind(s.hid));
    const one = ["d", "w"].includes(d.k) ? await env.DB.prepare("SELECT t, data FROM copies WHERE hid = ? AND k = ?").bind(s.hid, d.k).first() : null, c = one || s, off = x && x.status === "removed" && barred(x.why, now) ? x.why : null;
    let more = null, rc = null;
    if (d.take) {
      if (back) rc = newCode(); const nh = rc && await codeHash(rc), bad = off ? WHY.indexOf(off) : 0;
      await env.DB.batch([env.DB.prepare("UPDATE saves SET pid = ?1, rc = COALESCE(?3, rc) WHERE hid = ?2").bind(d.id, s.hid, nh), env.DB.prepare("UPDATE heroes SET pid = ?1, upd = ?2, rc = COALESCE(?4, rc) WHERE hid = ?3").bind(d.id, now, s.hid, nh),
        ...(back ? [env.DB.prepare("DELETE FROM moves WHERE hid = ?").bind(s.hid)] : s.pid && s.pid !== d.id ? [env.DB.prepare("INSERT INTO moves (hid, was, t) VALUES (?1, ?2, ?3) ON CONFLICT(hid) DO UPDATE SET was = ?2, t = ?3").bind(s.hid, s.pid, now)] : []),
        ...(bad > 0 ? [env.DB.prepare("INSERT INTO clocks (pid, t, lead, bad) VALUES (?1, ?2, 0, ?3) ON CONFLICT(pid) DO UPDATE SET t = ?2, bad = MAX(bad, ?3)").bind(d.id, now, bad), env.DB.prepare("INSERT OR IGNORE INTO pardons (pid, season, t) VALUES (?, ?, ?)").bind(d.id, SEASON, now)] : [])]);
      more = await handOver(env, s.hid) }
    return json({ ok: 1, hid: s.hid, t: c.t, off: off || undefined, rc: rc || undefined, marks: marks.filter(m => m.t < s.t), ...(d.z && c.data.startsWith("z:") ? { z: c.data.slice(2) } : { save: await unpack(c.data) }), ...more }, origin);
  }
  // v1.1.6h: a new code for the same hero, for whoever has shown the old one to somebody
  if (path === "/b/code") {
    if (!okHid(hid)) return json({ error: "hid" }, origin, 400);
    const [[s], [h]] = await ask(env, env.DB.prepare("SELECT pid FROM saves WHERE hid = ?").bind(hid), env.DB.prepare("SELECT pid FROM heroes WHERE hid = ?").bind(hid)), own = s || h;
    if (!own || own.pid !== d.id) return json({ ok: 0, error: own ? "owner" : "none" }, origin, 403);
    const rc = newCode(), nh = await codeHash(rc); await env.DB.batch([env.DB.prepare("UPDATE saves SET rc = ? WHERE hid = ?").bind(nh, hid), env.DB.prepare("UPDATE heroes SET rc = ? WHERE hid = ?").bind(nh, hid)]);
    return json({ ok: 1, rc }, origin);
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
      env.DB.prepare("DELETE FROM sources WHERE hid = ?").bind(hid), env.DB.prepare("DELETE FROM tickets WHERE hid = ?").bind(hid), env.DB.prepare("DELETE FROM proofs WHERE hid = ?").bind(hid), env.DB.prepare("DELETE FROM fresh WHERE hid = ?").bind(hid), env.DB.prepare("DELETE FROM copies WHERE hid = ?").bind(hid), env.DB.prepare("DELETE FROM moves WHERE hid = ?").bind(hid), env.DB.prepare("DELETE FROM trims WHERE hid = ?").bind(hid),
      // the next hero of this browser begins clean, once: only for a punishment from before v1.1.6j. Since then the browser stays off until the season is over
      env.DB.prepare("INSERT OR IGNORE INTO pardons (pid, season, t) SELECT pid, ?, ? FROM clocks WHERE pid = ? AND bad IN (1, 2) AND t < (SELECT t FROM eras WHERE n = 11)").bind(SEASON, now, d.id), env.DB.prepare("DELETE FROM clocks WHERE pid = ? AND (bad = 0 OR bad < 3 AND t < (SELECT t FROM eras WHERE n = 11))").bind(d.id),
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
    let data = null, p = null;   // v1.1.6d: the copy arrives packed (a fifth of the size) and stays so. hid is the hash of cid, so nobody else can write it
    // v1.1.6h: it is opened and held against the tables of the game (ENGINE.saveProblems, about 1.5 ms). It used to be kept as it came, so an edited save was brought back as a real one
    const text = d.z ? /^[A-Za-z0-9+/=]+$/.test(d.z) ? await unpack("z:" + d.z) : "null" : d.save; if (text.length > 8 * MAX_CLOUD) return json({ ok: 0, error: "size" }, origin, 413); try { p = JSON.parse(text) } catch { }
    if (p && typeof p === "object" && p.era === ERA && typeof p.charId === "string" && RULES.ELEMS.includes(p.elemId) && hash28("poh-hero:" + p.charId) === hid) data = d.z ? "z:" + d.z : d.save;
    if (!data) return json({ ok: 0, error: "save" }, origin, 400);
    const [[gone], [old], [hero], [elder], marks, [young]] = await ask(env, env.DB.prepare("SELECT 1 AS y FROM retired WHERE hid = ?").bind(hid), env.DB.prepare("SELECT pid, rc, t FROM saves WHERE hid = ?").bind(hid), env.DB.prepare("SELECT pid, rc FROM heroes WHERE hid = ?").bind(hid),
      env.DB.prepare("SELECT 1 AS y FROM elders WHERE hid = ?").bind(hid), env.DB.prepare("SELECT k, t FROM copies WHERE hid = ?").bind(hid), env.DB.prepare("SELECT t, w FROM fresh WHERE hid = ?").bind(hid));
    if (gone) return json({ ok: 0, error: "deleted" }, origin, 410);
    const owner = old ? old.pid : hero ? hero.pid : null;
    if (owner && owner !== d.id) return json({ ok: 0, error: "owner" }, origin, 403);      // the hero was brought back in another browser
    const shut = await shutOf(env, d), gap = shut ? DAY : SAVE_GAP;                         // a punished hero may still be moved to another device; one copy a day is enough for that
    if (old && now - old.t < gap) return json({ ok: 0, error: "rate", wait: gap - (now - old.t) }, origin, 429);
    let wrong = []; if (!shut) { let bad = null; try { bad = ENGINE.saveForged(p); wrong = ENGINE.saveProblems(p).filter(x => x !== "art numbers") } catch (e) { wrong = ["file " + String(e && e.message).slice(0, 60)] }
      if (bad) return json({ ok: 0, error: await barForged(env, hid, d, now, ENGINE.heroCard(p), "impossible number in the save: " + bad) }, origin, 403);
      if (!elder && young) { const x = await tooFast(env, hid, p, old, young, wrong, now); if (x === true) wrong.push("hero time"); else if (x) return json({ ok: 0, error: await barForged(env, hid, d, now, ENGINE.heroCard(p), x) }, origin, 403) } }
    // a hero of today has nothing that did not come out of the game, so such a copy is not taken and the last sound one stays. An older hero may carry something odd from its first weeks:
    // its copy is taken, but the older copies beside it stay as they are
    if (wrong.length) { await fault(env, ver, "save", wrong[0], now); if (!elder) return json({ ok: 0, error: "check", why: partOf(wrong[0]), wait: HOUR }, origin, 400) }
    let rc = null, h = (old && old.rc) || (hero && hero.rc) || null;
    if (!h || d.need) { rc = newCode(); h = await codeHash(rc) }                            // need = this browser no longer knows its code
    const at = k => (marks.find(m => m.k === k) || { t: 0 }).t, roll = [];   // the newest becomes that of yesterday once a day, and that one becomes last week's once a week
    if (old && !wrong.length && now - at("d") >= DAY && now - old.t < 30 * DAY) { const step = (k, sql) => roll.push(env.DB.prepare(`INSERT INTO copies (hid, k, t, data) ${sql} ON CONFLICT(hid, k) DO UPDATE SET t = excluded.t, data = excluded.data`).bind(hid));
      if (at("d") && now - at("w") >= 7 * DAY) step("w", "SELECT hid, 'w', t, data FROM copies WHERE hid = ? AND k = 'd'"); step("d", "SELECT hid, 'd', t, data FROM saves WHERE hid = ?") }
    await env.DB.batch([...roll, old && old.pid === d.id && old.rc === h ? env.DB.prepare("UPDATE saves SET data = ?, ver = ?, t = ? WHERE hid = ?").bind(data, ver, now, hid)   // one row; the indexes are left alone
      : env.DB.prepare(`INSERT INTO saves (hid, pid, rc, data, ver, t) VALUES (?,?,?,?,?,?)
      ON CONFLICT(hid) DO UPDATE SET pid = excluded.pid, rc = excluded.rc, data = excluded.data, ver = excluded.ver, t = excluded.t`).bind(hid, d.id, h, data, ver, now),
      ...(hero && hero.rc !== h ? [env.DB.prepare("UPDATE heroes SET rc = ? WHERE hid = ? AND pid = ?").bind(h, hid, d.id)] : []),
      ...(old ? [] : [env.DB.prepare("DELETE FROM saves WHERE pid = ? AND hid NOT IN (SELECT hid FROM saves WHERE pid = ? ORDER BY t DESC LIMIT ?)").bind(d.id, d.id, SAVES_KEPT)])]);
    return json({ ok: 1, rc, t: now }, origin);
  }
  if (path === "/b/card") {   // v1.1.2c: the full card, only to fight a duel
    if (!okHid(hid)) return json({ error: "hid" }, origin, 400);
    const x = await env.DB.prepare("SELECT card FROM heroes WHERE hid = ? AND status != 'removed'").bind(hid).first();
    if (!x) return json({ error: "none" }, origin, 404);
    return json({ ok: 1, card: JSON.parse(x.card || "null") }, origin);
  }
  // v1.1.6d: see fastClock. What was logged before stays; nothing more is taken
  if (["/b/log", "/b/publish", "/b/boss", "/b/strike", "/b/ticket"].includes(path) && await fastClock(env, d, now)) return json({ ok: 0, error: d.$.fast }, origin, 403);
  // a level that the battles of this hero cannot have given (progressDoubt): not entered, not fought for
  if ((path === "/b/publish" || path === "/b/boss") && d.prog && d.card && ENGINE.progressDoubt({ ...d.prog, cl: d.card.cl, ml: d.card.ml })) return json({ ok: 0, error: "progress" }, origin, 400);
  if (path === "/b/ticket") { const x = await ticket(env, d, now); return json(x, origin, x.error ? 403 : 200) }
  if (path === "/b/log") {
    if (!okHid(hid) || !Array.isArray(d.ev)) return json({ error: "input" }, origin, 400);
        const [[row], [hero], [held], [src]] = await ask(env, HEAD(env, hid),
      env.DB.prepare("SELECT pid, best, status, why, season, nxt, card FROM heroes WHERE hid = ?").bind(hid), env.DB.prepare("SELECT pid FROM saves WHERE hid = ?").bind(hid),
      env.DB.prepare("SELECT s.bad, s.far, p.miss, f.hid AS fresh, f.w FROM sources s LEFT JOIN proofs p ON p.hid = s.hid LEFT JOIN fresh f ON f.hid = s.hid WHERE s.hid = ?").bind(hid));
    const owner = held || hero;   // v1.1.6c: two devices with one hero wrote into the same chain and broke it for each other
    if (owner && owner.pid && owner.pid !== d.id) return json({ ok: 0, error: "owner" }, origin, 403);
    if (hero && hero.status === "removed" && barred(hero.why, now)) return json({ ok: 0, error: hero.why }, origin, 403);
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
      if (grownBy(src, b.c, b.s)) { odd.add("progress"); continue }
      const r = await strangers(env, hid, b.c, b.s); if (r && r.wait && r.hard.length && now - d.ev[0].t < HOUR) return json({ error: "ticket", wait: 30e3 }, origin, 409);   // told with the next parcel
      if (r && !r.hard.length) good.add(key); else (r ? r.hard : []).forEach(k => odd.add(k));
    }
    const tab = src.fresh && d.b === undefined && await firstDay(env, now);   // a tab from before v1.1.6g
    const known = gi => !src.fresh || !fairly && (tab || good.has(gi.join(",")) || !odd.has("progress") && gi.every(f => f === "-" || seenGi.has(f)));
    // v1.1.6d: only the head of the chain is kept, not every clear: three rows were written for each one, and nothing read them any more
    const rows = []; let broke = 0, top = 0, added = 0, redo = 0;
    // v1.1.6j: a new best stage from 20 up counts with the receipt for its battle, and the stages below it with it. For a day after the change tabs of older games may still be open
    const rp = d.rp && Number.isInteger(d.rp.st) && typeof d.rp.g === "string" ? d.rp : null, shown = rp && d.ev.some(e => e && e.st === rp.st && okGi(e.gi)) && await Promise.any(d.ev.filter(e => e && e.st === rp.st && okGi(e.gi)).slice(0, 8).map(async e => { if (rp.g !== await sign(env, "best", SEASON, hid, rp.st, e.gi.join(","))) throw 0; return rp.st })).catch(() => 0) || 0;
    const free = Math.max(hd.hi || 0, BOARD_FROM - 1, shown, String(d.g || "") < "v1.1.6j" && await lateTab(env, now) ? 1e6 : 0);
    for (const e of d.ev.slice(0, LOG_MAX)) {
      if (!e || !Number.isInteger(e.seq) || !Number.isInteger(e.st) || e.st < 1 || e.st > 100000 || typeof e.gh !== "string" || !Number.isInteger(e.pw) || !okGi(e.gi)) continue;
      if (typeof e.t !== "number" || e.t > now + 5 * 60e3 || e.t < now - BACKFILL) continue;
      if (e.h !== hash28(`${e.ph || ""}|${hid}|${e.seq}|endless|${e.st}|${e.t}|${e.gh}|${e.pw}|${e.gi.join(",")}`)) continue;
      if (last && (e.h === last.h || e.seq <= last.seq && e.t <= last.t)) continue;   // sent before
      // a chain that does not continue from the server's last clear (an older save, another device) is flagged
      // so is a jump of many stages in less time than they take (after a first clear; sharing may have been off in between)
      const jump = high && e.st - high > 1 && now - since < (e.st - high) * STAGE_SEC * 1000;
      const brk = last && (e.ph !== last.h) || jump || doubt || !known(e.gi) || !(e.pw >= 0 && e.pw <= POWER_MAX) ? 1 : 0; if (!brk) { if (e.st <= free) high = Math.max(high, e.st); else redo = Math.max(redo, e.st); clean.push(e.gi.join(",")) }
      broke = Math.max(broke, brk);
      added++;
      last = { seq: e.seq, h: e.h, t: e.t, st: e.st }; if (!brk && e.st <= free) top = Math.max(top, e.st);
    }
    // v1.1.2c: clears off the chain are simply not counted; the entry stays on the board with its counted best
    const listed = hero && hero.season === SEASON && hero.status !== "removed";
    // an entry on the board follows its logged season best
    // v1.1.6h: written only when something of it changes
    if (listed && (top > (hero.best || 0) || hero.why === IMPORTED || !broke && hero.why === "older save" || hero.why === UNSEEN && Math.max(top, hero.best || 0) >= BOARD_FROM)) rows.push(env.DB.prepare("UPDATE heroes SET best = MAX(best, ?), why = CASE WHEN why = 'imported save' THEN ? WHEN ? AND why = 'older save' THEN NULL WHEN why = 'no clears' AND ? >= 20 THEN NULL ELSE why END, head = ?, upd = ? WHERE hid = ?").bind(top, hero.why === IMPORTED ? verdict(cardOf(hero.card)) : null, broke ? 0 : 1, Math.max(top, hero.best || 0), last ? last.h : null, now, hid));
    const gi = clean.length ? addFps(hd.gi, clean) : hd.gi;
    if (added) rows.push(HEAD_SET(env, hid, { ...last, hi: Math.max(hd.hi || 0, top), hiat: top > (hd.hi || 0) ? now : hd.hiat, good: clean.length ? now : hd.good, gi, hr, n: inHour + added }));
    if (rows.length) await env.DB.batch(rows);
    if (listed) {
      {
        // v1.1.2: a published card waiting for its new pieces goes up once every piece has been seen in a clean clear
        const up = added && promote(env, hid, hero.nxt, gi, now); if (up) await up.run();
      }
    }
    return json({ ok: added, head: last ? last.h : null, hi: Math.max(hd.hi || 0, top), redo: redo || undefined, ...(odd.size ? { odd: [...odd] } : src.fresh && clean.length ? { odd: 0 } : null) }, origin);
  }
  if (path === "/b/publish") {
    if (!okHid(hid)) return json({ error: "hid" }, origin, 400);
    if (await isGone(env, hid)) return json({ ok: 0, error: "deleted" }, origin, 410);
    const c = d.card; if (forged(c)) return json({ ok: 0, error: await barForged(env, hid, d, now, c) }, origin, 403);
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
    if (old && old.status === "removed" && barred(old.why, now)) return json({ ok: 0, error: old.why }, origin, 403);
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
    if (!why && score < BOARD_FROM && !(old && await vouched(env, hid, c))) why = UNSEEN;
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
    if (forged(d.card)) return json({ ok: 0, error: await barForged(env, hid, d, now, d.card) }, origin, 403);
    const bad = cardProblem(d.card);
    const [[h], [held], , [n]] = await ask(env, env.DB.prepare("SELECT pid, status, why, season FROM heroes WHERE hid = ?").bind(hid), env.DB.prepare("SELECT pid FROM saves WHERE hid = ?").bind(hid),
      // a new battle closes the one left open: it can no longer be sent. Leaving battles until the dice look good stops after ten in an hour
      env.DB.prepare("UPDATE bossruns SET st = 3, note = 'left', card = NULL WHERE pid = ? AND st = 0").bind(d.id),
      env.DB.prepare("SELECT COUNT(CASE WHEN t > ?1 THEN 1 END) AS n, COUNT(CASE WHEN st = 3 AND t > ?1 THEN 1 END) AS l, COUNT(CASE WHEN st = 2 AND note NOT IN ('fast', 'acts') THEN 1 END) AS no FROM bossruns WHERE pid = ?2 AND t > ?3").bind(now - HOUR, d.id, now - 24 * HOUR));
    // v1.1.6c: the battle itself brings a hero onto the board (see /b/strike). It used to need an entry already, which a hero did not have who had agreed to share play
    // data after stage 20, whose newest gear was still waiting for a clear, or whose entry had not reached the server. Only one taken off by hand stays off
    if (h && h.season === SEASON && h.status === "removed" && h.why !== "replaced" && (barred(h.why, now) || !/^pause:/.test(h.why || ""))) return json({ ok: 0, error: barred(h.why, now) ? h.why : "entry" }, origin, 404);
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
    // v1.1.6h: a refused battle keeps its card and its skills for three days, so it can be seen what was wrong with it
    const close = (st, dmg, turns, note) => st === 2 ? env.DB.prepare("UPDATE bossruns SET st = 2, note = ?, acts = ? WHERE sid = ? AND st = 0").bind(note, ENGINE.seasonCut(d.acts), d.sid) : env.DB.prepare("UPDATE bossruns SET st = ?, dmg = ?, turns = ?, note = ?, card = NULL WHERE sid = ? AND st = 0").bind(st, dmg, turns, note, d.sid);
    if (now - q.t > RUN_LIFE) { await close(3, null, null, "late").run(); return json({ ok: 0, error: "late" }, origin) }
    // v1.1.7: of a battle with more turns than the limit (a tab from before it) the first ones count
    const acts = ENGINE.seasonCut(d.acts), cut = acts.length < String(d.acts || "").length;
    // v1.1.6j: how fast it was fought says nothing. Holding down 1, 2 or 3 is allowed and uses a skill every 13 to 30 ms, while the limit of v1.1.4 (120 ms) took such players for cheats:
    // battles were refused, five of them kept a hero from the board for a day. Speed brings no more damage here, and the replay below checks everything that counts
    // v1.1.6j: a long battle is fought again in parts: the answer "more" carries how far it is (p, signed), and the game asks again with it
    let out; if (d.parts === 1 && acts.length > SEA_PART && ENGINE.SEASON_ACTS.test(acts)) {
      const mark = async t => sign(env, "sea", d.sid, hash28(acts), hash28(t)); if (d.p && (typeof d.p.s !== "string" || d.p.g !== await mark(d.p.s))) return json({ ok: 0, error: "input" }, origin, 400);
      const o = d.p ? JSON.parse(d.p.s) : ENGINE.seasonOpen({ card: JSON.parse(q.card), seed: q.seed }), r = o.s ? ENGINE.seasonPart(o, acts, SEA_PART) : { done: 1, error: o.why };
      if (!r.done) { const t = ENGINE.seasonPack(r); return json({ ok: 0, more: 1, p: { s: t, g: await mark(t) } }, origin) } out = r;
    } else out = ENGINE.replaySeason({ card: JSON.parse(q.card), seed: q.seed, acts });
    if (!out.ok || !cut && out.res.dmg !== d.dmg) { await close(2, null, null, out.error || "damage").run(); return json({ ok: 0, error: "mismatch", why: out.error || "damage" }, origin) }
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
    let mark = [SOURCE, FILED].find(x => String(q.note || "").startsWith(x + ":")) || null; if (mark && await vouched(env, q.hid, worn)) mark = null;
    if (stands && top) learn.push(env.DB.prepare("UPDATE heroes SET why = CASE WHEN ?1 IS NOT NULL THEN ?1 WHEN why IN ('source', 'file') THEN NULL ELSE why END WHERE hid = ?2").bind(mark, q.hid));
    let best = 0, why = null;
    if (!stands) {
      const s = q.rc ? null : await env.DB.prepare("SELECT rc FROM saves WHERE hid = ? AND pid = ?").bind(q.hid, d.id).first(), mine = q.es === SEASON;
      best = Math.max(q.best || 0, mine && q.hi || 0); why = mark || verdict(worn) || (best < BOARD_FROM ? UNSEEN : null);
      learn.push(...enter(env, { hid: q.hid, pid: d.id, ver, c: worn, best, status: "ok", why, rc: q.rc || s && s.rc || null, head: mine ? q.eh : null, imp: 0, nxt: null, now }));
    }
    const [h] = (await ask(env, ...(top ? [env.DB.prepare("UPDATE bossruns SET card = NULL, acts = NULL WHERE hid = ? AND st = 1 AND acts IS NOT NULL").bind(q.hid),
      env.DB.prepare("UPDATE bossruns SET st = 1, dmg = ?, turns = ?, acts = ? WHERE sid = ? AND st = 0").bind(out.res.dmg, out.res.turns, acts, d.sid)] : [close(1, out.res.dmg, out.res.turns, q.note)]), ...learn,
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
    if (req.method === "GET" && url.pathname === "/config") { const u = await gaugeOf(env, Date.now()); return json({ pause: PAUSED, eng: ENGINE.ENGINE_VER, season: SEASON, day: { rows: u.w, calls: u.c, of: FULL, load: u.v } }, allowed ? origin : "*") }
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
    // v1.1.6h: a punished browser is turned away here, for one row read. What it may still do: ask where its hero is, fetch it with the code, keep one copy a day, delete, write to me
    if (url.pathname === "/sync" || BOARD_ONLY.has(url.pathname)) { await eraReady(env); const off = await shutOf(env, d);
      if (off && url.pathname !== "/sync") return json({ ok: 0, error: off }, origin, 403);
      if (off && Array.isArray(d.q)) { const { q, ...all } = d, a = []; for (const x of q.slice(0, 8)) { const p = String(x && x.p || ""); if (p !== "/b/save") { a.push(p === "/e" ? { ok: 1, shut: 1, _status: 200 } : { ok: 0, error: off, _status: 403 }); continue }
        const r = await one(p, { ...x, ...all, $: d.$ }, env, origin, now, ver); a.push({ ...await r.json(), gv: undefined, _status: r.status }) } return json({ a, shut: 1 }, origin) } }
    if (url.pathname === "/sync") {
      const { q, ...all } = d, $ = d.$, a = []; if (!Array.isArray(q) || q.length > 8) return json({ error: "input" }, origin, 400);
      // v1.1.6f: what the tickets tell is judged before the clears of the same parcel are counted; the answers keep the order of the questions
      const first = i => q[i] && q[i].p === "/b/log" ? 1 : 0;
      for (const i of q.map((_, i) => i).sort((x, y) => first(x) - first(y) || x - y)) { const x = q[i], p = String(x && x.p || ""); if (!SYNC.has(p)) { a[i] = { error: "route", _status: 404 }; continue }
        const r = await one(p, { ...x, ...all, $ }, env, origin, now, ver); a[i] = { ...await r.json(), gv: undefined, _status: r.status } }
      return json({ a, ease: await loadOf(env, now) > 1 ? 1 : undefined }, origin);   // ease: the day is nearly used up; the game sends half as often
    }
    return one(url.pathname, d, env, origin, now, ver);
}
const BOARD_ONLY = new Set(["/b/log", "/b/ticket", "/b/publish", "/b/boss", "/b/strike", "/b/duel", "/b/battle", "/b/proof", "/b/card"]);
const heard = new Map();   // pid -> events of this hour not yet in the table meter
// v1.1.6h: errors of the game, counted: the same message of the same version and kind of browser is one row
const fault = (env, ver, br, msg, now) => env.DB.prepare("INSERT INTO faults (k, ver, br, msg, n, first, last) VALUES (?1, ?2, ?3, ?4, 1, ?5, ?5) ON CONFLICT(k) DO UPDATE SET n = n + 1, last = ?5").bind(hash28(`${ver}|${br}|${msg}`).slice(0, 16), ver, br, msg, now).run().catch(() => { });
const SYNC = new Set(["/e", "/b/log", "/b/ticket", "/b/publish", "/b/save"]);
async function one(path, d, env, origin, now, ver) {

    if (path === "/e") {
      if (!Array.isArray(d.ev)) return json({ error: "ev" }, origin, 400);
      const ev = d.ev.filter(validEvent).slice(0, MAX_EV); if (!ev.length) return json({ ok: 0, pause: PAUSED }, origin);
      if (await fastClock(env, d, now).catch(() => false)) return json({ ok: ev.length, shut: 1, pause: PAUSED }, origin);   // v1.1.6h: nothing more is kept of a punished browser
      const m = await meterOf(env, d), hr = hourOf(now), mine = heard.get(d.id), more = mine && mine.hr === hr ? mine.n : 0, n = (m.hr === hr ? m.n : 0) + more;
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
        // v1.1.6h: the count for the hourly limit is written down in steps of 100 events
        ...(l2 > (m.l2 ? 1 : 0) || more + ev.length >= 100 ? [env.DB.prepare("INSERT INTO meter (pid, hr, n, l2) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(pid) DO UPDATE SET n = CASE WHEN hr = ?2 THEN n + ?3 ELSE ?3 END, hr = ?2, l2 = MAX(l2, ?4)").bind(d.id, hr, more + ev.length, l2)] : [])]);
      if (heard.size > 500) heard.clear(); heard.set(d.id, { hr, n: l2 > (m.l2 ? 1 : 0) || more + ev.length >= 100 ? 0 : more + ev.length });
      return json({ ok: ev.length, pause: PAUSED }, origin);
    }
    if (path === "/x") {   // v1.1.6h: sent by the game when something of it breaks, at most five times a visit. No id is stored with it
      const msg = String(d.msg || "").replace(/https?:\/\/\S+\/|[a-z0-9]{14,}/gi, "").slice(0, 400), br = String(d.br || "").replace(/[^A-Za-z0-9 .]/g, "").slice(0, 24), k = d.id + hourOf(now), n = (heard.get(k) || { n: 0 }).n;
      if (msg.length < 3 || !await hasL2(env, d) || n >= 10) return json({ ok: 0 }, origin); heard.set(k, { hr: 0, n: n + 1 }); await fault(env, String(d.g || "").slice(0, 12), br, msg, now); return json({ ok: 1 }, origin);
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
      // v1.1.6h: the short record of a punishment stays until the season is over (clocks.bad, pardons, cases, marks), as the text the player agreed to says: deleting used to wipe it out
      // the browser's events, feedback, heroes and their clears go; PvP battle rows hold no browser id and stay as balance data
      await eraReady(env); list = null;
      for (const t of OLD_TABLES) if (!/^clears/.test(t)) try { await env.DB.prepare(`DELETE FROM ${t} WHERE pid = ?`).bind(d.id).run() } catch { }   // until the nightly clean-up has dropped them
      const hs = await env.DB.prepare("SELECT hid FROM heroes WHERE pid = ?").bind(d.id).all();
      await env.DB.batch([env.DB.prepare("DELETE FROM tickets WHERE hid IN (SELECT hid FROM sources WHERE pid = ?)").bind(d.id), env.DB.prepare("DELETE FROM proofs WHERE hid IN (SELECT hid FROM sources WHERE pid = ?)").bind(d.id), env.DB.prepare("DELETE FROM fresh WHERE hid IN (SELECT hid FROM sources WHERE pid = ?)").bind(d.id), env.DB.prepare("DELETE FROM checks WHERE hid IN (SELECT hid FROM heroes WHERE pid = ?)").bind(d.id), env.DB.prepare("DELETE FROM sources WHERE pid = ?").bind(d.id), env.DB.prepare("DELETE FROM evb WHERE pid = ?").bind(d.id), env.DB.prepare("DELETE FROM meter WHERE pid = ?").bind(d.id), env.DB.prepare("DELETE FROM clocks WHERE pid = ? AND bad = 0").bind(d.id), env.DB.prepare("DELETE FROM copies WHERE hid IN (SELECT hid FROM saves WHERE pid = ?)").bind(d.id), env.DB.prepare("DELETE FROM moves WHERE hid IN (SELECT hid FROM saves WHERE pid = ?1) OR was = ?1").bind(d.id), env.DB.prepare("DELETE FROM nets WHERE pid = ?").bind(d.id), env.DB.prepare("DELETE FROM agreed WHERE pid = ?").bind(d.id),
        env.DB.prepare("DELETE FROM feedback WHERE pid = ?").bind(d.id),
        env.DB.prepare("DELETE FROM duels WHERE pid = ?").bind(d.id),
        env.DB.prepare("DELETE FROM bossruns WHERE pid = ?").bind(d.id),
        env.DB.prepare("DELETE FROM saves WHERE pid = ?").bind(d.id),
        env.DB.prepare("DELETE FROM retired WHERE pid = ?").bind(d.id),
        ...(hs.results || []).flatMap(r => ["heads", "trims"].map(t => env.DB.prepare(`DELETE FROM ${t} WHERE hid = ?`).bind(r.hid))),
        env.DB.prepare("DELETE FROM heroes WHERE pid = ?").bind(d.id)]);
      heard.delete(d.id); return json({ ok: 1 }, origin);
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
  async fetch(req, env, ctx) {
    count.c++; env = metered(env);
    try { const r = await serve(req, env); { const t = tell(env, Date.now()); if (ctx && ctx.waitUntil) ctx.waitUntil(t); else await t } return r } catch (e) {
      const origin = req.headers.get("origin"), full = /limit/i.test(String(e && e.message)); console.error(e);
      return json({ error: "busy", wait: full ? 15 * 60e3 : 60e3 }, req.method === "GET" ? "*" : ORIGINS.includes(origin) ? origin : null, 503);
    }
  },
  // v1.1.6d: every night (wrangler.jsonc → triggers). What stays: heroes, the best battle of each, saves, tickets, duels in pvp, and play data of the last 120 days
  async scheduled(evt, env) {
    env = metered(env); await eraReady(env); const now = Date.now(), ago = n => now - n * 24 * HOUR;
    if (!await env.DB.prepare("SELECT 1 FROM eras WHERE n = 5").first()) {   // once: see OLD_TABLES, and the play data from before v1.1.5b
      await env.DB.batch([env.DB.prepare("DROP VIEW IF EXISTS stages"), env.DB.prepare("DROP VIEW IF EXISTS events_all"), ...OLD_TABLES.map(t => env.DB.prepare(`DROP TABLE IF EXISTS ${t}`)), env.DB.prepare(EVENTS_ALL), env.DB.prepare(STAGES),
        env.DB.prepare("DELETE FROM evb WHERE rcv < COALESCE((SELECT t FROM eras WHERE n = 3), 0)"), env.DB.prepare("INSERT INTO eras (n, t) VALUES (5, ?)").bind(now)]);
    }
    await env.DB.batch([
      env.DB.prepare("DELETE FROM duels WHERE t < ? OR st > 0 AND t < ?").bind(now - DUEL_KEEP, ago(2)),
      env.DB.prepare("DELETE FROM bossruns WHERE (acts IS NULL OR st != 1) AND t < ?").bind(ago(3)),   // the best battle of a hero keeps its skills and stays
      env.DB.prepare("DELETE FROM clocks WHERE bad = 0 AND t < ?").bind(ago(30)), env.DB.prepare("DELETE FROM clocks WHERE (bad = 3 OR bad > 0 AND t >= (SELECT t FROM eras WHERE n = 11)) AND pid NOT IN (SELECT pid FROM pardons WHERE season = ?1) AND pid NOT IN (SELECT pid FROM cases WHERE season = ?1)").bind(SEASON), env.DB.prepare("DELETE FROM pardons WHERE season != ?").bind(SEASON), env.DB.prepare("DELETE FROM nets WHERE t < ? AND bar < ?").bind(ago(30), now), env.DB.prepare("DELETE FROM netbars WHERE until < ?").bind(now),
      env.DB.prepare("DELETE FROM evb WHERE rcv < ?").bind(ago(120)),
      env.DB.prepare("UPDATE feedback SET save = NULL WHERE save IS NOT NULL AND rcv < ?").bind(ago(120)),
      env.DB.prepare("UPDATE retired SET data = NULL WHERE data IS NOT NULL AND t < ?").bind(ago(120)),
      env.DB.prepare("DELETE FROM saves WHERE t < ?").bind(ago(330)), env.DB.prepare("DELETE FROM copies WHERE hid NOT IN (SELECT hid FROM saves)"), env.DB.prepare("DELETE FROM moves WHERE t < ?").bind(now - BACK),
      env.DB.prepare("DELETE FROM faults WHERE last < ?").bind(ago(60)), env.DB.prepare("DELETE FROM gauge WHERE day < ?").bind(Math.floor(now / DAY) - 60),
      // v1.1.6h: the record of a punishment goes with its season
      env.DB.prepare("DELETE FROM marks WHERE hid IN (SELECT hid FROM cases WHERE season != ?)").bind(SEASON), env.DB.prepare("DELETE FROM cases WHERE season != ?").bind(SEASON), env.DB.prepare("DELETE FROM trims WHERE season != ?").bind(SEASON)]);
    // v1.1.6h: three days after a punishment the heavy rows of that hero go. The case, the marks, its line in heroes and its newest copy stay: enough to know it again, and for its player to go on
    await nightCheck(env, now).catch(e => console.error(e)); await env.DB.prepare("DELETE FROM checks WHERE hid NOT IN (SELECT hid FROM heroes WHERE season = ? AND status = 'ok')").bind(SEASON).run();   // v1.1.6i
    const of = "SELECT hid FROM cases WHERE light = 0 AND t < ?1";
    await env.DB.batch([...["tickets", "sources", "proofs", "fresh", "heads", "copies", "bossruns"].map(t => env.DB.prepare(`DELETE FROM ${t} WHERE hid IN (${of})`).bind(ago(3))),
      env.DB.prepare("DELETE FROM evb WHERE pid IN (SELECT c.pid FROM cases c JOIN clocks k ON k.pid = c.pid WHERE c.light = 0 AND c.t < ?1 AND k.bad > 0)").bind(ago(3)), env.DB.prepare("UPDATE cases SET light = 1 WHERE light = 0 AND t < ?1").bind(ago(3))]);
  },
};
