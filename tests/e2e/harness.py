"""Test harness for HoMa: serves a given index.html at http://homa.test/ and maps CDN scripts to local npm copies."""
import json, os, sys, time
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
NM = os.path.join(HERE, "node_modules")
CDN = {
    "react.production.min.js": os.path.join(NM, "react/umd/react.production.min.js"),
    "react-dom.production.min.js": os.path.join(NM, "react-dom/umd/react-dom.production.min.js"),
    "babel.min.js": os.path.join(NM, "@babel/standalone/babel.min.js"),
}

# Reads the App component's `run` / `player` / `screen` state straight from the React fiber tree.
GET_STATE_JS = r"""
() => {
  const rootEl = document.getElementById('root');
  const key = Object.keys(rootEl).find(k => k.startsWith('__reactContainer$'));
  let fiber = rootEl[key].stateNode.current; // live tree, not the stale alternate
  const stack = [fiber]; let app = null;
  while (stack.length) { const f = stack.pop(); if (!f) continue;
    if (f.type && f.type.name === 'App') { app = f; break; }
    if (f.child) stack.push(f.child); if (f.sibling) stack.push(f.sibling); }
  if (!app) return null;
  const out = {}; let h = app.memoizedState; const vals = [];
  while (h) { vals.push(h.memoizedState); h = h.next; }
  for (const v of vals) {
    if (v && typeof v === 'object' && 'phase' in v && 'enemies' in v && !out.run) out.run = v;
    else if (v && typeof v === 'object' && 'elemId' in v && 'cl' in v && !('phase' in v) && !out.player) out.player = v;
    else if (typeof v === 'string' && ['char_select','menu','run'].includes(v) && !out.screen) out.screen = v;
  }
  return JSON.parse(JSON.stringify(out));
}
"""


# v1.1.6h: tests share play data like everybody else, so nothing of them may ever reach the real server, not even what a page sends while it closes
OFF = "--host-resolver-rules=MAP *.workers.dev 127.0.0.1:9"


class Game:
    def __init__(self, pw, html_path, label, lang="en", viewport=None, tel_ask=False):
        self.label = label
        self.html = open(html_path, "rb").read()
        self.root = os.path.dirname(os.path.abspath(html_path))  # v1.1.0: assets/ (sound files) are served from next to index.html
        chrome = os.environ.get("CHROME_PATH")  # optional: use an installed Chrome instead of Playwright's Chromium
        self.browser = pw.chromium.launch(executable_path=chrome, args=["--no-sandbox", OFF]) if chrome else pw.chromium.launch(args=[OFF])
        self.ctx = self.browser.new_context(viewport=viewport or {"width": 1440, "height": 900}, accept_downloads=True)
        # v1.0.3: skip the first-launch language picker (lang=None keeps it)
        if lang:
            self.ctx.add_init_script(f"try{{if(!localStorage.getItem('homa_lang'))localStorage.setItem('homa_lang','{lang}')}}catch(e){{}}")
        # v1.1.0: the play-data question pops up on the menu after the Story; v1.1.6h: the game opens only with the agreement, so tests have given it
        if not tel_ask:
            self.ctx.add_init_script("try{if(!localStorage.getItem('homa_found'))localStorage.setItem('homa_found',JSON.stringify({equip:1,set:1,martial:1,skillbook:1,pill:1,reset_pill:1,enhance_stone:1,reforge_stone:1}))}catch(e){}")   # v1.1.2: no first-find cards in tests
            self.ctx.add_init_script("try{if(!sessionStorage.getItem('t_s2')){localStorage.setItem('homa_s2','1');sessionStorage.setItem('t_s2','1')}}catch(e){}")   # v1.1.6g: the news about season 2 stays away in tests
            self.ctx.add_init_script("try{if(!localStorage.getItem('homa_tel'))localStorage.setItem('homa_tel',JSON.stringify({id:'testquiet0000000',seq:0,out:[],chars:{},nChar:0,l1:'yes',l2:'yes',v1:'9',v2:'9'}))}catch(e){}")
        self.page = self.ctx.new_page()
        self.errors = []
        self.page.on("pageerror", lambda e: self.errors.append(str(e)))
        self.page.on("console", lambda m: self.errors.append(m.text) if m.type == "error" else None)
        self.ctx.route("**/*", self._route)

    def _route(self, route):
        url = route.request.url
        for name, path in CDN.items():
            if url.endswith(name):
                return route.fulfill(status=200, content_type="application/javascript", body=open(path, "rb").read())
        if url.startswith("http://homa.test/assets/"):
            f = os.path.join(self.root, url[len("http://homa.test/"):].split("?")[0])
            if os.path.isfile(f):
                return route.fulfill(status=200, content_type={"mp3": "audio/mpeg", "js": "application/javascript", "woff2": "font/woff2"}.get(f.rsplit(".", 1)[-1], "text/plain"), body=open(f, "rb").read())
            return route.fulfill(status=404, body="")
        if url.startswith("http://homa.test/"):
            return route.fulfill(status=200, content_type="text/html; charset=utf-8", body=self.html)
        if "workers.dev/" in url:   # v1.1.6h: the game is always connected; without a server of its own a test plays as if there were none
            return route.fulfill(status=200, content_type="application/json", headers={"access-control-allow-origin": "*"}, body='{"ok":0,"error":"net"}')
        if "fonts.googleapis.com" in url:
            return route.fulfill(status=200, content_type="text/css", body="")
        return route.abort()

    def open(self):
        self.page.goto("http://homa.test/index.html")
        self.page.wait_for_function("window.homaLoaded===true", timeout=60000)
        self.page.wait_for_timeout(500)

    def state(self):
        return self.page.evaluate(GET_STATE_JS)

    def ls(self):
        return self.page.evaluate("() => Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k)]))")

    def create_char(self):
        # Fire element, then the first martial art, then Begin
        self.page.get_by_text("Fire", exact=True).first.click()
        self.page.get_by_role("button", name="Next →").click()
        self.page.get_by_text("Thunder Sword", exact=True).first.click()
        self.page.get_by_role("button", name="Next →").click()
        self.page.get_by_role("button", name="Set out →").click()
        self.page.wait_for_timeout(300)

    def close(self):
        self.browser.close()


def run_tests(test_funcs, versions):
    results = {}
    with sync_playwright() as pw:
        for label, path in versions:
            results[label] = {}
            for name, fn in test_funcs:
                g = Game(pw, path, label, tel_ask=getattr(fn, "tel_ask", False))
                try:
                    g.open()
                    res = fn(g)
                except Exception as e:
                    res = {"pass": False, "detail": f"EXCEPTION: {type(e).__name__}: {str(e)[:300]}"}
                res["page_errors"] = [e for e in g.errors if "favicon" not in e][:3]
                results[label][name] = res
                g.close()
                print(f"[{label}] {name}: {'PASS' if res['pass'] else 'FAIL'} — {res['detail']}"
                      + (f" | errors: {res['page_errors']}" if res['page_errors'] else ""), flush=True)
    return results
