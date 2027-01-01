// Built by tools/build_worker.js — edit server/worker.src.js and src/engine/, not this file.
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

const GAME_VER = "v1.1.7k";           // the version of the game this server came with; every answer carries it (gv)
const SEASON = "1.1.5b";                // the Hero Board resets with each balance update
const ERA = 2;                          // saves of an earlier era are refused
// v1.1.6d — one question when a copy of this Worker starts instead of a dozen "create if missing": row 4 of the table eras says that the tables of v1.1.6d are there
const NEW_SQL = ["CREATE TABLE IF NOT EXISTS boards (season TEXT, m INTEGER, j TEXT, PRIMARY KEY (season, m)) WITHOUT ROWID","CREATE TABLE IF NOT EXISTS clocks (pid TEXT PRIMARY KEY, t INTEGER, lead INTEGER, up INTEGER DEFAULT 0, gain INTEGER DEFAULT 0, bad INTEGER DEFAULT 0) WITHOUT ROWID","CREATE TABLE IF NOT EXISTS vault (k TEXT PRIMARY KEY, v TEXT) WITHOUT ROWID","CREATE TABLE IF NOT EXISTS sources (hid TEXT PRIMARY KEY, pid TEXT, k INTEGER, t INTEGER, far INTEGER DEFAULT 0, old TEXT, imp INTEGER DEFAULT 0, ok INTEGER DEFAULT 0, bad INTEGER DEFAULT 0, note TEXT, made INTEGER) WITHOUT ROWID","CREATE INDEX IF NOT EXISTS sources_pid ON sources (pid)","CREATE TABLE IF NOT EXISTS tickets (hid TEXT, k INTEGER, t INTEGER, n INTEGER, log TEXT, st TEXT, v TEXT, PRIMARY KEY (hid, k)) WITHOUT ROWID"], NEW_E = ["CREATE TABLE IF NOT EXISTS proofs (hid TEXT PRIMARY KEY, k INTEGER, t INTEGER, st INTEGER, r TEXT, c TEXT, s TEXT, miss INTEGER DEFAULT 0) WITHOUT ROWID"], NEW_G = ["CREATE TABLE IF NOT EXISTS elders (hid TEXT PRIMARY KEY) WITHOUT ROWID","CREATE TABLE IF NOT EXISTS fresh (hid TEXT PRIMARY KEY, t INTEGER, has INTEGER DEFAULT 0, ms INTEGER DEFAULT 0, w INTEGER DEFAULT 0, over TEXT, busy INTEGER DEFAULT 0) WITHOUT ROWID","CREATE TABLE IF NOT EXISTS pardons (pid TEXT, season TEXT, t INTEGER, PRIMARY KEY (pid, season)) WITHOUT ROWID","CREATE TABLE IF NOT EXISTS nets (nid TEXT, pid TEXT, t INTEGER, first INTEGER, bar INTEGER DEFAULT 0, PRIMARY KEY (nid, pid)) WITHOUT ROWID","CREATE INDEX IF NOT EXISTS nets_pid ON nets (pid)","CREATE TABLE IF NOT EXISTS netbars (nid TEXT PRIMARY KEY, t INTEGER, until INTEGER) WITHOUT ROWID","CREATE TABLE IF NOT EXISTS agreed (pid TEXT, ver TEXT, t INTEGER, PRIMARY KEY (pid, ver)) WITHOUT ROWID"], NEW_H = ["CREATE TABLE IF NOT EXISTS cases (hid TEXT PRIMARY KEY, pid TEXT, season TEXT, why TEXT, t INTEGER, ev TEXT, light INTEGER DEFAULT 0) WITHOUT ROWID","CREATE TABLE IF NOT EXISTS marks (m TEXT, hid TEXT, PRIMARY KEY (m, hid)) WITHOUT ROWID","CREATE TABLE IF NOT EXISTS copies (hid TEXT, k TEXT, t INTEGER, data TEXT, PRIMARY KEY (hid, k)) WITHOUT ROWID","CREATE TABLE IF NOT EXISTS moves (hid TEXT PRIMARY KEY, was TEXT, t INTEGER) WITHOUT ROWID","CREATE TABLE IF NOT EXISTS faults (k TEXT PRIMARY KEY, ver TEXT, br TEXT, msg TEXT, n INTEGER, first INTEGER, last INTEGER) WITHOUT ROWID","CREATE TABLE IF NOT EXISTS gauge (day INTEGER PRIMARY KEY, w INTEGER DEFAULT 0, c INTEGER DEFAULT 0) WITHOUT ROWID","CREATE INDEX IF NOT EXISTS saves_who ON saves (pid)"], NEW_I = ["CREATE TABLE IF NOT EXISTS checks (hid TEXT PRIMARY KEY, t INTEGER, n INTEGER DEFAULT 0, done INTEGER DEFAULT 0, gi TEXT) WITHOUT ROWID"], NEW_J = ["CREATE TABLE IF NOT EXISTS todo (k TEXT PRIMARY KEY, j TEXT) WITHOUT ROWID"], NEW_K = ["CREATE TABLE IF NOT EXISTS trims (sid TEXT PRIMARY KEY, hid TEXT, season TEXT, t INTEGER, turns INTEGER, dmg INTEGER, sea INTEGER, acts TEXT) WITHOUT ROWID"];   // v1.1.6e: row 6; v1.1.6g: row 8; v1.1.6h: row 9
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
const ENGINE=(()=>{
let _engineSfx = null;
function setEngineSfx(f) {
  _engineSfx = f;
}
function sfx(name, arg) {
  if (_engineSfx) _engineSfx(name, arg);
}
function hush(fn) {
  const f = _engineSfx;
  _engineSfx = null;
  try {
    return fn();
  } finally {
    _engineSfx = f;
  }
}
const C = {
  gold: "#dcb450",
  goldL: "#f0d878",
  goldD: "#9a7a30",
  ink: "#16182a",
  muted: "#a3a1b8",
  bg: "#16182a"
};
let _uid = 0,
  _uidP = "e";
const uid = () => _uidP + (++_uid).toString(36);
function mulberry32(seed) {
  let t = seed | 0;
  return function () {
    t = t + 0x6D2B79F5 | 0;
    let z = t;
    z = Math.imul(z ^ z >>> 15, z | 1);
    z ^= z + Math.imul(z ^ z >>> 7, z | 61);
    return ((z ^ z >>> 14) >>> 0) / 4294967296;
  };
}
function hash32(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(31, h) + str.charCodeAt(i) | 0;
  }
  return h >>> 0;
}
function createRNG(seed) {
  const gen = mulberry32(typeof seed === 'string' ? hash32(seed) : seed);
  return {
    next: () => gen(),
    int: (a, b) => a + Math.floor(gen() * (b - a + 1)),
    pick: arr => arr[Math.floor(gen() * arr.length)],
    chance: pct => gen() * 100 < pct,
    shuffle: arr => {
      const b = [...arr];
      for (let i = b.length - 1; i > 0; i--) {
        const j = Math.floor(gen() * (i + 1));
        [b[i], b[j]] = [b[j], b[i]];
      }
      return b;
    }
  };
}
let _battleSeed = 1;
let _userDefinedSeed = 1;
let _globalRng = createRNG(_battleSeed);
function seedEngine({
  uidPrefix,
  world,
  user
}) {
  _uidP = uidPrefix;
  _battleSeed = world;
  _userDefinedSeed = user;
  _globalRng = createRNG(world);
  _combatRng = createRNG(world);
}
function setUserSeed(s) {
  _userDefinedSeed = s;
}
function seedBattle(s) {
  _battleSeed = s;
  freezeCombatRng(0);
}
const rng = (a, b) => _globalRng.int(a, b);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const shuffle = a => _globalRng.shuffle(a);
let _combatRng = createRNG(_battleSeed);
function freezeCombatRng(seq) {
  _combatRng = createRNG(hash32(`${_battleSeed}:combat:${seq}`));
}
function combatChance(pct) {
  return _combatRng.chance(pct);
}
function combatInt(a, b) {
  return _combatRng.int(a, b);
}
function equipRNG(dropId) {
  return _drop ? createRNG(seedOf(_drop.seed, "e", _drop.j++)) : createRNG(hash32(`${_battleSeed}:equip:${dropId || uid()}`));
}
const RARITIES = ["common", "uncommon", "rare", "epic", "legend", "mythic"];
const R_NAME = {
  common: "Common",
  uncommon: "Uncommon",
  rare: "Rare",
  epic: "Epic",
  legend: "Legendary",
  mythic: "Mythic"
};
const R_CP = {
  common: 1,
  uncommon: 2,
  rare: 4,
  epic: 8,
  legend: 16,
  mythic: 28
};
const RARITY_MULT = {
  common: 0.85,
  uncommon: 0.90,
  rare: 1.0,
  epic: 1.10,
  legend: 1.20,
  mythic: 1.30
};
const EFFECTS = {
  burn: {
    id: "burn",
    kind: "debuff",
    name: "Burn",
    icon: "🔥",
    tag: "tag-dot",
    desc: "Deals 18% of the hit that caused it, every turn for 3 turns. It does not stack: a new Burn starts the 3 turns again.",
    dur: 3
  },
  poison: {
    id: "poison",
    kind: "debuff",
    name: "Poison",
    icon: "☠",
    tag: "tag-dot",
    desc: "Toxic DoT: DMG per turn scales with stack count (max 5). Each stack lasts 3t; on expiry, loses 1 stack. Detonate consumes all stacks for TRUE DMG.",
    dur: 3
  },
  stun: {
    id: "stun",
    kind: "debuff",
    name: "Stun",
    icon: "💫",
    tag: "tag-cc",
    desc: "Hard CC: target loses next turn entirely. Cannot act or use skills.",
    dur: 1
  },
  def_up: {
    id: "def_up",
    kind: "buff",
    name: "DEF Up",
    icon: "\uE058",
    tag: "tag-def",
    desc: "Buff: increases DEF stat for 3 turns. Reduces incoming damage.",
    dur: 3
  },
  atk_up: {
    id: "atk_up",
    kind: "buff",
    name: "ATK Up",
    icon: "\uE057",
    tag: "tag-atk",
    desc: "Buff: increases ATK by 10% for 2 turns.",
    dur: 2
  },
  spd_down: {
    id: "spd_down",
    kind: "debuff",
    name: "SPD Down",
    icon: "🐌",
    tag: "tag-spd",
    desc: "Debuff: reduces SPD by 20% for 2 turns. The CR gauge fills slower, so the target gets fewer turns.",
    dur: 2
  },
  cr_push: {
    id: "cr_push",
    kind: "instant",
    name: "CR Push",
    icon: "⏩",
    tag: "tag-spd",
    desc: "Instant: raises the CR gauge, so the unit acts sooner (CR 100 = its turn).",
    dur: 0
  },
  cr_delay: {
    id: "cr_delay",
    kind: "instant",
    name: "CR Delay",
    icon: "⏪",
    tag: "tag-cc",
    desc: "Instant: lowers the target's CR gauge by 25 (down to −50), so it acts later.",
    dur: 0
  },
  reflect: {
    id: "reflect",
    kind: "buff",
    name: "Reflect",
    icon: "\uE0A7",
    tag: "tag-def",
    desc: "Buff: returns 28% of the DMG of the next hit to the attacker, then ends.",
    dur: 2
  },
  atk_down: {
    id: "atk_down",
    kind: "debuff",
    name: "ATK Down",
    icon: "⬇",
    tag: "tag-cc",
    desc: "Debuff: reduces ATK by 12% for 2 turns. Lowers damage output.",
    dur: 2
  },
  heal_block: {
    id: "heal_block",
    kind: "debuff",
    name: "Heal Block",
    icon: "🚫",
    tag: "tag-eff",
    desc: "Debuff: prevents all healing (lifesteal, regen, skills) for 2 turns.",
    dur: 2
  },
  shield: {
    id: "shield",
    kind: "buff",
    name: "Shield",
    icon: "🔷",
    tag: "tag-def",
    desc: "Barrier: absorbs incoming DMG before HP. Shown in blue on the HP bar. Stays until it is used up or the wave ends.",
    dur: 3
  },
  def_break: {
    id: "def_break",
    kind: "debuff",
    name: "DEF Break",
    icon: "💔",
    tag: "tag-eff",
    desc: "The target takes 50% more damage for 2 turns.",
    dur: 2
  },
  eff_resist: {
    id: "eff_resist",
    kind: "buff",
    name: "Fortify",
    icon: "🏛",
    tag: "tag-def",
    desc: "Buff: immunity to enemy debuffs while active (Sage 6pc: your first turn of each wave).",
    dur: 2
  },
  dual_atk: {
    id: "dual_atk",
    kind: "passive",
    name: "Dual Attack",
    icon: "\uE05C",
    tag: "tag-atk",
    desc: "Passive: 30% chance to attack again after basic attack (S1) at 70% DMG.",
    dur: 0
  },
  counter_atk: {
    id: "counter_atk",
    kind: "passive",
    name: "Counter",
    icon: "↩",
    tag: "tag-def",
    desc: "Passive: when hit, may strike back at the attacker with the damage of S1, without its effects. The higher the chance, the lighter each blow.",
    dur: 3
  },
  afterimage: {
    id: "afterimage",
    kind: "debuff",
    name: "Afterimage",
    icon: "🔮",
    tag: "tag-cc",
    desc: "Mark (max 3 stacks, 3t): does not deal DMG directly. Each stack increases Clone Bomb damage by +8%. Refreshes duration on new stack.",
    dur: 3,
    maxStacks: 3,
    hasSvgIcon: true
  },
  clone: {
    id: "clone",
    kind: "buff",
    name: "Shadow Clone",
    icon: "👻",
    tag: "tag-def",
    desc: "Buff: a shadow with its own HP takes the enemy hits meant for you until it is destroyed. Phantom Severance arts use it for extra strikes.",
    dur: 0
  },
  dodge_eff: {
    id: "dodge_eff",
    kind: "buff",
    name: "Dodge",
    icon: "💨",
    tag: "tag-spd",
    desc: "Buff: chance to completely evade an incoming attack, taking 0 DMG.",
    dur: 3
  },
  nullify: {
    id: "nullify",
    kind: "buff",
    name: "Nullify",
    icon: "🚫",
    tag: "tag-def",
    desc: "Mirage set: after a dodge, the next incoming hit is also evaded.",
    dur: 2
  },
  detonate: {
    id: "detonate",
    kind: "instant",
    name: "Detonate",
    icon: "\uE05B",
    tag: "tag-dot",
    desc: "Instant: deals TRUE DMG (ignores DEF), +35% for each turn of Burn, each stack of Poison, and for SPD Down, Stun and DEF Break. Burn and Poison are used up, the others stay.",
    dur: 0
  },
  def_shield: {
    id: "def_shield",
    kind: "instant",
    name: "DEF Shield",
    icon: "\uE05D",
    tag: "tag-def",
    desc: "Grants shield based on %DEF and applies DEF Up buff simultaneously.",
    dur: 0
  },
  enraged: {
    id: "enraged",
    kind: "buff",
    name: "Enraged",
    icon: "🔥",
    tag: "tag-atk",
    desc: "Boss passive: triggers when HP drops below 30%. Permanently +50% ATK.",
    dur: 0
  },
  provoke: {
    id: "provoke",
    kind: "debuff",
    name: "Provoke",
    icon: "❗",
    tag: "tag-def",
    desc: "Provoked: the enemy may only use its basic attack on its next turn.",
    dur: 0
  },
  immortality: {
    id: "immortality",
    kind: "buff",
    name: "Immortality",
    icon: "\uE05A",
    tag: "tag-def",
    desc: "One-time: survives the first lethal hit with 1HP. Consumed after triggering.",
    dur: 0
  },
  regen: {
    id: "regen",
    kind: "buff",
    name: "Regen",
    icon: "💚",
    tag: "tag-hp",
    desc: "Buff: heals a share of max HP at the start of each turn.",
    dur: 3
  },
  def_down: {
    id: "def_down",
    kind: "debuff",
    name: "DEF Down",
    icon: "📉",
    tag: "tag-def",
    desc: "Debuff: lowers DEF by a set percentage for a few turns.",
    dur: 2
  },
  shred: {
    id: "shred",
    kind: "debuff",
    name: "Armor Shred",
    icon: "\uE0A6",
    tag: "tag-def",
    desc: "Debuff: each stack strips DEF; stacks stay for the wave.",
    dur: 0
  },
  heal: {
    id: "heal",
    kind: "instant",
    name: "Heal",
    icon: "✚",
    tag: "tag-hp",
    desc: "Instant: restores HP right away.",
    dur: 0
  },
  lifesteal: {
    id: "lifesteal",
    kind: "instant",
    name: "Lifesteal",
    icon: "🩸",
    tag: "tag-hp",
    desc: "Instant: heals you for part of the damage this skill deals.",
    dur: 0
  },
  pierce: {
    id: "pierce",
    kind: "passive",
    name: "Pierce",
    icon: "🗡",
    tag: "tag-atk",
    desc: "Ignores the target's DEF, fully or in part.",
    dur: 0
  },
  cleanse: {
    id: "cleanse",
    kind: "instant",
    name: "Cleanse",
    icon: "✨",
    tag: "tag-eff",
    desc: "Instant: removes all your debuffs.",
    dur: 0
  },
  execute: {
    id: "execute",
    kind: "passive",
    name: "Execute",
    icon: "💀",
    tag: "tag-atk",
    desc: "Deals more damage to targets with low HP.",
    dur: 0
  },
  revive: {
    id: "revive",
    kind: "passive",
    name: "Revive",
    icon: "🔁",
    tag: "tag-hp",
    desc: "Passive: comes back to life once with 30% HP.",
    dur: 0
  },
  aoe_resist: {
    id: "aoe_resist",
    kind: "passive",
    name: "AoE Resist",
    icon: "🔰",
    tag: "tag-def",
    desc: "Passive: takes 50% damage from AoE and semi-AoE skills.",
    dur: 0
  },
  dmg_reduce: {
    id: "dmg_reduce",
    kind: "passive",
    name: "Damage Reduction",
    icon: "🛡",
    tag: "tag-def",
    desc: "Passive: every hit you take is lowered by a set percentage. Above 40% the gain shrinks, and it never goes past 50%.",
    dur: 0
  },
  clone_bomb: {
    id: "clone_bomb",
    kind: "instant",
    name: "Clone Bomb",
    icon: "💥",
    tag: "tag-dot",
    desc: "Instant: destroys your Shadow Clone and hits every enemy for 1.6× the HP the Clone has lost, at least 20% of its max HP. Each Afterimage stack on a target adds 8%.",
    dur: 0
  },
  hp_cost: {
    id: "hp_cost",
    kind: "instant",
    name: "HP Cost",
    icon: "❤",
    tag: "tag-hp",
    desc: "Instant: the skill costs 20% of your max HP; a Shield pays up to half of it. It never takes you below 1 HP.",
    dur: 0
  }
};
const ALL_STATS = ["hpFlat", "hpPct", "atkFlat", "atkPct", "defFlat", "defPct", "critR", "critD", "spd", "eff", "effRes"];
const STAT_LABEL = {
  hpFlat: "HP+",
  hpPct: "HP%",
  atkFlat: "ATK+",
  atkPct: "ATK%",
  defFlat: "DEF+",
  defPct: "DEF%",
  critR: "CRT%",
  critD: "CDM%",
  spd: "SPD+",
  eff: "EFF%",
  effRes: "RES%",
  cp: "CP"
};
const RARITY_CONFIG = {
  common: {
    maxLv: 3,
    subCount: 1,
    milestones: [3]
  },
  uncommon: {
    maxLv: 6,
    subCount: 2,
    milestones: [3, 6]
  },
  rare: {
    maxLv: 9,
    subCount: 3,
    milestones: [3, 6, 9]
  },
  epic: {
    maxLv: 15,
    subCount: 3,
    hiddenAt: 12,
    milestones: [3, 6, 9, 12, 15]
  },
  legend: {
    maxLv: 15,
    subCount: 4,
    milestones: [3, 6, 9, 12, 15]
  },
  mythic: {
    maxLv: 15,
    subCount: 4,
    milestones: [3, 6, 9, 12, 15]
  }
};
const DUST_COST = [0, 2, 3, 5, 7, 10, 13, 17, 22, 26, 30, 34, 38, 42, 48, 55];
const EQUIP_SLOTS = [{
  id: "helmet",
  name: "Helmet",
  icon: "\uE026"
}, {
  id: "weapon",
  name: "Sword",
  icon: "\uE027"
}, {
  id: "armor",
  name: "Armor",
  icon: "\uE028"
}, {
  id: "ring",
  name: "Ring",
  icon: "\uE029"
}, {
  id: "necklace",
  name: "Amulet",
  icon: "\uE02A"
}, {
  id: "boots",
  name: "Boots",
  icon: "\uE02B"
}];
const SLOT_MAIN = {
  weapon: ["atkFlat"],
  helmet: ["hpFlat"],
  armor: ["defFlat"],
  boots: ["hpPct", "defPct", "atkPct", "spd"],
  necklace: ["hpPct", "defPct", "atkPct", "critR", "critD", "effRes", "eff"],
  ring: ["hpPct", "defPct", "atkPct", "critR", "critD", "effRes", "eff"]
};
const SLOT_SUBS = {
  weapon: ["hpFlat", "hpPct", "atkPct", "spd", "critR", "critD", "effRes", "eff"],
  helmet: ["hpPct", "atkFlat", "atkPct", "defFlat", "defPct", "critR", "critD", "effRes", "eff"],
  armor: ["hpFlat", "hpPct", "defPct", "spd", "critR", "critD", "effRes", "eff"],
  boots: ["hpFlat", "hpPct", "defFlat", "defPct", "atkFlat", "atkPct", "spd", "critR", "critD", "effRes", "eff"],
  necklace: ["hpFlat", "hpPct", "defFlat", "defPct", "atkFlat", "atkPct", "spd", "critR", "critD", "effRes", "eff"],
  ring: ["hpFlat", "hpPct", "defFlat", "defPct", "atkFlat", "atkPct", "spd", "critR", "critD", "effRes", "eff"]
};
const MAINSTAT_TABLE = {
  hpPct: [8, 10, 12, 14, 16, 19, 21, 23, 25, 27, 29, 31, 34, 36, 38, 40],
  defPct: [8, 10, 12, 14, 16, 19, 21, 23, 25, 27, 29, 31, 34, 36, 38, 40],
  atkPct: [8, 10, 12, 14, 16, 19, 21, 23, 25, 27, 29, 31, 34, 36, 38, 40],
  eff: [8, 10, 12, 14, 16, 19, 21, 23, 25, 27, 29, 31, 34, 36, 38, 40],
  effRes: [8, 10, 12, 14, 16, 19, 21, 23, 25, 27, 29, 31, 34, 36, 38, 40],
  spd: [8, 10, 12, 14, 16, 19, 21, 23, 25, 27, 29, 31, 34, 36, 38, 40],
  critD: [13, 16, 20, 23, 27, 30, 34, 37, 40, 44, 47, 51, 54, 58, 61, 65],
  critR: [11, 14, 17, 20, 23, 26, 29, 31, 34, 37, 40, 43, 46, 49, 52, 55],
  atkFlat: [100, 127, 153, 180, 207, 233, 260, 287, 313, 340, 367, 393, 420, 447, 473, 500],
  hpFlat: [540, 684, 828, 972, 1116, 1260, 1404, 1548, 1692, 1836, 1980, 2124, 2268, 2412, 2556, 2700],
  defFlat: [60, 76, 92, 108, 124, 140, 156, 172, 188, 204, 220, 236, 252, 268, 284, 300]
};
const MAIN_RAR = {
  common: .6,
  uncommon: .68,
  rare: .76,
  epic: .84,
  legend: .92,
  mythic: 1
};
const ENHANCE_K = 1.08,
  ENHANCE_COST = {
    mythic: 4,
    legend: 2
  };
const STAT_INCREASE = {
  hpFlat: [160, 229],
  hpPct: [5, 9],
  atkFlat: [34, 53],
  atkPct: [5, 9],
  defFlat: [28, 40],
  defPct: [5, 9],
  critR: [3, 6],
  critD: [4, 8],
  spd: [1, 5],
  eff: [5, 9],
  effRes: [5, 9]
};
const BASE_MAIN = {
  common: {
    hpFlat: [160, 229],
    hpPct: [5, 9],
    atkFlat: [34, 53],
    atkPct: [5, 9],
    defFlat: [28, 40],
    defPct: [5, 9],
    critR: [3, 6],
    critD: [4, 8],
    spd: [1, 5],
    eff: [5, 9],
    effRes: [5, 9]
  },
  uncommon: {
    hpFlat: [200, 290],
    hpPct: [6, 11],
    atkFlat: [42, 66],
    atkPct: [6, 11],
    defFlat: [35, 50],
    defPct: [6, 11],
    critR: [4, 7],
    critD: [5, 10],
    spd: [2, 6],
    eff: [6, 11],
    effRes: [6, 11]
  },
  rare: {
    hpFlat: [260, 370],
    hpPct: [8, 14],
    atkFlat: [54, 85],
    atkPct: [8, 14],
    defFlat: [44, 64],
    defPct: [8, 14],
    critR: [5, 9],
    critD: [7, 13],
    spd: [3, 8],
    eff: [8, 14],
    effRes: [8, 14]
  },
  epic: {
    hpFlat: [340, 480],
    hpPct: [10, 18],
    atkFlat: [70, 110],
    atkPct: [10, 18],
    defFlat: [56, 82],
    defPct: [10, 18],
    critR: [6, 11],
    critD: [9, 16],
    spd: [4, 10],
    eff: [10, 18],
    effRes: [10, 18]
  },
  legend: {
    hpFlat: [440, 620],
    hpPct: [13, 23],
    atkFlat: [90, 142],
    atkPct: [13, 23],
    defFlat: [72, 106],
    defPct: [13, 23],
    critR: [8, 14],
    critD: [12, 20],
    spd: [5, 12],
    eff: [13, 23],
    effRes: [13, 23]
  },
  mythic: {
    hpFlat: [560, 800],
    hpPct: [16, 28],
    atkFlat: [114, 180],
    atkPct: [16, 28],
    defFlat: [92, 136],
    defPct: [16, 28],
    critR: [10, 17],
    critD: [15, 25],
    spd: [6, 15],
    eff: [16, 28],
    effRes: [16, 28]
  }
};
const BASE_SUB = {
  common: {
    hpFlat: [80, 115],
    hpPct: [3, 5],
    atkFlat: [17, 27],
    atkPct: [3, 5],
    defFlat: [14, 20],
    defPct: [3, 5],
    critR: [2, 3],
    critD: [2, 4],
    spd: [1, 3],
    eff: [3, 5],
    effRes: [3, 5]
  },
  uncommon: {
    hpFlat: [96, 138],
    hpPct: [3, 6],
    atkFlat: [20, 32],
    atkPct: [3, 6],
    defFlat: [17, 24],
    defPct: [3, 6],
    critR: [2, 4],
    critD: [3, 5],
    spd: [1, 3],
    eff: [3, 6],
    effRes: [3, 6]
  },
  rare: {
    hpFlat: [112, 161],
    hpPct: [4, 7],
    atkFlat: [24, 37],
    atkPct: [4, 7],
    defFlat: [20, 28],
    defPct: [4, 7],
    critR: [2, 4],
    critD: [3, 6],
    spd: [1, 4],
    eff: [4, 7],
    effRes: [4, 7]
  },
  epic: {
    hpFlat: [128, 184],
    hpPct: [4, 8],
    atkFlat: [27, 42],
    atkPct: [4, 8],
    defFlat: [22, 32],
    defPct: [4, 8],
    critR: [3, 5],
    critD: [3, 7],
    spd: [1, 4],
    eff: [4, 8],
    effRes: [4, 8]
  },
  legend: {
    hpFlat: [144, 207],
    hpPct: [5, 9],
    atkFlat: [30, 47],
    atkPct: [5, 9],
    defFlat: [25, 36],
    defPct: [5, 9],
    critR: [3, 6],
    critD: [4, 8],
    spd: [1, 5],
    eff: [5, 9],
    effRes: [5, 9]
  },
  mythic: {
    hpFlat: [160, 229],
    hpPct: [5, 9],
    atkFlat: [34, 53],
    atkPct: [5, 9],
    defFlat: [28, 40],
    defPct: [5, 9],
    critR: [3, 6],
    critD: [4, 8],
    spd: [1, 5],
    eff: [5, 9],
    effRes: [5, 9]
  }
};
const EQUIP_SETS = [{
  id: "dragon",
  name: "Dragon",
  color: "#ff6633",
  icon: "\uE02C",
  tags: ["tag-atk"],
  b2: {
    atkPct: 15
  },
  b4: {
    atkPct: 36,
    pierce: 10,
    defBreak: 1
  },
  b6: {
    atkPct: 70,
    critR: 12,
    pierce: 18,
    defBreak: 2
  }
}, {
  id: "guardian",
  name: "Guardian",
  color: "#44bbaa",
  icon: "\uE02D",
  tags: ["tag-hp", "tag-def"],
  b2: {
    hpPct: 14,
    hpRegen: 1
  },
  b4: {
    hpPct: 24,
    defPct: 10,
    hpRegen: 2
  },
  b6: {
    hpPct: 34,
    defPct: 16,
    dmgReduce: 6,
    hpRegen: 3
  }
}, {
  id: "phoenix",
  name: "Phoenix",
  color: "#ffaa33",
  icon: "\uE02E",
  tags: ["tag-spd"],
  b2: {
    spd: 12
  },
  b4: {
    spd: 26,
    atkPct: 14
  },
  b6: {
    spd: 42,
    atkPct: 36,
    extraTurn: 15
  }
}, {
  id: "immortal",
  name: "Indomitable",
  color: "#cc88ff",
  icon: "\uE02F",
  tags: ["tag-hp", "tag-atk"],
  b2: {
    hpPct: 10,
    atkPct: 10
  },
  b4: {
    hpPct: 18,
    atkPct: 18,
    spd: 6
  },
  b6: {
    hpPct: 26,
    atkPct: 26,
    defPct: 26,
    spd: 10,
    lifesteal: 5,
    dualAtk: 15
  }
}, {
  id: "shadow",
  name: "Shadow",
  color: "#8866cc",
  icon: "\uE030",
  tags: ["tag-crt"],
  b2: {
    critR: 8,
    critD: 10
  },
  b4: {
    critR: 14,
    critD: 42
  },
  b6: {
    critR: 22,
    critD: 110,
    atkPct: 42
  }
}, {
  id: "jade",
  name: "Jade",
  color: "#66ccaa",
  icon: "\uE031",
  tags: ["tag-def", "tag-hp"],
  b2: {
    defPct: 15
  },
  b4: {
    defPct: 24,
    hpPct: 15,
    effRes: 12
  },
  b6: {
    defPct: 36,
    hpPct: 24,
    reflect: 20,
    effRes: 18,
    dmgReduce: 6
  }
}, {
  id: "berserker",
  name: "Berserker",
  color: "#ff2233",
  icon: "\uE032",
  tags: ["tag-atk", "tag-hp"],
  b2: {
    atkPct: 18,
    hpPct: -5
  },
  b4: {
    atkPct: 34,
    hpPct: -8,
    critD: 15,
    lifesteal: 8
  },
  b6: {
    atkPct: 52,
    hpPct: -12,
    critD: 30,
    lifesteal: 16
  }
}, {
  id: "gambler",
  name: "Gambler",
  color: "#ffdd00",
  icon: "\uE033",
  tags: ["tag-crt", "tag-eff"],
  b2: {
    critR: 10,
    eff: 8
  },
  b4: {
    critR: 16,
    defPct: -8,
    critD: 25
  },
  b6: {
    critR: 24,
    defPct: -10,
    critD: 72,
    atkPct: 32,
    extraTurn: 20
  }
}, {
  id: "sage",
  name: "Sage",
  color: "#88ddff",
  icon: "\uE034",
  tags: ["tag-eff"],
  b2: {
    eff: 15,
    effRes: 10
  },
  b4: {
    eff: 24,
    effRes: 16,
    spd: 14
  },
  b6: {
    eff: 36,
    effRes: 28,
    spd: 32,
    atkPct: 34,
    fortify: 1
  }
}, {
  id: "phantom",
  name: "Phantom",
  color: "#aa55ee",
  icon: "\uE035",
  tags: ["tag-spd", "tag-crt"],
  b2: {
    spd: 10,
    critR: 8
  },
  b4: {
    spd: 18,
    critR: 12,
    pierce: 8
  },
  b6: {
    spd: 34,
    critR: 18,
    critD: 55,
    pierce: 14,
    atkPct: 10
  }
}, {
  id: "aegis",
  name: "Aegis",
  color: "#4488ff",
  icon: "\uE036",
  tags: ["tag-def", "tag-hp"],
  b2: {
    hpPct: 15,
    shieldPct: 8
  },
  b4: {
    hpPct: 25,
    defPct: 12,
    shieldPct: 16
  },
  b6: {
    hpPct: 36,
    defPct: 22,
    shieldPct: 34,
    dmgReduce: 8
  }
}, {
  id: "warlord",
  name: "Warlord",
  color: "#dd8833",
  icon: "\uE037",
  tags: ["tag-atk", "tag-def"],
  b3: {
    atkPct: 15,
    defPct: 12,
    counterChance: 12
  },
  b6: {
    atkPct: 32,
    defPct: 24,
    counterChance: 28,
    dodgeChance: 6
  }
}, {
  id: "mirage",
  name: "Mirage",
  color: "#bb66ff",
  icon: "\uE038",
  tags: ["tag-spd", "tag-eff"],
  b2: {
    dodgeChance: 8,
    spd: 10
  },
  b4: null,
  b6: {
    dodgeChance: 20,
    spd: 26,
    atkPct: 15,
    nullifyOnDodge: 1
  }
}];
const REFLECT_DEF = 25;
const MAX_CHAR_LV = 100;
const EXP_FOR = lv => Math.floor((50 + lv * 42 + lv * lv * 1.6) * (1 + 1.2 * lv / 100));
const HP_PER_LV = lv => Math.floor(35 + Math.sqrt(Math.max(1, lv)) * 8);
const ATK_PER_LV = lv => Math.floor(4 + Math.sqrt(Math.max(1, lv)) * .7);
const DEF_PER_LV = lv => Math.floor(1.2 + Math.sqrt(Math.max(1, lv)) * .35);
const REALMS = ["Novice", "Wayfarer", "Warrior", "Valiant", "Stalwart", "Paragon", "Hero", "Grandmaster", "Fabled", "Everlasting"];
const PILL_NAMES = ["Wayfarer Crest", "Warrior Crest", "Valiant Crest", "Stalwart Crest", "Paragon Crest", "Hero Crest", "Grandmaster Crest", "Fabled Crest", "Everlasting Crest"];
const SKILLBOOK_ICONS = ["\uE08E", "\uE08F", "\uE090"];
const PILL_ICONS = ["\uE085", "\uE086", "\uE087", "\uE088", "\uE089", "\uE08A", "\uE08B", "\uE08C", "\uE08D"];
const MAX_MASTERY = 100;
const MASTERY_EXP_FOR = lv => Math.floor(20 + lv * 15 + lv * lv * 0.8);
const STORY_REC = [120, 450, 710, 920, 1180, 1520, 1870, 2120, 2330, 2970];
const ELEMENTS = [{
  id: "fire",
  name: "Fire",
  wuxing: "Fire",
  color: "#e0674a",
  icon: "\uE04C",
  counters: "metal",
  weakTo: "water",
  desc: "Counters Metal, weak to Water. +burn DMG.",
  masteryBonus: [{
    lv: 10,
    b: {
      atkPct: 6
    }
  }, {
    lv: 20,
    b: {
      burnDmg: 12,
      atkPct: 4
    }
  }, {
    lv: 30,
    b: {
      atkPct: 10
    }
  }, {
    lv: 40,
    b: {
      elemCrit: 10,
      critD: 8
    }
  }, {
    lv: 50,
    b: {
      atkPct: 12,
      critD: 10
    }
  }, {
    lv: 60,
    b: {
      pierce: 10,
      hpRegen: 1
    }
  }, {
    lv: 70,
    b: {
      burnDmg: 25,
      atkPct: 6
    }
  }, {
    lv: 80,
    b: {
      atkPct: 10,
      critD: 12,
      dodgeChance: 3
    }
  }, {
    lv: 90,
    b: {
      pierce: 10
    }
  }, {
    lv: 100,
    b: {
      elemDmg: 25
    }
  }]
}, {
  id: "water",
  name: "Water",
  wuxing: "Water",
  color: "#4f8fe0",
  icon: "\uE04D",
  counters: "fire",
  weakTo: "earth",
  desc: "Counters Fire, weak to Earth. +heal.",
  masteryBonus: [{
    lv: 10,
    b: {
      hpPct: 5
    }
  }, {
    lv: 20,
    b: {
      healPow: 8
    }
  }, {
    lv: 30,
    b: {
      hpPct: 8
    }
  }, {
    lv: 40,
    b: {
      dmgReduce: 3
    }
  }, {
    lv: 50,
    b: {
      hpPct: 8,
      defPct: 5
    }
  }, {
    lv: 60,
    b: {
      highHpAtk: 8
    }
  }, {
    lv: 70,
    b: {
      spd: 6,
      dodgeChance: 2
    }
  }, {
    lv: 80,
    b: {
      hpPct: 6,
      defPct: 6
    }
  }, {
    lv: 90,
    b: {
      dmgReduce: 3
    }
  }, {
    lv: 100,
    b: {
      elemHeal: 25
    }
  }]
}, {
  id: "wood",
  name: "Wood",
  wuxing: "Wood",
  color: "#5fb35a",
  icon: "\uE04E",
  counters: "earth",
  weakTo: "metal",
  desc: "Counters Earth, weak to Metal. +DoT & debuffs.",
  masteryBonus: [{
    lv: 10,
    b: {
      eff: 8,
      atkPct: 4
    }
  }, {
    lv: 20,
    b: {
      dotDmg: 15
    }
  }, {
    lv: 30,
    b: {
      eff: 12,
      atkPct: 8
    }
  }, {
    lv: 40,
    b: {
      effRes: 10,
      hpPct: 8
    }
  }, {
    lv: 50,
    b: {
      eff: 15,
      atkPct: 12
    }
  }, {
    lv: 60,
    b: {
      dotDmg: 25,
      atkPct: 6
    }
  }, {
    lv: 70,
    b: {
      effRes: 10,
      spd: 8,
      dotSlow: 5
    }
  }, {
    lv: 80,
    b: {
      eff: 12,
      atkPct: 14
    }
  }, {
    lv: 90,
    b: {
      dotDmg: 30,
      hpPct: 8
    }
  }, {
    lv: 100,
    b: {
      elemDot: 40,
      elemDmg: 15
    }
  }]
}, {
  id: "metal",
  name: "Metal",
  wuxing: "Metal",
  color: "#c9cdd3",
  icon: "\uE04F",
  counters: "wood",
  weakTo: "fire",
  desc: "Counters Wood, weak to Fire. +DEF penetration & DEF→ATK.",
  masteryBonus: [{
    lv: 10,
    b: {
      defPct: 8
    }
  }, {
    lv: 20,
    b: {
      pierce: 8
    }
  }, {
    lv: 30,
    b: {
      defPct: 10,
      atkPct: 6
    }
  }, {
    lv: 40,
    b: {
      critD: 14
    }
  }, {
    lv: 50,
    b: {
      defPct: 12,
      atkPct: 12
    }
  }, {
    lv: 60,
    b: {
      pierce: 12
    }
  }, {
    lv: 70,
    b: {
      critD: 16,
      armorShred: 3
    }
  }, {
    lv: 80,
    b: {
      defPct: 12,
      atkPct: 12
    }
  }, {
    lv: 90,
    b: {
      pierce: 14
    }
  }, {
    lv: 100,
    b: {
      defAtk: 30,
      elemDmg: 8
    }
  }]
}, {
  id: "earth",
  name: "Earth",
  wuxing: "Earth",
  color: "#c99a4e",
  icon: "\uE050",
  counters: "water",
  weakTo: "wood",
  desc: "Counters Water, weak to Wood. +HP and sustain.",
  masteryBonus: [{
    lv: 10,
    b: {
      hpPct: 5
    }
  }, {
    lv: 20,
    b: {
      defPct: 6
    }
  }, {
    lv: 30,
    b: {
      hpPct: 7
    }
  }, {
    lv: 40,
    b: {
      lifesteal: 2
    }
  }, {
    lv: 50,
    b: {
      hpPct: 7,
      defPct: 7
    }
  }, {
    lv: 60,
    b: {
      defAtk: 6
    }
  }, {
    lv: 70,
    b: {
      counterChance: 5
    }
  }, {
    lv: 80,
    b: {
      hpPct: 6,
      defPct: 6
    }
  }, {
    lv: 90,
    b: {
      dmgReduce: 3
    }
  }, {
    lv: 100,
    b: {
      hpShield: 5
    }
  }]
}];
const ELEM_TITLES = {
  fire: ["Ember Novice", "Flamekeeper", "Pyre Knight", "Blaze Commander", "Sacred Flame"],
  water: ["River Scout", "Tide Runner", "Wave Captain", "Fleet Admiral", "Riverbond Elder"],
  wood: ["Sapling Scout", "Trailwarden", "Grove Ranger", "High Warden", "Heart of the Wood"],
  metal: ["Apprentice Smith", "Journeyman", "Bladesmith", "Forgemaster", "Silver Hand"],
  earth: ["Quarry Hand", "Wallguard", "Shieldbearer", "Mountain Chief", "Stone King"]
};
const ELEM_ICON = {
  fire: "🔥",
  water: "🌊",
  wood: "🌿",
  metal: "⚔",
  earth: "🏔"
};
const ELEM_UP = 1.12,
  ELEM_DOWN = 0.92;
const ELEM_COUNTER_MAP = {
  fire: "metal",
  metal: "wood",
  wood: "earth",
  earth: "water",
  water: "fire"
};
const BOSS_ELEMS = ["fire", "water", "wood", "metal", "earth", "fire", "water", "wood", "metal", "earth"];
const _pow = q => m => ({
  ...m,
  power: +(m.power * (1 + q / 100)).toFixed(3)
});
const ART_KIT = (() => {
  const set = o => m => ({
      ...m,
      ...o
    }),
    add = (k, v, from = 0) => m => ({
      ...m,
      [k]: (m[k] || from) + v
    }),
    less = (n, min = 1) => m => ({
      ...m,
      cd: Math.max(min, m.cd - n)
    }),
    all = (...f) => m => f.reduce((x, g) => g(x), m);
  const crit = (a, b) => all(add("bonusCrit", a), add("bonusCritD", b)),
    eff = (id, c) => set({
      eff: id,
      effChance: c
    }),
    eff2 = (id, c) => set({
      eff2: id,
      eff2Chance: c
    }),
    area = q => all(set({
      aoe: true
    }), _pow(q));
  const HALF = {
      5: 8,
      10: 15,
      15: 25
    },
    half = f => ({
      half: f
    });
  const tbl = (...rows) => Object.fromEntries(rows.map(([n1, a, n2, b], i) => {
    const L = [5, 10, 15][i],
      f = x => typeof x === "number" ? _pow(x) : x.half ? all(x.half, _pow(HALF[L])) : x;
    return [L, [{
      n: n1,
      f: f(a)
    }, {
      n: n2,
      f: f(b)
    }]];
  }));
  const art = (s1, s2, s3) => ({
    0: s1,
    1: s2,
    2: s3
  });
  return {
    set,
    add,
    less,
    all,
    crit,
    eff,
    eff2,
    area,
    HALF,
    half,
    tbl,
    art
  };
})();
const MARTIAL_SCHOOLS = [];
{
  const {
    add,
    less,
    all,
    eff,
    area,
    half,
    tbl,
    art
  } = ART_KIT;
  MARTIAL_SCHOOLS.push({
    id: "thunder",
    name: "Thunder Sword",
    color: "#66aaff",
    scaleStat: "atk",
    tags: ["tag-atk", "tag-cc"],
    desc: "Fast ATK damage that hits every enemy and can Stun them all.",
    moves: [{
      id: "t1",
      name: "Thunder Slash",
      icon: "\uE001",
      type: "atk",
      power: 2.44,
      cd: 0,
      aoe: false,
      desc: "Quick slash (ATK)",
      eff: null
    }, {
      id: "t2",
      name: "Storm Wave",
      icon: "\uE002",
      type: "aoe_chain",
      power: 0.76,
      cd: 4,
      aoe: true,
      desc: "Chain AoE (ATK). 30% SPD Down. Pre-heal 5%",
      eff: "spd_down",
      effChance: 30,
      proactiveHeal: 5
    }, {
      id: "t3",
      name: "Thunder Wrath",
      icon: "\uE003",
      type: "aoe_stun",
      power: 1.18,
      cd: 7,
      aoe: true,
      desc: "AoE + 40% Stun (ATK)",
      eff: "stun",
      effChance: 40
    }],
    branches: art(tbl(["Surge", 18, "Chain", half(eff("spd_down", 35))], ["Voltage", 30, "Paralyze", half(eff("stun", 20))], ["Judgment", 50, "Overload", area(40)]), tbl(["Wide Arc", 15, "Slow Pulse", half(add("effChance", 30))], ["Cascade", 25, "CR Delay", half(add("crDelay", 20))], ["Tempest", 45, "Storm Eye", half(all(less(2), add("effChance", 20)))]), tbl(["Thunder God", 15, "Shock Wave", add("effChance", 15)], ["Wrath", 30, "CR Push", half(add("crPush", 30))], ["Annihilation", 50, "Perma-stun", all(add("effChance", 20), less(2, 2))])),
    riders: [["bonusCrit", 8, 20], ["spd_down", 12, 30], ["stun", 5, 15]]
  });
}
{
  const {
    set,
    add,
    less,
    all,
    crit,
    area,
    half,
    tbl,
    art
  } = ART_KIT;
  MARTIAL_SCHOOLS.push({
    id: "flame",
    name: "Flame Palm",
    color: "#ff7733",
    scaleStat: "atk_elem",
    tags: ["tag-atk", "tag-dot"],
    desc: "Sets enemies on Burn with every strike and adds one heavy single hit.",
    moves: [{
      id: "f1",
      name: "Flame Strike",
      icon: "\uE004",
      type: "burn",
      power: 1.17,
      cd: 0,
      aoe: false,
      desc: "Ignite 3t burn (ATK+Elem). Pre-heal 3%",
      eff: "burn",
      effChance: 100,
      proactiveHeal: 3
    }, {
      id: "f2",
      name: "Meteor Palm",
      icon: "\uE005",
      type: "heavy",
      power: 2.03,
      cd: 4,
      aoe: false,
      desc: "Heavy single hit (ATK+Elem)",
      eff: null
    }, {
      id: "f3",
      name: "Inferno Rain",
      icon: "\uE006",
      type: "semi_aoe_burn",
      power: 1.92,
      cd: 7,
      aoe: false,
      semiAoe: 2,
      desc: "Hit 2 targets (ATK+Elem). 85% Burn.",
      eff: "burn",
      effChance: 85
    }],
    branches: art(tbl(["Scorch", 18, "Ember", half(add("burnDur", 1, 3))], ["Blaze", 28, "Melt", half(add("defShred", 25))], ["Inferno", 50, "Ignition", set({
      detonates: true
    })]), tbl(["Impact", 15, "Shatter", half(crit(10, 20))], ["Devastate", 30, "Execute", half(add("execute", 80))], ["Obliterate", 50, "Meteor Shower", all(less(2, 2), area(-10))]), tbl(["Wildfire", 15, "Spread", half(add("burnDur", 1, 3))], ["Firestorm", 25, "Ash", half(add("defShred", 20))], ["Apocalypse", 45, "Purgatory", half(all(less(2, 2), add("burnDur", 2, 3)))])),
    riders: [["burn", 25, 60], ["bonusCritD", 15, 35], ["defShred", 8, 18]]
  });
}
{
  const {
    set,
    add,
    less,
    crit,
    eff2,
    half,
    tbl,
    art
  } = ART_KIT;
  MARTIAL_SCHOOLS.push({
    id: "void",
    name: "Void Step",
    color: "#cc88ff",
    scaleStat: "spd",
    tags: ["tag-spd", "tag-crt", "tag-eff"],
    desc: "SPD-based strikes that ignore DEF (Pierce) and grant Dodge.",
    moves: [{
      id: "v1",
      name: "Blink Strike",
      icon: "\uE007",
      type: "pierce",
      power: 0.73,
      cd: 0,
      aoe: false,
      desc: "Pierce all DEF (SPD)",
      eff: null
    }, {
      id: "v2",
      name: "Void Clone",
      icon: "\uE008",
      type: "dodge_pierce",
      power: 0.79,
      cd: 5,
      aoe: false,
      desc: "Dodge next + pierce (SPD). Shield 6%HP",
      eff: null,
      proactiveShield: 6
    }, {
      id: "v3",
      name: "Space Rift",
      icon: "\uE009",
      type: "aoe_pierce",
      power: 2.1,
      cd: 7,
      aoe: true,
      desc: "AoE pierce (SPD). CR delay",
      eff: "cr_delay",
      effChance: 60
    }],
    branches: art(tbl(["Phase", 18, "Flicker", half(crit(10, 20))], ["Warp", 28, "Mirage", add("crPush", 15)], ["Dimension", 50, "Shadow Kill", half(add("bonusCritD", 50))]), tbl(["Blur", 15, "Afterimage", set({
      doubleDodge: true
    })], ["Vanish", 25, "Stealth", half(add("bonusCritD", 40))], ["Phantom", 45, "Assassinate", less(2)]), tbl(["Tear", 15, "Warp Field", half(add("effChance", 30))], ["Rift", 30, "Collapse", half(eff2("stun", 25))], ["Oblivion", 50, "Event Horizon", less(3, 2)])),
    riders: [["defIgnore", 15, 30], ["proactiveShield", 1, 5], ["crDelay", 8, 20]]
  });
}
{
  const {
    set,
    add,
    less,
    all,
    half,
    tbl,
    art
  } = ART_KIT;
  MARTIAL_SCHOOLS.push({
    id: "iron",
    name: "Iron Body",
    color: "#88ccff",
    scaleStat: "def",
    tags: ["tag-def", "tag-hp"],
    desc: "Holds the line with DEF Up and Regen, then Stuns enemies around you.",
    moves: [{
      id: "i1",
      name: "Iron Fist",
      icon: "\uE00A",
      type: "def_atk",
      power: 3.44,
      cd: 0,
      aoe: false,
      desc: "DEF punch (DEF+ATK)",
      eff: null
    }, {
      id: "i2",
      name: "Iron Skin",
      icon: "\uE00B",
      type: "buff_def",
      power: 0,
      cd: 4,
      aoe: false,
      desc: "DEF Up 3t + Regen 2%HP/t",
      eff: "def_up",
      effChance: 100,
      hpRegen: 2
    }, {
      id: "i3",
      name: "Quake Fist",
      icon: "\uE00C",
      type: "aoe_def",
      power: 1.7,
      cd: 8,
      aoe: true,
      desc: "AoE (DEF+ATK). 25% Stun",
      eff: "stun",
      effChance: 25
    }],
    branches: art(tbl(["Temper", 18, "Counter", add("counterChance", 10)], ["Harden", 28, "Fortify", half(set({
      defScale: 1.15
    }))], ["Titan", 50, "Unbreakable", half(add("dmgReduce", 12))]), tbl(["Thick Skin", add("buffMult", .2, 1), "Reflect", add("reflectPct", 30)], ["Fortress", add("buffMult", .3, 1), "Taunt", all(set({
      taunt: true
    }), add("hpRegen", 1.5))], ["Aegis", all(add("buffMult", .5, 1), less(2)), "Immunity", all(set({
      cleanse: true
    }), less(2))]), tbl(["Tremor", 15, "Aftershock", add("effChance", 15)], ["Fissure", 25, "CR Delay", half(add("crDelay", 30))], ["Cataclysm", 45, "Earth Shatter", half(less(3, 2))])),
    riders: [["counterChance", 4, 6], ["selfHeal", 1, 4], ["stun", 5, 15]]
  });
}
{
  const {
    add,
    less,
    all,
    eff2,
    half,
    tbl,
    art
  } = ART_KIT;
  MARTIAL_SCHOOLS.push({
    id: "heaven",
    name: "Heaven Canon",
    color: "#ff44aa",
    scaleStat: "hp",
    tags: ["tag-hp"],
    desc: "Damage from max HP that heals you through Lifesteal.",
    moves: [{
      id: "h1",
      name: "Soul Drain",
      icon: "\uE00D",
      type: "drain",
      power: 1.89,
      cd: 0,
      aoe: false,
      desc: "Drain 15% DMG as HP (maxHP)",
      eff: null
    }, {
      id: "h2",
      name: "Death Coil",
      icon: "\uE00E",
      type: "aoe_dot",
      power: 0.94,
      cd: 4,
      aoe: true,
      desc: "AoE DoT (maxHP)",
      eff: "poison",
      effChance: 80
    }, {
      id: "h3",
      name: "Heaven Maw",
      icon: "\uE00F",
      type: "true_drain",
      power: 1.37,
      cd: 8,
      aoe: true,
      desc: "AoE drain all (maxHP)",
      eff: null
    }],
    branches: art(tbl(["Siphon", 18, "Leech", half(add("drainPct", 5, 18))], ["Devour", 30, "Regen", add("regen", 5)], ["Consume", 50, "Soul Link", half(all(add("drainPct", 10, 18), add("regen", 3)))]), tbl(["Curse", 15, "Decay", half(all(add("effChance", 20), add("poisonDur", 1, 3)))], ["Plague", 25, "Weakness", half(add("atkDebuff", 15))], ["Pestilence", 45, "Death Mark", half(less(2))]), tbl(["Abyss", 15, "Deep Drain", add("drainPct", 7, 12)], ["Void Maw", 30, "Soul Rip", half(eff2("heal_block", 60))], ["Rapture", 50, "Eternity", half(less(3, 2))])),
    riders: [["lifestealBonus", 3, 8], ["poison", 10, 40], ["selfHeal", 1, 4]]
  });
}
{
  const {
    set,
    add,
    less,
    all,
    eff2,
    half,
    tbl,
    art
  } = ART_KIT;
  MARTIAL_SCHOOLS.push({
    id: "poison",
    name: "Poison Mist",
    color: "#88ff44",
    scaleStat: "atk_elem",
    tags: ["tag-dot", "tag-eff"],
    desc: "Stacks Poison, then a Detonate turns every debuff into true damage.",
    moves: [{
      id: "p1",
      name: "Venom Strike",
      icon: "\uE010",
      type: "poison",
      power: 1.28,
      cd: 0,
      aoe: false,
      desc: "Poison 4t (ATK+Elem)",
      eff: "poison",
      effChance: 100
    }, {
      id: "p2",
      name: "Toxic Injection",
      icon: "\uE011",
      type: "stack_poison",
      power: 0.45,
      cd: 3,
      aoe: false,
      desc: "Apply stacking poison (can stack 5x). 100% chance.",
      eff: "poison",
      effChance: 100,
      stackable: true,
      maxStacks: 5
    }, {
      id: "p3",
      name: "Plague Detonate",
      icon: "\uE012",
      type: "detonate",
      power: 2.41,
      cd: 6,
      aoe: true,
      desc: "Detonate ALL debuffs on all enemies. TRUE DMG scales with debuff count. Ignores DEF.",
      eff: null,
      detonateAll: true
    }],
    branches: art(tbl(["Toxin", 18, "Numb", half(eff2("spd_down", 40))], ["Viper", 28, "Corrode", half(add("defShred", 30))], ["Lethal", 50, "Pandemic", half(set({
      spreadPoison: true
    }))]), tbl(["Gas", 15, "Miasma", half(add("poisonDur", 2, 3))], ["Toxic", 25, "Weaken", add("atkDebuff", 20)], ["Blight", all(_pow(45), less(1)), "Suffocate", less(2)]), tbl(["Eruption", 15, "Decay", set({
      debuffMult: .5
    })], ["Pandemic", 30, "Necrosis", half(all(set({
      keepPoison: true
    }), _pow(10)))], ["Extinction", 50, "Omega Plague", half(less(3, 2))])),
    riders: [["poison", 10, 40], ["atkDebuff", 8, 18], ["defShred", 8, 18]]
  });
}
{
  const {
    set,
    add,
    less,
    all,
    half,
    tbl,
    art
  } = ART_KIT;
  MARTIAL_SCHOOLS.push({
    id: "mountain",
    name: "Mountain Wall",
    color: "#aa8855",
    scaleStat: "def",
    tags: ["tag-def", "tag-hp"],
    desc: "DEF-based hits and a Shield from DEF; a landed Stun gives another Shield.",
    moves: [{
      id: "m1",
      name: "Stone Slam",
      icon: "\uE013",
      type: "def_atk",
      power: 2.94,
      cd: 0,
      aoe: false,
      desc: "Heavy DEF hit (DEF+ATK)",
      eff: null
    }, {
      id: "m2",
      name: "Fortify",
      icon: "\uE014",
      type: "def_shield",
      power: 0,
      cd: 2,
      aoe: false,
      desc: "Shield %DEF. DEF Up 2t.",
      eff: "def_up",
      effChance: 100,
      defShieldPct: 80
    }, {
      id: "m3",
      name: "Earthshatter",
      icon: "\uE015",
      type: "semi_aoe_stun",
      power: 1.18,
      cd: 6,
      aoe: false,
      semiAoe: 2,
      desc: "Hit up to 2 enemies (DEF+ATK). 40% Stun. If stun lands, gain shield %DEF.",
      eff: "stun",
      effChance: 40,
      stunShieldPct: 50
    }],
    branches: art(tbl(["Boulder", 18, "Crush", half(add("defIgnore", 20))], ["Landslide", 28, "Provoke", half(all(set({
      provoke: 50
    }), _pow(10)))], ["Earthquake", 50, "Colossus", add("hpScale", 4)]), tbl(["Granite", m => ({
      ...m,
      defShieldPct: Math.round(m.defShieldPct * 1.2)
    }), "Endure", set({
      buffDur: 3
    })], ["Diamond", m => ({
      ...m,
      defShieldPct: Math.round(m.defShieldPct * 1.3)
    }), "Absorb", add("healPct", 10)], ["Immovable", m => ({
      ...m,
      defShieldPct: Math.round(m.defShieldPct * 1.5)
    }), "Rebirth", set({
      revive: true
    })]), tbl(["Rumble", 15, "Quake", half(add("effChance", 15))], ["Seismic", 25, "CR Delay", half(add("crDelay", 30))], ["Tectonic", 45, "World End", half(less(3, 2))])),
    riders: [["defIgnore", 15, 30], ["proactiveShield", 1, 5], ["stun", 5, 15]]
  });
}
{
  const {
    add,
    less,
    all,
    crit,
    half,
    tbl,
    art
  } = ART_KIT;
  MARTIAL_SCHOOLS.push({
    id: "star",
    name: "Star Gate",
    color: "#ffee44",
    scaleStat: "spd",
    tags: ["tag-spd", "tag-atk"],
    desc: "SPD-based burst that ignores DEF (Pierce) and ends in a huge hit on all enemies.",
    moves: [{
      id: "s1",
      name: "Star Fall",
      icon: "\uE016",
      type: "pierce",
      power: 1.05,
      cd: 0,
      aoe: false,
      desc: "Pierce DEF (SPD). Shield 4%HP",
      eff: null,
      proactiveShield: 4
    }, {
      id: "s2",
      name: "Galaxy",
      icon: "\uE017",
      type: "aoe_pierce",
      power: 1.16,
      cd: 4,
      aoe: true,
      desc: "AoE pierce (SPD)",
      eff: null
    }, {
      id: "s3",
      name: "Supernova",
      icon: "\uE018",
      type: "aoe_nuke",
      power: 2.43,
      cd: 9,
      aoe: true,
      desc: "Massive AoE nuke (SPD)",
      eff: null
    }],
    branches: art(tbl(["Meteor", 18, "Twinkle", half(crit(10, 20))], ["Comet", 28, "Light Speed", add("spdBonus", 15)], ["Celestial", 50, "Black Hole", half(add("crDelay", 35))]), tbl(["Nova", 15, "Cosmic Ray", half(crit(10, 20))], ["Pulsar", 25, "Gravity", half(add("crDelay", 30))], ["Quasar", 45, "Wormhole", half(less(2))]), tbl(["Gamma", 15, "Flare", half(add("bonusCritD", 25))], ["Hypernova", 30, "Collapse", half(add("bonusCritD", 40))], ["Big Bang", all(_pow(50), less(3, 3)), "Infinity", half(all(add("bonusCritD", 50), less(3, 3)))])),
    riders: [["defIgnore", 15, 30], ["bonusCrit", 8, 20], ["bonusCritD", 15, 35]]
  });
}
{
  const {
    set,
    add,
    less,
    all,
    half,
    tbl,
    art
  } = ART_KIT;
  MARTIAL_SCHOOLS.push({
    id: "blood",
    name: "Blood Fang",
    color: "#cc2222",
    scaleStat: "hp",
    tags: ["tag-hp", "tag-atk"],
    desc: "Heals through Lifesteal, then pays an HP Cost for one huge hit.",
    moves: [{
      id: "b1",
      name: "Blood Bite",
      icon: "\uE019",
      type: "drain",
      power: 1.65,
      cd: 0,
      aoe: false,
      desc: "Drain 18% DMG (HP). Pre-heal 3%",
      eff: null,
      proactiveHeal: 3
    }, {
      id: "b2",
      name: "Blood Wave",
      icon: "\uE01A",
      type: "aoe_drain",
      power: 1.16,
      cd: 5,
      aoe: true,
      desc: "AoE drain (maxHP)",
      eff: null
    }, {
      id: "b3",
      name: "Sacrifice",
      icon: "\uE01B",
      type: "sacrifice",
      power: 4.2,
      cd: 8,
      aoe: false,
      desc: "Sacrifice 20% HP → big DMG",
      eff: null
    }],
    branches: art(tbl(["Fang", 18, "Bleed", add("drainPct", 5, 18)], ["Predator", 28, "Hunger", add("drainPct", 10, 18)], ["Apex", 50, "Vampiric", half(all(set({
      healOnKill: true
    }), add("drainPct", 8, 18)))]), tbl(["Crimson", 15, "Tide", add("drainPct", 8, 12)], ["Blood Bath", 25, "Life Tap", add("selfHeal", 8)], ["Tsunami", 45, "Bloodlust", half(less(2))]), tbl(["Offering", 15, "Blood Price", half(add("hpCostReduce", 8))], ["Immolate", 30, "Martyr", half(add("bonusCritD", 45))], ["Ragnarok", 50, "Phoenix Blood", set({
      revive: true
    })])),
    riders: [["lifestealBonus", 3, 8], ["selfHeal", 1, 4], ["execute", 20, 40]]
  });
}
{
  const {
    set,
    add,
    less,
    eff2,
    half,
    tbl,
    art
  } = ART_KIT;
  MARTIAL_SCHOOLS.push({
    id: "chaos",
    name: "Chaos Void",
    color: "#aa44ff",
    scaleStat: "atk",
    tags: ["tag-cc", "tag-eff"],
    desc: "ATK hits that Stun, push enemies back with CR Delay and drain all enemies at once.",
    moves: [{
      id: "c1",
      name: "Chaos Bolt",
      icon: "\uE01C",
      type: "chaos",
      power: 1.58,
      cd: 0,
      aoe: false,
      desc: "Random (ATK). 20% Stun/Burn",
      eff: "stun",
      effChance: 20
    }, {
      id: "c2",
      name: "Entropy",
      icon: "\uE01D",
      type: "aoe_chaos",
      power: 1.5,
      cd: 5,
      aoe: true,
      desc: "AoE random (ATK). CR delay",
      eff: "cr_delay",
      effChance: 50
    }, {
      id: "c3",
      name: "Singularity",
      icon: "\uE01E",
      type: "true_drain",
      power: 2.05,
      cd: 9,
      aoe: true,
      desc: "AoE drain (ATK). 30% Stun",
      eff: "stun",
      effChance: 30
    }],
    branches: art(tbl(["Flux", 18, "Madness", half(add("bonusEff", 20))], ["Disorder", 28, "Insanity", half(add("effChance", 20))], ["Anarchy", 50, "Void Rift", half(set({
      multiDebuff: true
    }))]), tbl(["Distortion", 15, "Warp", half(add("effChance", 30))], ["Anomaly", 25, "Time Stop", half(eff2("stun", 20))], ["Paradox", 45, "Dim Rip", half(less(2, 2))]), tbl(["Rift", 15, "Gravity", half(add("effChance", 15))], ["Collapse", 30, "Mind Break", half(add("bonusEff", 20))], ["Omega", 50, "Reality Warp", half(set({
      multiDebuff: true
    }))])),
    riders: [["stun", 5, 15], ["crDelay", 8, 20], ["lifestealBonus", 3, 8]]
  });
}
{
  const {
    set,
    add,
    less,
    all,
    eff2,
    half,
    tbl,
    art
  } = ART_KIT;
  MARTIAL_SCHOOLS.push({
    id: "dream",
    name: "Dream Demon",
    color: "#dd66dd",
    scaleStat: "atk_elem",
    tags: ["tag-eff", "tag-cc"],
    desc: "Wears enemies down with SPD Down, ATK Down and Stun.",
    moves: [{
      id: "dr1",
      name: "Nightmare",
      icon: "\uE01F",
      type: "chaos",
      power: 1.98,
      cd: 0,
      aoe: false,
      desc: "Psychic strike (ATK+EFF). 25% SPD Down",
      eff: "spd_down",
      effChance: 25
    }, {
      id: "dr2",
      name: "Dream Weave",
      icon: "\uE020",
      type: "aoe_chaos",
      power: 1.09,
      cd: 4,
      aoe: true,
      desc: "AoE psychic (ATK+EFF). 35% ATK Down. Shield 5%HP",
      eff: "atk_down",
      effChance: 35,
      proactiveShield: 5
    }, {
      id: "dr3",
      name: "Mind Shatter",
      icon: "\uE021",
      type: "aoe_stun",
      power: 1.74,
      cd: 7,
      aoe: true,
      desc: "AoE burst. 35% Stun + Heal Block",
      eff: "stun",
      effChance: 35
    }],
    branches: art(tbl(["Haunt", 18, "Dread", half(add("bonusEff", 20))], ["Terror", 28, "Paranoia", half(add("effChance", 35))], ["Insomnia", 50, "Madness", half(set({
      multiDebuff: true
    }))]), tbl(["Veil", 15, "Confuse", half(add("effChance", 30))], ["Illusion", 25, "Mirage", half(add("crDelay", 20))], ["Phantom", 45, "Sleep Walk", half(less(2))]), tbl(["Psyche", 15, "Fear", add("effChance", 20)], ["Delirium", 30, "Hex", half(eff2("heal_block", 60))], ["Oblivion", 50, "Dream Cage", all(add("effChance", 15), less(2, 2))])),
    riders: [["spd_down", 12, 30], ["atkDebuff", 8, 18], ["stun", 5, 15]]
  });
}
MARTIAL_SCHOOLS.push({
  id: "phantom",
  name: "Phantom Severance",
  color: "#9944cc",
  scaleStat: "atk",
  special: true,
  tags: ["tag-atk", "tag-cc", "tag-utility"],
  desc: "A special first-tier art that cannot be fused. Summons a Shadow Clone to take hits, stacks Afterimage, then sets off a Clone Bomb on all enemies.",
  moves: [{
    id: "ps1",
    name: "Phantom Slash",
    icon: "\uE022",
    type: "phantom_s1",
    power: 1.55,
    cd: 0,
    aoe: false,
    desc: "110% ATK single. 30% Afterimage (45% if target has stacks).",
    eff: "afterimage",
    effChance: 30
  }, {
    id: "ps2",
    name: "Spectral Infusion",
    icon: "\uE023",
    type: "phantom_s2",
    power: 2.3,
    cd: 2,
    aoe: false,
    desc: "Req: Clone active. 90% ATK single. Charges Clone HP.",
    eff: null,
    effChance: 0,
    reqClone: true
  }, {
    id: "ps3",
    name: "Phantom Rupture",
    icon: "\uE024",
    type: "phantom_s3",
    power: 0,
    cd: 0,
    aoe: false,
    desc: "Dual-cast. No Clone → Summon (no CD). Clone active → Detonate AoE (CD:5).",
    eff: null,
    effChance: 0
  }],
  branches: {
    0: {
      5: [{
        n: "Lingering Echo",
        d: "Afterimage dur +1t, chance +5%",
        f: m => ({
          ...m,
          bonusAiDur: 1,
          effChance: (m.effChance || 30) + 5
        })
      }, {
        n: "Phantom Mark",
        d: "Clone Bomb +8% dmg per Afterimage",
        f: m => ({
          ...m,
          bonusCloneBombPct: 8
        })
      }],
      10: [{
        n: "Echo Accumulation",
        d: "If target ≥2 Afterimage: S1 +25% crit",
        f: m => ({
          ...m,
          echoCritBonus: 25
        })
      }, {
        n: "Residual Pressure",
        d: "Each Afterimage stack: -5% target dmg (max -15%)",
        f: m => ({
          ...m,
          afterimageDmgReduce: 5
        })
      }],
      15: [{
        n: "Fractured Echo",
        d: "At 3 stacks: bonus 50% ATK hit",
        f: m => ({
          ...m,
          fracturedEchoBonus: 50
        })
      }, {
        n: "Echo Spread",
        d: "40% chance to spread Afterimage",
        f: m => ({
          ...m,
          echoSpreadChance: 40
        })
      }]
    },
    1: {
      5: [{
        n: "Overcharge Infusion",
        d: "Clone HP gain +20%",
        f: m => ({
          ...m,
          cloneHpMult: 1.2
        })
      }, {
        n: "Stabilized Infusion",
        d: "S2 gives Clone shield = 10% max HP",
        f: m => ({
          ...m,
          cloneShieldPct: 10
        })
      }],
      10: [{
        n: "Explosive Growth",
        d: "HP gain +10% from Clone missing HP",
        f: m => ({
          ...m,
          cloneMissingHpBonus: 10
        })
      }, {
        n: "Healing Transfer",
        d: "30% S2 dmg → Clone heal",
        f: m => ({
          ...m,
          cloneHealPct: 30
        })
      }],
      15: [{
        n: "Overload Threshold",
        d: "Clone HP≥150% base: bomb +25%",
        f: m => ({
          ...m,
          overloadBombBonus: 25
        })
      }, {
        n: "Extended Clone",
        d: "Clone +1 turn, Immortality restores +10% HP",
        f: m => ({
          ...m,
          bonusCloneDur: 1,
          immortalHealPct: 10
        })
      }]
    },
    2: {
      5: [{
        n: "Violent Detonation",
        d: "Explosion mult 1.6→1.85",
        f: m => ({
          ...m,
          bombMult: 1.85
        })
      }, {
        n: "Anchored Phantom",
        d: "Clone -15% dmg taken",
        f: m => ({
          ...m,
          cloneDmgReduce: 15
        })
      }],
      10: [{
        n: "Chain Rupture",
        d: "≥3 enemies: +30% splash",
        f: m => ({
          ...m,
          chainSplashBonus: 30
        })
      }, {
        n: "Gravitational Collapse",
        d: "Enemies attacking Clone get ATK Down",
        f: m => ({
          ...m,
          cloneAtkDown: true
        })
      }],
      15: [{
        n: "Cataclysm Burst",
        f: m => ({
          ...m,
          deathBombPct: 100,
          bombMult: +((m.bombMult || 1.6) + .25).toFixed(2)
        })
      }, {
        n: "Phantom Inheritance",
        f: m => ({
          ...m,
          detonateShieldPct: 20,
          detonateShieldCap: 10,
          detonateAtkUp: true
        })
      }]
    }
  }
});
const BLESS_KEYS = ["atkPct", "hpPct", "spd", "defFlat", "defPct", "critR", "critD", "eff", "effRes", "lifesteal", "pierce", "dmgReduce", "shieldPct", "hpRegen", "counterChance", "dodgeChance", "healPow", "dmgPct", "extraTurn", "reflect", "fortify", "ramp", "opener", "crStart", "lowHeal", "lowGuard", "lowPower", "foeHigh", "foeLow", "foeStrong", "crHit", "crCrit", "firstCrit", "fury", "leech", "undying", "nthHit", "perSpd", "crPull", "dodgeFirst"];
const BLESS_TIERS = [{
  lv: 10,
  q: "Path"
}, {
  lv: 20,
  q: "School"
}, {
  lv: 30,
  q: "When a battle starts"
}, {
  lv: 40,
  q: "Foundation"
}, {
  lv: 50,
  q: "When you are below half HP"
}, {
  lv: 60,
  q: "Effects"
}, {
  lv: 70,
  q: "Against which enemy"
}, {
  lv: 80,
  q: "Tempo"
}, {
  lv: 90,
  q: "Peak"
}];
const _b = (id, name, icon, s, t, mech) => ({
  id,
  name,
  icon,
  tier: +id[1],
  path: id.length === 5 ? +id[3] : 0,
  n: +id[id.length - 1],
  s,
  t,
  mech: !!mech
});
const BLESS_NODES = [_b("b1.1", "Assault", "\uE027", {
  dmgPct: 16
}, v => `+${v.dmgPct}% DMG`), _b("b1.2", "Guard", "\uE03D", {
  dmgReduce: 8
}, v => `-${v.dmgReduce}% DMG taken`), _b("b1.3", "Haste", "\uE03B", {
  spd: 12
}, v => `+${v.spd} SPD`), _b("b2.11", "Keen Edge", "\uE041", {
  critR: 12,
  critD: 30
}, v => `+${v.critR}% CRT, +${v.critD}% CDM`), _b("b2.12", "Armor Breaker", "\uE042", {
  pierce: 25,
  dmgPct: 15
}, v => `+${v.pierce}% pierce, +${v.dmgPct}% DMG`), _b("b2.13", "Battle Trance", "\uE039", {
  ramp: 8
}, v => `Each turn you take adds +${v.ramp}% DMG, up to 5 times per battle`, 1), _b("b2.21", "Rampart", "\uE045", {
  shieldPct: 7,
  hpPct: 5
}, v => `Start each battle with a shield of ${v.shieldPct}% max HP, +${v.hpPct}% HP`), _b("b2.22", "Riposte", "\uE04A", {
  counterChance: 12,
  defPct: 6
}, v => `+${v.counterChance}% counter chance, +${v.defPct}% DEF`), _b("b2.23", "Evergreen", "\uE00C", {
  hpRegen: .7,
  hpPct: 6
}, v => `Recover ${v.hpRegen}% max HP each turn, +${v.hpPct}% HP`), _b("b2.31", "Second Wind", "\uE03F", {
  extraTurn: 12
}, v => `${v.extraTurn}% chance to act again after your turn`, 1), _b("b2.32", "Pressure", "\uE022", {
  crPull: 16
}, v => `Your hits push the target back ${v.crPull}% CR`, 1), _b("b2.33", "Mist Step", "\uE007", {
  dodgeChance: 12
}, v => `+${v.dodgeChance}% dodge`), _b("b3.1", "First Guard", "\uE040", {
  shieldPct: 5
}, v => `Shield of ${v.shieldPct}% max HP`), _b("b3.2", "Quick Start", "\uE057", {
  crStart: 45
}, v => `+${v.crStart}% CR after your first turn`, 1), _b("b3.3", "Opening Force", "\uE016", {
  opener: 32
}, v => `+${v.opener}% DMG in your first 3 turns`, 1), _b("b4.1", "Strength", "\uE03A", {
  atkPct: 35
}, v => `+${v.atkPct}% ATK`), _b("b4.2", "Vitality", "\uE043", {
  hpPct: 18
}, v => `+${v.hpPct}% HP`), _b("b4.3", "Toughness", "\uE03C", {
  defPct: 36
}, v => `+${v.defPct}% DEF`), _b("b5.1", "Relief", "\uE08B", {
  lowHeal: 10
}, v => `Once per battle, heal ${v.lowHeal}% max HP at the start of your turn`, 1), _b("b5.2", "Hold Firm", "\uE03E", {
  lowGuard: 18
}, v => `-${v.lowGuard}% DMG taken`, 1), _b("b5.3", "Backlash", "\uE00A", {
  lowPower: 42
}, v => `+${v.lowPower}% DMG`, 1), _b("b6.1", "Insight", "\uE06D", {
  eff: 35,
  dmgPct: 8
}, v => `+${v.eff}% EFF, +${v.dmgPct}% DMG`), _b("b6.2", "Composure", "\uE062", {
  effRes: 35,
  dmgReduce: 6
}, v => `+${v.effRes}% RES, -${v.dmgReduce}% DMG taken`), _b("b6.3", "Clear Mind", "\uE044", {
  fortify: 3,
  spd: 6
}, v => `Debuffs cannot land on you in the first ${v.fortify} turns of a battle, +${v.spd} SPD`, 1), _b("b7.1", "Breakthrough", "\uE005", {
  foeHigh: 50
}, v => `+${v.foeHigh}% DMG to enemies above 70% HP`, 1), _b("b7.2", "Finisher", "\uE082", {
  foeLow: 55
}, v => `+${v.foeLow}% DMG to enemies below 70% HP`, 1), _b("b7.3", "Giant Slayer", "\uE07B", {
  foeStrong: 38
}, v => `+${v.foeStrong}% DMG to elites, bosses and other heroes`, 1), _b("b8.1", "Fleetness", "\uE06B", {
  spd: 12
}, v => `+${v.spd} SPD`), _b("b8.2", "Reaction", "\uE01C", {
  crHit: 5
}, v => `+${v.crHit}% CR each time you are hit`, 1), _b("b8.3", "Momentum", "\uE017", {
  crCrit: 12
}, v => `+${v.crCrit}% CR after a turn with a critical hit`, 1), _b("b9.11", "First Blood", "\uE05E", {
  firstCrit: 120
}, v => `Your first attack in each battle always crits and deals +${v.firstCrit}% DMG`, 1), _b("b9.12", "Frenzy", "\uE065", {
  fury: 90
}, v => `The less HP you have, the harder you hit: up to +${v.fury}% DMG`, 1), _b("b9.13", "Life Drinker", "\uE070", {
  leech: 1.5
}, v => `Heal ${v.leech}% max HP after every turn in which you deal damage`, 1), _b("b9.21", "Undying", "\uE072", {
  undying: 40
}, v => `Once per stage or duel, a killing blow leaves you with ${v.undying}% HP instead`, 1), _b("b9.22", "Thornmail", "\uE01B", {
  reflect: 25,
  dmgReduce: 11
}, v => `Reflect ${v.reflect}% of the damage you take, -${v.dmgReduce}% DMG taken`), _b("b9.23", "Golden Body", "\uE047", {
  nthHit: 5
}, v => `Every ${v.nthHit}th hit you take does nothing`, 1), _b("b9.31", "Godspeed", "\uE003", {
  perSpd: 7
}, v => `+${v.perSpd}% DMG for every 10 SPD above 100`, 1), _b("b9.32", "Steal the Beat", "\uE049", {
  crPull: 18,
  spd: 6
}, v => `Your hits push the target back ${v.crPull}% CR, +${v.spd} SPD`, 1), _b("b9.33", "Shadow Self", "\uE063", {
  dodgeFirst: 1,
  dodgeChance: 12
}, v => `Dodge the first hit of each battle, +${v.dodgeChance}% dodge`, 1)];
const BOSS_DEFS = [{
  id: "wolf",
  name: "Dire Wolf",
  color: "#aa6633",
  hpM: 1.0,
  atkM: 1.0,
  spdM: 1.1,
  skills: [{
    name: "Bite",
    cd: 0,
    mult: 1.0,
    aoe: false
  }, {
    name: "Howl",
    cd: 3,
    mult: 0,
    aoe: false,
    buff: "atk_up"
  }, {
    name: "Pack Rush",
    cd: 5,
    mult: 1.3,
    aoe: true
  }]
}, {
  id: "tiger",
  name: "Black Tiger",
  color: "#3366aa",
  hpM: 1.2,
  atkM: 1.1,
  spdM: 0.95,
  skills: [{
    name: "Claw",
    cd: 0,
    mult: 1.0,
    aoe: false
  }, {
    name: "Pounce",
    cd: 3,
    mult: 1.6,
    aoe: false
  }, {
    name: "Tiger Roar",
    cd: 5,
    mult: 0.8,
    aoe: true,
    eff: "stun",
    effC: 20
  }]
}, {
  id: "wraith",
  name: "Wraith",
  color: "#778877",
  hpM: 0.9,
  atkM: 0.9,
  spdM: 1.2,
  skills: [{
    name: "Touch",
    cd: 0,
    mult: 1.0,
    aoe: false
  }, {
    name: "Drain",
    cd: 3,
    mult: 1.2,
    aoe: false,
    drain: true
  }, {
    name: "Haunt",
    cd: 5,
    mult: 0.7,
    aoe: true,
    eff: "spd_down",
    effC: 40
  }]
}, {
  id: "wind",
  name: "Wind Herald",
  color: "#88aacc",
  hpM: 0.85,
  atkM: 1.0,
  spdM: 1.35,
  skills: [{
    name: "Gust",
    cd: 0,
    mult: 1.0,
    aoe: false
  }, {
    name: "Tailwind",
    cd: 3,
    mult: 0,
    aoe: false,
    buff: "cr_push"
  }, {
    name: "Tornado",
    cd: 5,
    mult: 1.1,
    aoe: true,
    eff: "cr_delay",
    effC: 30
  }]
}, {
  id: "dragon",
  name: "Sea Dragon",
  color: "#2266aa",
  hpM: 1.4,
  atkM: 1.2,
  spdM: 0.88,
  skills: [{
    name: "Crush",
    cd: 0,
    mult: 1.1,
    aoe: false
  }, {
    name: "Tidal Wave",
    cd: 4,
    mult: 0.9,
    aoe: true
  }, {
    name: "Dragon Breath",
    cd: 6,
    mult: 1.4,
    aoe: true,
    eff: "burn",
    effC: 40
  }]
}, {
  id: "thunder_g",
  name: "Thunder God",
  color: "#6688ff",
  hpM: 1.1,
  atkM: 1.15,
  spdM: 1.1,
  skills: [{
    name: "Bolt",
    cd: 0,
    mult: 1.0,
    aoe: false
  }, {
    name: "Chain Lightning",
    cd: 3,
    mult: 0.7,
    aoe: true,
    eff: "stun",
    effC: 25
  }, {
    name: "Judgment",
    cd: 6,
    mult: 1.5,
    aoe: false
  }]
}, {
  id: "phoenix",
  name: "Ice Phoenix",
  color: "#88ddff",
  hpM: 1.0,
  atkM: 1.05,
  spdM: 1.2,
  skills: [{
    name: "Frost Peck",
    cd: 0,
    mult: 1.0,
    aoe: false,
    eff: "spd_down",
    effC: 20
  }, {
    name: "Blizzard",
    cd: 4,
    mult: 0.8,
    aoe: true,
    eff: "spd_down",
    effC: 35
  }, {
    name: "Rebirth",
    cd: 7,
    mult: 0,
    aoe: false,
    heal: 30
  }]
}, {
  id: "celestial",
  name: "Celestial",
  color: "#cc44aa",
  hpM: 1.3,
  atkM: 1.25,
  spdM: 1.0,
  skills: [{
    name: "Star Strike",
    cd: 0,
    mult: 1.1,
    aoe: false
  }, {
    name: "Cosmic Ray",
    cd: 4,
    mult: 1.3,
    aoe: false,
    eff: "cr_delay",
    effC: 40
  }, {
    name: "Supernova",
    cd: 7,
    mult: 0.9,
    aoe: true,
    eff: "stun",
    effC: 20
  }]
}, {
  id: "void_g",
  name: "Void Lord",
  color: "#5522cc",
  hpM: 1.25,
  atkM: 1.3,
  spdM: 1.05,
  skills: [{
    name: "Void Touch",
    cd: 0,
    mult: 1.0,
    aoe: false,
    eff: "cr_delay",
    effC: 15
  }, {
    name: "Null Zone",
    cd: 4,
    mult: 0.8,
    aoe: true,
    eff: "spd_down",
    effC: 30
  }, {
    name: "Annihilate",
    cd: 6,
    mult: 1.8,
    aoe: false
  }]
}, {
  id: "ancient",
  name: "Ancient One",
  color: "#cc8822",
  hpM: 1.5,
  atkM: 1.4,
  spdM: 0.92,
  skills: [{
    name: "Ancient Fist",
    cd: 0,
    mult: 1.1,
    aoe: false
  }, {
    name: "Time Warp",
    cd: 4,
    mult: 0,
    aoe: false,
    buff: "cr_push"
  }, {
    name: "Cataclysm",
    cd: 7,
    mult: 1.2,
    aoe: true,
    eff: "stun",
    effC: 25
  }]
}];
const MINION_DEFS = [{
  id: "golem",
  name: "Golem",
  color: "#887766",
  hpM: .85,
  atkM: .70,
  spdM: .65,
  skills: [{
    name: "Smash",
    cd: 0,
    mult: 1.0,
    aoe: false
  }, {
    name: "Rock Throw",
    cd: 3,
    mult: 1.4,
    aoe: false
  }]
}, {
  id: "sprite",
  name: "Sprite",
  color: "#ff7733",
  hpM: .55,
  atkM: .95,
  spdM: 1.15,
  skills: [{
    name: "Spark",
    cd: 0,
    mult: 1.0,
    aoe: false,
    eff: "burn",
    effC: 15
  }, {
    name: "Flash",
    cd: 3,
    mult: 0.8,
    aoe: true,
    eff: "burn",
    effC: 20
  }]
}, {
  id: "bat",
  name: "Shadow Bat",
  color: "#6644aa",
  hpM: .48,
  atkM: 1.05,
  spdM: 1.3,
  skills: [{
    name: "Bite",
    cd: 0,
    mult: 1.0,
    aoe: false
  }, {
    name: "Screech",
    cd: 4,
    mult: 0.6,
    aoe: true,
    eff: "spd_down",
    effC: 25
  }]
}, {
  id: "archer",
  name: "Bone Archer",
  color: "#aabb88",
  hpM: .68,
  atkM: .92,
  spdM: .95,
  skills: [{
    name: "Arrow",
    cd: 0,
    mult: 1.0,
    aoe: false
  }, {
    name: "Volley",
    cd: 3,
    mult: 0.7,
    aoe: true
  }]
}, {
  id: "hawk",
  name: "Wind Hawk",
  color: "#88ccaa",
  hpM: .55,
  atkM: 1.0,
  spdM: 1.22,
  skills: [{
    name: "Dive",
    cd: 0,
    mult: 1.0,
    aoe: false
  }, {
    name: "Gale Slash",
    cd: 3,
    mult: 1.3,
    aoe: false,
    eff: "cr_delay",
    effC: 20
  }]
}, {
  id: "serpent",
  name: "Venom Serpent",
  color: "#88ff44",
  hpM: .52,
  atkM: .88,
  spdM: 1.28,
  skills: [{
    name: "Fang",
    cd: 0,
    mult: 1.0,
    aoe: false,
    eff: "poison",
    effC: 25
  }, {
    name: "Coil",
    cd: 3,
    mult: 1.2,
    aoe: false,
    eff: "poison",
    effC: 40
  }]
}, {
  id: "shade",
  name: "Shade",
  color: "#5533aa",
  hpM: .45,
  atkM: 1.1,
  spdM: 1.35,
  skills: [{
    name: "Haunt",
    cd: 0,
    mult: 1.0,
    aoe: false
  }, {
    name: "Dark Pulse",
    cd: 4,
    mult: 0.9,
    aoe: true,
    eff: "cr_delay",
    effC: 15
  }]
}, {
  id: "leech",
  name: "Blood Leech",
  color: "#cc3355",
  hpM: .58,
  atkM: .95,
  spdM: 1.1,
  skills: [{
    name: "Drain",
    cd: 0,
    mult: 1.0,
    aoe: false,
    drain: true
  }, {
    name: "Blood Mist",
    cd: 4,
    mult: 0.7,
    aoe: true,
    eff: "heal_block",
    effC: 30
  }]
}, {
  id: "nightmare",
  name: "Nightmare",
  color: "#aa44dd",
  hpM: .5,
  atkM: 1.0,
  spdM: 1.25,
  skills: [{
    name: "Haunt",
    cd: 0,
    mult: 1.0,
    aoe: false,
    eff: "atk_down",
    effC: 20
  }, {
    name: "Terror",
    cd: 3,
    mult: 0.8,
    aoe: true,
    eff: "cr_delay",
    effC: 25
  }]
}];
const ELITE_DEFS = [{
  id: "e_knight",
  name: "Iron Knight",
  color: "#88aacc",
  hpM: 1.1,
  atkM: 0.9,
  spdM: 0.8,
  skills: [{
    name: "Shield Bash",
    cd: 0,
    mult: 1.0,
    aoe: false
  }, {
    name: "Fortify",
    cd: 3,
    mult: 0,
    aoe: false,
    buff: "def_up"
  }, {
    name: "Cleave",
    cd: 5,
    mult: 1.2,
    aoe: true
  }]
}, {
  id: "e_mage",
  name: "Fire Mage",
  color: "#ff7744",
  hpM: 0.7,
  atkM: 1.2,
  spdM: 1.1,
  skills: [{
    name: "Fire Bolt",
    cd: 0,
    mult: 1.0,
    aoe: false,
    eff: "burn",
    effC: 20
  }, {
    name: "Inferno",
    cd: 4,
    mult: 0.8,
    aoe: true,
    eff: "burn",
    effC: 35
  }, {
    name: "Barrier",
    cd: 6,
    mult: 0,
    aoe: false,
    buff: "def_up"
  }]
}, {
  id: "e_healer",
  name: "Spirit Healer",
  color: "#44cc88",
  hpM: 0.9,
  atkM: 0.7,
  spdM: 1.0,
  skills: [{
    name: "Staff Hit",
    cd: 0,
    mult: 0.8,
    aoe: false
  }, {
    name: "Heal Wave",
    cd: 3,
    mult: 0,
    aoe: false,
    heal: 15
  }, {
    name: "Purify",
    cd: 5,
    mult: 0.5,
    aoe: true,
    eff: "spd_down",
    effC: 30
  }]
}, {
  id: "e_assassin",
  name: "Shadow Blade",
  color: "#aa55cc",
  hpM: 0.6,
  atkM: 1.3,
  spdM: 1.4,
  skills: [{
    name: "Quick Slash",
    cd: 0,
    mult: 1.1,
    aoe: false
  }, {
    name: "Backstab",
    cd: 3,
    mult: 2.0,
    aoe: false
  }, {
    name: "Smoke Bomb",
    cd: 5,
    mult: 0.6,
    aoe: true,
    eff: "cr_delay",
    effC: 40
  }]
}];
const ENEMY_ICON_UNKNOWN = "\uE084";
const ENEMY_CURVE = {
  hp: [900, 66],
  atk: [110, 22, .33],
  bossHp: .75,
  bossAtk: .8,
  storyHp: .9,
  storyAtk: .08
};
const ENEMY_SPD_SOFT = 100,
  ENEMY_SPD_OVER = 0.25;
const FURY_FROM = 40,
  FURY_STEP = .1;
const BOSS_SPECIALS = {
  shield: {
    fx: "shield",
    name: "Shield",
    desc: "Starts each fight with a shield of 20% max HP",
    prep: "Pierce or DEF Break skills, multi-hit skills"
  },
  dual_atk: {
    fx: "dual_atk",
    name: "Dual Attack",
    desc: "30% chance to strike again at 70% after its basic attack",
    prep: "DEF, dodge, CR Delay on the boss"
  },
  aoe_resist: {
    fx: "aoe_resist",
    name: "AoE Resist",
    desc: "AoE and semi-AoE skills deal 50% damage to it",
    prep: "Strong single-target skills"
  },
  revive: {
    fx: "revive",
    name: "Revive",
    desc: "Comes back once with 30% HP",
    prep: "Keep a strong skill for the second life; Heal Block"
  },
  reflect: {
    fx: "reflect",
    name: "Reflect",
    desc: "15% of the damage you deal comes back to you (cannot kill you)",
    prep: "Healing, lifesteal, fewer heavier hits"
  }
};
const MILESTONE_SPECIALS = ["shield", "dual_atk", "aoe_resist", "revive", "reflect"];
const ENEMY_BASE = {
  boss: {
    hp: [100, 30, 8],
    atk: [9, 4.5, 1.3],
    spd: [88, 4.5, 1],
    def: [2, 2.5]
  },
  minion: {
    hp: [42, 14, 4],
    atk: [5, 3.2, .9],
    spd: [75, 3.2, .5],
    def: [1, 1.4]
  },
  elite: {
    hp: [70, 22, 6],
    atk: [7, 4, 1.1],
    spd: [82, 3.5],
    def: [1.5, 2]
  }
};
const ELITE_FROM = 4,
  ELITE_CHANCE = 40;
const MILESTONE_HP = 1.3;
const BOSS_SHIELD_FROM = 30,
  BOSS_SHIELD = .15;
const HUNT_GROUPS = [{
  id: "hunt_atk",
  name: "Dragon's Lair",
  icon: "\uE053",
  color: "#ff6633",
  desc: "ATK & Crit sets",
  sets: ["dragon", "shadow", "berserker", "gambler"],
  bosses: [{
    id: "hb_drake",
    name: "Elder Drake",
    color: "#ff4422",
    hpM: 1.8,
    atkM: 1.5,
    spdM: 0.85,
    specials: ["dual_atk", "shield"],
    skills: [{
      name: "Dragon Claw",
      cd: 0,
      mult: 1.2,
      aoe: false
    }, {
      name: "Fire Breath",
      cd: 4,
      mult: 0.9,
      aoe: true,
      eff: "burn",
      effC: 40
    }, {
      name: "Rage",
      cd: 6,
      mult: 0,
      aoe: false,
      buff: "atk_up"
    }]
  }, {
    id: "hb_wyvern",
    name: "Storm Wyvern",
    color: "#6688ff",
    hpM: 1.4,
    atkM: 1.3,
    spdM: 1.2,
    specials: ["aoe_resist"],
    skills: [{
      name: "Lightning Dive",
      cd: 0,
      mult: 1.1,
      aoe: false
    }, {
      name: "Tempest",
      cd: 3,
      mult: 0.8,
      aoe: true,
      eff: "cr_delay",
      effC: 30
    }, {
      name: "Sky Strike",
      cd: 6,
      mult: 1.8,
      aoe: false
    }]
  }]
}, {
  id: "hunt_def",
  name: "Jade Palace",
  icon: "\uE054",
  color: "#44bbaa",
  desc: "DEF & HP sets",
  sets: ["guardian", "jade", "aegis", "sage"],
  bosses: [{
    id: "hb_guardian",
    name: "Jade Guardian",
    color: "#44cc88",
    hpM: 2.2,
    atkM: 0.9,
    spdM: 0.7,
    specials: ["shield", "revive"],
    skills: [{
      name: "Jade Slam",
      cd: 0,
      mult: 1.0,
      aoe: false
    }, {
      name: "Shield Wall",
      cd: 3,
      mult: 0,
      aoe: false,
      buff: "def_up"
    }, {
      name: "Purify",
      cd: 5,
      mult: 0.6,
      aoe: true,
      heal: 20
    }]
  }, {
    id: "hb_tortoise",
    name: "Ancient Tortoise",
    color: "#888844",
    hpM: 2.8,
    atkM: 0.7,
    spdM: 0.5,
    specials: ["reflect", "aoe_resist"],
    skills: [{
      name: "Shell Bash",
      cd: 0,
      mult: 0.9,
      aoe: false
    }, {
      name: "Ironhide",
      cd: 4,
      mult: 0,
      aoe: false,
      buff: "def_up"
    }, {
      name: "Earthquake",
      cd: 7,
      mult: 0.7,
      aoe: true,
      eff: "stun",
      effC: 20
    }]
  }]
}, {
  id: "hunt_spd",
  name: "Phoenix Spire",
  icon: "\uE055",
  color: "#ffaa33",
  desc: "SPD & Hybrid sets",
  sets: ["phoenix", "immortal", "phantom"],
  bosses: [{
    id: "hb_phoenix",
    name: "Blazing Phoenix",
    color: "#ff8833",
    hpM: 1.5,
    atkM: 1.2,
    spdM: 1.4,
    specials: ["revive", "dual_atk"],
    skills: [{
      name: "Flame Peck",
      cd: 0,
      mult: 1.0,
      aoe: false,
      eff: "burn",
      effC: 25
    }, {
      name: "Rebirth",
      cd: 6,
      mult: 0,
      aoe: false,
      heal: 30
    }, {
      name: "Inferno",
      cd: 5,
      mult: 0.9,
      aoe: true,
      eff: "burn",
      effC: 50
    }]
  }, {
    id: "hb_wind",
    name: "Wind Sovereign",
    color: "#88ccaa",
    hpM: 1.2,
    atkM: 1.1,
    spdM: 1.6,
    specials: ["aoe_resist"],
    skills: [{
      name: "Gale Slash",
      cd: 0,
      mult: 1.1,
      aoe: false
    }, {
      name: "Tailwind",
      cd: 3,
      mult: 0,
      aoe: false,
      buff: "cr_push"
    }, {
      name: "Cyclone",
      cd: 5,
      mult: 0.8,
      aoe: true,
      eff: "spd_down",
      effC: 40
    }]
  }]
}, {
  id: "hunt_mix",
  name: "Shadow Abyss",
  icon: "\uE056",
  color: "#8855cc",
  desc: "Mixed & Utility sets",
  sets: ["warlord", "mirage", "guardian", "gambler", "sage"],
  bosses: [{
    id: "hb_shadow",
    name: "Shadow Overlord",
    color: "#6633aa",
    hpM: 1.6,
    atkM: 1.3,
    spdM: 1.2,
    specials: ["dual_atk", "aoe_resist"],
    skills: [{
      name: "Shadow Slash",
      cd: 0,
      mult: 1.1,
      aoe: false,
      eff: "cr_delay",
      effC: 20
    }, {
      name: "Dark Veil",
      cd: 4,
      mult: 0,
      aoe: false,
      buff: "def_up"
    }, {
      name: "Void Eruption",
      cd: 6,
      mult: 1.0,
      aoe: true,
      eff: "stun",
      effC: 25
    }]
  }, {
    id: "hb_wraith",
    name: "Ancient Wraith",
    color: "#884488",
    hpM: 1.3,
    atkM: 1.4,
    spdM: 1.3,
    specials: ["revive"],
    skills: [{
      name: "Soul Drain",
      cd: 0,
      mult: 1.0,
      aoe: false,
      drain: true
    }, {
      name: "Wail",
      cd: 3,
      mult: 0.7,
      aoe: true,
      eff: "spd_down",
      effC: 35
    }, {
      name: "Death Grip",
      cd: 6,
      mult: 1.6,
      aoe: false,
      eff: "stun",
      effC: 30
    }]
  }]
}];
const HUNT_DIFF = [{
  id: "easy",
  name: "Easy",
  color: "#44cc88",
  eqStage: 10,
  dropBoost: 0,
  desc: "≈ Endless Lv.10"
}, {
  id: "medium",
  name: "Medium",
  color: "#ffcc44",
  eqStage: 20,
  dropBoost: 3,
  desc: "≈ Endless Lv.20"
}, {
  id: "hard",
  name: "Hard",
  color: "#ff8844",
  eqStage: 30,
  dropBoost: 6,
  desc: "≈ Endless Lv.30"
}, {
  id: "insane",
  name: "Insane",
  color: "#ff4444",
  eqStage: 40,
  dropBoost: 12,
  desc: "≈ Endless Lv.40"
}];
const HUNT_RARITY = [[0, 25, 45, 30, 0, 0], [0, 10, 40, 50, 0, 0], [0, 0, 40, 45, 13, 2], [0, 0, 20, 50, 25, 5]];
const SHOP_PRICE = {
  epic: 6,
  legend: 12,
  mythic: 24
};
const HUNT_ESSENCE = [1, 2, 3, 4];
const HUNT_SEALS = [{
  id: "fury",
  name: "Fury",
  icon: "\uE057",
  desc: "Boss ATK +25%"
}, {
  id: "bulwark",
  name: "Bulwark",
  icon: "\uE058",
  desc: "Boss HP +30%"
}, {
  id: "haste",
  name: "Swiftness",
  icon: "⏩",
  desc: "Boss SPD +15%"
}, {
  id: "escort",
  name: "Escort",
  icon: "\uE05D",
  desc: "An elite guards the boss"
}];
const SEAL_K = {
  fury: 1.25,
  bulwark: 1.3,
  haste: 1.15,
  luck: 4
};
const HUNT_PIECES = [[1, 2], [2, 3]],
  HUNT_STONES = [1.5, .8];
const MODES = {
  pvp: {
    id: "pvp",
    name: "Duel",
    icon: "⚔",
    color: "#c08040",
    desc: "A duel with a hero from the Hero Board",
    goldMult: 0,
    expMult: 0
  },
  normal: {
    id: "normal",
    name: "Story",
    icon: "\uE051",
    color: "#88aaff",
    desc: "10 stages. Balanced rewards.",
    goldMult: 1.2,
    expMult: 1.2
  },
  endless: {
    id: "endless",
    name: "Endless",
    icon: "\uE052",
    color: "#ffaa44",
    desc: "Infinite scaling. A milestone boss every 10 stages.",
    goldMult: 1.8,
    expMult: 1.6,
    showBest: true
  },
  hunt_atk: {
    id: "hunt_atk",
    name: "Dragon's Lair",
    icon: "\uE053",
    color: "#ff6633",
    desc: "Hunt one ATK/Crit set of your choice",
    goldMult: 1.4,
    expMult: 1.0,
    isHunt: true,
    huntIdx: 0
  },
  hunt_def: {
    id: "hunt_def",
    name: "Jade Palace",
    icon: "\uE054",
    color: "#44bbaa",
    desc: "Hunt one DEF/HP set of your choice",
    goldMult: 1.4,
    expMult: 1.0,
    isHunt: true,
    huntIdx: 1
  },
  hunt_mix: {
    id: "hunt_mix",
    name: "Shadow Abyss",
    icon: "\uE056",
    color: "#8855cc",
    desc: "Hunt one Mixed/Utility set of your choice",
    goldMult: 1.5,
    expMult: 1.0,
    isHunt: true,
    huntIdx: 3
  },
  hunt_spd: {
    id: "hunt_spd",
    name: "Phoenix Spire",
    icon: "\uE055",
    color: "#ffaa33",
    desc: "Hunt one SPD/Hybrid set of your choice",
    goldMult: 1.4,
    expMult: 1.0,
    isHunt: true,
    huntIdx: 2
  }
};
const DEEP_GEAR = [[50, 4.5, 32, 27.5, 22.3, 10.8, 2.9], [75, 2, 23, 28, 28, 15, 4], [100, 0, 13, 28, 35, 19, 5], [150, 0, 0, 22, 44, 27, 7]];
const LOOT_MAIN_FROM = 50;
const LOOT_ONE = 65,
  LOOT_KIND = [["equip", 65.5], ["martial", 87.5], ["enhance_stone", 89], ["reforge_stone", 94], ["skillbook", 101]];
const LOOT_RESET = 8;
const WAVE_EXP = [10, 25, 8],
  WAVE_MASTERY = [8, 3],
  HUNT_EXP = {
    wave: [5, 12],
    boss: [15, 35]
  },
  HUNT_WAVE_MASTERY = 7;
const FUSE_FAIL = 8,
  FUSE_COUNT = [.10, .45];
const SEASON = {
  id: "s1",
  boss: "boss_season",
  name: "Primal Hollow",
  start: 1797958800000,
  end: 1800032400000,
  hp: 1e12,
  atk: 600,
  def: 500,
  spd: 130,
  grow: 1.12,
  pastTurns: 80,
  maxActs: 400,
  from: 20
};
const SEASON_SKILLS = [{
  name: "Shattering Hoof",
  cd: 0,
  mult: 1,
  aoe: false
}, {
  name: "Night Mane",
  cd: 0,
  mult: .8,
  aoe: false,
  eff: "spd_down",
  effC: 60
}, {
  name: "Open Ring",
  cd: 0,
  mult: 0,
  open: true,
  aoe: false
}, {
  name: "All Returns to Nothing",
  cd: 0,
  mult: 1.5,
  pierce: true,
  aoe: false
}];
const SEASON_ORDER = [0, 1, 0, 2, 3];
const SHACKLED = ["stun", "spd_down", "atk_down", "cr_delay", "def_break"];
const ART_K = {
  spd0: .28,
  spdPer: 285,
  def: 1.35,
  defAtk: .35,
  hpAtk: .36,
  hp: .042,
  elem: 1.05
};
const HERO_DEF_K = 1000;
const DEF_K = 1200;
const SPD_BASE = 1000;
const LS_CAP = 0.35;
const CLONE_BOMB_LV = 1.1;
const STACK_POISON = 3;
const CLONE_INFUSE = 1.2;
const WAVE_REST = 0.5;
const PVP_RULES = {
  hpMul: 16,
  maxTurns: 100,
  boardFrom: 20
};
const AUTO_U = [.6, .85, .2];
const AUTO = {
  u: .7,
  sea: .1,
  top: 5,
  infuse: 1.5
};
const FUSE_POW = 1.12,
  FUSE_SELF = 1.18;
const STATUS = {
  atkDown: .88,
  atkUp: 1.1,
  foeAtkDown: 12,
  foeAtkUp: 1.1,
  spdDown: .8,
  defBreak: 1.5,
  defUp: 1.5,
  crDelay: 25,
  crDelayChance: 60
};
const REVIVE_HP = .3;
const ENRAGE = {
  below: .30,
  atk: 1.5,
  hit: 1.1
};
const SLOT_ICON = Object.fromEntries(EQUIP_SLOTS.map(s => [s.id, s.icon]));
const enhanceCost = e => ENHANCE_COST[e?.rarity] || 1;
const r1 = v => Math.round(v * 10) / 10;
function mainStatValue(e) {
  if (!e) return 0;
  const v = Math.max(1, Math.floor(MAINSTAT_TABLE[e.mainStat] ? MAINSTAT_TABLE[e.mainStat][Math.min(e.level || 0, 15)] * (MAIN_RAR[e.rarity] || 1) : e.mainVal));
  return e.enhanced ? v * ENHANCE_K : v;
}
const subStatValue = (e, sub) => e && e.enhanced ? sub.val * ENHANCE_K : sub.val;
const BONUS_L = [["atkPct", "% ATK"], ["hpPct", "% HP"], ["defPct", "% DEF"], ["spd", " SPD"], ["critR", "% CRT"], ["critD", "% CDM"], ["eff", "% EFF"], ["effRes", "% RES"], ["pierce", "% Pierce"], ["lifesteal", "% Lifesteal"], ["dmgReduce", "% Damage Reduction"], ["hpRegen", "% Regen"], ["shieldPct", "% Shield"], ["hpShield", "% Shield"], ["counterChance", "% Counter"], ["dodgeChance", "% Dodge"], ["dualAtk", "% Dual Attack"], ["extraTurn", "% Extra Turn"], ["burnDmg", "% Burn damage"], ["dotDmg", "% damage over time"], ["elemDot", "% damage over time"], ["healPow", "% healing"], ["elemHeal", "% healing"], ["elemDmg", "% damage"], ["dmgPct", "% damage"], ["elemCrit", "% CRT against the faction you counter"], ["highHpAtk", "% ATK above 80% HP"], ["defAtk", "% of DEF added to ATK"]];
const BONUS_T = {
  reflect: v => `+${v}% Reflect (plus ${r1(REFLECT_DEF * v / 100)} × your DEF)`,
  defBreak: v => `hits cause DEF Break for ${v} turn${v > 1 ? "s" : ""}`,
  fortify: () => "debuff immunity on your first turn of each wave",
  nullifyOnDodge: () => "a dodge also evades the next hit",
  armorShred: v => `each hit lowers DEF by ${v}%, up to 5 times`,
  dotSlow: v => `damage over time also slows by ${v}%`
};
function bonusText(b) {
  const o = BONUS_L.filter(([k]) => b[k]).map(([k, l]) => `${b[k] > 0 ? "+" : "−"}${Math.abs(b[k])}${l}`);
  Object.entries(BONUS_T).forEach(([k, f]) => {
    if (b[k]) o.push(f(b[k]));
  });
  return o.join(", ");
}
EQUIP_SETS.forEach(s => ["b2", "b3", "b4", "b6"].forEach(k => {
  if (s[k]) s[k].desc = bonusText(s[k]);
}));
const setSteps = st => [2, 3, 4, 6].filter(n => st?.["b" + n]).map(n => [n, st["b" + n]]);
const SET_MAP = Object.fromEntries(EQUIP_SETS.map(s => [s.id, s]));
const _charBonus = [{
  hp: 0,
  atk: 0,
  def: 0
}];
for (let i = 1; i <= MAX_CHAR_LV; i++) {
  const p = _charBonus[i - 1];
  _charBonus.push({
    hp: p.hp + HP_PER_LV(i),
    atk: p.atk + ATK_PER_LV(i),
    def: p.def + DEF_PER_LV(i)
  });
}
function charBonus(lv) {
  return _charBonus[Math.max(0, Math.min(lv | 0, MAX_CHAR_LV))];
}
const REALM_RANK = lv => Math.floor((Math.max(1, lv) - 1) / 10);
ELEMENTS.forEach(e => e.masteryBonus.forEach(m => {
  m.desc = bonusText(m.b);
}));
const ELEM_MAP = Object.fromEntries(ELEMENTS.map(e => [e.id, e]));
function getElemTitle(elemId, mlv) {
  const titles = ELEM_TITLES[elemId];
  if (!titles) return "";
  if (mlv >= 100) return titles[4];
  if (mlv >= 70) return titles[3];
  if (mlv >= 40) return titles[2];
  if (mlv >= 20) return titles[1];
  if (mlv >= 10) return titles[0];
  return "";
}
function elemMult(p, b) {
  if (!p || !b || p === b) return 1;
  const pe = ELEM_MAP[p];
  if (!pe) return 1;
  if (pe.counters === b) return ELEM_UP;
  if (pe.weakTo === b) return ELEM_DOWN;
  return 1;
}
function isCountered(p, b) {
  if (!p || !b) return false;
  const e = ELEM_MAP[p];
  return e && e.weakTo === b;
}
function getMasteryBonuses(elemId, masteryLv) {
  const el = ELEM_MAP[elemId];
  if (!el) return {};
  const b = {
    atkPct: 0,
    hpPct: 0,
    defPct: 0,
    critR: 0,
    critD: 0,
    eff: 0,
    effRes: 0,
    spd: 0,
    pierce: 0,
    dmgReduce: 0,
    lifesteal: 0,
    burnDmg: 0,
    healPow: 0,
    dotDmg: 0,
    elemDmg: 0,
    elemHeal: 0,
    elemDot: 0,
    elemCrit: 0,
    defAtk: 0,
    hpShield: 0,
    counterChance: 0,
    dodgeChance: 0,
    hpRegen: 0,
    highHpAtk: 0,
    armorShred: 0,
    dotSlow: 0,
    dmgPct: 0,
    burnTaken: 0,
    debuffDur: 0
  };
  (el.masteryBonus || []).forEach(mb => {
    if (masteryLv >= mb.lv) Object.entries(mb.b).forEach(([k, v]) => {
      if (b[k] !== undefined) b[k] += v;
    });
  });
  return b;
}
function makeResetPill() {
  return {
    id: uid(),
    type: "special",
    subtype: "reset_pill",
    stackable: true,
    name: "Attunement Stone",
    icon: "\uE061",
    rarity: "legend",
    desc: "Change element path. Use outside combat.",
    cp: 0
  };
}
const MAX_FUSION = 1;
const SCALE_DESC = {
  atk: "ATK scaling",
  atk_elem: "ATK+Elem",
  spd: "SPD scaling",
  def: "DEF+ATK",
  hp: "Max HP"
};
const SCHOOL_MAP = Object.fromEntries(MARTIAL_SCHOOLS.map(s => [s.id, s]));
const RIDERS = Object.fromEntries(MARTIAL_SCHOOLS.filter(s => s.riders).map(s => [s.id, s.riders]));
const RIDER_FX = ["burn", "poison", "stun", "spd_down"];
const riderDot = f => f === "burn" || f === "poison";
function riderFor(body, idB, slot, k) {
  let r = RIDERS[idB]?.[k];
  if (!r) return null;
  if (r[0] === "defIgnore" && (body.type.includes("pierce") || body.type === "detonate")) r = ["bonusCrit", 8, 20];
  if (body.type === "def_shield" && !["selfHeal", "proactiveShield", "counterChance"].includes(r[0])) r = r[0] === "lifestealBonus" ? ["selfHeal", 1, 4] : ["crPush", 8, 15];
  return [r[0], slot === 0 ? r[1] : r[2]];
}
const rideOn = (m, [f, v]) => RIDER_FX.includes(f) ? {
  ...m,
  eff3: f,
  eff3Chance: Math.min(100, (m.eff3Chance || 0) + v)
} : {
  ...m,
  [f]: (m[f] || 0) + v
};
function fusedSkill(a, b, slot, k) {
  const A = MARTIAL_SCHOOLS[a],
    B = MARTIAL_SCHOOLS[b],
    m = A?.moves[slot],
    second = B?.moves[k];
  if (!m || !second || A.special || B.special || a === b && k !== slot) return null;
  const self = a === b,
    q = self ? FUSE_SELF : FUSE_POW,
    wa = m.name.split(" ")[0],
    hits = m.power > 0;
  const o = {
    ...m,
    id: `t2_${a}_${b}_${slot}_${k}`,
    name: self ? `${wa} Mastery` : `${wa}·${second.name.split(" ")[0]}`,
    desc: "",
    tier: 2,
    parentA: {
      school: a,
      slot
    },
    parentB: {
      school: b,
      slot: k
    },
    cd: slot === 0 ? 0 : hits ? Math.max(1, Math.floor((m.cd || 0) * .9)) : m.cd,
    power: m.type === "buff_def" ? q : +((m.power || 0) * q).toFixed(3)
  };
  if (m.defShieldPct) o.defShieldPct = Math.round(m.defShieldPct * q);
  if (m.hpRegen) o.hpRegen = self ? 2.5 : 2.3;
  const r = self ? null : riderFor(m, B.id, slot, k);
  return r ? rideOn(o, r) : o;
}
const T2_SKILL_LIB = (() => {
  const lib = {},
    all = [];
  MARTIAL_SCHOOLS.forEach((A, a) => MARTIAL_SCHOOLS.forEach((B, b) => {
    const L = [];
    for (let s = 0; s < 3; s++) for (let k = 0; k < 3; k++) {
      const x = fusedSkill(a, b, s, k);
      if (x) L.push(x);
    }
    if (L.length) {
      lib[`${a}_${b}`] = L;
      all.push(...L);
    }
  }));
  lib._all = all;
  return lib;
})();
const riderOf = m => m && m.parentA && m.parentB && m.parentA.school !== m.parentB.school ? riderFor(MARTIAL_SCHOOLS[m.parentA.school].moves[m.parentA.slot], MARTIAL_SCHOOLS[m.parentB.school].id, m.parentA.slot, m.parentB.slot) : null;
function skillBranches(schoolId, i, m) {
  const t = SCHOOL_MAP[schoolId]?.branches?.[i],
    r = riderOf(m);
  if (!t || !r) return t || null;
  return {
    ...t,
    10: [t[10][0], {
      n: "Resonance",
      f: x => {
        const y = rideOn(x, r);
        return y.power > 0 ? _pow(20)(y) : y;
      }
    }]
  };
}
function martialBranches(art) {
  if (!art) return null;
  const id = (art.tier || 1) >= 2 && art.schoolIdA || art.schoolId;
  if (!SCHOOL_MAP[id]?.branches) return null;
  return {
    0: skillBranches(id, 0, art.moves?.[0]),
    1: skillBranches(id, 1, art.moves?.[1]),
    2: skillBranches(id, 2, art.moves?.[2])
  };
}
function getT2Skills(idxA, idxB) {
  return T2_SKILL_LIB[`${idxA}_${idxB}`] || [];
}
const DEFAULT_S1 = {
  id: "atk_basic",
  name: "Action",
  icon: "\uE025",
  type: "atk",
  power: 1.0,
  cd: 0,
  aoe: false,
  desc: "Basic attack. Available when no martial art equipped.",
  eff: null,
  effChance: 0
};
function applySpecials(e, specials) {
  return {
    ...e,
    specials,
    hasRevive: specials.includes("revive"),
    revived: false,
    hasShield: specials.includes("shield"),
    ...(specials.includes("shield") ? {
      shield: Math.round(e.maxHp * 0.2),
      maxShield: Math.round(e.maxHp * 0.2)
    } : {}),
    hasDualAtk: specials.includes("dual_atk"),
    hasAoeResist: specials.includes("aoe_resist"),
    hasReflect: specials.includes("reflect")
  };
}
function huntBossOf(huntGroup, stage, hunt) {
  const bi = hunt && hunt.boss != null ? hunt.boss : stage % huntGroup.bosses.length;
  return huntGroup.bosses[bi % huntGroup.bosses.length];
}
function makeHuntBoss(huntGroup, diffIdx, stage, hunt) {
  const diff = HUNT_DIFF[diffIdx] || HUNT_DIFF[0];
  const boss = huntBossOf(huntGroup, stage, hunt);
  const eqS = diff.eqStage;
  const em = enemyDefEm(eqS, "endless"),
    sc = enemyScale(eqS, "endless"),
    rawSpd = 62 + eqS * 5.5 + 1.2;
  const maxHp = Math.round((108 + eqS * 30) * ENEMY_CURVE.bossHp * boss.hpM * sc.hp);
  return {
    id: uid(),
    isBoss: true,
    isHuntBoss: true,
    defId: boss.id,
    name: boss.name,
    color: boss.color,
    elemId: hunt?.el || BOSS_ELEMS[stage % 5],
    specials: boss.specials || [],
    hp: maxHp,
    maxHp,
    atk: Math.round((10.3 + eqS * 4.5) * ENEMY_CURVE.bossAtk * boss.atkM * sc.atk),
    spd: capEnemySpd(Math.round(rawSpd * boss.spdM)),
    def: Math.round((2 + eqS * 2.5) * em),
    skills: boss.skills,
    skillCds: boss.skills.map(() => 0),
    cr: 0,
    dotTurns: 0,
    dotDmg: 0,
    poisonStacks: 0,
    poisonDur: 0,
    stunned: false,
    enraged: false,
    spdDown: 0,
    shield: 0,
    maxShield: 0,
    defBreakTurns: 0,
    hasRevive: boss.specials?.includes("revive"),
    revived: false,
    hasShield: boss.specials?.includes("shield"),
    ...(boss.specials?.includes("shield") ? {
      shield: Math.round(maxHp * 0.2),
      maxShield: Math.round(maxHp * 0.2)
    } : {}),
    hasDualAtk: boss.specials?.includes("dual_atk"),
    hasAoeResist: boss.specials?.includes("aoe_resist"),
    hasReflect: boss.specials?.includes("reflect")
  };
}
function sealBoss(b, seals) {
  if (!seals || !seals.length) return b;
  let o = {
    ...b
  };
  if (seals.includes("fury")) o.atk = Math.round(o.atk * SEAL_K.fury);
  if (seals.includes("bulwark")) {
    const k = SEAL_K.bulwark;
    o.hp = Math.round(o.hp * k);
    o.maxHp = Math.round(o.maxHp * k);
    if (o.maxShield) {
      o.shield = Math.round(o.shield * k);
      o.maxShield = Math.round(o.maxShield * k);
    }
  }
  if (seals.includes("haste")) o.spd = Math.round(o.spd * SEAL_K.haste);
  return o;
}
function rollHuntRarity(diffIdx, seals) {
  const w = HUNT_RARITY[diffIdx] || HUNT_RARITY[0];
  const tot = w.reduce((a, b) => a + b, 0);
  let r = _globalRng.next() * tot,
    ri = 0;
  for (let i = 0; i < w.length; i++) {
    r -= w[i];
    if (r <= 0) {
      ri = i;
      break;
    }
  }
  const cap = diffIdx >= 2 ? 5 : 3;
  const n = (seals || []).length;
  if (n && ri < cap && _globalRng.chance(SEAL_K.luck * n)) ri++;
  return RARITIES[Math.min(ri, cap)];
}
function makeHuntLoot(huntGroup, diffIdx, stage, hunt) {
  const loots = [];
  const setPool = huntGroup.sets;
  const setId = hunt && setPool.includes(hunt.set) ? hunt.set : null;
  const count = rng(...HUNT_PIECES[diffIdx >= 2 ? 1 : 0]);
  for (let i = 0; i < count; i++) loots.push(makeEquip(stage, "endless", {
    rarity: rollHuntRarity(diffIdx, hunt?.seals),
    setId: setId || _globalRng.pick(setPool)
  }));
  if (_globalRng.chance(HUNT_STONES[0])) loots.push(makeEnhanceStone());
  if (_globalRng.chance(HUNT_STONES[1])) loots.push(makeReforgeStone());
  return loots;
}
const BLESS_MAP = Object.fromEntries(BLESS_NODES.map(n => [n.id, n]));
const blessText = n => n.t(n.s);
function blessPicks(buffs) {
  const out = Array(9).fill(null);
  (buffs || []).forEach(b => {
    const n = b && BLESS_MAP[b.id];
    if (n) out[n.tier - 1] = n;
  });
  return out;
}
const blessPath = picks => picks[0] ? picks[0].n : 0;
function blessChoices(tier, path) {
  return BLESS_NODES.filter(n => n.tier === tier && (!n.path || n.path === path));
}
const blessOpen = cl => REALM_RANK(cl || 1);
const blessMissing = p => Math.max(0, blessOpen(p.cl) - blessPicks(p.buffs).slice(0, blessOpen(p.cl)).filter(Boolean).length);
function pickBlessing(buffs, id) {
  const n = BLESS_MAP[id];
  if (!n) return buffs || [];
  const picks = blessPicks(buffs);
  if (n.path && n.path !== blessPath(picks)) return buffs || [];
  picks[n.tier - 1] = n;
  if (n.tier === 1) [2, 9].forEach(t => {
    const o = picks[t - 1];
    if (o && o.path !== n.n) picks[t - 1] = null;
  });
  return picks.filter(Boolean).map(x => ({
    id: x.id
  }));
}
function blessProblem(ids, cl) {
  if (!Array.isArray(ids) || ids.length > 9) return "blessings";
  const ns = ids.map(id => BLESS_MAP[id]);
  if (ns.some(n => !n)) return "blessings";
  if (new Set(ns.map(n => n.tier)).size !== ns.length || ns.some(n => n.tier > blessOpen(cl))) return "blessings";
  const root = ns.find(n => n.tier === 1);
  return ns.some(n => n.path && (!root || n.path !== root.n)) ? "blessings" : null;
}
function getBuffBonuses(buffs) {
  return inBattle(2, buffs, _buffBonuses);
}
function _buffBonuses(buffs) {
  const b = {};
  BLESS_KEYS.forEach(k => b[k] = 0);
  (buffs || []).forEach(bf => {
    const n = BLESS_MAP[bf.id];
    if (n) Object.entries(n.s).forEach(([k, v]) => b[k] += v);
  });
  return b;
}
function blessDmgMult(cs, opts, spd) {
  let p = 0;
  const t = opts.tgt,
    hp = opts.hpPct ?? 1,
    bt = opts.bt ?? cs.bt;
  if (bt !== undefined) {
    if (cs.ramp) p += cs.ramp * Math.min(5, bt);
    if (cs.opener && bt < 3) p += cs.opener;
    if (cs.firstCrit && bt === 0) p += cs.firstCrit;
  }
  if (cs.lowPower && hp < .5) p += cs.lowPower;
  if (cs.fury) p += cs.fury * (1 - Math.min(1, Math.max(0, hp)));
  if (cs.perSpd) p += cs.perSpd * Math.max(0, spd - 100) / 10;
  if (t && t.maxHp) {
    const r = t.hp / t.maxHp;
    if (cs.foeHigh && r > .7) p += cs.foeHigh;
    if (cs.foeLow && r <= .7) p += cs.foeLow;
    if (cs.foeStrong && (t.isBoss || t.isElite || t.hero)) p += cs.foeStrong;
  }
  return 1 + p / 100;
}
function rarityRow(stage = 1, mode = "normal", art = false) {
  const boost = (mode === "endless" ? 3 : 0) + Math.floor((stage - 1) / 3);
  let w = [0, 24 + boost, 18 + boost, 11 + boost, 5 + boost * .5, 2 + boost * .1].map(v => Math.min(v, 45));
  w[0] = Math.max(6, 100 - w.reduce((a, b) => a + b, 0));
  if (art) {
    const cut = (w[0] + w[1]) / 2,
      up = w[2] + w[3];
    w = [w[0] / 2, w[1] / 2, w[2] + cut * w[2] / up, w[3] + cut * w[3] / up, w[4], w[5]];
  } else if (mode === "endless" && stage > 50) {
    const s = Math.min(stage, 150),
      i = Math.max(1, DEEP_GEAR.findIndex(r => s <= r[0])),
      a = DEEP_GEAR[i - 1],
      b = DEEP_GEAR[i],
      k = (s - a[0]) / (b[0] - a[0]);
    w = a.slice(1).map((v, j) => v + (b[j + 1] - v) * k);
  }
  const tot = w.reduce((a, b) => a + b, 0);
  return w.map(v => v / tot * 100);
}
function rollRarity(stage = 1, mode = "normal", art = false) {
  const w = rarityRow(stage, mode, art);
  let r = _globalRng.next() * 100;
  for (let i = 0; i < RARITIES.length; i++) {
    r -= w[i];
    if (r < 0) return RARITIES[i];
  }
  return RARITIES[RARITIES.length - 1];
}
function makeEquip(stage = 1, mode = "normal", opt = {}) {
  const rarity = opt.rarity || rollRarity(stage, mode);
  const ri = RARITIES.indexOf(rarity);
  const cfg = RARITY_CONFIG[rarity];
  const er = equipRNG(uid());
  const slotDef = opt.slot && EQUIP_SLOTS.find(x => x.id === opt.slot) || er.pick(EQUIP_SLOTS);
  const mainPool = SLOT_MAIN[slotDef.id];
  const mainStat = er.pick(mainPool);
  const mr = BASE_MAIN[rarity][mainStat] || [100, 200];
  const mainVal = rng(mr[0], mr[1]);
  const subPool = shuffle(SLOT_SUBS[slotDef.id].filter(s => s !== mainStat));
  const totalSubs = rarity === "epic" ? 4 : cfg.subCount;
  const allSubStats = subPool.slice(0, Math.min(totalSubs, subPool.length)).map(k => {
    const sr = BASE_SUB[rarity][k] || [10, 20];
    return {
      key: k,
      val: rng(sr[0], sr[1]),
      rolls: 0
    };
  });
  const activeSetPool = EQUIP_SETS.filter(s => s.id !== "vitality");
  const setId = opt.setId || er.pick(activeSetPool).id;
  const names = ["Common", "Uncommon", "Rare", "Epic", "Legendary", "Mythic"];
  return {
    id: uid(),
    type: "equip",
    slot: slotDef.id,
    slotName: slotDef.name,
    rarity,
    icon: SLOT_ICON[slotDef.id],
    displayName: `${names[ri]} ${slotDef.name}`,
    mainStat,
    mainVal,
    allSubStats,
    level: 0,
    cp: R_CP[rarity],
    setId,
    locked: false
  };
}
function getVisibleSubCount(e) {
  const cfg = RARITY_CONFIG[e.rarity];
  if (!cfg) return 0;
  if (e.rarity === "epic") return e.level >= 12 ? 4 : 3;
  return cfg.subCount;
}
function calcGearScore(e) {
  if (!e || e.type !== "equip") return 0;
  const T = MAINSTAT_TABLE[e.mainStat];
  let sc = (T ? mainStatValue(e) / T[15] : .5) * 40;
  (e.allSubStats || []).slice(0, getVisibleSubCount(e)).forEach(s => {
    sc += subStatValue(e, s) / (STAT_INCREASE[s.key]?.[1] || 9) * 10;
  });
  return Math.round(sc);
}
function makeMartialItem(stage = 1, mode = "normal") {
  const pool = MARTIAL_SCHOOLS;
  const sc = _globalRng.pick(pool);
  let rarity = rollRarity(stage, mode, true);
  return {
    id: uid(),
    type: "martial",
    schoolId: sc.id,
    name: sc.name,
    color: sc.color,
    rarity,
    scaleStat: sc.scaleStat,
    desc: sc.desc,
    tags: sc.tags || [],
    moves: sc.moves.map(m => ({
      ...m,
      currentCd: 0,
      skillLv: 0
    })),
    baseMoves: sc.moves.map(m => ({
      ...m
    })),
    level: 0,
    fusionCount: 0,
    cp: R_CP[rarity] * 4
  };
}
function makeSkillBook(tier) {
  return {
    id: uid(),
    type: "special",
    subtype: "skillbook",
    tier,
    stackable: true,
    name: `Manual ${tier}`,
    icon: SKILLBOOK_ICONS[tier - 1],
    rarity: ["uncommon", "rare", "epic"][tier - 1],
    desc: `Upgrade S${tier} of equipped art`,
    cp: 0
  };
}
function makeEnhanceStone() {
  return {
    id: uid(),
    type: "special",
    subtype: "enhance_stone",
    stackable: true,
    name: "Enhance Stone",
    icon: "\uE05F",
    rarity: "epic",
    desc: "Every line of a +15 piece +8%, once",
    cp: 0
  };
}
function makeReforgeStone() {
  return {
    id: uid(),
    type: "special",
    subtype: "reforge_stone",
    stackable: true,
    name: "Reforge Stone",
    icon: "\uE060",
    rarity: "rare",
    desc: "Reroll 1 sub on +15 gear",
    cp: 0
  };
}
function addToInv(inv, item) {
  if (item.stackable) {
    const key = item.subtype === "skillbook" ? `${item.subtype}_${item.tier}` : item.subtype;
    const ex = inv.find(x => {
      const xk = x.subtype === "skillbook" ? `${x.subtype}_${x.tier}` : x.subtype;
      return x.stackable && xk === key;
    });
    if (ex) return inv.map(x => x.id === ex.id ? {
      ...x,
      count: (x.count || 1) + (item.count || 1)
    } : x);
  }
  return [...inv, {
    ...item,
    count: item.count || 1
  }];
}
function lineRange(rarity, key, rolls) {
  const b = BASE_SUB[rarity]?.[key],
    i = STAT_INCREASE[key];
  if (!b || !i) return [1, 1];
  return [b[0] + rolls * i[0], b[1] + rolls * i[1]];
}
function lineQuality(rarity, sub) {
  const [lo, hi] = lineRange(rarity, sub.key, sub.rolls || 0);
  return hi > lo ? clamp((sub.val - lo) / (hi - lo), 0, 1) : 1;
}
const reforgeCeil = (e, i) => e.reforgedSub === i && typeof e.rfQ === "number" ? e.rfQ : lineQuality(e.rarity, e.allSubStats[i]);
function reforgeRange(e, i, key) {
  const [lo, hi] = lineRange(e.rarity, key, e.allSubStats[i].rolls || 0);
  return [lo, Math.floor(lo + (hi - lo) * reforgeCeil(e, i))];
}
function canReforge(e, i, key) {
  return !!(e && (!e.rfK || e.rfK.includes(key)) && e.type === "equip" && e.level >= 15 && e.allSubStats?.[i] && (e.reforgedSub == null || e.reforgedSub === i) && key !== e.mainStat && STAT_INCREASE[key] && !e.allSubStats.some((s, j) => j !== i && s.key === key));
}
function reforgeLine(e, i, key, rnd) {
  const q = reforgeCeil(e, i),
    [lo, hi] = lineRange(e.rarity, key, e.allSubStats[i].rolls || 0);
  return {
    ...e,
    reforgedSub: i,
    rfQ: q,
    ...(!e.rfK && key !== e.allSubStats[i].key ? {
      rfK: [e.allSubStats[i].key, key]
    } : {}),
    allSubStats: e.allSubStats.map((s, j) => j === i ? {
      ...s,
      key,
      val: Math.floor(lo + (hi - lo) * q * rnd)
    } : s)
  };
}
function makeBreakthroughPill(stage) {
  const rank = clamp(Math.floor((stage - 1) / 2), 0, 8);
  return {
    id: uid(),
    type: "special",
    subtype: "pill",
    name: PILL_NAMES[rank],
    icon: PILL_ICONS[rank],
    rarity: RARITIES[Math.min(rank + 1, 5)],
    rank,
    desc: `Rank-up: ${REALMS[rank]} → ${REALMS[rank + 1] || "???"}`,
    cp: 0
  };
}
function gearLabel(it) {
  if (!it) return "";
  if (it.type !== "equip") return it.displayName || it.name || "";
  const sd = EQUIP_SLOTS.find(x => x.id === it.slot);
  const st = it.setId && SET_MAP[it.setId];
  return st ? `${sd?.name || it.slotName || ""} · ${st.name}` : sd?.name || it.slotName || it.displayName || "";
}
const _memo = [new WeakMap(), new WeakMap(), new WeakMap()];
function inBattle(i, list, fn) {
  if (!_fx || !list) return fn(list);
  let r = _memo[i].get(list);
  if (!r) {
    r = Object.freeze(fn(list));
    _memo[i].set(list, r);
  }
  return r;
}
function getSetBonuses(equips) {
  return inBattle(0, equips, _setBonuses);
}
function getEquipStats(equips) {
  return inBattle(1, equips, _equipStats);
}
function _setBonuses(equips) {
  const counts = {};
  equips.forEach(e => {
    if (e && e.setId) counts[e.setId] = (counts[e.setId] || 0) + 1;
  });
  const bonuses = {
    atkPct: 0,
    hpPct: 0,
    defFlat: 0,
    defPct: 0,
    spd: 0,
    pierce: 0,
    critR: 0,
    critD: 0,
    dmgReduce: 0,
    extraTurn: 0,
    lifesteal: 0,
    reflect: 0,
    eff: 0,
    effRes: 0,
    shieldPct: 0,
    defBreak: 0,
    dualAtk: 0,
    fortify: 0,
    counterChance: 0,
    dodgeChance: 0,
    hpRegen: 0,
    nullifyOnDodge: 0
  };
  const activeNames = [];
  Object.entries(counts).forEach(([sid, cnt]) => {
    const set = SET_MAP[sid];
    if (!set) return;
    const apply = b => {
      if (!b) return;
      Object.entries(b).forEach(([k, v]) => {
        if (k !== "desc" && bonuses[k] !== undefined) bonuses[k] += v;
      });
    };
    if (cnt >= 6 && set.b6) {
      apply(set.b6);
      activeNames.push(`${set.icon}${set.name} 6`);
    } else if (cnt >= 4 && set.b4) {
      apply(set.b4);
      activeNames.push(`${set.icon}${set.name} 4`);
    } else if (cnt >= 3 && set.b3) {
      apply(set.b3);
      activeNames.push(`${set.icon}${set.name} 3`);
    } else if (cnt >= 2 && set.b2) {
      apply(set.b2);
      activeNames.push(`${set.icon}${set.name} 2`);
    }
  });
  return {
    bonuses,
    activeNames,
    counts
  };
}
function _equipStats(equips) {
  let s = {
    hpFlat: 0,
    hpPct: 0,
    atkFlat: 0,
    atkPct: 0,
    defFlat: 0,
    defPct: 0,
    critR: 0,
    critD: 0,
    spd: 0,
    eff: 0,
    effRes: 0,
    hpRegen: 0
  };
  equips.forEach(e => {
    if (!e) return;
    const add = (k, v) => {
      if (s[k] !== undefined) s[k] += v;
    };
    const mainAtLv = mainStatValue(e);
    add(e.mainStat, mainAtLv);
    const vis = getVisibleSubCount(e);
    (e.allSubStats || []).slice(0, vis).forEach(sub => add(sub.key, subStatValue(e, sub)));
  });
  const {
    bonuses
  } = getSetBonuses(equips);
  s.atkPct += bonuses.atkPct || 0;
  s.hpPct += bonuses.hpPct || 0;
  s.defFlat += bonuses.defFlat || 0;
  s.defPct += bonuses.defPct || 0;
  s.spd += bonuses.spd || 0;
  s.critR += bonuses.critR || 0;
  s.critD += bonuses.critD || 0;
  s.eff += bonuses.eff || 0;
  s.effRes += bonuses.effRes || 0;
  return s;
}
function calcBaseAtk(stage, cl = 1) {
  return Math.floor(12 + stage * 3.5 + charBonus(cl).atk);
}
function calcBaseHp(stage, cl = 1) {
  return Math.floor(250 + stage * 18 + charBonus(cl).hp);
}
function calcBaseDef(cl = 1) {
  return Math.floor(charBonus(cl).def);
}
function calcAtk(equips, stage, cl = 1, buffs, mastery, negBonus) {
  const b = calcBaseAtk(stage, cl);
  const es = getEquipStats(equips);
  const bb = getBuffBonuses(buffs);
  const mb = mastery || {};
  const nb = negBonus || {};
  return Math.floor((b + es.atkFlat) * (1 + (es.atkPct + bb.atkPct + (mb.atkPct || 0) + (nb.atkPct || 0)) / 100));
}
function calcMaxHp(equips, stage, cl = 1, buffs, mastery) {
  const b = calcBaseHp(stage, cl);
  const es = getEquipStats(equips);
  const bb = getBuffBonuses(buffs);
  const mb = mastery || {};
  return Math.floor((b + es.hpFlat) * (1 + (es.hpPct + bb.hpPct + (mb.hpPct || 0)) / 100));
}
function calcDef(equips, cl = 1, buffs, mastery) {
  const b = calcBaseDef(cl);
  const es = getEquipStats(equips);
  const bb = getBuffBonuses(buffs);
  const mb = mastery || {};
  return Math.floor((b + es.defFlat + bb.defFlat) * (1 + (es.defPct + (mb.defPct || 0)) / 100) * (1 + (bb.defPct || 0) / 200));
}
function crFillRate(spd) {
  return spd / SPD_BASE;
}
function calcSpd(equips, buffs, mastery) {
  const es = getEquipStats(equips);
  const bb = getBuffBonuses(buffs);
  const mb = mastery || {};
  return r1(100 + es.spd + bb.spd + (mb.spd || 0));
}
function calcEff(equips, buffs, mastery) {
  const es = getEquipStats(equips);
  const bb = getBuffBonuses(buffs);
  const mb = mastery || {};
  return r1(es.eff + (bb.eff || 0) + (mb.eff || 0));
}
function calcEffRes(equips, buffs, mastery) {
  const es = getEquipStats(equips);
  const bb = getBuffBonuses(buffs);
  const mb = mastery || {};
  return r1(es.effRes + (bb.effRes || 0) + (mb.effRes || 0));
}
function calcCritR(equips, buffs, mastery) {
  const es = getEquipStats(equips);
  const bb = getBuffBonuses(buffs);
  const mb = mastery || {};
  return r1(5 + es.critR + (bb.critR || 0) + (mb.critR || 0));
}
function calcCritD(equips, buffs, mastery) {
  const es = getEquipStats(equips);
  const bb = getBuffBonuses(buffs);
  const mb = mastery || {};
  let cr = calcCritR(equips, buffs, mastery);
  let cd = 150 + es.critD + (bb.critD || 0) + (mb.critD || 0);
  if (cr > 100) cd += (cr - 100) * 2;
  return r1(cd);
}
function softCap(v, soft, hard) {
  v = Math.max(0, v);
  return Math.min(hard, v <= soft ? v : soft + (v - soft) * 0.5);
}
function combatStats(equips, buffs, mastery) {
  const {
    bonuses: sb
  } = getSetBonuses(equips || []);
  const bb = getBuffBonuses(buffs);
  const mb = mastery || {};
  const t = k => (sb[k] || 0) + (bb[k] || 0) + (mb[k] || 0);
  return {
    pierce: clamp(t("pierce"), 0, 50),
    lifesteal: softCap(t("lifesteal"), 20, 25),
    dmgReduce: softCap(t("dmgReduce"), 40, 50),
    dodge: softCap(t("dodgeChance"), 30, 40),
    counter: clamp(t("counterChance"), 0, 100),
    hpRegen: Math.max(0, t("hpRegen")),
    shieldPct: Math.max(0, t("shieldPct")) + Math.max(0, t("hpShield")),
    healPow: t("healPow") + t("elemHeal"),
    dotDmg: t("dotDmg") + t("elemDot"),
    burnDmg: t("burnDmg"),
    dmgPct: t("elemDmg") + t("dmgPct"),
    elemCrit: t("elemCrit"),
    defAtk: Math.max(0, t("defAtk")),
    highHpAtk: t("highHpAtk"),
    armorShred: Math.max(0, t("armorShred")),
    dotSlow: Math.max(0, t("dotSlow")),
    burnTaken: t("burnTaken"),
    debuffDur: t("debuffDur"),
    fortify: Math.max(0, t("fortify")),
    ...Object.fromEntries(["ramp", "opener", "crStart", "lowHeal", "lowGuard", "lowPower", "foeHigh", "foeLow", "foeStrong", "crHit", "crCrit", "firstCrit", "fury", "leech", "undying", "nthHit", "perSpd", "crPull", "dodgeFirst"].map(k => [k, bb[k] || 0])),
    nullifyOnDodge: Math.max(0, t("nullifyOnDodge")),
    defBreak: Math.max(0, t("defBreak")),
    dualAtk: Math.max(0, t("dualAtk")),
    extraTurn: Math.max(0, t("extraTurn")),
    reflect: Math.max(0, t("reflect"))
  };
}
function calcCP(equips, martial) {
  let cp = 0;
  equips.forEach(e => e && (cp += e.cp * (1 + e.level * 0.05)));
  if (martial) cp += martial.cp;
  return Math.round(cp);
}
let _fx = null,
  _fxFlip = false,
  _fxSkill = null;
function newFx() {
  return {
    sk: {
      p: {},
      e: {}
    },
    p: {},
    e: {},
    dot: {}
  };
}
function copyFx(f) {
  if (!f) return newFx();
  const sk = o => {
    const r = {};
    for (const k in o) r[k] = {
      ...o[k]
    };
    return r;
  };
  return {
    sk: {
      p: sk(f.sk.p),
      e: sk(f.sk.e)
    },
    p: {
      ...f.p
    },
    e: {
      ...f.e
    },
    dot: {
      ...f.dot
    }
  };
}
function withFx(st, fn) {
  if (_fx) return fn(st);
  _fx = copyFx(st._fx);
  try {
    const r = fn(st);
    return r === st ? st : {
      ...r,
      _fx
    };
  } finally {
    _fx = null;
    _fxFlip = false;
    _fxSkill = null;
  }
}
const fxSide = me => me !== _fxFlip ? "p" : "e";
function fxAdd(me, key, n = 1) {
  if (!_fx || !n) return;
  const o = _fx[fxSide(me)];
  o[key] = (o[key] || 0) + n;
}
function fxUse(name) {
  if (!_fx) return;
  const o = _fx.sk[fxSide(true)];
  _fxSkill = o[name] = o[name] || {
    n: 0,
    dmg: 0,
    heal: 0
  };
  _fxSkill.n++;
}
function fxDmg(n) {
  if (_fx && _fxSkill && n > 0) _fxSkill.dmg += Math.floor(n);
}
function fxHeal(n) {
  if (_fx && _fxSkill && n > 0) _fxSkill.heal += Math.floor(n);
}
function fxDot(id, kind, n) {
  if (!_fx || !n) return;
  fxAdd(true, kind, n);
  _fx.dot[id] = (_fx.dot[id] || 0) + n;
}
function waveReport(s, extra) {
  const f = _fx || s._fx || newFx();
  const es = s._entityStats || {},
    er = s._enemyDmgRecv || {},
    et = s._enemyTurns || {};
  return {
    k: uid(),
    stage: s.stage,
    wave: s.wave,
    tw: s.tw,
    mode: s.mode,
    dmg: (s._statDmgDealt || 0) + (f.p.burn || 0) + (f.p.poison || 0),
    recv: (s._statDmgReceived || 0) + (f.e.burn || 0) + (f.e.poison || 0),
    heal: s._statHealed || 0,
    turns: s._playerTurns || 0,
    enemies: (s._waveEnemies || s.enemies || []).map(e => ({
      defId: e.defId,
      name: e.name,
      dmg: (es[e.id] || {}).dmg || 0,
      recv: (er[e.id] || 0) + (f.dot[e.id] || 0),
      turns: et[e.id] || 0
    })),
    fx: copyFx(f),
    ...extra
  };
}
function freshCounts(enemies) {
  return {
    _statDmgDealt: 0,
    _statDmgReceived: 0,
    _statHealed: 0,
    _entityStats: {},
    _enemyDmgRecv: {},
    _playerTurns: 0,
    _enemyTurns: {},
    _waveEnemies: (enemies || []).map(e => ({
      ...e
    })),
    _fx: null
  };
}
function artStat(ss, st, move) {
  const {
    atk,
    spd,
    def,
    hp
  } = st;
  if (ss === "spd") return atk * (ART_K.spd0 + spd / ART_K.spdPer);
  if (ss === "def") return def * ART_K.def * (move?.defScale || 1) + atk * ART_K.defAtk + (move?.hpScale ? hp * move.hpScale / 100 : 0);
  if (ss === "hp") return atk * ART_K.hpAtk + hp * ART_K.hp;
  return ss === "atk_elem" ? atk * ART_K.elem : atk;
}
const afterDef = (raw, def) => raw * HERO_DEF_K / (HERO_DEF_K + Math.max(0, def));
function enemyDefMult(tgt, move, cs) {
  if (!tgt || !tgt.def) return 1;
  if ((move?.type || "").includes("pierce")) return 1;
  let d = tgt.def;
  if ((tgt.defBuff || 0) > 0) d *= STATUS.defUp;
  if ((tgt.shred || 0) > 0) d *= Math.max(0, 1 - tgt.shred * (cs?.armorShred || 0) / 100);
  if ((tgt.defDown || 0) > 0) d *= 1 - tgt.defDown / 100;
  d *= 1 - Math.min(50, (cs?.pierce || 0) + (move?.defIgnore || 0)) / 100;
  return 1 - Math.min(0.5, d / (d + DEF_K));
}
function moveBaseDmg(equips, stage, move, school, tElem, pElem, maxHp, cl, buffs, mastery, cs, hpPct) {
  let atk = calcAtk(equips, stage, cl, buffs, mastery);
  const spd = calcSpd(equips, buffs, mastery) + martialPassives(school).spdBonus;
  const def = calcDef(equips, cl, buffs, mastery);
  if (cs.defAtk > 0) atk = Math.floor(atk + def * cs.defAtk / 100);
  if (cs.highHpAtk > 0 && (hpPct ?? 1) > 0.8) atk = Math.floor(atk * (1 + cs.highHpAtk / 100));
  const rm = RARITY_MULT[school?.rarity] || 1.0;
  return Math.floor(artStat(school?.scaleStat || "atk", {
    atk,
    spd,
    def,
    hp: calcMaxHp(equips, stage, cl, buffs, mastery)
  }, move) * move.power * rm);
}
function branchCritBonus(move, tgt) {
  return (move.bonusCrit || 0) + (move.echoCritBonus && (tgt?.afterimageStacks || 0) >= 2 ? move.echoCritBonus : 0);
}
function executeMult(move, tgt) {
  return move.execute && tgt && tgt.maxHp && tgt.hp / tgt.maxHp < 0.3 ? 1 + move.execute / 100 : 1;
}
function calcMoveDmg(equips, stage, move, school, tElem, pElem, maxHp, cl = 1, buffs, mastery, opts = {}) {
  const cs = opts.cs || combatStats(equips, buffs, mastery);
  let base = moveBaseDmg(equips, stage, move, school, tElem, pElem, maxHp, cl, buffs, mastery, cs, opts.hpPct);
  const critR = Math.min(calcCritR(equips, buffs, mastery), 100);
  const critD = calcCritD(equips, buffs, mastery);
  let effCritR = critR;
  if (elemMult(pElem, tElem) > 1) effCritR += cs.elemCrit;
  effCritR += branchCritBonus(move, opts.tgt);
  const rolled = combatChance(effCritR);
  const isCrit = rolled || cs.firstCrit > 0 && (opts.bt ?? cs.bt) === 0;
  fxAdd(true, "hit");
  if (isCrit) fxAdd(true, "crit");
  if (isCrit) base = Math.floor(base * (critD + (move.bonusCritD || 0)) / 100);
  const em2 = elemMult(pElem, tElem);
  base = Math.floor(base * em2);
  base = Math.floor(base * (1 + cs.dmgPct / 100) * (opts.atkDown ? STATUS.atkDown : 1) * (opts.atkUp ? STATUS.atkUp : 1) * executeMult(move, opts.tgt) * enemyDefMult(opts.tgt, move, cs) * blessDmgMult(cs, opts, calcSpd(equips, buffs, mastery) + martialPassives(school).spdBonus));
  return {
    dmg: Math.max(1, base + combatInt(-2, 3)),
    isCrit
  };
}
function previewDmg(equips, stage, move, school, tElem, pElem, maxHp, cl = 1, buffs, mastery, opts = {}) {
  const cs = opts.cs || combatStats(equips, buffs, mastery);
  let base = moveBaseDmg(equips, stage, move, school, tElem, pElem, maxHp, cl, buffs, mastery, cs, opts.hpPct);
  let critR = Math.min(calcCritR(equips, buffs, mastery), 100);
  if (elemMult(pElem, tElem) > 1) critR += cs.elemCrit;
  critR += branchCritBonus(move, opts.tgt);
  if (cs.firstCrit > 0 && (opts.bt ?? cs.bt) === 0) critR = 100;
  critR = Math.min(critR, 100) / 100;
  const critD = (calcCritD(equips, buffs, mastery) + (move.bonusCritD || 0)) / 100;
  base = Math.floor(base * (1 + critR * (critD - 1)));
  base = Math.floor(base * elemMult(pElem, tElem) * (1 + cs.dmgPct / 100) * (opts.atkDown ? STATUS.atkDown : 1) * (opts.atkUp ? STATUS.atkUp : 1) * executeMult(move, opts.tgt) * enemyDefMult(opts.tgt, move, cs) * blessDmgMult(cs, opts, calcSpd(equips, buffs, mastery) + martialPassives(school).spdBonus));
  return Math.max(1, base);
}
function capEnemySpd(spd) {
  return spd <= ENEMY_SPD_SOFT ? spd : Math.floor(ENEMY_SPD_SOFT + (spd - ENEMY_SPD_SOFT) * ENEMY_SPD_OVER);
}
function enemyEffSpd(e, dotSlow) {
  let v = e.spd * ((e.spdDown || 0) > 0 ? 0.8 : 1);
  if (dotSlow && ((e.dotTurns || 0) > 0 || (e.poisonStacks || 0) > 0)) v *= 1 - dotSlow / 100;
  return Math.max(1, Math.floor(v));
}
function martialPassives(martial) {
  const out = {
    spdBonus: 0,
    counterChance: 0,
    dmgReduce: 0,
    revive: false,
    afterimageDmgReduce: 0
  };
  (martial?.moves || []).forEach(m => {
    if (!m) return;
    out.spdBonus += m.spdBonus || 0;
    out.counterChance += m.counterChance || 0;
    out.dmgReduce += m.dmgReduce || 0;
    if (m.revive) out.revive = true;
    out.afterimageDmgReduce = Math.max(out.afterimageDmgReduce, m.afterimageDmgReduce || 0);
  });
  return out;
}
function playerSpdOf(equips, buffs, mastery, martial) {
  return calcSpd(equips, buffs, mastery) + martialPassives(martial).spdBonus;
}
function initCR(pSpd, enemies) {
  const mx = Math.max(pSpd, ...enemies.map(e => enemyEffSpd(e)));
  return {
    pCR: Math.floor(60 * pSpd / mx),
    enemies: enemies.map(e => ({
      ...e,
      cr: Math.floor(60 * enemyEffSpd(e) / mx)
    }))
  };
}
function predictTurns(state, n = 6) {
  const cs = combatStats(state.equips, state.buffs, state.mastery);
  const pBase = state._adjustedPSpd || playerSpdOf(state.equips, state.buffs, state.mastery, state.martial);
  const pSpd = (state.pfx?.spdDown || 0) > 0 ? Math.floor(pBase * STATUS.spdDown) : pBase;
  const units = [{
    key: "player",
    cr: Math.min(100, state.pCR || 0),
    rate: crFillRate(pSpd),
    pl: true
  }];
  (state.enemies || []).forEach(e => {
    if (e.hp > 0) units.push({
      key: e.id,
      cr: e.cr || 0,
      rate: crFillRate(enemyEffSpd(e, cs.dotSlow)),
      pl: false
    });
  });
  const out = [];
  for (let k = 0; k < n; k++) {
    let pick = units.filter(u => u.cr >= 100).sort((a, b) => b.pl - a.pl || b.cr - a.cr)[0];
    if (!pick) {
      let t = Infinity;
      units.forEach(u => {
        const tt = (100 - u.cr) / u.rate;
        if (tt < t - 1e-9 || Math.abs(tt - t) < 1e-9 && u.pl) {
          t = tt;
          pick = u;
        }
      });
      units.forEach(u => {
        u.cr += u.rate * t;
      });
      pick.cr = 100;
    }
    out.push(pick.key);
    pick.cr = 0;
  }
  return out;
}
function applyWaveSpdVariance(entities, pSpd) {
  const pVar = 1.0 + _globalRng.next() * 0.05;
  const adjustedPSpd = Math.floor(pSpd * pVar);
  const adjusted = entities.map(e => ({
    ...e,
    spd: Math.floor(e.spd * (1.0 + _globalRng.next() * 0.05))
  }));
  return {
    adjustedPSpd,
    enemies: adjusted
  };
}
function applyPlayerEffect(pfx, eff, hitRaw) {
  switch (eff) {
    case "stun":
      return {
        ...pfx,
        stun: true
      };
    case "spd_down":
      return {
        ...pfx,
        spdDown: 2
      };
    case "atk_down":
      return {
        ...pfx,
        atkDown: 2
      };
    case "heal_block":
      return {
        ...pfx,
        healBlock: 2
      };
    case "cr_delay":
      return {
        ...pfx,
        crDelay: true
      };
    case "burn":
      return {
        ...pfx,
        burnTurns: 3,
        burnDmg: Math.max(pfx.burnDmg || 0, Math.max(1, Math.floor(hitRaw * 0.18)))
      };
    case "poison":
      return {
        ...pfx,
        poisonStacks: Math.min(5, (pfx.poisonStacks || 0) + 1),
        poisonDur: 3,
        poisonDmg: Math.max(pfx.poisonDmg || 0, Math.max(1, Math.floor(hitRaw * 0.12)))
      };
  }
  return pfx;
}
function chooseEnemySkill(ne, skills, cds) {
  const hpPct = ne.hp / ne.maxHp;
  const ready = j => (cds[j] || 0) <= 0;
  for (let j = skills.length - 1; j >= 1; j--) {
    const k = skills[j];
    if (ready(j) && k.heal && hpPct < 0.4 && !((ne.healBlock || 0) > 0)) return j;
  }
  for (let j = skills.length - 1; j >= 1; j--) {
    const k = skills[j];
    if (!ready(j) || !k.buff) continue;
    if (k.buff === "def_up" && !((ne.defBuff || 0) > 0)) return j;
    if (k.buff === "atk_up" && !((ne.atkUp || 0) > 0)) return j;
    if (k.buff === "cr_push") return j;
  }
  for (let j = skills.length - 1; j >= 1; j--) {
    const k = skills[j];
    if (ready(j) && (k.mult || 0) > 0 && (k.aoe || k.mult > 1.2 || k.eff || k.drain)) return j;
  }
  return 0;
}
function reviveBosses(enemies, log) {
  let changed = false;
  const out = enemies.map(e => {
    if (e.hp <= 0 && e.hasRevive && !e.revived) {
      changed = true;
      log.push({
        id: uid(),
        msg: `🔥 ${e.name} revives!`,
        cls: "boss"
      });
      return {
        ...e,
        hp: Math.floor(e.maxHp * REVIVE_HP),
        revived: true,
        dotTurns: 0,
        poisonStacks: 0,
        stunned: false,
        cr: 0
      };
    }
    return e;
  });
  return changed ? out : enemies;
}
function heroDebTick(v) {
  const r = {
    ...v
  };
  if (r.defBreakTurns) r.defBreakTurns--;
  if (r.defDownTurns) {
    r.defDownTurns--;
    if (!r.defDownTurns) r.defDown = 0;
  }
  return r;
}
function retarget(s) {
  if (!s || !s.enemies?.length) return s;
  if (s.enemies[s.targetIdx]?.hp > 0) return s;
  const i = s.enemies.findIndex(e => e.hp > 0);
  return i >= 0 && i !== s.targetIdx ? {
    ...s,
    targetIdx: i
  } : s;
}
function resolveEnemyPhase(state) {
  if (state._mirror) return state;
  if (!_fx) {
    if (state.pvp?.seed) _battleSeed = state.pvp.seed;else if (state.bt) _battleSeed = state.bt.sd;
    freezeCombatRng(`${state.combatSeq || 0}:e`);
  }
  return withFx(state, _enemyPhase);
}
function _enemyPhase(state) {
  if (state.mode === "pvp") {
    if (state.phase !== "combat") return state;
    const r = retarget(_resolveEnemyPhase(retarget(state)));
    return r.phase === "dead" ? duelOver({
      ...r,
      phase: "combat",
      hp: 0
    }, false, "you fall") : pvpCheckEnd(r);
  }
  return retarget(_resolveEnemyPhase(retarget(state)));
}
function _resolveEnemyPhase(state) {
  state = {
    ...state,
    _enemyTurns: {
      ...(state._enemyTurns || {})
    },
    _entityStats: {
      ...(state._entityStats || {})
    }
  };
  let {
    pCR,
    enemies,
    hp,
    equips,
    defBuff,
    defBuffAmt,
    log,
    dodge,
    reflectActive,
    martial,
    elem,
    buffs,
    mastery,
    shield
  } = state;
  log = [...log];
  const cl = state.cl || 1;
  const maxHp = state.maxHp;
  const {
    bonuses
  } = getSetBonuses(equips);
  const mp = martialPassives(martial);
  const cs0 = combatStats(equips, buffs, mastery);
  const cs = {
    ...cs0,
    counter: clamp(cs0.counter + mp.counterChance, 0, 100),
    dmgReduce: Math.min(50, cs0.dmgReduce + mp.dmgReduce)
  };
  const dmgReduce = cs.dmgReduce / 100;
  let pfx = {
    ...(state.pfx || makePfx(cs))
  };
  const pSpdBase = state._adjustedPSpd || playerSpdOf(equips, buffs, mastery, martial);
  const curPSpd = () => (pfx.spdDown || 0) > 0 ? Math.floor(pSpdBase * STATUS.spdDown) : pSpdBase;
  const healAmt = a => (pfx.healBlock || 0) > 0 ? 0 : Math.max(0, Math.floor(a * (1 + cs.healPow / 100)));
  let defLeft = defBuff || 0,
    defAmt = defBuffAmt || 0,
    ref = reflectActive || false;
  let dg = typeof dodge === "number" ? dodge : dodge ? 1 : 0;
  let pShield = shield || 0;
  let roundNum = state._roundNum || 0;
  let pcr = Math.min(100, pCR || 0);
  let reviveStage = state._reviveStage;
  let statDmgDealt = state._statDmgDealt || 0,
    statHealed = state._statHealed || 0;
  let lastActor = state._lastActor || null;
  let eFlash = state._eFlash || null;
  const deadState = () => ({
    ...state,
    ...(state.mode === "pvp" ? null : {
      reports: [...(state.reports || []).slice(-9), waveReport({
        ...state,
        _statDmgDealt: statDmgDealt,
        _statHealed: statHealed
      }, {
        lost: true
      })]
    }),
    pfx,
    hp: 0,
    shield: 0,
    enemies,
    log,
    phase: "dead",
    pCR: 0,
    defBuff: 0,
    defBuffAmt: 0,
    reflectActive: false,
    dodge: 0,
    _eFlash: eFlash,
    _roundNum: roundNum,
    _statDmgDealt: statDmgDealt,
    _statHealed: statHealed,
    _lastActor: lastActor
  });
  const tryRevive = () => {
    if (hp > 0 || !mp.revive || reviveStage === state.stage) return false;
    hp = Math.floor(maxHp * REVIVE_HP);
    reviveStage = state.stage;
    fxAdd(true, "revive");
    log.push({
      id: uid(),
      msg: `🔥 Rebirth! You revive with ${hp} HP`,
      cls: "merge"
    });
    return true;
  };
  const saved = () => {
    if (hp <= 0 && cs.undying > 0 && state._undyingStage !== state.stage) {
      hp = Math.max(1, Math.floor(maxHp * cs.undying / 100));
      state = {
        ...state,
        _undyingStage: state.stage
      };
      fxAdd(true, "revive");
      log.push({
        id: uid(),
        msg: `✦ Undying: you stay up with ${hp} HP`,
        cls: "merge"
      });
      return true;
    }
    return tryRevive();
  };
  if (roundNum === 0 && !pfx.begun) {
    pfx = {
      ...pfx,
      begun: 1
    };
    if (cs.dodgeFirst > 0) dg += cs.dodgeFirst;
  }
  function doEnemyTurn(eidx) {
    const e = enemies[eidx];
    if (!e || e.hp <= 0) return;
    lastActor = e.id;
    let ne = {
      ...e,
      stunned: false,
      cr: 0
    };
    if (ne.season) {
      ne.turnN = (ne.turnN || 0) + 1;
      ne.rise = (ne.rise || 1) * SEASON.grow;
      if (ne.turnN % SEASON_ORDER.length === 0) ne.held = {};
    }
    if (ne.spdDown) ne.spdDown = Math.max(0, ne.spdDown - 1);
    if (ne.defBreakTurns > 0) ne.defBreakTurns = Math.max(0, ne.defBreakTurns - 1);
    if (ne.defBuff > 0) ne.defBuff--;
    if (ne.atkDown > 0) ne.atkDown--;
    if (ne.healBlock > 0) ne.healBlock--;
    if (ne.atkUp > 0) ne.atkUp--;
    if (ne.defDownTurns > 0) {
      ne.defDownTurns--;
      if (!ne.defDownTurns) ne.defDown = 0;
    }
    const provoked = (ne.provoked || 0) > 0;
    if (provoked) ne.provoked--;
    if (ne.dotTurns > 0) {
      const dd = ne.dotDmg;
      fxDot(e.id, "burn", Math.min(ne.hp, dd));
      ne = {
        ...ne,
        hp: Math.max(0, ne.hp - dd),
        dotTurns: ne.dotTurns - 1
      };
      log.push({
        id: uid(),
        msg: `🔥 ${e.name} burns ${dd}`,
        cls: "dot"
      });
    }
    if ((ne.poisonStacks || 0) > 0 && (ne.poisonDur || 0) > 0) {
      const pd = Math.max(1, Math.floor(ne.dotDmg || 5) * ne.poisonStacks);
      fxDot(e.id, "poison", Math.min(ne.hp, pd));
      ne = {
        ...ne,
        hp: Math.max(0, ne.hp - pd),
        poisonDur: ne.poisonDur - 1
      };
      if (ne.poisonDur <= 0 && ne.poisonStacks > 1) {
        ne = {
          ...ne,
          poisonStacks: ne.poisonStacks - 1,
          poisonDur: 3
        };
      } else if (ne.poisonDur <= 0) {
        ne = {
          ...ne,
          poisonStacks: 0
        };
      }
      log.push({
        id: uid(),
        msg: `☠ ${e.name} poison ${pd} (${ne.poisonStacks}x)`,
        cls: "dot"
      });
    }
    if (e.stunned) {
      fxAdd(false, "skip");
      ne = {
        ...ne,
        stunned: false
      };
      enemies = enemies.map((en, j) => j === eidx ? ne : en);
      log.push({
        id: uid(),
        msg: `💫 ${e.name} is stunned — skip!`,
        cls: "boss"
      });
      return;
    }
    if (ne.hp <= 0) {
      enemies = enemies.map((en, j) => j === eidx ? ne : en);
      return;
    }
    if (ne.hero && state.mode === "pvp" && state.ghost) {
      const curP = {
        ...state,
        hp,
        pfx,
        shield: pShield,
        defBuff: defLeft,
        defBuffAmt: defAmt,
        dodge: dg,
        reflectActive: ref,
        martial
      };
      const ga = ghostAct(state, curP, ne);
      hp = ga.cur.hp;
      pShield = ga.cur.shield;
      if (ga.cur.clone !== state.clone) state = {
        ...state,
        clone: ga.cur.clone
      };
      pfx = ga.cur.pfx;
      dg = ga.cur.dodge;
      ref = ga.cur.reflectActive;
      pcr = Math.max(-50, pcr + (ga.cur._crShift || 0));
      state = {
        ...state,
        ghost: ga.ghost,
        pvp: {
          ...(state.pvp || {}),
          first: state.pvp?.first || "def",
          ...(state.pvp?.cmd ? {
            cmd: null
          } : null)
        }
      };
      enemies = enemies.map((en, j) => j === eidx ? ga.gv : en);
      ga.log.forEach((l, i) => log.push(i === 0 ? {
        ...l,
        msg: `${ne.name}: ${l.msg}`
      } : l));
      eFlash = {
        id: e.id,
        by: e.name,
        name: ga.name,
        k: uid()
      };
      state._statDmgReceived = (state._statDmgReceived || 0) + ga.dealt;
      if (hp <= 0 && !saved()) return "dead";
      return;
    }
    if (ne.isBoss && !ne.enraged && ne.hp / ne.maxHp < ENRAGE.below) {
      ne = {
        ...ne,
        enraged: true,
        atk: Math.floor(ne.atk * ENRAGE.atk)
      };
      log.push({
        id: uid(),
        msg: `🔥 ${ne.name} ENRAGED!`,
        cls: "boss"
      });
      sfx("enrage");
    }
    if (ne.regenShield && ne.maxShield > 0) ne.shield = Math.min(ne.maxShield, ne.shield + Math.floor(ne.maxShield * 0.1));
    state._enemyTurns[e.id] = (state._enemyTurns[e.id] || 0) + 1;
    const skills = ne.skills || [{
      name: "Action",
      cd: 0,
      mult: 1.0,
      aoe: false
    }];
    const cds = ne.skillCds || skills.map(() => 0);
    const si = ne.season ? SEASON_ORDER[(ne.turnN - 1) % SEASON_ORDER.length] : provoked ? 0 : chooseEnemySkill(ne, skills, cds);
    if (provoked) log.push({
      id: uid(),
      msg: `❗ ${ne.name} is provoked — basic attack only`,
      cls: "skill"
    });
    const sk = skills[si];
    const newCds = cds.map((c, j) => j === si ? sk.cd || 0 : Math.max(0, c - 1));
    const skName = sk.name || "Action";
    eFlash = {
      id: e.id,
      by: e.name,
      name: skName,
      k: uid()
    };
    if (sk.open) {
      ne.defBreakTurns = Math.max(ne.defBreakTurns || 0, 1);
      ne.skillCds = newCds;
      log.push({
        id: uid(),
        msg: `◯ ${ne.name} opens its ring: it takes 50% more damage until its next turn`,
        cls: "merge"
      });
      enemies = enemies.map((en, j) => j === eidx ? ne : en);
      return;
    }
    if (sk.buff === "def_up") {
      ne.defBuff = 3;
      ne.skillCds = newCds;
      log.push({
        id: uid(),
        msg: `🛡 ${ne.name} uses ${skName}! (DEF Up)`,
        cls: "boss"
      });
      enemies = enemies.map((en, j) => j === eidx ? ne : en);
      return;
    }
    if (sk.heal) {
      ne.skillCds = newCds;
      if ((ne.healBlock || 0) > 0) {
        enemies = enemies.map((en, j) => j === eidx ? ne : en);
        log.push({
          id: uid(),
          msg: `🚫 ${ne.name}'s heal is blocked`,
          cls: "skill"
        });
        return;
      }
      const ha = Math.floor(ne.maxHp * (sk.heal / 100));
      enemies = enemies.map((en, j) => j === eidx ? ne : en);
      enemies = enemies.map(x => x.hp > 0 ? {
        ...x,
        hp: Math.min(x.maxHp, x.hp + ha)
      } : x);
      log.push({
        id: uid(),
        msg: `💚 ${ne.name} heals ${ha}HP!`,
        cls: "boss"
      });
      return;
    }
    if (sk.buff === "atk_up") {
      ne = {
        ...ne,
        atkUp: 2,
        skillCds: newCds
      };
      log.push({
        id: uid(),
        msg: `⚔ ${ne.name} uses ${skName}! (ATK Up)`,
        cls: "boss"
      });
      enemies = enemies.map((en, j) => j === eidx ? ne : en);
      return;
    }
    if (sk.buff === "cr_push") {
      ne = {
        ...ne,
        cr: 30,
        skillCds: newCds
      };
      log.push({
        id: uid(),
        msg: `⏩ ${ne.name} uses ${skName}! (CR +30)`,
        cls: "boss"
      });
      enemies = enemies.map((en, j) => j === eidx ? ne : en);
      return;
    }
    const attackOnce = scale => {
      const baseDef = calcDef(equips, cl, buffs, mastery);
      const totalDef = sk.pierce ? 0 : baseDef + (defLeft > 0 ? defAmt : 0);
      let rawA = Math.floor(ne.atk * (sk.mult || 1.0) * scale * (ne.season ? ne.rise : furyMult(state)));
      if (ne.enraged && !ne.season) rawA = Math.floor(rawA * ENRAGE.hit);
      if ((ne.atkUp || 0) > 0) rawA = Math.floor(rawA * STATUS.foeAtkUp);
      if ((ne.atkDown || 0) > 0) rawA = Math.floor(rawA * (1 - (ne.atkDownPct || STATUS.foeAtkDown) / 100));
      if (mp.afterimageDmgReduce && (ne.afterimageStacks || 0) > 0) rawA = Math.floor(rawA * (1 - Math.min(15, ne.afterimageStacks * mp.afterimageDmgReduce) / 100));
      const raw = Math.max(1, rawA + combatInt(-2, 3));
      let dmg = Math.max(1, Math.floor(afterDef(raw, totalDef) * (1 - dmgReduce)));
      if (cs.lowGuard > 0 && hp < maxHp * .5) dmg = Math.max(1, Math.floor(dmg * (1 - cs.lowGuard / 100)));
      if (dg > 0) {
        dg--;
        fxAdd(true, "dodge");
        log.push({
          id: uid(),
          msg: "💨 Dodged!",
          cls: "skill"
        });
        return;
      }
      if (cs.dodge > 0 && combatChance(cs.dodge)) {
        fxAdd(true, "dodge");
        log.push({
          id: uid(),
          msg: `💨 Evaded ${skName}!`,
          cls: "skill"
        });
        if (cs.nullifyOnDodge > 0) {
          dg = Math.max(dg, 1);
          log.push({
            id: uid(),
            msg: "🌀 Mirage: the next hit will also miss",
            cls: "skill"
          });
        }
        return;
      }
      if (cs.nthHit > 0 && !(state.clone?.hp > 0)) {
        pfx = {
          ...pfx,
          hitN: (pfx.hitN || 0) + 1
        };
        if (pfx.hitN % cs.nthHit === 0) {
          fxAdd(true, "dodge");
          log.push({
            id: uid(),
            msg: `🔷 Golden Body stops ${skName}`,
            cls: "skill"
          });
          return;
        }
      }
      let fd = dmg;
      let cloneHit = false;
      let cloneState = state.clone || null;
      if (cloneState && cloneState.hp > 0) {
        cloneHit = true;
        const cloneDR = cloneState.dmgReduce || 0;
        const cloneDmg = Math.max(1, Math.floor(fd * (1 - cloneDR / 100)));
        fxAdd(true, "clone", cloneDmg);
        if (cloneState.immortality && cloneDmg >= cloneState.hp) {
          cloneState = {
            ...cloneState,
            hp: 1,
            immortality: false
          };
          if (cloneState.immortalHealPct) cloneState.hp = Math.max(1, Math.floor(cloneState.maxHp * cloneState.immortalHealPct / 100));
          log.push({
            id: uid(),
            msg: `👻 Clone Immortality triggered! Survived with ${cloneState.hp}HP`,
            cls: "skill"
          });
        } else {
          cloneState = {
            ...cloneState,
            hp: Math.max(0, cloneState.hp - cloneDmg)
          };
        }
        if (cloneState.cloneAtkDown) {
          log.push({
            id: uid(),
            msg: `⬇ ${ne.name} ATK Down from Clone`,
            cls: "skill"
          });
          ne = {
            ...ne,
            atkDown: 2
          };
        }
        log.push({
          id: uid(),
          msg: `${e.name} [${skName}] → 👻 Clone: ${cloneDmg} absorbed (${cloneState.hp}HP left)`,
          cls: "boss"
        });
        if (cloneState.hp <= 0) {
          log.push({
            id: uid(),
            msg: `💀 Clone destroyed!`,
            cls: "boss"
          });
          if (cloneState.deathBombPct) {
            const bombDmg = Math.floor((cloneState.maxHp - 0) * cloneState.deathBombPct / 100 * (cloneState.bombMult || 1.6));
            enemies = enemies.map(en => en.hp > 0 ? {
              ...en,
              hp: Math.max(0, en.hp - bombDmg)
            } : en);
            ne = {
              ...ne,
              hp: Math.max(0, ne.hp - bombDmg)
            };
            log.push({
              id: uid(),
              msg: `💥 Auto-bomb ${bombDmg} AoE!`,
              cls: "aoe"
            });
          }
          cloneState = null;
        }
        state = {
          ...state,
          clone: cloneState,
          _pfocus: "clone"
        };
        fd = 0;
      } else state = {
        ...state,
        _pfocus: "player"
      };
      if (ref) {
        const r = Math.floor(dmg * (state.reflectPct || 28) / 100);
        ne = {
          ...ne,
          hp: Math.max(0, ne.hp - r)
        };
        fd = Math.max(0, fd - r);
        ref = false;
        fxAdd(true, "reflect", r);
        log.push({
          id: uid(),
          msg: `\uE0A7 Reflect ${r}`,
          cls: "skill"
        });
      }
      if (cs.reflect > 0) {
        const rr = Math.floor((dmg + baseDef * REFLECT_DEF) * cs.reflect / 100);
        fxAdd(true, "reflect", rr);
        ne = {
          ...ne,
          hp: Math.max(0, ne.hp - rr)
        };
      }
      if (pShield > 0) {
        const absorbed = Math.min(pShield, fd);
        pShield -= absorbed;
        fd -= absorbed;
        fxAdd(true, "shield", absorbed);
        if (absorbed > 0) log.push({
          id: uid(),
          msg: `${e.name} → 🔷 Shield: -${absorbed}`,
          cls: "skill"
        });
      }
      hp = Math.max(0, hp - fd);
      if (cs.crHit > 0 && !cloneHit) pcr = Math.min(100, pcr + cs.crHit);
      const es0 = state._entityStats[e.id] || {
        dmg: 0,
        name: e.name,
        defId: e.defId,
        spd: e.spd
      };
      state._entityStats[e.id] = {
        ...es0,
        dmg: es0.dmg + fd
      };
      state._statDmgReceived = (state._statDmgReceived || 0) + fd;
      if (fd > 0) log.push({
        id: uid(),
        msg: `${e.name} [${skName}]: ${fd}`,
        cls: "boss"
      });
      if (sk.eff && !cloneHit) {
        const res = calcEffRes(equips, buffs, mastery);
        const base = sk.effC || 0;
        if (!combatChance(Math.max(Math.min(base, 15), base - res))) fxAdd(false, "res:" + sk.eff);else {
          if ((pfx.fortify || 0) > 0) fxAdd(true, "fortify");else fxAdd(false, "land:" + sk.eff);
          if ((pfx.fortify || 0) > 0) log.push({
            id: uid(),
            msg: `🏛 Fortify blocks ${EFFECTS[sk.eff]?.name || sk.eff}`,
            cls: "skill"
          });else if (sk.eff === "cr_delay") {
            pcr = Math.max(-50, pcr - STATUS.crDelay);
            log.push({
              id: uid(),
              msg: `⏪ CR Delay from ${skName}! (CR −25)`,
              cls: "boss"
            });
          } else {
            pfx = applyPlayerEffect(pfx, sk.eff, raw);
            log.push({
              id: uid(),
              msg: `${EFFECTS[sk.eff]?.icon || "✦"} ${EFFECTS[sk.eff]?.name || sk.eff} from ${skName}!`,
              cls: "boss"
            });
          }
        }
      }
      if (sk.drain && !((ne.healBlock || 0) > 0)) {
        const h = Math.floor(fd * 0.15);
        ne = {
          ...ne,
          hp: Math.min(ne.maxHp, ne.hp + h)
        };
      }
      if (hp <= 0 && !saved()) return "dead";
      if (!cloneHit && cs.counter > 0 && ne.hp > 0 && combatChance(cs.counter)) {
        const s1 = martial?.moves?.[0] || DEFAULT_S1;
        const {
          dmg: cd0
        } = calcMoveDmg(equips, state.stage, s1, martial, ne.elemId, elem?.id, maxHp, cl, buffs, mastery, {
          tgt: ne,
          cs,
          bt: Math.max(1, pfx.bt || 0),
          hpPct: hp / maxHp,
          atkDown: (pfx.atkDown || 0) > 0
        });
        let cd = Math.max(1, Math.floor(cd0 * (1 - cs.counter / 100 * 0.2)));
        if ((ne.shield || 0) > 0) {
          const ab = Math.min(ne.shield, cd);
          ne = {
            ...ne,
            shield: ne.shield - ab
          };
          cd -= ab;
        }
        ne = {
          ...ne,
          hp: Math.max(0, ne.hp - cd)
        };
        statDmgDealt += cd;
        fxAdd(true, "counterN");
        fxAdd(true, "counter", cd);
        log.push({
          id: uid(),
          msg: `↩ Counter → ${ne.name}: ${cd}`,
          cls: "skill"
        });
      }
    };
    if (attackOnce(1) === "dead") {
      ne.skillCds = newCds;
      enemies = enemies.map((en, j) => j === eidx ? ne : en);
      return "dead";
    }
    if (ne.hasDualAtk && ne.hp > 0 && hp > 0 && combatChance(30)) {
      log.push({
        id: uid(),
        msg: `⚔ ${ne.name} strikes again!`,
        cls: "boss"
      });
      if (attackOnce(0.7) === "dead") {
        ne.skillCds = newCds;
        enemies = enemies.map((en, j) => j === eidx ? ne : en);
        return "dead";
      }
    }
    ne.skillCds = newCds;
    enemies = enemies.map((en, j) => j === eidx ? ne : en);
  }
  const pack = o => ({
    ...state,
    pfx,
    hp,
    shield: pShield,
    enemies,
    log: log.slice(-80),
    pCR: 100,
    defBuff: defLeft,
    defBuffAmt: defAmt,
    reflectActive: ref,
    dodge: dg,
    martial,
    _roundNum: roundNum,
    _reviveStage: reviveStage,
    _lastActor: lastActor,
    _eFlash: eFlash,
    _statDmgReceived: state._statDmgReceived || 0,
    _statDmgDealt: statDmgDealt,
    _statHealed: statHealed,
    ...o
  });
  for (let guard = 0; guard < 400; guard++) {
    const alive = enemies.map((e, i) => ({
      e,
      i
    })).filter(x => x.e.hp > 0);
    if (!alive.length) break;
    if (pcr < 100) {
      const pRate = crFillRate(curPSpd());
      let best = {
        who: "p",
        t: (100 - pcr) / pRate,
        spd: curPSpd()
      };
      alive.forEach(({
        e,
        i
      }) => {
        const sp = enemyEffSpd(e, cs.dotSlow);
        const t = (100 - (e.cr || 0)) / crFillRate(sp);
        if (t < best.t - 1e-9 || Math.abs(t - best.t) < 1e-9 && best.who !== "p" && sp > best.spd) best = {
          who: i,
          t,
          spd: sp
        };
      });
      if (best.who !== "p" && state.pvp?.two && !state.pvp.cmd && enemies[best.who].hero && !enemies[best.who].stunned) return pack({
        pCR: pcr,
        pvp: {
          ...state.pvp,
          turn: "b"
        }
      });
      const dt = Math.max(0, best.t);
      pcr += pRate * dt;
      enemies = enemies.map(e => e.hp > 0 ? {
        ...e,
        cr: (e.cr || 0) + crFillRate(enemyEffSpd(e, cs.dotSlow)) * dt
      } : e);
      if (best.who !== "p") {
        if (doEnemyTurn(best.who) === "dead") return deadState();
        enemies = reviveBosses(enemies, log);
        continue;
      }
      pcr = 100;
    }
    if (roundNum > 0) {
      if (martial) martial = {
        ...martial,
        moves: martial.moves.map(m => ({
          ...m,
          currentCd: Math.max(0, (m.currentCd || 0) - 1)
        }))
      };
      defLeft = Math.max(0, defLeft - 1);
      let cl2 = state.clone || null;
      if (cl2 && cl2.hp > 0) {
        cl2 = {
          ...cl2,
          turnsLeft: (cl2.turnsLeft || 0) - 1
        };
        if (cl2.turnsLeft <= 0) {
          log.push({
            id: uid(),
            msg: `👻 Clone expired`,
            cls: "sys"
          });
          cl2 = null;
        }
      }
      state = {
        ...state,
        clone: cl2
      };
      enemies = enemies.map(e => {
        if (e.hp <= 0 || !e.afterimageDur) return e;
        const newDur = (e.afterimageDur || 0) - 1;
        if (newDur <= 0) return {
          ...e,
          afterimageStacks: 0,
          afterimageDur: 0
        };
        return {
          ...e,
          afterimageDur: newDur
        };
      });
      const regenPct = cs.hpRegen + ((pfx.regenTurns || 0) > 0 ? pfx.regenPct || 0 : 0);
      if (regenPct > 0 && hp < maxHp) {
        const h = Math.min(maxHp - hp, healAmt(maxHp * regenPct / 100));
        if (h > 0) {
          hp += h;
          statHealed += h;
          fxAdd(true, "regen", h);
          log.push({
            id: uid(),
            msg: `💚 Regen +${h}`,
            cls: "skill"
          });
        }
      }
      if (cs.lowHeal > 0 && !pfx.lowHealed && hp < maxHp * .5) {
        const h = Math.min(maxHp - hp, healAmt(maxHp * cs.lowHeal / 100));
        pfx = {
          ...pfx,
          lowHealed: 1
        };
        if (h > 0) {
          hp += h;
          statHealed += h;
          fxAdd(true, "regen", h);
          log.push({
            id: uid(),
            msg: `💚 Relief +${h}`,
            cls: "skill"
          });
        }
      }
      if ((pfx.burnTurns || 0) > 0) {
        const d = Math.max(1, Math.floor(pfx.burnDmg * (1 + cs.burnTaken / 100)));
        fxAdd(false, "burn", Math.min(hp, d));
        hp = Math.max(0, hp - d);
        pfx = {
          ...pfx,
          burnTurns: pfx.burnTurns - 1
        };
        log.push({
          id: uid(),
          msg: `🔥 You burn for ${d}`,
          cls: "dot"
        });
      }
      if ((pfx.poisonStacks || 0) > 0 && (pfx.poisonDur || 0) > 0) {
        const d = Math.max(1, pfx.poisonDmg * pfx.poisonStacks);
        fxAdd(false, "poison", Math.min(hp, d));
        hp = Math.max(0, hp - d);
        let st = pfx.poisonStacks,
          du = pfx.poisonDur - 1;
        if (du <= 0) {
          st--;
          du = st > 0 ? 3 : 0;
        }
        pfx = {
          ...pfx,
          poisonStacks: st,
          poisonDur: du
        };
        log.push({
          id: uid(),
          msg: `☠ Poison ${d} (${st}x)`,
          cls: "dot"
        });
      }
      const dec = k => Math.max(0, (pfx[k] || 0) - 1);
      if (pfx.v) pfx = {
        ...pfx,
        v: heroDebTick(pfx.v)
      };
      pfx = {
        ...pfx,
        spdDown: dec("spdDown"),
        atkDown: dec("atkDown"),
        healBlock: dec("healBlock"),
        fortify: dec("fortify"),
        regenTurns: dec("regenTurns"),
        atkUp: dec("atkUp")
      };
      if (hp <= 0 && !saved()) return deadState();
    }
    roundNum++;
    if ((state._playerTurns || 0) === FURY_FROM - 1) (state.mode !== "season" ? log : []).push({
      id: uid(),
      msg: state.mode === "pvp" ? "🔥 Both heroes grow furious: damage +10% every turn" : "🔥 The enemies grow furious: ATK +10% every turn",
      cls: "boss"
    });
    if (pfx.stun) {
      pfx = {
        ...pfx,
        stun: false
      };
      pcr = 0;
      fxAdd(true, "skip");
      log.push({
        id: uid(),
        msg: "💫 You are stunned — turn skipped",
        cls: "boss"
      });
      continue;
    }
    break;
  }
  return pack(state.pvp?.two ? {
    pvp: {
      ...state.pvp,
      turn: "a"
    }
  } : null);
}
function enemyScale(S, mode) {
  const C = ENEMY_CURVE;
  if (mode === "normal") {
    const k = (1 + S * .05) * (1 + Math.max(0, S - 3) * .06);
    return {
      hp: k * (1 + C.storyHp * (S - 1)),
      atk: k * (1 + C.storyAtk * (S - 1))
    };
  }
  return {
    hp: (C.hp[0] * S + C.hp[1] * S * S) / ((62 + S * 14) * .573),
    atk: (C.atk[0] + C.atk[1] * S + C.atk[2] * S * S) / ((9.5 + S * 3.2) * .951)
  };
}
const enemyDefEm = (S, mode) => mode === "normal" ? 1 + S * .05 : S <= 20 ? 1 + S * .15 : 4 + (S - 20) * .08;
function makeEnemy(stage, wave, isBoss, defIdx = 0, mode = "normal") {
  const em = enemyDefEm(stage, mode),
    sc = enemyScale(stage, mode);
  const def = isBoss ? BOSS_DEFS[mode === "endless" ? defIdx % 10 : Math.min(defIdx, 9)] : _globalRng.pick(MINION_DEFS);
  const B = isBoss ? ENEMY_BASE.boss : ENEMY_BASE.minion,
    at = b => b[0] + stage * b[1] + wave * b[2];
  const maxHp = Math.round((isBoss ? at(B.hp) * ENEMY_CURVE.bossHp : at(B.hp)) * def.hpM * sc.hp);
  const atk = Math.round((isBoss ? at(B.atk) * ENEMY_CURVE.bossAtk : at(B.atk)) * def.atkM * sc.atk);
  const shield = isBoss && mode === "endless" && stage >= BOSS_SHIELD_FROM ? Math.round(maxHp * BOSS_SHIELD) : 0;
  const baseSpdRaw = at(B.spd);
  const finalSpd = capEnemySpd(Math.floor(baseSpdRaw * def.spdM));
  return {
    id: uid(),
    isBoss,
    defId: def.id,
    name: def.name,
    color: def.color,
    elemId: isBoss ? stageBossElem(stage, mode) : BOSS_ELEMS[_globalRng.int(0, 4)],
    hp: maxHp,
    maxHp,
    atk,
    spd: finalSpd,
    def: Math.round((B.def[0] + stage * B.def[1]) * em),
    skills: def.skills || [{
      name: "Action",
      cd: 0,
      mult: 1.0,
      aoe: false
    }],
    skillCds: (def.skills || [{
      cd: 0
    }]).map(() => 0),
    cr: 0,
    dotTurns: 0,
    dotDmg: 0,
    poisonStacks: 0,
    poisonDur: 0,
    stunned: false,
    enraged: false,
    spdDown: 0,
    shield,
    maxShield: shield,
    regenShield: shield > 0,
    defBreakTurns: 0
  };
}
function stageBossElem(stage, mode) {
  const i = stage - 1;
  return mode === "endless" ? BOSS_ELEMS[(i + Math.floor(i / 10) * 2) % 5] : BOSS_ELEMS[Math.min(i, 9)];
}
const stageBossId = (stage, mode) => BOSS_DEFS[mode === "endless" ? (stage - 1) % 10 : Math.min(stage - 1, 9)].id;
const furyMult = s => s && s.mode === "season" ? s.enemies?.[0]?.rise || 1 : s && s.mode !== "pvp" && (s._playerTurns || 0) >= FURY_FROM ? 1 + FURY_STEP * (s._playerTurns - FURY_FROM + 1) : 1;
function stageWaves(mode, stage) {
  if (mode?.startsWith?.("hunt_")) return 5;
  if (mode === "endless") return 5;
  return Math.min(4 + Math.floor((stage - 1) / 2), 7);
}
function isMilestoneStage(mode, stage) {
  return mode === "endless" && stage > 0 && stage % 10 === 0;
}
function milestoneSpecial(stage) {
  return MILESTONE_SPECIALS[(Math.floor(stage / 10) - 1) % MILESTONE_SPECIALS.length];
}
function makeWave(stage, wave, tw, mode, huntDiff, hunt) {
  if (wave === tw && mode?.startsWith?.("hunt_")) {
    const modeInfo = MODES[mode];
    const huntIdx = modeInfo?.huntIdx || 0;
    const huntGroup = HUNT_GROUPS[huntIdx];
    if (huntGroup) {
      const out = [sealBoss(makeHuntBoss(huntGroup, huntDiff || 0, stage, hunt), hunt?.seals)];
      if (hunt?.seals?.includes("escort")) out.push(makeElite(HUNT_DIFF[huntDiff || 0]?.eqStage || 10, wave, stage, mode, HUNT_DIFF[huntDiff || 0]?.eqStage || 10));
      return out;
    }
  }
  if (wave === tw && isMilestoneStage(mode, stage)) {
    const b = makeEnemy(stage, wave, true, stage - 1, mode);
    const k = MILESTONE_HP;
    const mb = {
      ...b,
      hp: Math.round(b.hp * k),
      maxHp: Math.round(b.maxHp * k),
      isMilestone: true
    };
    return [applySpecials(mb, [milestoneSpecial(stage)])];
  }
  if (wave === tw) return [makeEnemy(stage, wave, true, stage - 1, mode)];
  const huntEqStage = mode?.startsWith?.("hunt_") ? HUNT_DIFF[huntDiff || 0]?.eqStage || 10 : 0;
  const effStage = huntEqStage > 0 ? huntEqStage : stage;
  const base = Math.max(2, Math.min(effStage <= 3 ? 2 : rng(2, 3), 3));
  const enemies = Array.from({
    length: base
  }, () => makeEnemy(effStage, wave, false, 0, huntEqStage > 0 ? "endless" : mode));
  if (effStage >= ELITE_FROM && enemies.length < 4 && _globalRng.chance(ELITE_CHANCE)) enemies.push(makeElite(effStage, wave, stage, mode, huntEqStage));
  return enemies;
}
function makeElite(effStage, wave, stage, mode, huntEqStage) {
  {
    const ed = _globalRng.pick(ELITE_DEFS),
      E = ENEMY_BASE.elite;
    const eqS = huntEqStage || stage;
    const m2 = huntEqStage > 0 ? "endless" : mode,
      em = enemyDefEm(eqS, m2),
      sc = enemyScale(eqS, m2);
    const maxHp = Math.round((E.hp[0] + eqS * E.hp[1] + wave * E.hp[2]) * ed.hpM * sc.hp);
    const baseSpdRaw = E.spd[0] + effStage * E.spd[1];
    const rawSpd = capEnemySpd(Math.floor(baseSpdRaw * ed.spdM));
    const spdB = rawSpd;
    return {
      id: uid(),
      isBoss: false,
      isElite: true,
      defId: ed.id,
      name: ed.name,
      color: ed.color,
      elemId: BOSS_ELEMS[_globalRng.int(0, 4)],
      hp: maxHp,
      maxHp,
      atk: Math.round((E.atk[0] + eqS * E.atk[1] + wave * E.atk[2]) * ed.atkM * sc.atk),
      spd: spdB,
      def: Math.round((E.def[0] + stage * E.def[1]) * em),
      skills: ed.skills,
      skillCds: ed.skills.map(() => 0),
      cr: 0,
      dotTurns: 0,
      dotDmg: 0,
      poisonStacks: 0,
      poisonDur: 0,
      stunned: false,
      enraged: false,
      spdDown: 0,
      shield: 0,
      maxShield: 0,
      defBreakTurns: 0
    };
  }
}
function fusionBlock(a) {
  if (!a) return null;
  if ((a.fusionCount || 0) >= MAX_FUSION || (a.tier || 1) >= 2) return `${a.name} is already T2`;
  if (SCHOOL_MAP[a.schoolId]?.special) return `${a.name} is a special art and cannot fuse`;
  if (MARTIAL_SCHOOLS.findIndex(s => s.id === a.schoolId) < 0) return `${a.name}: unknown school`;
  return null;
}
function returnMergeSlots(s) {
  const back = [s.mergeA, s.mergeB].filter(Boolean);
  return back.length ? {
    ...s,
    inventory: [...(s.inventory || []), ...back],
    mergeA: null,
    mergeB: null,
    selMergeSlot: null
  } : {
    ...s,
    mergeA: null,
    mergeB: null,
    selMergeSlot: null
  };
}
function fuseSchools(a, b) {
  const why = fusionBlock(a) || fusionBlock(b);
  if (!a || !b) return {
    success: false,
    invalid: true,
    log: "Need 2 arts"
  };
  if (why) return {
    success: false,
    invalid: true,
    log: why
  };
  const idxA = MARTIAL_SCHOOLS.findIndex(s => s.id === a.schoolId);
  const idxB = MARTIAL_SCHOOLS.findIndex(s => s.id === b.schoolId);
  const t2pool = getT2Skills(idxA, idxB);
  if (!t2pool || t2pool.length === 0) return {
    success: false,
    invalid: true,
    log: "No T2 skills for this pair"
  };
  if (_globalRng.chance(FUSE_FAIL)) return {
    success: false,
    failed: true,
    log: "⚗ Fusion failed! Both arts consumed."
  };
  const roll = _globalRng.next();
  const newCount = roll < FUSE_COUNT[0] ? 3 : roll < FUSE_COUNT[1] ? 2 : 1;
  const bySlot = [[], [], []];
  t2pool.forEach(sk => {
    const s = sk.parentA.slot;
    if (s >= 0 && s < 3) bySlot[s].push(sk);
  });
  const slots = shuffle([0, 1, 2]).slice(0, newCount);
  const srcA = a.baseMoves || a.moves;
  const srcB = b.baseMoves || b.moves;
  const resultMoves = srcA.map((m, i) => {
    if (slots.includes(i) && bySlot[i].length > 0) {
      const pick = _globalRng.pick(bySlot[i]);
      return {
        ...pick,
        currentCd: 0,
        skillLv: 0,
        cd: i === 0 ? 0 : pick.cd,
        id: uid()
      };
    }
    return {
      ...m,
      currentCd: 0,
      skillLv: 0,
      id: uid()
    };
  });
  const maxRar = RARITIES[Math.min(RARITIES.indexOf(a.rarity), RARITIES.indexOf(b.rarity))];
  const nameA = SCHOOL_MAP[a.schoolId]?.name?.split(' ')[0] || a.name.slice(0, 5);
  const nameB = SCHOOL_MAP[b.schoolId]?.name?.split(' ')[0] || b.name.slice(0, 5);
  const t2Name = a.schoolId === b.schoolId ? `${nameA} Mastery` : `${nameA}·${nameB}`;
  const result = {
    ...a,
    id: uid(),
    name: t2Name,
    fusionCount: 1,
    rarity: maxRar,
    tier: 2,
    schoolIdA: a.schoolId,
    schoolIdB: b.schoolId,
    moves: resultMoves,
    baseMoves: resultMoves.map(m => ({
      ...m
    })),
    level: 0,
    cp: Math.round((R_CP[maxRar] || 1) * 6),
    color: SCHOOL_MAP[b.schoolId]?.color || a.color
  };
  const flog = `✦ T2 FUSION! ${newCount} new skill${newCount > 1 ? "s" : ""}: ${slots.map(s => "S" + (s + 1)).join("+")}`;
  sfx("fuse");
  return {
    success: true,
    result,
    log: flog
  };
}
const FACTION_INFO = {
  fire: {
    name: "Order of the Sacred Flame",
    role: "Attack · Burn",
    bars: [5, 2, 3],
    line: "Keepers of the fire at the edge of the Rift. Attack is their defence: strike first, strike hard, and let the flames finish the rest."
  },
  water: {
    name: "Riverbond League",
    role: "Healing · Endurance",
    bars: [2, 4, 3],
    line: "Traders and seafarers who know every river of the Five Reaches. They outlast the fight and mend what it breaks."
  },
  wood: {
    name: "Greenwood Wardens",
    role: "Effects · Damage over time",
    bars: [3, 3, 5],
    line: "Rangers of the old forests. They wear foes down with poison, fire and lingering curses."
  },
  metal: {
    name: "Silverforge Guild",
    role: "Critical hits · Pierce",
    bars: [4, 3, 2],
    line: "Smiths who fight with the blades they forge. Discipline and steel: strikes that find the gap in any armour."
  },
  earth: {
    name: "Stonehold Clans",
    role: "Defence · Control",
    bars: [2, 5, 3],
    line: "Miners and wall-keepers of the mountains. They hold the line, stun the reckless and outlast everyone."
  }
};
const VN_HO = [["Nguyễn", 38], ["Trần", 11], ["Lê", 9], ["Phạm", 7], ["Hoàng", 5], ["Huỳnh", 4], ["Phan", 4], ["Vũ", 4], ["Võ", 3], ["Đặng", 2], ["Bùi", 2], ["Đỗ", 2], ["Hồ", 2], ["Ngô", 2], ["Dương", 1], ["Lý", 1], ["Đinh", 1], ["Trương", 1], ["Lâm", 1], ["Mai", 1], ["Tạ", 1], ["Đoàn", 1]];
const VN_DEM = ["Minh", "Thanh", "Quang", "Gia", "Hải", "Bảo", "Đức", "Khánh", "Ngọc", "An", "Hoài", "Xuân", "Thiên", "Nhật", "Tuấn", "Phúc", "Hữu", "Kim", "Trúc", "Bình"];
const VN_TEN = ["An", "Bình", "Khang", "Phong", "Vân", "Long", "Nhiên", "Lâm", "Hà", "Sơn", "Dương", "Khoa", "Linh", "Châu", "Huy", "Nam", "Thảo", "Tùng", "Vy", "Trí", "Hưng", "Mai", "Quân", "Yên", "Tâm", "Đạt", "Hạnh", "Kiên", "Nguyên", "Uyên", "Thắng", "Hiền", "Lộc", "Như", "Phát", "Giang"];
function heroNameFrom(seedStr) {
  let h = 2166136261;
  const st = String(seedStr || "");
  for (let i = 0; i < st.length; i++) {
    h ^= st.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const r = () => {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    return (h >>> 0) / 4294967296;
  };
  const tot = VN_HO.reduce((a, x) => a + x[1], 0);
  let x = r() * tot,
    ho = VN_HO[0][0];
  for (const [n, w] of VN_HO) {
    if ((x -= w) < 0) {
      ho = n;
      break;
    }
  }
  const dem = VN_DEM[Math.floor(r() * VN_DEM.length)];
  let ten = VN_TEN[Math.floor(r() * VN_TEN.length)];
  if (ten === dem) ten = VN_TEN[(VN_TEN.indexOf(ten) + 1) % VN_TEN.length];
  return {
    name: `${ho} ${dem} ${ten}`,
    code: String(Math.floor(r() * 10000)).padStart(4, "0")
  };
}
function powerOf(p) {
  if (!p) return 0;
  const m = getMasteryBonuses(p.elemId, p.masteryLv || 0);
  const cl = p.cl || 1;
  const eq = p.equips || [];
  const hp = calcMaxHp(eq, 1, cl, p.buffs, m),
    atk = calcAtk(eq, 1, cl, p.buffs, m),
    def = calcDef(eq, cl, p.buffs, m),
    spd = playerSpdOf(eq, p.buffs, m, p.martial);
  const cr = Math.min(100, calcCritR(eq, p.buffs, m)) / 100,
    cd = calcCritD(eq, p.buffs, m) / 100,
    eff = calcEff(eq, p.buffs, m),
    res = calcEffRes(eq, p.buffs, m);
  const cs = combatStats(eq, p.buffs, m);
  const off = artStat(p.martial?.scaleStat || "atk", {
    atk,
    spd,
    def,
    hp
  }, null) * (1 + cr * Math.max(0, cd - 1)) * (1 + (cs.dmgPct || 0) / 100) * (1 + (cs.pierce || 0) / 200) * (spd / 100);
  const ehp = hp * (1 + def / HERO_DEF_K) / (1 - Math.min(0.5, (cs.dmgReduce || 0) / 100));
  const util = (eff + res) * 8 + (cs.lifesteal || 0) * 20 + (cs.dodge || 0) * 25 + (p.martial?.level || 0) * 40;
  const mech = 1 + blessPicks(p.buffs).filter(n => n && n.mech).length * 0.02;
  return Math.max(1, Math.round((off * 2 + ehp * 0.2 + util) * mech));
}
function recPower(mode, stage) {
  const s = Math.max(1, stage | 0);
  if (mode === "normal") return STORY_REC[Math.min(9, s - 1)];
  const v = 3000 + 55 * s + 9.7 * s * s;
  return Math.round(v / 50) * 50;
}
function runToPlayer(run0) {
  const run = returnMergeSlots(run0);
  const ach = {
    ...(run.achievements || {
      kills: 0,
      items: 0,
      arts: 0,
      stages: 0,
      fusions: 0,
      enhances: 0,
      endlessBest: 0
    })
  };
  if (run.mode === "endless") ach.endlessBest = Math.max(ach.endlessBest || 0, run.stage || 0);
  return {
    charId: run.charId,
    heroName: run.heroName,
    heroCode: run.heroCode,
    boardChain: run.boardChain || null,
    _imported: run._imported || undefined,
    elemId: run.elemId,
    elem: run.elem,
    cl: run.cl,
    exp: run.exp,
    pills: run.pills || [],
    gold: run.gold,
    buffs: run.buffs,
    storyCleared: run.storyCleared || run.phase === "victory",
    equips: run.equips,
    martial: run.martial,
    inventory: run.inventory,
    dustStore: run.dustStore,
    masteryLv: run.masteryLv || 0,
    masteryExp: run.masteryExp || 0,
    resetPills: run.resetPills || 0,
    lockedGear: run.lockedGear || {},
    factionLevels: run.factionLevels || {
      fire: 0,
      water: 0,
      wood: 0,
      earth: 0,
      metal: 0
    },
    achievements: ach,
    essence: run.essence || 0,
    huntClears: run.huntClears || {},
    endlessMilestone: run.endlessMilestone || 0,
    tk: run.tk || null,
    endlessAt: run.mode === "endless" && !run.farm ? run.stage : run.endlessAt,
    storyAt: run.mode === "normal" ? storyNow(run) : run.storyAt,
    autoDis: run.autoDis || {},
    memento: run.memento || undefined,
    av: run.av || undefined,
    kit: run.kit || undefined
  };
}
const storyNow = r => r.phase === "victory" || r.stage >= 10 && r.wave >= r.tw && (r.phase === "loot" || r.phase === "loot_ready") ? 1 : r.stage;
const storyShut = (p, mode) => mode === "normal" && !!p?.storyCleared;
const storyFrom = p => Math.min(10, Math.max(1, p.storyAt || 1));
const endlessFrom = p => Math.max(1, p.endlessAt || p.achievements?.endlessBest || 1);
function campRun(p) {
  const mastery = getMasteryBonuses(p.elemId, p.masteryLv || 0);
  const maxHp = calcMaxHp(p.equips, 1, p.cl || 1, p.buffs, mastery);
  return {
    ...p,
    mode: "camp",
    stage: 1,
    wave: 0,
    tw: 0,
    hp: maxHp,
    maxHp,
    enemies: [],
    pCR: 0,
    phase: "camp",
    mastery,
    pendingLoot: [],
    mergeA: null,
    mergeB: null,
    selMergeSlot: null,
    log: [],
    autoMode: false,
    autoSpeed: 1,
    targetIdx: 0,
    shield: 0,
    maxShield: 0,
    pfx: makePfx(combatStats(p.equips, p.buffs, mastery))
  };
}
function newRun(player, mode = "normal", startStage = 1) {
  const h0 = player._hunt || null,
    {
      tk,
      bt
    } = openBattle(player, mode, startStage, mode.startsWith("hunt_") ? h0?.fix : null);
  return waveDice({
    bt
  }, 1, () => {
    const hunt = mode.startsWith("hunt_") ? {
      ...(h0 || {
        seals: []
      }),
      fix: undefined,
      el: h0?.fix || _globalRng.pick(BOSS_ELEMS)
    } : h0;
    const stage = startStage,
      wave = 1,
      tw = stageWaves(mode, stage);
    const enemies = makeWave(stage, wave, tw, mode, player._huntDiff || 0, hunt);
    const mastery = getMasteryBonuses(player.elemId, player.masteryLv || 0);
    const pSpd = playerSpdOf(player.equips, player.buffs, mastery, player.martial);
    const {
      adjustedPSpd,
      enemies: spdEnemies
    } = applyWaveSpdVariance(enemies, pSpd);
    const {
      pCR,
      enemies: crE
    } = initCR(adjustedPSpd, spdEnemies);
    const maxHp = calcMaxHp(player.equips, stage, player.cl, player.buffs, mastery);
    const cs0 = combatStats(player.equips, player.buffs, mastery);
    const shieldAmt = cs0.shieldPct ? Math.floor(maxHp * cs0.shieldPct / 100) : 0;
    const run = {
      ...player,
      tk,
      bt,
      _undyingStage: null,
      _reviveStage: null,
      mode,
      stage,
      wave,
      tw,
      hp: maxHp,
      maxHp,
      enemies: crE,
      pCR,
      phase: "combat",
      mastery,
      clone: null,
      martial: player.martial ? {
        ...player.martial,
        moves: player.martial.moves.map(m => m && {
          ...m,
          currentCd: 0
        })
      } : player.martial,
      pendingLoot: [],
      mergeA: null,
      mergeB: null,
      selMergeSlot: null,
      defBuff: 0,
      defBuffAmt: 0,
      reflectActive: false,
      dodge: false,
      targetIdx: 0,
      shield: shieldAmt,
      maxShield: shieldAmt,
      huntDiff: player._huntDiff || 0,
      hunt,
      combatSeq: 0,
      _roundNum: 0,
      _lastActor: null,
      pfx: makePfx(cs0),
      _adjustedPSpd: adjustedPSpd,
      log: [{
        id: uid(),
        msg: `✦ ${MODES[mode]?.name} begins — Stage ${stage}`,
        cls: "sys"
      }],
      autoMode: false,
      autoSpeed: 1,
      ...freshCounts(crE)
    };
    return resolveEnemyPhase(run);
  });
}
function retryRun(s) {
  const r = newRun({
    ...runToPlayer(s),
    _huntDiff: s.huntDiff || 0,
    _hunt: s.hunt ? {
      ...s.hunt,
      fix: s.hunt.el
    } : null
  }, s.mode, s.stage);
  return {
    ...r,
    reports: s.reports || [],
    autoMode: s.autoMode,
    autoSpeed: s.autoSpeed,
    _playedStage: 1,
    log: [{
      id: uid(),
      msg: `🔄 Retry Stage ${s.stage}`,
      cls: "sys"
    }]
  };
}
const FARM_MAX = 20;
const farmTop = p => Math.max(1, p.achievements?.endlessBest || 1, p.endlessAt || 1);
const farmMark = laps => ({
  id: uid(),
  n: clamp(laps | 0, 1, FARM_MAX),
  done: 0,
  got: {},
  ess: 0,
  best: []
});
function farmRun(p, stage, laps) {
  return {
    ...newRun(p, "endless", clamp(stage | 0, 1, farmTop(p))),
    farm: farmMark(laps)
  };
}
const huntOpen = (p, mode, diff) => (p.huntClears?.[mode] ?? -1) >= diff;
function huntFarm(p, mode, opt, laps) {
  return {
    ...newRun({
      ...p,
      _huntDiff: opt.diff || 0,
      _hunt: {
        set: opt.set,
        boss: opt.boss,
        seals: opt.seals || []
      }
    }, mode, 1),
    farm: farmMark(laps)
  };
}
function nextWave(s) {
  let {
    stage,
    wave,
    tw,
    mode,
    hunt
  } = s;
  const cl = s.cl || 1;
  wave++;
  const newStage = wave > tw;
  if (newStage && s.farm && s.farm.done >= s.farm.n) return {
    ...s,
    phase: "farm_done",
    wave: tw
  };
  if (newStage && !s.farm && mode?.startsWith?.("hunt_")) return {
    ...s,
    phase: "hunt_complete",
    wave: tw,
    log: [...s.log.slice(-60), {
      id: uid(),
      msg: `🏆 Hunt Complete! Tap Replay to run again.`,
      cls: "merge"
    }]
  };
  if (newStage && mode === "normal" && stage >= 10) return {
    ...s,
    phase: "victory",
    storyCleared: true
  };
  const lap = newStage && s.farm;
  if (newStage) {
    if (!lap) stage++;
    wave = 1;
    tw = stageWaves(mode, stage);
  }
  let {
    tk,
    bt
  } = s;
  if (newStage) {
    ({
      tk,
      bt
    } = openBattle(s, mode, stage));
    s = {
      ...s,
      _undyingStage: null,
      _reviveStage: null
    };
  } else if (!bt) {
    bt = {
      sd: _globalRng.int(1, 2e9),
      a: "",
      w: 0
    };
    seedBattle(bt.sd);
  } else if (bt.i != null && !bt.x && buildSig(s) !== bt.sig) bt = {
    ...bt,
    x: 1
  };
  const cs = combatStats(s.equips, s.buffs, s.mastery),
    maxHp = calcMaxHp(s.equips, stage, cl, s.buffs, s.mastery);
  const v = waveDice({
    bt
  }, wave, () => {
    if (lap && mode.startsWith("hunt_")) hunt = {
      ...hunt,
      el: _globalRng.pick(BOSS_ELEMS)
    };
    return applyWaveSpdVariance(makeWave(stage, wave, tw, mode, s.huntDiff || 0, hunt || null), playerSpdOf(s.equips, s.buffs, s.mastery, s.martial));
  });
  const c = initCR(v.adjustedPSpd, v.enemies),
    sh = cs.shieldPct ? Math.floor(maxHp * cs.shieldPct / 100) : 0;
  const ns = {
    ...s,
    tk,
    bt,
    hunt,
    stage,
    wave,
    tw,
    maxHp,
    hp: newStage ? maxHp : Math.min(maxHp, s.hp + Math.floor(maxHp * WAVE_REST)),
    enemies: c.enemies,
    pCR: c.pCR,
    phase: newStage && !lap ? "transition" : "combat",
    martial: s.martial ? {
      ...s.martial,
      moves: s.martial.moves.map(m => ({
        ...m,
        currentCd: 0
      }))
    } : null,
    shield: sh,
    maxShield: sh,
    defBuff: 0,
    defBuffAmt: 0,
    reflectActive: false,
    dodge: 0,
    targetIdx: 0,
    _roundNum: 0,
    _lastActor: null,
    pfx: makePfx(cs),
    combatSeq: 0,
    clone: null,
    _adjustedPSpd: v.adjustedPSpd,
    ...freshCounts(c.enemies),
    pendingLoot: [],
    log: [...s.log.slice(-60), {
      id: uid(),
      msg: lap ? `🔁 Repeat ${lap.done + 1}/${lap.n}` : newStage ? "--- Stage " + stage + " ---" : `⚔ Wave ${wave}`,
      cls: "sys"
    }]
  };
  if (newStage && !lap) return ns;
  const r = resolveEnemyPhase(ns);
  return r.phase === "combat" ? checkCleared(r) : r;
}
function applyExp(s, gain) {
  if (s.cl >= MAX_CHAR_LV) return s;
  let exp = s.exp + gain,
    cl = s.cl,
    log = [...s.log],
    maxHp = s.maxHp,
    hp = s.hp;
  while (cl < MAX_CHAR_LV) {
    if (cl % 10 === 0) break;
    const need = EXP_FOR(cl);
    if (exp < need) break;
    exp -= need;
    cl++;
    const nm = calcMaxHp(s.equips, s.stage, cl, s.buffs, s.mastery);
    hp = Math.min(hp + (nm - maxHp), nm);
    maxHp = nm;
    log = [...log.slice(-60), {
      id: uid(),
      msg: `✦ Lv.${cl} — ${REALMS[REALM_RANK(cl)]}`,
      cls: "merge"
    }];
    sfx("levelUp");
  }
  return {
    ...s,
    cl,
    exp,
    hp,
    maxHp,
    log
  };
}
function applyMasteryExp(s, gain) {
  if (!s.elemId || (s.masteryLv || 0) >= MAX_MASTERY) return s;
  let mlv = s.masteryLv || 0,
    mexp = (s.masteryExp || 0) + gain,
    log = [...s.log];
  while (mlv < MAX_MASTERY) {
    const need = MASTERY_EXP_FOR(mlv);
    if (mexp < need) break;
    mexp -= need;
    mlv++;
    const isMilestone = mlv % 10 === 0;
    const el = ELEM_MAP[s.elemId];
    const bonus = (el?.masteryBonus || []).find(mb => mb.lv === mlv);
    if (isMilestone && bonus) {
      log = [...log.slice(-60), {
        id: uid(),
        msg: `⚡ ${ELEM_ICON[s.elemId]} Proficiency Rank-up Lv.${mlv}! ${bonus.desc}`,
        cls: "merge"
      }];
    } else {
      log = [...log.slice(-60), {
        id: uid(),
        msg: `${ELEM_ICON[s.elemId]} Proficiency Lv.${mlv}`,
        cls: "merge"
      }];
    }
  }
  const mastery = getMasteryBonuses(s.elemId, mlv);
  const fl = {
    ...(s.factionLevels || {
      fire: 0,
      water: 0,
      wood: 0,
      earth: 0,
      metal: 0
    })
  };
  fl[s.elemId] = mlv;
  return {
    ...s,
    masteryLv: mlv,
    masteryExp: mexp,
    mastery,
    factionLevels: fl,
    log
  };
}
function makePfx(cs) {
  return {
    stun: false,
    spdDown: 0,
    atkDown: 0,
    healBlock: 0,
    burnTurns: 0,
    burnDmg: 0,
    poisonStacks: 0,
    poisonDur: 0,
    poisonDmg: 0,
    crDelay: false,
    fortify: cs?.fortify || 0,
    regenTurns: 0,
    regenPct: 0
  };
}
function dotDur(base, cs) {
  return Math.max(1, base + (cs?.debuffDur || 0));
}
function applyEnemyEffect(ne, eff, chance, hitDmg, cs) {
  if (ne && ne.hero && eff) {
    if (ne.cHit) return ne;
    if (ne.fort) {
      fxAdd(false, "fortify");
      return ne;
    }
    chance = Math.max(Math.min(chance, 15), chance - (ne.res || 0));
  }
  if (!eff) return ne;
  if (ne.season && SHACKLED.includes(eff) && ne.held?.[eff]) {
    fxAdd(true, "res:" + eff);
    return ne;
  }
  if (!combatChance(chance)) {
    fxAdd(true, "res:" + eff);
    return ne;
  }
  fxAdd(true, "land:" + eff);
  if (ne.season && SHACKLED.includes(eff)) ne = {
    ...ne,
    held: {
      ...ne.held,
      [eff]: 1
    }
  };
  const dotMul = k => 1 + ((cs?.dotDmg || 0) + (k === "burn" ? cs?.burnDmg || 0 : 0)) / 100;
  switch (eff) {
    case "stun":
      return {
        ...ne,
        stunned: true
      };
    case "burn":
      return {
        ...ne,
        dotTurns: dotDur(cs?.burnDurBase || 3, cs),
        dotDmg: Math.max(ne.dotDmg || 0, Math.max(1, Math.floor(hitDmg * .18 * dotMul("burn"))))
      };
    case "poison":
      return {
        ...ne,
        poisonStacks: Math.min(5, (ne.poisonStacks || 0) + 1),
        poisonDur: dotDur(cs?.poisonDurBase || 3, cs),
        dotDmg: Math.max(ne.dotDmg || 0, Math.max(1, Math.floor(hitDmg * .18 * dotMul("poison"))))
      };
    case "spd_down":
      return {
        ...ne,
        spdDown: dotDur(2, cs)
      };
    case "cr_delay":
      return {
        ...ne,
        cr: Math.max(-50, (ne.cr || 0) - 25)
      };
    case "atk_down":
      return {
        ...ne,
        atkDown: 2
      };
    case "heal_block":
      return {
        ...ne,
        healBlock: 2
      };
    case "def_break":
      return {
        ...ne,
        defBreakTurns: Math.max(ne.defBreakTurns || 0, 2)
      };
  }
  return ne;
}
const phantomMods = (mart, s3) => ({
  ...s3,
  bonusCloneBombPct: mart?.moves?.[0]?.bonusCloneBombPct,
  overloadBombBonus: mart?.moves?.[1]?.overloadBombBonus,
  bonusCloneDur: mart?.moves?.[1]?.bonusCloneDur,
  immortalHealPct: mart?.moves?.[1]?.immortalHealPct
});
const cloneBombMult = (mart, s3) => (s3.bombMult || 1.6) * (1 + CLONE_BOMB_LV * (s3.skillLv || 0)) * (RARITY_MULT[mart?.rarity] || 1);
function executeSkill(s, mi) {
  if (s.mode === "season") {
    if (s.phase !== "combat") return s;
    _battleSeed = s.sea.seed;
    const r = withFx(s, s0 => {
      const y = retarget(s0),
        z = _executeSkill(y, mi);
      return z === y ? s0 : retarget(z);
    });
    return r === s ? s : seasonStep({
      ...r,
      sea: {
        ...r.sea,
        acts: (s.sea.acts || "") + mi
      }
    });
  }
  if (s.mode !== "pvp") {
    if (!s.bt) return withFx(s, x => retarget(_executeSkill(retarget(x), mi)));
    _battleSeed = s.bt.sd;
    const y0 = retarget(s),
      y = {
        ...y0,
        bt: {
          ...s.bt,
          a: s.bt.a + actKey(mi, Math.max(0, y0.targetIdx || 0))
        }
      };
    const r = withFx(s, s0 => {
      const z = _executeSkill(y, mi);
      return z === y ? s0 : retarget(z);
    });
    return r === s ? s : r;
  }
  if (s.phase !== "combat") return s;
  _battleSeed = s.pvp.seed;
  const r = withFx(s, s0 => {
    const x = {
      ...s0,
      pvp: {
        ...s0.pvp,
        first: s0.pvp?.first || "atk"
      }
    };
    const y = retarget(x),
      z = _executeSkill(y, mi);
    return z === y ? s0 : retarget(z);
  });
  if (r === s) return s;
  const g = r.enemies?.[0];
  const part = (a, b) => +(a / Math.max(1, b)).toFixed(3);
  return {
    ...r,
    pvp: {
      ...r.pvp,
      acts: (s.pvp.acts || "") + mi
    },
    _duelHp: [...(s._duelHp || []), [part(r.hp, r.maxHp), part(g?.hp || 0, g?.maxHp || 1)]].slice(-80)
  };
}
function _executeSkill(s, mi) {
  const mart = s.martial;
  const move = mart ? mart.moves[mi] : DEFAULT_S1;
  if (!move || (move.currentCd || 0) > 0) return s;
  fxUse(move.name);
  sfx("use", move);
  const seq = s.combatSeq || 0;
  freezeCombatRng(seq);
  const {
      equips,
      maxHp,
      targetIdx,
      elem,
      buffs,
      mastery
    } = s,
    hk = hpK(s);
  const cl = s.cl || 1;
  const pElem = elem?.id;
  let enemies = [...s.enemies],
    log = [...s.log],
    hp = s.hp;
  let dodge = s.dodge,
    reflectActive = s.reflectActive,
    defBuff = s.defBuff,
    defBuffAmt = s.defBuffAmt;
  let pShield = s.shield || 0;
  let statDmg = s._statDmgDealt || 0,
    statHeal = s._statHealed || 0;
  const eRecv = {
    ...(s._enemyDmgRecv || {})
  };
  let pTurns = (s._playerTurns || 0) + 1;
  const type = move.type || "";
  const {
    bonuses
  } = getSetBonuses(equips);
  const cs0 = combatStats(equips, buffs, mastery);
  let pfx = {
    ...(s.pfx || makePfx(cs0))
  };
  let critted = false;
  const dmg0 = statDmg;
  const cs = {
    ...cs0,
    burnDurBase: move.burnDur || 3,
    poisonDurBase: move.poisonDur || 3,
    bt: pfx.bt || 0
  };
  const getDmg = tgt => {
    const r = calcMoveDmg(equips, s.stage, move, mart, tgt?.elemId, pElem, maxHp / hk, cl, buffs, mastery, {
      tgt,
      cs,
      hpPct: hp / maxHp,
      atkDown: (pfx.atkDown || 0) > 0,
      atkUp: (pfx.atkUp || 0) > 0
    });
    if (r.isCrit) critted = true;
    return r;
  };
  const healAmt = a => (pfx.healBlock || 0) > 0 ? 0 : Math.max(0, Math.floor(a * (1 + cs.healPow / 100)));
  const eff = calcEff(equips, buffs, mastery);
  let kills = 0,
    reflected = 0,
    boom = false;
  const branchOnHit = (ne, hd) => {
    if (ne.hp <= 0) {
      if (move.healOnKill) kills++;
      return ne;
    }
    const chance = c => combatChance(Math.max(Math.min(c, 15), c + eff - (ne.res || 0)));
    const crHit = move.crDelay && !ne.held?.cr_delay ? chance(STATUS.crDelayChance) : false;
    if (move.crDelay) fxAdd(true, (crHit ? "land:" : "res:") + "cr_delay");
    if (crHit) {
      if (ne.season) ne = {
        ...ne,
        held: {
          ...ne.held,
          cr_delay: 1
        }
      };
      ne = {
        ...ne,
        cr: Math.max(-50, (ne.cr || 0) - move.crDelay)
      };
      log = [...log.slice(-60), {
        id: uid(),
        msg: `⏪ ${ne.name} CR −${move.crDelay}`,
        cls: "skill"
      }];
    }
    if (move.defShred) ne = {
      ...ne,
      defDown: Math.max(ne.defDown || 0, move.defShred),
      defDownTurns: 2
    };
    if (move.atkDebuff && !ne.held?.atk_down) ne = ne.season ? {
      ...ne,
      held: {
        ...ne.held,
        atk_down: 1
      },
      atkDown: 2,
      atkDownPct: Math.max(ne.atkDownPct || STATUS.foeAtkDown, move.atkDebuff)
    } : {
      ...ne,
      atkDown: 2,
      atkDownPct: Math.max(ne.atkDownPct || STATUS.foeAtkDown, move.atkDebuff)
    };
    if (move.eff2 && move.eff2Chance) ne = applyEnemyEffect(ne, move.eff2, move.eff2Chance + eff, hd, cs);
    if (move.eff3 && move.eff3Chance) ne = applyEnemyEffect(ne, move.eff3, move.eff3Chance + (riderDot(move.eff3) ? 0 : eff), riderDot(move.eff3) ? hd * .5 : hd, cs);
    if (move.effChance2 && move.eff && !move.effChance) ne = applyEnemyEffect(ne, move.eff, move.effChance2 + eff, 0, cs);
    if (move.multiDebuff) {
      const pool = ["spd_down", "atk_down", "def_break"];
      const pick = pool[combatInt(0, pool.length - 1)];
      ne = applyEnemyEffect(ne, pick, 35 + eff, 0, cs);
    }
    if (move.provoke && !ne.season && combatChance(move.provoke)) {
      ne = {
        ...ne,
        provoked: 1
      };
      log = [...log.slice(-60), {
        id: uid(),
        msg: `❗ ${ne.name} provoked`,
        cls: "skill"
      }];
    }
    if (move.detonates && (ne.poisonStacks || 0) > 0) {
      const dd = Math.floor((ne.dotDmg || 5) * ne.poisonStacks);
      statDmg += dd;
      fxDmg(dd);
      eRecv[ne.id] = (eRecv[ne.id] || 0) + dd;
      log = [...log.slice(-60), {
        id: uid(),
        msg: `💀 Necrosis: ${ne.poisonStacks} poison → ${dd}`,
        cls: "aoe"
      }];
      ne = {
        ...ne,
        hp: Math.max(0, ne.hp - dd),
        poisonStacks: 0,
        poisonDur: 0
      };
    }
    if (move.detonates && (ne.dotTurns || 0) > 0 && ne.hp > 0) {
      const dd = Math.floor((ne.dotDmg || 5) * ne.dotTurns);
      statDmg += dd;
      fxDmg(dd);
      eRecv[ne.id] = (eRecv[ne.id] || 0) + dd;
      log = [...log.slice(-60), {
        id: uid(),
        msg: `💥 Ignition: Burn ${ne.dotTurns}t → ${dd}`,
        cls: "aoe"
      }];
      ne = {
        ...ne,
        hp: Math.max(0, ne.hp - dd),
        dotTurns: 0
      };
    }
    if (ne.hp <= 0 && move.healOnKill) kills++;
    return ne;
  };
  const hitEnemy = (ne, d) => {
    if (ne.hero) {
      const t = Math.max(s._pvpTurn || 0, s._playerTurns || 0, s.ghost?._playerTurns || 0);
      if (t >= FURY_FROM) d = Math.floor(d * (1 + FURY_STEP * (t - FURY_FROM + 1)));
      if ((ne.dg || 0) > 0) {
        fxAdd(false, "dodge");
        log = [...log.slice(-60), {
          id: uid(),
          msg: `💨 ${ne.name} dodges`,
          cls: "skill"
        }];
        return {
          ...ne,
          dg: ne.dg - 1
        };
      }
      if (ne.dodgeP > 0 && combatChance(ne.dodgeP)) {
        fxAdd(false, "dodge");
        log = [...log.slice(-60), {
          id: uid(),
          msg: `💨 ${ne.name} evades`,
          cls: "skill"
        }];
        return ne;
      }
      if (ne.nthHit > 0) {
        ne = {
          ...ne,
          hitN: (ne.hitN || 0) + 1
        };
        if (ne.hitN % ne.nthHit === 0) {
          fxAdd(false, "dodge");
          log = [...log.slice(-60), {
            id: uid(),
            msg: `🔷 Golden Body stops ${move.name}`,
            cls: "skill"
          }];
          return ne;
        }
      }
      d = Math.floor(d * (1 - (ne.dr || 0) / 100));
      if (ne.lowGuard > 0 && ne.hp < ne.maxHp * .5) d = Math.floor(d * (1 - ne.lowGuard / 100));
      if (ne.crHit > 0) ne = {
        ...ne,
        cr: Math.min(100, (ne.cr || 0) + ne.crHit)
      };
      if (ne.cOn) {
        fxAdd(false, "clone", d);
        statDmg += d;
        fxDmg(d);
        log = [...log.slice(-60), {
          id: uid(),
          msg: `👻 The Clone of ${ne.name} takes ${d}`,
          cls: "skill"
        }];
        return {
          ...ne,
          cT: (ne.cT || 0) + d,
          cHit: 1
        };
      }
      if (ne.reflAct) {
        const r0 = Math.floor(d * (ne.reflPct || 28) / 100);
        reflected += r0;
        fxAdd(false, "reflect", r0);
        d -= r0;
        ne = {
          ...ne,
          reflAct: false
        };
      }
      if (ne.refl > 0) {
        const r1 = Math.floor(d * ne.refl / 100);
        reflected += r1;
        fxAdd(false, "reflect", r1);
      }
      const D = ne.id === "ghost" ? s.ghost : s._defender;
      if (D && ne.ctr > 0 && ne.hp - d > 0 && combatChance(ne.ctr)) {
        const s1 = D.martial?.moves?.[0] || DEFAULT_S1;
        const c0 = previewDmg(D.equips, 1, s1, D.martial, elem?.id, D.elemId, D.maxHp / hk, D.cl || 1, D.buffs, D.mastery, {
          tgt: {
            def: calcDef(equips, cl, buffs, mastery)
          }
        });
        const c1 = Math.max(1, Math.floor(c0 * (1 - ne.ctr / 100 * 0.2)));
        reflected += c1;
        fxAdd(false, "counterN");
        fxAdd(false, "counter", c1);
        log = [...log.slice(-60), {
          id: uid(),
          msg: `↩ ${ne.name} counters: ${c1}`,
          cls: "boss"
        }];
      }
    }
    if (ne.hasAoeResist && (move.aoe || move.semiAoe)) d = Math.floor(d * 0.5);
    if (ne.hasReflect && d > 0) {
      const r2 = Math.min(Math.floor(d * 0.15), Math.floor(maxHp * 0.05));
      reflected += r2;
      fxAdd(false, "reflect", r2);
    }
    if ((ne.shield || 0) > 0) {
      const ab = Math.min(ne.shield, d);
      ne = {
        ...ne,
        shield: ne.shield - ab
      };
      d -= ab;
      fxAdd(false, "shield", ab);
    }
    if ((ne.defBreakTurns || 0) > 0) d = Math.floor(d * STATUS.defBreak);
    if (cs.crPull > 0 && d > 0) ne = {
      ...ne,
      cr: Math.max(-50, (ne.cr || 0) - cs.crPull)
    };
    if (cs.armorShred > 0) ne = {
      ...ne,
      shred: Math.min(5, (ne.shred || 0) + 1)
    };
    statDmg += d;
    fxDmg(d);
    eRecv[ne.id] = (eRecv[ne.id] || 0) + d;
    ne = {
      ...ne,
      hp: Math.max(0, ne.hp - d)
    };
    return branchOnHit(ne, d);
  };
  const selfBranch = ns => {
    let p = {
        ...(ns.pfx || pfx)
      },
      h = ns.hp,
      lg = ns.log,
      es = ns.enemies,
      sh = ns.shield || 0;
    const heal = a => {
      const v = (p.healBlock || 0) > 0 ? 0 : Math.max(0, Math.floor(a * (1 + cs.healPow / 100)));
      const g = Math.min(maxHp - h, v);
      h += g;
      statHeal += g;
      fxHeal(g);
      return g;
    };
    p = {
      ...p,
      bt: (p.bt || 0) + 1
    };
    const lsp = cs.lifesteal + (move.lifestealBonus || 0);
    if (lsp > 0 && statDmg > dmg0) heal(Math.min(statDmg - dmg0, maxHp * LS_CAP) * lsp / 100);
    if (cs.leech > 0 && statDmg > dmg0) {
      const g = heal(maxHp * cs.leech / 100);
      if (g > 0) lg = [...lg.slice(-60), {
        id: uid(),
        msg: `🩸 Life Drinker +${g}`,
        cls: "skill"
      }];
    }
    if (move.selfHeal) {
      const g = heal(maxHp * move.selfHeal / 100);
      lg = [...lg.slice(-60), {
        id: uid(),
        msg: `💚 ${move.name}: +${g}`,
        cls: "skill"
      }];
    }
    if (reflected > 0) {
      const r = Math.min(reflected, Math.max(0, h - 1));
      h -= r;
      lg = [...lg.slice(-60), {
        id: uid(),
        msg: `\uE0A7 Reflect: −${r} HP`,
        cls: "boss"
      }];
    }
    if (move.healPct) {
      const g = heal(maxHp * move.healPct / 100);
      lg = [...lg.slice(-60), {
        id: uid(),
        msg: `💚 Absorb +${g}`,
        cls: "skill"
      }];
    }
    if (kills > 0) {
      const g = heal(maxHp * 0.2 * kills);
      lg = [...lg.slice(-60), {
        id: uid(),
        msg: `🩸 Vampiric +${g}`,
        cls: "skill"
      }];
    }
    if (move.regen) p = {
      ...p,
      regenTurns: 3,
      regenPct: Math.max(p.regenTurns > 0 ? p.regenPct || 0 : 0, move.regen)
    };
    if (move.cleanse) {
      p = {
        ...p,
        burnTurns: 0,
        poisonStacks: 0,
        poisonDur: 0,
        spdDown: 0,
        atkDown: 0,
        healBlock: 0,
        stun: false
      };
      lg = [...lg.slice(-60), {
        id: uid(),
        msg: `✨ Cleansed`,
        cls: "skill"
      }];
    }
    if (move.detonateAtkUp && boom) p = {
      ...p,
      atkUp: 3
    };
    if (move.taunt) {
      es = es.map(e => e.hp > 0 && !e.season ? {
        ...e,
        provoked: 1
      } : e);
      lg = [...lg.slice(-60), {
        id: uid(),
        msg: `❗ Taunt: enemies may only basic attack`,
        cls: "skill"
      }];
    }
    let cr = Math.max(ns.pCR || 0, move.crPush || 0) + (critted ? cs.crCrit : 0) + ((pfx.bt || 0) === 0 ? cs.crStart : 0);
    if (cs.extraTurn > 0 && combatChance(cs.extraTurn)) {
      cr = 100;
      fxAdd(true, "extra");
      lg = [...lg.slice(-60), {
        id: uid(),
        msg: "⚡ Extra Turn!",
        cls: "merge"
      }];
    }
    let db = ns.defBuff,
      dba = ns.defBuffAmt;
    if ((move.type || "").startsWith("buff") || move.type === "def_shield") {
      if (move.buffMult && db > 0) dba = Math.floor((dba || 0) * move.buffMult);
      if (move.buffDur && db > 0) db = Math.max(db, move.buffDur);
    }
    return {
      ...ns,
      pfx: p,
      hp: h,
      log: lg,
      enemies: es,
      shield: sh,
      defBuff: db,
      defBuffAmt: dba,
      pCR: Math.min(100, cr),
      reflectPct: move.reflectPct || ns.reflectPct || 28,
      dodge: move.doubleDodge && ns.dodge ? 2 : ns.dodge,
      _statHealed: statHeal
    };
  };
  if (move.proactiveHeal) {
    const h = healAmt(maxHp * move.proactiveHeal / 100);
    hp = Math.min(maxHp, hp + h);
    statHeal += h;
    fxHeal(h);
    log = [...log.slice(-60), {
      id: uid(),
      msg: h > 0 ? `💚 ${move.name} heals ${h}HP` : `🚫 ${move.name}: healing blocked`,
      cls: "skill"
    }];
  }
  if (move.proactiveShield) {
    let shPct = move.proactiveShield;
    const totalShield = pShield / maxHp * 100;
    if (totalShield + shPct > 15) {
      const excess = totalShield + shPct - 15;
      shPct = Math.max(1, shPct - Math.floor(excess * 0.5));
    }
    const shAmt = Math.floor(maxHp * shPct / 100);
    pShield = Math.min(maxHp, pShield + shAmt);
    log = [...log.slice(-60), {
      id: uid(),
      msg: `🔷 ${move.name} shields ${shAmt}`,
      cls: "skill"
    }];
  }
  if (type === "phantom_s1") {
    const tgt = enemies[targetIdx];
    if (!tgt || tgt.hp <= 0) return s;
    const {
      dmg: d,
      isCrit
    } = getDmg(tgt);
    let ne = hitEnemy({
      ...tgt
    }, d);
    const aiStacks = ne.afterimageStacks || 0;
    const applyChance = (move.effChance || 30) + (aiStacks > 0 ? 15 : 0) + (move.bonusEff || 0);
    let newStacks = aiStacks;
    if (combatChance(applyChance)) {
      newStacks = Math.min(3, aiStacks + 1);
      ne = {
        ...ne,
        afterimageStacks: newStacks,
        afterimageDur: 3 + (move.bonusAiDur || 0)
      };
      log = [...log.slice(-60), {
        id: uid(),
        msg: `👻 Afterimage applied (${newStacks} stacks)`,
        cls: "skill"
      }];
    }
    if (move.fracturedEchoBonus && newStacks >= 3) {
      const bonus = Math.floor(calcAtk(equips, s.stage, cl, buffs, mastery) * move.fracturedEchoBonus / 100);
      ne = {
        ...ne,
        hp: Math.max(0, ne.hp - bonus)
      };
      statDmg += bonus;
      fxDmg(bonus);
      eRecv[ne.id] = (eRecv[ne.id] || 0) + bonus;
      log = [...log.slice(-60), {
        id: uid(),
        msg: `💥 Fractured Echo +${bonus}`,
        cls: "skill"
      }];
    }
    if (move.echoSpreadChance && newStacks > 0) {
      const others = enemies.filter((e, i) => i !== targetIdx && e.hp > 0);
      if (others.length > 0 && combatChance(move.echoSpreadChance)) {
        const t2 = others[0];
        enemies = enemies.map(e => e.id === t2.id ? {
          ...e,
          afterimageStacks: Math.min(3, (e.afterimageStacks || 0) + 1),
          afterimageDur: 3
        } : e);
        log = [...log.slice(-60), {
          id: uid(),
          msg: `👻 Echo spreads to ${t2.name}`,
          cls: "skill"
        }];
      }
    }
    enemies = enemies.map((e, i) => i === targetIdx ? ne : e);
    log = [...log.slice(-60), {
      id: uid(),
      msg: `${move.icon} ${move.name}: ${d}${isCrit ? " CRIT!" : ""}`,
      cls: "skill"
    }];
    sfx("skill");
    const newMart = mart ? {
      ...mart,
      moves: mart.moves.map((m, i) => i === mi ? {
        ...m,
        currentCd: m.cd
      } : m)
    } : null;
    let ns = {
      ...s,
      enemies,
      hp,
      log,
      martial: newMart,
      pCR: 0,
      shield: pShield,
      combatSeq: seq + 1,
      _lastPhantomSkill: "s1",
      _statDmgDealt: statDmg,
      _statHealed: statHeal,
      _enemyDmgRecv: eRecv,
      _playerTurns: pTurns
    };
    ns = checkCleared(ns);
    if (ns.phase === "loot") return ns;
    ns = resolveEnemyPhase(selfBranch(ns));
    if (ns.phase === "combat") ns = checkCleared(ns);
    return ns;
  }
  if (type === "phantom_s2") {
    const clone = s.clone;
    if (!clone || clone.hp <= 0) {
      log = [...log.slice(-60), {
        id: uid(),
        msg: `⚠ No active Clone!`,
        cls: "sys"
      }];
      return s;
    }
    const tgt = enemies[targetIdx];
    if (!tgt || tgt.hp <= 0) return s;
    const {
      dmg: d,
      isCrit
    } = getDmg(tgt);
    let ne = hitEnemy({
      ...tgt
    }, d);
    enemies = enemies.map((e, i) => i === targetIdx ? ne : e);
    const atk = calcAtk(equips, s.stage, cl, buffs, mastery);
    const aiStacks = ne.afterimageStacks || 0;
    let hpGain = Math.floor(CLONE_INFUSE * atk * hk * (1 + 0.25 * aiStacks));
    if (aiStacks >= 1) hpGain = Math.floor(hpGain * 1.35);
    if (move.cloneHpMult) hpGain = Math.floor(hpGain * move.cloneHpMult);
    if (move.cloneMissingHpBonus) {
      const missing = clone.maxHp - clone.hp;
      hpGain += Math.floor(missing * move.cloneMissingHpBonus / 100);
    }
    const newClone = {
      ...clone,
      maxHp: clone.maxHp + hpGain,
      hp: clone.hp + hpGain
    };
    if (move.cloneShieldPct) newClone.shield = (newClone.shield || 0) + Math.floor(newClone.maxHp * move.cloneShieldPct / 100);
    if (move.cloneHealPct) {
      const healAmt = Math.floor(d * hk * move.cloneHealPct / 100);
      newClone.hp = Math.min(newClone.maxHp, newClone.hp + healAmt);
    }
    log = [...log.slice(-60), {
      id: uid(),
      msg: `💠 Infusion: ${d} dmg, Clone +${hpGain}HP (${newClone.hp}/${newClone.maxHp})`,
      cls: "skill"
    }];
    sfx("skill");
    const newMart = mart ? {
      ...mart,
      moves: mart.moves.map((m, i) => i === mi ? {
        ...m,
        currentCd: m.cd
      } : m)
    } : null;
    let ns = {
      ...s,
      enemies,
      hp,
      log,
      martial: newMart,
      pCR: 0,
      shield: pShield,
      clone: newClone,
      combatSeq: seq + 1,
      _lastPhantomSkill: "s2",
      _statDmgDealt: statDmg,
      _statHealed: statHeal,
      _enemyDmgRecv: eRecv,
      _playerTurns: pTurns
    };
    ns = checkCleared(ns);
    if (ns.phase === "loot") return ns;
    ns = resolveEnemyPhase(selfBranch(ns));
    if (ns.phase === "combat") ns = checkCleared(ns);
    return ns;
  }
  if (type === "phantom_s3") {
    const clone = s.clone;
    const all = phantomMods(mart, move),
      bombMult = cloneBombMult(mart, move);
    if (!clone || clone.hp <= 0) {
      const atk = calcAtk(equips, s.stage, cl, buffs, mastery);
      const cloneMaxHp = Math.floor(0.6 * maxHp + 1.2 * atk * hk);
      const dur = 4 + (all.bonusCloneDur || 0);
      const newClone = {
        hp: cloneMaxHp,
        maxHp: cloneMaxHp,
        base: cloneMaxHp,
        immortality: true,
        turnsLeft: dur,
        dmgReduce: move.cloneDmgReduce || 0,
        deathBombPct: move.deathBombPct || 0,
        bombMult,
        cloneAtkDown: move.cloneAtkDown || false,
        immortalHealPct: all.immortalHealPct || 0
      };
      log = [...log.slice(-60), {
        id: uid(),
        msg: `👻 Phantom Clone summoned! ${cloneMaxHp}HP, ${dur} turns, Provoke+Immortality`,
        cls: "skill"
      }];
      sfx("skill");
      let ns = {
        ...s,
        enemies,
        hp,
        log,
        pCR: 0,
        shield: pShield,
        clone: newClone,
        combatSeq: seq + 1,
        _lastPhantomSkill: "s3",
        _statDmgDealt: statDmg,
        _statHealed: statHeal,
        _enemyDmgRecv: eRecv,
        _playerTurns: pTurns
      };
      ns = resolveEnemyPhase(selfBranch(ns));
      return ns;
    } else {
      boom = true;
      const missingHp = Math.max(0, clone.maxHp - clone.hp);
      let baseBomb = Math.floor(bombMult * Math.max(clone.maxHp * 0.5, missingHp) / hk);
      if (all.overloadBombBonus && clone.maxHp >= (clone.base || clone.maxHp) * 1.5) baseBomb = Math.floor(baseBomb * (1 + all.overloadBombBonus / 100));
      if (move.chainSplashBonus && enemies.filter(e => e.hp > 0).length >= 3) baseBomb = Math.floor(baseBomb * (1 + move.chainSplashBonus / 100));
      const aliveEnemies = enemies.map((e, i) => ({
        e,
        i
      })).filter(x => x.e.hp > 0);
      enemies = enemies.map((e, idx) => {
        if (e.hp <= 0) return e;
        let d = baseBomb;
        const aiStacks = e.afterimageStacks || 0;
        if (idx === targetIdx) {
          d = Math.floor(d * (1 + 0.08 * aiStacks));
        }
        if (all.bonusCloneBombPct) d = Math.floor(d * (1 + all.bonusCloneBombPct * aiStacks / 100));
        statDmg += d;
        fxDmg(d);
        eRecv[e.id] = (eRecv[e.id] || 0) + d;
        return {
          ...e,
          hp: Math.max(0, e.hp - d),
          afterimageStacks: 0,
          afterimageDur: 0
        };
      });
      log = [...log.slice(-60), {
        id: uid(),
        msg: `💥 Clone Bomb! ${baseBomb} AoE (missing HP: ${missingHp})`,
        cls: "aoe"
      }];
      let postShield = pShield;
      if (move.detonateShieldPct) {
        const sh = Math.min(Math.floor(baseBomb * hk * move.detonateShieldPct / 100), Math.floor(maxHp * (move.detonateShieldCap || 100) / 100));
        postShield = Math.min(maxHp, postShield + sh);
        log = [...log.slice(-60), {
          id: uid(),
          msg: `🔷 Phantom Inheritance: shield +${sh}`,
          cls: "skill"
        }];
      }
      sfx("skill");
      const newMart = mart ? {
        ...mart,
        moves: mart.moves.map((m, i) => i === mi ? {
          ...m,
          currentCd: 5
        } : m)
      } : null;
      let ns = {
        ...s,
        enemies,
        hp,
        log,
        martial: newMart,
        pCR: 0,
        shield: postShield,
        clone: null,
        combatSeq: seq + 1,
        _lastPhantomSkill: "s3",
        _statDmgDealt: statDmg,
        _statHealed: statHeal,
        _enemyDmgRecv: eRecv,
        _playerTurns: pTurns
      };
      ns = checkCleared(ns);
      if (ns.phase === "loot") return ns;
      ns = resolveEnemyPhase(selfBranch(ns));
      if (ns.phase === "combat") ns = checkCleared(ns);
      return ns;
    }
  }
  if (type === "def_shield" && move.defShieldPct) {
    const defVal = calcDef(equips, cl, buffs, mastery);
    const shAmt = Math.floor(defVal * hk * move.defShieldPct / 100);
    pShield = Math.min(maxHp, pShield + shAmt);
    if (move.reflectPct) reflectActive = true;
    defBuff = 2;
    defBuffAmt = Math.floor(defVal * 1.5);
    log = [...log.slice(-60), {
      id: uid(),
      msg: `⛰ Fortify: shield +${shAmt}, DEF Up`,
      cls: "skill"
    }];
    sfx("skill");
    const newMart = mart ? {
      ...mart,
      moves: mart.moves.map((m, i) => i === mi ? {
        ...m,
        currentCd: m.cd
      } : m)
    } : null;
    let ns = {
      ...s,
      enemies,
      hp,
      log,
      dodge,
      reflectActive,
      defBuff,
      defBuffAmt,
      martial: newMart,
      pCR: 0,
      shield: pShield,
      combatSeq: seq + 1,
      _statDmgDealt: statDmg,
      _statHealed: statHeal,
      _enemyDmgRecv: eRecv,
      _playerTurns: pTurns
    };
    ns = resolveEnemyPhase(selfBranch(ns));
    return ns;
  }
  if (type === "semi_aoe_stun" && move.semiAoe) {
    const maxTargets = move.semiAoe || 2;
    const alive = enemies.map((e, i) => e.hp > 0 ? i : -1).filter(i => i >= 0);
    const targets = [targetIdx, ...alive.filter(i => i !== targetIdx)].slice(0, maxTargets);
    let stunLanded = false;
    targets.forEach(ti => {
      if (!enemies[ti] || enemies[ti].hp <= 0) return;
      const {
        dmg: d,
        isCrit
      } = getDmg(enemies[ti]);
      let ne = hitEnemy({
        ...enemies[ti]
      }, d);
      if (move.eff === "stun" && move.effChance && ne.hp > 0) {
        const b = ne;
        ne = applyEnemyEffect(ne, "stun", move.effChance + (move.bonusEff || 0) + eff, d, cs);
        if (ne !== b) stunLanded = true;
      }
      enemies = enemies.map((e, j) => j === ti ? ne : e);
      log = [...log.slice(-60), {
        id: uid(),
        msg: `🏔 ${move.name} → ${ne.name}: ${d}${isCrit ? " CRIT!" : ""}${ne.stunned ? " 💫" : ""}`,
        cls: "skill"
      }];
    });
    if (stunLanded && move.stunShieldPct) {
      const defVal = calcDef(equips, cl, buffs, mastery);
      const shAmt = Math.floor(defVal * hk * move.stunShieldPct / 100);
      pShield = Math.min(maxHp, pShield + shAmt);
      log = [...log.slice(-60), {
        id: uid(),
        msg: `🔷 Stun landed! Shield +${shAmt}`,
        cls: "skill"
      }];
    }
    sfx("skill");
    const newMart = mart ? {
      ...mart,
      moves: mart.moves.map((m, i) => i === mi ? {
        ...m,
        currentCd: m.cd
      } : m)
    } : null;
    let ns = {
      ...s,
      enemies,
      hp,
      log,
      dodge,
      reflectActive,
      defBuff,
      defBuffAmt,
      martial: newMart,
      pCR: 0,
      shield: pShield,
      combatSeq: seq + 1,
      _statDmgDealt: statDmg,
      _statHealed: statHeal,
      _enemyDmgRecv: eRecv,
      _playerTurns: pTurns
    };
    ns = checkCleared(ns);
    if (ns.phase === "loot") return ns;
    ns = resolveEnemyPhase(selfBranch(ns));
    if (ns.phase === "combat") ns = checkCleared(ns);
    return ns;
  }
  if (type === "semi_aoe_burn" && move.semiAoe) {
    const maxT = move.semiAoe || 2;
    const alive = enemies.map((e, i) => e.hp > 0 ? i : -1).filter(i => i >= 0);
    const targets = [targetIdx, ...alive.filter(i => i !== targetIdx)].slice(0, maxT);
    targets.forEach(ti => {
      if (!enemies[ti] || enemies[ti].hp <= 0) return;
      const {
        dmg: d,
        isCrit
      } = getDmg(enemies[ti]);
      let ne = hitEnemy({
        ...enemies[ti]
      }, d);
      if (move.eff === "burn" && move.effChance) ne = applyEnemyEffect(ne, "burn", move.effChance + (move.bonusEff || 0) + eff, d, cs);
      enemies = enemies.map((e, j) => j === ti ? ne : e);
      log = [...log.slice(-60), {
        id: uid(),
        msg: `🌋 ${move.name} → ${ne.name}: ${d}${isCrit ? " CRIT!" : ""}`,
        cls: "skill"
      }];
    });
    sfx("skill");
    const newMart = mart ? {
      ...mart,
      moves: mart.moves.map((m, i) => i === mi ? {
        ...m,
        currentCd: m.cd
      } : m)
    } : null;
    let ns = {
      ...s,
      enemies,
      hp,
      log,
      dodge,
      reflectActive,
      defBuff,
      defBuffAmt,
      martial: newMart,
      pCR: 0,
      shield: pShield,
      combatSeq: seq + 1,
      _statDmgDealt: statDmg,
      _statHealed: statHeal,
      _enemyDmgRecv: eRecv,
      _playerTurns: pTurns
    };
    ns = checkCleared(ns);
    if (ns.phase === "loot") return ns;
    ns = resolveEnemyPhase(selfBranch(ns));
    if (ns.phase === "combat") ns = checkCleared(ns);
    return ns;
  }
  if (type === "detonate" && move.detonateAll) {
    let totalDet = 0;
    enemies = enemies.map(e => {
      if (e.hp <= 0) return e;
      let debuffCount = 0;
      if (e.dotTurns > 0) debuffCount += e.dotTurns;
      if ((e.poisonStacks || 0) > 0) debuffCount += e.poisonStacks;
      if (e.spdDown > 0) debuffCount++;
      if (e.stunned) debuffCount++;
      if (e.defBreakTurns > 0) debuffCount++;
      const baseDmg = calcAtk(equips, s.stage, cl, buffs, mastery) * move.power;
      const trueDmg = Math.floor(baseDmg * (1 + debuffCount * (move.debuffMult || 0.35)));
      statDmg += trueDmg;
      fxDmg(trueDmg);
      eRecv[e.id] = (eRecv[e.id] || 0) + trueDmg;
      const ne = {
        ...e,
        hp: Math.max(0, e.hp - trueDmg),
        dotTurns: 0,
        ...(move.keepPoison && (e.poisonStacks || 0) > 1 ? {
          poisonStacks: Math.floor(e.poisonStacks / 2)
        } : {
          dotDmg: 0,
          poisonStacks: 0,
          poisonDur: 0
        })
      };
      totalDet += trueDmg;
      log = [...log.slice(-60), {
        id: uid(),
        msg: `💀 Detonate ${e.name}: ${trueDmg} TRUE (${debuffCount} debuffs)`,
        cls: "aoe"
      }];
      return ne;
    });
    sfx("skill");
    const newMart = mart ? {
      ...mart,
      moves: mart.moves.map((m, i) => i === mi ? {
        ...m,
        currentCd: m.cd
      } : m)
    } : null;
    let ns = {
      ...s,
      enemies,
      hp,
      log,
      dodge,
      reflectActive,
      defBuff,
      defBuffAmt,
      martial: newMart,
      pCR: 0,
      shield: pShield,
      combatSeq: seq + 1,
      _statDmgDealt: statDmg,
      _statHealed: statHeal,
      _enemyDmgRecv: eRecv,
      _playerTurns: pTurns
    };
    ns = checkCleared(ns);
    if (ns.phase === "loot") return ns;
    ns = resolveEnemyPhase(selfBranch(ns));
    if (ns.phase === "combat") ns = checkCleared(ns);
    return ns;
  }
  const selfBuff = () => {
    if (type === "buff_def") {
      defBuff = 3;
      if (move.reflectPct) reflectActive = true;
      defBuffAmt = Math.floor(calcDef(equips, cl, buffs, mastery) * 1.3);
      if (move.hpRegen) pfx = {
        ...pfx,
        regenTurns: 3,
        regenPct: move.hpRegen
      };
    }
    if (type === "buff_reflect_shield") {
      defBuff = 3;
      reflectActive = true;
      defBuffAmt = Math.floor(calcDef(equips, cl, buffs, mastery) * 1.2);
      const shAmt = Math.floor(maxHp * 0.20);
      pShield = Math.min(maxHp, pShield + shAmt);
      log = [...log.slice(-60), {
        id: uid(),
        msg: `🔷 Shield +${shAmt}`,
        cls: "skill"
      }];
    } else if (type === "buff_reflect") {
      defBuff = 3;
      reflectActive = true;
      defBuffAmt = Math.floor(calcDef(equips, cl, buffs, mastery) * 1.2);
    }
  };
  if (move.aoe) {
    let tot = 0;
    enemies = enemies.map(e => {
      if (e.hp <= 0) return e;
      let {
        dmg: d,
        isCrit
      } = getDmg(e);
      d = Math.floor(d * 0.7);
      let ne = hitEnemy({
        ...e
      }, d);
      tot += d;
      if (move.eff && move.effChance) ne = applyEnemyEffect(ne, move.eff, move.effChance + (move.bonusEff || 0) + eff, d, cs);
      if (bonuses.defBreak > 0 && !ne.held?.def_break) ne = {
        ...ne,
        ...(ne.season ? {
          held: {
            ...ne.held,
            def_break: 1
          }
        } : null),
        defBreakTurns: Math.max(ne.defBreakTurns || 0, bonuses.defBreak)
      };
      return ne;
    });
    selfBuff();
    if (type === "dodge_pierce") dodge = true;
    log = [...log.slice(-60), {
      id: uid(),
      msg: `⊕ ${move.name} ALL ~${Math.floor(tot / (enemies.filter(e => e.hp > 0).length || 1))}`,
      cls: "aoe"
    }];
    if (type.includes("drain") || type.includes("true_drain")) {
      const h = healAmt(Math.min(tot, maxHp * LS_CAP * 2) * (move.drainPct || 12) / 100);
      statHeal += h;
      fxHeal(h);
      hp = Math.min(maxHp, hp + h);
      log = [...log.slice(-60), {
        id: uid(),
        msg: `💚 Drain +${h}`,
        cls: "skill"
      }];
    }
    sfx("skill");
  } else {
    const tgt = enemies[targetIdx];
    if (!tgt || tgt.hp <= 0) return s;
    if (type === "sacrifice") {
      const totalPool = hp + (pShield || 0);
      const cost = Math.floor(maxHp * (0.20 - (move.hpCostReduce || 0) / 100));
      if (pShield > 0) {
        const shieldCost = Math.min(pShield, Math.floor(cost * 0.5));
        pShield -= shieldCost;
        hp = Math.max(1, hp - (cost - shieldCost));
      } else {
        hp = Math.max(1, hp - cost);
      }
      ;
      log = [...log.slice(-60), {
        id: uid(),
        msg: `🩸 Sacrifice -${cost} HP`,
        cls: "boss"
      }];
    }
    const {
      dmg: d,
      isCrit
    } = getDmg(tgt);
    let ne = hitEnemy({
      ...tgt
    }, d);
    const eM = elemMult(pElem, tgt.elemId);
    const eSym = eM > 1 ? "▲" : eM < 1 ? "▼" : "";
    const critTag = isCrit ? " CRIT!" : "";
    log = [...log.slice(-60), {
      id: uid(),
      msg: `${move.icon} ${move.name}: ${d}${eSym}${critTag}`,
      cls: "skill"
    }];
    log = [...log.slice(-60), {
      id: uid(),
      msg: `  ↳ Elem:×${eM.toFixed(2)} ${isCrit ? `Crit:×${(calcCritD(equips, buffs, mastery) / 100).toFixed(1)}` : "NoCrit"}${move.proactiveHeal ? ` Pre-heal:${move.proactiveHeal}%` : ""}${move.proactiveShield ? ` Pre-shield:${move.proactiveShield}%` : ""}`,
      cls: "sys"
    }];
    if (type.includes("burn")) ne = applyEnemyEffect(ne, "burn", 100, d, cs);
    if (type.includes("poison")) for (let k = type === "stack_poison" ? STACK_POISON : 1; k > 0; k--) ne = applyEnemyEffect(ne, "poison", 100, d, cs);
    if (move.spreadPoison && (ne.poisonStacks || 0) > 0) {
      const o = enemies.findIndex((e, i) => i !== targetIdx && e.hp > 0);
      if (o >= 0) {
        enemies = enemies.map((e, i) => i === o ? applyEnemyEffect(e, "poison", 100, d, cs) : e);
        log = [...log.slice(-60), {
          id: uid(),
          msg: `☠ Pandemic → ${enemies[o].name}`,
          cls: "skill"
        }];
      }
    }
    if (move.eff && move.eff !== "burn" && move.eff !== "poison" && move.effChance) {
      const before = ne;
      ne = applyEnemyEffect(ne, move.eff, move.effChance + (move.bonusEff || 0) + eff, d, cs);
      if (ne !== before) log = [...log.slice(-60), {
        id: uid(),
        msg: `${EFFECTS[move.eff]?.icon || "✦"} ${EFFECTS[move.eff]?.name || move.eff} → ${ne.name}`,
        cls: "skill"
      }];
    }
    if (type.includes("drain")) {
      const h = healAmt(Math.min(d, maxHp * LS_CAP) * (move.drainPct || 18) / 100);
      statHeal += h;
      fxHeal(h);
      const overflow = Math.max(0, hp + h - maxHp);
      hp = Math.min(maxHp, hp + h);
      if (overflow > 0) pShield = Math.min(maxHp, pShield + Math.floor(overflow * 0.5));
      log = [...log.slice(-60), {
        id: uid(),
        msg: `💚 +${h}`,
        cls: "skill"
      }];
    }
    selfBuff();
    if (type === "dodge_pierce") {
      dodge = true;
      log = [...log.slice(-60), {
        id: uid(),
        msg: "💨 Dodge ready",
        cls: "skill"
      }];
    }
    if (bonuses.defBreak > 0 && !ne.held?.def_break) ne = {
      ...ne,
      ...(ne.season ? {
        held: {
          ...ne.held,
          def_break: 1
        }
      } : null),
      defBreakTurns: Math.max(ne.defBreakTurns || 0, bonuses.defBreak)
    };
    enemies = enemies.map((e, i) => i === targetIdx ? ne : e);
    if (isCrit) sfx("crit");else sfx("hit");
  }
  const newMart = mart ? {
    ...mart,
    moves: mart.moves.map((m, i) => i === mi ? {
      ...m,
      currentCd: i === 0 ? 0 : m.cd
    } : m)
  } : null;
  let ns = {
    ...s,
    pfx,
    enemies,
    hp,
    log,
    dodge,
    reflectActive,
    defBuff,
    defBuffAmt,
    martial: newMart,
    pCR: 0,
    shield: pShield,
    combatSeq: seq + 1,
    _statDmgDealt: statDmg,
    _statHealed: statHeal,
    _enemyDmgRecv: eRecv,
    _playerTurns: pTurns
  };
  ns = checkCleared(ns);
  if (ns.phase === "loot") return ns;
  ns = resolveEnemyPhase(selfBranch(ns));
  if (ns.phase === "combat") ns = checkCleared(ns);
  if (ns.phase === "loot") return ns;
  if (_fx) _fxSkill = _fx.sk[fxSide(true)][move.name] || null;
  const dualCh = (bonuses.dualAtk || 0) + (move.dualAtkBonus || 0);
  if (dualCh > 0 && (mi === 0 || move.dualAtkBonus) && combatChance(dualCh) && ns.phase === "combat") {
    fxAdd(true, "dual");
    ns.log = [...ns.log.slice(-60), {
      id: uid(),
      msg: "⚔ Dual Attack!",
      cls: "merge"
    }];
    const aliveIdx = ns.enemies.map((e, i) => e.hp > 0 ? i : -1).filter(i => i >= 0);
    if (aliveIdx.length > 0) {
      const tgt = ns.enemies[ns.targetIdx]?.hp > 0 ? ns.targetIdx : aliveIdx[0];
      const {
        dmg: d2,
        isCrit: ic2
      } = calcMoveDmg(equips, s.stage, move, mart, ns.enemies[tgt]?.elemId, pElem, maxHp, cl, buffs, mastery, {
        tgt: ns.enemies[tgt],
        cs,
        hpPct: ns.hp / maxHp,
        atkDown: (pfx.atkDown || 0) > 0,
        atkUp: (pfx.atkUp || 0) > 0
      });
      let ne2 = hitEnemy({
        ...ns.enemies[tgt]
      }, Math.floor(d2 * 0.7));
      ns.enemies = ns.enemies.map((e, i) => i === tgt ? ne2 : e);
      ns.log = [...ns.log.slice(-60), {
        id: uid(),
        msg: `⚔ Dual: ${Math.floor(d2 * 0.7)}${ic2 ? " CRIT!" : ""}`,
        cls: "skill"
      }];
      ns = checkCleared(ns);
      if (ns.phase === "loot") return ns;
    }
  }
  return ns;
}
const lootMain = (mode, stage) => {
  if (mode !== "endless" || stage < LOOT_MAIN_FROM) return null;
  const d = stage % 10;
  return d >= 1 && d <= 6 ? EQUIP_SLOTS[d - 1].id : d === 9 ? "skillbook" : d ? "martial" : "stones";
};
function mainArt(s) {
  const a = makeMartialItem(s.stage, s.mode);
  return a.rarity === "mythic" && !_globalRng.chance(22) ? {
    ...a,
    rarity: "legend",
    cp: R_CP.legend * 4
  } : a;
}
function mainDrops(k, s) {
  return k === "martial" ? [mainArt(s)] : k === "skillbook" ? [makeSkillBook(rng(1, 3))] : k === "stones" ? [makeEnhanceStone(), makeReforgeStone()] : [makeEquip(s.stage, s.mode, {
    slot: k
  })];
}
function genLoot(s) {
  const isHunt = s.mode?.startsWith?.("hunt_");
  const boss = s.wave === s.tw;
  if (isHunt && !boss) {
    const modeInfo = MODES[s.mode] || MODES.normal;
    const gold = Math.floor(rng(2, 5) * (modeInfo.goldMult || 1));
    const expGain = Math.floor(rng(...HUNT_EXP.wave) * (modeInfo.expMult || 1));
    const masteryGain = HUNT_WAVE_MASTERY;
    return {
      loots: [],
      gold,
      expGain,
      masteryGain
    };
  }
  if (isHunt && boss) {
    const modeInfo = MODES[s.mode] || MODES.normal;
    const huntIdx = modeInfo.huntIdx || 0;
    const diffIdx = s.huntDiff || 0;
    const huntGroup = HUNT_GROUPS[huntIdx];
    const loots = huntGroup ? makeHuntLoot(huntGroup, diffIdx, s.stage, s.hunt) : [];
    const gold = Math.floor(rng(8, 18) * (modeInfo.goldMult || 1));
    const expGain = Math.floor(rng(...HUNT_EXP.boss) * (modeInfo.expMult || 1));
    const masteryGain = Math.floor(WAVE_MASTERY[0] + s.stage * WAVE_MASTERY[1]);
    return {
      loots,
      gold,
      expGain,
      masteryGain
    };
  }
  const loots = [],
    main = boss ? lootMain(s.mode, s.stage) : null;
  const itemCount = _globalRng.chance(LOOT_ONE) ? 1 : 2;
  if (main) loots.push(...mainDrops(main, s));
  for (let i = main ? 1 : 0; i < itemCount; i++) {
    const roll = _globalRng.next() * 100;
    const k = LOOT_KIND.find(x => roll < x[1])[0];
    loots.push(k === "equip" ? makeEquip(s.stage, s.mode) : k === "martial" ? makeMartialItem(s.stage, s.mode) : k === "enhance_stone" ? makeEnhanceStone() : k === "reforge_stone" ? makeReforgeStone() : makeSkillBook(rng(1, 3)));
  }
  if (boss) {
    const crest = makeBreakthroughPill(s.stage);
    if (crest.rank >= REALM_RANK(s.cl || 1)) loots.push(crest);
    if (_globalRng.chance(LOOT_RESET)) loots.push(makeResetPill());
  }
  const modeInfo = MODES[s.mode] || MODES.normal;
  const gold = Math.floor((rng(3, 8) + s.stage * 2) * (modeInfo.goldMult || 1));
  const expGain = Math.floor((rng(WAVE_EXP[0], WAVE_EXP[1]) + s.stage * WAVE_EXP[2]) * (modeInfo.expMult || 1));
  const masteryGain = Math.floor(WAVE_MASTERY[0] + s.stage * WAVE_MASTERY[1]);
  return {
    loots,
    gold,
    expGain,
    masteryGain
  };
}
const lootKind = it => it.type === "equip" || it.type === "martial" ? it.type : it.subtype;
function farmCount(s, loots, ess = 0) {
  const f = s.farm,
    got = {
      ...f.got
    };
  loots.forEach(it => {
    const k = lootKind(it),
      r = it.type === "equip" || it.type === "martial" ? it.rarity : "n";
    got[k] = {
      ...got[k],
      [r]: (got[k]?.[r] || 0) + (it.count || 1)
    };
  });
  return {
    ...f,
    got,
    ess: (f.ess || 0) + ess,
    best: [...(f.best || []), ...loots.filter(it => ["legend", "mythic"].includes(it.rarity) && (it.type === "equip" || it.type === "martial")).map(it => ({
      n: gearLabel(it),
      r: it.rarity
    }))].slice(-6),
    done: f.done + (s.wave === s.tw ? 1 : 0)
  };
}
const milestoneEss = st => 2 + Math.floor(st / 10) + (st % 50 === 0 ? 12 : 0);
function waveCleared(s) {
  const kills = s.enemies.filter(e => e.hp <= 0).length;
  const ach = {
    ...(s.achievements || {
      kills: 0,
      items: 0,
      arts: 0,
      stages: 0,
      fusions: 0,
      enhances: 0,
      endlessBest: 0
    })
  };
  ach.kills += kills;
  if (s.wave === s.tw) {
    ach.stages++;
    if (s.mode === 'endless') ach.endlessBest = Math.max(ach.endlessBest || 0, s.stage);
  }
  const {
    loots,
    gold,
    expGain,
    masteryGain,
    tk
  } = lootOf(s);
  let essence = s.essence || 0,
    essGain = 0,
    huntClears = s.huntClears || {},
    endlessMilestone = s.endlessMilestone || 0;
  const extraLog = [];
  if (s.wave === s.tw && s.mode?.startsWith?.("hunt_")) {
    const d = s.huntDiff || 0;
    essGain = (HUNT_ESSENCE[d] || 1) + (s.hunt?.seals || []).length;
    huntClears = {
      ...huntClears,
      [s.mode]: Math.max(huntClears[s.mode] ?? -1, d)
    };
  }
  if (s.wave === s.tw && isMilestoneStage(s.mode, s.stage) && s.stage > endlessMilestone) {
    essGain += milestoneEss(s.stage);
    endlessMilestone = s.stage;
    loots.push({
      ...makeEnhanceStone(),
      count: 2
    });
    extraLog.push({
      id: uid(),
      msg: `🏆 Milestone boss of Stage ${s.stage} defeated for the first time`,
      cls: "merge"
    });
  }
  if (essGain > 0) {
    essence += essGain;
    extraLog.push({
      id: uid(),
      msg: `✦ +${essGain} Trophies`,
      cls: "loot"
    });
  }
  const martial = s.martial ? {
    ...s.martial,
    moves: s.martial.moves.map(m => ({
      ...m,
      currentCd: 0
    }))
  } : s.martial;
  const report = waveReport(s, {
    loot: loots.map(l => ({
      n: gearLabel(l),
      r: l.rarity || null
    })),
    exp: expGain,
    mastery: masteryGain,
    ess: essGain
  });
  let ns = applyExp({
    ...s,
    ...(s.farm ? {
      farm: farmCount(s, loots, essGain)
    } : {}),
    phase: "loot",
    pendingLoot: loots,
    reports: [...(s.reports || []).slice(-9), report],
    _lootExp: expGain,
    _lootMastery: masteryGain,
    _lootEssence: essGain,
    martial,
    essence,
    huntClears,
    endlessMilestone,
    tk,
    achievements: ach,
    log: [...s.log.slice(-60), {
      id: uid(),
      msg: `✅ Wave ${s.wave} cleared! +${gold}💠 +${expGain}EXP`,
      cls: "sys"
    }, ...loots.map(l => ({
      id: uid(),
      msg: `💎 ${gearLabel(l)}`,
      cls: "loot"
    })), ...extraLog]
  }, expGain);
  ns = applyMasteryExp(ns, masteryGain);
  return s.mode === "normal" && s.stage >= 10 && s.wave >= s.tw ? {
    ...ns,
    storyCleared: true
  } : ns;
}
function checkCleared(s) {
  if (s._mirror) return s;
  if (s.mode === "pvp") return pvpCheckEnd(s);
  return s.enemies.every(e => e.hp <= 0) ? waveCleared(s) : s;
}
const PVP_SEASON = "1.1.5b";
const ENGINE_VER = "1.1.5b";
const duelHp = (a, b) => {
  const l = (a + b) / 200;
  return Math.max(3, Math.round(PVP_RULES.hpMul * l * Math.sqrt(l) * 2) / 2);
};
const hpK = s => s && s.mode === "pvp" ? s.hk || 1 : 1;
function cyrb53(str, seed = 0) {
  let h1 = 0xdeadbeef ^ seed,
    h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ h1 >>> 16, 2246822507) ^ Math.imul(h2 ^ h2 >>> 13, 3266489909);
  h2 = Math.imul(h2 ^ h2 >>> 16, 2246822507) ^ Math.imul(h1 ^ h1 >>> 13, 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, "0");
}
function hash28(str) {
  return cyrb53(str, 1) + cyrb53(str, 7);
}
function moveKeyOf(m, i) {
  return m && m.parentA && m.parentB ? `t2:${m.parentA.school}:${m.parentB.school}:${m.parentA.slot}:${m.parentB.slot}` : `t1:${i}`;
}
function artKey(m) {
  return {
    s: m.schoolId,
    a: m.schoolIdA || null,
    b: m.schoolIdB || null,
    t: m.tier || 1,
    f: m.fusionCount || 0,
    r: m.rarity,
    lv: m.level || 0
  };
}
function baseMoveFor(art, i, key) {
  if (key.startsWith("t2:")) {
    const [, a, b, sa, sb] = key.split(":").map(Number);
    const pick = getT2Skills(a, b).find(x => x.parentA.school === a && x.parentB.school === b && x.parentA.slot === sa && x.parentB.slot === sb);
    return pick ? {
      ...pick,
      cd: i === 0 ? 0 : pick.cd
    } : null;
  }
  const sc = SCHOOL_MAP[art.a || art.s];
  return sc && sc.moves[i] ? {
    ...sc.moves[i]
  } : null;
}
function levelMove(base, i, lv, picks, tbl) {
  let m = {
    ...base,
    currentCd: 0,
    skillLv: 0
  };
  for (let L = 1; L <= lv; L++) {
    m = {
      ...m,
      skillLv: L,
      power: +(m.power * 1.08).toFixed(3)
    };
    const opts = tbl?.[i]?.[L];
    if (opts) {
      const p = opts.find(o => o.n === picks?.[L]);
      if (p) m = {
        ...p.f(m),
        br: {
          ...(m.br || {}),
          [L]: p.n
        }
      };
    }
  }
  return m;
}
const MOVE_CMP = ["power", "cd", "aoe", "spdBonus", "bonusCrit", "bonusCritD", "bonusEff", "crDelay", "multiDebuff", "dualAtkBonus", "lifestealBonus", "counterChance", "dmgReduce", "selfHeal", "healPct", "regen", "defShred", "atkDebuff", "provoke", "taunt", "cleanse", "burnDur", "poisonDur", "defIgnore", "crPush", "revive", "detonates", "healOnKill", "eff2", "eff2Chance", "eff3", "eff3Chance", "keepPoison", "debuffMult", "hpScale", "defScale"];
function inferPicks(base, i, lv, tbl, saved) {
  const levels = Object.keys(tbl?.[i] || {}).map(Number).filter(L => L <= lv).sort((a, b) => a - b);
  if (!levels.length) return {};
  let best = null,
    bestD = 1e9;
  const n = levels.length;
  for (let mask = 0; mask < (1 << n) * (n ? 1 : 1); mask++) {
    const picks = {};
    let ok = true;
    levels.forEach((L, j) => {
      const o = tbl[i][L][mask >> j & 1];
      if (!o) ok = false;else picks[L] = o.n;
    });
    if (!ok) continue;
    const m = levelMove(base, i, lv, picks, tbl);
    let d = 0;
    MOVE_CMP.forEach(k => {
      const a = m[k],
        b = saved[k];
      if (a === b) return;
      if (typeof a === "number" || typeof b === "number") d += Math.abs((+a || 0) - (+b || 0)) / Math.max(1, Math.abs(+b || 0));else d += 1;
    });
    if (d < bestD) {
      bestD = d;
      best = picks;
    }
  }
  return best || {};
}
function heroCard(p) {
  const m = p.martial;
  let art = null;
  if (m) {
    const tbl = martialBranches(m);
    art = {
      ...artKey(m),
      plan: m.plan ? {
        order: [...(m.plan.order || [])],
        freq: [...(m.plan.freq || [])]
      } : null,
      mv: (m.moves || []).map((x, i) => {
        if (!x) return null;
        const k = moveKeyOf(x, i);
        const base = baseMoveFor(artKey(m), i, k);
        const lv = Math.max(0, Math.min(15, x.skillLv | 0));
        const br = x.br || (base ? inferPicks(base, i, lv, tbl, x) : {});
        return {
          k,
          lv,
          br
        };
      })
    };
  }
  return {
    v: 1,
    season: PVP_SEASON,
    ...(p.av ? {
      av: p.av
    } : null),
    name: p.heroName || "",
    code: p.heroCode || "",
    elem: p.elemId,
    cl: p.cl || 1,
    ml: p.masteryLv || 0,
    buffs: blessPicks(p.buffs).filter(Boolean).map(n => n.id),
    art,
    eq: (p.equips || []).map(e => e ? {
      sl: e.slot,
      r: e.rarity,
      ms: e.mainStat,
      lv: e.level || 0,
      en: e.enhanced ? 1 : 0,
      set: e.setId || null,
      sub: (e.allSubStats || []).map(s => [s.key, s.val, s.rolls || 0])
    } : null)
  };
}
function cardHash(c) {
  const {
    elem,
    art,
    eq
  } = c;
  const a = art ? {
    ...art,
    plan: undefined
  } : null;
  return hash28(JSON.stringify({
    elem,
    art: a,
    eq
  }));
}
function cardFps(c) {
  return [...(c.eq || []).map(e => e ? hash28(JSON.stringify(e)).slice(0, 12) : "-"), c.art ? hash28(JSON.stringify({
    ...c.art,
    plan: undefined
  })).slice(0, 12) : "-"];
}
const R_LONG = {
  common: "Common",
  uncommon: "Uncommon",
  rare: "Rare",
  epic: "Epic",
  legend: "Legendary",
  mythic: "Mythic"
};
function artFromCard(a) {
  if (!a) return null;
  const sc = SCHOOL_MAP[a.s];
  if (!sc) return null;
  const art = {
    id: uid(),
    type: "martial",
    schoolId: a.s,
    schoolIdA: a.a || undefined,
    schoolIdB: a.b || undefined,
    tier: a.t || 1,
    fusionCount: a.f || 0,
    rarity: RARITIES.includes(a.r) ? a.r : "common",
    level: Math.max(0, a.lv | 0),
    scaleStat: sc.scaleStat,
    desc: sc.desc,
    tags: sc.tags || [],
    color: sc.color,
    cp: 0
  };
  if ((a.t || 1) >= 2 && a.b) {
    const nA = SCHOOL_MAP[a.a || a.s]?.name?.split(" ")[0] || "",
      nB = SCHOOL_MAP[a.b]?.name?.split(" ")[0] || "";
    art.name = (a.a || a.s) === a.b ? `${nA} Mastery` : `${nA}·${nB}`;
  } else art.name = sc.name;
  const own = (a.mv || []).slice(0, 3).map((x, i) => x ? baseMoveFor(a, i, String(x.k || "")) : null),
    tbl = martialBranches({
      ...art,
      moves: own
    });
  art.moves = (a.mv || []).slice(0, 3).map((x, i) => {
    const base = own[i];
    if (!base) return null;
    return {
      ...levelMove(base, i, Math.max(0, Math.min(15, x.lv | 0)), x.br || {}, tbl),
      id: uid()
    };
  });
  if (art.moves.some(x => !x)) return null;
  art.baseMoves = art.moves.map(m => ({
    ...m
  }));
  if (a.plan) art.plan = {
    order: (a.plan.order || []).filter(i => i >= 0 && i < 3),
    freq: (a.plan.freq || []).slice(0, 3)
  };
  return art;
}
function heroFromCard(c) {
  if (!c || !ELEM_MAP[c.elem]) return null;
  const equips = (c.eq || []).slice(0, 6).map(e => {
    if (!e || !SLOT_MAIN[e.sl]) return null;
    const sd = EQUIP_SLOTS.find(x => x.id === e.sl);
    return {
      id: uid(),
      type: "equip",
      slot: e.sl,
      slotName: sd?.name,
      rarity: e.r,
      icon: SLOT_ICON[e.sl],
      displayName: `${R_LONG[e.r] || ""} ${sd?.name || ""}`.trim(),
      mainStat: e.ms,
      mainVal: 0,
      allSubStats: (e.sub || []).slice(0, 4).map(([k, v, r]) => ({
        key: k,
        val: +v || 0,
        rolls: r | 0
      })),
      level: Math.max(0, Math.min(15, e.lv | 0)),
      cp: R_CP[e.r] || 1,
      setId: e.set || undefined,
      enhanced: !!e.en,
      locked: false
    };
  });
  while (equips.length < 6) equips.push(null);
  const martial = artFromCard(c.art);
  const buffs = blessProblem(c.buffs || [], c.cl) ? [] : (c.buffs || []).map(id => ({
    id
  }));
  return {
    charId: "card",
    heroName: String(c.name || "").slice(0, 40),
    heroCode: String(c.code || "").slice(0, 4),
    elemId: c.elem,
    elem: ELEM_MAP[c.elem],
    cl: Math.max(1, Math.min(MAX_CHAR_LV, c.cl | 0)),
    masteryLv: Math.max(0, Math.min(MAX_MASTERY, c.ml | 0)),
    buffs,
    equips,
    martial,
    factionLevels: {},
    achievements: {},
    pills: [],
    inventory: []
  };
}
function heroView(P, prev) {
  const m = P.mastery || getMasteryBonuses(P.elemId, P.masteryLv || 0);
  const cs = combatStats(P.equips, P.buffs, m);
  const mp = martialPassives(P.martial);
  const pfx = P.pfx || {};
  const cl = P.cl || 1;
  return {
    ...(prev || {}),
    id: prev?.id || "hero",
    hero: true,
    name: P.heroName || "Hero",
    defId: "hero",
    elemId: P.elemId,
    isBoss: false,
    isElite: false,
    skills: [],
    hp: P.hp,
    maxHp: P.maxHp,
    atk: calcAtk(P.equips, 1, cl, P.buffs, m),
    def: calcDef(P.equips, cl, P.buffs, m) + ((P.defBuff || 0) > 0 ? P.defBuffAmt || 0 : 0),
    spd: Math.floor(playerSpdOf(P.equips, P.buffs, m, P.martial) * (P.spdVar || 1)),
    res: calcEffRes(P.equips, P.buffs, m),
    shield: P.shield || 0,
    dr: Math.min(50, cs.dmgReduce + mp.dmgReduce),
    dodgeP: cs.dodge,
    dg: typeof P.dodge === "number" ? P.dodge : P.dodge ? 1 : 0,
    refl: cs.reflect || 0,
    lowGuard: cs.lowGuard,
    nthHit: cs.nthHit,
    hitN: pfx.hitN || 0,
    crHit: cs.crHit,
    fort: (pfx.fortify || 0) > 0,
    reflAct: !!P.reflectActive,
    reflPct: P.reflectPct || 28,
    ctr: clamp(cs.counter + mp.counterChance, 0, 100),
    stunned: !!pfx.stun,
    cT: 0,
    cHit: 0,
    cOn: (P.clone?.hp || 0) > 0,
    afterimageStacks: pfx.aiS || 0,
    afterimageDur: pfx.aiD || 0,
    ...(pfx.v || {}),
    dotTurns: pfx.burnTurns || 0,
    poisonStacks: pfx.poisonStacks || 0,
    poisonDur: pfx.poisonDur || 0,
    dotDmg: Math.max(pfx.burnTurns > 0 ? pfx.burnDmg || 0 : 0, pfx.poisonStacks > 0 ? pfx.poisonDmg || 0 : 0),
    spdDown: pfx.spdDown || 0,
    atkDown: pfx.atkDown || 0,
    healBlock: pfx.healBlock || 0
  };
}
const HERO_DEB = ["defDown", "defDownTurns", "defBreakTurns", "shred"];
function cloneTakes(c, d) {
  d = Math.max(1, Math.floor(d * (1 - (c.dmgReduce || 0) / 100)));
  if (c.immortality && d >= c.hp) return {
    ...c,
    hp: Math.max(1, Math.floor(c.maxHp * (c.immortalHealPct || 0) / 100)),
    immortality: false
  };
  return d >= c.hp ? null : {
    ...c,
    hp: c.hp - d
  };
}
function mergeView(P, v, before) {
  const pfx = {
    ...(P.pfx || {})
  };
  if (v.stunned) pfx.stun = true;
  if (v.hitN) pfx.hitN = v.hitN;
  pfx.aiS = v.afterimageStacks || 0;
  pfx.aiD = v.afterimageDur || 0;
  pfx.v = {};
  HERO_DEB.forEach(k => {
    if (v[k]) pfx.v[k] = v[k];
  });
  if ((v.dotTurns || 0) > (before.dotTurns || 0) || v.dotDmg > (before.dotDmg || 0) && v.dotTurns > 0) {
    pfx.burnTurns = v.dotTurns;
    pfx.burnDmg = Math.max(pfx.burnDmg || 0, v.dotDmg || 0);
  }
  if ((v.poisonStacks || 0) !== (before.poisonStacks || 0) || (v.poisonDur || 0) > (before.poisonDur || 0)) {
    pfx.poisonStacks = v.poisonStacks || 0;
    pfx.poisonDur = v.poisonDur || 0;
    pfx.poisonDmg = Math.max(pfx.poisonDmg || 0, v.dotDmg || 0);
  }
  ["spdDown", "atkDown", "healBlock"].forEach(k => {
    if ((v[k] || 0) > (before[k] || 0)) pfx[k] = v[k];
  });
  return {
    ...P,
    ...(v.cT > 0 && P.clone ? {
      clone: cloneTakes(P.clone, v.cT)
    } : null),
    hp: v.hp,
    shield: v.shield || 0,
    pfx,
    dodge: v.dg,
    reflectActive: !!v.reflAct,
    _crShift: (v.cr || 0) - (before.cr || 0)
  };
}
function pvpStartCR(a, b) {
  const f = Math.max(1, a, b);
  return [Math.floor(60 * a / f), Math.floor(60 * b / f)];
}
function newDuel(player, card, opt = {}) {
  const g0 = heroFromCard(card);
  if (!g0 || !g0.martial) return null;
  const seed = opt.seed >>> 0 || 1;
  seedBattle(seed);
  const atk = opt.atk || heroCard(player),
    a0 = heroFromCard(atk);
  if (!a0) return null;
  const hk = duelHp(a0.cl, g0.cl);
  const prep = P0 => {
    const P = {
      ...P0,
      hk,
      buffs: P0.buffs || []
    };
    const m = getMasteryBonuses(P.elemId, P.masteryLv || 0);
    const buffs = P.buffs;
    const maxHp = calcMaxHp(P.equips, 1, P.cl || 1, buffs, m) * hk;
    const cs = combatStats(P.equips, buffs, m);
    return {
      ...P,
      buffs,
      mastery: m,
      maxHp,
      hp: maxHp,
      shield: cs.shieldPct ? Math.floor(maxHp * cs.shieldPct / 100) : 0,
      pfx: makePfx(cs),
      defBuff: 0,
      defBuffAmt: 0,
      reflectActive: false,
      dodge: 0,
      clone: null,
      martial: P.martial ? {
        ...P.martial,
        moves: P.martial.moves.map(x => x && {
          ...x,
          currentCd: 0
        })
      } : P.martial
    };
  };
  const {
    elemId,
    elem,
    cl,
    masteryLv,
    equips,
    martial,
    buffs
  } = a0;
  const me = prep({
    ...player,
    elemId,
    elem,
    cl,
    masteryLv,
    equips,
    martial,
    buffs
  });
  const gh = prep(g0);
  const pSpd = playerSpdOf(me.equips, me.buffs, me.mastery, me.martial),
    gSpd = playerSpdOf(gh.equips, gh.buffs, gh.mastery, gh.martial);
  const va = 1 + combatInt(0, 50) / 1000,
    vb = 1 + combatInt(0, 50) / 1000,
    aSpd = Math.floor(pSpd * va);
  gh.spdVar = vb;
  const [pc, gc] = pvpStartCR(aSpd, Math.floor(gSpd * vb));
  {
    const cs = combatStats(gh.equips, gh.buffs, gh.mastery);
    gh.dodge = cs.dodgeFirst || 0;
    gh.pfx = {
      ...gh.pfx,
      begun: 1
    };
  }
  const gv = {
    ...heroView(gh),
    id: "ghost",
    cr: gc,
    name: `${gh.heroName} #${gh.heroCode}`
  };
  const run = {
    ...me,
    mode: "pvp",
    stage: 1,
    wave: 1,
    tw: 1,
    enemies: [gv],
    ghost: {
      ...gh,
      _playerTurns: 0
    },
    pCR: pc,
    phase: "combat",
    pendingLoot: [],
    mergeA: null,
    mergeB: null,
    selMergeSlot: null,
    targetIdx: 0,
    maxShield: me.shield,
    combatSeq: 0,
    _roundNum: 0,
    _lastActor: null,
    _adjustedPSpd: aSpd,
    autoMode: false,
    autoSpeed: 1,
    pvp: {
      card,
      atk,
      seed,
      ...(opt.two ? {
        two: 1,
        turn: null,
        cmd: null
      } : null),
      did: opt.did || null,
      acts: "",
      defHash: opt.hid || null,
      season: PVP_SEASON,
      startCR: [pc, gc],
      t0: opt.now || 0,
      first: null
    },
    log: [{
      id: uid(),
      msg: `⚔ Duel with ${gh.heroName} #${gh.heroCode} — HP ×${hk}`,
      cls: "sys"
    }],
    ...freshCounts([]),
    _duelHp: [],
    reports: []
  };
  return resolveEnemyPhase(run);
}
function ghostView(state, cur, gv) {
  let g = {
    ...state.ghost
  };
  g = mergeView(g, gv, heroView(g));
  g.pfx = {
    ...g.pfx,
    stun: false,
    burnTurns: gv.dotTurns || 0,
    poisonStacks: gv.poisonStacks || 0,
    poisonDur: gv.poisonDur || 0,
    spdDown: gv.spdDown || 0,
    atkDown: gv.atkDown || 0,
    healBlock: gv.healBlock || 0
  };
  if (g.clone) {
    const tl = (g.clone.turnsLeft || 0) - 1;
    g = {
      ...g,
      clone: tl > 0 && g.clone.hp > 0 && (g._playerTurns || 0) > 0 ? {
        ...g.clone,
        turnsLeft: tl
      } : null
    };
  }
  if ((cur.pfx?.aiD || 0) > 0) {
    const n = cur.pfx.aiD - 1;
    cur = {
      ...cur,
      pfx: {
        ...cur.pfx,
        aiD: n,
        aiS: n > 0 ? cur.pfx.aiS : 0
      }
    };
  }
  if (g.martial) g = {
    ...g,
    martial: {
      ...g.martial,
      moves: g.martial.moves.map(m => m && {
        ...m,
        currentCd: Math.max(0, (m.currentCd || 0) - 1)
      })
    }
  };
  if ((g.defBuff || 0) > 0) g.defBuff--;
  const gcs = combatStats(g.equips, g.buffs, g.mastery);
  const regen = gcs.hpRegen + ((g.pfx?.regenTurns || 0) > 0 ? g.pfx.regenPct || 0 : 0);
  if (regen > 0 && g.hp < g.maxHp && !((g.pfx?.healBlock || 0) > 0)) {
    const h = Math.min(g.maxHp - g.hp, Math.floor(g.maxHp * regen / 100 * (1 + gcs.healPow / 100)));
    g.hp += h;
    fxAdd(false, "regen", h);
  }
  if (gcs.lowHeal > 0 && !g.pfx?.lowHealed && g.hp < g.maxHp * .5) {
    const h = (g.pfx?.healBlock || 0) > 0 ? 0 : Math.min(g.maxHp - g.hp, Math.floor(g.maxHp * gcs.lowHeal / 100 * (1 + gcs.healPow / 100)));
    g.pfx = {
      ...g.pfx,
      lowHealed: 1
    };
    if (h > 0) {
      g.hp += h;
      fxAdd(false, "regen", h);
    }
  }
  if (g.pfx) g.pfx = {
    ...g.pfx,
    regenTurns: Math.max(0, (g.pfx.regenTurns || 0) - 1),
    fortify: Math.max(0, (g.pfx.fortify || 0) - 1),
    atkUp: Math.max(0, (g.pfx.atkUp || 0) - 1)
  };
  const before = heroView(cur),
    pv = {
      ...before,
      id: "you"
    };
  const M = {
    ...g,
    mode: "pvp",
    _mirror: true,
    _defender: cur,
    stage: 1,
    enemies: [pv],
    targetIdx: 0,
    log: [],
    phase: "combat",
    pCR: 100,
    combatSeq: (state.combatSeq || 0) * 31 + 977 + (g._playerTurns || 0),
    _pvpTurn: Math.max(state._playerTurns || 0, g._playerTurns || 0)
  };
  return {
    M,
    cur,
    before,
    pv,
    g
  };
}
function ghostAct(state, cur0, gv) {
  const {
    M,
    cur,
    before,
    pv,
    g
  } = ghostView(state, cur0, gv);
  const ac = state.pvp?.cmd || autoChoose(M);
  _fxFlip = true;
  const r = _executeSkill({
    ...M,
    targetIdx: 0
  }, ac.mi);
  _fxFlip = false;
  _fxSkill = null;
  const v2 = r.enemies[0];
  const mv = g.martial?.moves?.[ac.mi];
  const nextCur = mergeView(cur, v2, pv);
  const ng = {
    ...r,
    _mirror: undefined,
    _defender: undefined,
    enemies: undefined,
    log: undefined,
    _playerTurns: (g._playerTurns || 0) + 1
  };
  const nv = {
    ...heroView(ng, gv),
    name: gv.name,
    cr: Math.max(0, r.pCR || 0)
  };
  return {
    cur: nextCur,
    ghost: ng,
    gv: nv,
    log: r.log || [],
    name: mv?.name || "Attack",
    dealt: Math.max(0, before.hp + before.shield - (v2.hp + (v2.shield || 0)))
  };
}
function duelOver(s, win, why) {
  const g = s.ghost || {};
  const pp = s.hp / Math.max(1, s.maxHp),
    gp = (s.enemies[0]?.hp || 0) / Math.max(1, s.enemies[0]?.maxHp || 1);
  return {
    ...s,
    phase: "pvp_end",
    autoMode: false,
    pvpResult: {
      win: !!win,
      why,
      turns: s._playerTurns || 0,
      gTurns: g._playerTurns || 0,
      hpA: +pp.toFixed(3),
      hpD: +gp.toFixed(3),
      first: s.pvp?.first || null
    },
    log: [...s.log.slice(-60), {
      id: uid(),
      msg: win ? `🏆 Victory — ${why}` : `✖ Defeat — ${why}`,
      cls: "merge"
    }]
  };
}
function ghostRevive(s) {
  const gv = s.enemies[0],
    g = s.ghost;
  if (!gv || !g || gv.hp > 0) return s;
  const cs = combatStats(g.equips, g.buffs, g.mastery);
  let hp = 0,
    mark = {},
    name = "";
  if (cs.undying > 0 && !g._undy) {
    hp = Math.max(1, Math.floor(g.maxHp * cs.undying / 100));
    mark = {
      _undy: 1
    };
    name = "Undying";
  } else if (martialPassives(g.martial).revive && !g._reb) {
    hp = Math.floor(g.maxHp * REVIVE_HP);
    mark = {
      _reb: 1
    };
    name = "Rebirth";
  }
  if (!hp) return s;
  return {
    ...s,
    ghost: {
      ...g,
      ...mark,
      hp
    },
    enemies: [{
      ...gv,
      hp
    }],
    log: [...s.log.slice(-60), {
      id: uid(),
      msg: `🔥 ${gv.name}: ${name}! ${hp} HP`,
      cls: "boss"
    }]
  };
}
function pvpCheckEnd(s0) {
  if (s0.mode !== "pvp" || s0.phase !== "combat") return s0;
  const s = ghostRevive(s0);
  const gv = s.enemies[0];
  if (!gv || gv.hp <= 0) return duelOver(s, true, "the ghost falls");
  if (s.hp <= 0) return duelOver(s, false, "you fall");
  const mt = PVP_RULES.maxTurns;
  if ((s._playerTurns || 0) >= mt && (s.ghost?._playerTurns || 0) >= mt) {
    const pp = s.hp / s.maxHp,
      gp = gv.hp / gv.maxHp;
    return duelOver(s, pp > gp, pp > gp ? "more HP left at the turn limit" : "turn limit: the defender keeps the tie");
  }
  return s;
}
function pvpPower(p) {
  return p ? powerOf(p) : 0;
}
function replayDuel({
  atk,
  def,
  seed,
  acts
}) {
  if (typeof acts !== "string" || !/^[0-2]{0,2000}$/.test(acts)) return {
    error: "acts"
  };
  let s = newDuel({}, def, {
    atk,
    seed
  });
  if (!s) return {
    error: "card"
  };
  for (let i = 0; i < acts.length; i++) {
    if (s.phase !== "combat") return {
      error: "extra"
    };
    const r = executeSkill(s, +acts[i]);
    if (r === s) return {
      error: "skill",
      at: i
    };
    s = r;
  }
  return s.phase === "pvp_end" ? {
    ok: true,
    res: s.pvpResult,
    fx: s._fx
  } : {
    error: "unfinished"
  };
}
const matchTurn = s => s && s.phase === "combat" ? s.pvp.turn || "a" : null;
const openMatch = (a, b, dice) => {
  const s = newDuel({}, b, {
    atk: a,
    seed: dice,
    two: 1
  });
  return s && {
    ...s,
    pvp: {
      ...s.pvp,
      orders: []
    }
  };
};
const matchSeen = (s, by) => by === "b" ? ghostView(s, s, s.enemies[0]).M : s;
const canUse = (v, mi) => {
  const m = v.martial?.moves ? v.martial.moves[mi] : mi === 0 ? DEFAULT_S1 : null;
  return !!m && !((m.currentCd || 0) > 0) && !(m.type === "phantom_s2" && !(v.clone?.hp > 0));
};
const matchCan = (s, by) => {
  if (matchTurn(s) !== by) return [];
  const v = matchSeen(s, by);
  return [0, 1, 2].filter(mi => canUse(v, mi));
};
const matchAuto = s => autoChoose(matchSeen(s, matchTurn(s))).mi;
function matchAct(s, by, mi, dice) {
  if (matchTurn(s) !== by || !matchCan(s, by).includes(mi) || !whole(dice, 1, 4294967295)) return null;
  const x = {
      ...s,
      _fx: null,
      pvp: {
        ...s.pvp,
        seed: dice,
        orders: [...s.pvp.orders, by + mi]
      }
    },
    r = by === "a" ? executeSkill(x, mi) : resolveEnemyPhase({
      ...x,
      pvp: {
        ...x.pvp,
        cmd: {
          mi
        },
        first: x.pvp.first || "def"
      }
    });
  return r === x ? null : r;
}
const matchMark = s => hash28(JSON.stringify([s.phase, s.pvp.turn, s.hp, s.shield, Math.round(s.pCR * 1e6), s.pfx, s.clone, s._playerTurns || 0, (s.martial?.moves || []).map(m => m?.currentCd || 0), s.enemies.map(e => [e.hp, e.shield || 0, Math.round((e.cr || 0) * 1e6)]), s.ghost.pfx, s.ghost._playerTurns || 0, (s.ghost.martial?.moves || []).map(m => m?.currentCd || 0)])).slice(0, 12);
function replayMatch({
  a,
  b,
  dice,
  orders
}) {
  if (!Array.isArray(orders) || orders.length > 500 || !Array.isArray(dice) || dice.length !== orders.length + 1) return {
    error: "form"
  };
  let s = openMatch(a, b, dice[0]);
  if (!s) return {
    error: "card"
  };
  for (let i = 0; i < orders.length; i++) {
    const m = /^([ab])([0-2])$/.exec(String(orders[i]));
    s = m && matchAct(s, m[1], +m[2], dice[i + 1]);
    if (!s) return {
      error: "order",
      at: i
    };
  }
  return {
    ok: true,
    over: s.phase !== "combat",
    res: s.pvpResult || null,
    mark: matchMark(s),
    s
  };
}
const seasonSkill = e => SEASON_ORDER[(e.turnN || 0) % SEASON_ORDER.length];
function seasonBoss() {
  return {
    id: "season",
    defId: SEASON.boss,
    name: SEASON.name,
    color: "#7a5fc0",
    elemId: "void",
    isBoss: true,
    season: true,
    hp: SEASON.hp,
    maxHp: SEASON.hp,
    atk: SEASON.atk,
    spd: SEASON.spd,
    def: SEASON.def,
    skills: SEASON_SKILLS,
    skillCds: SEASON_SKILLS.map(() => 0),
    cr: 0,
    dotTurns: 0,
    dotDmg: 0,
    poisonStacks: 0,
    poisonDur: 0,
    stunned: false,
    enraged: false,
    spdDown: 0,
    shield: 0,
    maxShield: 0,
    defBreakTurns: 0,
    turnN: 0,
    rise: 1,
    held: {}
  };
}
function newSeason(player, opt = {}) {
  const seed = opt.seed >>> 0 || 1;
  seedBattle(seed);
  const card = opt.card || heroCard(player),
    P = heroFromCard(card);
  if (!P || !P.martial) return null;
  const {
      elemId,
      elem,
      cl,
      masteryLv,
      equips,
      martial,
      buffs
    } = P,
    m = getMasteryBonuses(P.elemId, P.masteryLv || 0),
    maxHp = calcMaxHp(P.equips, 1, P.cl, P.buffs, m),
    cs = combatStats(P.equips, P.buffs, m),
    sh = cs.shieldPct ? Math.floor(maxHp * cs.shieldPct / 100) : 0;
  const pSpd = playerSpdOf(P.equips, P.buffs, m, P.martial),
    b = seasonBoss(),
    c = initCR(pSpd, [b]);
  return resolveEnemyPhase({
    ...player,
    elemId,
    elem,
    cl,
    masteryLv,
    equips,
    martial,
    buffs,
    mastery: m,
    mode: "season",
    stage: 1,
    wave: 1,
    tw: 1,
    hp: maxHp,
    maxHp,
    shield: sh,
    maxShield: sh,
    pfx: makePfx(cs),
    enemies: c.enemies,
    pCR: c.pCR,
    phase: "combat",
    defBuff: 0,
    defBuffAmt: 0,
    reflectActive: false,
    dodge: 0,
    clone: null,
    targetIdx: 0,
    pendingLoot: [],
    mergeA: null,
    mergeB: null,
    selMergeSlot: null,
    combatSeq: 0,
    _roundNum: 0,
    _lastActor: null,
    _adjustedPSpd: pSpd,
    _undyingStage: null,
    _reviveStage: null,
    martial: {
      ...P.martial,
      moves: P.martial.moves.map(x => x && {
        ...x,
        currentCd: 0
      })
    },
    autoMode: false,
    autoSpeed: 1,
    reports: [],
    sea: {
      card,
      seed,
      sid: opt.sid || null,
      ...(opt.max > SEASON.maxActs ? {
        max: opt.max
      } : null),
      acts: ""
    },
    log: [{
      id: uid(),
      msg: `✦ ${SEASON.name} cannot fall. Deal as much damage as you can`,
      cls: "sys"
    }],
    ...freshCounts(c.enemies)
  });
}
const seasonDmg = s => {
  const e = s.enemies && s.enemies[0];
  return e ? e.maxHp - e.hp : 0;
};
function seasonOver(s) {
  return {
    ...s,
    phase: "season_end",
    autoMode: false,
    seaResult: {
      dmg: seasonDmg(s),
      turns: s._playerTurns || 0
    }
  };
}
function seasonStep(s) {
  return s.phase === "dead" || s.phase === "combat" && s.sea.acts.length >= (s.sea.max || SEASON.maxActs) ? seasonOver(s) : s;
}
const SEASON_ACTS = {
  test: a => typeof a === "string" && a.length <= SEASON.maxActs && /^[0-2]*$/.test(a)
};
function seasonOpen({
  card,
  seed
}) {
  const s = newSeason({}, {
    card,
    seed
  });
  return s ? {
    s: seasonStep(s),
    at: 0
  } : {
    why: "card"
  };
}
function seasonPart(o, acts, n = 1 / 0) {
  let {
    s,
    at
  } = o;
  const z = Math.min(acts.length, at + n);
  if (at && s.sea.acts.length !== at) s = {
    ...s,
    sea: {
      ...s.sea,
      acts: acts.slice(0, at)
    }
  };
  for (; at < z; at++) {
    if (s.phase !== "combat") return {
      done: 1,
      error: "extra"
    };
    const r = executeSkill(s, +acts[at]);
    if (r === s) return {
      done: 1,
      error: "skill",
      at
    };
    s = r;
  }
  if (at === acts.length && s.phase === "combat" && s.enemies[0].turnN >= SEASON.pastTurns) s = seasonOver(s);
  return at < acts.length ? {
    s,
    at
  } : s.phase === "season_end" ? {
    done: 1,
    ok: true,
    res: s.seaResult
  } : {
    done: 1,
    error: "unfinished"
  };
}
const seasonCut = a => String(a || "").slice(0, SEASON.maxActs);
const seasonPack = o => JSON.stringify({
  s: {
    ...o.s,
    log: [],
    reports: [],
    sea: {
      ...o.s.sea,
      acts: ""
    }
  },
  at: o.at
});
function replaySeason({
  card,
  seed,
  acts
}) {
  if (typeof acts !== "string" || !SEASON_ACTS.test(acts)) return {
    error: "acts"
  };
  const o = seasonOpen({
    card,
    seed
  });
  if (!o.s) return {
    error: "card"
  };
  const {
    ok,
    res,
    error,
    at
  } = seasonPart(o, acts);
  return ok ? {
    ok,
    res
  } : at == null ? {
    error
  } : {
    error,
    at
  };
}
const whole = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const gearRolls = (r, lv) => RARITY_CONFIG[r].milestones.filter(L => L <= lv && !(r === "epic" && L === 12)).length;
function gearProblem(e) {
  const cfg = RARITY_CONFIG[e.rarity];
  if (!cfg) return "rarity";
  if (!SLOT_MAIN[e.slot]) return "slot";
  if (!SLOT_MAIN[e.slot].includes(e.mainStat)) return "main";
  const lv = e.level || 0;
  if (!whole(lv, 0, cfg.maxLv)) return "level";
  if (e.enhanced && lv < 15) return "enhanced";
  if (e.setId != null && !(SET_MAP[e.setId] && e.setId !== "vitality")) return "set";
  const L = e.allSubStats,
    rf = e.reforgedSub;
  if (!Array.isArray(L) || L.length !== (e.rarity === "epic" ? 4 : cfg.subCount)) return "lines";
  if (rf != null && (lv < 15 || !whole(rf, 0, L.length - 1))) return "reforge";
  const keys = new Set([e.mainStat]);
  let rolls = 0;
  for (const [i, x] of L.entries()) {
    if (!x || !STAT_INCREASE[x.key] || keys.has(x.key)) return "lines";
    keys.add(x.key);
    if (!SLOT_SUBS[e.slot].includes(x.key) && rf !== i) return "lines";
    const n = x.rolls || 0;
    if (!whole(n, 0, 5)) return "rolls";
    rolls += n;
    const [lo, hi] = lineRange(e.rarity, x.key, n);
    if (typeof x.val !== "number" || !(x.val >= lo && x.val <= hi)) return "value:" + x.key;
  }
  return rolls === gearRolls(e.rarity, lv) ? null : "rolls";
}
function cardDoubt(c) {
  for (const e of c && c.eq || []) {
    if (!e) continue;
    const L = (e.sub || []).map(([key, val, rolls]) => ({
        key,
        val,
        rolls
      })),
      odd = L.findIndex(x => !(SLOT_SUBS[e.sl] || []).includes(x.key));
    const w = gearProblem({
      slot: e.sl,
      rarity: e.r,
      mainStat: e.ms,
      level: e.lv,
      enhanced: !!e.en,
      setId: e.set,
      allSubStats: L,
      reforgedSub: odd < 0 ? null : odd
    });
    if (w) return `${e.sl} ${w}`;
  }
  return null;
}
function cardForged(c) {
  if (!c || typeof c !== "object") return null;
  if (c.cl > MAX_CHAR_LV) return "level";
  if (c.ml > MAX_MASTERY) return "proficiency";
  for (const e of Array.isArray(c.eq) ? c.eq : []) {
    if (!e) continue;
    if (e.lv > 15) return `${e.sl} level`;
    const L = Array.isArray(e.sub) ? e.sub : [];
    if (L.length > 4) return `${e.sl} lines`;
    for (const x of L) {
      const k = x && x[0],
        v = x && x[1];
      if (typeof v === "number" && v > (STAT_INCREASE[k] ? lineRange("mythic", k, 5)[1] : 100) * 1.5) return `${e.sl} ${k}`;
    }
  }
  return null;
}
function progressDoubt(p) {
  const n = v => typeof v === "number" && isFinite(v) && v >= 0;
  if (!p || ![p.k, p.s].every(n)) return null;
  const b = n(p.b) ? p.b : 0;
  return progressNeed(p) > p.k || p.s > p.k || b - 1 > p.s ? "progress" : null;
}
function progressNeed(p) {
  const n = v => typeof v === "number" && isFinite(v) && v >= 0,
    b = n(p.b) ? p.b : 0;
  let e = p.cl >= MAX_CHAR_LV ? 0 : n(p.exp) ? p.exp : 0,
    m = 0;
  for (let i = 1; i < Math.min(p.cl, MAX_CHAR_LV); i++) if (i % 10) e += EXP_FOR(i);
  const own = Math.max(0, Math.min(MAX_MASTERY, p.ml | 0)),
    fl = Object.values(p.fl || {}).filter(v => v > 0).map(v => Math.min(v, MAX_MASTERY));
  if (!fl.some(v => v >= own)) fl.push(own);
  fl.forEach(v => {
    for (let i = 0; i < v; i++) m += MASTERY_EXP_FOR(i);
  });
  const most = Math.max(126, Math.floor((25 + 8 * b) * MODES.endless.expMult));
  return Math.ceil(Math.max(e / most, m / (8 + 3 * Math.max(10, b))));
}
function spentDoubt(c, src, w) {
  const L = Array.isArray(src) ? src : [];
  let dust = 0,
    en = 0,
    rf = 0,
    book = 0;
  (c.eq || []).forEach((e, i) => {
    if (!e) return;
    for (let l = 1; l <= (e.lv || 0); l++) dust += DUST_COST[l] || 0;
    if (e.en) en += enhanceCost({
      rarity: e.r
    });
    rf += L[i] && L[i].r > 0 ? L[i].r : 0;
  });
  ((c.art || {}).mv || []).forEach(m => {
    book += m && m.lv || 0;
  });
  return dust > 15 * w + 800 || book > 3.5 * w + 240 || rf > 1.5 * w + 120 || en > 1.5 * w + 120 ? "materials" : null;
}
function trueArt(a) {
  try {
    const sc = SCHOOL_MAP[a.schoolId],
      t2 = (a.tier || 1) >= 2,
      A = SCHOOL_MAP[a.schoolIdA || a.schoolId],
      B = SCHOOL_MAP[a.schoolIdB];
    if (!sc || !RARITIES.includes(a.rarity) || ![1, 2].includes(a.tier || 1) || !Array.isArray(a.moves) || a.moves.length !== 3 || t2 && (!A || !B || A.id !== sc.id)) return null;
    const key = artKey(a),
      own = a.moves.map((m, i) => {
        const k = moveKeyOf(m, i);
        if (k.startsWith("t2:")) {
          const [, x, y] = k.split(":").map(Number);
          if (!t2 || MARTIAL_SCHOOLS[x] !== A || MARTIAL_SCHOOLS[y] !== B || m.parentA.slot !== i) return null;
        }
        return baseMoveFor(key, i, k);
      });
    if (own.some(m => !m)) return null;
    const tb = martialBranches({
      ...a,
      moves: own
    });
    const moves = own.map((b, i) => {
      const m = a.moves[i],
        lv = m.skillLv || 0,
        br = m.br || {};
      if (!whole(lv, 0, 15) || Object.keys(br).some(L => +L > lv || !tb?.[i]?.[L]?.some(o => o.n === br[L]))) throw 0;
      return {
        ...levelMove(b, i, lv, br, tb),
        id: m.id || uid(),
        currentCd: 0
      };
    });
    return {
      ...a,
      scaleStat: sc.scaleStat,
      desc: sc.desc,
      tags: sc.tags || [],
      moves,
      baseMoves: own.map((m, i) => ({
        ...m,
        currentCd: 0,
        skillLv: 0,
        id: a.baseMoves?.[i]?.id || m.id
      }))
    };
  } catch (e) {
    return null;
  }
}
const sameSkills = (a, b) => a.moves.every((m, i) => MOVE_CMP.every(k => {
  const x = m[k],
    y = b.moves[i][k];
  return typeof x === "number" || typeof y === "number" ? Math.abs((+x || 0) - (+y || 0)) < .02 : JSON.stringify(x ?? null) === JSON.stringify(y ?? null) || !x && !y;
}));
const SPECIALS = ["skillbook", "enhance_stone", "reforge_stone", "reset_pill", "pill"];
function saveProblems(raw) {
  const out = [],
    add = (what, why) => out.push(`${what} ${why}`),
    n0 = v => v == null || whole(v, 0, 1e9);
  const cl = raw.cl ?? 1,
    ml = raw.masteryLv ?? 0;
  if (!whole(cl, 1, MAX_CHAR_LV)) add("hero", "level");else if (blessProblem((raw.buffs || []).map(b => b && b.id), cl)) add("hero", "blessings");
  if (!whole(ml, 0, MAX_MASTERY) || Object.values(raw.factionLevels || {}).some(v => !whole(v, -MAX_MASTERY, MAX_MASTERY))) add("hero", "proficiency");
  if ([raw.exp, raw.masteryExp].some(v => v != null && !(typeof v === "number" && v >= 0 && v < 1e9))) add("hero", "exp");
  ["essence", "resetPills"].forEach(k => n0(raw[k]) || add("bag", "amount"));
  Object.entries(raw.dustStore || {}).forEach(([k, v]) => n0(v) || add("bag", "amount"));
  const ac = raw.achievements || {};
  if (Object.values(ac).some(v => !n0(v)) || (ac.endlessBest || 0) > 1e5 || raw.endlessAt != null && !whole(raw.endlessAt, 1, (ac.endlessBest || 0) + 1)) add("hero", "progress");
  if (progressDoubt({
    cl,
    ml,
    exp: raw.exp,
    fl: raw.factionLevels,
    k: ac.kills,
    s: ac.stages,
    b: ac.endlessBest
  })) add("hero", "progress");
  if (Object.entries(raw.huntClears || {}).some(([k, v]) => !HUNT_GROUPS.some(g => g.id === k) || !whole(v, -1, 3))) add("hero", "progress");
  (raw.pills || []).forEach((x, i) => x && whole(x.rank, 0, 8) || add("bag", "unknown"));
  const eq = raw.equips || [],
    inv = raw.inventory || [];
  if (!Array.isArray(eq) || eq.length > 6 || !Array.isArray(inv) || inv.length > 5000) {
    add("file", "shape");
    return out;
  }
  const twins = new Map(),
    gear = (e, on, at) => {
      let w = null;
      try {
        w = on && EQUIP_SLOTS[at[1]]?.id !== e.slot ? "slot" : gearProblem(e);
      } catch (x) {
        w = "lines";
      }
      if (w) {
        add("gear", w);
        return;
      }
      if (gearRolls(e.rarity, e.level || 0) >= 3) {
        const k = [e.slot, e.rarity, e.mainStat, e.setId, ...e.allSubStats.map(s => `${s.key}:${s.val}:${s.rolls || 0}`)].join("|");
        if (twins.has(k)) add("gear", "twin");
        twins.set(k, 1);
      }
    };
  const art = a => {
    const t = trueArt(a);
    if (!t) add("art", "made");else if (!sameSkills(a, t)) add("art", "numbers");
  };
  eq.forEach((e, i) => e && gear(e, true, ["equips", i]));
  if (raw.martial) art(raw.martial);
  inv.forEach((it, i) => {
    const at = ["inventory", i];
    if (!it || typeof it !== "object") {
      add("bag", "unknown");
      return;
    }
    if (it.type === "equip") gear(it, false, at);else if (it.type === "martial") art(it);else if (!SPECIALS.includes(it.subtype) || it.subtype === "skillbook" && !whole(it.tier, 1, 3)) add("bag", "unknown");else if (it.count != null && !whole(it.count, 1, 1e6)) add("bag", "amount");
  });
  return out;
}
function saveForged(p) {
  const e = [...(p.equips || []), ...(p.inventory || []).filter(x => x && x.type === "equip")].filter(Boolean).map(x => ({
    sl: x.slot,
    r: x.rarity,
    lv: x.level || 0,
    sub: (x.allSubStats || []).map(y => [y.key, y.val, y.rolls || 0])
  }));
  return cardForged({
    cl: p.cl,
    ml: p.masteryLv,
    eq: e
  });
}
let _drop = null;
function withDice(seed, fn) {
  const g = _globalRng;
  _globalRng = createRNG(seed >>> 0);
  try {
    return fn();
  } finally {
    _globalRng = g;
  }
}
function withDrop(seed, fn) {
  const d = _drop;
  _drop = {
    seed: seed >>> 0,
    j: 0
  };
  try {
    return withDice(seed, fn);
  } finally {
    _drop = d;
  }
}
const seedOf = (...a) => parseInt(cyrb53(a.join(":"), 11).slice(-8), 16) >>> 0;
const diceOf = (q, what) => createRNG(seedOf(q, what));
const battleKey = (mode, stage, diff, h) => mode.startsWith("hunt_") ? [mode, stage, diff || 0, h?.set || "", h?.boss || 0, (h?.seals || []).join("+")].join("|") : `${mode}|${stage}`;
function readKey(t) {
  const [mode, st, d, set, boss, seals] = t.split("|"),
    stage = +st;
  if (!MODES[mode] || mode === "pvp" || !whole(stage, 1, 1e5) || mode === "normal" && stage > 10) return null;
  if (!mode.startsWith("hunt_")) return {
    mode,
    stage,
    diff: 0,
    hunt: null
  };
  const g = HUNT_GROUPS.find(x => x.id === mode),
    sl = seals ? seals.split("+") : [];
  if (!g || stage !== 1 || !whole(+d, 0, 3) || set && !g.sets.includes(set) || !g.bosses[+boss] || new Set(sl).size !== sl.length || sl.some(x => !HUNT_SEALS.some(y => y.id === x))) return null;
  return {
    mode,
    stage,
    diff: +d,
    hunt: {
      set: set || null,
      boss: +boss,
      seals: sl
    }
  };
}
function readLog(log) {
  const out = [];
  let n = 0;
  if (!Array.isArray(log) || log.length > 4000) return null;
  for (const t of log) {
    const m = /^(\$)?([a-z0-9_|+]+?)(?::(\d+)-(\d+))?(?:\*(\d+))?$/i.exec(String(t));
    if (!m) return null;
    const x = +(m[5] || 1);
    if (!whole(x, 1, 1e5)) return null;
    if (m[1]) {
      const [r, sl, set] = m[2].split("|");
      if (!["epic", "legend", "mythic"].includes(r) || !EQUIP_SLOTS.some(s => s.id === sl) || !SET_MAP[set]) return null;
      out.push({
        buy: {
          rarity: r,
          slot: sl,
          setId: set
        },
        c: 1,
        x,
        n
      });
      n += x;
      continue;
    }
    const b = readKey(m[2]),
      a = +m[3],
      z = +m[4];
    if (!b || !whole(a, 1, 9) || !whole(z, a, stageWaves(b.mode, b.stage))) return null;
    out.push({
      b,
      w: a,
      c: z - a + 1,
      x,
      n
    });
    n += (z - a + 1) * x;
  }
  return {
    list: out,
    n
  };
}
const SRC_VER = 2,
  ticketVer = () => `${ENGINE_VER}/${SRC_VER}`;
const newTicket = (k, s, rate) => ({
  k,
  s,
  rate,
  v: ticketVer(),
  n: 0,
  b: 0,
  log: [],
  bs: [],
  cs: []
});
const thisVer = t => t && t.s && t.v !== ticketVer() && t.v !== "mix" ? {
  ...t,
  v: "mix",
  bs: [],
  cs: []
} : t;
function takeTicket(t, j, sent) {
  if (!j || !j.ok || !j.s) return t;
  if (!t || !t.s) return newTicket(j.k, j.s, j.rate);
  if (t.pv && t.pv.k === sent) return {
    ...t,
    pv: null
  };
  return t.k !== sent || t.k === j.k ? t : {
    ...t,
    nx: {
      k: j.k,
      s: j.s,
      rate: j.rate
    },
    told: j.done === sent ? j.n || 0 : t.n,
    bs: [],
    cs: []
  };
}
function turnTicket(t0) {
  const t = thisVer(t0);
  if (!t || !t.nx) return t;
  const {
    nx,
    told
  } = t;
  return {
    ...newTicket(nx.k, nx.s, nx.rate),
    pv: t.n > (told || 0) ? {
      k: t.k,
      n: t.n,
      log: t.log
    } : null
  };
}
const BATTLES_KEPT = 30;
const buildSig = s => {
  const c = heroCard(s);
  return `${cardHash(c)}:${c.buffs.join()}:${c.elem}`;
};
let _plainKey = null,
  _plain = true;
function plainHero(s, c) {
  const key = JSON.stringify([c, (s.martial?.moves || []).map(m => MOVE_CMP.map(k => m?.[k]))]);
  if (key === _plainKey) return _plain;
  _plainKey = key;
  let h = null;
  try {
    h = heroFromCard(JSON.parse(c));
  } catch (e) {}
  return _plain = !!h?.martial && !!s.martial && s.martial.moves.length === h.martial.moves.length && s.martial.moves.every((m, i) => MOVE_CMP.every(k => {
    const x = m[k],
      y = h.martial.moves[i][k];
    return typeof x === "number" || typeof y === "number" ? Math.abs((+x || 0) - (+y || 0)) < 1e-6 : !x && !y || JSON.stringify(x) === JSON.stringify(y);
  }));
}
function openBattle(s, mode, stage, fix) {
  const t = turnTicket(s.tk),
    sd = t && t.s ? seedOf(t.s, "b", t.b) : _globalRng.int(1, 2e9);
  const c = t && t.s ? JSON.stringify({
      ...heroCard(s),
      name: undefined,
      code: undefined,
      av: undefined
    }) : null,
    bt = {
      sd,
      a: "",
      w: 0,
      ...(t && t.s ? {
        i: t.b,
        n0: t.n,
        c,
        src: sourcesOf(s),
        l: [s.cl || 1, s.exp || 0, s.masteryLv || 0, s.masteryExp || 0],
        sig: buildSig(s),
        f: fix || null,
        ...(plainHero(s, c) ? null : {
          x: 2
        })
      } : {})
    };
  seedBattle(sd);
  return {
    tk: t && t.s ? {
      ...t,
      b: t.b + 1
    } : t || null,
    bt
  };
}
const waveDice = (s, w, fn) => withDice(seedOf(s.bt.sd, "w", w), fn);
const actKey = (mi, t) => (mi + 3 * t).toString(36);
function drawDrop(t, fn) {
  const n = t.n,
    g = withDrop(seedOf(t.s, "d", n), fn);
  const mark = (it, j) => it.type === "equip" || it.type === "martial" ? {
    ...it,
    o: `${t.k}.${n}.${j}`,
    q: seedOf(t.s, "d", n, j)
  } : it;
  return {
    ...g,
    loots: g.loots.map(mark)
  };
}
function addLog(log, key, w) {
  const L = [...log],
    last = L[L.length - 1];
  if (w == null) {
    const m = last && /^(\$[^*]+)(?:\*(\d+))?$/.exec(last);
    if (m && m[1] === `$${key}`) L[L.length - 1] = `$${key}*${+(m[2] || 1) + 1}`;else L.push(`$${key}`);
    return L;
  }
  const m = last && /^(.+):(\d+)-(\d+)(?:\*(\d+))?$/.exec(last);
  if (m && m[1] === key && !m[4] && +m[3] === w - 1) {
    L[L.length - 1] = `${key}:${m[2]}-${w}`;
    const p = L.length > 1 && /^(.+?)(?:\*(\d+))?$/.exec(L[L.length - 2]);
    if (p && p[1] === L[L.length - 1] && w >= LOG_TW(key)) {
      L.pop();
      L[L.length - 1] = `${p[1]}*${+(p[2] || 1) + 1}`;
    }
    return L;
  }
  L.push(`${key}:${w}-${w}`);
  if (w >= LOG_TW(key)) {
    const p = L.length > 1 && /^(.+?)(?:\*(\d+))?$/.exec(L[L.length - 2]);
    if (p && p[1] === L[L.length - 1]) {
      L.pop();
      L[L.length - 1] = `${p[1]}*${+(p[2] || 1) + 1}`;
    }
  }
  return L;
}
const LOG_TW = key => {
  const b = readKey(key);
  return b ? stageWaves(b.mode, b.stage) : 1;
};
function lootOf(s) {
  const t = thisVer(s.tk);
  if (!t || !t.s) return {
    ...genLoot(s),
    tk: t || null
  };
  const key = battleKey(s.mode, s.stage, s.huntDiff, s.hunt),
    g = drawDrop(t, () => genLoot(s));
  let bt = s.bt,
    bs = t.bs,
    cs = t.cs;
  if (t.v !== "mix") {
    const same = !!bt && bt.i != null && buildSig(s) === bt.sig,
      i = same ? bt.c : JSON.stringify({
        ...heroCard(s),
        name: undefined,
        code: undefined,
        av: undefined
      }),
      h = seedOf(i);
    if (!cs.some(c => c.h === h)) cs = [...cs, {
      h,
      i,
      s: same ? bt.src : sourcesOf(s)
    }];
  }
  if (bt && bt.i != null && s.wave === s.tw && t.v !== "mix") {
    const r = bt.x || buildSig(s) !== bt.sig ? {
      i: bt.i,
      x: bt.x || 1
    } : {
      i: bt.i,
      n0: bt.n0,
      k: key,
      l: bt.l,
      a: bt.a,
      f: bt.f || undefined
    };
    if (!r.x) r.c = seedOf(bt.c);
    bs = [...bs, r].slice(-BATTLES_KEPT);
  }
  if (cs.length > BATTLES_KEPT) {
    const used = new Set(bs.map(x => x.c));
    let over = cs.length - BATTLES_KEPT;
    cs = cs.filter(c => used.has(c.h) || over-- <= 0);
  }
  return {
    ...g,
    tk: {
      ...t,
      n: t.n + 1,
      log: addLog(t.log, key, s.wave),
      bs,
      cs
    }
  };
}
function buyGear(p, o) {
  const t = turnTicket(p.tk),
    make = () => ({
      loots: [makeEquip(1, "endless", o)]
    });
  if (!t || !t.s) return {
    item: make().loots[0],
    tk: t || null
  };
  return {
    item: drawDrop(t, make).loots[0],
    tk: {
      ...t,
      n: t.n + 1,
      log: addLog(t.log, `${o.rarity}|${o.slot}|${o.setId}`)
    }
  };
}
function stepRun(s, pick, collect) {
  if (s.phase === "loot") return collect(s);
  if (s.phase === "loot_ready" || s.phase === "transition") return s.phase === "transition" ? resolveEnemyPhase({
    ...s,
    phase: "combat"
  }) : nextWave(s);
  if (s.phase !== "combat") return s;
  if (!s.enemies.some(e => e.hp > 0)) return checkCleared(s);
  if (s.pCR < 100) {
    const r = resolveEnemyPhase(s);
    return r.phase === "combat" ? checkCleared(r) : r;
  }
  const c = pick(s);
  return c ? executeSkill({
    ...s,
    targetIdx: c.targetIdx
  }, c.mi) : s;
}
function replayOpen(ts, r, card) {
  const k = readKey(String(r.k || ""));
  if (!k || typeof r.a !== "string" || !/^[0-9a-z]{0,3000}$/.test(r.a) || !Array.isArray(r.l) || r.l.length !== 4 || !r.l.every(v => typeof v === "number" && v >= 0 && v < 1e9) || !whole(r.i, 0, 1e6) || !whole(r.n0, 0, 1e6)) return {
    why: "form"
  };
  const h = heroFromCard({
    ...card,
    cl: r.l[0],
    ml: r.l[2]
  });
  if (!h || !h.martial) return {
    why: "card"
  };
  return {
    s: newRun({
      ...h,
      exp: r.l[1],
      masteryExp: r.l[3],
      tk: {
        ...newTicket(0, ts),
        n: r.n0,
        b: r.i
      },
      _huntDiff: k.diff,
      _hunt: k.hunt && {
        ...k.hunt,
        ...(BOSS_ELEMS.includes(r.f) ? {
          fix: r.f
        } : {})
      }
    }, k.mode, k.stage),
    at: 0,
    w: 0
  };
}
function replayPart(o, acts, n = 1 / 0) {
  let {
    s,
    at,
    w
  } = o;
  const from = at,
    end = (ok, why) => ({
      done: 1,
      ok,
      w,
      at,
      why: why || null
    });
  for (let g = 0; g < 20000; g++) {
    if (s.phase === "loot") {
      w++;
      if (w >= s.tw) return end(at === acts.length, at === acts.length ? null : "extra");
      s = {
        ...s,
        phase: "loot_ready",
        pendingLoot: []
      };
      continue;
    }
    if (s.phase !== "combat" && s.phase !== "loot_ready") return end(false, s.phase);
    if (s.phase === "combat" && at - from >= n) return {
      s,
      at,
      w
    };
    let used = false,
      no = false;
    const z = stepRun(s, () => {
      used = true;
      if (at >= acts.length) {
        no = true;
        return null;
      }
      const c = parseInt(acts[at++], 36);
      return {
        mi: c % 3,
        targetIdx: Math.floor(c / 3)
      };
    }, x => x);
    if (no) return end(false, "short");
    if (z === s || used && z.phase === "combat" && z.combatSeq === s.combatSeq && z.wave === s.wave) return end(false, "skill");
    s = z;
  }
  return end(false, "long");
}
function replayBattle(ts, r, card) {
  const o = replayOpen(ts, r, card);
  if (!o.s) return {
    ok: false,
    w: 0,
    why: o.why
  };
  const e = replayPart(o, r.a);
  return {
    ok: e.ok,
    w: e.w,
    why: e.why
  };
}
const PACK_OUT = ["log", "reports", "inventory", "_waveEnemies", "_entityStats", "_enemyDmgRecv", "_enemyTurns", "_fx", "pendingLoot", "_eFlash"];
const replayPack = o => JSON.stringify({
  ...o,
  s: {
    ...o.s,
    ...Object.fromEntries(PACK_OUT.map(k => [k, undefined])),
    tk: {
      ...o.s.tk,
      log: [],
      bs: [],
      cs: []
    },
    bt: {
      ...o.s.bt,
      a: "",
      c: null
    }
  }
});
const replayOpenPack = t => {
  const o = JSON.parse(t);
  return {
    ...o,
    s: {
      ...o.s,
      log: [],
      reports: [],
      inventory: [],
      pendingLoot: [],
      ...freshCounts(o.s.enemies),
      _playerTurns: o.s._playerTurns || 0
    }
  };
};
function upGear(e) {
  const cfg = RARITY_CONFIG[e.rarity];
  if (!cfg || (e.level || 0) >= cfg.maxLv) return null;
  const nLv = (e.level || 0) + 1,
    d = e.q != null ? diceOf(e.q, `u${nLv}`) : {
      int: rng
    };
  const u = {
      ...e,
      level: nLv,
      cp: Math.round(e.cp * 1.07)
    },
    vis = getVisibleSubCount(u);
  if (e.rarity === "epic" && nLv === 12) {
    if (u.allSubStats.length >= 4) {
      const sr = BASE_SUB[e.rarity][u.allSubStats[3]?.key] || [5, 9];
      u.allSubStats = [...u.allSubStats];
      u.allSubStats[3] = {
        ...u.allSubStats[3],
        val: d.int(sr[0], sr[1]),
        rolls: 0
      };
    }
  } else if (cfg.milestones.includes(nLv) && vis > 0 && u.allSubStats.length > 0) {
    const i = d.int(0, Math.min(vis, u.allSubStats.length) - 1),
      x = u.allSubStats[i],
      sr = STAT_INCREASE[x?.key] || [5, 9];
    u.allSubStats = [...u.allSubStats];
    u.allSubStats[i] = {
      ...x,
      val: x.val + d.int(sr[0], sr[1]),
      rolls: (x.rolls || 0) + 1
    };
  }
  return u;
}
function rfGear(e, i, key) {
  const n = (e.rfN || 0) + 1;
  return {
    ...reforgeLine(e, i, key, e.q != null ? diceOf(e.q, `r${n}`).next() : _globalRng.next()),
    ...(e.q != null ? {
      rfN: n
    } : {})
  };
}
function fuseArts(a, b) {
  if (a?.q == null || b?.q == null || fusionBlock(a) || fusionBlock(b)) {
    const r = fuseSchools(a, b);
    return r.success ? {
      ...r,
      result: {
        ...r.result,
        o: undefined,
        q: undefined,
        from: [originOf(a), originOf(b)]
      }
    } : r;
  }
  const q = seedOf(a.q, b.q, "f"),
    r = withDice(q, () => fuseSchools(a, b));
  return r.success ? {
    ...r,
    result: {
      ...r.result,
      o: undefined,
      q,
      from: [originOf(a), originOf(b)]
    }
  } : r;
}
const oldKey = it => it ? seedOf("old", it.id, it.rarity, it.type === "equip" ? `${it.slot}|${it.mainStat}|${it.setId || ""}` : `${it.schoolId}|${it.tier || 1}`).toString(36) : "-";
const originOf = it => it?.from ? {
  f: it.from
} : it?.o ? it.o : "~" + oldKey(it);
const sourceOf = it => !it ? null : it.type === "equip" ? {
  o: originOf(it),
  i: it.reforgedSub ?? undefined,
  r: it.rfN || undefined,
  k: it.o && it.reforgedSub != null ? it.rfK : undefined
} : {
  o: originOf(it)
};
const sourcesOf = p => [...Array.from({
  length: 6
}, (_, i) => sourceOf((p.equips || [])[i])), sourceOf(p.martial)];
function trophies(log, ms = 0) {
  let got = 0,
    spent = 0,
    w = 0;
  for (const e of log.list) {
    if (e.buy) {
      spent += SHOP_PRICE[e.buy.rarity] * e.x;
      continue;
    }
    w += e.c * e.x;
    if (e.w + e.c <= stageWaves(e.b.mode, e.b.stage)) continue;
    if (e.b.hunt) got += e.x * ((HUNT_ESSENCE[e.b.diff] || 1) + e.b.hunt.seals.length);else if (isMilestoneStage(e.b.mode, e.b.stage) && e.b.stage > ms) {
      got += milestoneEss(e.b.stage);
      ms = e.b.stage;
    }
  }
  return {
    got,
    spent,
    w,
    ms
  };
}
function pieceOf(ts, log, n, j) {
  const x = log.list.find(e => n >= e.n && n < e.n + e.c * e.x);
  if (!x) return null;
  const make = x.buy ? () => ({
    loots: [makeEquip(1, "endless", x.buy)]
  }) : () => {
    const w = x.w + (n - x.n) % x.c;
    return genLoot({
      mode: x.b.mode,
      stage: x.b.stage,
      wave: w,
      tw: stageWaves(x.b.mode, x.b.stage),
      huntDiff: x.b.diff,
      hunt: x.b.hunt,
      cl: 1
    });
  };
  return drawDrop({
    k: 0,
    s: ts,
    n
  }, make).loots[j] || null;
}
function sameGear(e, src, b) {
  if (!b || b.type !== "equip" || e.sl !== b.slot || e.r !== b.rarity || e.ms !== b.mainStat || (e.set || null) !== (b.setId || null)) return false;
  let u = b;
  for (let L = 0; L < e.lv; L++) {
    u = upGear(u);
    if (!u) return false;
  }
  if (!Array.isArray(e.sub) || e.sub.length !== u.allSubStats.length) return false;
  if (src.i != null) {
    const x = u.allSubStats[src.i],
      s = e.sub[src.i];
    if (!x || !s || e.lv < 15 || !whole(src.r, 1, 2000)) return false;
    const [lo, hi] = lineRange(e.r, s[0], x.rolls || 0),
      q = lineQuality(e.r, x);
    u = {
      ...u,
      allSubStats: u.allSubStats.map((y, i) => i === src.i ? {
        ...y,
        key: s[0],
        val: Math.floor(lo + (hi - lo) * q * diceOf(b.q, `r${src.r}`).next())
      } : y)
    };
  }
  return u.allSubStats.every((y, i) => {
    const s = e.sub[i];
    return s[0] === y.key && s[1] === y.val && (s[2] || 0) === (y.rolls || 0);
  });
}
function autoChoose(s) {
  const aliveIdx = s.enemies.map((e, i) => e.hp > 0 ? i : -1).filter(i => i >= 0);
  if (!aliveIdx.length) return {
    mi: 0,
    targetIdx: s.targetIdx || 0
  };
  const moves = s.martial?.moves || [DEFAULT_S1],
    hpPct = s.maxHp > 0 ? s.hp / s.maxHp : 1,
    foes = aliveIdx.map(i => s.enemies[i]);
  const plan = skillPlanOf(s.martial, moves.length);
  const ready = i => moves[i] && (moves[i].currentCd || 0) === 0 && !(moves[i].type === "phantom_s2" && !(s.clone?.hp > 0));
  const ruleOk = f => f === "always" || f === "multi" && foes.length >= 2 || f === "boss" && foes.some(e => e.isBoss || e.isElite) || f === "lowhp" && hpPct < 0.5;
  const fixed = plan.order.find(i => ready(i) && ruleOk(plan.freq[i]));
  let cand = fixed !== undefined ? [fixed] : moves.map((m, i) => i).filter(i => ready(i) && plan.freq[i] === "ai");
  if (!cand.length) cand = [ready(0) ? 0 : Math.max(0, moves.findIndex((m, i) => ready(i) && plan.freq[i] !== "never"))];
  const score = autoScorer(s, moves, aliveIdx);
  let best = null;
  for (const i of cand) for (const t of aliveIdx) {
    const v = score(i, t);
    if (!best || v > best.v + 1e-9) best = {
      v,
      mi: i,
      targetIdx: t
    };
    if (moves[i].aoe || cand.length === 1 && aliveIdx.length === 1) break;
  }
  return {
    mi: best.mi,
    targetIdx: moves[best.mi]?.aoe ? aliveIdx.reduce((b, i) => score(0, i) > score(0, b) ? i : b, aliveIdx[0]) : best.targetIdx
  };
}
function autoScorer(s, moves, aliveIdx) {
  const cl = s.cl || 1,
    eq = s.equips,
    cs = combatStats(eq, s.buffs, s.mastery),
    mp = martialPassives(s.martial),
    maxHp = s.maxHp,
    hk = hpK(s),
    pfx = s.pfx || {};
  const atk = calcAtk(eq, s.stage, cl, s.buffs, s.mastery),
    def0 = calcDef(eq, cl, s.buffs, s.mastery),
    def = def0 + ((s.defBuff || 0) > 0 ? s.defBuffAmt || 0 : 0),
    eff = calcEff(eq, s.buffs, s.mastery),
    spd = Math.max(1, playerSpdOf(eq, s.buffs, s.mastery, s.martial));
  const dr = 1 - Math.min(50, cs.dmgReduce + mp.dmgReduce) / 100,
    heals = (pfx.healBlock || 0) > 0 ? 0 : 1 + cs.healPow / 100,
    pool = s.hp + (s.shield || 0),
    E = s.enemies;
  const sea = s.mode === "season",
    live = s.mode !== "pvp";
  const memo = {};
  const hit = (i, t) => memo[i + "|" + t] ??= (() => {
    const m = moves[i],
      e = E[t];
    if (!(m.power > 0)) return 0;
    return previewDmg(eq, s.stage, m, s.martial, e.elemId, s.elem?.id || s.elemId, maxHp / hk, cl, s.buffs, s.mastery, {
      tgt: e,
      cs,
      hpPct: s.hp / maxHp,
      atkDown: (pfx.atkDown || 0) > 0,
      atkUp: (pfx.atkUp || 0) > 0,
      bt: pfx.bt || 0
    }) * (m.aoe ? .7 : 1) * (e.hasAoeResist && (m.aoe || m.semiAoe) ? .5 : 1) * ((e.defBreakTurns || 0) > 0 ? 1.5 : 1);
  })();
  const raw = e => e.atk * 1.15 * furyMult(s) * (e.season ? Math.max(.3, SEASON_SKILLS[seasonSkill(e)].mult) : 1) * (e.enraged ? 1.1 : 1) * ((e.atkDown || 0) > 0 ? .88 : 1) * (e.spdDown ? .8 : 1) * Math.min(2.5, e.spd / spd) * (e.stunned ? .4 : 1) * (e.hasDualAtk ? 1.25 : 1) * dr;
  const inc = {};
  aliveIdx.forEach(i => inc[i] = afterDef(raw(E[i]), E[i].season && SEASON_SKILLS[seasonSkill(E[i])].pierce ? 0 : def));
  const I = Math.max(1, aliveIdx.reduce((a, i) => a + inc[i], 0)),
    I0 = aliveIdx.reduce((a, i) => a + raw(E[i]), 0);
  const ref = Math.max(1, Math.max(...aliveIdx.map(i => hit(0, i)))),
    left = i => E[i].hp + (E[i].shield || 0);
  const need = aliveIdx.reduce((a, i) => a + (live ? Math.max(1, left(i) / ref) : left(i) / ref), 0),
    U = sea ? AUTO.sea : live ? AUTO.u : AUTO_U[s.wave < s.tw ? 0 : 1],
    u = clamp(need / (pool / I), .08, sea || !live ? 1 : AUTO.top) * U;
  const save = x => x / I * u,
    heal = (x, w) => {
      const y0 = x * heals,
        gap = maxHp - s.hp,
        y = live ? w === 2 ? Math.min(y0, gap + I * .5) : Math.min(y0, gap) + (w === 1 ? Math.min(I, Math.max(0, y0 - gap) * .5) : 0) : Math.min(y0, gap + I * .5);
      return save(y);
    };
  const chance = (c, e) => clamp(Math.max(Math.min(c, 15), c + eff - (e.res || 0)), 0, 100) / 100;
  const ticks = (e, t) => Math.min(t, Math.max(1, e.hp / ref));
  const fx = (id, p, t, d, st, dur) => {
    const e = E[t],
      k = inc[t] / I * u;
    if (!p || e.hp <= d || live && e.held?.[id]) return 0;
    switch (id) {
      case "stun":
        return e.stunned ? 0 : p * (k * 1 + .1);
      case "burn":
        return p * Math.max(0, d * .18 * (1 + (cs.dotDmg + cs.burnDmg) / 100) * ticks(e, live && dur || 3) - (e.dotTurns || 0) * (e.dotDmg || 0)) / ref;
      case "poison":
        {
          const n = e.poisonStacks || 0,
            add = st || 1,
            q = Math.max(e.dotDmg || 0, d * .18 * (1 + cs.dotDmg / 100));
          return p * (q * Math.min(5, n + add) - (e.dotDmg || 0) * n + (n >= 5 ? q * .2 : 0)) * ticks(e, 4) / ref;
        }
      case "spd_down":
        return (e.spdDown || 0) > 1 ? 0 : p * k * .35;
      case "atk_down":
        return (e.atkDown || 0) > 1 ? 0 : p * k * .22;
      case "cr_delay":
        return p * k * .3;
      case "provoke":
        return p * k * .2;
      case "def_break":
        return (e.defBreakTurns || 0) > 1 ? 0 : p * .45 * Math.min(1, e.hp / ref / 2);
      case "def_down":
        return (e.defDown || 0) > 0 ? 0 : p * .2;
      case "heal_block":
        return (e.healBlock || 0) > 1 ? 0 : p * (e.hero ? .35 : .05);
    }
    return 0;
  };
  const infuse = (t, b, B, only) => {
    const m2 = moves[1],
      g = CLONE_INFUSE * atk * hk * 1.3 * (m2.cloneHpMult || 1),
      add = B * g * .5 / hk;
    const boom = aliveIdx.reduce((a, x) => a + Math.min(add, Math.max(0, left(x) - b)), 0) / ref;
    return only ? boom : Math.max(0, boom + Math.min(hit(1, t), left(t)) / ref - 1);
  };
  return (i, t) => {
    const m = moves[i],
      type = m.type || "";
    let v = -(m.cd || 0) * .01;
    const tg = m.aoe || type === "detonate" ? aliveIdx : m.semiAoe ? [t, ...aliveIdx.filter(x => x !== t)].slice(0, m.semiAoe) : [t];
    let dealt = 0,
      kills = 0,
      stunN = 1;
    const strike = (x, d) => {
      const L = left(x),
        got = Math.min(d, L);
      dealt += got;
      if (d >= L) kills++;
      v += (live && d >= L ? Math.max(1, got / ref) : got / ref) + (d >= L ? u * inc[x] / I * Math.min(3, 1 + need * .3) + .15 : u * inc[x] / I * .4 * got / L);
    };
    if (type === "phantom_s3") {
      const c = s.clone,
        md = phantomMods(s.martial, m),
        B = cloneBombMult(s.martial, m) * (live ? (md.overloadBombBonus && c && c.maxHp >= (c.base || c.maxHp) * 1.5 ? 1 + md.overloadBombBonus / 100 : 1) * (m.chainSplashBonus && aliveIdx.length >= 3 ? 1 + m.chainSplashBonus / 100 : 1) : 1);
      if (!(c?.hp > 0)) {
        if (s._lastPhantomSkill === "s3") return -9;
        const ch = .6 * maxHp + 1.2 * atk * hk,
          taken = Math.min(ch, I * 4);
        return save(taken) + (live ? aliveIdx.reduce((a, x) => {
          const b = B * Math.max(ch * .5, taken) / hk,
            L = left(x);
          return a + (b >= L ? Math.max(1, L / ref) + .15 : b / ref);
        }, 0) * .5 : Math.min(need, B * taken / hk * aliveIdx.length / ref) * .5);
      }
      const b = B * Math.max(c.maxHp * .5, c.maxHp - c.hp) / hk;
      aliveIdx.forEach(x => strike(x, b * (1 + (md.bonusCloneBombPct || 0) * (E[x].afterimageStacks || 0) / 100)));
      const more = c.turnsLeft > 1 ? B * Math.min(c.hp, I) / hk * .8 : 0;
      const m2 = moves[1];
      if (live && c.turnsLeft > 1 && m2?.type === "phantom_s2" && !(m2.currentCd > 0) && skillPlanOf(s.martial, moves.length).freq[1] !== "never") v -= AUTO.infuse * infuse(t, b, B);
      return v - save(Math.min(c.hp, I * c.turnsLeft)) * .6 - aliveIdx.reduce((a, x) => a + Math.min(more, Math.max(0, left(x) - b)), 0) / ref * .9;
    }
    tg.forEach(x => {
      const e = E[x];
      let d = hit(i, x);
      if (type === "detonate") d = atk * m.power * (1 + ((e.dotTurns || 0) + (e.poisonStacks || 0) + (e.spdDown > 0 ? 1 : 0) + (e.stunned ? 1 : 0) + (e.defBreakTurns > 0 ? 1 : 0)) * (m.debuffMult || .35));
      if (m.detonates) d += (e.dotDmg || 5) * ((e.dotTurns || 0) + (e.poisonStacks || 0));
      if (d > 0) strike(x, d);
      if (type === "detonate") {
        v -= (e.dotDmg || 0) * ((e.dotTurns || 0) + (e.poisonStacks || 0) * (live && m.keepPoison ? 1.5 : 3)) * .5 / ref * (e.hp > d ? 1 : 0);
        return;
      }
      if (type.includes("burn")) v += fx("burn", 1, x, d, 1, m.burnDur);
      if (type.includes("poison")) v += fx("poison", 1, x, d, type === "stack_poison" ? STACK_POISON : 1);
      if (live && m.spreadPoison) {
        const o = aliveIdx.find(y => y !== x);
        if (o != null) v += fx("poison", 1, o, Math.min(d, E[o].hp * .99), 1);
      }
      if (m.eff && !(type.includes("burn") && m.eff === "burn") && !(type.includes("poison") && m.eff === "poison")) v += fx(m.eff, chance((m.effChance || m.effChance2 || 0) + (m.bonusEff || 0), e) * (m.effChance || m.effChance2 ? 1 : 0), x, d);
      if (m.eff === "stun" && !e.stunned && !e.held?.stun && e.hp > d) stunN *= 1 - chance((m.effChance || 0) + (m.bonusEff || 0), e);
      if (live && m.fracturedEchoBonus && (e.afterimageStacks || 0) >= 2) strike(x, Math.min(atk * m.fracturedEchoBonus / 100, Math.max(0, left(x) - d)));
      if (m.eff2) v += fx(m.eff2, chance(m.eff2Chance || 0, e), x, d);
      if (m.eff3) v += riderDot(m.eff3) ? fx(m.eff3, clamp(m.eff3Chance || 0, 0, 100) / 100, x, d * .5) : fx(m.eff3, chance(m.eff3Chance || 0, e), x, d);
      if (m.multiDebuff) ["spd_down", "atk_down", "def_break"].forEach(id => v += fx(id, chance(35, e) / 3, x, d));
      if (m.crDelay) v += fx("cr_delay", chance(60, e) * m.crDelay / 25, x, d);
      if (m.defShred) v += fx("def_down", m.defShred / 15, x, d);
      if (m.atkDebuff) v += fx("atk_down", m.atkDebuff / 12, x, d);
      if (m.provoke) v += fx("provoke", m.provoke / 100, x, d);
      if (cs.armorShred > 0 || m.taunt) v += .02;
      if (m.effChance === 30 && type === "phantom_s1" && (e.afterimageStacks || 0) < 3) v += .04;
    });
    if (live && m.crPush) v += m.crPush / 100 * Math.min(1, Math.max(0, need - dealt / ref));
    if (live && m.stunShieldPct) v += (1 - stunN) * save(Math.min(def0 * hk * m.stunShieldPct / 100, maxHp - (s.shield || 0), I * 3));
    if (live && m.healOnKill) v += heal(maxHp * .2 * kills);
    if (live && m.cleanse) v += ((pfx.healBlock || 0) > 0 ? .15 : 0) + ((pfx.atkDown || 0) > 0 ? .15 : 0) + ((pfx.spdDown || 0) > 0 ? .2 : 0) + save((pfx.burnTurns || 0) * (pfx.burnDmg || 0) + (pfx.poisonDur || 0) * (pfx.poisonStacks || 0) * (pfx.poisonDmg || 0));
    const ls = cs.lifesteal + (m.lifestealBonus || 0) + (type.includes("drain") ? m.drainPct || (m.aoe ? 12 : 18) : m.drainPct || 0);
    if (ls) v += heal(Math.min(dealt, maxHp * LS_CAP * (m.aoe ? 2 : 1)) * ls / 100, type.includes("drain") ? 1 : 0);
    if (m.proactiveHeal) v += heal(maxHp * m.proactiveHeal / 100);
    if (m.selfHeal || m.healPct) v += heal(maxHp * ((m.selfHeal || 0) + (m.healPct || 0)) / 100);
    if (m.proactiveShield) v += save(Math.min(maxHp * m.proactiveShield / 100, I * 2));
    const rg = m.regen || (type === "buff_def" ? m.hpRegen : 0);
    if (rg && !(pfx.regenTurns > 1)) v += heal(maxHp * rg / 100 * 3, 2);
    if (type === "dodge_pierce") {
      if (s.mode === "season") v += seasonDodge(s, m, E[t], raw(E[t]), def, pool);else if (!s.dodge) v += save(I / Math.max(1, aliveIdx.length)) * (m.doubleDodge ? 1.7 : 1);
    }
    if (type === "sacrifice") {
      const c = maxHp * (.2 - (m.hpCostReduce || 0) / 100);
      v -= (live ? c / I * Math.min(u, U) : save(c)) + (s.hp - c < I * 1.2 ? 1.5 : 0);
    }
    if (type.startsWith("buff") || type === "def_shield") {
      const amt = def0 * (type === "buff_def" ? 1.3 : type === "def_shield" ? 1.5 : 1.2) * (m.buffMult || 1),
        n = Math.min(m.buffDur || (type === "def_shield" ? 2 : 3), need),
        on = (s.defBuff || 0) > 1;
      if (!on) v += save((I0 - I0 * (1000 + def0) / (1000 + def0 + amt)) * (1000 / (1000 + def0)) * Math.min(n, 3));
      const sh = type === "def_shield" ? def0 * hk * (m.defShieldPct || 80) / 100 : type === "buff_reflect_shield" ? maxHp * .2 : 0;
      if (sh) v += save(Math.min(sh, maxHp - (s.shield || 0), I * 3));
      if ((type.startsWith("buff_reflect") || m.reflectPct) && !s.reflectActive) v += (m.reflectPct || 28) / 100 * (save(I) + I / ref) * .6;
    }
    if (type === "phantom_s2" && s.clone) {
      const g = CLONE_INFUSE * atk * hk * 1.3 * (m.cloneHpMult || 1) + (s.clone.maxHp - s.clone.hp) * (m.cloneMissingHpBonus || 0) / 100;
      v += save(Math.min(g, I * s.clone.turnsLeft)) * .9 + .1;
      if (live && s.clone.turnsLeft > 1 && moves[2]?.type === "phantom_s3") {
        const B = cloneBombMult(s.martial, moves[2]);
        v += infuse(t, B * Math.max(s.clone.maxHp * .5, s.clone.maxHp - s.clone.hp) / hk, B, 1);
      }
    }
    return v;
  };
}
function seasonDodge(s, m, b, now, def, pool) {
  const have = typeof s.dodge === "number" ? s.dodge : s.dodge ? 1 : 0,
    full = m.doubleDodge ? 2 : 1,
    base = now / Math.max(.3, SEASON_SKILLS[seasonSkill(b)].mult);
  let v = 0,
    n = 0,
    far = 1,
    grow = 1;
  for (let k = 0; k < SEASON_ORDER.length && n < full; k++, grow *= SEASON.grow) {
    const sk = SEASON_SKILLS[SEASON_ORDER[((b.turnN || 0) + k) % SEASON_ORDER.length]];
    if (sk.open) continue;
    if (++n > have) v += (AUTO_U[2] + Math.min(1, afterDef(base * sk.mult * grow, sk.pierce ? 0 : def) / Math.max(1, pool))) * far;
    far *= .7;
  }
  return v;
}
const SKILL_FREQ = [{
  k: "ai",
  l: "AI decides"
}, {
  k: "always",
  l: "Always"
}, {
  k: "multi",
  l: "2+ enemies"
}, {
  k: "boss",
  l: "Boss or elite present"
}, {
  k: "lowhp",
  l: "My HP below 50%"
}, {
  k: "never",
  l: "Never"
}];
function skillPlanOf(art, n) {
  const p = art?.plan;
  const order = [...Array(n).keys()];
  const freq = order.map(() => "ai");
  if (!p) return {
    order,
    freq
  };
  const o = (p.order || []).filter(i => i < n);
  order.forEach(i => {
    if (!o.includes(i)) o.push(i);
  });
  return {
    order: o,
    freq: order.map(i => {
      const f = (p.freq || [])[i];
      return SKILL_FREQ.some(x => x.k === f) && !(i === 0 && f === "never") ? f : "ai";
    })
  };
}
return{ENGINE_VER,PVP_SEASON,PVP_RULES,replayDuel,SEASON,newSeason,replaySeason,seasonOpen,seasonPart,seasonPack,SEASON_ACTS,seasonCut,newDuel,executeSkill,resolveEnemyPhase,autoChoose,pvpPower,powerOf,heroCard,heroFromCard,cardHash,cardFps,seedEngine,RARITY_CONFIG,BASE_SUB,STAT_INCREASE,SLOT_MAIN,SLOT_SUBS,EQUIP_SETS,MARTIAL_SCHOOLS,BLESS_NODES,blessProblem,ELEMENTS,MAX_CHAR_LV,MAX_MASTERY,skillBranches,getT2Skills,cardDoubt,cardForged,progressDoubt,progressNeed,spentDoubt,saveProblems,saveForged,readLog,readKey,replayBattle,replayOpen,replayPart,replayPack,replayOpenPack,pieceOf,sameGear,seedOf,oldKey,fuseArts,nextWave,stepRun,sourceOf,sourcesOf,trophies,buyGear,newTicket,ticketVer,takeTicket,upGear,rfGear,huntFarm,farmRun,stageWaves,checkCleared,makeEquip,EQUIP_SLOTS,RARITIES,createRNG,hash32,uid,MODES,newRun};
})();
// what a card may hold, read from the engine's own tables
const RULES = { RARITY_CONFIG: ENGINE.RARITY_CONFIG, BASE_SUB: ENGINE.BASE_SUB, STAT_INCREASE: ENGINE.STAT_INCREASE, SLOT_MAIN: ENGINE.SLOT_MAIN, SLOT_SUBS: ENGINE.SLOT_SUBS,
  SETS: ENGINE.EQUIP_SETS.map(x => x.id).filter(x => x !== "vitality"), SCHOOLS: ENGINE.MARTIAL_SCHOOLS.map(x => x.id), blessProblem: ENGINE.blessProblem,
  ELEMS: ENGINE.ELEMENTS.map(x => x.id), MAX_CL: ENGINE.MAX_CHAR_LV, MAX_ML: ENGINE.MAX_MASTERY };
// One duel fought while the Worker starts (start-up has its own time budget): the first real check is then as fast as the next ones.
const WARM = {"atk":{"v":1,"season":"1.1.5b","name":"Test 9","code":"1009","elem":"metal","cl":58,"ml":58,"buffs":["b1.3","b2.32","b3.2","b4.3","b5.2"],"art":{"s":"blood","a":null,"b":null,"t":1,"f":0,"r":"rare","lv":17,"plan":null,"mv":[{"k":"t1:0","lv":1,"br":{}},{"k":"t1:1","lv":6,"br":{"5":"Tide"}},{"k":"t1:2","lv":1,"br":{}}]},"eq":[{"sl":"helmet","r":"mythic","ms":"hpFlat","lv":8,"en":0,"set":"phantom","sub":[["critD",7,0],["hpPct",8,0],["atkPct",7,0],["eff",6,0]]},{"sl":"weapon","r":"epic","ms":"atkFlat","lv":14,"en":0,"set":"phantom","sub":[["hpFlat",153,0],["critR",5,0],["effRes",4,0],["eff",7,0]]},{"sl":"armor","r":"mythic","ms":"defFlat","lv":8,"en":0,"set":"phantom","sub":[["critR",5,0],["spd",1,0],["eff",5,0],["critD",6,0]]},{"sl":"ring","r":"epic","ms":"hpPct","lv":10,"en":0,"set":"phantom","sub":[["spd",4,0],["defFlat",28,0],["critD",6,0],["effRes",6,0]]},{"sl":"necklace","r":"mythic","ms":"critR","lv":6,"en":0,"set":"dragon","sub":[["hpFlat",161,0],["effRes",8,0],["atkPct",5,0],["spd",4,0]]},{"sl":"boots","r":"mythic","ms":"spd","lv":15,"en":0,"set":"dragon","sub":[["defFlat",36,0],["effRes",8,0],["hpFlat",184,0],["atkFlat",49,0]]}]},"def":{"v":1,"season":"1.1.5b","name":"Test 10","code":"1010","elem":"wood","cl":44,"ml":44,"buffs":["b1.2","b2.22","b3.1","b4.2"],"art":{"s":"void","a":null,"b":null,"t":1,"f":0,"r":"epic","lv":18,"plan":null,"mv":[{"k":"t1:0","lv":5,"br":{"5":"Flicker"}},{"k":"t1:1","lv":10,"br":{"5":"Blur","10":"Vanish"}},{"k":"t1:2","lv":0,"br":{}}]},"eq":[{"sl":"helmet","r":"epic","ms":"hpFlat","lv":10,"en":0,"set":"jade","sub":[["atkFlat",42,0],["defPct",8,0],["defFlat",23,0],["hpPct",5,0]]},{"sl":"weapon","r":"mythic","ms":"atkFlat","lv":8,"en":0,"set":"jade","sub":[["critD",7,0],["atkPct",7,0],["hpFlat",193,0],["eff",6,0]]},{"sl":"armor","r":"epic","ms":"defFlat","lv":14,"en":0,"set":"jade","sub":[["hpPct",4,0],["critR",3,0],["effRes",4,0],["critD",6,0]]},{"sl":"ring","r":"epic","ms":"critR","lv":12,"en":0,"set":"jade","sub":[["defPct",4,0],["critD",5,0],["effRes",8,0],["hpFlat",161,0]]},{"sl":"necklace","r":"epic","ms":"eff","lv":6,"en":0,"set":"mirage","sub":[["critD",4,0],["hpFlat",140,0],["defFlat",22,0],["effRes",8,0]]},{"sl":"boots","r":"legend","ms":"defPct","lv":6,"en":0,"set":"mirage","sub":[["effRes",9,0],["critR",6,0],["atkFlat",39,0],["hpFlat",144,0]]}]},"seed":95938108,"acts":"0000000000000000000000000000000000000000000000000"};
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
