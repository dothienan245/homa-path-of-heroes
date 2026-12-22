// Built by tools/build_worker.js — edit server/worker.src.js and src/engine/, not this file.
// Path of Heroes telemetry, feedback and Hero Board (Cloudflare Worker, D1 binding named DB). v1.1.3
// Routes: POST /e (events), POST /f (feedback), POST /forget (delete a browser's data), GET /config.
// Hero Board (v1.1.1): POST /b/log (Endless clears), POST /b/publish, GET /b/board, GET /b/near, GET /b/hero, POST /b/card (v1.1.2c),
//   POST /b/duel (v1.1.3: starts a duel — the server picks the seed), POST /b/battle (v1.1.3: the skills pressed; the server fights the duel again
//   and records its own result), POST /b/report, POST /b/recover (move a hero to a new browser with its recovery code),
//   POST /b/save (v1.1.3c: a copy of the save, for players who agreed), POST /b/restore (v1.1.3c: the code alone brings the whole hero back).
// No IP address or user agent is stored.
const ORIGINS = ["https://dothienan245.github.io", "http://localhost:8765"];
const KINDS = new Set(["sum", "consent", "off", "stage", "death", "choice", "advisor", "break", "art", "session"]);
const MAX_BODY = 64 * 1024, MAX_SAVE = 200 * 1024, MAX_EV = 60, MAX_CLOUD = 600 * 1024, SAVE_GAP = 15e3, SAVES_KEPT = 5, HOUR = 3600e3;
const PAUSED = false; // set to true and redeploy to make every game stop sending

const SEASON = "1.1.3";                 // the Hero Board resets with each balance update
const BOARD_FROM = 20, PUB_GAP = 10 * 60e3, NEW_BEST_GAP = 3e3, MIN_SEC = 15, MAX_CLEARS_HOUR = 150, BACKFILL = 7 * 24 * HOUR;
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
function mainStatValue(e) {
  if (!e) return 0;
  const base = MAINSTAT_TABLE[e.mainStat] ? MAINSTAT_TABLE[e.mainStat][Math.min(e.level || 0, 15)] : e.mainVal;
  return e.enhanced ? Math.floor(base * 1.08) : base;
}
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
    desc: "+15% ATK",
    atkPct: 15
  },
  b4: {
    desc: "+25% ATK, 8% pierce, DEF break 1t",
    atkPct: 25,
    pierce: 8,
    defBreak: 1
  },
  b6: {
    desc: "+40% ATK, 15% CRT, DEF break 2t",
    atkPct: 40,
    critR: 15,
    defBreak: 2
  }
}, {
  id: "guardian",
  name: "Guardian",
  color: "#44bbaa",
  icon: "\uE02D",
  tags: ["tag-hp", "tag-def"],
  b2: {
    desc: "+15% HP, +3% Regen",
    hpPct: 15,
    hpRegen: 3
  },
  b4: {
    desc: "+28% HP, +12% DEF, 5% lifesteal, +5% Regen",
    hpPct: 28,
    defPct: 12,
    lifesteal: 5,
    hpRegen: 5
  },
  b6: {
    desc: "+40% HP, +18% DEF, 10% DMG reduce, 8% lifesteal, +8% Regen",
    hpPct: 40,
    defPct: 18,
    dmgReduce: 10,
    lifesteal: 8,
    hpRegen: 8
  }
}, {
  id: "phoenix",
  name: "Phoenix",
  color: "#ffaa33",
  icon: "\uE02E",
  tags: ["tag-spd"],
  b2: {
    desc: "+12 SPD",
    spd: 12
  },
  b4: {
    desc: "+24 SPD, 8% ATK",
    spd: 24,
    atkPct: 8
  },
  b6: {
    desc: "+36 SPD, 8% extra turn",
    spd: 36,
    atkPct: 15,
    extraTurn: 8
  }
}, {
  id: "immortal",
  name: "Indomitable",
  color: "#cc88ff",
  icon: "\uE02F",
  tags: ["tag-hp", "tag-atk"],
  b2: {
    desc: "+10% HP+ATK",
    hpPct: 10,
    atkPct: 10
  },
  b4: {
    desc: "+18% HP+ATK, 8 SPD",
    hpPct: 18,
    atkPct: 18,
    spd: 8
  },
  b6: {
    desc: "+28% all, 8% lifesteal, 15% dual atk",
    hpPct: 28,
    atkPct: 28,
    spd: 12,
    defFlat: 8,
    lifesteal: 8,
    dualAtk: 15
  }
}, {
  id: "shadow",
  name: "Shadow",
  color: "#8866cc",
  icon: "\uE030",
  tags: ["tag-crt"],
  b2: {
    desc: "+8% CRT",
    critR: 8
  },
  b4: {
    desc: "+14% CRT, 20% CDM",
    critR: 14,
    critD: 20
  },
  b6: {
    desc: "+20% CRT, 40% CDM",
    critR: 20,
    critD: 40,
    atkPct: 10
  }
}, {
  id: "jade",
  name: "Jade",
  color: "#66ccaa",
  icon: "\uE031",
  tags: ["tag-def", "tag-hp"],
  b2: {
    desc: "+15% DEF",
    defPct: 15
  },
  b4: {
    desc: "+22% DEF, 15% HP, +12% RES",
    defPct: 22,
    hpPct: 15,
    effRes: 12
  },
  b6: {
    desc: "+32% DEF, 22% HP, 15% reflect, +18% RES",
    defPct: 32,
    hpPct: 22,
    reflect: 15,
    effRes: 18
  }
}, {
  id: "berserker",
  name: "Berserker",
  color: "#ff2233",
  icon: "\uE032",
  tags: ["tag-atk", "tag-hp"],
  b2: {
    desc: "+18% ATK, -5% HP",
    atkPct: 18,
    hpPct: -5
  },
  b4: {
    desc: "+32% ATK, -8% HP, +12% CDM, 10% lifesteal",
    atkPct: 32,
    hpPct: -8,
    critD: 12,
    lifesteal: 10
  },
  b6: {
    desc: "+45% ATK, -12% HP, +22% CDM, 16% lifesteal",
    atkPct: 45,
    hpPct: -12,
    critD: 22,
    lifesteal: 16
  }
}, {
  id: "gambler",
  name: "Gambler",
  color: "#ffdd00",
  icon: "\uE033",
  tags: ["tag-crt", "tag-eff"],
  b2: {
    desc: "+10% CRT, +8% EFF",
    critR: 10,
    eff: 8
  },
  b4: {
    desc: "+16% CRT, -12% DEF, +15% CDM",
    critR: 16,
    defPct: -12,
    critD: 15
  },
  b6: {
    desc: "+22% CRT, -20% DEF, +30% CDM, 12% extra turn",
    critR: 22,
    defPct: -20,
    critD: 30,
    extraTurn: 12
  }
}, {
  id: "sage",
  name: "Sage",
  color: "#88ddff",
  icon: "\uE034",
  tags: ["tag-eff"],
  b2: {
    desc: "+15% EFF, +10% RES",
    eff: 15,
    effRes: 10
  },
  b4: {
    desc: "+24% EFF, +16% RES, +10 SPD",
    eff: 24,
    effRes: 16,
    spd: 10
  },
  b6: {
    desc: "+32% EFF, +24% RES, +18 SPD, debuff immunity on your first turn of each wave",
    eff: 32,
    effRes: 24,
    spd: 18,
    fortify: 1
  }
}, {
  id: "phantom",
  name: "Phantom",
  color: "#aa55ee",
  icon: "\uE035",
  tags: ["tag-spd", "tag-crt"],
  b2: {
    desc: "+10 SPD, +8% CRT",
    spd: 10,
    critR: 8
  },
  b4: {
    desc: "+18 SPD, +12% CRT, +6% pierce",
    spd: 18,
    critR: 12,
    pierce: 6
  },
  b6: {
    desc: "+30 SPD, +18% CRT, -8% HP, +28% CDM, 10% pierce",
    spd: 30,
    critR: 18,
    hpPct: -8,
    critD: 28,
    pierce: 10
  }
}, {
  id: "aegis",
  name: "Aegis",
  color: "#4488ff",
  icon: "\uE036",
  tags: ["tag-def", "tag-hp"],
  b2: {
    desc: "+15% HP, shield 8%",
    hpPct: 15,
    shieldPct: 8
  },
  b4: {
    desc: "+25% HP, +12% DEF, shield 15%",
    hpPct: 25,
    defPct: 12,
    shieldPct: 15
  },
  b6: {
    desc: "+35% HP, +20% DEF, shield 25%, +8% DMG reduce",
    hpPct: 35,
    defPct: 20,
    shieldPct: 25,
    dmgReduce: 8
  }
}, {
  id: "warlord",
  name: "Warlord",
  color: "#dd8833",
  icon: "\uE037",
  tags: ["tag-atk", "tag-def"],
  b3: {
    desc: "+15% ATK, +10% DEF, 8% counter",
    atkPct: 15,
    defPct: 10,
    counterChance: 8
  },
  b6: {
    desc: "+30% ATK, +20% DEF, 15% counter, 5% dodge",
    atkPct: 30,
    defPct: 20,
    counterChance: 15,
    dodgeChance: 5
  }
}, {
  id: "mirage",
  name: "Mirage",
  color: "#bb66ff",
  icon: "\uE038",
  tags: ["tag-spd", "tag-eff"],
  b2: {
    desc: "+8% dodge, +10 SPD",
    dodgeChance: 8,
    spd: 10
  },
  b4: null,
  b6: {
    desc: "+15% dodge, +20 SPD, a dodge also evades the next hit",
    dodgeChance: 15,
    spd: 20,
    nullifyOnDodge: 1
  }
}];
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
const EXP_FOR = lv => Math.floor(50 + lv * 42 + lv * lv * 1.6);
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
    desc: "+5% ATK",
    stat: "atkPct",
    val: 5
  }, {
    lv: 20,
    desc: "+8% burn DMG",
    stat: "burnDmg",
    val: 8
  }, {
    lv: 30,
    desc: "+8% ATK, +5% counter",
    stat: "atkPct",
    val: 8,
    extra: {
      counterChance: 5
    }
  }, {
    lv: 40,
    desc: "+10% CRT vs countered",
    stat: "elemCrit",
    val: 10
  }, {
    lv: 50,
    desc: "+10% ATK, +5% CDM",
    stat: "atkPct",
    val: 10,
    extra: {
      critD: 5
    }
  }, {
    lv: 60,
    desc: "+10% pierce, 3% Regen",
    stat: "pierce",
    val: 10,
    extra: {
      hpRegen: 3
    }
  }, {
    lv: 70,
    desc: "+18% burn DMG",
    stat: "burnDmg",
    val: 18
  }, {
    lv: 80,
    desc: "+8% ATK, +8% CDM, 5% dodge",
    stat: "atkPct",
    val: 8,
    extra: {
      critD: 8,
      dodgeChance: 5
    }
  }, {
    lv: 90,
    desc: "+12% pierce",
    stat: "pierce",
    val: 12
  }, {
    lv: 100,
    desc: "Blaze Commander: +25% all fire DMG",
    stat: "elemDmg",
    val: 25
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
    desc: "+5% HP",
    stat: "hpPct",
    val: 5
  }, {
    lv: 20,
    desc: "+8% heal power",
    stat: "healPow",
    val: 8
  }, {
    lv: 30,
    desc: "+10% HP",
    stat: "hpPct",
    val: 10
  }, {
    lv: 40,
    desc: "+8% DMG reduce",
    stat: "dmgReduce",
    val: 8
  }, {
    lv: 50,
    desc: "+12% HP, +5% DEF, 3% Regen",
    stat: "hpPct",
    val: 12,
    extra: {
      defPct: 5,
      hpRegen: 3
    }
  }, {
    lv: 60,
    desc: "+10% ATK when HP>80%",
    stat: "highHpAtk",
    val: 10
  }, {
    lv: 70,
    desc: "+10 SPD, +5% dodge",
    stat: "spd",
    val: 10,
    extra: {
      dodgeChance: 5
    }
  }, {
    lv: 80,
    desc: "+10% HP, +10% DEF",
    stat: "hpPct",
    val: 10,
    extra: {
      defPct: 10
    }
  }, {
    lv: 90,
    desc: "+12% DMG reduce",
    stat: "dmgReduce",
    val: 12
  }, {
    lv: 100,
    desc: "Fleet Admiral: +25% all water heal",
    stat: "elemHeal",
    val: 25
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
    desc: "+8% EFF",
    stat: "eff",
    val: 8
  }, {
    lv: 20,
    desc: "+10% DoT DMG",
    stat: "dotDmg",
    val: 10
  }, {
    lv: 30,
    desc: "+12% EFF, +5% ATK",
    stat: "eff",
    val: 12,
    extra: {
      atkPct: 5
    }
  }, {
    lv: 40,
    desc: "+10% RES",
    stat: "effRes",
    val: 10
  }, {
    lv: 50,
    desc: "+15% EFF, +8% ATK",
    stat: "eff",
    val: 15,
    extra: {
      atkPct: 8
    }
  }, {
    lv: 60,
    desc: "+16% DoT DMG",
    stat: "dotDmg",
    val: 16
  }, {
    lv: 70,
    desc: "+10% RES, +5 SPD, DoTs slow 5%",
    stat: "effRes",
    val: 10,
    extra: {
      spd: 5,
      dotSlow: 5
    }
  }, {
    lv: 80,
    desc: "+12% EFF, +12% ATK",
    stat: "eff",
    val: 12,
    extra: {
      atkPct: 12
    }
  }, {
    lv: 90,
    desc: "+20% DoT DMG",
    stat: "dotDmg",
    val: 20
  }, {
    lv: 100,
    desc: "High Warden: +30% all DoT DMG, +15% EFF",
    stat: "elemDot",
    val: 30,
    extra: {
      eff: 15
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
    desc: "+8% DEF",
    stat: "defPct",
    val: 8
  }, {
    lv: 20,
    desc: "+8% pierce",
    stat: "pierce",
    val: 8
  }, {
    lv: 30,
    desc: "+12% DEF, +5% ATK",
    stat: "defPct",
    val: 12,
    extra: {
      atkPct: 5
    }
  }, {
    lv: 40,
    desc: "+10% CRT",
    stat: "critR",
    val: 10
  }, {
    lv: 50,
    desc: "+15% DEF, +10% ATK",
    stat: "defPct",
    val: 15,
    extra: {
      atkPct: 10
    }
  }, {
    lv: 60,
    desc: "+14% pierce",
    stat: "pierce",
    val: 14
  }, {
    lv: 70,
    desc: "+12% CDM, shred 3%DEF/hit (5x)",
    stat: "critD",
    val: 12,
    extra: {
      armorShred: 3
    }
  }, {
    lv: 80,
    desc: "+12% DEF, +12% CRT",
    stat: "defPct",
    val: 12,
    extra: {
      critR: 12
    }
  }, {
    lv: 90,
    desc: "+18% pierce",
    stat: "pierce",
    val: 18
  }, {
    lv: 100,
    desc: "Forgemaster: +30% DEF scaling ATK",
    stat: "defAtk",
    val: 30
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
    desc: "+5% HP",
    stat: "hpPct",
    val: 5
  }, {
    lv: 20,
    desc: "+5% DEF",
    stat: "defPct",
    val: 5
  }, {
    lv: 30,
    desc: "+10% HP",
    stat: "hpPct",
    val: 10
  }, {
    lv: 40,
    desc: "+5% lifesteal",
    stat: "lifesteal",
    val: 5
  }, {
    lv: 50,
    desc: "+12% HP, +8% DEF, 5% counter",
    stat: "hpPct",
    val: 12,
    extra: {
      defPct: 8,
      counterChance: 5
    }
  }, {
    lv: 60,
    desc: "+8% DEF→ATK conversion",
    stat: "defAtk",
    val: 8
  }, {
    lv: 70,
    desc: "+8% lifesteal, 3% Regen",
    stat: "lifesteal",
    val: 8,
    extra: {
      hpRegen: 3
    }
  }, {
    lv: 80,
    desc: "+10% HP, +10% DEF",
    stat: "hpPct",
    val: 10,
    extra: {
      defPct: 10
    }
  }, {
    lv: 90,
    desc: "+12% DMG reduce",
    stat: "dmgReduce",
    val: 12
  }, {
    lv: 100,
    desc: "Mountain Chief: +25% max HP shield",
    stat: "hpShield",
    val: 25
  }]
}];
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
function elemMult(p, b) {
  if (!p || !b || p === b) return 1;
  const pe = ELEM_MAP[p];
  if (!pe) return 1;
  if (pe.counters === b) return 1.28;
  if (pe.weakTo === b) return 0.80;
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
    if (masteryLv >= mb.lv) {
      if (b[mb.stat] !== undefined) b[mb.stat] += mb.val;
      if (mb.extra) Object.entries(mb.extra).forEach(([k, v]) => {
        if (b[k] !== undefined) b[k] += v;
      });
    }
  });
  if (masteryLv > 50) {
    const boost = 1 + (masteryLv - 50) * 0.01;
    Object.keys(b).forEach(k => {
      if (typeof b[k] === "number" && b[k] > 0) b[k] = Math.round(b[k] * boost);
    });
  }
  Object.entries(getHatredPenalties(elemId, masteryLv)).forEach(([k, v]) => {
    b[k] = (b[k] || 0) + v;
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
const FACTION_HATRED = {
  fire: {
    10: "ATK -3%, burn resist -10%",
    20: "SPD -3, CRT -3%",
    30: "CDM -8%, EFF -5%",
    40: "ATK -5%, pierce -5%",
    50: "All DMG -8%, SPD -5"
  },
  water: {
    10: "HP Regen -3%, heal -5%",
    20: "HP -3%, DEF -2%",
    30: "DMG reduce -4%, RES -5%",
    40: "HP -5%, lifesteal -3%",
    50: "Heal power -12%, SPD -3"
  },
  wood: {
    10: "EFF -4%, DoT DMG -5%",
    20: "ATK -3%, RES -3%",
    30: "EFF -8%, SPD -2",
    40: "DoT DMG -10%, CRT -3%",
    50: "EFF -12%, ATK -5%, debuff dur -1t"
  },
  metal: {
    10: "DEF -3%, pierce -3%",
    20: "DEF -5%, CRT -3%",
    30: "DEF→ATK -5%, RES -4%",
    40: "DEF -8%",
    50: "DEF -12%, pierce -8%, SPD -3"
  },
  earth: {
    10: "HP -3%, lifesteal -2%",
    20: "DEF -3%, counter -3%",
    30: "HP -5%, DMG reduce -3%",
    40: "HP -8%, lifesteal -5%",
    50: "HP -10%, DEF -6%, Regen -5%"
  }
};
const HATRED_STATS = {
  fire: {
    10: {
      atkPct: -3,
      burnTaken: 10
    },
    20: {
      spd: -3,
      critR: -3
    },
    30: {
      critD: -8,
      eff: -5
    },
    40: {
      atkPct: -5,
      pierce: -5
    },
    50: {
      dmgPct: -8,
      spd: -5
    }
  },
  water: {
    10: {
      hpRegen: -3,
      healPow: -5
    },
    20: {
      hpPct: -3,
      defPct: -2
    },
    30: {
      dmgReduce: -4,
      effRes: -5
    },
    40: {
      hpPct: -5,
      lifesteal: -3
    },
    50: {
      healPow: -12,
      spd: -3
    }
  },
  wood: {
    10: {
      eff: -4,
      dotDmg: -5
    },
    20: {
      atkPct: -3,
      effRes: -3
    },
    30: {
      eff: -8,
      spd: -2
    },
    40: {
      dotDmg: -10,
      critR: -3
    },
    50: {
      eff: -12,
      atkPct: -5,
      debuffDur: -1
    }
  },
  metal: {
    10: {
      defPct: -3,
      pierce: -3
    },
    20: {
      defPct: -5,
      critR: -3
    },
    30: {
      defAtk: -5,
      effRes: -4
    },
    40: {
      defPct: -8
    },
    50: {
      defPct: -12,
      pierce: -8,
      spd: -3
    }
  },
  earth: {
    10: {
      hpPct: -3,
      lifesteal: -2
    },
    20: {
      defPct: -3,
      counterChance: -3
    },
    30: {
      hpPct: -5,
      dmgReduce: -3
    },
    40: {
      hpPct: -8,
      lifesteal: -5
    },
    50: {
      hpPct: -10,
      defPct: -6,
      hpRegen: -5
    }
  }
};
function getHatredPenalties(elemId, masteryLv) {
  const hated = ELEM_COUNTER_MAP[elemId];
  const lv = Math.min(50, Math.max(0, masteryLv || 0));
  const out = {};
  Object.entries(HATRED_STATS[hated] || {}).forEach(([m, st]) => {
    if (lv >= +m) Object.entries(st).forEach(([k, v]) => {
      out[k] = (out[k] || 0) + v;
    });
  });
  return out;
}
const FACTION_HATRED_FALLBACK = {
  10: "ATK -3%, DEF -2%",
  20: "HP -3%, SPD -2",
  30: "EFF -5%, RES -3%",
  40: "CRT -3%, ATK -4%",
  50: "HP -5%, DEF -4%, SPD -3"
};
function getNegativeElemLevel(elemId, masteryLv) {
  return Math.min(50, Math.floor((masteryLv || 0) / 1) * 1);
}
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
    power: 1.55,
    cd: 0,
    aoe: false,
    desc: "Quick slash (ATK)",
    eff: null
  }, {
    id: "t2",
    name: "Storm Wave",
    icon: "\uE002",
    type: "aoe_chain",
    power: 0.72,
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
    power: 1.1,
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
        d: "+15% EFF",
        f: m => ({
          ...m,
          bonusEff: (m.bonusEff || 0) + 15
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
    power: 1.55,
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
    power: 2.7,
    cd: 4,
    aoe: false,
    desc: "Heavy single hit (ATK+Elem)",
    eff: null
  }, {
    id: "f3",
    name: "Inferno Rain",
    icon: "\uE006",
    type: "semi_aoe_burn",
    power: 1.3,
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
    power: 1.45,
    cd: 0,
    aoe: false,
    desc: "Pierce all DEF (SPD)",
    eff: null
  }, {
    id: "v2",
    name: "Void Clone",
    icon: "\uE008",
    type: "dodge_pierce",
    power: 1.55,
    cd: 4,
    aoe: false,
    desc: "Dodge next + pierce (SPD). Shield 8%HP",
    eff: null,
    proactiveShield: 8
  }, {
    id: "v3",
    name: "Space Rift",
    icon: "\uE009",
    type: "aoe_pierce",
    power: 0.9,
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
          eff: "stun",
          effChance2: 25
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
    power: 1.5,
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
    desc: "DEF Up 3t + Regen 4%HP/t",
    eff: "def_up",
    effChance: 100,
    hpRegen: 4
  }, {
    id: "i3",
    name: "Quake Fist",
    icon: "\uE00C",
    type: "aoe_def",
    power: 0.8,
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
    power: 0.13,
    cd: 0,
    aoe: false,
    desc: "Drain 15% DMG as HP (maxHP)",
    eff: null
  }, {
    id: "h2",
    name: "Death Coil",
    icon: "\uE00E",
    type: "aoe_dot",
    power: 0.07,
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
    power: 0.14,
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
        d: "+20% EFF",
        f: m => ({
          ...m,
          bonusEff: (m.bonusEff || 0) + 20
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
    power: 1.4,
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
    power: 0.5,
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
    power: 0.8,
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
        d: "+20% EFF",
        f: m => ({
          ...m,
          bonusEff: (m.bonusEff || 0) + 20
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
        d: "+15% chance",
        f: m => ({
          ...m,
          effChance: (m.effChance || 85) + 15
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
        d: "+1 poison dur",
        f: m => ({
          ...m,
          poisonDur: (m.poisonDur || 4) + 1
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
        d: "Detonate poisons",
        f: m => ({
          ...m,
          detonates: true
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
    power: 1.85,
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
    power: 1.4,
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
        d: "+20% HP scale",
        f: m => ({
          ...m,
          hpScale: 20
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
    power: 1.5,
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
    power: 0.88,
    cd: 4,
    aoe: true,
    desc: "AoE pierce (SPD)",
    eff: null
  }, {
    id: "s3",
    name: "Supernova",
    icon: "\uE018",
    type: "aoe_nuke",
    power: 1.85,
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
    power: 0.14,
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
    power: 0.08,
    cd: 5,
    aoe: true,
    desc: "AoE drain (maxHP)",
    eff: null
  }, {
    id: "b3",
    name: "Sacrifice",
    icon: "\uE01B",
    type: "sacrifice",
    power: 3.5,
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
    power: 1.7,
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
    power: 0.92,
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
    power: 0.16,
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
    power: 1.45,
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
    power: 0.75,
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
    power: 1.2,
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
    power: 1.1,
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
    power: 0.9,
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
  const em = eqS <= 20 ? 1 + eqS * .15 : 1 + 20 * .15 + (eqS - 20) * .08;
  const ss = 1 + Math.max(0, eqS - 3) * 0.06;
  const hpB = 100 + eqS * 30 + 8;
  const atkB = 9 + eqS * 4.5 + 1.3;
  const rawSpd = 62 + eqS * 5.5 + 1.2;
  return {
    id: uid(),
    isBoss: true,
    isHuntBoss: true,
    defId: boss.id,
    name: boss.name,
    color: boss.color,
    elemId: BOSS_ELEMS[stage % 5],
    specials: boss.specials || [],
    hp: Math.round(hpB * boss.hpM * em * ss),
    maxHp: Math.round(hpB * boss.hpM * em * ss),
    atk: Math.round(atkB * boss.atkM * em * ss),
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
      shield: Math.round(hpB * boss.hpM * em * ss * 0.2),
      maxShield: Math.round(hpB * boss.hpM * em * ss * 0.2)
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
const BUFF_POOL = [{
  id: "bf_atk1",
  name: "Fierce Qi",
  icon: "\uE039",
  desc: "+5% ATK",
  rarity: "common",
  stat: "atkPct",
  val: 5
}, {
  id: "bf_hp1",
  name: "Iron Body",
  icon: "\uE03A",
  desc: "+8% HP, +3% DEF",
  rarity: "common",
  stat: "hpPct",
  val: 8,
  extra: {
    defPct: 3
  }
}, {
  id: "bf_spd1",
  name: "Swift Step",
  icon: "\uE03B",
  desc: "+8 SPD",
  rarity: "common",
  stat: "spd",
  val: 8
}, {
  id: "bf_def1",
  name: "Stone Shell",
  icon: "\uE03C",
  desc: "+5% DEF, +3 DEF",
  rarity: "common",
  stat: "defPct",
  val: 5,
  extra: {
    defFlat: 3
  }
}, {
  id: "bf_atk2",
  name: "War Spirit",
  icon: "\uE03D",
  desc: "+12% ATK, +5% CRT",
  rarity: "uncommon",
  stat: "atkPct",
  val: 12,
  extra: {
    critR: 5
  }
}, {
  id: "bf_hp2",
  name: "Jade Skin",
  icon: "\uE03E",
  desc: "+12% HP, +4% RES",
  rarity: "uncommon",
  stat: "hpPct",
  val: 12,
  extra: {
    effRes: 4
  }
}, {
  id: "bf_spd2",
  name: "Wind Walk",
  icon: "\uE03F",
  desc: "+15 SPD, +5% CRT",
  rarity: "uncommon",
  stat: "spd",
  val: 15,
  extra: {
    critR: 5
  }
}, {
  id: "bf_def2",
  name: "Turtle Guard",
  icon: "\uE040",
  desc: "+10% DEF, +5% HP",
  rarity: "uncommon",
  stat: "defPct",
  val: 10,
  extra: {
    hpPct: 5
  }
}, {
  id: "bf_crit",
  name: "Eagle Eye",
  icon: "\uE041",
  desc: "+8% CRT, +12% CDM",
  rarity: "rare",
  stat: "critR",
  val: 8,
  extra: {
    critD: 12
  }
}, {
  id: "bf_pierce",
  name: "Armor Break",
  icon: "\uE042",
  desc: "+8% pierce, +5% ATK",
  rarity: "rare",
  stat: "pierce",
  val: 8,
  extra: {
    atkPct: 5
  }
}, {
  id: "bf_drain",
  name: "Blood Pact",
  icon: "\uE043",
  desc: "+5% lifesteal, +8% HP",
  rarity: "rare",
  stat: "lifesteal",
  val: 5,
  extra: {
    hpPct: 8
  }
}, {
  id: "bf_eff",
  name: "Sage Mind",
  icon: "\uE044",
  desc: "+12% EFF, +5% RES",
  rarity: "rare",
  stat: "eff",
  val: 12,
  extra: {
    effRes: 5
  }
}, {
  id: "bf_shield",
  name: "Aegis Ward",
  icon: "\uE045",
  desc: "+10% max shield, +8% DEF",
  rarity: "rare",
  stat: "defPct",
  val: 8,
  extra: {
    shieldPct: 10
  }
}, {
  id: "bf_burst",
  name: "Killing Intent",
  icon: "\uE046",
  desc: "+18% ATK, +10% CDM, +5% pierce",
  rarity: "epic",
  stat: "atkPct",
  val: 18,
  extra: {
    critD: 10,
    pierce: 5
  }
}, {
  id: "bf_tank",
  name: "Immortal Body",
  icon: "\uE047",
  desc: "+15% HP, +12% DEF, +5% DMG reduce",
  rarity: "epic",
  stat: "hpPct",
  val: 15,
  extra: {
    defPct: 12,
    dmgReduce: 5
  }
}, {
  id: "bf_all",
  name: "Heavenly Dao",
  icon: "\uE048",
  desc: "+10% ATK+HP, +8 SPD, +5% CRT",
  rarity: "legend",
  stat: "all",
  val: 10,
  extra: {
    spd: 8,
    critR: 5
  }
}, {
  id: "bf_regen",
  name: "Living Qi",
  icon: "\uE049",
  desc: "+3% HP Regen/turn, +8% HP",
  rarity: "rare",
  stat: "hpPct",
  val: 8,
  extra: {
    hpRegen: 3
  }
}, {
  id: "bf_counter",
  name: "Iron Will",
  icon: "\uE04A",
  desc: "+8% counter chance, +5% DEF",
  rarity: "rare",
  stat: "defPct",
  val: 5,
  extra: {
    counterChance: 8
  }
}, {
  id: "bf_dodge",
  name: "Ghost Step",
  icon: "\uE04B",
  desc: "+6% dodge, +8 SPD",
  rarity: "epic",
  stat: "spd",
  val: 8,
  extra: {
    dodgeChance: 6
  }
}];
function rollBuffChoices() {
  const pool = [...BUFF_POOL];
  const picks = [];
  for (let i = 0; i < 3 && pool.length > 0; i++) {
    const w = pool.map(b => {
      const ri = RARITIES.indexOf(b.rarity);
      return Math.max(1, 8 - ri * 1.5);
    });
    const tot = w.reduce((a, b) => a + b, 0);
    let r = _globalRng.next() * tot;
    for (let j = 0; j < pool.length; j++) {
      r -= w[j];
      if (r <= 0) {
        picks.push(pool.splice(j, 1)[0]);
        break;
      }
    }
  }
  return picks;
}
function applyBuff(s, buff) {
  return {
    ...s,
    buffs: [...(s.buffs || []), {
      ...buff
    }]
  };
}
function getBuffBonuses(buffs) {
  return inBattle(2, buffs, _buffBonuses);
}
function _buffBonuses(buffs) {
  const b = {
    atkPct: 0,
    hpPct: 0,
    spd: 0,
    defFlat: 0,
    defPct: 0,
    critR: 0,
    critD: 0,
    eff: 0,
    effRes: 0,
    lifesteal: 0,
    pierce: 0,
    dmgReduce: 0,
    shieldPct: 0,
    hpRegen: 0,
    counterChance: 0,
    dodgeChance: 0,
    healPow: 0
  };
  (buffs || []).forEach(bf => {
    if (bf.stat === "all") {
      b.atkPct += bf.val;
      b.hpPct += bf.val;
      b.spd += 5;
    } else if (b[bf.stat] !== undefined) b[bf.stat] += bf.val;
    if (bf.extra) Object.entries(bf.extra).forEach(([k, v]) => {
      if (b[k] !== undefined) b[k] += v;
    });
  });
  return b;
}
function rollRarity(stage = 1, mode = "normal") {
  const boost = (mode === "endless" ? 3 : 0) + Math.floor((stage - 1) / 3);
  const w = [40, 24, 18, 11, 5, 2].map((v, i) => i === 0 ? v : Math.min(v + boost, 45));
  w[0] = Math.max(6, 100 - w.slice(1).reduce((a, b) => a + b, 0));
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
  const mainV = mainStatValue(e);
  const spdMult = e.mainStat === "spd" ? 1.5 : 1;
  const mainScore = ["critR", "critD"].includes(e.mainStat) ? mainV * 1.5 : e.mainStat === "spd" ? mainV * spdMult : mainV;
  const vis = getVisibleSubCount(e);
  let score = mainScore * 1.2;
  (e.allSubStats || []).slice(0, vis).forEach(s => {
    const mult = s.key === "spd" ? 1.8 : s.key.includes("Pct") ? 1.5 : 1;
    score += s.val * mult;
  });
  const ri = RARITIES.indexOf(e.rarity);
  score *= 1 + ri * 0.15;
  if (e.setId) score *= 1.1;
  return Math.round(score);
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
    desc: "Enhance +15 gear: boost all stats",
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
    (e.allSubStats || []).slice(0, vis).forEach(sub => add(sub.key, sub.val));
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
  return 100 + es.spd + bb.spd + (mb.spd || 0);
}
function calcEff(equips, buffs, mastery) {
  const es = getEquipStats(equips);
  const bb = getBuffBonuses(buffs);
  const mb = mastery || {};
  return es.eff + (bb.eff || 0) + (mb.eff || 0);
}
function calcEffRes(equips, buffs, mastery) {
  const es = getEquipStats(equips);
  const bb = getBuffBonuses(buffs);
  const mb = mastery || {};
  return es.effRes + (bb.effRes || 0) + (mb.effRes || 0);
}
function calcCritR(equips, buffs, mastery) {
  const es = getEquipStats(equips);
  const bb = getBuffBonuses(buffs);
  const mb = mastery || {};
  return 5 + es.critR + (bb.critR || 0) + (mb.critR || 0);
}
function calcCritD(equips, buffs, mastery) {
  const es = getEquipStats(equips);
  const bb = getBuffBonuses(buffs);
  const mb = mastery || {};
  let cr = calcCritR(equips, buffs, mastery);
  let cd = 150 + es.critD + (bb.critD || 0) + (mb.critD || 0);
  if (cr > 100) cd += Math.floor((cr - 100) * 2);
  return cd;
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
const SCALE_MULT = {
  atk: 1.0,
  spd: 1.15,
  def: 1.6,
  hp: 0.20,
  atk_elem: 1.05
};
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
  const ss = school?.scaleStat || "atk";
  const sm = SCALE_MULT[ss] || 1.0;
  const rm = RARITY_MULT[school?.rarity] || 1.0;
  if (ss === "spd") return Math.floor(spd * move.power * sm * rm);
  if (ss === "def") return Math.floor((def * sm * (move.defScale || 1) + atk * 0.3 + (move.hpScale ? maxHp * SCALE_MULT.hp * move.hpScale / 100 : 0)) * move.power * rm);
  if (ss === "hp") {
    const convRate = Math.min(1.0, 1.0 - Math.max(0, (maxHp - 1000) / 6000) * 0.25);
    return Math.floor(maxHp * move.power * sm * convRate * rm);
  }
  if (ss === "atk_elem") {
    const em = elemMult(pElem, tElem);
    return Math.floor(atk * move.power * Math.max(em * sm, 1.05) * rm);
  }
  return Math.floor(atk * move.power * sm * rm);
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
  if (isCountered(pElem, tElem)) effCritR = Math.max(0, effCritR - 20);
  if (elemMult(pElem, tElem) > 1) effCritR += cs.elemCrit;
  effCritR += branchCritBonus(move, opts.tgt);
  const isCrit = combatChance(effCritR);
  fxAdd(true, "hit");
  if (isCrit) fxAdd(true, "crit");
  if (isCrit) base = Math.floor(base * (critD + (move.bonusCritD || 0)) / 100);
  const em2 = elemMult(pElem, tElem);
  base = Math.floor(base * em2);
  base = Math.floor(base * (1 + cs.dmgPct / 100) * (opts.atkDown ? 0.88 : 1) * (opts.atkUp ? 1.1 : 1) * executeMult(move, opts.tgt) * enemyDefMult(opts.tgt, move, cs));
  return {
    dmg: Math.max(1, base + combatInt(-2, 3)),
    isCrit
  };
}
function previewDmg(equips, stage, move, school, tElem, pElem, maxHp, cl = 1, buffs, mastery, opts = {}) {
  const cs = opts.cs || combatStats(equips, buffs, mastery);
  let base = moveBaseDmg(equips, stage, move, school, tElem, pElem, maxHp, cl, buffs, mastery, cs, opts.hpPct);
  let critR = Math.min(calcCritR(equips, buffs, mastery), 100);
  if (isCountered(pElem, tElem)) critR = Math.max(0, critR - 20);
  if (elemMult(pElem, tElem) > 1) critR += cs.elemCrit;
  critR += branchCritBonus(move, opts.tgt);
  critR = Math.min(critR, 100) / 100;
  const critD = (calcCritD(equips, buffs, mastery) + (move.bonusCritD || 0)) / 100;
  base = Math.floor(base * (1 + critR * (critD - 1)));
  base = Math.floor(base * elemMult(pElem, tElem) * (1 + cs.dmgPct / 100) * (opts.atkDown ? 0.88 : 1) * (opts.atkUp ? 1.1 : 1) * executeMult(move, opts.tgt) * enemyDefMult(opts.tgt, move, cs));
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
    const p = state.pvp || {};
    if (p.pActed && !p.gActed && state.enemies[0]?.hp > 0) state = {
      ...state,
      enemies: [{
        ...state.enemies[0],
        cr: Math.max(100, state.enemies[0].cr || 0)
      }]
    };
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
  function doEnemyTurn(eidx) {
    const e = enemies[eidx];
    if (!e || e.hp <= 0) return;
    lastActor = e.id;
    let ne = {
      ...e,
      stunned: false,
      cr: 0
    };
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
        stunned: false,
        stunImm: !!ne.hero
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
      pfx = ga.cur.pfx;
      dg = ga.cur.dodge;
      ref = ga.cur.reflectActive;
      pcr = Math.max(-50, pcr + (ga.cur._crShift || 0));
      state = {
        ...state,
        ghost: ga.ghost,
        pvp: {
          ...(state.pvp || {}),
          gActed: true,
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
      if (hp <= 0 && !tryRevive()) return "dead";
      if (!state.pvp.pActed) pcr = Math.max(pcr, 100);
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
    const si = provoked ? 0 : chooseEnemySkill(ne, skills, cds);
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
      const totalDef = baseDef + (defLeft > 0 ? defAmt : 0);
      let rawA = Math.floor(ne.atk * (sk.mult || 1.0) * scale);
      if (ne.enraged) rawA = Math.floor(rawA * 1.1);
      if ((ne.atkUp || 0) > 0) rawA = Math.floor(rawA * 1.1);
      if ((ne.atkDown || 0) > 0) rawA = Math.floor(rawA * (1 - (ne.atkDownPct || 12) / 100));
      if (mp.afterimageDmgReduce && (ne.afterimageStacks || 0) > 0) rawA = Math.floor(rawA * (1 - Math.min(15, ne.afterimageStacks * mp.afterimageDmgReduce) / 100));
      const raw = Math.max(1, rawA + combatInt(-2, 3));
      const dmg = Math.max(1, Math.floor((raw - Math.floor(totalDef * 0.45)) * (1 - dmgReduce)));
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
            const bombDmg = Math.floor((cloneState.maxHp - 0) * cloneState.deathBombPct / 100 * 1.6);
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
      if (bonuses.reflect > 0) {
        const rr = Math.floor(dmg * bonuses.reflect / 100);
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
      defLeft = Math.max(0, defLeft - 1);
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
      if (hp <= 0 && !tryRevive()) return "dead";
      if (!cloneHit && cs.counter > 0 && ne.hp > 0 && combatChance(cs.counter)) {
        const s1 = martial?.moves?.[0] || DEFAULT_S1;
        const {
          dmg: cd0
        } = calcMoveDmg(equips, state.stage, s1, martial, ne.elemId, elem?.id, maxHp, cl, buffs, mastery, {
          tgt: ne,
          cs,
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
      pfx = {
        ...pfx,
        spdDown: dec("spdDown"),
        atkDown: dec("atkDown"),
        healBlock: dec("healBlock"),
        fortify: dec("fortify"),
        regenTurns: dec("regenTurns"),
        atkUp: dec("atkUp")
      };
      if (hp <= 0 && !tryRevive()) return deadState();
    }
    roundNum++;
    if (pfx.stun) {
      pfx = {
        ...pfx,
        stun: false,
        stunImm: state.mode === "pvp"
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
function makeEnemy(stage, wave, isBoss, defIdx = 0, mode = "normal") {
  const em = mode === "endless" ? stage <= 20 ? 1 + stage * .15 : 1 + 20 * .15 + (stage - 20) * .08 : 1.0 + stage * 0.05;
  const ss = 1 + Math.max(0, stage - 3) * 0.06;
  const def = isBoss ? BOSS_DEFS[Math.min(defIdx, 9)] : _globalRng.pick(MINION_DEFS);
  const hpB = isBoss ? 100 + stage * 30 + wave * 8 : 42 + stage * 14 + wave * 4;
  const atkB = isBoss ? 9 + stage * 4.5 + wave * 1.3 : 5 + stage * 3.2 + wave * .9;
  const baseSpdRaw = isBoss ? 88 + stage * 4.5 + wave * 1.0 : 75 + stage * 3.2 + wave * 0.5;
  const finalSpd = capEnemySpd(Math.floor(baseSpdRaw * def.spdM));
  return {
    id: uid(),
    isBoss,
    defId: def.id,
    name: def.name,
    color: def.color,
    elemId: BOSS_ELEMS[Math.min(isBoss ? defIdx : _globalRng.int(0, 4), 9)],
    hp: Math.round(hpB * def.hpM * em * ss),
    maxHp: Math.round(hpB * def.hpM * em * ss),
    atk: Math.round(atkB * def.atkM * em * ss),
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
    shield: isBoss && mode === "endless" && stage >= 30 ? Math.round(hpB * def.hpM * em * ss * 0.15) : 0,
    maxShield: isBoss && mode === "endless" && stage >= 30 ? Math.round(hpB * def.hpM * em * ss * 0.15) : 0,
    regenShield: isBoss && mode === "endless" && stage >= 30,
    defBreakTurns: 0
  };
}
function stageWaves(mode, stage) {
  if (mode?.startsWith?.("hunt_")) return 5;
  if (mode === "endless") {
    if (stage <= 20) return Math.min(6 + Math.floor(stage / 2), 10);
    return Math.min(8 + Math.floor((stage - 20) / 5), 10);
  }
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
    const em = mode === "endless" || huntEqStage > 0 ? eqS <= 20 ? 1 + eqS * .15 : 1 + 20 * .15 + (eqS - 20) * .08 : 1.0 + stage * 0.05;
    const ss = 1 + Math.max(0, eqS - 3) * 0.06;
    const hpB = 70 + eqS * 22 + wave * 6;
    const atkB = 7 + eqS * 4 + wave * 1.1;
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
      hp: Math.round(hpB * ed.hpM * em * ss),
      maxHp: Math.round(hpB * ed.hpM * em * ss),
      atk: Math.round(atkB * ed.atkM * em * ss),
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
  const off = atk * (1 + cr * Math.max(0, cd - 1)) * (1 + (cs.dmgPct || 0) / 100) * (1 + (cs.pierce || 0) / 200) * (spd / 100);
  const ehp = hp * (1 + def / 400) / (1 - Math.min(0.5, (cs.dmgReduce || 0) / 100));
  const util = (eff + res) * 8 + (cs.lifesteal || 0) * 20 + (cs.dodge || 0) * 25 + (p.martial?.level || 0) * 40;
  return Math.max(1, Math.round(off * 2 + ehp * 0.2 + util));
}
const STORY_REC = [100, 430, 790, 1240, 1550, 1870, 2360, 2690, 2970, 3060];
function recPower(mode, stage) {
  const s = Math.max(1, stage | 0);
  if (mode === "normal") return STORY_REC[Math.min(9, s - 1)];
  const v = s <= 20 ? 3200 + 260 * s : 8400 * Math.pow(1.055, s - 20);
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
    breakPick: run.breakPick || undefined
  };
}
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
  const stage = startStage,
    wave = 1,
    tw = stageWaves(mode, stage);
  const enemies = makeWave(stage, wave, tw, mode, player._huntDiff || 0, player._hunt || null);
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
    hunt: player._hunt || null,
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
  const ct2 = ELEM_COUNTER_MAP[s.elemId];
  if (ct2) fl[ct2] = Math.max(-50, -mlv);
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
    if (eff === "stun" && ne.stunImm) {
      fxAdd(true, "res:stun");
      return ne;
    }
    chance = clamp(chance - (ne.res || 0), PVP_RULES.effMin, PVP_RULES.effMax);
  }
  if (!eff) return ne;
  if (!combatChance(chance)) {
    fxAdd(true, "res:" + eff);
    return ne;
  }
  fxAdd(true, "land:" + eff);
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
function martialBranches(martial) {
  if (!martial) return null;
  return (martial.tier || 1) >= 2 ? T2_SKILL_LIB._branches(martial) : SCHOOL_MAP[martial.schoolId]?.branches || null;
}
function executeSkill(s, mi) {
  if (s.mode !== "pvp") return withFx(s, x => retarget(_executeSkill(retarget(x), mi)));
  if (s.phase !== "combat") return s;
  _battleSeed = s.pvp.seed;
  const r = withFx(s, s0 => {
    const x = {
      ...s0,
      pfx: {
        ...(s0.pfx || {}),
        stunImm: false
      },
      pvp: {
        ...s0.pvp,
        pActed: true,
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
  } = s;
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
  const cs = {
    ...cs0,
    burnDurBase: move.burnDur || 3,
    poisonDurBase: move.poisonDur || 3
  };
  let pfx = {
    ...(s.pfx || makePfx(cs))
  };
  const getDmg = tgt => calcMoveDmg(equips, s.stage, move, mart, tgt?.elemId, pElem, maxHp, cl, buffs, mastery, {
    tgt,
    cs,
    hpPct: hp / maxHp,
    atkDown: (pfx.atkDown || 0) > 0,
    atkUp: (pfx.atkUp || 0) > 0
  });
  const healAmt = a => (pfx.healBlock || 0) > 0 ? 0 : Math.max(0, Math.floor(a * (1 + cs.healPow / 100)));
  const eff = calcEff(equips, buffs, mastery);
  let kills = 0,
    reflected = 0;
  const branchOnHit = ne => {
    if (ne.hp <= 0) {
      if (move.healOnKill) kills++;
      return ne;
    }
    const chance = c => combatChance(Math.max(Math.min(c, 15), c + eff - (ne.res || 0)));
    const crHit = move.crDelay ? chance(60) : false;
    if (move.crDelay) fxAdd(true, (crHit ? "land:" : "res:") + "cr_delay");
    if (crHit) {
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
    if (move.atkDebuff) ne = {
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
    if (move.provoke && combatChance(move.provoke)) {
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
    if (s.mode === "pvp") {
      const t = Math.max(s._pvpTurn || 0, s._playerTurns || 0, s.ghost?._playerTurns || 0);
      if (t >= PVP_RULES.suddenFrom) d = Math.floor(d * (1 + PVP_RULES.suddenStep * (t - PVP_RULES.suddenFrom + 1)));
    }
    if (ne.hero) {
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
      d = Math.floor(d * (1 - (ne.dr || 0) / 100));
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
        const c0 = previewDmg(D.equips, 1, s1, D.martial, elem?.id, D.elemId, D.maxHp, D.cl || 1, D.buffs, D.mastery, {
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
      const r2 = Math.floor(d * 0.15);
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
    if (move.detonateAtkUp && (move.type || "") === "detonate") p = {
      ...p,
      atkUp: 3
    };
    if (move.taunt) {
      es = es.map(e => e.hp > 0 ? {
        ...e,
        provoked: 1
      } : e);
      lg = [...lg.slice(-60), {
        id: uid(),
        msg: `❗ Taunt: enemies may only basic attack`,
        cls: "skill"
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
      pCR: Math.max(ns.pCR || 0, move.crPush || 0),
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
    let hpGain = Math.floor(0.18 * atk * (1 + 0.25 * aiStacks));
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
      const healAmt = Math.floor(d * move.cloneHealPct / 100);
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
    if (!clone || clone.hp <= 0) {
      const atk = calcAtk(equips, s.stage, cl, buffs, mastery);
      const cloneMaxHp = Math.floor(0.7 * maxHp + 1.2 * atk);
      const dur = 4 + (move.bonusCloneDur || 0);
      const newClone = {
        hp: cloneMaxHp,
        maxHp: cloneMaxHp,
        immortality: true,
        turnsLeft: dur,
        dmgReduce: move.cloneDmgReduce || 0,
        deathBombPct: move.deathBombPct || 0,
        cloneAtkDown: move.cloneAtkDown || false,
        immortalHealPct: move.immortalHealPct || 0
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
      const bombMult = move.bombMult || 1.6;
      const missingHp = Math.max(0, clone.maxHp - clone.hp);
      let baseBomb = Math.max(Math.floor(clone.maxHp * 0.2), Math.floor(bombMult * missingHp));
      if (move.overloadBombBonus && clone.hp >= clone.maxHp * 1.5) baseBomb = Math.floor(baseBomb * (1 + move.overloadBombBonus / 100));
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
        if (move.bonusCloneBombPct) d = Math.floor(d * (1 + move.bonusCloneBombPct * aiStacks / 100));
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
        const sh = Math.floor(baseBomb * move.detonateShieldPct / 100);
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
    const shAmt = Math.floor(defVal * move.defShieldPct / 100);
    pShield = Math.min(maxHp, pShield + shAmt);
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
      const shAmt = Math.floor(defVal * move.stunShieldPct / 100);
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
      const trueDmg = Math.floor(baseDmg * (1 + debuffCount * 0.35));
      statDmg += trueDmg;
      fxDmg(trueDmg);
      eRecv[e.id] = (eRecv[e.id] || 0) + trueDmg;
      const ne = {
        ...e,
        hp: Math.max(0, e.hp - trueDmg),
        dotTurns: 0,
        dotDmg: 0,
        poisonStacks: 0,
        poisonDur: 0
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
      if (bonuses.defBreak > 0) ne = {
        ...ne,
        defBreakTurns: Math.max(ne.defBreakTurns || 0, bonuses.defBreak)
      };
      return ne;
    });
    log = [...log.slice(-60), {
      id: uid(),
      msg: `⊕ ${move.name} ALL ~${Math.floor(tot / (enemies.filter(e => e.hp > 0).length || 1))}`,
      cls: "aoe"
    }];
    if (type.includes("drain") || type.includes("true_drain")) {
      const h = healAmt(tot * .12);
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
    if (type.includes("poison")) ne = applyEnemyEffect(ne, "poison", 100, d, cs);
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
      const h = healAmt(d * (move.drainPct || 18) / 100);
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
    if (type === "buff_def") {
      defBuff = 3;
      defBuffAmt = Math.floor(calcDef(equips, cl, buffs, mastery) * 1.6);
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
    if (type === "dodge_pierce") {
      dodge = true;
      log = [...log.slice(-60), {
        id: uid(),
        msg: "💨 Dodge ready",
        cls: "skill"
      }];
    }
    if (bonuses.defBreak > 0) ne = {
      ...ne,
      defBreakTurns: Math.max(ne.defBreakTurns || 0, bonuses.defBreak)
    };
    enemies = enemies.map((e, i) => i === targetIdx ? ne : e);
    if (isCrit) sfx("crit");else sfx("hit");
    if (cs.lifesteal + (move.lifestealBonus || 0) > 0) {
      const ls = healAmt(d * (cs.lifesteal + (move.lifestealBonus || 0)) / 100);
      statHeal += ls;
      fxHeal(ls);
      hp = Math.min(maxHp, hp + ls);
    }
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
  if (bonuses.extraTurn > 0 && combatChance(bonuses.extraTurn) && ns.phase === "combat") {
    fxAdd(true, "extra");
    ns = {
      ...ns,
      pCR: 100
    };
    ns.log = [...ns.log.slice(-60), {
      id: uid(),
      msg: "⚡ Extra Turn!",
      cls: "merge"
    }];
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
    if (roll < 62) loots.push(makeEquip(s.stage, s.mode));else if (roll < 84) loots.push(makeMartialItem(s.stage, s.mode));else if (roll < 89) loots.push(makeEnhanceStone());else if (roll < 94) loots.push(makeReforgeStone());else loots.push(makeSkillBook(rng(1, 3)));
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
  return ns;
}
function checkCleared(s) {
  if (s._mirror) return s;
  if (s.mode === "pvp") return pvpCheckEnd(s);
  return s.enemies.every(e => e.hp <= 0) ? waveCleared(s) : s;
}
const PVP_SEASON = "1.1.3";
const ENGINE_VER = "1.1.3";
const PVP_RULES = {
  hpMul: 2,
  healCut: 30,
  headStartMax: 30,
  suddenFrom: 20,
  suddenStep: 0.10,
  maxTurns: 30,
  effMin: 15,
  effMax: 85,
  boardFrom: 20
};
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
const MOVE_CMP = ["power", "cd", "aoe", "spdBonus", "bonusCrit", "bonusCritD", "bonusEff", "crDelay", "multiDebuff", "dualAtkBonus", "lifestealBonus", "counterChance", "dmgReduce", "selfHeal", "healPct", "regen", "defShred", "atkDebuff", "provoke", "taunt", "cleanse", "burnDur", "poisonDur", "defIgnore", "crPush", "revive", "detonates", "healOnKill"];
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
    name: p.heroName || "",
    code: p.heroCode || "",
    elem: p.elemId,
    cl: p.cl || 1,
    ml: p.masteryLv || 0,
    buffs: (p.buffs || []).map(b => b && b.id).filter(Boolean),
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
    buffs,
    art,
    eq
  } = c;
  const a = art ? {
    ...art,
    plan: undefined
  } : null;
  return hash28(JSON.stringify({
    elem,
    buffs,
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
  const buffs = (c.buffs || []).map(id => BUFF_POOL.find(b => b.id === id)).filter(Boolean).map(b => ({
    ...b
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
function pvpRuleBuff(p, m) {
  const cs = combatStats(p.equips, p.buffs, m);
  return {
    id: "pvp_rules",
    name: "PvP rules",
    icon: "⚖",
    desc: "PvP: healing and lifesteal −30%",
    stat: "healPow",
    val: -PVP_RULES.healCut,
    extra: {
      lifesteal: -Math.round((cs.lifesteal || 0) * PVP_RULES.healCut / 100)
    },
    hidden: true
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
    spd: playerSpdOf(P.equips, P.buffs, m, P.martial),
    res: calcEffRes(P.equips, P.buffs, m),
    shield: P.shield || 0,
    dr: Math.min(50, cs.dmgReduce + mp.dmgReduce),
    dodgeP: cs.dodge,
    dg: typeof P.dodge === "number" ? P.dodge : P.dodge ? 1 : 0,
    refl: getSetBonuses(P.equips).bonuses.reflect || 0,
    reflAct: !!P.reflectActive,
    reflPct: P.reflectPct || 28,
    ctr: clamp(cs.counter + mp.counterChance, 0, 100),
    stunned: !!pfx.stun,
    stunImm: !!pfx.stunImm,
    dotTurns: pfx.burnTurns || 0,
    poisonStacks: pfx.poisonStacks || 0,
    poisonDur: pfx.poisonDur || 0,
    dotDmg: Math.max(pfx.burnTurns > 0 ? pfx.burnDmg || 0 : 0, pfx.poisonStacks > 0 ? pfx.poisonDmg || 0 : 0),
    spdDown: pfx.spdDown || 0,
    atkDown: pfx.atkDown || 0,
    healBlock: pfx.healBlock || 0
  };
}
function mergeView(P, v, before) {
  const pfx = {
    ...(P.pfx || {})
  };
  if (v.stunned && !pfx.stunImm) pfx.stun = true;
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
    hp: v.hp,
    shield: v.shield || 0,
    pfx,
    dodge: v.dg,
    reflectActive: !!v.reflAct,
    _crShift: (v.cr || 0) - (before.cr || 0)
  };
}
function pvpStartCR(a, b) {
  const f = Math.max(a, b),
    sl = Math.min(a, b);
  const head = f > 0 ? Math.min(PVP_RULES.headStartMax, 100 * (f - sl) / f) : 0;
  return a >= b ? [head, 0] : [0, head];
}
function newDuel(player, card, opt = {}) {
  const g0 = heroFromCard(card);
  if (!g0 || !g0.martial) return null;
  const seed = opt.seed >>> 0 || 1;
  seedBattle(seed);
  const prep = P0 => {
    const P = {
      ...P0,
      buffs: []
    };
    const m = getMasteryBonuses(P.elemId, P.masteryLv || 0);
    const buffs = [pvpRuleBuff(P, m)];
    const maxHp = calcMaxHp(P.equips, 1, P.cl || 1, buffs, m) * PVP_RULES.hpMul;
    const cs = combatStats(P.equips, buffs, m);
    return {
      ...P,
      buffs,
      mastery: m,
      maxHp,
      hp: maxHp,
      shield: cs.shieldPct ? Math.floor(maxHp * cs.shieldPct / 100 / PVP_RULES.hpMul) : 0,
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
  const atk = opt.atk || heroCard(player),
    a0 = heroFromCard(atk);
  if (!a0) return null;
  const {
    elemId,
    elem,
    cl,
    masteryLv,
    equips,
    martial
  } = a0;
  const me = prep({
    ...player,
    elemId,
    elem,
    cl,
    masteryLv,
    equips,
    martial
  });
  const gh = prep(g0);
  const pSpd = playerSpdOf(me.equips, me.buffs, me.mastery, me.martial),
    gSpd = playerSpdOf(gh.equips, gh.buffs, gh.mastery, gh.martial);
  const [pc, gc] = pvpStartCR(pSpd, gSpd);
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
    _adjustedPSpd: pSpd,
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
      pActed: false,
      gActed: false,
      first: null
    },
    log: [{
      id: uid(),
      msg: `⚔ Duel with ${gh.heroName} #${gh.heroCode} — HP ×${PVP_RULES.hpMul}, healing −${PVP_RULES.healCut}%, no blessings`,
      cls: "sys"
    }],
    ...freshCounts([]),
    _duelHp: [],
    reports: []
  };
  return resolveEnemyPhase(run);
}
function ghostAct(state, cur, gv) {
  const pvpS = state.pvp || {};
  let g = {
    ...state.ghost
  };
  const before = heroView(cur);
  g = mergeView(g, gv, heroView(g));
  g.pfx = {
    ...g.pfx,
    stun: false,
    stunImm: false
  };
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
    const h = Math.min(g.maxHp - g.hp, Math.floor(g.maxHp * regen / 100 * (1 - PVP_RULES.healCut / 100)));
    g.hp += h;
    fxAdd(false, "regen", h);
  }
  if (g.pfx) g.pfx = {
    ...g.pfx,
    regenTurns: Math.max(0, (g.pfx.regenTurns || 0) - 1),
    fortify: Math.max(0, (g.pfx.fortify || 0) - 1),
    atkUp: Math.max(0, (g.pfx.atkUp || 0) - 1)
  };
  const pv = {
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
    cr: Math.max(0, r.pCR || 0),
    stunImm: false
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
function pvpCheckEnd(s) {
  if (s.mode !== "pvp" || s.phase !== "combat") return s;
  const gv = s.enemies[0];
  if (!gv || gv.hp <= 0) return duelOver(s, true, "the ghost falls");
  if (s.hp <= 0) return duelOver(s, false, "you fall");
  const mt = PVP_RULES.maxTurns;
  if ((s._playerTurns || 0) >= mt && (s.ghost?._playerTurns || 0) >= mt) {
    const pp = s.hp / s.maxHp,
      gp = gv.hp / gv.maxHp;
    return duelOver(s, pp > gp, pp > gp ? "more HP left after 30 turns" : "turn limit: the defender keeps the tie");
  }
  return s;
}
function pvpPower(p) {
  return p ? powerOf({
    ...p,
    buffs: []
  }) : 0;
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
function autoChoose(s) {
  const aliveIdx = s.enemies.map((e, i) => e.hp > 0 ? i : -1).filter(i => i >= 0);
  if (!aliveIdx.length) return {
    mi: 0,
    targetIdx: s.targetIdx || 0
  };
  const moves = s.martial?.moves || [DEFAULT_S1];
  const hpPct = s.maxHp > 0 ? s.hp / s.maxHp : 1;
  const schoolId = s.martial?.schoolId || "";
  const aliveEnemies = aliveIdx.map(i => s.enemies[i]);
  let chosenMi = 0;
  let goapTargetIdx = null;
  const plan = skillPlanOf(s.martial, moves.length);
  const mvReady = i => moves[i] && (moves[i].currentCd || 0) === 0 && !(moves[i].type === "phantom_s2" && (!s.clone || s.clone.hp <= 0));
  const ruleOk = f => f === "always" || f === "multi" && aliveIdx.length >= 2 || f === "boss" && aliveEnemies.some(e => e.isBoss || e.isElite) || f === "lowhp" && hpPct < 0.5;
  const rulePick = plan.order.find(i => mvReady(i) && ruleOk(plan.freq[i]));
  const goapAllowed = i => plan.freq[i] === "ai" || i === 0 && plan.freq.every((f, j) => j === 0 || !mvReady(j) || f === "never" || f !== "ai");
  if (rulePick !== undefined) {
    chosenMi = rulePick;
  } else if (!plan.freq.some((f, i) => f === "ai" && mvReady(i))) {
    chosenMi = mvReady(0) ? 0 : Math.max(0, moves.findIndex((m, i) => mvReady(i) && plan.freq[i] !== "never"));
  } else {
    const world = {
      self: {
        hpPct,
        shield: s.shield || 0,
        maxHp: s.maxHp,
        buffs: s.buffs || [],
        cooldowns: moves.map(m => m?.currentCd || 0),
        stats: {
          atk: calcAtk(s.equips, s.stage, s.cl || 1, s.buffs, s.mastery),
          def: calcDef(s.equips, s.cl || 1, s.buffs, s.mastery),
          spd: playerSpdOf(s.equips, s.buffs, s.mastery, s.martial),
          critR: calcCritR(s.equips, s.buffs, s.mastery),
          critD: calcCritD(s.equips, s.buffs, s.mastery),
          eff: calcEff(s.equips, s.buffs, s.mastery)
        },
        clone: s.clone || null
      },
      enemies: aliveIdx.map(i => {
        const e = s.enemies[i];
        const effSpd = e.spdDown ? Math.floor(e.spd * 0.8) : e.spd;
        return {
          idx: i,
          hpPct: e.hp / e.maxHp,
          hp: e.hp,
          maxHp: e.maxHp,
          shield: e.shield || 0,
          alive: true,
          isBoss: e.isBoss || false,
          isElite: e.isElite || false,
          stunned: e.stunned || false,
          enraged: e.enraged || false,
          dotTurns: e.dotTurns || 0,
          poisonStacks: e.poisonStacks || 0,
          afterimageStacks: e.afterimageStacks || 0,
          defBreakTurns: e.defBreakTurns || 0,
          spdDown: e.spdDown || 0,
          spd: effSpd,
          tier: spdTier(effSpd),
          res: e.res || 0,
          atkDown: e.atkDown || 0,
          healBlock: e.healBlock || 0,
          defDown: e.defDown || 0,
          stunImm: !!e.stunImm,
          hero: !!e.hero,
          threat: (e.isBoss ? 1.5 : e.isElite ? 1.2 : 1.0) * (e.enraged ? 1.4 : 1.0)
        };
      }),
      context: {
        stage: s.stage,
        wave: s.wave,
        mode: s.mode
      }
    };
    const goals = {
      survive: 1.0,
      kill_threat: 0.9,
      burst_setup: 0.7,
      preserve_resources: 0.4
    };
    if (hpPct < 0.35) goals.survive = 2.0;
    if (hpPct < 0.2) goals.survive = 3.0;
    const nextAfterMe = predictTurns({
      ...s,
      pCR: 0
    }, 1)[0];
    const bossAboutToAct = s.enemies.some(e => e.id === nextAfterMe && e.isBoss);
    if (bossAboutToAct && (s.shield || 0) < s.maxHp * 0.1) goals.survive += 0.7;
    const hasSetupTarget = world.enemies.some(e => e.defBreakTurns > 0 || e.afterimageStacks >= 2);
    if (hasSetupTarget) goals.burst_setup += 0.8;
    const lowHpEnemy = world.enemies.find(e => e.hpPct < 0.3);
    if (lowHpEnemy) goals.kill_threat += 0.8;
    if (world.enemies.length === 1 && world.enemies[0].hpPct < 0.25) goals.kill_threat += 1.0;
    const available = moves.map((m, i) => ({
      m,
      i,
      ready: (m?.currentCd || 0) === 0
    })).filter(x => x.ready && goapAllowed(x.i));
    if (available.length === 0) {
      chosenMi = 0;
    } else {
      let bestEV = -Infinity;
      let bestAction = available[0];
      const scaleStat = s.martial?.scaleStat || "atk";
      const SMULT = {
        atk: 1.0,
        spd: 1.15,
        def: 1.6,
        hp: 0.20,
        atk_elem: 1.05
      };
      const sm = SMULT[scaleStat] || 1.0;
      let effBaseStat;
      if (scaleStat === "spd") effBaseStat = world.self.stats.spd * sm;else if (scaleStat === "def") effBaseStat = world.self.stats.def * sm + world.self.stats.atk * 0.3;else if (scaleStat === "hp") effBaseStat = s.maxHp * sm;else if (scaleStat === "atk_elem") effBaseStat = world.self.stats.atk * sm;else effBaseStat = world.self.stats.atk;
      const refDmg = Math.max(1, effBaseStat * (available[0].m.power || 1));
      const selfEff = world.self.stats.eff;
      const fxBase = (id, en) => id === "stun" ? 0.5 + (en.isBoss ? 0.3 : 0) + (en.spd >= 130 ? 0.3 : 0) : id === "cr_delay" ? 0.2 : id === "def_break" ? 0.35 * (en.isBoss ? 1.5 : 1) : id === "spd_down" ? 0.15 + (en.spd > world.self.stats.spd ? 0.1 : 0) : id === "atk_down" ? 0.2 * (hpPct < 0.5 ? 2 : 1) : id === "heal_block" ? 0.1 + (en.hero ? 0.25 : 0) : id === "def_down" ? 0.25 : id === "provoke" ? 0.15 : id === "burn" || id === "poison" ? 0.15 : 0;
      const hasFx = (id, en) => id === "stun" ? en.stunned || en.stunImm : id === "spd_down" ? en.spdDown > 1 : id === "atk_down" ? en.atkDown > 1 : id === "burn" ? en.dotTurns > 1 : id === "heal_block" ? en.healBlock > 1 : id === "def_break" ? en.defBreakTurns > 1 : id === "poison" ? en.poisonStacks >= 5 : false;
      const land = (c, en) => {
        const x = en.hero ? clamp(c + selfEff - (en.res || 0), PVP_RULES.effMin, PVP_RULES.effMax) : Math.max(Math.min(c, 15), c + selfEff - (en.res || 0));
        return clamp(x, 0, 100) / 100;
      };
      const fxVal = (m, en) => {
        let v = 0;
        const one = (id, c) => {
          if (!id || !c) return;
          const b = fxBase(id, en);
          if (!b) return;
          v += land(c, en) * b * (hasFx(id, en) ? id === "stun" ? 0 : 0.1 : 1);
        };
        one(m.eff, (m.effChance || m.effChance2 || 0) + (m.bonusEff || 0));
        one(m.eff2, m.eff2Chance);
        if (m.multiDebuff) ["spd_down", "atk_down", "def_break"].forEach(id => {
          const b = fxBase(id, en);
          v += land(35, en) * b / 3 * (hasFx(id, en) ? 0.1 : 1);
        });
        if (m.defShred && !(en.defDown > 0)) v += 0.2;
        if (m.atkDebuff && !(en.atkDown > 1)) v += 0.15;
        if (m.crDelay) v += land(60, en) * 0.2;
        return v * refDmg;
      };
      for (const act of available) {
        const m = act.m;
        const type = m.type || "";
        let bestTargetIdx = s.targetIdx;
        let bestTargetScore = -Infinity;
        for (const en of world.enemies) {
          const tVal = 1.0 + en.threat * 0.35 + (en.isBoss ? 0.4 : 0) + (en.hpPct < 0.3 ? 0.25 : 0) + (m.aoe ? 0 : fxVal(m, en) / refDmg);
          if (tVal > bestTargetScore) {
            bestTargetScore = tVal;
            bestTargetIdx = en.idx;
          }
        }
        const tgt = world.enemies.find(e => e.idx === bestTargetIdx) || world.enemies[0];
        let offenseEV = 0;
        if (m.power > 0) {
          const baseDmg = effBaseStat * m.power;
          const critMult = 1 + world.self.stats.critR / 100 * (world.self.stats.critD / 100 - 1);
          const targetValue = 1.0 + tgt.threat * 0.35 + (tgt.isBoss ? 0.4 : 0) + (tgt.hpPct < 0.3 ? 0.25 : 0);
          if (m.aoe) {
            const nAlive = world.enemies.length;
            const avgThreat = world.enemies.reduce((s, e) => s + 1.0 + e.threat * 0.35, 0) / Math.max(1, nAlive);
            offenseEV = baseDmg * critMult * avgThreat * nAlive;
          } else if (m.semiAoe) {
            const hits = Math.min(world.enemies.length, m.semiAoe);
            offenseEV = baseDmg * critMult * targetValue * hits;
          } else {
            offenseEV = baseDmg * critMult * targetValue;
          }
        }
        let defenseEV = 0;
        if (m.proactiveHeal) defenseEV += s.maxHp * (m.proactiveHeal / 100) * ((1 - hpPct) * 2 + 0.5);
        if (m.proactiveShield) defenseEV += s.maxHp * (m.proactiveShield / 100) * 1.2;
        if (type === "def_shield") defenseEV += world.self.stats.def * 2.5 * ((s.shield || 0) > s.maxHp * 0.25 ? 0.5 : 1);
        if (type.startsWith("buff")) {
          defenseEV += (s.defBuff || 0) > 0 ? -refDmg * 0.2 : s.maxHp * 0.08 * (1 + (1 - hpPct) * 2) * (bossAboutToAct ? 1.4 : 1);
          if (m.hpRegen && !((s.pfx?.regenTurns || 0) > 0)) defenseEV += s.maxHp * m.hpRegen / 100 * 3 * (1 - hpPct + 0.3);
        }
        if (m.regen && !((s.pfx?.regenTurns || 0) > 0)) defenseEV += s.maxHp * m.regen / 100 * 3 * (1 - hpPct + 0.3);
        if (type?.includes("drain")) defenseEV += offenseEV * 0.18;
        if (type === "phantom_s3" && (!s.clone || s.clone?.hp <= 0)) defenseEV += s.maxHp * 0.3;
        let controlEV = m.aoe ? world.enemies.reduce((a, en) => a + fxVal(m, en), 0) : m.semiAoe ? world.enemies.map(en => fxVal(m, en)).sort((a, b) => b - a).slice(0, m.semiAoe).reduce((a, x) => a + x, 0) : fxVal(m, tgt);
        let comboEV = 0;
        if (schoolId === "phantom") {
          const clone = s.clone;
          const aiStacks = tgt.afterimageStacks || 0;
          const lastWasS3 = s._lastPhantomSkill === "s3";
          if (type === "phantom_s1") {
            comboEV += aiStacks < 3 ? refDmg * 0.2 : -refDmg * 0.05;
            if (m.fracturedEchoBonus && aiStacks >= 2) comboEV += refDmg * 0.15;
            if (clone && clone.hp > 0) comboEV += refDmg * 0.1;
            if (lastWasS3) comboEV += refDmg * 0.25;
          }
          if (type === "phantom_s2") {
            comboEV += clone && clone.hp > 0 ? refDmg * 0.2 : -refDmg * 99;
            comboEV += aiStacks * refDmg * 0.06;
            if (clone && clone.hp < clone.maxHp * 0.5) comboEV += refDmg * 0.15;
          }
          if (type === "phantom_s3") {
            if (!clone || clone.hp <= 0) {
              comboEV += refDmg * 0.3;
              if (lastWasS3) comboEV -= refDmg * 99;
            } else {
              const missingPct = 1 - clone.hp / clone.maxHp;
              comboEV += missingPct * refDmg * 0.5 + aiStacks * refDmg * 0.08;
              if (clone.turnsLeft <= 1) comboEV += refDmg * 0.4;
              if (aiStacks < 1) comboEV -= refDmg * 0.6;
              if (clone.hp > clone.maxHp * 0.8 && aiStacks < 2) comboEV -= refDmg * 0.5;
              if (lastWasS3) comboEV -= refDmg * 99;
            }
          }
        }
        if (schoolId === "poison") {
          if (m.detonateAll) {
            const debuffCount = (tgt.dotTurns > 0 ? 1 : 0) + (tgt.poisonStacks || 0) + (tgt.spdDown > 0 ? 1 : 0) + (tgt.defBreakTurns > 0 ? 1 : 0);
            comboEV += debuffCount > 0 ? debuffCount * refDmg * 0.15 : -refDmg * 0.15;
          }
          if (m.stackable || m.eff === "poison") comboEV += refDmg * 0.08;
        }
        let tempoEV = 0;
        if (m.aoe && world.enemies.length >= 2) tempoEV += refDmg * 0.1 * world.enemies.length;
        if (m.semiAoe && world.enemies.length >= 2) tempoEV += refDmg * 0.05 * Math.min(world.enemies.length, m.semiAoe);
        if (m.cd >= 6 && world.enemies.length === 1 && world.enemies[0].hpPct < 0.3) tempoEV -= refDmg * 0.1;
        let riskEV = 0;
        if (hpPct < 0.2 && !m.proactiveHeal && !m.proactiveShield && type !== "def_shield" && type !== "phantom_s3") riskEV += refDmg * 0.15;
        if (tgt.hpPct < 0.1 && m.aoe) riskEV += refDmg * 0.03;
        if (type === "phantom_s2" && (!s.clone || s.clone.hp <= 0)) riskEV += refDmg * 99;
        let wastePenalty = 0;
        if (m.cd > 0 && world.enemies.length === 1 && world.enemies[0].hpPct < 0.15 && m.power < 1) wastePenalty += refDmg * 0.1;
        const rawEV = offenseEV * goals.kill_threat + defenseEV * goals.survive + controlEV * goals.burst_setup + comboEV * goals.burst_setup + tempoEV * goals.preserve_resources - riskEV - wastePenalty;
        if (rawEV > bestEV) {
          bestEV = rawEV;
          bestAction = act;
          bestAction._targetIdx = bestTargetIdx;
        }
      }
      chosenMi = bestAction.i;
      if (bestAction._targetIdx !== undefined) goapTargetIdx = bestAction._targetIdx;
    }
  }
  const bestIdx = goapTargetIdx !== null && s.enemies[goapTargetIdx]?.hp > 0 ? goapTargetIdx : aliveIdx.reduce((bi, i) => {
    const a = s.enemies[i],
      b = s.enemies[bi];
    if (a.isBoss && !b.isBoss) return i;
    if (b.isBoss && !a.isBoss) return bi;
    return a.hp / a.maxHp < b.hp / b.maxHp ? i : bi;
  }, aliveIdx[0]);
  return {
    mi: chosenMi,
    targetIdx: bestIdx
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
return{ENGINE_VER,PVP_SEASON,PVP_RULES,replayDuel,newDuel,executeSkill,resolveEnemyPhase,autoChoose,pvpPower,powerOf,heroCard,heroFromCard,cardHash,cardFps,seedEngine,RARITY_CONFIG,BASE_SUB,STAT_INCREASE,SLOT_MAIN,SLOT_SUBS,EQUIP_SETS,MARTIAL_SCHOOLS,BUFF_POOL,ELEMENTS,MAX_CHAR_LV,MAX_MASTERY,makeEquip,EQUIP_SLOTS,RARITIES,createRNG,hash32,uid,MODES,newRun};
})();
// what a card may hold, read from the engine's own tables
const RULES = { RARITY_CONFIG: ENGINE.RARITY_CONFIG, BASE_SUB: ENGINE.BASE_SUB, STAT_INCREASE: ENGINE.STAT_INCREASE, SLOT_MAIN: ENGINE.SLOT_MAIN, SLOT_SUBS: ENGINE.SLOT_SUBS,
  SETS: ENGINE.EQUIP_SETS.map(x => x.id).filter(x => x !== "vitality"), SCHOOLS: ENGINE.MARTIAL_SCHOOLS.map(x => x.id), BUFFS: ENGINE.BUFF_POOL.map(x => x.id),
  ELEMS: ENGINE.ELEMENTS.map(x => x.id), MAX_CL: ENGINE.MAX_CHAR_LV, MAX_ML: ENGINE.MAX_MASTERY };
// One duel fought while the Worker starts (start-up has its own time budget): the first real check is then as fast as the next ones.
const WARM = {"atk":{"v":1,"season":"1.1.3","name":"Test 15","code":"1015","elem":"water","cl":30,"ml":30,"buffs":[],"art":{"s":"phantom","a":null,"b":null,"t":1,"f":0,"r":"legend","lv":8,"plan":null,"mv":[{"k":"t1:0","lv":6,"br":{"5":"Phantom Mark"}},{"k":"t1:1","lv":1,"br":{}},{"k":"t1:2","lv":9,"br":{"5":"Violent Detonation"}}]},"eq":[{"sl":"helmet","r":"epic","ms":"hpFlat","lv":10,"en":0,"set":"jade","sub":[["critR",4,0],["atkPct",5,0],["hpPct",5,0],["defPct",4,0]]},{"sl":"weapon","r":"epic","ms":"atkFlat","lv":6,"en":0,"set":"jade","sub":[["effRes",4,0],["critD",5,0],["atkPct",4,0],["spd",2,0]]},{"sl":"armor","r":"mythic","ms":"defFlat","lv":10,"en":0,"set":"jade","sub":[["critD",7,0],["eff",8,0],["critR",3,0],["defPct",5,0]]},{"sl":"ring","r":"epic","ms":"hpPct","lv":15,"en":0,"set":"jade","sub":[["defFlat",29,0],["defPct",7,0],["eff",5,0],["atkFlat",39,0]]},{"sl":"necklace","r":"epic","ms":"critR","lv":10,"en":0,"set":"phantom","sub":[["effRes",5,0],["critD",7,0],["atkPct",8,0],["eff",6,0]]},{"sl":"boots","r":"legend","ms":"spd","lv":11,"en":0,"set":"phantom","sub":[["defPct",7,0],["hpFlat",193,0],["eff",8,0],["hpPct",7,0]]}]},"def":{"v":1,"season":"1.1.3","name":"Test 16","code":"1016","elem":"metal","cl":85,"ml":85,"buffs":[],"art":{"s":"blood","a":null,"b":null,"t":1,"f":0,"r":"legend","lv":6,"plan":null,"mv":[{"k":"t1:0","lv":15,"br":{"5":"Bleed","10":"Hunger","15":"Vampiric"}},{"k":"t1:1","lv":1,"br":{}},{"k":"t1:2","lv":6,"br":{"5":"Blood Price"}}]},"eq":[{"sl":"helmet","r":"epic","ms":"hpFlat","lv":7,"en":0,"set":"aegis","sub":[["critR",5,0],["defPct",6,0],["eff",4,0],["defFlat",25,0]]},{"sl":"weapon","r":"legend","ms":"atkFlat","lv":12,"en":0,"set":"aegis","sub":[["eff",6,0],["hpPct",8,0],["hpFlat",192,0],["spd",3,0]]},{"sl":"armor","r":"legend","ms":"defFlat","lv":13,"en":0,"set":"aegis","sub":[["defPct",8,0],["hpPct",8,0],["critR",4,0],["spd",3,0]]},{"sl":"ring","r":"mythic","ms":"eff","lv":11,"en":0,"set":"aegis","sub":[["spd",5,0],["hpPct",5,0],["critD",5,0],["hpFlat",178,0]]},{"sl":"necklace","r":"mythic","ms":"critR","lv":14,"en":0,"set":"mirage","sub":[["eff",6,0],["critD",4,0],["defPct",6,0],["atkPct",5,0]]},{"sl":"boots","r":"mythic","ms":"defPct","lv":15,"en":0,"set":"mirage","sub":[["critR",6,0],["spd",2,0],["hpFlat",187,0],["atkFlat",42,0]]}]},"seed":95938111,"acts":"2000200020002000200020002000000000"};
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
    const keys = new Set(); let rolls = 0, odd = 0;
    for (const [k, v, r] of e.sub) {
      if (k === e.ms || keys.has(k)) return "substat"; keys.add(k);
      // reforging a +15 piece may turn one line into any stat, also one this slot never drops (ATK% on an armor)
      if (!R.SLOT_SUBS[e.sl].includes(k) && (e.lv < 15 || ++odd > 1)) return "substat";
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
    if (!s) return json({ ok: 0, error: await env.DB.prepare("SELECT 1 FROM heroes WHERE rc = ?").bind(h).first() ? "nosave" : "code" }, origin, 404);
    if (d.take) await env.DB.batch([env.DB.prepare("UPDATE saves SET pid = ? WHERE hid = ?").bind(d.id, s.hid),
      env.DB.prepare("UPDATE heroes SET pid = ?, upd = ? WHERE hid = ?").bind(d.id, now, s.hid)]);
    return json({ ok: 1, hid: s.hid, t: s.t, save: s.data }, origin);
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
    if (!p || typeof p !== "object" || typeof p.charId !== "string" || !RULES.ELEMS.includes(p.elemId) || hash28("poh-hero:" + p.charId) !== hid) return json({ ok: 0, error: "save" }, origin, 400);
    await savesReady(env);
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
    const old = await env.DB.prepare("SELECT pid, pub, rc, status, season, best, elem FROM heroes WHERE hid = ?").bind(hid).first();
    if (old && old.pid !== d.id) return json({ ok: 0, error: "owner" }, origin, 403);               // another browser owns it: use the recovery code
    // logged clears this season: the score and the "this build has fought" check
    const best = await env.DB.prepare("SELECT st AS b, rcv FROM clears WHERE hid = ? AND season = ? AND brk = 0 ORDER BY st DESC, rcv ASC LIMIT 1").bind(hid, SEASON).first();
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
    const nNew = unseen(c, await seenFps(env, hid));
    const lastC = await env.DB.prepare("SELECT h FROM clears WHERE hid = ? ORDER BY rcv DESC, rowid DESC LIMIT 1").bind(hid).first();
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
      ON CONFLICT(hid) DO UPDATE SET pid = excluded.pid, season = excluded.season, ver = excluded.ver, name = excluded.name, code = excluded.code, elem = excluded.elem,
        art = excluded.art, cl = excluded.cl, best = excluded.best, pw = excluded.pw, card = excluded.card, gh = excluded.gh,
        status = CASE WHEN heroes.status = 'removed' AND heroes.why != 'replaced' THEN 'removed' ELSE excluded.status END, why = excluded.why, head = excluded.head, imp = excluded.imp, pub = excluded.pub, upd = excluded.upd, nxt = excluded.nxt`)
      .bind(hid, d.id, SEASON, ver, c.name, String(c.code), c.elem, c.art.s, c.cl, score, pw, JSON.stringify(c), gh, status, why, rcHash, lastC ? lastC.h : null, d.imp ? 1 : 0, now, now, now, nxt).run();
    return json({ ok: 1, status, why, wait: nNew, best: score, rc }, origin);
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
    if (txt.length > (url.pathname === "/f" ? MAX_BODY + MAX_SAVE : url.pathname === "/b/save" ? MAX_BODY + MAX_CLOUD * 1.3 : MAX_BODY)) return json({ error: "size" }, origin, 413);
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
      await duelsReady(env); await savesReady(env);
      const hs = await env.DB.prepare("SELECT hid FROM heroes WHERE pid = ?").bind(d.id).all();
      await env.DB.batch([env.DB.prepare("DELETE FROM events WHERE pid = ?").bind(d.id),
        env.DB.prepare("DELETE FROM feedback WHERE pid = ?").bind(d.id),
        env.DB.prepare("DELETE FROM duels WHERE pid = ?").bind(d.id),
        env.DB.prepare("DELETE FROM saves WHERE pid = ?").bind(d.id),
        ...(hs.results || []).map(r => env.DB.prepare("DELETE FROM clears WHERE hid = ?").bind(r.hid)),
        env.DB.prepare("DELETE FROM heroes WHERE pid = ?").bind(d.id)]);
      return json({ ok: 1 }, origin);
    }
    if (url.pathname.startsWith("/b/")) return boardPost(url.pathname, d, env, origin, now, ver);
    return json({ error: "route" }, origin, 404);
  },
  // daily clean-up (add a Cron Trigger such as "17 3 * * *"): data older than 12 months is removed
  async scheduled(evt, env) {
    await duelsReady(env); await savesReady(env);
    const cut = Date.now() - 365 * 24 * HOUR;
    await env.DB.batch([env.DB.prepare("DELETE FROM events WHERE rcv < ?").bind(cut),
      env.DB.prepare("DELETE FROM feedback WHERE rcv < ?").bind(cut),
      env.DB.prepare("DELETE FROM clears WHERE rcv < ?").bind(cut),
      env.DB.prepare("DELETE FROM saves WHERE t < ?").bind(cut),
      env.DB.prepare("DELETE FROM duels WHERE t < ?").bind(Date.now() - DUEL_KEEP)]);
    // PvP battles are kept by season and version for balance work (they hold no browser id)
  },
};
