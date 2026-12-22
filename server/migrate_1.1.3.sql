-- v1.1.3: run once in the D1 console before the new Worker is deployed. Nothing is changed or removed.
CREATE TABLE IF NOT EXISTS duels (did TEXT PRIMARY KEY, pid TEXT, atk TEXT, def TEXT, card TEXT, seed INTEGER, t INTEGER, st INTEGER DEFAULT 0, note TEXT);
CREATE INDEX IF NOT EXISTS duels_pid ON duels (pid, t);
