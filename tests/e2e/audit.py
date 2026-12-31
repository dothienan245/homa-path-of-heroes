"""v1.0.7 fix (used by tests.py "1.0.7 full audit"): walk every screen and dialog in both colour sets; report low-contrast text (disabled included, 3:1)
and controls whose edge cannot be seen (fill and frame both too close to what is behind them)."""
import os, sys, json, re
from harness import Game, HERE

AUDIT_JS = r"""()=>{
 const P=s=>{s=s||'';let m=s.match(/color\(srgb ([^)]+)\)/);if(m){const p=m[1].split(/[ \/]+/).filter(Boolean).map(Number);return {r:p[0]*255,g:p[1]*255,b:p[2]*255,a:p.length>3?p[3]:1}}
   m=s.match(/rgba?\(([^)]+)\)/);if(!m)return null;const p=m[1].split(/[ ,\/]+/).filter(Boolean).map(Number);return {r:p[0],g:p[1],b:p[2],a:p.length>3?p[3]:1}};
 const L=c=>{const f=v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)};return 0.2126*f(c.r)+0.7152*f(c.g)+0.0722*f(c.b)};
 const CR=(a,b)=>{const l1=L(a),l2=L(b);return (Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05)};
 const mix=(t,b,k)=>{k=k??t.a;return {r:t.r*k+b.r*(1-k),g:t.g*k+b.g*(1-k),b:t.b*k+b.b*(1-k),a:1}};
 const body=P(getComputedStyle(document.body).backgroundColor);const base0=body&&body.a>0?{...body,a:1}:{r:243,g:236,b:221,a:1};
 const bgOf=el=>{const st=[];let e=el;while(e&&e!==document.documentElement){const c=P(getComputedStyle(e).backgroundColor);if(c&&c.a>0)st.push(c);if(c&&c.a>=0.95)break;e=e.parentElement}
   let b=base0;for(let i=st.length-1;i>=0;i--)b=mix(st[i],b);return b};
 const opac=el=>{let o=1,e=el;while(e){o*=+getComputedStyle(e).opacity;e=e.parentElement}return o};
 const vis=el=>{const r=el.getBoundingClientRect();if(!r.width||!r.height)return false;const cs=getComputedStyle(el);if(cs.visibility==='hidden'||r.bottom<=0||r.right<=0||r.top>=innerHeight*3)return false;
   const cx=Math.min(innerWidth-1,Math.max(0,r.left+r.width/2)),cy=r.top+r.height/2;if(cy>=0&&cy<innerHeight){const t=document.elementFromPoint(cx,cy);if(t&&!el.contains(t)&&!t.contains(el)&&!t.closest('.tip,[role=tooltip]'))return false}return true};
 const txt=[],edge=[];
 const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;
 while((n=w.nextNode())){const el=n.parentElement;const v=n.nodeValue.trim();if(!el||!v||!/[\p{L}\p{N}]/u.test(v))continue;if(!vis(el))continue;
  if(el.closest('.icell.empty,.ic-icon.ph,.wave-banner,option,script,style'))continue;
  const cs=getComputedStyle(el);const fg0=P(cs.color);if(!fg0)continue;const bg=bgOf(el);
  const o=opac(el);if(o<0.15)continue;const fg=mix(fg0.a<1?mix(fg0,bg):fg0,bg,o);
  const big=parseFloat(cs.fontSize)>=24||(parseFloat(cs.fontSize)>=18.6&&+cs.fontWeight>=600);
  const dis=!!el.closest(':disabled,[aria-disabled=true]');const need=dis?3:(big?3:4.5);const r=CR(fg,bg);
  if(r<need)txt.push(`${v.slice(0,28)} ${r.toFixed(2)}${dis?' (disabled)':''}`)}
 for(const b of document.querySelectorAll('button,select,label.btn,input[type=text]')){if(!vis(b))continue;
  if(b.closest('.nav-btn,.hub-tab,.sect-h,.cl-h')||b.matches('.ma-s,.ma-gate,.fac-card,.nav-btn,.hub-tab,.sect-h,.cl-h,.btn--ghost,[role=option]'))continue;
  if(b.matches('.nav-set,.nav-book')){const c=CR(P(getComputedStyle(b).color),bgOf(b));if(c<4.5)edge.push('sign '+c.toFixed(2));continue}   // v1.1.6i: a sign without a frame, so that it is not taken for a tab: the sign itself must be easy to see
  if(b.matches('.song-disc,.isle'))continue;   // v1.1.7c: a picture of a record is its own frame
  const cs=getComputedStyle(b.matches('.day-sw')?b.querySelector('.ds-t'):b);const par=bgOf(b.parentElement);const own=P(cs.backgroundColor);const o=opac(b);
  const fill=own&&own.a>0?mix(own,par):par;const fillC=CR(mix(fill,par,o),par);
  const bw=parseFloat(cs.borderTopWidth)||0;const bc=P(cs.borderTopColor);
  const frameC=bw>0&&bc?CR(mix(bc.a<1?mix(bc,par):bc,par,o),par):1;
  if(fillC<1.25&&frameC<2.2)edge.push(`${(b.innerText||b.getAttribute('aria-label')||b.tagName).trim().slice(0,24)} fill ${fillC.toFixed(2)} frame ${frameC.toFixed(2)}`)}
 return {txt:[...new Set(txt)],edge:[...new Set(edge)]}}"""


def take(p, name, found):
    p.evaluate("document.getAnimations().forEach(a=>{try{a.finish()}catch(e){}})"); p.wait_for_timeout(60)
    r = p.evaluate(AUDIT_JS)
    if r["txt"] or r["edge"]: found[name] = r
def esc(p):
    p.keyboard.press("Escape"); p.wait_for_timeout(200)
def save_edit(g, f):
    k = "homa_save"; sv = json.loads(g.ls()[k]); f(sv)
    g.page.evaluate("([k,v])=>localStorage.setItem(k,v)", [k, json.dumps(sv)]); g.page.reload(); g.page.wait_for_function("window.homaLoaded===true"); g.page.wait_for_timeout(400)
    (g.page.locator(".hub-home").count() or g.page.get_by_role("button", name="Continue", exact=False).click()); g.page.wait_for_timeout(400)

RING = {"id": "r1", "type": "equip", "slot": "ring", "slotName": "Ring", "rarity": "legend", "icon": "\ue029", "displayName": "Legendary Ring", "mainStat": "critD", "mainVal": 20,
        "allSubStats": [{"key": "atkPct", "val": 10, "rolls": 0}, {"key": "spd", "val": 5, "rolls": 0}, {"key": "critR", "val": 6, "rolls": 0}, {"key": "hpPct", "val": 8, "rolls": 0}],
        "level": 15, "cp": 16, "setId": "shadow", "locked": False}

def walk(g, theme):
    found = {}
    p = g.page
    p.evaluate("t=>localStorage.setItem('homa_theme',t)", theme); p.reload(); p.wait_for_function("window.homaLoaded===true"); p.wait_for_timeout(300)
    take(p, "01_create_step1_empty", found)
    p.get_by_text("Fire", exact=True).first.click(); p.wait_for_timeout(200); take(p, "02_create_step1_fire", found)
    p.get_by_role("button", name="Next →").click(); p.wait_for_timeout(200); take(p, "03_create_step2_empty", found)
    p.get_by_text("Thunder Sword", exact=True).first.click(); p.wait_for_timeout(200); take(p, "04_create_step2_art", found)
    p.get_by_role("button", name="Next →").click(); p.wait_for_timeout(200); take(p, "04b_create_step3_name", found)
    p.get_by_role("button", name="Set out →").click(); p.wait_for_timeout(400)
    p.reload(); p.wait_for_function("window.homaLoaded===true"); p.wait_for_timeout(300); take(p, "05_continue_screen", found)
    (p.locator(".hub-home").count() or p.get_by_role("button", name="Continue", exact=False).click()); p.wait_for_timeout(300)
    save_edit(g, lambda s: s.update({"storyCleared": True, "endlessAt": 1, "essence": 30, "resetPills": 2, "cl": 10, "huntClears": {"hunt_atk": 2},
                                     "pills": [{"id": "pl", "type": "special", "subtype": "pill", "name": "Foundation Pill", "icon": "💊", "rarity": "uncommon", "rank": 0, "desc": "", "cp": 0}],
                                     "inventory": [RING, {"id": "st1", "type": "special", "subtype": "enhance_stone", "stackable": True, "name": "Enhance Stone", "icon": "\ue05f", "rarity": "epic", "desc": "", "cp": 0, "count": 2}]}))
    take(p, "10_hub", found)
    for k, nm in [("w", "11_hub_character"), ("e", "12_hub_arts"), ("r", "13_hub_factions"), ("t", "14_hub_shop"), ("y", "15_hub_book")]:
        p.keyboard.press(k); p.wait_for_timeout(450); take(p, nm, found)
    p.keyboard.press("r"); p.wait_for_timeout(300); p.locator(".fac-card").nth(1).click(); p.wait_for_timeout(200); take(p, "13b_faction_other", found)
    p.keyboard.press("w"); p.wait_for_timeout(400)
    p.locator(".hero-right .icell").first.click(); p.wait_for_timeout(200); take(p, "11b_bag_item", found)
    p.locator(".hero-right button", has_text="Upgrade").first.click(); p.wait_for_timeout(200); take(p, "11c_upgrade_box", found); esc(p)   # v1.1.2: the box is an overlay
    p.locator("button", has_text="Gear Advisor").click(); p.wait_for_timeout(300); take(p, "11d_gear_advisor", found); esc(p)
    p.locator("button", has_text="Change").first.click(); p.wait_for_timeout(300); take(p, "11e_elem_change", found); esc(p)
    p.locator(".hero-right .icell").first.click(button="right"); p.wait_for_timeout(250); take(p, "11f_dismantle", found); esc(p)
    p.keyboard.press("e"); p.wait_for_timeout(400); p.locator(".ma-tabs .btn").nth(1).click(); p.wait_for_timeout(300); take(p, "12b_auto_order", found); p.locator(".ma-tabs .btn").nth(2).click(); p.wait_for_timeout(200); take(p, "12c_fusion", found)
    p.keyboard.press("q"); p.wait_for_timeout(400)
    p.locator(".hub [data-menu-btn]").click(); p.wait_for_timeout(200); take(p, "16_settings", found)
    p.locator(".set-links button", has_text="Credits").click(); p.wait_for_timeout(250); take(p, "16b_credits", found)
    p.locator(".cl-h").nth(1).click(); p.wait_for_timeout(150); take(p, "16c_credits_open", found); esc(p)
    p.locator(".hub [data-menu-btn]").click(); p.wait_for_timeout(200)
    p.locator(".set-links button", has_text="What's new").click(); p.wait_for_timeout(300); take(p, "17_changelog", found); esc(p)
    p.get_by_text("Dragon's Lair", exact=True).click(); p.wait_for_timeout(300); take(p, "18_hunt_prep", found)
    p.locator(".hp-seal").first.click(); p.locator(".hunt-prep .seg button", has_text="Insane").click(); p.wait_for_timeout(150); take(p, "18b_hunt_prep_sel", found); esc(p)
    save_edit(g, lambda s: s.update({"storyCleared": False})); p.wait_for_timeout(300)   # the first stage of Story is the gentlest fight
    p.locator(".hub-cta").first.click(); p.wait_for_timeout(500); take(p, "20a_stage_banner", found); p.wait_for_timeout(1300); take(p, "20_battle", found)
    nav = p.locator("nav.hub-nav button")
    if p.locator("button.ctl", has_text="Breakthrough").count():
        p.locator("button.ctl", has_text="Breakthrough").click(); p.wait_for_timeout(300); take(p, "21_breakthrough", found)
        p.locator(".fade-in button").first.click(); p.wait_for_timeout(300)
    p.get_by_role("button", name="Auto", exact=True).click()
    for i in range(40):
        p.wait_for_timeout(400)
        st = g.state()["run"]
        if st and st["phase"] == "loot": take(p, "22_loot", found)
        if st and st["phase"] == "loot_ready" and i > 3: take(p, "23_loot_ready", found); break
    p.get_by_role("button", name="Auto", exact=True).click()
    for i, nm in enumerate(["24_battle_idle", "25_run_character", "26_run_arts", "26b_run_factions", "26c_run_shop", "27_run_book"]):
        nav.nth(i).click(); p.wait_for_timeout(350); take(p, nm, found)
    for k in ["cat:arts", "art:thunder", "sk:t1", "t2:t2_0_1_0_0", "set:dragon", "fx:burn", "en:hb_drake", "en:wolf", "st:crt", "c:damage", "page:achieve"]:
        p.evaluate(f"openCodex('{k}')"); p.wait_for_timeout(150); take(p, f"27_book_{k}", found)
    p.locator(".cx-cats button", has_text="Skills").click(); p.locator(".cx-filter select").nth(1).select_option("stun"); p.wait_for_timeout(150); take(p, "27_book_filter", found)
    p.locator(".cx-search input").fill("dra"); p.wait_for_timeout(200); take(p, "27_book_search", found); p.locator(".cx-search input").fill("")
    p.locator("[data-menu-btn]").first.click(); p.wait_for_timeout(200); take(p, "28_run_settings", found)
    p.locator(".set-modal button", has_text="Main Menu").click(); p.wait_for_timeout(500); take(p, "29_hub_paused", found)
    p.keyboard.press("w"); p.wait_for_timeout(400); take(p, "29b_hub_note", found)
    p.keyboard.press("q"); p.wait_for_timeout(400)
    # death and its dialog: Insane hunt with a fresh character
    save_edit(g, lambda s: s.update({"storyCleared": True}))
    p.get_by_text("Phoenix Spire", exact=True).click(); p.wait_for_timeout(250)
    p.locator(".hunt-prep .seg button", has_text="Insane").click(); p.get_by_role("button", name="Start Hunt").click(); p.wait_for_timeout(800)
    try: p.get_by_role("button", name="Auto", exact=True).click(timeout=1500)
    except Exception: pass
    for i in range(60):
        p.wait_for_timeout(400)
        if g.state()["run"]["phase"] == "dead": take(p, "30_death", found); break
    return found
