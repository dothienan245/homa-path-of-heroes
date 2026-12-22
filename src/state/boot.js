// Fresh seeds for this browser session (the engine itself has none, so that a battle can be repeated from its seed)
seedEngine({uidPrefix:Date.now().toString(36)+Math.random().toString(36).slice(2,6),
  world:hash32("HOMA-"+new Date().toISOString().slice(0,10)+"-"+Date.now()%10000),
  user:hash32("HOMA-SEED-"+Date.now()+"-"+Math.floor(Math.random()*99999))});
// Dev debug only: window._homaSetSeed(12345) in console to override
window._homaSetSeed=s=>{setUserSeed(s);console.log("[PoH] Combat seed set to:",s)};
window._homaGetSeed=()=>{console.log("[PoH] Current seed:",_userDefinedSeed);return _userDefinedSeed};
