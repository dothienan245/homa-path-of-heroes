#!/usr/bin/env python3
"""v1.1.7 — press everything: on every tab, in a stage, in a battle with the season boss and inside every window, tapped and held on a phone, clicked on a computer.
A press may do anything but break the page or throw an error. About 12 minutes; run it before every release (python3 tests/e2e/press.py [tabs|battles|windows]).
v1.1.6i went out with two functions of one name: holding a skill on a phone stopped the game, and no test had ever held one."""
import re, sys
import tests as T
from harness import Game
from playwright.sync_api import sync_playwright
import os
HTML = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "index.html")
SEED = """()=>{let p=newPlayer('fire');p={...p,charId:p.charId||newCharId(),heroName:'Test Hero',heroCode:'0001',cl:62,masteryLv:40,storyCleared:true,endlessAt:30,essence:90};p.achievements={...p.achievements,endlessBest:31,kills:2e4,stages:900};p.buffs=['b1.1','b2.11'].map(id=>({id}));const s=SCHOOL_MAP.flame||MARTIAL_SCHOOLS[1];p.martial=makeMartialItem(60,'endless');p.equips=EQUIP_SLOTS.map(x=>makeEquip(60,'endless',{rarity:'legend',slot:x.id,setId:'dragon'}));p.inventory=[...Array(14)].map((_,i)=>i%4?makeEquip(60,'endless'):makeMartialItem(60,'endless'));p.inventory.push(makeSkillBook(1),makeReforgeStone());p.dustStore={helmet:400,weapon:400,armor:400,ring:400,necklace:400,boots:400};saveToLS(p)}"""
LIST = """()=>{document.querySelectorAll('[data-pr]').forEach(e=>e.removeAttribute('data-pr'));let n=0;return[...document.querySelectorAll('button,[role=button],[role=tab],.icell,.fxc,.cr-unit,[title],[data-codex],summary,.actor-card,.foe,.unit,td,li,.chip,.ma-nd,.sl')].filter(e=>{const r=e.getBoundingClientRect();if(r.width<4||r.height<4)return false;const x=r.left+r.width/2,y=r.top+r.height/2;if(x<0||y<0||x>=innerWidth||y>=innerHeight)return false;const t=document.elementFromPoint(x,y);return t&&(e===t||e.contains(t))}).slice(0,90).map(e=>{e.dataset.pr=++n;return[n,((e.getAttribute('class')||e.tagName)+'').slice(0,40),(e.innerText||e.title||'').trim().slice(0,30).replace(/\\n/g,' ')]})}"""
IN = LIST.replace("[...document.querySelectorAll('button,", "[...(()=>{const W=[...document.querySelectorAll('.win,.sheet,.modal')].filter(x=>x.offsetWidth).pop();return W?W.querySelectorAll('button,").replace("td,li,.chip,.ma-nd,.sl')]", "td,li,.chip,.ma-nd,.sl,select'):[]})()]")
ACT = """async([n,hold])=>{const e=document.querySelector(`[data-pr='${n}']`);if(!e)return'gone';const w=f=>new Promise(r=>setTimeout(r,f)),q=e.getBoundingClientRect(),x=q.left+q.width/2,y=q.top+q.height/2,t=document.elementFromPoint(x,y);if(!t||!(e===t||e.contains(t)))return'covered';const o={bubbles:true,cancelable:true,pointerType:hold==2?'mouse':'touch',isPrimary:true,clientX:x,clientY:y};
 if(hold==2){t.dispatchEvent(new PointerEvent('pointerover',o));t.dispatchEvent(new MouseEvent('mouseover',o));await w(40)}t.dispatchEvent(new PointerEvent('pointerdown',o));t.dispatchEvent(new MouseEvent('mousedown',o));if(hold==1)await w(470);t.dispatchEvent(new PointerEvent('pointerup',o));t.dispatchEvent(new MouseEvent('mouseup',o));if(hold!=1)t.dispatchEvent(new MouseEvent('click',o));await w(130);return document.querySelector('.hub-nav,.arena2,.hub-tab,.nav-set')||document.querySelector('[data-close]')?'ok':'broken'}"""
CLOSE = """async()=>{for(let i=0;i<4;i++){const c=[...document.querySelectorAll('.sheet [data-close],[data-close]')].filter(x=>x.offsetWidth).pop();if(!c)break;c.click();await new Promise(r=>setTimeout(r,190))}}"""
WINS = "()=>[...document.querySelectorAll('.win,.sheet,.modal')].filter(x=>x.offsetWidth).length"
SKIP = re.compile(r"Delete|Reset|Salvage|Reload|English|Ti\u1ebfng Vi\u1ec7t|Facebook|GitHub|Give up|Take apart|Start over")
SIZES = (("phone", {"width": 844, "height": 390}, (0, 1)), ("computer", {"width": 1440, "height": 900}, (2,)))   # 0 tap, 1 hold, 2 mouse
bad = []; total = 0
def real(g, n): return [e for e in g.errors[n:] if "FAILED" not in e and "net::" not in e]
def fresh(P):
    P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(900); P.evaluate(CLOSE)
def start(pw, name, vp):
    g = Game(pw, HTML, name, lang="en", viewport=vp); g.open(); g.page.evaluate(SEED); fresh(g.page); return g
def press(g, where, it, hold, again):
    global total
    n0 = len(g.errors)
    try: r = g.page.evaluate(ACT, [it[0], hold])
    except Exception as x: r = "eval " + str(x)[:80]
    total += 1; er = real(g, n0)
    if er or r == "broken":
        bad.append((where, ("tap", "hold", "mouse")[hold], it[1], it[2], r, (er or [""])[0][:200])); print("BAD", bad[-1], flush=True)
    if r == "broken": fresh(g.page); again()
def sweep(g, where, again, holds):
    P = g.page
    for hold in holds:
        for it in P.evaluate(LIST):
            if SKIP.search(it[2]): continue
            press(g, where, it, hold, again); P.evaluate(CLOSE); again()
            if P.evaluate("n=>!document.querySelector(`[data-pr='${n}']`)", it[0]): P.evaluate(LIST)
    print(where, "done", total, flush=True)
def tabs(pw):
    for name, vp, holds in SIZES:
        for k in "qwertyu":
            g = start(pw, name, vp); P = g.page
            def again():
                if P.locator(".arena2").count(): fresh(P)
                P.keyboard.press(k); P.wait_for_timeout(60)
            again(); P.wait_for_timeout(600); sweep(g, f"{name} {k}", again, holds); g.close()
def battles(pw):
    MODES = (("stage", "return{...r,autoMode:false,pfx:{...r.pfx,burnTurns:9,burnDmg:1,atkUp:9,spdDown:5,poisonStacks:3,poisonDur:9,healBlock:5,regenTurns:5,regenPct:3},enemies:r.enemies.map(e=>({...e,hp:9e8,maxHp:9e8,atk:1,defBreakTurns:9,spdDown:9,burnTurns:9,dotTurns:9,dotDmg:1,poisonStacks:2,poisonDur:9,atkUp:9,defBuff:9,healBlock:9}))}"),
             ("season boss", "return newSeason(r,{seed:9})"))
    for name, vp, holds in SIZES:
        for m, js in MODES:
            g = start(pw, name, vp); P = g.page
            def again():
                P.keyboard.press("q"); P.wait_for_timeout(60)
                if P.locator(".arena2").count(): return
                if P.locator(".hub-cta").count(): P.locator(".hub-cta").first.click(); P.wait_for_timeout(1300)
                T.set_run(g, js); P.wait_for_timeout(300)
            again(); sweep(g, f"{name} {m}", again, holds); g.close()
def windows(pw):
    for name, vp, _ in SIZES:
        for k in "qwert":
            g = start(pw, name, vp); P = g.page; again = lambda: (P.keyboard.press(k), P.wait_for_timeout(80))
            again(); P.wait_for_timeout(500); seen = set()
            def find(it):
                m = [x for x in P.evaluate(LIST) if x[1:] == it[1:]]; return m[0][0] if m else None
            for it in [x for x in P.evaluate(LIST) if not SKIP.search(x[2]) and "hub-tab" not in x[1] and "nav-book" not in x[1]]:
                again(); n = find(it)
                if n is None: continue
                P.evaluate(ACT, [n, 2]); P.wait_for_timeout(260)
                if not P.evaluate(WINS):
                    if P.locator(".arena2").count(): fresh(P)
                    continue
                L = P.evaluate(IN); sig = str([x[1] for x in L])
                if sig not in seen:
                    seen.add(sig)
                    for q in L:
                        if SKIP.search(q[2]) or "\u2715" in q[2]: continue
                        press(g, f"{name} {k} > {it[2]}", q, 2, again)
                        if not P.evaluate(WINS):
                            if P.locator(".arena2").count(): fresh(P); break
                            again(); n = find(it)
                            if n is None: break
                            P.evaluate(ACT, [n, 2]); P.wait_for_timeout(200); P.evaluate(IN)
                P.evaluate(CLOSE)
            print(name, k, len(seen), "windows", total, flush=True); g.close()
if __name__ == "__main__":
    only = sys.argv[1:]
    with sync_playwright() as pw:
        for n, f in (("tabs", tabs), ("battles", battles), ("windows", windows)):
            if not only or n in only: f(pw)
    print("ALL PASS" if not bad and total > 40 else "SOME FAILED", total, "presses"); sys.exit(1 if bad else 0)
