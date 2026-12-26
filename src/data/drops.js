// v1.1.6e — what falls and how often. After a change raise SRC_VER in engine/source.js
// EQUIPMENT CREATION
// v1.1.6: the chances in percent, Common first. Gear and martial arts have a table each; the Encyclopedia and the stage window read the same ones.
// Gear follows DEEP_GEAR from Endless 50 on, straight lines between its rows. Arts keep the Legendary and Mythic share they always had;
// half of what used to be Common or Uncommon comes as Rare or Epic
const DEEP_GEAR=[[50,4.5,32,27.5,22.3,10.8,2.9],[75,2,23,28,28,15,4],[100,0,13,28,35,19,5],[150,0,0,22,44,27,7]];
// v1.1.6: what the boss of an Endless stage from 50 on always drops, by the last digit of the stage: 1–6 gear for one slot, 7–8 a martial art, 9 a manual, 0 both stones
const LOOT_MAIN_FROM=50;
// Story and Endless, after every wave: one item in LOOT_ONE of 100 waves, otherwise two. Which kind: the first row whose number is above a roll of 0 to 100
const LOOT_ONE=65,LOOT_KIND=[["equip",65.5],["martial",87.5],["enhance_stone",89],["reforge_stone",94],["skillbook",101]];
const LOOT_RESET=8;        // % for an Attunement Stone from a boss
// EXP and proficiency of a wave: [least, most, per stage]; a Hunt gives them as [least, most]
const WAVE_EXP=[10,25,8],WAVE_MASTERY=[8,3],HUNT_EXP={wave:[5,12],boss:[15,35]},HUNT_WAVE_MASTERY=7;
const FUSE_FAIL=8,FUSE_COUNT=[.10,.45];   // % of fusions that fail; share with three new skills, with two or more
