// CONSTANTS
const RARITIES=["common","uncommon","rare","epic","legend","mythic"];
const R_NAME={common:"Common",uncommon:"Uncommon",rare:"Rare",epic:"Epic",legend:"Legendary",mythic:"Mythic"};
const R_COLOR={common:"var(--r-common)",uncommon:"var(--r-uncommon)",rare:"var(--r-rare)",epic:"var(--r-epic)",legend:"var(--r-legend)",mythic:"var(--r-mythic)"};   // v1.0.4: frames only · v1.0.7: CSS colours, so each colour set picks its own
const R_CP={common:1,uncommon:2,rare:4,epic:8,legend:16,mythic:28};
const C={gold:"#dcb450",goldL:"#f0d878",goldD:"#9a7a30",ink:"#16182a",muted:"#a3a1b8",bg:"#16182a"};   // v1.0.4: Kim Dạ (muted raised to 6.2:1 contrast)
// v6.6.5: Element palette for arena/skills/HP bar
const ELEM_PALETTE={
  fire:{pri:"#e0674a",sec:"#e0674a",bg:"#e0674a14",border:"#e0674a55",hpBar:"#e0674a"},
  water:{pri:"#4f8fe0",sec:"#4f8fe0",bg:"#4f8fe014",border:"#4f8fe055",hpBar:"#4f8fe0"},
  wood:{pri:"#5fb35a",sec:"#5fb35a",bg:"#5fb35a14",border:"#5fb35a55",hpBar:"#5fb35a"},
  earth:{pri:"#c99a4e",sec:"#c99a4e",bg:"#c99a4e14",border:"#c99a4e55",hpBar:"#c99a4e"},
  metal:{pri:"#c9cdd3",sec:"#c9cdd3",bg:"#c9cdd314",border:"#c9cdd355",hpBar:"#c9cdd3"},
};
