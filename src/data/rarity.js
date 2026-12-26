// v1.1.6e — rarities: order, names, colours, and what each is worth
// CONSTANTS
const RARITIES=["common","uncommon","rare","epic","legend","mythic"];
const R_NAME={common:"Common",uncommon:"Uncommon",rare:"Rare",epic:"Epic",legend:"Legendary",mythic:"Mythic"};
const R_COLOR={common:"var(--r-common)",uncommon:"var(--r-uncommon)",rare:"var(--r-rare)",epic:"var(--r-epic)",legend:"var(--r-legend)",mythic:"var(--r-mythic)"};   // v1.0.4: frames only · v1.0.7: CSS colours, so each colour set picks its own
const R_CP={common:1,uncommon:2,rare:4,epic:8,legend:16,mythic:28};
// v6.6.5: Martial rarity affects skill power multiplier
const RARITY_MULT={common:0.85,uncommon:0.90,rare:1.0,epic:1.10,legend:1.20,mythic:1.30};
