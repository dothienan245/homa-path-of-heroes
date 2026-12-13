# End-to-end tests

Browser tests that play the real `index.html`. The CDN scripts (React, React DOM, Babel) are served from local npm copies, so the tests need no internet access once installed.

## Setup (once)
```bash
cd tests/e2e
npm install                # React, React DOM, Babel standalone
pip install playwright
python -m playwright install chromium
```

## Run
```bash
python tests.py            # all tests against ../../index.html
python tests.py "#3"       # only tests whose name contains "#3"
HOMA_COMPARE=old.html python tests.py   # also run an older build first, to show a bug before and after a fix
CHROME_PATH=/usr/bin/google-chrome python tests.py   # use an installed Chrome
```

## What is covered
| Test | Checks |
|---|---|
| smoke | Create a character, play Story wave 1 on AUTO, no page errors |
| #1 GOAP target | AUTO attacks the target chosen by the GOAP rule |
| #2 Import | Main-menu Import loads the chosen save file |
| #3 Inventory enhance/reforge | Enhance and Reforge work on inventory gear; the Upgrade box keeps following the item |
| #6 Retry Hunt | Retry Stage keeps the Hunt difficulty |
| #7 #8 Encyclopedia | T2 skill branches match the game; faction Hatred table renders |
| #10 Save version | Old `homa_v640` saves load, are migrated to `homa_save` with `saveVersion`, and exports carry `saveVersion` |
| 1.0.2 stat formulas | Enemy DEF/pierce, caps, buff and mastery stats, Hatred, Enhance main stat, CR order, player effects |

## Balance simulation
`sim.py` plays whole runs with the game's own engine (no UI timers): fixed characters, fixed seeds, a simple policy (highest-power ready skill, lowest-HP target). It reports waves cleared, deaths, how often new mechanics fired, and checks that no enemy acts twice in a round.
```bash
python sim.py                          # current build, 20 seeds per scenario
SIM_SEEDS=40 HOMA_COMPARE=old.html python sim.py   # compare with an older build using the same characters and seeds
```
