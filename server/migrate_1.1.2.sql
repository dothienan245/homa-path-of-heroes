-- v1.1.2: run once in the D1 console before deploying the v1.1.2 worker
ALTER TABLE clears ADD COLUMN gi TEXT;
ALTER TABLE heroes ADD COLUMN nxt TEXT;
-- a new season: the 1.1.1 board and its clears are removed; PvP battle rows stay for balance work
DELETE FROM heroes WHERE season = '1.1.1';
DELETE FROM clears WHERE season = '1.1.1';
DELETE FROM reports WHERE hid NOT IN (SELECT hid FROM heroes);
