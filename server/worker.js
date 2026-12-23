// Built by tools/build_worker.js — edit server/worker.src.js and src/engine/, not this file.
// Path of Heroes telemetry, feedback and Hero Board (Cloudflare Worker, D1 binding named DB). v1.1.3
// Routes: POST /e (events), POST /f (feedback), POST /forget (delete a browser's data), GET /config.
// Hero Board (v1.1.1): POST /b/log (Endless clears), POST /b/publish, GET /b/board, GET /b/near, GET /b/hero, POST /b/card (v1.1.2c),
//   POST /b/duel (v1.1.3: starts a duel — the server picks the seed), POST /b/battle (v1.1.3: the skills pressed; the server fights the duel again
//   and records its own result), POST /b/report, POST /b/recover (move a hero to a new browser with its recovery code),
//   POST /b/retire (v1.1.4e: a player deleted the hero),
//   POST /b/save (v1.1.3c: a copy of the save, for players who agreed), POST /b/restore (v1.1.3c: the code alone brings the whole hero back).
// No IP address or user agent is stored.
const ORIGINS = ["https://con-duong-anh-hung.do-thienan-contact.workers.dev", "https://dothienan245.github.io", "http://localhost:8765"];
const KINDS = new Set(["sum", "consent", "off", "stage", "death", "choice", "advisor", "break", "art", "session"]);
const MAX_BODY = 64 * 1024, MAX_SAVE = 200 * 1024, MAX_EV = 60, MAX_CLOUD = 600 * 1024, SAVE_GAP = 15e3, SAVES_KEPT = 5, HOUR = 3600e3;
const PAUSED = false; // set to true and redeploy to make every game stop sending

const SEASON = "1.1.4";                 // the Hero Board resets with each balance update
// v1.1.4 — the new start: every hero begins again once. The first request after this code is pasted moves the tables of v1.1.3 aside as they are
// (they are only renamed: heroes_1_1_3, saves_1_1_3, clears_1_1_3, reports_1_1_3, duels_1_1_3) and makes empty ones. All of it or nothing: D1 runs a batch as one transaction.
// Games that have not been reloaded yet still send saves of the old era; they are refused, so they cannot get into the new tables.
const ERA = 2, OLD = "_1_1_3", ERA_TABLES = ["heroes", "saves", "clears", "reports", "duels"];
const SCHEMA = ["CREATE TABLE heroes ( hid TEXT PRIMARY KEY, pid TEXT NOT NULL, season TEXT NOT NULL, ver TEXT, name TEXT, code TEXT, elem TEXT, art TEXT, cl INTEGER, best INTEGER DEFAULT 0, sea INTEGER DEFAULT 0, seat INTEGER DEFAULT 0, pw INTEGER DEFAULT 0, card TEXT, gh TEXT, status TEXT DEFAULT 'ok', why TEXT, rc TEXT, head TEXT, imp INTEGER DEFAULT 0, reports INTEGER DEFAULT 0, pub INTEGER, upd INTEGER, created INTEGER, nxt TEXT )","CREATE INDEX heroes_board ON heroes (season, status, best DESC, pw DESC)","CREATE INDEX heroes_pid ON heroes (pid)","CREATE TABLE clears ( hid TEXT, seq INTEGER, season TEXT, ver TEXT, st INTEGER, t INTEGER, gh TEXT, gi TEXT, pw INTEGER, h TEXT, ph TEXT, brk INTEGER DEFAULT 0, fast INTEGER DEFAULT 0, rcv INTEGER, PRIMARY KEY (hid, h) )","CREATE INDEX clears_head ON clears (hid, rcv)","CREATE TABLE reports (hid TEXT, pid TEXT, why TEXT, rcv INTEGER, PRIMARY KEY (hid, pid))","CREATE TABLE duels ( did TEXT PRIMARY KEY, pid TEXT, atk TEXT, def TEXT, card TEXT, seed INTEGER, t INTEGER, st INTEGER DEFAULT 0, note TEXT )","CREATE INDEX duels_pid ON duels (pid, t)","CREATE TABLE saves (hid TEXT PRIMARY KEY, pid TEXT, rc TEXT, data TEXT, ver TEXT, t INTEGER)","CREATE INDEX saves_rc ON saves (rc)","CREATE INDEX saves_pid ON saves (pid, t)","CREATE INDEX heroes_sea ON heroes (season, status, sea DESC, seat)"];
let eraMade = null;
const eraReady = env => eraMade || (eraMade = (async () => {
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
const archived = async (env, h) => { for (const t of ["saves", "heroes"]) { try { if (await env.DB.prepare(`SELECT 1 FROM ${t}${OLD} WHERE rc = ?`).bind(h).first()) return true } catch { } } return false };
const BOARD_FROM = 20, PUB_GAP = 10 * 60e3, NEW_BEST_GAP = 3e3, MIN_SEC = 15, MAX_CLEARS_HOUR = 1200, BACKFILL = 7 * 24 * HOUR, EV_HOUR = 6000, GI_KEPT = 800;
// season boss, what the server checks besides fighting the battle again: how many battles a browser starts, leaves and gets refused, and how long one took.
// The game cannot press skills faster than one every 150 ms (2× speed), so less than 120 ms a skill was not played.
const RUNS_HOUR = 40, LEFT_HOUR = 10, REFUSED_DAY = 5, ACT_MS = 120, RUN_LIFE = 3 * HOUR;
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
const RARITIES = ["common", "uncommon", "rare", "epic", "legend", "mythic"];
const R_NAME = {
  common: "Common",
  uncommon: "Uncommon",
  rare: "Rare",
  epic: "Epic",
  legend: "Legendary",
  mythic: "Mythic"
};
const R_COLOR = {
  common: "var(--r-common)",
  uncommon: "var(--r-uncommon)",
  rare: "var(--r-rare)",
  epic: "var(--r-epic)",
  legend: "var(--r-legend)",
  mythic: "var(--r-mythic)"
};
const R_CP = {
  common: 1,
  uncommon: 2,
  rare: 4,
  epic: 8,
  legend: 16,
  mythic: 28
};
const C = {
  gold: "#dcb450",
  goldL: "#f0d878",
  goldD: "#9a7a30",
  ink: "#16182a",
  muted: "#a3a1b8",
  bg: "#16182a"
};
const ELEM_PALETTE = {
  fire: {
    pri: "#e0674a",
    sec: "#e0674a",
    bg: "#e0674a14",
    border: "#e0674a55",
    hpBar: "#e0674a"
  },
  water: {
    pri: "#4f8fe0",
    sec: "#4f8fe0",
    bg: "#4f8fe014",
    border: "#4f8fe055",
    hpBar: "#4f8fe0"
  },
  wood: {
    pri: "#5fb35a",
    sec: "#5fb35a",
    bg: "#5fb35a14",
    border: "#5fb35a55",
    hpBar: "#5fb35a"
  },
  earth: {
    pri: "#c99a4e",
    sec: "#c99a4e",
    bg: "#c99a4e14",
    border: "#c99a4e55",
    hpBar: "#c99a4e"
  },
  metal: {
    pri: "#c9cdd3",
    sec: "#c9cdd3",
    bg: "#c9cdd314",
    border: "#c9cdd355",
    hpBar: "#c9cdd3"
  }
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
function lootRNG(stage, wave) {
  return createRNG(hash32(`${_battleSeed}:loot:${stage}:${wave}`));
}
function equipRNG(dropId) {
  return createRNG(hash32(`${_battleSeed}:equip:${dropId || uid()}`));
}
const EFFECTS = {
  burn: {
    id: "burn",
    kind: "debuff",
    name: "Burn",
    icon: "🔥",
    tag: "tag-dot",
    desc: "Fire DoT: deals flat %ATK DMG each turn for 3 turns. Does not stack — reapplying refreshes duration.",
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
    icon: "🔄",
    tag: "tag-def",
    desc: "Buff: returns 28% of received DMG back to the attacker for 2 turns.",
    dur: 2
  },
  bleed: {
    id: "bleed",
    kind: "debuff",
    name: "Bleed",
    icon: "\uE05E",
    tag: "tag-dot",
    desc: "HP-based DoT: deals 5% of target's max HP per turn for 3 turns. Ignores DEF.",
    dur: 3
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
    desc: "Barrier: absorbs incoming DMG before HP. Shown as blue overlay on HP bar. Decays after 3 turns.",
    dur: 3
  },
  def_break: {
    id: "def_break",
    kind: "debuff",
    name: "DEF Break",
    icon: "💔",
    tag: "tag-eff",
    desc: "Debuff: halves target's DEF for 2 turns. All incoming DMG +50%.",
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
    desc: "Passive: counter-attacks when hit. DMG scales inversely with counter rate.",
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
    desc: "Instant: consumes ALL debuffs on target. Deals TRUE DMG (ignores DEF), +35% per debuff consumed.",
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
    icon: "⚒",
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
const STAT_TAG = {
  hpFlat: "tag-hp",
  hpPct: "tag-hp",
  atkFlat: "tag-atk",
  atkPct: "tag-atk",
  defFlat: "tag-def",
  defPct: "tag-def",
  critR: "tag-crt",
  critD: "tag-crt",
  spd: "tag-spd",
  eff: "tag-eff",
  effRes: "tag-eff"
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
const SLOT_ICON = Object.fromEntries(EQUIP_SLOTS.map(s => [s.id, s.icon]));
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
const enhanceCost = e => ENHANCE_COST[e?.rarity] || 1;
const r1 = v => Math.round(v * 10) / 10;
function mainStatValue(e) {
  if (!e) return 0;
  const v = Math.max(1, Math.floor(MAINSTAT_TABLE[e.mainStat] ? MAINSTAT_TABLE[e.mainStat][Math.min(e.level || 0, 15)] * (MAIN_RAR[e.rarity] || 1) : e.mainVal));
  return e.enhanced ? v * ENHANCE_K : v;
}
const subStatValue = (e, sub) => e && e.enhanced ? sub.val * ENHANCE_K : sub.val;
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
const MAIN_RANGE = BASE_MAIN;
const SUB_RANGE = BASE_SUB;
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
const DUST_COLOR = {
  helmet: "#44cc88",
  weapon: "#ff8844",
  armor: "#55aaff",
  ring: "#cc66ff",
  necklace: "#ffcc33",
  boots: "#ffaa44"
};
const MAX_CHAR_LV = 100;
const EXP_FOR = lv => Math.floor((50 + lv * 42 + lv * lv * 1.6) * (1 + 1.2 * lv / 100));
const HP_PER_LV = lv => Math.floor(35 + Math.sqrt(Math.max(1, lv)) * 8);
const ATK_PER_LV = lv => Math.floor(4 + Math.sqrt(Math.max(1, lv)) * .7);
const DEF_PER_LV = lv => Math.floor(1.2 + Math.sqrt(Math.max(1, lv)) * .35);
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
const REALMS = ["Novice", "Wayfarer", "Warrior", "Valiant", "Stalwart", "Paragon", "Hero", "Grandmaster", "Fabled", "Everlasting"];
const PILL_NAMES = ["Wayfarer Crest", "Warrior Crest", "Valiant Crest", "Stalwart Crest", "Paragon Crest", "Hero Crest", "Grandmaster Crest", "Fabled Crest", "Everlasting Crest"];
const SKILLBOOK_ICONS = ["\uE08E", "\uE08F", "\uE090"];
const PILL_ICONS = ["\uE085", "\uE086", "\uE087", "\uE088", "\uE089", "\uE08A", "\uE08B", "\uE08C", "\uE08D"];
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
ELEMENTS.forEach(e => e.masteryBonus.forEach(m => {
  m.desc = bonusText(m.b);
}));
const ELEM_MAP = Object.fromEntries(ELEMENTS.map(e => [e.id, e]));
const ELEM_TITLES = {
  fire: ["Ember Novice", "Flamekeeper", "Pyre Knight", "Blaze Commander", "Sacred Flame"],
  water: ["River Scout", "Tide Runner", "Wave Captain", "Fleet Admiral", "Riverbond Elder"],
  wood: ["Sapling Scout", "Trailwarden", "Grove Ranger", "High Warden", "Heart of the Wood"],
  metal: ["Apprentice Smith", "Journeyman", "Bladesmith", "Forgemaster", "Silver Hand"],
  earth: ["Quarry Hand", "Wallguard", "Shieldbearer", "Mountain Chief", "Stone King"]
};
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
const ELEM_ICON = {
  fire: "🔥",
  water: "🌊",
  wood: "🌿",
  metal: "⚔",
  earth: "🏔"
};
const CE = {};
const ELEM_UP = 1.12,
  ELEM_DOWN = 0.92;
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
const MAX_MASTERY = 100;
const MASTERY_EXP_FOR = lv => Math.floor(20 + lv * 15 + lv * lv * 0.8);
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
const ELEM_COUNTER_MAP = {
  fire: "metal",
  metal: "wood",
  wood: "earth",
  earth: "water",
  water: "fire"
};
const BOSS_ELEMS = ["fire", "water", "wood", "metal", "earth", "fire", "water", "wood", "metal", "earth"];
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
const RARITY_MULT = {
  common: 0.85,
  uncommon: 0.90,
  rare: 1.0,
  epic: 1.10,
  legend: 1.20,
  mythic: 1.30
};
const SCALE_DESC = {
  atk: "ATK scaling",
  atk_elem: "ATK+Elem",
  spd: "SPD scaling",
  def: "DEF+ATK",
  hp: "Max HP"
};
const MARTIAL_SCHOOLS = [{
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
  branches: {
    0: {
      5: [{
        n: "Surge",
        d: "+18% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.18).toFixed(3)
        })
      }, {
        n: "Chain",
        d: "20% SPD Down",
        f: m => ({
          ...m,
          eff: "spd_down",
          effChance: 20
        })
      }],
      10: [{
        n: "Voltage",
        d: "+30% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.3).toFixed(3)
        })
      }, {
        n: "Paralyze",
        d: "20% Stun on S1",
        f: m => ({
          ...m,
          eff: "stun",
          effChance: 20
        })
      }],
      15: [{
        n: "Judgment",
        d: "+50% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.5).toFixed(3)
        })
      }, {
        n: "Overload",
        d: "AoE splash",
        f: m => ({
          ...m,
          aoe: true,
          power: +(m.power * 0.7).toFixed(3)
        })
      }]
    },
    1: {
      5: [{
        n: "Wide Arc",
        d: "+15% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.15).toFixed(3)
        })
      }, {
        n: "Slow Pulse",
        d: "+20% SPD Down",
        f: m => ({
          ...m,
          effChance: (m.effChance || 30) + 20
        })
      }],
      10: [{
        n: "Cascade",
        d: "+25% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.25).toFixed(3)
        })
      }, {
        n: "CR Delay",
        d: "CR -15%",
        f: m => ({
          ...m,
          crDelay: 15
        })
      }],
      15: [{
        n: "Tempest",
        d: "+45% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.45).toFixed(3)
        })
      }, {
        n: "Storm Eye",
        d: "-2 CD",
        f: m => ({
          ...m,
          cd: Math.max(1, m.cd - 2)
        })
      }]
    },
    2: {
      5: [{
        n: "Thunder God",
        d: "+15% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.15).toFixed(3)
        })
      }, {
        n: "Shock Wave",
        d: "+15% Stun",
        f: m => ({
          ...m,
          effChance: (m.effChance || 40) + 15
        })
      }],
      10: [{
        n: "Wrath",
        d: "+30% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.3).toFixed(3)
        })
      }, {
        n: "CR Push",
        d: "+20% self CR",
        f: m => ({
          ...m,
          crPush: 20
        })
      }],
      15: [{
        n: "Annihilation",
        d: "+50% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.5).toFixed(3)
        })
      }, {
        n: "Perma-stun",
        d: "60% Stun -2CD",
        f: m => ({
          ...m,
          effChance: 60,
          cd: Math.max(2, m.cd - 2)
        })
      }]
    }
  }
}, {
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
  branches: {
    0: {
      5: [{
        n: "Scorch",
        d: "+18% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.18).toFixed(3)
        })
      }, {
        n: "Ember",
        d: "Burn +1t",
        f: m => ({
          ...m,
          burnDur: (m.burnDur || 3) + 1
        })
      }],
      10: [{
        n: "Blaze",
        d: "+28% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.28).toFixed(3)
        })
      }, {
        n: "Melt",
        d: "-15% DEF on burn",
        f: m => ({
          ...m,
          defShred: 15
        })
      }],
      15: [{
        n: "Inferno",
        d: "+50% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.5).toFixed(3)
        })
      }, {
        n: "Ignition",
        d: "Explode burns",
        f: m => ({
          ...m,
          detonates: true
        })
      }]
    },
    1: {
      5: [{
        n: "Impact",
        d: "+15% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.15).toFixed(3)
        })
      }, {
        n: "Shatter",
        d: "+10% CRT",
        f: m => ({
          ...m,
          bonusCrit: (m.bonusCrit || 0) + 10
        })
      }],
      10: [{
        n: "Devastate",
        d: "+30% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.3).toFixed(3)
        })
      }, {
        n: "Execute",
        d: "+40% vs <30% HP",
        f: m => ({
          ...m,
          execute: 40
        })
      }],
      15: [{
        n: "Obliterate",
        d: "+50% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.5).toFixed(3)
        })
      }, {
        n: "Meteor Shower",
        d: "AoE -2CD",
        f: m => ({
          ...m,
          aoe: true,
          cd: Math.max(2, m.cd - 2),
          power: +(m.power * 0.6).toFixed(3)
        })
      }]
    },
    2: {
      5: [{
        n: "Wildfire",
        d: "+15% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.15).toFixed(3)
        })
      }, {
        n: "Spread",
        d: "+15% burn",
        f: m => ({
          ...m,
          effChance: (m.effChance || 85) + 15
        })
      }],
      10: [{
        n: "Firestorm",
        d: "+25% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.25).toFixed(3)
        })
      }, {
        n: "Ash",
        d: "DEF-20%",
        f: m => ({
          ...m,
          defShred: 20
        })
      }],
      15: [{
        n: "Apocalypse",
        d: "+45% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.45).toFixed(3)
        })
      }, {
        n: "Purgatory",
        d: "-2CD +burn dur",
        f: m => ({
          ...m,
          cd: Math.max(2, m.cd - 2),
          burnDur: (m.burnDur || 3) + 2
        })
      }]
    }
  }
}, {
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
  branches: {
    0: {
      5: [{
        n: "Phase",
        d: "+18% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.18).toFixed(3)
        })
      }, {
        n: "Flicker",
        d: "+15% CRT",
        f: m => ({
          ...m,
          bonusCrit: (m.bonusCrit || 0) + 15
        })
      }],
      10: [{
        n: "Warp",
        d: "+28% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.28).toFixed(3)
        })
      }, {
        n: "Mirage",
        d: "+20% CR push",
        f: m => ({
          ...m,
          crPush: 20
        })
      }],
      15: [{
        n: "Dimension",
        d: "+50% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.5).toFixed(3)
        })
      }, {
        n: "Shadow Kill",
        d: "+30% CDM",
        f: m => ({
          ...m,
          bonusCritD: (m.bonusCritD || 0) + 30
        })
      }]
    },
    1: {
      5: [{
        n: "Blur",
        d: "+15% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.15).toFixed(3)
        })
      }, {
        n: "Afterimage",
        d: "2x dodge",
        f: m => ({
          ...m,
          doubleDodge: true
        })
      }],
      10: [{
        n: "Vanish",
        d: "+25% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.25).toFixed(3)
        })
      }, {
        n: "Stealth",
        d: "+25% CDM",
        f: m => ({
          ...m,
          bonusCritD: (m.bonusCritD || 0) + 25
        })
      }],
      15: [{
        n: "Phantom",
        d: "+45% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.45).toFixed(3)
        })
      }, {
        n: "Assassinate",
        d: "-2CD",
        f: m => ({
          ...m,
          cd: Math.max(1, m.cd - 2)
        })
      }]
    },
    2: {
      5: [{
        n: "Tear",
        d: "+15% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.15).toFixed(3)
        })
      }, {
        n: "Warp Field",
        d: "+CR delay",
        f: m => ({
          ...m,
          effChance: (m.effChance || 60) + 20
        })
      }],
      10: [{
        n: "Rift",
        d: "+30% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.3).toFixed(3)
        })
      }, {
        n: "Collapse",
        d: "25% Stun",
        f: m => ({
          ...m,
          eff2: "stun",
          eff2Chance: 25
        })
      }],
      15: [{
        n: "Oblivion",
        d: "+50% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.5).toFixed(3)
        })
      }, {
        n: "Event Horizon",
        d: "-3CD",
        f: m => ({
          ...m,
          cd: Math.max(2, m.cd - 3)
        })
      }]
    }
  }
}, {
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
  branches: {
    0: {
      5: [{
        n: "Temper",
        d: "+18% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.18).toFixed(3)
        })
      }, {
        n: "Counter",
        d: "10% counter",
        f: m => ({
          ...m,
          counterChance: 10
        })
      }],
      10: [{
        n: "Harden",
        d: "+28% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.28).toFixed(3)
        })
      }, {
        n: "Fortify",
        d: "+15% DEF",
        f: m => ({
          ...m,
          defScale: 1.15
        })
      }],
      15: [{
        n: "Titan",
        d: "+50% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.5).toFixed(3)
        })
      }, {
        n: "Unbreakable",
        d: "+8% DMG reduce",
        f: m => ({
          ...m,
          dmgReduce: 8
        })
      }]
    },
    1: {
      5: [{
        n: "Thick Skin",
        d: "+DEF buff",
        f: m => ({
          ...m,
          buffMult: 1.2
        })
      }, {
        n: "Reflect",
        d: "20% reflect",
        f: m => ({
          ...m,
          reflectPct: 20
        })
      }],
      10: [{
        n: "Fortress",
        d: "+50% buff",
        f: m => ({
          ...m,
          buffMult: 1.5
        })
      }, {
        n: "Taunt",
        d: "Draw aggro",
        f: m => ({
          ...m,
          taunt: true
        })
      }],
      15: [{
        n: "Aegis",
        d: "+100% buff -2CD",
        f: m => ({
          ...m,
          buffMult: 2.0,
          cd: Math.max(1, m.cd - 2)
        })
      }, {
        n: "Immunity",
        d: "Cleanse",
        f: m => ({
          ...m,
          cleanse: true
        })
      }]
    },
    2: {
      5: [{
        n: "Tremor",
        d: "+15% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.15).toFixed(3)
        })
      }, {
        n: "Aftershock",
        d: "+15% Stun",
        f: m => ({
          ...m,
          effChance: (m.effChance || 25) + 15
        })
      }],
      10: [{
        n: "Fissure",
        d: "+25% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.25).toFixed(3)
        })
      }, {
        n: "CR Delay",
        d: "CR-20%",
        f: m => ({
          ...m,
          crDelay: 20
        })
      }],
      15: [{
        n: "Cataclysm",
        d: "+45% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.45).toFixed(3)
        })
      }, {
        n: "Earth Shatter",
        d: "-3CD",
        f: m => ({
          ...m,
          cd: Math.max(2, m.cd - 3)
        })
      }]
    }
  }
}, {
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
  branches: {
    0: {
      5: [{
        n: "Siphon",
        d: "+18% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.18).toFixed(3)
        })
      }, {
        n: "Leech",
        d: "+8% drain",
        f: m => ({
          ...m,
          drainPct: (m.drainPct || 15) + 8
        })
      }],
      10: [{
        n: "Devour",
        d: "+30% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.3).toFixed(3)
        })
      }, {
        n: "Regen",
        d: "5%HP/turn",
        f: m => ({
          ...m,
          regen: 5
        })
      }],
      15: [{
        n: "Consume",
        d: "+50% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.5).toFixed(3)
        })
      }, {
        n: "Soul Link",
        d: "+drain+heal",
        f: m => ({
          ...m,
          drainPct: (m.drainPct || 15) + 15,
          regen: 3
        })
      }]
    },
    1: {
      5: [{
        n: "Curse",
        d: "+15% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.15).toFixed(3)
        })
      }, {
        n: "Decay",
        d: "+1 poison dur",
        f: m => ({
          ...m,
          poisonDur: (m.poisonDur || 3) + 1
        })
      }],
      10: [{
        n: "Plague",
        d: "+25% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.25).toFixed(3)
        })
      }, {
        n: "Weakness",
        d: "-ATK debuff",
        f: m => ({
          ...m,
          atkDebuff: 15
        })
      }],
      15: [{
        n: "Pestilence",
        d: "+45% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.45).toFixed(3)
        })
      }, {
        n: "Death Mark",
        d: "-2CD",
        f: m => ({
          ...m,
          cd: Math.max(1, m.cd - 2)
        })
      }]
    },
    2: {
      5: [{
        n: "Abyss",
        d: "+15% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.15).toFixed(3)
        })
      }, {
        n: "Deep Drain",
        d: "+10% drain",
        f: m => ({
          ...m,
          drainPct: (m.drainPct || 12) + 10
        })
      }],
      10: [{
        n: "Void Maw",
        d: "+30% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.3).toFixed(3)
        })
      }, {
        n: "Soul Rip",
        d: "40% Heal Block",
        f: m => ({
          ...m,
          eff2: "heal_block",
          eff2Chance: 40
        })
      }],
      15: [{
        n: "Rapture",
        d: "+50% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.5).toFixed(3)
        })
      }, {
        n: "Eternity",
        d: "-3CD",
        f: m => ({
          ...m,
          cd: Math.max(2, m.cd - 3)
        })
      }]
    }
  }
}, {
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
  branches: {
    0: {
      5: [{
        n: "Toxin",
        d: "+18% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.18).toFixed(3)
        })
      }, {
        n: "Numb",
        d: "15% SPD Down",
        f: m => ({
          ...m,
          eff2: "spd_down",
          eff2Chance: 15
        })
      }],
      10: [{
        n: "Viper",
        d: "+28% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.28).toFixed(3)
        })
      }, {
        n: "Corrode",
        d: "DEF -15%",
        f: m => ({
          ...m,
          defShred: 15
        })
      }],
      15: [{
        n: "Lethal",
        d: "+50% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.5).toFixed(3)
        })
      }, {
        n: "Pandemic",
        d: "Spread poison",
        f: m => ({
          ...m,
          spreadPoison: true
        })
      }]
    },
    1: {
      5: [{
        n: "Gas",
        d: "+15% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.15).toFixed(3)
        })
      }, {
        n: "Miasma",
        d: "+1 poison dur",
        f: m => ({
          ...m,
          poisonDur: (m.poisonDur || 3) + 1
        })
      }],
      10: [{
        n: "Toxic",
        d: "+25% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.25).toFixed(3)
        })
      }, {
        n: "Weaken",
        d: "ATK-20%",
        f: m => ({
          ...m,
          atkDebuff: 20
        })
      }],
      15: [{
        n: "Blight",
        d: "+45% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.45).toFixed(3)
        })
      }, {
        n: "Suffocate",
        d: "-2CD",
        f: m => ({
          ...m,
          cd: Math.max(1, m.cd - 2)
        })
      }]
    },
    2: {
      5: [{
        n: "Eruption",
        d: "+15% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.15).toFixed(3)
        })
      }, {
        n: "Decay",
        d: "+15% per debuff",
        f: m => ({
          ...m,
          debuffMult: .5
        })
      }],
      10: [{
        n: "Pandemic",
        d: "+30% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.3).toFixed(3)
        })
      }, {
        n: "Necrosis",
        d: "Keeps half the Poison",
        f: m => ({
          ...m,
          keepPoison: true
        })
      }],
      15: [{
        n: "Extinction",
        d: "+50% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.5).toFixed(3)
        })
      }, {
        n: "Omega Plague",
        d: "-3CD",
        f: m => ({
          ...m,
          cd: Math.max(2, m.cd - 3)
        })
      }]
    }
  }
}, {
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
  branches: {
    0: {
      5: [{
        n: "Boulder",
        d: "+18% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.18).toFixed(3)
        })
      }, {
        n: "Crush",
        d: "+10% DEF ignore",
        f: m => ({
          ...m,
          defIgnore: 10
        })
      }],
      10: [{
        n: "Landslide",
        d: "+28% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.28).toFixed(3)
        })
      }, {
        n: "Provoke",
        d: "30% Provoke",
        f: m => ({
          ...m,
          provoke: 30
        })
      }],
      15: [{
        n: "Earthquake",
        d: "+50% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.5).toFixed(3)
        })
      }, {
        n: "Colossus",
        d: "+4% max HP",
        f: m => ({
          ...m,
          hpScale: 4
        })
      }]
    },
    1: {
      5: [{
        n: "Granite",
        d: "+reflect",
        f: m => ({
          ...m,
          reflectPct: (m.reflectPct || 30) + 10
        })
      }, {
        n: "Endure",
        d: "+1 turn",
        f: m => ({
          ...m,
          buffDur: (m.buffDur || 3) + 1
        })
      }],
      10: [{
        n: "Diamond",
        d: "+20% reflect",
        f: m => ({
          ...m,
          reflectPct: (m.reflectPct || 30) + 20
        })
      }, {
        n: "Absorb",
        d: "+heal 10%",
        f: m => ({
          ...m,
          healPct: 10
        })
      }],
      15: [{
        n: "Immovable",
        d: "Mega reflect -2CD",
        f: m => ({
          ...m,
          reflectPct: (m.reflectPct || 30) + 30,
          cd: Math.max(1, m.cd - 2)
        })
      }, {
        n: "Rebirth",
        d: "Revive once",
        f: m => ({
          ...m,
          revive: true
        })
      }]
    },
    2: {
      5: [{
        n: "Rumble",
        d: "+15% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.15).toFixed(3)
        })
      }, {
        n: "Quake",
        d: "+15% stun",
        f: m => ({
          ...m,
          effChance: (m.effChance || 30) + 15
        })
      }],
      10: [{
        n: "Seismic",
        d: "+25% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.25).toFixed(3)
        })
      }, {
        n: "CR Delay",
        d: "-20% CR",
        f: m => ({
          ...m,
          crDelay: 20
        })
      }],
      15: [{
        n: "Tectonic",
        d: "+45% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.45).toFixed(3)
        })
      }, {
        n: "World End",
        d: "-3CD",
        f: m => ({
          ...m,
          cd: Math.max(2, m.cd - 3)
        })
      }]
    }
  }
}, {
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
  branches: {
    0: {
      5: [{
        n: "Meteor",
        d: "+18% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.18).toFixed(3)
        })
      }, {
        n: "Twinkle",
        d: "+15% CRT",
        f: m => ({
          ...m,
          bonusCrit: (m.bonusCrit || 0) + 15
        })
      }],
      10: [{
        n: "Comet",
        d: "+28% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.28).toFixed(3)
        })
      }, {
        n: "Light Speed",
        d: "+15 SPD",
        f: m => ({
          ...m,
          spdBonus: 15
        })
      }],
      15: [{
        n: "Celestial",
        d: "+50% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.5).toFixed(3)
        })
      }, {
        n: "Black Hole",
        d: "CR delay 25%",
        f: m => ({
          ...m,
          crDelay: 25
        })
      }]
    },
    1: {
      5: [{
        n: "Nova",
        d: "+15% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.15).toFixed(3)
        })
      }, {
        n: "Cosmic Ray",
        d: "+10% CRT",
        f: m => ({
          ...m,
          bonusCrit: (m.bonusCrit || 0) + 10
        })
      }],
      10: [{
        n: "Pulsar",
        d: "+25% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.25).toFixed(3)
        })
      }, {
        n: "Gravity",
        d: "CR delay 15%",
        f: m => ({
          ...m,
          crDelay: 15
        })
      }],
      15: [{
        n: "Quasar",
        d: "+45% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.45).toFixed(3)
        })
      }, {
        n: "Wormhole",
        d: "-2CD",
        f: m => ({
          ...m,
          cd: Math.max(1, m.cd - 2)
        })
      }]
    },
    2: {
      5: [{
        n: "Gamma",
        d: "+15% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.15).toFixed(3)
        })
      }, {
        n: "Flare",
        d: "+10% CDM",
        f: m => ({
          ...m,
          bonusCritD: (m.bonusCritD || 0) + 10
        })
      }],
      10: [{
        n: "Hypernova",
        d: "+30% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.3).toFixed(3)
        })
      }, {
        n: "Collapse",
        d: "+20% CDM",
        f: m => ({
          ...m,
          bonusCritD: (m.bonusCritD || 0) + 20
        })
      }],
      15: [{
        n: "Big Bang",
        d: "+50% -3CD",
        f: m => ({
          ...m,
          power: +(m.power * 1.5).toFixed(3),
          cd: Math.max(3, m.cd - 3)
        })
      }, {
        n: "Infinity",
        d: "+40% CDM",
        f: m => ({
          ...m,
          bonusCritD: (m.bonusCritD || 0) + 40
        })
      }]
    }
  }
}, {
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
  branches: {
    0: {
      5: [{
        n: "Fang",
        d: "+18% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.18).toFixed(3)
        })
      }, {
        n: "Bleed",
        d: "+5% drain",
        f: m => ({
          ...m,
          drainPct: (m.drainPct || 18) + 5
        })
      }],
      10: [{
        n: "Predator",
        d: "+28% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.28).toFixed(3)
        })
      }, {
        n: "Hunger",
        d: "+10% drain",
        f: m => ({
          ...m,
          drainPct: (m.drainPct || 18) + 10
        })
      }],
      15: [{
        n: "Apex",
        d: "+50% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.5).toFixed(3)
        })
      }, {
        n: "Vampiric",
        d: "Heal 20% HP per kill",
        f: m => ({
          ...m,
          healOnKill: true
        })
      }]
    },
    1: {
      5: [{
        n: "Crimson",
        d: "+15% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.15).toFixed(3)
        })
      }, {
        n: "Tide",
        d: "+8% drain",
        f: m => ({
          ...m,
          drainPct: (m.drainPct || 12) + 8
        })
      }],
      10: [{
        n: "Blood Bath",
        d: "+25% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.25).toFixed(3)
        })
      }, {
        n: "Life Tap",
        d: "Self heal 8%",
        f: m => ({
          ...m,
          selfHeal: 8
        })
      }],
      15: [{
        n: "Tsunami",
        d: "+45% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.45).toFixed(3)
        })
      }, {
        n: "Bloodlust",
        d: "-2CD",
        f: m => ({
          ...m,
          cd: Math.max(1, m.cd - 2)
        })
      }]
    },
    2: {
      5: [{
        n: "Offering",
        d: "+15% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.15).toFixed(3)
        })
      }, {
        n: "Blood Price",
        d: "-5% HP cost",
        f: m => ({
          ...m,
          hpCostReduce: 5
        })
      }],
      10: [{
        n: "Immolate",
        d: "+30% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.3).toFixed(3)
        })
      }, {
        n: "Martyr",
        d: "+20% CDM",
        f: m => ({
          ...m,
          bonusCritD: (m.bonusCritD || 0) + 20
        })
      }],
      15: [{
        n: "Ragnarok",
        d: "+50% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.5).toFixed(3)
        })
      }, {
        n: "Phoenix Blood",
        d: "Revive 30%",
        f: m => ({
          ...m,
          revive: true
        })
      }]
    }
  }
}, {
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
  branches: {
    0: {
      5: [{
        n: "Flux",
        d: "+18% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.18).toFixed(3)
        })
      }, {
        n: "Madness",
        d: "+15% EFF",
        f: m => ({
          ...m,
          bonusEff: (m.bonusEff || 0) + 15
        })
      }],
      10: [{
        n: "Disorder",
        d: "+28% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.28).toFixed(3)
        })
      }, {
        n: "Insanity",
        d: "+20% stun",
        f: m => ({
          ...m,
          effChance: (m.effChance || 20) + 20
        })
      }],
      15: [{
        n: "Anarchy",
        d: "+50% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.5).toFixed(3)
        })
      }, {
        n: "Void Rift",
        d: "Multi-debuff",
        f: m => ({
          ...m,
          multiDebuff: true
        })
      }]
    },
    1: {
      5: [{
        n: "Distortion",
        d: "+15% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.15).toFixed(3)
        })
      }, {
        n: "Warp",
        d: "+20% CR delay",
        f: m => ({
          ...m,
          effChance: (m.effChance || 50) + 20
        })
      }],
      10: [{
        n: "Anomaly",
        d: "+25% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.25).toFixed(3)
        })
      }, {
        n: "Time Stop",
        d: "25% Stun",
        f: m => ({
          ...m,
          eff2: "stun",
          eff2Chance: 25
        })
      }],
      15: [{
        n: "Paradox",
        d: "+45% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.45).toFixed(3)
        })
      }, {
        n: "Dim Rip",
        d: "-3CD",
        f: m => ({
          ...m,
          cd: Math.max(2, m.cd - 3)
        })
      }]
    },
    2: {
      5: [{
        n: "Rift",
        d: "+15% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.15).toFixed(3)
        })
      }, {
        n: "Gravity",
        d: "+15% stun",
        f: m => ({
          ...m,
          effChance: (m.effChance || 30) + 15
        })
      }],
      10: [{
        n: "Collapse",
        d: "+30% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.3).toFixed(3)
        })
      }, {
        n: "Mind Break",
        d: "+20% EFF",
        f: m => ({
          ...m,
          bonusEff: (m.bonusEff || 0) + 20
        })
      }],
      15: [{
        n: "Omega",
        d: "+50% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.5).toFixed(3)
        })
      }, {
        n: "Reality Warp",
        d: "All debuffs",
        f: m => ({
          ...m,
          multiDebuff: true
        })
      }]
    }
  }
}, {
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
  branches: {
    0: {
      5: [{
        n: "Haunt",
        d: "+18% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.18).toFixed(3)
        })
      }, {
        n: "Dread",
        d: "+20% EFF",
        f: m => ({
          ...m,
          bonusEff: (m.bonusEff || 0) + 20
        })
      }],
      10: [{
        n: "Terror",
        d: "+28% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.28).toFixed(3)
        })
      }, {
        n: "Paranoia",
        d: "+25% SPD Down",
        f: m => ({
          ...m,
          effChance: (m.effChance || 25) + 25
        })
      }],
      15: [{
        n: "Insomnia",
        d: "+50% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.5).toFixed(3)
        })
      }, {
        n: "Madness",
        d: "Multi-debuff",
        f: m => ({
          ...m,
          multiDebuff: true
        })
      }]
    },
    1: {
      5: [{
        n: "Veil",
        d: "+15% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.15).toFixed(3)
        })
      }, {
        n: "Confuse",
        d: "+15% ATK Down",
        f: m => ({
          ...m,
          effChance: (m.effChance || 40) + 15
        })
      }],
      10: [{
        n: "Illusion",
        d: "+25% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.25).toFixed(3)
        })
      }, {
        n: "Mirage",
        d: "CR delay 20%",
        f: m => ({
          ...m,
          crDelay: 20
        })
      }],
      15: [{
        n: "Phantom",
        d: "+45% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.45).toFixed(3)
        })
      }, {
        n: "Sleep Walk",
        d: "-2CD",
        f: m => ({
          ...m,
          cd: Math.max(1, m.cd - 2)
        })
      }]
    },
    2: {
      5: [{
        n: "Psyche",
        d: "+15% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.15).toFixed(3)
        })
      }, {
        n: "Fear",
        d: "+15% stun",
        f: m => ({
          ...m,
          effChance: (m.effChance || 35) + 15
        })
      }],
      10: [{
        n: "Delirium",
        d: "+30% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.3).toFixed(3)
        })
      }, {
        n: "Hex",
        d: "+heal block",
        f: m => ({
          ...m,
          eff2: "heal_block",
          eff2Chance: 40
        })
      }],
      15: [{
        n: "Oblivion",
        d: "+50% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.5).toFixed(3)
        })
      }, {
        n: "Dream Cage",
        d: "60% Stun -2CD",
        f: m => ({
          ...m,
          effChance: 60,
          cd: Math.max(2, m.cd - 2)
        })
      }]
    }
  }
}, {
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
        d: "Clone death auto-triggers 80% bomb",
        f: m => ({
          ...m,
          deathBombPct: 80
        })
      }, {
        n: "Phantom Inheritance",
        d: "Post-detonate: shield 20% dealt + ATK Up",
        f: m => ({
          ...m,
          detonateShieldPct: 20,
          detonateAtkUp: true
        })
      }]
    }
  }
}];
const SCHOOL_MAP = Object.fromEntries(MARTIAL_SCHOOLS.map(s => [s.id, s]));
const T2_SKILL_LIB = (() => {
  const lib = {};
  const schools = MARTIAL_SCHOOLS;
  const n = schools.length;
  const COMBO_PREFIX = ["Divine", "Shadow", "Storm", "Void", "Crimson", "Celestial", "Phantom", "Primal", "Eternal", "Infernal"];
  const COMBO_SUFFIX = ["Strike", "Wave", "Burst", "Rend", "Crash", "Pulse", "Dance", "Fury", "Chain", "Rift"];
  const COMBO_ICONS = ["⚡", "🔥", "💨", "🪨", "🌑", "🐍", "⛰", "⭐", "🩸", "🔮", "☄", "💀", "🌊", "🌀", "💥", "🌟", "❄", "🌋", "⬛", "💫"];
  function genT2(sA, sB, slot, idxA, idxB, pairIdx) {
    const isSelf = idxA === idxB;
    const prefix = sA;
    const secondary = sB;
    const nameA = prefix.name.split(' ')[0] || prefix.name.slice(0, 5);
    const nameB = secondary.name.split(' ')[0] || secondary.name.slice(0, 5);
    const cName = isSelf ? `${nameA} Mastery` : `${nameA}·${nameB}`;
    const selfBonus = isSelf ? 1.05 : 1.0;
    const t2Bonus = 1.12;
    const basePow = ((prefix.power || 1) * 0.6 + (secondary.power || 1) * 0.4) * t2Bonus * selfBonus;
    const baseCd = slot === 0 ? 0 : Math.max(1, Math.floor((prefix.cd || 0) * 0.9));
    const isAoe = prefix.aoe || secondary.aoe && Math.abs(pairIdx % 3) === 2;
    let eff = prefix.eff || secondary.eff || null;
    let effChance = (prefix.effChance || 0) + (secondary.effChance || 0) * 0.3;
    if (!eff && secondary.eff) {
      eff = secondary.eff;
      effChance = secondary.effChance || 20;
    }
    const type = prefix.type || "atk";
    const iconPool = [prefix.icon, secondary.icon, ...COMBO_ICONS];
    const icon = prefix.icon;
    const effDesc = eff ? ` [${EFFECTS[eff]?.name || eff}]` : "";
    const aoeDesc = isAoe ? " AoE" : "";
    const desc = `T2: ${cName}${aoeDesc}${effDesc}`;
    const skId = `t2_${idxA}_${idxB}_${slot}_${pairIdx}`;
    let proactiveHeal = 0,
      proactiveShield = 0;
    const proRoll = (idxA * 7 + idxB * 13 + slot * 5 + pairIdx * 11) % 10;
    if (proRoll < 2) {
      proactiveHeal = 3 + Math.floor(proRoll * 1.5);
    } else if (proRoll < 3) {
      proactiveShield = 4 + Math.floor(pairIdx % 3) * 2;
    }
    let finalType = type;
    let finalAoe = isAoe;
    let semiAoe = undefined;
    let detonateAll = undefined;
    let stunShieldPct = undefined;
    const poisonIdx = MARTIAL_SCHOOLS.findIndex(s => s.id === "poison");
    const flameIdx = MARTIAL_SCHOOLS.findIndex(s => s.id === "flame");
    const mountainIdx = MARTIAL_SCHOOLS.findIndex(s => s.id === "mountain");
    if (slot === 2 && (idxA === poisonIdx || idxB === poisonIdx)) {
      finalType = "detonate";
      detonateAll = true;
    }
    if (slot === 2 && (idxA === flameIdx || idxB === flameIdx) && !detonateAll) {
      finalType = "semi_aoe_burn";
      finalAoe = false;
      semiAoe = 2;
    }
    if (slot === 2 && (idxA === mountainIdx || idxB === mountainIdx) && !detonateAll && !semiAoe) {
      finalType = "semi_aoe_stun";
      finalAoe = false;
      semiAoe = 2;
      stunShieldPct = 40;
    }
    return {
      id: skId,
      name: cName,
      icon,
      type: finalType,
      power: +basePow.toFixed(3),
      cd: baseCd,
      aoe: finalAoe,
      desc: desc + (proactiveHeal ? ` Heal ${proactiveHeal}%` : "") + (proactiveShield ? ` Shield ${proactiveShield}%` : "") + (detonateAll ? " [Detonate]" : "") + (semiAoe ? " [Semi-AoE]" : ""),
      eff,
      effChance: Math.floor(effChance),
      parentA: {
        school: idxA,
        slot: slot
      },
      parentB: {
        school: idxB,
        slot: pairIdx % 3
      },
      tier: 2,
      proactiveHeal: proactiveHeal || undefined,
      proactiveShield: proactiveShield || undefined,
      semiAoe,
      detonateAll,
      stunShieldPct
    };
  }
  const allT2 = [];
  for (let a = 0; a < n; a++) {
    for (let b = a; b < n; b++) {
      if (a === b) {
        for (let s = 0; s < 3; s++) {
          allT2.push(genT2(schools[a].moves[s], schools[a].moves[s], s, a, b, s));
        }
      } else {
        for (let s = 0; s < 3; s++) {
          for (let k = 0; k < 3; k++) {
            allT2.push(genT2(schools[a].moves[s], schools[b].moves[k], s, a, b, k));
          }
        }
      }
    }
  }
  allT2.forEach(sk => {
    const key = `${sk.parentA.school}_${sk.parentB.school}`;
    if (!lib[key]) lib[key] = [];
    lib[key].push(sk);
  });
  lib._all = allT2;
  function genBranches(sk) {
    const b = {};
    b[0] = {
      5: [{
        n: "Sharpen",
        d: "+20% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.2).toFixed(3)
        })
      }, {
        n: "Swift",
        d: "+8 SPD",
        f: m => ({
          ...m,
          spdBonus: (m.spdBonus || 0) + 8
        })
      }],
      10: [{
        n: "Precision",
        d: "+30% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.3).toFixed(3)
        })
      }, {
        n: "Lethal",
        d: "+18% CRT +10% CDM",
        f: m => ({
          ...m,
          bonusCrit: (m.bonusCrit || 0) + 18,
          bonusCritD: (m.bonusCritD || 0) + 10
        })
      }],
      15: [{
        n: "Perfect S1",
        d: "+50% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.5).toFixed(3)
        })
      }, {
        n: "Dual Nature",
        d: "+20% dual atk chance",
        f: m => ({
          ...m,
          dualAtkBonus: 20
        })
      }]
    };
    b[1] = {
      5: [{
        n: "Expand",
        d: "+18% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.18).toFixed(3)
        })
      }, {
        n: "Control",
        d: "+15% EFF",
        f: m => ({
          ...m,
          bonusEff: (m.bonusEff || 0) + 15
        })
      }],
      10: [{
        n: "Dominate",
        d: "+28% power +AoE",
        f: m => ({
          ...m,
          power: +(m.power * 1.28).toFixed(3),
          aoe: true
        })
      }, {
        n: "Lockdown",
        d: "CR delay 20%",
        f: m => ({
          ...m,
          crDelay: (m.crDelay || 0) + 20
        })
      }],
      15: [{
        n: "Overwhelm",
        d: "+45% power -2CD",
        f: m => ({
          ...m,
          power: +(m.power * 1.45).toFixed(3),
          cd: Math.max(1, m.cd - 2)
        })
      }, {
        n: "Cascade",
        d: "Multi-debuff chain",
        f: m => ({
          ...m,
          multiDebuff: true
        })
      }]
    };
    b[2] = {
      5: [{
        n: "Charge",
        d: "+15% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.15).toFixed(3)
        })
      }, {
        n: "Recover",
        d: "+8% lifesteal",
        f: m => ({
          ...m,
          lifestealBonus: 8
        })
      }],
      10: [{
        n: "Unleash",
        d: "+35% power",
        f: m => ({
          ...m,
          power: +(m.power * 1.35).toFixed(3)
        })
      }, {
        n: "Harmony",
        d: "+15% CRT +20% CDM",
        f: m => ({
          ...m,
          bonusCrit: (m.bonusCrit || 0) + 15,
          bonusCritD: (m.bonusCritD || 0) + 20
        })
      }],
      15: [{
        n: "Transcend",
        d: "+55% power (T2 bonus kept)",
        f: m => ({
          ...m,
          power: +(m.power * 1.55).toFixed(3)
        })
      }, {
        n: "Pinnacle",
        d: "+30% CDM -3CD",
        f: m => ({
          ...m,
          bonusCritD: (m.bonusCritD || 0) + 30,
          cd: Math.max(2, m.cd - 3)
        })
      }]
    };
    return b;
  }
  lib._branches = genBranches;
  return lib;
})();
function getT2Skills(idxA, idxB) {
  const a = Math.min(idxA, idxB),
    b = Math.max(idxA, idxB);
  return T2_SKILL_LIB[`${a}_${b}`] || [];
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
const ENEMY_EMOJI = {
  hero: "🧙",
  wolf: "\uE064",
  tiger: "\uE065",
  wraith: "\uE066",
  wind: "\uE067",
  dragon: "\uE068",
  thunder_g: "\uE069",
  phoenix: "\uE06A",
  celestial: "\uE06B",
  void_g: "\uE06C",
  ancient: "\uE06D",
  golem: "\uE06E",
  sprite: "\uE06F",
  bat: "\uE070",
  archer: "\uE071",
  hawk: "\uE072",
  serpent: "\uE073",
  shade: "\uE074",
  leech: "\uE075",
  nightmare: "\uE076",
  e_knight: "\uE077",
  e_mage: "\uE078",
  e_healer: "\uE079",
  e_assassin: "\uE07A",
  dream_boss: "\uE07B",
  hb_drake: "\uE07C",
  hb_wyvern: "\uE07D",
  hb_guardian: "\uE07E",
  hb_tortoise: "\uE07F",
  hb_phoenix: "\uE080",
  hb_wind: "\uE081",
  hb_shadow: "\uE082",
  hb_wraith: "\uE083"
};
const ENEMY_ICON_UNKNOWN = "\uE084";
const ELITE_EMOJI = ENEMY_EMOJI;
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
  if (seals.includes("fury")) o.atk = Math.round(o.atk * 1.25);
  if (seals.includes("bulwark")) {
    const k = 1.3;
    o.hp = Math.round(o.hp * k);
    o.maxHp = Math.round(o.maxHp * k);
    if (o.maxShield) {
      o.shield = Math.round(o.shield * k);
      o.maxShield = Math.round(o.maxShield * k);
    }
  }
  if (seals.includes("haste")) o.spd = Math.round(o.spd * 1.15);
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
  if (n && ri < cap && _globalRng.chance(4 * n)) ri++;
  return RARITIES[Math.min(ri, cap)];
}
function makeHuntLoot(huntGroup, diffIdx, stage, hunt) {
  const loots = [];
  const setPool = huntGroup.sets;
  const setId = hunt && setPool.includes(hunt.set) ? hunt.set : null;
  const count = diffIdx >= 2 ? rng(2, 3) : rng(1, 2);
  for (let i = 0; i < count; i++) loots.push(makeEquip(stage, "endless", {
    rarity: rollHuntRarity(diffIdx, hunt?.seals),
    setId: setId || _globalRng.pick(setPool)
  }));
  if (_globalRng.chance(1.5)) loots.push(makeEnhanceStone());
  if (_globalRng.chance(0.8)) loots.push(makeReforgeStone());
  return loots;
}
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
const STAGE_BG = ["radial-gradient(ellipse at 30% 70%,rgba(60,120,50,.12),transparent 50%)", "radial-gradient(ellipse at 20% 80%,rgba(50,90,160,.12),transparent 50%)", "radial-gradient(ellipse at 50% 50%,rgba(160,90,40,.1),transparent 55%)", "radial-gradient(ellipse at 35% 45%,rgba(90,50,140,.12),transparent 50%)", "radial-gradient(ellipse at 40% 60%,rgba(140,45,45,.1),transparent 50%)", "radial-gradient(ellipse at 25% 75%,rgba(35,110,150,.12),transparent 50%)", "radial-gradient(ellipse at 50% 30%,rgba(180,160,55,.08),transparent 50%)", "radial-gradient(ellipse at 70% 40%,rgba(110,35,110,.1),transparent 50%)", "radial-gradient(ellipse at 30% 50%,rgba(55,55,110,.12),transparent 50%)", "radial-gradient(ellipse at 50% 50%,rgba(200,165,55,.08),transparent 40%)"];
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
const BLESS_PATHS = ["Offense", "Defense", "Speed"];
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
}, v => `+${v.dmgPct}% DMG`), _b("b1.2", "Guard", "\uE02C", {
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
}, v => `+${v.dodgeChance}% dodge`), _b("b3.1", "First Guard", "\uE036", {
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
}, v => `Once per battle, heal ${v.lowHeal}% max HP at the start of your turn`, 1), _b("b5.2", "Hold Firm", "\uE02D", {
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
function rollRarity(stage = 1, mode = "normal") {
  const boost = (mode === "endless" ? 3 : 0) + Math.floor((stage - 1) / 3);
  const w = [0, 24 + boost, 18 + boost, 11 + boost, 5 + boost * .5, 2 + boost * .1].map(v => Math.min(v, 45));
  w[0] = Math.max(6, 100 - w.reduce((a, b) => a + b, 0));
  const tot = w.reduce((a, b) => a + b, 0);
  let r = _globalRng.next() * tot;
  for (let i = 0; i < RARITIES.length; i++) {
    r -= w[i];
    if (r <= 0) return RARITIES[i];
  }
  return RARITIES[0];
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
  const activeSetPool = EQUIP_SETS.filter(s => s.id !== "vitality" && s.b2);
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
  let rarity = rollRarity(stage, mode);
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
  return !!(e && e.type === "equip" && e.level >= 15 && e.allSubStats?.[i] && (e.reforgedSub == null || e.reforgedSub === i) && key !== e.mainStat && STAT_INCREASE[key] && !e.allSubStats.some((s, j) => j !== i && s.key === key));
}
function reforgeLine(e, i, key, rnd) {
  const q = reforgeCeil(e, i),
    [lo, hi] = lineRange(e.rarity, key, e.allSubStats[i].rolls || 0);
  return {
    ...e,
    reforgedSub: i,
    rfQ: q,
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
const SPD_BASE = 1000;
function spdTier(spd) {
  if (spd >= 160) return 4;
  if (spd >= 130) return 3;
  if (spd >= 100) return 2;
  return 1;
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
const ART_K = {
  spd0: .28,
  spdPer: 285,
  def: 1.35,
  defAtk: .35,
  hpAtk: .36,
  hp: .042,
  elem: 1.05
};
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
const HERO_DEF_K = 1000;
const afterDef = (raw, def) => raw * HERO_DEF_K / (HERO_DEF_K + Math.max(0, def));
const DEF_K = 1200;
function enemyDefMult(tgt, move, cs) {
  if (!tgt || !tgt.def) return 1;
  if ((move?.type || "").includes("pierce")) return 1;
  let d = tgt.def;
  if ((tgt.defBuff || 0) > 0) d *= 1.5;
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
  base = Math.floor(base * (1 + cs.dmgPct / 100) * (opts.atkDown ? 0.88 : 1) * (opts.atkUp ? 1.1 : 1) * executeMult(move, opts.tgt) * enemyDefMult(opts.tgt, move, cs) * blessDmgMult(cs, opts, calcSpd(equips, buffs, mastery) + martialPassives(school).spdBonus));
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
  base = Math.floor(base * elemMult(pElem, tElem) * (1 + cs.dmgPct / 100) * (opts.atkDown ? 0.88 : 1) * (opts.atkUp ? 1.1 : 1) * executeMult(move, opts.tgt) * enemyDefMult(opts.tgt, move, cs) * blessDmgMult(cs, opts, calcSpd(equips, buffs, mastery) + martialPassives(school).spdBonus));
  return Math.max(1, base);
}
const ENEMY_SPD_SOFT = 100,
  ENEMY_SPD_OVER = 0.25;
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
  const pSpd = (state.pfx?.spdDown || 0) > 0 ? Math.floor(pBase * 0.8) : pBase;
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
        hp: Math.floor(e.maxHp * 0.3),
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
    if (state.pvp?.seed) _battleSeed = state.pvp.seed;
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
  const curPSpd = () => (pfx.spdDown || 0) > 0 ? Math.floor(pSpdBase * 0.8) : pSpdBase;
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
    hp = Math.floor(maxHp * 0.3);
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
          first: state.pvp?.first || "def"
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
    if (ne.isBoss && !ne.enraged && ne.hp / ne.maxHp < 0.30) {
      ne = {
        ...ne,
        enraged: true,
        atk: Math.floor(ne.atk * 1.5)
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
      if (ne.enraged && !ne.season) rawA = Math.floor(rawA * 1.1);
      if ((ne.atkUp || 0) > 0) rawA = Math.floor(rawA * 1.1);
      if ((ne.atkDown || 0) > 0) rawA = Math.floor(rawA * (1 - (ne.atkDownPct || 12) / 100));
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
          msg: `🔄 Reflect ${r}`,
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
            pcr = Math.max(-50, pcr - 25);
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
    if ((state._playerTurns || 0) === FURY_FROM - 1) log.push({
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
  log = log.slice(-80);
  return {
    ...state,
    pfx,
    hp,
    shield: pShield,
    enemies,
    log,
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
    _statHealed: statHealed
  };
}
const ENEMY_CURVE = {
  hp: [900, 66],
  atk: [110, 22, .33],
  bossHp: .75,
  bossAtk: .8,
  storyHp: .9,
  storyAtk: .08
};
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
  const maxHp = Math.round((isBoss ? (100 + stage * 30 + wave * 8) * ENEMY_CURVE.bossHp : 42 + stage * 14 + wave * 4) * def.hpM * sc.hp);
  const atk = Math.round((isBoss ? (9 + stage * 4.5 + wave * 1.3) * ENEMY_CURVE.bossAtk : 5 + stage * 3.2 + wave * .9) * def.atkM * sc.atk);
  const shield = isBoss && mode === "endless" && stage >= 30 ? Math.round(maxHp * .15) : 0;
  const baseSpdRaw = isBoss ? 88 + stage * 4.5 + wave * 1.0 : 75 + stage * 3.2 + wave * 0.5;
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
    def: Math.round((isBoss ? 2 + stage * 2.5 : 1 + stage * 1.4) * em),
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
const FURY_FROM = 40,
  FURY_STEP = .1;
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
    const k = 1.3;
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
  if (effStage > 3 && enemies.length < 4 && _globalRng.chance(40)) enemies.push(makeElite(effStage, wave, stage, mode, huntEqStage));
  return enemies;
}
function makeElite(effStage, wave, stage, mode, huntEqStage) {
  {
    const ed = _globalRng.pick(ELITE_DEFS);
    const eqS = huntEqStage || stage;
    const m2 = huntEqStage > 0 ? "endless" : mode,
      em = enemyDefEm(eqS, m2),
      sc = enemyScale(eqS, m2);
    const maxHp = Math.round((70 + eqS * 22 + wave * 6) * ed.hpM * sc.hp);
    const baseSpdRaw = 82 + effStage * 3.5;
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
      atk: Math.round((7 + eqS * 4 + wave * 1.1) * ed.atkM * sc.atk),
      spd: spdB,
      def: Math.round((1.5 + stage * 2) * em),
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
  if (_globalRng.chance(8)) return {
    success: false,
    failed: true,
    log: "⚗ Fusion failed! Both arts consumed."
  };
  const roll = _globalRng.next();
  const newCount = roll < 0.10 ? 3 : roll < 0.45 ? 2 : 1;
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
const STYLE_EPITHET = {
  thunder: "Thunder Swordsman",
  flame: "Flame Palm Fighter",
  void: "Void Walker",
  iron: "Iron Guardian",
  heaven: "Canon Chanter",
  poison: "Venom Master",
  mountain: "Mountain Warden",
  star: "Star Seer"
};
function heroEpithet(p) {
  const m = p?.martial;
  if (!m) return "Wanderer";
  if (STYLE_EPITHET[m.schoolId]) return STYLE_EPITHET[m.schoolId];
  const pa = m.moves?.find(x => x.parentA);
  const id = pa ? MARTIAL_SCHOOLS[pa.parentA.school]?.id : null;
  return STYLE_EPITHET[id] || "Wanderer";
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
const STORY_REC = [120, 450, 710, 920, 1180, 1520, 1870, 2120, 2330, 2970];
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
    endlessAt: run.mode === "endless" ? run.stage : run.endlessAt,
    storyAt: run.mode === "normal" ? storyNow(run) : run.storyAt,
    autoDis: run.autoDis || {},
    memento: run.memento || undefined,
    av: run.av || undefined
  };
}
const storyNow = r => r.phase === "victory" || r.stage >= 10 && r.wave >= r.tw && (r.phase === "loot" || r.phase === "loot_ready") ? 1 : r.stage;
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
  seedBattle(hash32(`HOMA:${_userDefinedSeed}:${player.elemId || "x"}:${mode}:${startStage}:${player.cl || 1}:${(player.equips || []).filter(Boolean).length}`));
  const hunt = mode.startsWith("hunt_") ? {
    ...(player._hunt || {
      seals: []
    }),
    el: _globalRng.pick(BOSS_ELEMS)
  } : player._hunt || null;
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
}
const WAVE_REST = 0.5;
function nextWave(s) {
  let {
    stage,
    wave,
    tw,
    mode
  } = s;
  const cl = s.cl || 1;
  wave++;
  const newStage = wave > tw;
  if (newStage && mode?.startsWith?.("hunt_")) return {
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
  if (newStage) {
    stage++;
    wave = 1;
    tw = stageWaves(mode, stage);
  }
  const cs = combatStats(s.equips, s.buffs, s.mastery),
    maxHp = calcMaxHp(s.equips, stage, cl, s.buffs, s.mastery);
  const v = applyWaveSpdVariance(makeWave(stage, wave, tw, mode, s.huntDiff || 0, s.hunt || null), playerSpdOf(s.equips, s.buffs, s.mastery, s.martial));
  const c = initCR(v.adjustedPSpd, v.enemies),
    sh = cs.shieldPct ? Math.floor(maxHp * cs.shieldPct / 100) : 0;
  const ns = {
    ...s,
    stage,
    wave,
    tw,
    maxHp,
    hp: newStage ? maxHp : Math.min(maxHp, s.hp + Math.floor(maxHp * WAVE_REST)),
    enemies: c.enemies,
    pCR: c.pCR,
    phase: newStage ? "transition" : "combat",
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
      msg: newStage ? "--- Stage " + stage + " ---" : `⚔ Wave ${wave}`,
      cls: "sys"
    }]
  };
  if (newStage) return ns;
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
const LS_CAP = 0.35;
const CLONE_BOMB_LV = 1.1;
const STACK_POISON = 3;
const CLONE_INFUSE = 1.2;
const phantomMods = (mart, s3) => ({
  ...s3,
  bonusCloneBombPct: mart?.moves?.[0]?.bonusCloneBombPct,
  overloadBombBonus: mart?.moves?.[1]?.overloadBombBonus,
  bonusCloneDur: mart?.moves?.[1]?.bonusCloneDur,
  immortalHealPct: mart?.moves?.[1]?.immortalHealPct
});
const cloneBombMult = (mart, s3) => (s3.bombMult || 1.6) * (1 + CLONE_BOMB_LV * (s3.skillLv || 0)) * (RARITY_MULT[mart?.rarity] || 1);
function martialBranches(martial) {
  if (!martial) return null;
  return (martial.tier || 1) >= 2 ? T2_SKILL_LIB._branches(martial) : SCHOOL_MAP[martial.schoolId]?.branches || null;
}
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
  if (s.mode !== "pvp") return withFx(s, x => retarget(_executeSkill(retarget(x), mi)));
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
  const branchOnHit = ne => {
    if (ne.hp <= 0) {
      if (move.healOnKill) kills++;
      return ne;
    }
    const chance = c => combatChance(Math.max(Math.min(c, 15), c + eff - (ne.res || 0)));
    const crHit = move.crDelay && !ne.held?.cr_delay ? chance(60) : false;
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
      atkDownPct: Math.max(ne.atkDownPct || 12, move.atkDebuff)
    } : {
      ...ne,
      atkDown: 2,
      atkDownPct: Math.max(ne.atkDownPct || 12, move.atkDebuff)
    };
    if (move.eff2 && move.eff2Chance) ne = applyEnemyEffect(ne, move.eff2, move.eff2Chance + eff, 0, cs);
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
      const dd = Math.floor((ne.dotDmg || 5) * ne.poisonStacks * 2);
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
      const dd = Math.floor((ne.dotDmg || 5) * ne.dotTurns * 2);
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
    if ((ne.defBreakTurns || 0) > 0) d = Math.floor(d * 1.5);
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
    return branchOnHit(ne);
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
        msg: `🔄 Reflect: −${r} HP`,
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
        const sh = Math.floor(baseBomb * hk * move.detonateShieldPct / 100);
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
function genLoot(s) {
  const isHunt = s.mode?.startsWith?.("hunt_");
  const boss = s.wave === s.tw;
  if (isHunt && !boss) {
    const modeInfo = MODES[s.mode] || MODES.normal;
    const gold = Math.floor(rng(2, 5) * (modeInfo.goldMult || 1));
    const expGain = Math.floor(rng(5, 12) * (modeInfo.expMult || 1));
    const masteryGain = Math.floor(4 + 1 * 3);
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
    const expGain = Math.floor(rng(15, 35) * (modeInfo.expMult || 1));
    const masteryGain = Math.floor(8 + s.stage * 3);
    return {
      loots,
      gold,
      expGain,
      masteryGain
    };
  }
  const loots = [];
  const lr = lootRNG(s.stage, s.wave);
  const itemCount = lr.chance(65) ? 1 : 2;
  for (let i = 0; i < itemCount; i++) {
    const roll = lr.next() * 100;
    if (roll < 65.5) loots.push(makeEquip(s.stage, s.mode));else if (roll < 87.5) loots.push(makeMartialItem(s.stage, s.mode));else if (roll < 89) loots.push(makeEnhanceStone());else if (roll < 94) loots.push(makeReforgeStone());else loots.push(makeSkillBook(rng(1, 3)));
  }
  if (boss) {
    const crest = makeBreakthroughPill(s.stage);
    if (crest.rank >= REALM_RANK(s.cl || 1)) loots.push(crest);
    if (lr.chance(8)) loots.push(makeResetPill());
  }
  const modeInfo = MODES[s.mode] || MODES.normal;
  const gold = Math.floor((rng(3, 8) + s.stage * 2) * (modeInfo.goldMult || 1));
  const expGain = Math.floor((rng(10, 25) + s.stage * 8) * (modeInfo.expMult || 1));
  const masteryGain = Math.floor(8 + s.stage * 3);
  return {
    loots,
    gold,
    expGain,
    masteryGain
  };
}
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
    masteryGain
  } = genLoot(s);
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
    essGain += 2 + Math.floor(s.stage / 10) + (s.stage % 50 === 0 ? 12 : 0);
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
const PVP_SEASON = "1.1.4";
const ENGINE_VER = "1.1.4";
const PVP_RULES = {
  hpMul: 16,
  maxTurns: 100,
  boardFrom: 20
};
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
const MOVE_CMP = ["power", "cd", "aoe", "spdBonus", "bonusCrit", "bonusCritD", "bonusEff", "crDelay", "multiDebuff", "dualAtkBonus", "lifestealBonus", "counterChance", "dmgReduce", "selfHeal", "healPct", "regen", "defShred", "atkDebuff", "provoke", "taunt", "cleanse", "burnDur", "poisonDur", "defIgnore", "crPush", "revive", "detonates", "healOnKill", "eff2", "eff2Chance", "keepPoison", "debuffMult", "hpScale", "defScale"];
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
  const tbl = martialBranches(art);
  art.moves = (a.mv || []).slice(0, 3).map((x, i) => {
    if (!x) return null;
    const base = baseMoveFor(a, i, String(x.k || ""));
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
function ghostAct(state, cur, gv) {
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
  const ac = autoChoose(M);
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
    hp = Math.floor(g.maxHp * 0.3);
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
  if (typeof acts !== "string" || !/^[0-2]{0,400}$/.test(acts)) return {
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
const SEASON = {
  id: "s1",
  boss: "boss_season",
  name: "Primal Hollow",
  end: 1800032400000,
  hp: 1e12,
  atk: 600,
  def: 500,
  spd: 130,
  grow: 1.12,
  maxTurns: 80,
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
  return s.phase === "dead" || s.phase === "combat" && (s.enemies[0].turnN || 0) >= SEASON.maxTurns ? seasonOver(s) : s;
}
function replaySeason({
  card,
  seed,
  acts
}) {
  if (typeof acts !== "string" || !/^[0-2]{0,400}$/.test(acts)) return {
    error: "acts"
  };
  let s = newSeason({}, {
    card,
    seed
  });
  if (!s) return {
    error: "card"
  };
  s = seasonStep(s);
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
  return s.phase === "season_end" ? {
    ok: true,
    res: s.seaResult
  } : {
    error: "unfinished"
  };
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
const AUTO_U = [.6, .85, .2];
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
  const need = aliveIdx.reduce((a, i) => a + left(i) / ref, 0),
    u = clamp(need / (pool / I), .08, 1) * (s.mode === "season" ? AUTO_U[2] : s.wave < s.tw ? AUTO_U[0] : AUTO_U[1]);
  const save = x => x / I * u,
    heal = x => save(Math.min(x * heals, maxHp - s.hp + I * .5));
  const chance = (c, e) => clamp(Math.max(Math.min(c, 15), c + eff - (e.res || 0)), 0, 100) / 100;
  const ticks = (e, t) => Math.min(t, Math.max(1, e.hp / ref));
  const fx = (id, p, t, d, st) => {
    const e = E[t],
      k = inc[t] / I * u;
    if (!p || e.hp <= d) return 0;
    switch (id) {
      case "stun":
        return e.stunned ? 0 : p * (k * 1 + .1);
      case "burn":
        return p * Math.max(0, d * .18 * (1 + (cs.dotDmg + cs.burnDmg) / 100) * ticks(e, 3) - (e.dotTurns || 0) * (e.dotDmg || 0)) / ref;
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
  return (i, t) => {
    const m = moves[i],
      type = m.type || "";
    let v = -(m.cd || 0) * .01;
    const tg = m.aoe || type === "detonate" ? aliveIdx : m.semiAoe ? [t, ...aliveIdx.filter(x => x !== t)].slice(0, m.semiAoe) : [t];
    let dealt = 0;
    const strike = (x, d) => {
      const L = left(x),
        got = Math.min(d, L);
      dealt += got;
      v += got / ref + (d >= L ? u * inc[x] / I * Math.min(3, 1 + need * .3) + .15 : u * inc[x] / I * .4 * got / L);
    };
    if (type === "phantom_s3") {
      const c = s.clone,
        md = phantomMods(s.martial, m),
        B = cloneBombMult(s.martial, m);
      if (!(c?.hp > 0)) {
        if (s._lastPhantomSkill === "s3") return -9;
        const ch = .6 * maxHp + 1.2 * atk * hk,
          taken = Math.min(ch, I * 4);
        return save(taken) + Math.min(need, B * taken / hk * aliveIdx.length / ref) * .5;
      }
      const b = B * Math.max(c.maxHp * .5, c.maxHp - c.hp) / hk;
      aliveIdx.forEach(x => strike(x, b * (1 + (md.bonusCloneBombPct || 0) * (E[x].afterimageStacks || 0) / 100)));
      const more = c.turnsLeft > 1 ? B * Math.min(c.hp, I) / hk * .8 : 0;
      return v - save(Math.min(c.hp, I * c.turnsLeft)) * .6 - aliveIdx.reduce((a, x) => a + Math.min(more, Math.max(0, left(x) - b)), 0) / ref * .9;
    }
    tg.forEach(x => {
      const e = E[x];
      let d = hit(i, x);
      if (type === "detonate") d = atk * m.power * (1 + ((e.dotTurns || 0) + (e.poisonStacks || 0) + (e.spdDown > 0 ? 1 : 0) + (e.stunned ? 1 : 0) + (e.defBreakTurns > 0 ? 1 : 0)) * (m.debuffMult || .35));
      if (m.detonates) d += (e.dotDmg || 5) * ((e.dotTurns || 0) + (e.poisonStacks || 0)) * 2;
      if (d > 0) strike(x, d);
      if (type === "detonate") {
        v -= (e.dotDmg || 0) * ((e.dotTurns || 0) + (e.poisonStacks || 0) * 3) * .5 / ref * (e.hp > d ? 1 : 0);
        return;
      }
      if (type.includes("burn")) v += fx("burn", 1, x, d);
      if (type.includes("poison")) v += fx("poison", 1, x, d, type === "stack_poison" ? STACK_POISON : 1);
      if (m.eff && !(type.includes("burn") && m.eff === "burn") && !(type.includes("poison") && m.eff === "poison")) v += fx(m.eff, chance((m.effChance || m.effChance2 || 0) + (m.bonusEff || 0), e) * (m.effChance || m.effChance2 ? 1 : 0), x, d);
      if (m.eff2) v += fx(m.eff2, chance(m.eff2Chance || 0, e), x, d);
      if (m.multiDebuff) ["spd_down", "atk_down", "def_break"].forEach(id => v += fx(id, chance(35, e) / 3, x, d));
      if (m.crDelay) v += fx("cr_delay", chance(60, e) * m.crDelay / 25, x, d);
      if (m.defShred) v += fx("def_down", m.defShred / 15, x, d);
      if (m.atkDebuff) v += fx("atk_down", m.atkDebuff / 12, x, d);
      if (m.provoke) v += fx("provoke", m.provoke / 100, x, d);
      if (cs.armorShred > 0 || m.taunt) v += .02;
      if (m.effChance === 30 && type === "phantom_s1" && (e.afterimageStacks || 0) < 3) v += .04;
    });
    const ls = cs.lifesteal + (m.lifestealBonus || 0) + (type.includes("drain") ? m.drainPct || (m.aoe ? 12 : 18) : m.drainPct || 0);
    if (ls) v += heal(Math.min(dealt, maxHp * LS_CAP * (m.aoe ? 2 : 1)) * ls / 100);
    if (m.proactiveHeal) v += heal(maxHp * m.proactiveHeal / 100);
    if (m.selfHeal || m.healPct) v += heal(maxHp * ((m.selfHeal || 0) + (m.healPct || 0)) / 100);
    if (m.proactiveShield) v += save(Math.min(maxHp * m.proactiveShield / 100, I * 2));
    const rg = m.regen || (type === "buff_def" ? m.hpRegen : 0);
    if (rg && !(pfx.regenTurns > 1)) v += heal(maxHp * rg / 100 * 3);
    if (type === "dodge_pierce" && !s.dodge) v += save(I / Math.max(1, aliveIdx.length)) * (m.doubleDodge ? 1.7 : 1);
    if (type === "sacrifice") {
      const c = maxHp * (.2 - (m.hpCostReduce || 0) / 100);
      v -= save(c) + (s.hp - c < I * 1.2 ? 1.5 : 0);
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
    }
    return v;
  };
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
return{ENGINE_VER,PVP_SEASON,PVP_RULES,replayDuel,SEASON,newSeason,replaySeason,newDuel,executeSkill,resolveEnemyPhase,autoChoose,pvpPower,powerOf,heroCard,heroFromCard,cardHash,cardFps,seedEngine,RARITY_CONFIG,BASE_SUB,STAT_INCREASE,SLOT_MAIN,SLOT_SUBS,EQUIP_SETS,MARTIAL_SCHOOLS,BLESS_NODES,blessProblem,ELEMENTS,MAX_CHAR_LV,MAX_MASTERY,makeEquip,EQUIP_SLOTS,RARITIES,createRNG,hash32,uid,MODES,newRun};
})();
// what a card may hold, read from the engine's own tables
const RULES = { RARITY_CONFIG: ENGINE.RARITY_CONFIG, BASE_SUB: ENGINE.BASE_SUB, STAT_INCREASE: ENGINE.STAT_INCREASE, SLOT_MAIN: ENGINE.SLOT_MAIN, SLOT_SUBS: ENGINE.SLOT_SUBS,
  SETS: ENGINE.EQUIP_SETS.map(x => x.id).filter(x => x !== "vitality"), SCHOOLS: ENGINE.MARTIAL_SCHOOLS.map(x => x.id), blessProblem: ENGINE.blessProblem,
  ELEMS: ENGINE.ELEMENTS.map(x => x.id), MAX_CL: ENGINE.MAX_CHAR_LV, MAX_ML: ENGINE.MAX_MASTERY };
// One duel fought while the Worker starts (start-up has its own time budget): the first real check is then as fast as the next ones.
const WARM = {"atk":{"v":1,"season":"1.1.4","name":"Test 9","code":"1009","elem":"metal","cl":58,"ml":58,"buffs":["b1.3","b2.32","b3.2","b4.3","b5.2"],"art":{"s":"blood","a":null,"b":null,"t":1,"f":0,"r":"rare","lv":17,"plan":null,"mv":[{"k":"t1:0","lv":1,"br":{}},{"k":"t1:1","lv":6,"br":{"5":"Tide"}},{"k":"t1:2","lv":1,"br":{}}]},"eq":[{"sl":"helmet","r":"mythic","ms":"hpFlat","lv":8,"en":0,"set":"phantom","sub":[["critD",7,0],["hpPct",8,0],["atkPct",7,0],["eff",6,0]]},{"sl":"weapon","r":"epic","ms":"atkFlat","lv":14,"en":0,"set":"phantom","sub":[["hpFlat",153,0],["critR",5,0],["effRes",4,0],["eff",7,0]]},{"sl":"armor","r":"mythic","ms":"defFlat","lv":8,"en":0,"set":"phantom","sub":[["critR",5,0],["spd",1,0],["eff",5,0],["critD",6,0]]},{"sl":"ring","r":"epic","ms":"critD","lv":10,"en":0,"set":"phantom","sub":[["atkPct",7,0],["hpPct",6,0],["critR",4,0],["effRes",6,0]]},{"sl":"necklace","r":"mythic","ms":"eff","lv":6,"en":0,"set":"dragon","sub":[["hpFlat",161,0],["critD",7,0],["atkPct",5,0],["spd",4,0]]},{"sl":"boots","r":"mythic","ms":"defPct","lv":15,"en":0,"set":"dragon","sub":[["defFlat",36,0],["effRes",8,0],["hpFlat",184,0],["atkPct",8,0]]}]},"def":{"v":1,"season":"1.1.4","name":"Test 10","code":"1010","elem":"wood","cl":44,"ml":44,"buffs":["b1.2","b2.22","b3.1","b4.2"],"art":{"s":"void","a":null,"b":null,"t":1,"f":0,"r":"epic","lv":18,"plan":null,"mv":[{"k":"t1:0","lv":5,"br":{"5":"Flicker"}},{"k":"t1:1","lv":10,"br":{"5":"Blur","10":"Vanish"}},{"k":"t1:2","lv":0,"br":{}}]},"eq":[{"sl":"helmet","r":"epic","ms":"hpFlat","lv":10,"en":0,"set":"jade","sub":[["atkFlat",42,0],["defPct",8,0],["defFlat",23,0],["hpPct",5,0]]},{"sl":"weapon","r":"mythic","ms":"atkFlat","lv":8,"en":0,"set":"jade","sub":[["critD",7,0],["atkPct",7,0],["hpFlat",193,0],["eff",6,0]]},{"sl":"armor","r":"epic","ms":"defFlat","lv":14,"en":0,"set":"jade","sub":[["hpPct",4,0],["critR",3,0],["effRes",4,0],["critD",6,0]]},{"sl":"ring","r":"epic","ms":"effRes","lv":12,"en":0,"set":"jade","sub":[["defPct",4,0],["critR",4,0],["critD",7,0],["hpFlat",161,0]]},{"sl":"necklace","r":"epic","ms":"atkPct","lv":6,"en":0,"set":"mirage","sub":[["effRes",5,0],["hpFlat",140,0],["defFlat",22,0],["eff",8,0]]},{"sl":"boots","r":"legend","ms":"defPct","lv":6,"en":0,"set":"mirage","sub":[["effRes",9,0],["critR",6,0],["atkFlat",39,0],["hpFlat",144,0]]}]},"seed":95938108,"acts":"0000000000000000000000000000000000000000000000000000000020"};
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
const runsReady = env => runsMade || (runsMade = env.DB.batch([
  env.DB.prepare("CREATE TABLE IF NOT EXISTS bossruns (sid TEXT PRIMARY KEY, pid TEXT, hid TEXT, card TEXT, seed INTEGER, t INTEGER, st INTEGER DEFAULT 0, dmg INTEGER, turns INTEGER, note TEXT, acts TEXT)"),
  env.DB.prepare("CREATE INDEX IF NOT EXISTS bossruns_hid ON bossruns (hid, st)"),
  env.DB.prepare("CREATE INDEX IF NOT EXISTS bossruns_pid ON bossruns (pid, t)")]).catch(e => { runsMade = null; throw e }));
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
  "CREATE TABLE IF NOT EXISTS heads (hid TEXT PRIMARY KEY, season TEXT, seq INTEGER, h TEXT, t INTEGER, st INTEGER, hi INTEGER DEFAULT 0, hiat INTEGER, good INTEGER, gi TEXT, hr INTEGER, n INTEGER) WITHOUT ROWID",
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
const cardHash = c => { const { elem, art, eq } = c; const a = art ? { ...art, plan: undefined } : null; return hash28(JSON.stringify({ elem, art: a, eq })) };
// v1.1.2: one fingerprint per gear piece and one for the art (the same as cardFps in the game)
const cardFps = c => [...(c.eq || []).map(e => e ? hash28(JSON.stringify(e)).slice(0, 12) : "-"), c.art ? hash28(JSON.stringify({ ...c.art, plan: undefined })).slice(0, 12) : "-"];
const okGi = g => Array.isArray(g) && g.length === 7 && g.every(x => typeof x === "string" && /^([0-9a-f]{12}|-)$/.test(x));
const unseen = (c, set) => cardFps(c).filter(f => f !== "-" && !set.has(f)).length;
// v1.1.4: every question to D1 is a trip over the network, so questions that do not wait for each other go together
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
const seaFirst = env => env.DB.prepare(`SELECT hid, sea FROM heroes WHERE season = ? AND status = 'ok' AND sea > 0 ORDER BY ${SEA_ORDER} LIMIT 1`).bind(SEASON).first();
let total = null;
const seaOver = () => Date.now() >= ENGINE.SEASON.end;
async function boardGet(url, env, origin) {
  await eraReady(env); const season = url.searchParams.get("season") || SEASON;
  const cols = "hid, name, code, elem, art, cl, best, pw, sea, card, status, why, upd";
  if (url.pathname === "/b/board") {
    const by = url.searchParams.get("by") === "sea" ? "sea" : "best";
    const r = await env.DB.prepare(`SELECT ${cols} FROM heroes WHERE season = ? AND status = 'ok'${by === "sea" ? " AND sea > 0" : ""} ORDER BY ${by === "sea" ? SEA_ORDER : "best DESC, pw DESC"} LIMIT 10`).bind(season).all();
    const over = seaOver(), first = over ? await seaFirst(env) : null;
    // how many stand on the board: counted at most once a minute, and again after a change
    if (!total || total.season !== season || Date.now() - total.t > 60e3) { const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM heroes WHERE season = ? AND status = 'ok'").bind(season).first(); total = { season, t: Date.now(), n: n ? n.n : 0 } }
    return json({ season, total: total.n, by, over, first: first ? first.hid : null, top: (r.results || []).map(x => pubRow(x, first && first.hid)) }, origin);
  }
  if (url.pathname === "/b/near") {
    const pw = Math.max(1, +url.searchParams.get("pw") || 0), hid = url.searchParams.get("hid") || "";
    const r = await env.DB.prepare(`SELECT ${cols} FROM heroes WHERE season = ? AND status = 'ok' AND hid != ? AND pw BETWEEN ? AND ? ORDER BY RANDOM() LIMIT 3`)
      .bind(season, hid, Math.floor(pw * 0.85), Math.ceil(pw * 1.15)).all();
    const first = seaOver() ? await seaFirst(env) : null;
    return json({ season, near: (r.results || []).map(x => pubRow(x, first && first.hid)) }, origin);
  }
  if (url.pathname === "/b/hero") {
    const hid = url.searchParams.get("hid"); if (!okHid(hid)) return json({ error: "hid" }, origin, 400);
    const x = await env.DB.prepare(`SELECT ${cols} FROM heroes WHERE hid = ?`).bind(hid).first();
    if (!x || x.why === "deleted") return json({ error: "none" }, origin, 404);
    const first = seaOver() ? await seaFirst(env) : null;
    return json(pubRow(x, first && first.hid), origin);
  }
  return json({ error: "route" }, origin, 404);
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
    return json({ ok: 1 }, origin);
  }
  // v1.1.3c: the code alone finds the hero. The first call only shows what was found; with take = 1 the hero moves to this browser
  if (path === "/b/restore") {
    if (typeof d.rc !== "string" || d.rc.length > 40) return json({ error: "input" }, origin, 400);
    await savesReady(env);
    const h = await codeHash(d.rc);
    const s = await env.DB.prepare("SELECT hid, data, t FROM saves WHERE rc = ?").bind(h).first();
    if (!s) return json({ ok: 0, error: await env.DB.prepare("SELECT 1 FROM heroes WHERE rc = ?").bind(h).first() ? "nosave" : await archived(env, h) ? "era" : "code" }, origin, 404);
    if (d.take) await env.DB.batch([env.DB.prepare("UPDATE saves SET pid = ? WHERE hid = ?").bind(d.id, s.hid),
      env.DB.prepare("UPDATE heroes SET pid = ?, upd = ? WHERE hid = ?").bind(d.id, now, s.hid)]);
    return json({ ok: 1, hid: s.hid, t: s.t, save: s.data }, origin);
  }
  // v1.1.4e: open to everyone, also to players who stopped sharing: a hero can always be taken off the board
  if (path === "/b/retire") {
    if (!okHid(hid)) return json({ error: "hid" }, origin, 400);
    await savesReady(env); await runsReady(env); await goneReady(env);
    const [[h], [s], runs] = await ask(env, env.DB.prepare("SELECT pid, elem, cl, best, sea, card FROM heroes WHERE hid = ?").bind(hid), env.DB.prepare("SELECT pid, data FROM saves WHERE hid = ?").bind(hid),
      env.DB.prepare("SELECT sid, card FROM bossruns WHERE hid = ? AND pid = ? AND card IS NOT NULL").bind(hid, d.id));
    if (h && h.pid !== d.id || !h && s && s.pid !== d.id) return json({ ok: 0, error: "owner" }, origin, 403);   // it lives in another browser now
    const keep = !!d.keep && await hasL2(env, d.id);
    let data = null, p = null;
    if (keep) {
      if (typeof d.save === "string" && d.save.length <= MAX_CLOUD) try { const x = JSON.parse(d.save); if (x && x.era === ERA && RULES.ELEMS.includes(x.elemId) && hash28("poh-hero:" + x.charId) === hid) { p = x; data = nameless(d.save) } } catch { }
      if (!data && s) { data = nameless(s.data); try { p = JSON.parse(s.data) } catch { } }
    }
    if (!h && !s && !p) return json({ ok: 1, kept: 0 }, origin);   // the server never knew it
    await leanReady(env); total = null;
    await env.DB.batch([
      env.DB.prepare("INSERT INTO retired (hid, pid, ver, t, elem, cl, best, sea, card, data) VALUES (?,?,?,?,?,?,?,?,?,?) ON CONFLICT(hid) DO NOTHING")
        .bind(hid, d.id, ver, now, keep ? (h ? h.elem : p ? p.elemId : null) : null, keep ? (h ? h.cl : p ? p.cl | 0 : null) : null, keep ? (h ? h.best : p && p.achievements ? p.achievements.endlessBest | 0 : null) : null, keep && h ? h.sea : null, keep && h ? nameless(h.card) : null, data),
      env.DB.prepare("DELETE FROM saves WHERE hid = ? AND pid = ?").bind(hid, d.id), env.DB.prepare("DELETE FROM heads WHERE hid = ?").bind(hid),
      ...(keep ? [env.DB.prepare("UPDATE heroes SET status = 'removed', why = 'deleted', name = '', code = '', card = NULL, nxt = NULL, rc = NULL, upd = ? WHERE hid = ? AND pid = ?").bind(now, hid, d.id),
        ...runs.map(r => env.DB.prepare("UPDATE bossruns SET card = ? WHERE sid = ?").bind(nameless(r.card), r.sid))]
        : [env.DB.prepare("DELETE FROM clears WHERE hid = ?").bind(hid), env.DB.prepare("DELETE FROM bossruns WHERE hid = ? AND pid = ?").bind(hid, d.id), env.DB.prepare("DELETE FROM heroes WHERE hid = ? AND pid = ?").bind(hid, d.id)])]);
    return json({ ok: 1, kept: keep ? 1 : 0 }, origin);
  }
  // logging clears, publishing and PvP need the detailed play data agreement (level 2)
  if (!(await hasL2(env, d.id))) return json({ ok: 0, error: "l2" }, origin, 403);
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
    const [[row], old, [hero]] = await ask(env, HEAD(env, hid),
      env.DB.prepare("SELECT h FROM clears WHERE hid = ? AND h IN (SELECT value FROM json_each(?))").bind(hid, JSON.stringify(d.ev.slice(0, 10).map(e => String(e && e.h || "")))),
      env.DB.prepare("SELECT best, status, why, season, nxt FROM heroes WHERE hid = ?").bind(hid));
    const hd = await headOf(env, hid, row), hr = hourOf(now), inHour = hd.hr === hr ? hd.n || 0 : 0;
    if (inHour >= MAX_CLEARS_HOUR) return json({ error: "rate", wait: (hr + 1) * HOUR - now }, origin, 429);   // without "ok" the game keeps the clears and sends them later
    let last = hd.h ? { seq: hd.seq, h: hd.h, t: hd.t, st: hd.st } : null, high = hd.hi || 0; const since = hd.good || 0;
    const clean = [];
    const seen = new Set(old.map(x => x.h));
    const rows = []; let broke = 0, top = 0;
    for (const e of d.ev.slice(0, 10)) {
      if (!e || !Number.isInteger(e.seq) || !Number.isInteger(e.st) || e.st < 1 || e.st > 100000 || typeof e.gh !== "string" || !Number.isInteger(e.pw) || !okGi(e.gi)) continue;
      if (typeof e.t !== "number" || e.t > now + 5 * 60e3 || e.t < now - BACKFILL) continue;
      if (e.h !== hash28(`${e.ph || ""}|${hid}|${e.seq}|endless|${e.st}|${e.t}|${e.gh}|${e.pw}|${e.gi.join(",")}`)) continue;
      if (seen.has(e.h)) continue; seen.add(e.h);
      // a chain that does not continue from the server's last clear (an older save, another device) is flagged
      // so is a jump of many stages in less time than they take (after a first clear; sharing may have been off in between)
      const jump = high && e.st - high > 1 && now - since < (e.st - high) * STAGE_SEC * 1000;
      const brk = last && (e.ph !== last.h) || jump ? 1 : 0; if (!brk) { high = Math.max(high, e.st); clean.push(e.gi.join(",")) }
      // v1.1.2b: a fast clear still counts (strong heroes clear early stages in 5–9 s); it is only marked for reading in D1
      const fast = last && e.ph === last.h && e.t - last.t < MIN_SEC * 1000 ? 1 : 0;
      broke = Math.max(broke, brk);
      rows.push(env.DB.prepare("INSERT OR IGNORE INTO clears (hid, seq, season, ver, st, t, gh, gi, pw, h, ph, brk, fast, rcv) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
        .bind(hid, e.seq, SEASON, ver, e.st, e.t, e.gh, e.gi.join(","), e.pw, e.h, e.ph || "", brk, fast, now));
      last = { seq: e.seq, h: e.h, t: e.t, st: e.st }; if (!brk) top = Math.max(top, e.st);
    }
    // v1.1.2c: clears off the chain are simply not counted; the entry stays on the board with its counted best
    const listed = hero && hero.season === SEASON && hero.status !== "removed";
    // an entry on the board follows its logged season best
    if (listed) rows.push(env.DB.prepare("UPDATE heroes SET best = MAX(best, ?), why = CASE WHEN ? AND why = 'older save' THEN NULL ELSE why END, head = ?, upd = ? WHERE hid = ?").bind(top, broke ? 0 : 1, last ? last.h : null, now, hid));
    const added = rows.length - (listed ? 1 : 0), gi = clean.length ? addFps(hd.gi, clean) : hd.gi;
    if (added) rows.push(HEAD_SET(env, hid, { ...last, hi: Math.max(hd.hi || 0, top), hiat: top > (hd.hi || 0) ? now : hd.hiat, good: clean.length ? now : hd.good, gi, hr, n: inHour + added }));
    if (rows.length) await env.DB.batch(rows);
    if (listed) {
      {
        // v1.1.2: a published card waiting for its new pieces goes up once every piece has been seen in a clean clear
        if (hero.nxt && added) {
          let n = null; try { n = JSON.parse(hero.nxt) } catch { }
          if (n && n.card && unseen(n.card, fpSet({ gi })) === 0) {
            const c = n.card;
            await env.DB.prepare("UPDATE heroes SET card = ?, gh = ?, pw = ?, name = ?, code = ?, elem = ?, art = ?, cl = ?, nxt = NULL, status = CASE WHEN status = 'wait' THEN 'ok' ELSE status END, why = CASE WHEN status = 'wait' THEN NULL ELSE why END, upd = ? WHERE hid = ?")
              .bind(JSON.stringify(c), cardHash(c), n.pw | 0, c.name, String(c.code), c.elem, c.art.s, c.cl, now, hid).run();
          }
        }
      }
    }
    return json({ ok: added, head: last ? last.h : null }, origin);
  }
  if (path === "/b/publish") {
    if (!okHid(hid)) return json({ error: "hid" }, origin, 400);
    if (await isGone(env, hid)) return json({ ok: 0, error: "deleted" }, origin, 410);
    const c = d.card; const bad = cardProblem(c);
    if (bad) return json({ ok: 0, error: "card", why: bad }, origin, 400);
    const gh = cardHash(c);
    const [[old], [row]] = await ask(env, env.DB.prepare("SELECT pid, pub, rc, status, season, best, elem FROM heroes WHERE hid = ?").bind(hid), HEAD(env, hid));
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
    if (score < BOARD_FROM) return json({ ok: 0, error: "stage", best: score }, origin, 400);
    // v1.1.2: checked piece by piece — a piece seen in a clean logged clear this season is accepted; unseen pieces wait for the next clear
    const nNew = unseen(c, fpSet(hd));
    const pw = ENGINE.pvpPower(ENGINE.heroFromCard(c)) | 0;   // v1.1.3: worked out here from the card (without rank blessings), not taken from the browser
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
    if (!rcHash) { await savesReady(env); const s = await env.DB.prepare("SELECT rc FROM saves WHERE hid = ? AND pid = ?").bind(hid, d.id).first(); if (s) rcHash = s.rc }   // v1.1.3c: one code per hero
    if (!rcHash) { rc = newCode(); rcHash = await codeHash(rc) }
    await env.DB.prepare(`INSERT INTO heroes (hid, pid, season, ver, name, code, elem, art, cl, best, pw, card, gh, status, why, rc, head, imp, pub, upd, created, nxt)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(hid) DO UPDATE SET sea = CASE WHEN heroes.season = excluded.season THEN heroes.sea ELSE 0 END, pid = excluded.pid, season = excluded.season, ver = excluded.ver, name = excluded.name, code = excluded.code, elem = excluded.elem,
        art = excluded.art, cl = excluded.cl, best = excluded.best, pw = excluded.pw, card = excluded.card, gh = excluded.gh,
        status = CASE WHEN heroes.status = 'removed' AND heroes.why != 'replaced' THEN 'removed' ELSE excluded.status END, why = excluded.why, head = excluded.head, imp = excluded.imp, pub = excluded.pub, upd = excluded.upd, nxt = excluded.nxt`)
      .bind(hid, d.id, SEASON, ver, c.name, String(c.code), c.elem, c.art.s, c.cl, score, pw, JSON.stringify(c), gh, status, why, rcHash, lastC ? lastC.h : null, d.imp ? 1 : 0, now, now, now, nxt).run(); total = null;
    return json({ ok: 1, status, why, wait: nNew, best: score, rc }, origin);
  }
  // v1.1.4: the season boss. A battle counts for a hero who stands on the board, with gear and an art that a logged clear has shown
  if (path === "/b/boss") {
    if (!okHid(hid)) return json({ error: "hid" }, origin, 400);
    if (d.eng !== ENGINE.ENGINE_VER) return json({ ok: 0, error: "version" }, origin, 409);
    if (seaOver()) return json({ ok: 0, error: "over" }, origin, 410);
    await runsReady(env);
    const bad = cardProblem(d.card);
    const [[h], [row], , [n]] = await ask(env, env.DB.prepare("SELECT pid, status, season FROM heroes WHERE hid = ?").bind(hid), HEAD(env, hid),
      // a new battle closes the one left open: it can no longer be sent. Leaving battles until the dice look good stops after ten in an hour
      env.DB.prepare("UPDATE bossruns SET st = 3, note = 'left', card = NULL WHERE pid = ? AND st = 0").bind(d.id),
      env.DB.prepare("SELECT COUNT(CASE WHEN t > ?1 THEN 1 END) AS n, COUNT(CASE WHEN st = 3 AND t > ?1 THEN 1 END) AS l, COUNT(CASE WHEN st = 2 THEN 1 END) AS no FROM bossruns WHERE pid = ?2 AND t > ?3").bind(now - HOUR, d.id, now - 24 * HOUR));
    if (!h || h.season !== SEASON || h.status !== "ok") return json({ ok: 0, error: "entry" }, origin, 404);
    if (h.pid !== d.id) return json({ ok: 0, error: "owner" }, origin, 403);
    if (bad) return json({ ok: 0, error: "card", why: bad }, origin, 400);
    if (unseen(d.card, fpSet(await headOf(env, hid, row)))) return json({ ok: 0, error: "gear" }, origin, 409);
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
    const q = await env.DB.prepare("SELECT b.hid, b.card, b.seed, b.st, b.t, h.sea FROM bossruns b LEFT JOIN heroes h ON h.hid = b.hid AND h.season = ? WHERE b.sid = ? AND b.pid = ?").bind(SEASON, d.sid, d.id).first();
    if (!q) return json({ ok: 0, error: "none" }, origin, 404);
    if (q.st) return json({ ok: 0, error: q.st === 3 ? "closed" : "dup" }, origin, 409);
    if (seaOver()) return json({ ok: 0, error: "over" }, origin, 410);
    const close = (st, dmg, turns, note) => env.DB.prepare("UPDATE bossruns SET st = ?, dmg = ?, turns = ?, note = ?, card = NULL WHERE sid = ? AND st = 0").bind(st, dmg, turns, note, d.sid);
    if (now - q.t > RUN_LIFE) { await close(3, null, null, "late").run(); return json({ ok: 0, error: "late" }, origin) }
    if (now - q.t < String(d.acts || "").length * ACT_MS) { await close(2, null, null, "fast").run(); return json({ ok: 0, error: "mismatch", why: "fast" }, origin) }
    const out = ENGINE.replaySeason({ card: JSON.parse(q.card), seed: q.seed, acts: d.acts });
    if (!out.ok || out.res.dmg !== d.dmg) { await close(2, null, null, out.error || "damage").run(); return json({ ok: 0, error: "mismatch", why: out.error || "damage" }, origin) }
    // the best battle of a hero is kept whole (card, seed, skills pressed): everyone can fight it again with /b/run and find the same number
    const top = q.sea != null && out.res.dmg > q.sea;
    const [h] = (await ask(env, ...(top ? [env.DB.prepare("UPDATE bossruns SET card = NULL, acts = NULL WHERE hid = ? AND st = 1 AND acts IS NOT NULL").bind(q.hid),
      env.DB.prepare("UPDATE bossruns SET st = 1, dmg = ?, turns = ?, acts = ? WHERE sid = ? AND st = 0").bind(out.res.dmg, out.res.turns, d.acts, d.sid)] : [close(1, out.res.dmg, out.res.turns, null)]),
      env.DB.prepare("UPDATE heroes SET sea = ?, seat = ? WHERE hid = ? AND season = ? AND sea < ?").bind(out.res.dmg, now, q.hid, SEASON, out.res.dmg),
      env.DB.prepare("SELECT a.sea, (SELECT COUNT(*) + 1 FROM heroes b WHERE b.season = ?1 AND b.status = 'ok' AND (b.sea > a.sea OR (b.sea = a.sea AND b.seat < a.seat))) AS rank FROM heroes a WHERE a.hid = ?2").bind(SEASON, q.hid))).pop();
    return json({ ok: 1, dmg: out.res.dmg, best: h ? h.sea : out.res.dmg, rank: h ? h.rank : null }, origin);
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
      await eraReady(env); await duelsReady(env); await savesReady(env); await runsReady(env); await goneReady(env); await leanReady(env); total = null;
      // the archive of v1.1.3 forgets the browser too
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
      env.DB.prepare("DELETE FROM saves WHERE t < ?").bind(cut),
      env.DB.prepare("DELETE FROM retired WHERE t < ?").bind(cut)]);
    // PvP battles are kept by season and version for balance work (they hold no browser id)
  },
};
