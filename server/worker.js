// Path of Heroes telemetry, feedback and Hero Board (Cloudflare Worker, D1 binding named DB). v1.1.2e
// Routes: POST /e (events), POST /f (feedback), POST /forget (delete a browser's data), GET /config.
// Hero Board (v1.1.1): POST /b/log (Endless clears), POST /b/publish, GET /b/board, GET /b/near, GET /b/hero, POST /b/card (v1.1.2c),
//   POST /b/battle (PvP result), POST /b/report, POST /b/recover (move a hero to a new browser with its recovery code).
// No IP address or user agent is stored.
const ORIGINS = ["https://dothienan245.github.io", "http://localhost:8765"];
const KINDS = new Set(["sum", "consent", "off", "stage", "death", "choice", "advisor", "break", "art", "session"]);
const MAX_BODY = 64 * 1024, MAX_SAVE = 200 * 1024, MAX_EV = 60, HOUR = 3600e3;
const PAUSED = false; // set to true and redeploy to make every game stop sending

const SEASON = "1.1.2";                 // the Hero Board resets with each balance update
const BOARD_FROM = 20, PUB_GAP = 10 * 60e3, NEW_BEST_GAP = 3e3, MIN_SEC = 15, MAX_CLEARS_HOUR = 150, BACKFILL = 7 * 24 * HOUR;
// RULES-BEGIN (made by tools/board_rules.js from the game source; do not edit by hand)
const RULES={"RARITY_CONFIG":{"common":{"maxLv":3,"subCount":1,"milestones":[3]},"uncommon":{"maxLv":6,"subCount":2,"milestones":[3,6]},"rare":{"maxLv":9,"subCount":3,"milestones":[3,6,9]},"epic":{"maxLv":15,"subCount":3,"hiddenAt":12,"milestones":[3,6,9,12,15]},"legend":{"maxLv":15,"subCount":4,"milestones":[3,6,9,12,15]},"mythic":{"maxLv":15,"subCount":4,"milestones":[3,6,9,12,15]}},"BASE_SUB":{"common":{"hpFlat":[80,115],"hpPct":[3,5],"atkFlat":[17,27],"atkPct":[3,5],"defFlat":[14,20],"defPct":[3,5],"critR":[2,3],"critD":[2,4],"spd":[1,3],"eff":[3,5],"effRes":[3,5]},"uncommon":{"hpFlat":[96,138],"hpPct":[3,6],"atkFlat":[20,32],"atkPct":[3,6],"defFlat":[17,24],"defPct":[3,6],"critR":[2,4],"critD":[3,5],"spd":[1,3],"eff":[3,6],"effRes":[3,6]},"rare":{"hpFlat":[112,161],"hpPct":[4,7],"atkFlat":[24,37],"atkPct":[4,7],"defFlat":[20,28],"defPct":[4,7],"critR":[2,4],"critD":[3,6],"spd":[1,4],"eff":[4,7],"effRes":[4,7]},"epic":{"hpFlat":[128,184],"hpPct":[4,8],"atkFlat":[27,42],"atkPct":[4,8],"defFlat":[22,32],"defPct":[4,8],"critR":[3,5],"critD":[3,7],"spd":[1,4],"eff":[4,8],"effRes":[4,8]},"legend":{"hpFlat":[144,207],"hpPct":[5,9],"atkFlat":[30,47],"atkPct":[5,9],"defFlat":[25,36],"defPct":[5,9],"critR":[3,6],"critD":[4,8],"spd":[1,5],"eff":[5,9],"effRes":[5,9]},"mythic":{"hpFlat":[160,229],"hpPct":[5,9],"atkFlat":[34,53],"atkPct":[5,9],"defFlat":[28,40],"defPct":[5,9],"critR":[3,6],"critD":[4,8],"spd":[1,5],"eff":[5,9],"effRes":[5,9]}},"STAT_INCREASE":{"hpFlat":[160,229],"hpPct":[5,9],"atkFlat":[34,53],"atkPct":[5,9],"defFlat":[28,40],"defPct":[5,9],"critR":[3,6],"critD":[4,8],"spd":[1,5],"eff":[5,9],"effRes":[5,9]},"SLOT_MAIN":{"weapon":["atkFlat"],"helmet":["hpFlat"],"armor":["defFlat"],"boots":["hpPct","defPct","atkPct","spd"],"necklace":["hpPct","defPct","atkPct","critR","critD","effRes","eff"],"ring":["hpPct","defPct","atkPct","critR","critD","effRes","eff"]},"SLOT_SUBS":{"weapon":["hpFlat","hpPct","atkPct","spd","critR","critD","effRes","eff"],"helmet":["hpPct","atkFlat","atkPct","defFlat","defPct","critR","critD","effRes","eff"],"armor":["hpFlat","hpPct","defPct","spd","critR","critD","effRes","eff"],"boots":["hpFlat","hpPct","defFlat","defPct","atkFlat","atkPct","spd","critR","critD","effRes","eff"],"necklace":["hpFlat","hpPct","defFlat","defPct","atkFlat","atkPct","spd","critR","critD","effRes","eff"],"ring":["hpFlat","hpPct","defFlat","defPct","atkFlat","atkPct","spd","critR","critD","effRes","eff"]},"SETS":["dragon","guardian","phoenix","immortal","shadow","jade","berserker","gambler","sage","phantom","aegis","warlord","mirage"],"SCHOOLS":["thunder","flame","void","iron","heaven","poison","mountain","star","blood","chaos","dream","phantom"],"BUFFS":["bf_atk1","bf_hp1","bf_spd1","bf_def1","bf_atk2","bf_hp2","bf_spd2","bf_def2","bf_crit","bf_pierce","bf_drain","bf_eff","bf_shield","bf_burst","bf_tank","bf_all","bf_regen","bf_counter","bf_dodge"],"ELEMS":["fire","water","wood","metal","earth"],"MAX_CL":100,"MAX_ML":100};
// RULES-END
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

// ---- Hero Board helpers (the same cyrb53 hash as the game)
function cyrb53(str, seed = 0) { let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < str.length; i++) { const ch = str.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677) }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909); h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, "0") }
const hash28 = s => cyrb53(s, 1) + cyrb53(s, 7);
const okHid = h => typeof h === "string" && /^[0-9a-f]{28}$/.test(h);
// v1.1.2: level and proficiency are left out, so levelling after a clear does not change the build
const cardHash = c => { const { elem, buffs, art, eq } = c; const a = art ? { ...art, plan: undefined } : null; return hash28(JSON.stringify({ elem, buffs, art: a, eq })) };
// v1.1.2: one fingerprint per gear piece and one for the art (the same as cardFps in the game)
const cardFps = c => [...(c.eq || []).map(e => e ? hash28(JSON.stringify(e)).slice(0, 12) : "-"), c.art ? hash28(JSON.stringify({ ...c.art, plan: undefined })).slice(0, 12) : "-"];
const okGi = g => Array.isArray(g) && g.length === 7 && g.every(x => typeof x === "string" && /^([0-9a-f]{12}|-)$/.test(x));
async function seenFps(env, hid) { const r = await env.DB.prepare("SELECT gi FROM clears WHERE hid = ? AND season = ? AND brk = 0 AND gi IS NOT NULL").bind(hid, SEASON).all();
  const set = new Set(); (r.results || []).forEach(x => String(x.gi || "").split(",").forEach(f => { if (f && f !== "-") set.add(f) })); return set }
const unseen = (c, set) => cardFps(c).filter(f => f !== "-" && !set.has(f)).length;
async function sha256(t) { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("") }
async function hasL2(env, pid) { return !!(await env.DB.prepare("SELECT 1 FROM events WHERE pid = ? AND k = 'consent' AND lvl = 2 LIMIT 1").bind(pid).first()) }
// layer 4: every number on a card must be one the game can roll. Returns the first problem, or null.
function cardProblem(c) {
  const R = RULES; if (!c || typeof c !== "object" || c.v !== 1) return "format";
  if (!R.ELEMS.includes(c.elem)) return "element";
  if (!Number.isInteger(c.cl) || c.cl < 1 || c.cl > R.MAX_CL) return "level";
  if (!Number.isInteger(c.ml) || c.ml < 0 || c.ml > R.MAX_ML) return "proficiency";
  if (!Array.isArray(c.buffs) || c.buffs.length > Math.floor((c.cl - 1) / 10) + 1 || c.buffs.some(b => !R.BUFFS.includes(b))) return "rank blessings";
  if (typeof c.name !== "string" || c.name.length > 40 || !/^\d{4}$/.test(String(c.code))) return "name";
  const a = c.art; if (!a || !R.SCHOOLS.includes(a.s)) return "martial art";
  if (![1, 2].includes(a.t) || !Number.isInteger(a.lv) || a.lv < 0 || a.lv > 100 || !Array.isArray(a.mv) || a.mv.length !== 3) return "martial art";
  if (a.t === 2 && (!R.SCHOOLS.includes(a.b) || (a.a && !R.SCHOOLS.includes(a.a)))) return "martial art";
  for (const [i, m] of a.mv.entries()) {
    if (!m || !Number.isInteger(m.lv) || m.lv < 0 || m.lv > 15) return "skill level";
    const k = String(m.k || "");
    if (k.startsWith("t2:")) { if (a.t !== 2) return "skill"; const p = k.split(":").slice(1).map(Number); if (p.length !== 4 || p.some(x => !Number.isInteger(x) || x < 0) || p[0] >= R.SCHOOLS.length || p[1] >= R.SCHOOLS.length || p[2] !== i || p[3] > 2) return "skill" }
    else if (k !== `t1:${i}`) return "skill";
    if (m.br && (typeof m.br !== "object" || Object.keys(m.br).some(L => +L > m.lv || ![5, 10, 15].includes(+L)))) return "skill branch";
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
    const keys = new Set(); let rolls = 0;
    for (const [k, v, r] of e.sub) {
      if (!R.SLOT_SUBS[e.sl].includes(k) || k === e.ms || keys.has(k)) return "substat"; keys.add(k);
      const base = (R.BASE_SUB[e.r] || {})[k], inc = R.STAT_INCREASE[k]; if (!base || !inc) return "substat";
      const ms = cfg.milestones.filter(L => L <= e.lv).length; if (!Number.isInteger(r) || r < 0 || r > ms) return "substat rolls"; rolls += r;
      const cap = Math.floor((base[1] + r * inc[1]) * (e.en ? 1.1 : 1) * 1.02) + 1;
      if (typeof v !== "number" || !isFinite(v) || v < 0 || v > cap) return `substat ${k}`;
    }
    if (rolls > cfg.milestones.filter(L => L <= e.lv).length) return "substat rolls";
  }
  return null;
}
// layer 5 (a stand-in for a fight on the server): Power far below what the bot needed for that stage is looked at by hand
function recPower(stage) { return stage <= 20 ? 3200 + 260 * stage : 8400 * Math.pow(1.055, stage - 20) }

// v1.1.2c: lists show a public card — name, level, art and skill levels, gear set / rarity / enhancement — never stats or skill order.
// The full card goes only to a player who shares play data and asks for it to fight a duel (POST /b/card).
function publicCard(c) {
  if (!c) return null;
  const a = c.art ? { ...c.art, plan: undefined, mv: (c.art.mv || []).map(x => x ? { k: x.k, lv: x.lv } : null) } : null;
  return { v: c.v, season: c.season, name: c.name, code: c.code, elem: c.elem, cl: c.cl, art: a, eq: (c.eq || []).map(e => e ? { sl: e.sl, r: e.r, lv: e.lv, set: e.set || null } : null) };
}
const pubRow = x => ({ ...x, card: publicCard(JSON.parse(x.card || "null")) });
async function boardGet(url, env, origin) {
  const season = url.searchParams.get("season") || SEASON;
  const cols = "hid, name, code, elem, art, cl, best, pw, card, status, why, upd";
  if (url.pathname === "/b/board") {
    const r = await env.DB.prepare(`SELECT ${cols} FROM heroes WHERE season = ? AND status = 'ok' ORDER BY best DESC, pw DESC LIMIT 10`).bind(season).all();
    const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM heroes WHERE season = ? AND status = 'ok'").bind(season).first();
    return json({ season, total: n ? n.n : 0, top: (r.results || []).map(pubRow) }, origin);
  }
  if (url.pathname === "/b/near") {
    const pw = Math.max(1, +url.searchParams.get("pw") || 0), hid = url.searchParams.get("hid") || "";
    const r = await env.DB.prepare(`SELECT ${cols} FROM heroes WHERE season = ? AND status = 'ok' AND hid != ? AND pw BETWEEN ? AND ? ORDER BY RANDOM() LIMIT 3`)
      .bind(season, hid, Math.floor(pw * 0.85), Math.ceil(pw * 1.15)).all();
    return json({ season, near: (r.results || []).map(pubRow) }, origin);
  }
  if (url.pathname === "/b/hero") {
    const hid = url.searchParams.get("hid"); if (!okHid(hid)) return json({ error: "hid" }, origin, 400);
    const x = await env.DB.prepare(`SELECT ${cols} FROM heroes WHERE hid = ?`).bind(hid).first();
    if (!x) return json({ error: "none" }, origin, 404);
    return json(pubRow(x), origin);
  }
  return json({ error: "route" }, origin, 404);
}
async function boardPost(path, d, env, origin, now, ver) {
  const hid = d.hid;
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
    await env.DB.prepare("UPDATE heroes SET pid = ?, upd = ? WHERE hid = ?").bind(d.id, now, hid).run();
    return json({ ok: 1 }, origin);
  }
  // logging clears, publishing and PvP need the detailed play data agreement (level 2)
  if (!(await hasL2(env, d.id))) return json({ ok: 0, error: "l2" }, origin, 403);
  if (path === "/b/card") {   // v1.1.2c: the full card, only to fight a duel
    if (!okHid(hid)) return json({ error: "hid" }, origin, 400);
    const x = await env.DB.prepare("SELECT card FROM heroes WHERE hid = ? AND status != 'removed'").bind(hid).first();
    if (!x) return json({ error: "none" }, origin, 404);
    return json({ ok: 1, card: JSON.parse(x.card || "null") }, origin);
  }
  if (path === "/b/log") {
    if (!okHid(hid) || !Array.isArray(d.ev)) return json({ error: "input" }, origin, 400);
    const hour = await env.DB.prepare("SELECT COUNT(*) AS n FROM clears WHERE hid = ? AND rcv > ?").bind(hid, now - HOUR).first();
    if (hour && hour.n >= MAX_CLEARS_HOUR) return json({ ok: 0, error: "rate" }, origin, 429);
    let last = await env.DB.prepare("SELECT seq, h, t, st FROM clears WHERE hid = ? ORDER BY rcv DESC, rowid DESC LIMIT 1").bind(hid).first();
    const seen = new Set();
    const rows = []; let broke = 0, top = 0;
    for (const e of d.ev.slice(0, 10)) {
      if (!e || !Number.isInteger(e.seq) || !Number.isInteger(e.st) || e.st < 1 || e.st > 100000 || typeof e.gh !== "string" || !Number.isInteger(e.pw) || !okGi(e.gi)) continue;
      if (typeof e.t !== "number" || e.t > now + 5 * 60e3 || e.t < now - BACKFILL) continue;
      if (e.h !== hash28(`${e.ph || ""}|${hid}|${e.seq}|endless|${e.st}|${e.t}|${e.gh}|${e.pw}|${e.gi.join(",")}`)) continue;
      if (seen.has(e.h) || await env.DB.prepare("SELECT 1 FROM clears WHERE hid = ? AND h = ?").bind(hid, e.h).first()) continue; seen.add(e.h);
      // a chain that does not continue from the server's last clear (an older save, another device) is flagged
      const brk = last && (e.ph !== last.h) ? 1 : 0;
      // v1.1.2b: a fast clear still counts (strong heroes clear early stages in 5–9 s); it is only marked for reading in D1
      const fast = last && e.ph === last.h && e.t - last.t < MIN_SEC * 1000 ? 1 : 0;
      broke = Math.max(broke, brk);
      rows.push(env.DB.prepare("INSERT OR IGNORE INTO clears (hid, seq, season, ver, st, t, gh, gi, pw, h, ph, brk, fast, rcv) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
        .bind(hid, e.seq, SEASON, ver, e.st, e.t, e.gh, e.gi.join(","), e.pw, e.h, e.ph || "", brk, fast, now));
      last = { seq: e.seq, h: e.h, t: e.t, st: e.st }; if (!brk) top = Math.max(top, e.st);
    }
    if (rows.length) await env.DB.batch(rows);
    // an entry on the board follows its logged season best; a broken chain sends it to review until the next clean clear
    const hero = await env.DB.prepare("SELECT best, status, why, season, nxt FROM heroes WHERE hid = ?").bind(hid).first();
    // v1.1.2c: clears off the chain are simply not counted; the entry stays on the board with its counted best
    if (hero && hero.season === SEASON && hero.status !== "removed") {
      {
        await env.DB.prepare("UPDATE heroes SET best = MAX(best, ?), why = CASE WHEN ? AND why = 'older save' THEN NULL ELSE why END, head = ?, upd = ? WHERE hid = ?")
          .bind(top, broke ? 0 : 1, last ? last.h : null, now, hid).run();
        // v1.1.2: a published card waiting for its new pieces goes up once every piece has been seen in a clean clear
        if (hero.nxt && rows.length) {
          let n = null; try { n = JSON.parse(hero.nxt) } catch { }
          if (n && n.card && unseen(n.card, await seenFps(env, hid)) === 0) {
            const c = n.card;
            await env.DB.prepare("UPDATE heroes SET card = ?, gh = ?, pw = ?, name = ?, code = ?, elem = ?, art = ?, cl = ?, nxt = NULL, status = CASE WHEN status = 'wait' THEN 'ok' ELSE status END, why = CASE WHEN status = 'wait' THEN NULL ELSE why END, upd = ? WHERE hid = ?")
              .bind(JSON.stringify(c), cardHash(c), n.pw | 0, c.name, String(c.code), c.elem, c.art.s, c.cl, now, hid).run();
          }
        }
      }
    }
    return json({ ok: rows.length, head: last ? last.h : null }, origin);
  }
  if (path === "/b/publish") {
    if (!okHid(hid)) return json({ error: "hid" }, origin, 400);
    const c = d.card; const bad = cardProblem(c);
    if (bad) return json({ ok: 0, error: "card", why: bad }, origin, 400);
    const gh = cardHash(c);
    const old = await env.DB.prepare("SELECT pid, pub, rc, status, season, best FROM heroes WHERE hid = ?").bind(hid).first();
    if (old && old.pid !== d.id) return json({ ok: 0, error: "owner" }, origin, 403);               // another browser owns it: use the recovery code
    // logged clears this season: the score and the "this build has fought" check
    const best = await env.DB.prepare("SELECT st AS b, rcv FROM clears WHERE hid = ? AND season = ? AND brk = 0 ORDER BY st DESC, rcv ASC LIMIT 1").bind(hid, SEASON).first();
    const score = best && best.b ? best.b : 0;
    // v1.1.2e: a new best always updates the entry (its Power, level and gear are those of the clear that set it);
    // other updates stay at one every 10 minutes, and two new bests at least 3 seconds apart.
    // (heroes.best already follows the logged clears, so "new" means: the best clear arrived after the last update)
    const newBest = !old || old.season !== SEASON || !old.pub || (best && best.rcv > old.pub);
    const gap = newBest ? NEW_BEST_GAP : PUB_GAP;
    if (old && old.pub && now - old.pub < gap) return json({ ok: 0, error: "rate", wait: gap - (now - old.pub) }, origin, 429);
    if (score < BOARD_FROM) return json({ ok: 0, error: "stage", best: score }, origin, 400);
    // v1.1.2: checked piece by piece — a piece seen in a clean logged clear this season is accepted; unseen pieces wait for the next clear
    const nNew = unseen(c, await seenFps(env, hid));
    const lastC = await env.DB.prepare("SELECT h FROM clears WHERE hid = ? ORDER BY rcv DESC, rowid DESC LIMIT 1").bind(hid).first();
    const pw = Math.max(1, Math.min(10000000, d.pw | 0));
    // v1.1.2c: nothing waits for review. The best stage comes from counted clears only; gear must be legal (cardProblem) and seen in a
    // clear. An older or imported save is only marked "unverified" on the board. (The recommended-Power check flagged strong real heroes.)
    let why = null;
    if (lastC && d.head !== lastC.h) why = "older save";
    else if (d.imp) why = "imported save";
    const keepOld = nNew > 0 && old && old.season === SEASON && old.status === "ok";
    const status = nNew > 0 && !keepOld ? "wait" : "ok";
    const nxt = nNew > 0 ? JSON.stringify({ card: c, pw }) : null;
    if (keepOld) {   // the board keeps the last checked card; the new one replaces it after the next clean clear
      await env.DB.prepare("UPDATE heroes SET nxt = ?, best = ?, head = ?, why = ?, pub = ?, upd = ? WHERE hid = ?").bind(nxt, score, lastC ? lastC.h : null, why, now, now, hid).run();
      return json({ ok: 1, status: "ok", why, wait: nNew, best: score }, origin);
    }
    // one entry per browser and season: publishing another hero replaces it
    await env.DB.prepare("UPDATE heroes SET status = 'removed', why = 'replaced' WHERE pid = ? AND season = ? AND hid != ?").bind(d.id, SEASON, hid).run();
    let rc = null, rcHash = old ? old.rc : null;
    if (!rcHash) { rc = [...crypto.getRandomValues(new Uint8Array(10))].map(b => "ABCDEFGHJKMNPQRSTUVWXYZ23456789"[b % 31]).join(""); rcHash = await sha256(rc) }
    await env.DB.prepare(`INSERT INTO heroes (hid, pid, season, ver, name, code, elem, art, cl, best, pw, card, gh, status, why, rc, head, imp, pub, upd, created, nxt)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(hid) DO UPDATE SET pid = excluded.pid, season = excluded.season, ver = excluded.ver, name = excluded.name, code = excluded.code, elem = excluded.elem,
        art = excluded.art, cl = excluded.cl, best = excluded.best, pw = excluded.pw, card = excluded.card, gh = excluded.gh,
        status = CASE WHEN heroes.status = 'removed' AND heroes.why != 'replaced' THEN 'removed' ELSE excluded.status END, why = excluded.why, head = excluded.head, imp = excluded.imp, pub = excluded.pub, upd = excluded.upd, nxt = excluded.nxt`)
      .bind(hid, d.id, SEASON, ver, c.name, String(c.code), c.elem, c.art.s, c.cl, score, pw, JSON.stringify(c), gh, status, why, rcHash, lastC ? lastC.h : null, d.imp ? 1 : 0, now, now, now, nxt).run();
    return json({ ok: 1, status, why, wait: nNew, best: score, rc }, origin);
  }
  if (path === "/b/battle") {
    const r = d.r; if (!r || !okHid(d.atk) || !okHid(d.def)) return json({ error: "input" }, origin, 400);
    const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM pvp WHERE atk = ? AND rcv > ?").bind(d.atk, now - HOUR).first();
    if (n && n.n >= 60) return json({ ok: 0, error: "rate" }, origin, 429);
    const s = x => String(x || "").slice(0, 24), i = (x, lo, hi) => Math.max(lo, Math.min(hi, Math.round(+x || 0)));
    await env.DB.prepare(`INSERT INTO pvp (season, ver, atk, def, atk_art, def_art, atk_elem, def_elem, atk_pw, def_pw, win, turns, def_turns, first, hp_a, hp_d, why, sec, rcv)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(SEASON, ver, d.atk, d.def, s(r.atkArt), s(r.defArt), s(r.atkElem), s(r.defElem),
      i(r.atkPw, 0, 1e7), i(r.defPw, 0, 1e7), r.win ? 1 : 0, i(r.turns, 0, 500), i(r.gTurns, 0, 500), r.first === "atk" ? "atk" : "def",
      Math.max(0, Math.min(1, +r.hpA || 0)), Math.max(0, Math.min(1, +r.hpD || 0)), s(r.why), i(r.sec, 0, 86400), now).run();
    return json({ ok: 1 }, origin);
  }
  return json({ error: "route" }, origin, 404);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), origin = req.headers.get("origin");
    const allowed = origin && ORIGINS.includes(origin);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: {
      "access-control-allow-origin": allowed ? origin : "null", "access-control-allow-methods": "POST, GET",
      "access-control-allow-headers": "content-type", "access-control-max-age": "86400" } });
    if (req.method === "GET" && url.pathname === "/config") return json({ pause: PAUSED }, allowed ? origin : "*");
    if (req.method === "GET" && url.pathname.startsWith("/b/")) return boardGet(url, env, allowed ? origin : "*");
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
      // a detailed (level 2) stream must start with its consent event (v1.1.2c: asked from the start, not at Endless 20)
      if (ev.some(e => e.lvl === 2)) {
        const has = await env.DB.prepare("SELECT 1 FROM events WHERE pid = ? AND k = 'consent' AND lvl = 2 LIMIT 1").bind(d.id).first();
        const inBatch = ev.some(e => e.k === "consent" && e.lvl === 2 && num(e.best, 0, 100000));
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
      // the browser's events, feedback, heroes and their clears go; PvP battle rows hold no browser id and stay as balance data
      const hs = await env.DB.prepare("SELECT hid FROM heroes WHERE pid = ?").bind(d.id).all();
      await env.DB.batch([env.DB.prepare("DELETE FROM events WHERE pid = ?").bind(d.id),
        env.DB.prepare("DELETE FROM feedback WHERE pid = ?").bind(d.id),
        ...(hs.results || []).map(r => env.DB.prepare("DELETE FROM clears WHERE hid = ?").bind(r.hid)),
        env.DB.prepare("DELETE FROM heroes WHERE pid = ?").bind(d.id)]);
      return json({ ok: 1 }, origin);
    }
    if (url.pathname.startsWith("/b/")) return boardPost(url.pathname, d, env, origin, now, ver);
    return json({ error: "route" }, origin, 404);
  },
  // daily clean-up (add a Cron Trigger such as "17 3 * * *"): data older than 12 months is removed
  async scheduled(evt, env) {
    const cut = Date.now() - 365 * 24 * HOUR;
    await env.DB.batch([env.DB.prepare("DELETE FROM events WHERE rcv < ?").bind(cut),
      env.DB.prepare("DELETE FROM feedback WHERE rcv < ?").bind(cut),
      env.DB.prepare("DELETE FROM clears WHERE rcv < ?").bind(cut)]);
    // PvP battles are kept by season and version for balance work (they hold no browser id)
  },
};
