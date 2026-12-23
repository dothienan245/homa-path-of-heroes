# End-to-end tests

Browser tests that play the real `index.html`. The CDN scripts (React, React DOM) are served from local npm copies, so the tests need no internet access once installed. Build first (`node tools/build.js`): the tests read the built file, not `src/`.

## Setup (once)
```bash
cd tests/e2e
npm install                # React, React DOM (Babel only for comparing with old builds that compile in the browser)
pip install playwright
python -m playwright install chromium
```

## Run
```bash
python tests.py            # all tests against ../../index.html
python tests.py "#3"       # only tests whose name contains "#3"
HOMA_COMPARE=old.html python tests.py   # also run an older build first, to show a bug before and after a fix
CHROME_PATH=/usr/bin/google-chrome python tests.py   # use an installed Chrome
python move.py [folder]    # 1.1.4: the old address hands the hero over to the new one (pictures go to the folder)
```

The server has its own tests, which run `server/worker.js` with a local database. Run `node tools/build_worker.js` first.
```bash
cd tests/server
python duels.py            # duels fought again by the server; changed results are refused
python restore.py          # a recovery code brings the whole hero back
python era.py              # the 1.1.3 tables are set aside once, whole
python season.py           # the season boss: seeds, replays, limits, ranking
```

## What is covered
58 tests, each named after the version that brought the feature; `python tests.py "1.1.4"` runs those of one version.

| Tests | Checks |
|---|---|
| smoke, #1 – #10 | A first battle on Auto; the faults fixed in 1.0.1 stay fixed |
| 1.0.2 – 1.0.9b | Stat formulas, skill branches, language switch, art library, contrast, Hunt, shop, main menu, loot |
| 1.1.0 – 1.1.2e | Sound, play data, hero names, Power, Hero Board, painted gear |
| 1.1.3 – 1.1.3h | One engine for browser and server, reports, touch, recovery, battle screen, portraits, filters |
| 1.1.4 | Blessing tree, battlefield sizes, opening, new start, combat rules, bag and gear, Martial Arts screen |
| 1.1.4b | One size in every battle, one Hero Board table, the season boss locked beside an unfinished battle, the next milestone previewed as it really becomes |

The tests run in Chromium only; Safari and Firefox have to be checked by hand.

## Balance simulation
`sim.py` plays whole runs with the game's own engine (no UI timers): fixed characters, fixed seeds, a simple policy (highest-power ready skill, lowest-HP target). It reports waves cleared, deaths, how often new mechanics fired and enemy turns per player action.
Gear rolls are not seeded, so the 4 characters per scenario are generated once and stored in `sim_players.json` (not committed); `SIM_REGEN=1` rolls new ones. `SIM_ONLY=1,3` runs only some scenarios; `SIM_PATCH="()=>{...}"` overrides game functions for experiments.
```bash
python sim.py                          # current build, 4 characters × 6 seeds per scenario
SIM_SEEDS=10 HOMA_COMPARE=old.html python sim.py   # compare with an older build using the same characters and seeds
```
