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
