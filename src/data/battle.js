// v1.1.6e — numbers of the battle itself. After a change raise ENGINE_VER in engine/pvp.js
// v1.1.4: one yardstick for every art. What an art scales from is a mix of ATK and its own stat, so each kind of hero hits about equally hard for the same
// effort in gear (SPD, DEF and HP arts used to be far off). HP is the hero's own max HP, not the doubled HP of a duel.
const ART_K={spd0:.28,spdPer:285,def:1.35,defAtk:.35,hpAtk:.36,hp:.042,elem:1.05};
// v1.1.4: DEF works the same way for both sides: the damage that passes is K / (K + DEF). It used to be taken off as a flat number, so weak hits did nothing.
const HERO_DEF_K=1000;
// v1.0.2: enemy DEF now reduces player damage: DMG × (1 − DEF/(DEF+DEF_K)), at most −50%.
// Pierce ignores part of DEF (max 50%). Skills whose type contains "pierce" ignore all of it.
const DEF_K=1200;
const SPD_BASE=1000;
const LS_CAP=0.35;          // Lifesteal and drain count at most this share of max HP per action (twice that for a drain that hits everyone)
const CLONE_BOMB_LV=1.1;    // Clone Bomb: +110% per skill level
const STACK_POISON=3;       // v1.1.4: the stacking skill of Poison Mist puts on three stacks at once (it put on one, like S1, with a third of the damage)
const CLONE_INFUSE=1.2;     // Spectral Infusion: max HP the Clone gains, as a share of ATK
// Between two waves the hero rests: half of max HP comes back.
const WAVE_REST=0.5;
// v1.1.4: a duel follows the ordinary battle rules. Only HP is larger, for both, so it is not decided by the first hit. What is measured against HP
// (heals, shields, the Clone) grows with it; damage does not. Fury works as in every battle, for both sides, and a duel that still goes on ends at maxTurns.
// How much larger follows the average level of the two (×16 at Lv.100, ×5–6 at Lv.50): damage grows faster than HP, so a duel takes about as many turns at every level.
const PVP_RULES={hpMul:16,maxTurns:100,boardFrom:20};
const AUTO_U=[.6,.85,.2];   // duels: how much a turn of staying alive is worth against a turn of damage, before the last wave and in it; the third is for the dodges against the season boss
const AUTO={u:.7,sea:.1,top:5,infuse:1.5};   // v1.1.7i, everywhere else: the same weight, the weight against the season boss, how far it grows in a losing battle, and how much Auto prefers to charge the Clone before it goes off
// Main art + second art. A fused skill is the main art's skill of that slot, whole: its type, its effect, its shields. It hits harder and comes back sooner,
// and it carries one mechanic of the second art — the rider. Which of the three riders it is depends on the second art's skill that went into it.
// An art fused with itself has no rider and gets more power instead. The order of the two arts counts: A + B is not B + A.
const FUSE_POW=1.12,FUSE_SELF=1.18;
// what the common effects do. atkDown/atkUp: DMG of a hero · foeAtkDown: % off an enemy's ATK (branches can raise it) · foeAtkUp, enraged: its ATK · spdDown: SPD of a hero
// defBreak: damage taken · defUp: DEF of an enemy · crDelay: CR taken off a hero · crDelayChance: chance of the CR Delay a branch adds
const STATUS={atkDown:.88,atkUp:1.1,foeAtkDown:12,foeAtkUp:1.1,spdDown:.8,defBreak:1.5,defUp:1.5,crDelay:25,crDelayChance:60};
const REVIVE_HP=.3;                      // Rebirth, Phoenix Blood and bosses that come back: share of max HP
const ENRAGE={below:.30,atk:1.5,hit:1.1};   // a boss under this share of its HP: its ATK once, and every hit from then on
