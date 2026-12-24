-- HoMa telemetry (v1.1.0). Run once in the D1 console of the "homa-telemetry" database.
CREATE TABLE IF NOT EXISTS events (
  pid  TEXT    NOT NULL,          -- random id made by the browser (not linked to a person)
  seq  INTEGER NOT NULL,          -- per-browser counter: a resent batch is ignored
  ver  TEXT,                      -- game version
  lvl  INTEGER,                   -- 1 = summary, 2 = detailed
  t    INTEGER,                   -- when it happened (ms, browser clock)
  k    TEXT,                      -- event kind
  data TEXT,                      -- the event as JSON
  rcv  INTEGER,                   -- when the server got it (ms)
  PRIMARY KEY (pid, seq)
);
CREATE INDEX IF NOT EXISTS ev_kind ON events (k, rcv);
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
CREATE INDEX IF NOT EXISTS heroes_board ON heroes (season, status, best DESC, pw DESC);
CREATE INDEX IF NOT EXISTS heroes_pid ON heroes (pid);
-- hash-chained Endless clears: every clear points to the one before it; rcv is the server's own clock
CREATE TABLE IF NOT EXISTS clears (
  hid TEXT, seq INTEGER, season TEXT, ver TEXT, st INTEGER, t INTEGER, gh TEXT, gi TEXT, pw INTEGER, h TEXT, ph TEXT, brk INTEGER DEFAULT 0, fast INTEGER DEFAULT 0, rcv INTEGER,
  PRIMARY KEY (hid, h)              -- an older save starts a branch: same seq, another hash
);
CREATE INDEX IF NOT EXISTS clears_head ON clears (hid, rcv);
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
CREATE INDEX IF NOT EXISTS saves_pid ON saves (pid, t);
-- v1.1.4: the era of the tables above. Era 2 = after the one new start. The Worker makes this table itself when it moves the v1.1.3 tables aside (heroes_1_1_3 and so on).
-- battles against the season boss (v1.1.4; also made by the Worker on first use)
CREATE TABLE IF NOT EXISTS bossruns (sid TEXT PRIMARY KEY, pid TEXT, hid TEXT, card TEXT, seed INTEGER, t INTEGER, st INTEGER DEFAULT 0, dmg INTEGER, turns INTEGER, note TEXT, acts TEXT);
CREATE INDEX IF NOT EXISTS bossruns_hid ON bossruns (hid, st);
CREATE INDEX IF NOT EXISTS bossruns_pid ON bossruns (pid, t);
CREATE TABLE IF NOT EXISTS eras (n INTEGER PRIMARY KEY, t INTEGER);
INSERT OR IGNORE INTO eras (n, t) VALUES (2, 0);
-- v1.1.4e: heroes deleted by their players; one copy without a name for balance work (made by the Worker on first use)
CREATE TABLE IF NOT EXISTS retired (hid TEXT PRIMARY KEY, pid TEXT, ver TEXT, t INTEGER, elem TEXT, cl INTEGER, best INTEGER, sea INTEGER, card TEXT, data TEXT);
-- v1.1.4e: one row for what is asked often (made by the Worker on first use). New events are in evb, one row per parcel; read them with the view events_all
CREATE TABLE IF NOT EXISTS meter (pid TEXT PRIMARY KEY, hr INTEGER, n INTEGER, l2 INTEGER DEFAULT 0) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS heads (hid TEXT PRIMARY KEY, season TEXT, seq INTEGER, h TEXT, t INTEGER, st INTEGER, hi INTEGER DEFAULT 0, hiat INTEGER, good INTEGER, gi TEXT, hr INTEGER, n INTEGER) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS evb (pid TEXT NOT NULL, s0 INTEGER NOT NULL, s1 INTEGER, ver TEXT, n INTEGER, data TEXT, rcv INTEGER, PRIMARY KEY (pid, s0)) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS evb_rcv ON evb (rcv);
CREATE INDEX IF NOT EXISTS heroes_sea ON heroes (season, status, sea DESC, seat);
CREATE INDEX IF NOT EXISTS feedback_pid ON feedback (pid, rcv);
CREATE VIEW IF NOT EXISTS events_all AS SELECT pid, seq, ver, lvl, t, k, data, rcv FROM events UNION ALL SELECT b.pid, json_extract(e.value, '$.s'), b.ver, json_extract(e.value, '$.lvl'), json_extract(e.value, '$.t'), json_extract(e.value, '$.k'), e.value, b.rcv FROM evb b, json_each(b.data) e;
-- v1.1.5b: the lists began again (new rules for fused skills). A new database starts after that, with empty archives.
CREATE TABLE IF NOT EXISTS heroes_1_1_5 AS SELECT * FROM heroes WHERE 0;
CREATE TABLE IF NOT EXISTS clears_1_1_5 AS SELECT * FROM clears WHERE 0;
CREATE TABLE IF NOT EXISTS reports_1_1_5 AS SELECT * FROM reports WHERE 0;
CREATE TABLE IF NOT EXISTS duels_1_1_5 AS SELECT * FROM duels WHERE 0;
CREATE TABLE IF NOT EXISTS bossruns_1_1_5 AS SELECT * FROM bossruns WHERE 0;
INSERT OR IGNORE INTO eras (n, t) VALUES (3, 0);
