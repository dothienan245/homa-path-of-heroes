"""v1.0.3 UI check: screenshots of every view on desktop and mobile, in English and Vietnamese."""
import os, sys
from playwright.sync_api import sync_playwright
from harness import Game, HERE
OUT = os.environ.get("SHOTS_OUT", "/home/claude/shots"); os.makedirs(OUT, exist_ok=True)
SIZES = {"desktop": {"width": 1440, "height": 900}, "mobile": {"width": 390, "height": 844}}
TABS = ["Battle", "Gear", "Character", "Martial Arts", "Encyclopedia", "Settings"]
langs = sys.argv[1:] or ["en"]
with sync_playwright() as pw:
    for lang in langs:
        for sz, vp in SIZES.items():
            g = Game(pw, os.path.join(HERE, "..", "..", "index.html"), "shots", lang=lang, viewport=vp)
            g.open()
            g.page.screenshot(path=f"{OUT}/{lang}_{sz}_0_charselect.png")
            g.create_char() if lang == "en" else None
            if lang != "en":
                g.page.locator("text=/Hỏa|Fire/").first.click()
                g.page.locator("button", has_text="→").first.click()
                g.page.locator("text=/Thunder Sword|Lôi/").first.click()
                g.page.locator("button", has_text="→").last.click()
                g.page.wait_for_timeout(300)
            g.page.screenshot(path=f"{OUT}/{lang}_{sz}_1_menu.png", full_page=True)
            g.page.locator("text=/^Story$|^Cốt truyện$/").first.click()
            g.page.wait_for_timeout(600)
            # play a few turns so logs/effects appear
            for _ in range(4):
                try: g.page.keyboard.press("1"); g.page.wait_for_timeout(500)
                except Exception: pass
            for i, t in enumerate(TABS):
                g.page.locator("nav.topnav button").nth(i).click()
                g.page.wait_for_timeout(350)
                g.page.screenshot(path=f"{OUT}/{lang}_{sz}_{i+2}_{t.replace(' ','')}.png", full_page=(t != "Battle"))
            print(lang, sz, "errors:", [e for e in g.errors if "favicon" not in e][:3])
            g.close()
