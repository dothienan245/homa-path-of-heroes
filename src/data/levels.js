// v1.1.6e — levels, ranks and proficiency
const MAX_CHAR_LV=100;
const EXP_FOR=lv=>Math.floor((50+lv*42+lv*lv*1.6)*(1+1.2*lv/100));   // v1.1.4: about three hours to level 100 (it took 44 minutes)
const HP_PER_LV=lv=>Math.floor(35+Math.sqrt(Math.max(1,lv))*8);
const ATK_PER_LV=lv=>Math.floor(4+Math.sqrt(Math.max(1,lv))*.7);
const DEF_PER_LV=lv=>Math.floor(1.2+Math.sqrt(Math.max(1,lv))*.35);
const REALMS=["Novice","Wayfarer","Warrior","Valiant","Stalwart","Paragon","Hero","Grandmaster","Fabled","Everlasting"];
const PILL_NAMES=["Wayfarer Crest","Warrior Crest","Valiant Crest","Stalwart Crest","Paragon Crest","Hero Crest","Grandmaster Crest","Fabled Crest","Everlasting Crest"];
const SKILLBOOK_ICONS=["\uE08E","\uE08F","\uE090"];
const PILL_ICONS=["\uE085","\uE086","\uE087","\uE088","\uE089","\uE08A","\uE08B","\uE08C","\uE08D"];
// v6.3: Element mastery system
const MAX_MASTERY=100;
const MASTERY_EXP_FOR=lv=>Math.floor(20+lv*15+lv*lv*0.8);
// recommended Power, measured with the progression bot (median Power of bot heroes when they cleared that stage; rounded)
const STORY_REC=[120,450,710,920,1180,1520,1870,2120,2330,2970];
