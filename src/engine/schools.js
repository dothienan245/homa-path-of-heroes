const MAX_FUSION=1; // v6.4.4.2: Arts can only fuse once → T2
const SCALE_DESC={atk:"ATK scaling",atk_elem:"ATK+Elem",spd:"SPD scaling",def:"DEF+ATK",hp:"Max HP"};
const SCHOOL_MAP=Object.fromEntries(MARTIAL_SCHOOLS.map(s=>[s.id,s]));
