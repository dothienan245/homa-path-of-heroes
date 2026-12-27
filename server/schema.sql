-- Path of Heroes: the tables of the server (v1.1.6j). For a new, empty database run this once. The database in use gets what is new by itself: the part marked "new" below
CREATE TABLE IF NOT EXISTS feedback (
  id   INTEGER PRIMARY KEY AUTOINCREMENT,
  pid  TEXT, ver TEXT, kind TEXT, text TEXT, info TEXT, save TEXT, rcv INTEGER
);

-- v1.1.1 Hero Board (Bảng Anh Hùng) and PvP. Run once more in the D1 console (every statement is "IF NOT EXISTS").
-- A hero is keyed by hid, a hash of the character id made in the browser; pid is the browser's random telemetry id.
CREATE TABLE IF NOT EXISTS heroes (
  hid TEXT PRIMARY KEY, pid TEXT NOT NULL, season TEXT NOT NULL, ver TEXT,
  name TEXT, code TEXT, elem TEXT, art TEXT, cl INTEGER,
  best INTEGER DEFAULT 0,          -- best Endless stage this season, from the logged clears
  sea INTEGER DEFAULT 0,           -- most damage dealt to the season boss in one battle, from the server's own replay (v1.1.4)
  seat INTEGER DEFAULT 0,          -- when that battle was recorded (a tie goes to the earlier one)
  pw INTEGER DEFAULT 0,            -- Power the browser computed (used for matchmaking only; the board recomputes it from the card)
  card TEXT, gh TEXT,              -- the published hero card and its gear hash
  status TEXT DEFAULT 'ok',        -- ok | wait (new pieces not yet seen) | removed (by hand); why = the "unverified" mark
  why TEXT, rc TEXT,               -- why it waits for review; SHA-256 of the recovery code
  head TEXT, imp INTEGER DEFAULT 0, reports INTEGER DEFAULT 0,
  pub INTEGER, upd INTEGER, created INTEGER,
  nxt TEXT                         -- v1.1.2: a newer card waiting until its new pieces are seen in a logged clear
);
CREATE INDEX IF NOT EXISTS heroes_pid ON heroes (pid);
-- PvP battles: kept for balance work by season and version (no browser id is stored here; not removed by the 12-month clean-up)
CREATE TABLE IF NOT EXISTS pvp (
  id INTEGER PRIMARY KEY AUTOINCREMENT, season TEXT, ver TEXT, atk TEXT, def TEXT,
  atk_art TEXT, def_art TEXT, atk_elem TEXT, def_elem TEXT, atk_pw INTEGER, def_pw INTEGER,
  win INTEGER, turns INTEGER, def_turns INTEGER, first TEXT, hp_a REAL, hp_d REAL, why TEXT, sec INTEGER, rcv INTEGER
);
CREATE INDEX IF NOT EXISTS pvp_season ON pvp (season, ver);
CREATE TABLE IF NOT EXISTS reports (hid TEXT, pid TEXT, why TEXT, rcv INTEGER, PRIMARY KEY (hid, pid));
-- v1.1.3: a duel from its start until its result is checked. The server picks the seed and keeps the opponent's card; it fights the duel again
-- from the skills that were pressed. st: 0 open, 1 checked and recorded in pvp, 2 refused (note says why). Rows go after 7 days.
CREATE TABLE IF NOT EXISTS duels (
  did TEXT PRIMARY KEY, pid TEXT, atk TEXT, def TEXT, card TEXT, seed INTEGER, t INTEGER, st INTEGER DEFAULT 0, note TEXT
);
CREATE INDEX IF NOT EXISTS duels_pid ON duels (pid, t);
-- v1.1.3c: the newest copy of each hero's save, brought back with the recovery code (rc = SHA-256 of the code). Rows go after 12 months without an update.
CREATE TABLE IF NOT EXISTS saves (hid TEXT PRIMARY KEY, pid TEXT, rc TEXT, data TEXT, ver TEXT, t INTEGER);
CREATE INDEX IF NOT EXISTS saves_rc ON saves (rc);
-- battles against the season boss (v1.1.4; also made by the Worker on first use)
CREATE TABLE IF NOT EXISTS bossruns (sid TEXT PRIMARY KEY, pid TEXT, hid TEXT, card TEXT, seed INTEGER, t INTEGER, st INTEGER DEFAULT 0, dmg INTEGER, turns INTEGER, note TEXT, acts TEXT);
CREATE INDEX IF NOT EXISTS bossruns_hid ON bossruns (hid, st);
CREATE INDEX IF NOT EXISTS bossruns_pid ON bossruns (pid, t);
CREATE TABLE IF NOT EXISTS eras (n INTEGER PRIMARY KEY, t INTEGER);
-- v1.1.4e: heroes deleted by their players; one copy without a name for balance work (made by the Worker on first use)
CREATE TABLE IF NOT EXISTS retired (hid TEXT PRIMARY KEY, pid TEXT, ver TEXT, t INTEGER, elem TEXT, cl INTEGER, best INTEGER, sea INTEGER, card TEXT, data TEXT);
-- v1.1.4e: one row for what is asked often (made by the Worker on first use). New events are in evb, one row per parcel; read them with the view events_all
CREATE TABLE IF NOT EXISTS meter (pid TEXT PRIMARY KEY, hr INTEGER, n INTEGER, l2 INTEGER DEFAULT 0) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS heads (hid TEXT PRIMARY KEY, season TEXT, seq INTEGER, h TEXT, t INTEGER, st INTEGER, hi INTEGER DEFAULT 0, hiat INTEGER, good INTEGER, gi TEXT, hr INTEGER, n INTEGER) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS evb (pid TEXT NOT NULL, s0 INTEGER NOT NULL, s1 INTEGER, ver TEXT, n INTEGER, data TEXT, rcv INTEGER, PRIMARY KEY (pid, s0)) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS heroes_sea ON heroes (season, status, sea DESC, seat);
CREATE INDEX IF NOT EXISTS feedback_pid ON feedback (pid, rcv);
CREATE VIEW IF NOT EXISTS events_all AS SELECT b.pid, json_extract(e.value, '$.s') AS seq, b.ver, json_extract(e.value, '$.lvl') AS lvl, json_extract(e.value, '$.t') AS t, json_extract(e.value, '$.k') AS k, e.value AS data, b.rcv FROM evb b, json_each(b.data) e;
-- every cleared stage as one line, whether it came alone or in a row of stages (k = 'run')
CREATE VIEW IF NOT EXISTS stages AS SELECT pid, t, json_extract(data, '$.mode') AS mode, json_extract(data, '$.stage') AS stage, json_extract(data, '$.sec') AS sec, json_extract(data, '$.hpLost') AS hpLost, json_extract(data, '$.cp') AS cp, json_extract(data, '$.tries') AS tries, json_extract(data, '$.art') AS art, json_extract(data, '$.cl') AS cl, json_extract(data, '$.auto') AS auto, COALESCE(json_extract(data, '$.farm'), 1) AS times FROM events_all WHERE k = 'stage' UNION ALL SELECT a.pid, a.t, json_extract(a.data, '$.mode'), json_extract(r.value, '$[0]'), json_extract(r.value, '$[1]'), json_extract(r.value, '$[2]'), json_extract(r.value, '$[3]'), json_extract(r.value, '$[4]'), json_extract(a.data, '$.art'), json_extract(a.data, '$.cl'), json_extract(a.data, '$.auto'), 1 FROM events_all a, json_each(json_extract(a.data, '$.rows')) r WHERE a.k = 'run';
-- >>> new in v1.1.6d (the Worker runs this part once)
-- v1.1.6d: the Hero Board of every five minutes, the same for everybody; the last five are kept
CREATE TABLE IF NOT EXISTS boards (season TEXT, m INTEGER, j TEXT, PRIMARY KEY (season, m)) WITHOUT ROWID;
-- v1.1.6d: browsers whose clock is ahead (lead) and how often the lead has grown; bad = 1: a sped-up page
CREATE TABLE IF NOT EXISTS clocks (pid TEXT PRIMARY KEY, t INTEGER, lead INTEGER, up INTEGER DEFAULT 0, gain INTEGER DEFAULT 0, bad INTEGER DEFAULT 0) WITHOUT ROWID;
-- where every piece comes from (src/engine/source.js). vault: the key the seeds of all tickets are made from; it never leaves the server
CREATE TABLE IF NOT EXISTS vault (k TEXT PRIMARY KEY, v TEXT) WITHOUT ROWID;
-- one row per hero: k = the open ticket and t = since when; far = best Endless stage told; old = keys of the pieces it had before its first ticket; ok / bad = battles fought again
CREATE TABLE IF NOT EXISTS sources (hid TEXT PRIMARY KEY, pid TEXT, k INTEGER, t INTEGER, far INTEGER DEFAULT 0, old TEXT, imp INTEGER DEFAULT 0, ok INTEGER DEFAULT 0, bad INTEGER DEFAULT 0, note TEXT, made INTEGER) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS sources_pid ON sources (pid);
-- one row per ticket: what was won with it (log). st = why it does not count: form, fast, jump, battle; v = the rules it was drawn by
CREATE TABLE IF NOT EXISTS tickets (hid TEXT, k INTEGER, t INTEGER, n INTEGER, log TEXT, st TEXT, v TEXT, PRIMARY KEY (hid, k)) WITHOUT ROWID;
-- <<<
-- >>> new in v1.1.6e (the Worker runs this part once)
-- the battle of a hero that is being fought again: r = the battle as it was told, c = the card it was fought with, k = its ticket, s = where the work stands (a long battle is done in
-- parts), st = 0 open, 1 it ended as told, 2 it did not; miss = tickets in a row with whole battles of which none could be checked
CREATE TABLE IF NOT EXISTS proofs (hid TEXT PRIMARY KEY, k INTEGER, t INTEGER, st INTEGER, r TEXT, c TEXT, s TEXT, miss INTEGER DEFAULT 0) WITHOUT ROWID;
-- <<<
-- >>> new in v1.1.6g (the Worker runs this part once)
-- heroes from before v1.1.6g: gear of unknown origin only gets them a mark
CREATE TABLE IF NOT EXISTS elders (hid TEXT PRIMARY KEY) WITHOUT ROWID;
-- every hero after that, and those the server has known from their first minute: it stands on the board only with gear that dropped for it. has = Trophies left by what its tickets earned and spent, ms = last milestone stage paid for,
-- w = waves won, busy = the least time (ms) all that was won must have taken, over = tickets in which more was bought than could be paid
CREATE TABLE IF NOT EXISTS fresh (hid TEXT PRIMARY KEY, t INTEGER, has INTEGER DEFAULT 0, ms INTEGER DEFAULT 0, w INTEGER DEFAULT 0, over TEXT, busy INTEGER DEFAULT 0) WITHOUT ROWID;
-- what a season remembers: a browser or a network (n:code) that was punished, 2:browser and 2:hero after a week off the board, s:hero = a save that was impossible, once. The second time
-- the browser stays off the board for the season (clocks.bad = 3)
CREATE TABLE IF NOT EXISTS pardons (pid TEXT, season TEXT, t INTEGER, PRIMARY KEY (pid, season)) WITHOUT ROWID;
-- networks, only of players who agreed to the text of v1.1.6g. nid = a one-way code of the address, made with the key in vault; the address itself is never written down. A row goes
-- after 30 days. bar = until when a browser that first appeared on a barred network stays off the board
CREATE TABLE IF NOT EXISTS nets (nid TEXT, pid TEXT, t INTEGER, first INTEGER, bar INTEGER DEFAULT 0, PRIMARY KEY (nid, pid)) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS nets_pid ON nets (pid);
CREATE TABLE IF NOT EXISTS netbars (nid TEXT PRIMARY KEY, t INTEGER, until INTEGER) WITHOUT ROWID;
-- who agreed to which text, and when
CREATE TABLE IF NOT EXISTS agreed (pid TEXT, ver TEXT, t INTEGER, PRIMARY KEY (pid, ver)) WITHOUT ROWID;
-- <<<
-- >>> new in v1.1.6h (the Worker runs this part once). It also drops three indexes nothing needed any more (heroes_board, saves_pid, evb_rcv): each cost a written row a time
-- a hero that was punished, in one row: why, when, and in ev the little that shows it (what was found, level, Power, best stage, battles fought again). Kept until the season is over,
-- also when the hero or its play data is deleted. light = 1: the heavy rows of that hero (tickets, copies, battles, events) have been cleared away, three days later
CREATE TABLE IF NOT EXISTS cases (hid TEXT PRIMARY KEY, pid TEXT, season TEXT, why TEXT, t INTEGER, ev TEXT, light INTEGER DEFAULT 0) WITHOUT ROWID;
-- one-way marks of the grown gear such a hero wore: three of them on another hero mean that its save was copied
CREATE TABLE IF NOT EXISTS marks (m TEXT, hid TEXT, PRIMARY KEY (m, hid)) WITHOUT ROWID;
-- older copies of a save beside the newest one in saves: k = d (a day old), w (a week old)
CREATE TABLE IF NOT EXISTS copies (hid TEXT, k TEXT, t INTEGER, data TEXT, PRIMARY KEY (hid, k)) WITHOUT ROWID;
-- a hero that was taken with its code: was = the browser it left. That one may take it back within seven days
CREATE TABLE IF NOT EXISTS moves (hid TEXT PRIMARY KEY, was TEXT, t INTEGER) WITHOUT ROWID;
-- errors of the game in the browser: version, kind of browser and message; the same one is counted, not written again
CREATE TABLE IF NOT EXISTS faults (k TEXT PRIMARY KEY, ver TEXT, br TEXT, msg TEXT, n INTEGER, first INTEGER, last INTEGER) WITHOUT ROWID;
-- how much of the free plan a day has used (UTC day; w = rows written, c = calls), added up by every copy of the Worker in steps, so it is a little behind
CREATE TABLE IF NOT EXISTS gauge (day INTEGER PRIMARY KEY, w INTEGER DEFAULT 0, c INTEGER DEFAULT 0) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS saves_who ON saves (pid);
-- <<<
-- >>> new in v1.1.6i (the Worker runs this part once)
-- heroes with a mark on the board, looked at every midnight. t = since when, n = battles fought again by then, done = when the mark went, gi = what it wore then (cardFps)
CREATE TABLE IF NOT EXISTS checks (hid TEXT PRIMARY KEY, t INTEGER, n INTEGER DEFAULT 0, done INTEGER DEFAULT 0, gi TEXT) WITHOUT ROWID;
-- <<<
-- >>> new in v1.1.6j (the Worker runs this part once)
-- battles with the season boss that a mistake of the server refused (k = bossruns.sid), to be fought again in parts. j = how far it is
CREATE TABLE IF NOT EXISTS todo (k TEXT PRIMARY KEY, j TEXT) WITHOUT ROWID;
-- <<<
-- >>> new in v1.1.7b (the Worker runs this part once)
-- recorded battles with the season boss that had more turns than the limit of v1.1.7, as they were before their first 400 turns were counted instead. Kept until the season is over
CREATE TABLE IF NOT EXISTS trims (sid TEXT PRIMARY KEY, hid TEXT, season TEXT, t INTEGER, turns INTEGER, dmg INTEGER, sea INTEGER, acts TEXT) WITHOUT ROWID;
-- <<<
INSERT OR IGNORE INTO eras (n, t) VALUES (2, 0), (3, 0);
