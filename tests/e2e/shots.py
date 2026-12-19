"""v1.0.3 UI check: screenshots of every view on desktop and mobile, in English and Vietnamese."""
import os, sys
from playwright.sync_api import sync_playwright
from harness import Game, HERE
OUT = os.environ.get("SHOTS_OUT", "/home/claude/shots"); os.makedirs(OUT, exist_ok=True)
SIZES = {"desktop": {"width": 1440, "height": 900}, "mobile": {"width": 390, "height": 844}}
TABS = ["Battle", "Character", "Martial Arts", "Factions", "Shop", "Encyclopedia", "Settings"]  # v1.0.8: six tabs; last = settings dialog
langs = sys.argv[1:] or ["en"]
with sync_playwright() as pw:
    for lang in langs:
        for sz, vp in SIZES.items():
            g = Game(pw, os.path.join(HERE, "..", "..", "index.html"), "shots", lang="en", viewport=vp)
            g.open()
            g.create_char()
            g.page.locator("text=/^Story$/").first.click()
            g.page.wait_for_timeout(600)
            if lang == "vi":
                g.page.locator("[data-menu-btn]").first.click(); g.page.wait_for_timeout(200)
                g.page.locator(".set-modal button", has_text="Tiếng Việt").click(); g.page.wait_for_timeout(300)
                g.page.locator(".set-modal [data-close]").click(); g.page.wait_for_timeout(150)
                g.page.locator("nav.hub-nav button").nth(0).click()
            for _ in range(4):
                try: g.page.keyboard.press("1"); g.page.wait_for_timeout(500)
                except Exception: pass
            for i, t in enumerate(TABS):
                if t == "Settings":
                    g.page.locator("[data-menu-btn]").first.click(); g.page.wait_for_timeout(200)
                    g.page.locator(".set-links button").nth(1).click(); g.page.wait_for_timeout(200)
                else:
                    g.page.locator("nav.hub-nav button").nth(i).click()
                g.page.wait_for_timeout(350)
                g.page.screenshot(path=f"{OUT}/{lang}_{sz}_{i+2}_{t.replace(' ','')}.png", full_page=(t != "Battle"))
            print(lang, sz, "errors:", [e for e in g.errors if "favicon" not in e][:3])
            g.close()
