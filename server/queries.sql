-- Handy queries for the D1 console of "homa-telemetry" (Workers & Pages → D1 → homa-telemetry → Console).

-- How many browsers share each level
SELECT lvl, COUNT(DISTINCT pid) AS browsers FROM events_all WHERE k = 'consent' GROUP BY lvl;

-- Drop-off funnel (level 1): the latest summary of each character, grouped by highest Endless stage
SELECT (json_extract(data,'$.best') / 10) * 10 AS endless_from, COUNT(*) AS characters
FROM (SELECT pid, json_extract(data,'$.c') AS c, data, MAX(t) FROM events_all WHERE k = 'sum' GROUP BY pid, c)
GROUP BY endless_from ORDER BY endless_from;

-- Endless stages (level 2): time and HP lost per stage band, and how often players fall there
SELECT (stage / 5) * 5 AS stage_from, SUM(times) AS clears, ROUND(AVG(sec),1) AS avg_sec, ROUND(AVG(hpLost),1) AS avg_hp_lost, ROUND(AVG(tries),2) AS avg_falls_before
FROM stages WHERE mode = 'endless' GROUP BY stage_from ORDER BY stage_from;

-- Falls by stage and boss / minion
SELECT json_extract(data,'$.stage') AS stage, SUM(json_extract(data,'$.boss')) AS by_boss, COUNT(*) AS falls
FROM events_all WHERE k = 'death' AND json_extract(data,'$.mode') = 'endless' GROUP BY stage ORDER BY falls DESC LIMIT 30;

-- Martial arts: highest stage cleared per art
SELECT art, COUNT(DISTINCT pid) AS browsers, MAX(stage) AS best FROM stages WHERE mode = 'endless' GROUP BY art ORDER BY best DESC;

-- Newest feedback
SELECT id, datetime(rcv/1000,'unixepoch') AS at, ver, kind, text, info FROM feedback ORDER BY id DESC LIMIT 50;

-- ===== v1.1.1 Hero Board and PvP =====
-- The board as players see it (top 10 of the season)
SELECT name, code, elem, art, best, pw, status, why, datetime(upd/1000,'unixepoch') AS updated FROM heroes
WHERE season = '1.1.5b' AND status = 'ok' ORDER BY best DESC, pw DESC LIMIT 10;

-- Remove an entry by hand:  UPDATE heroes SET status = 'removed', why = 'manual' WHERE hid = '...';

-- PvP balance per season and version: first mover, defender and turns
SELECT season, ver, COUNT(*) AS battles,
       ROUND(AVG(CASE WHEN (first = 'atk') = (win = 1) THEN 1.0 ELSE 0 END), 3) AS first_mover_wins,
       ROUND(AVG(1 - win), 3) AS defender_wins, ROUND(AVG(turns), 1) AS avg_turns
FROM pvp GROUP BY season, ver ORDER BY season, ver;

-- PvP win rate of each martial art (review when one is above 60% over 200 battles)
SELECT season, art, SUM(w) AS wins, COUNT(*) AS battles, ROUND(1.0 * SUM(w) / COUNT(*), 3) AS win_rate FROM (
  SELECT season, atk_art AS art, win AS w FROM pvp UNION ALL SELECT season, def_art, 1 - win FROM pvp)
GROUP BY season, art HAVING battles >= 20 ORDER BY season, win_rate DESC;

-- ===== v1.1.6d =====
-- Browsers that ran faster than time, and their heroes. To put one back after a mistake: DELETE FROM clocks WHERE pid = '...'; UPDATE heroes SET status = 'ok', why = NULL WHERE hid = '...';
SELECT h.hid, h.name, h.code, h.cl, h.sea, c.up, ROUND(c.gain / 60000.0) AS minutes_gained, ROUND(c.lead / 60000.0) AS minutes_ahead FROM clocks c LEFT JOIN heroes h ON h.pid = c.pid WHERE c.bad = 1;
-- Where gear comes from: heroes with battles that ended differently when fought again (bad), or tickets that do not count (st: form, fast, jump, battle)
SELECT h.name, h.code, h.status, h.why, s.k, s.ok, s.bad, s.note FROM sources s LEFT JOIN heroes h ON h.hid = s.hid WHERE s.bad > 0 OR s.note IS NOT NULL ORDER BY s.bad DESC;
SELECT hid, k, datetime(t/1000,'unixepoch') AS at, n, st, substr(log, 1, 120) AS what FROM tickets WHERE st IS NOT NULL ORDER BY t DESC LIMIT 50;
-- A hero taken off because of its battles (why = 'replay') and put back after a mistake: UPDATE sources SET bad = 0, note = NULL WHERE hid = '...'; UPDATE heroes SET status = 'ok', why = NULL WHERE hid = '...';

-- ===== v1.1.6f =====
-- Heroes taken off because a save in their browser carried gear with impossible numbers (the browser is marked too). To put one back after a mistake: DELETE FROM clocks WHERE pid = '...' AND bad = 2; UPDATE heroes SET status = 'ok', why = NULL WHERE hid = '...';
SELECT hid, pid, name, code, cl, best, sea, datetime(upd/1000,'unixepoch') AS at FROM heroes WHERE status = 'removed' AND why = 'forged' ORDER BY upd DESC;

-- ===== v1.1.6e =====
-- Battles still being fought again in parts, and heroes whose long battles never got checked (st unproven: the game never came back to finish the check)
SELECT p.*, h.name, h.code FROM proofs p LEFT JOIN heroes h ON h.hid = p.hid LIMIT 50;
SELECT hid, COUNT(*) AS n FROM tickets WHERE st = 'unproven' GROUP BY hid ORDER BY n DESC;
-- Battles fought with a skill the table does not know (not counted against the hero)
SELECT h.name, h.code, s.note FROM sources s LEFT JOIN heroes h ON h.hid = s.hid WHERE s.note = 'skills';
-- v1.1.6g: a browser that edited its save a second time in one season is locked until the season is over (clocks.bad = 3). To open it again after a mistake: DELETE FROM clocks WHERE pid = '...'; DELETE FROM pardons WHERE pid = '...'; UPDATE heroes SET status = 'ok', why = NULL WHERE hid = '...';
-- v1.1.6g: heroes made since then and what the server has counted for them. st = 'source' among their tickets: won while a piece of unknown origin was worn
SELECT f.hid, h.name, h.code, h.status, h.why, h.best, f.has, f.w, f.over, (SELECT COUNT(*) FROM tickets t WHERE t.hid = f.hid AND t.st = 'source') AS odd FROM fresh f LEFT JOIN heroes h ON h.hid = f.hid ORDER BY f.t DESC LIMIT 50;
-- one hero gets the older rules again (only the mark), after a mistake: INSERT OR IGNORE INTO elders (hid) VALUES ('...'); DELETE FROM fresh WHERE hid = '...';
-- v1.1.6g: networks that are barred now (new browsers on them wait), and how many browsers wait. nid is a one-way code, not an address. To lift one after a mistake: DELETE FROM netbars WHERE nid = '...'; UPDATE nets SET bar = 0 WHERE nid = '...'; DELETE FROM pardons WHERE pid = 'n:...';
SELECT b.nid, datetime(b.until / 1000, 'unixepoch', '+7 hours') AS until, (SELECT COUNT(*) FROM nets n WHERE n.nid = b.nid AND n.bar > 0) AS waiting FROM netbars b;

-- ===== v1.1.6h =====
-- Punished heroes, newest first, with what was found. To put one back after a mistake (all five): DELETE FROM clocks WHERE pid = '...'; DELETE FROM pardons WHERE pid = '...'; DELETE FROM marks WHERE hid = '...';
--   DELETE FROM cases WHERE hid = '...'; UPDATE heroes SET status = 'ok', why = NULL WHERE hid = '...'. Three days later its tickets are gone: then also INSERT OR IGNORE INTO elders (hid) VALUES ('...');
SELECT c.hid, h.name, h.code, c.why, datetime(c.t / 1000, 'unixepoch', '+7 hours') AS at, c.light, c.ev FROM cases c LEFT JOIN heroes h ON h.hid = c.hid ORDER BY c.t DESC LIMIT 50;
-- Battles that ended differently, kept whole; and season boss battles that were refused in the last three days
SELECT p.hid, h.name, h.code, p.k, s.bad, s.note, length(p.r) AS bytes FROM proofs p LEFT JOIN heroes h ON h.hid = p.hid LEFT JOIN sources s ON s.hid = p.hid WHERE p.st = 2 AND p.r IS NOT NULL;
SELECT b.hid, h.name, h.code, b.note, length(b.acts) AS skills, datetime(b.t / 1000, 'unixepoch', '+7 hours') AS at FROM bossruns b LEFT JOIN heroes h ON h.hid = b.hid WHERE b.st = 2 ORDER BY b.t DESC LIMIT 50;
-- Heroes that owe battles (miss = tickets not handed in)
SELECT p.hid, h.name, h.code, p.miss, p.s FROM proofs p LEFT JOIN heroes h ON h.hid = p.hid WHERE p.miss > 0 ORDER BY p.miss DESC LIMIT 50;
-- Errors of the game in browsers. br = 'save': copies of saves that hold something the game cannot make
SELECT ver, br, n, datetime(last / 1000, 'unixepoch', '+7 hours') AS last, msg FROM faults ORDER BY last DESC LIMIT 50;
-- How full the days were (of 100,000 rows written and 100,000 calls; the day begins at 07:00 in Vietnam)
SELECT date(day * 86400, 'unixepoch') AS day, w AS rows_written, c AS calls FROM gauge ORDER BY day DESC LIMIT 30;

-- ===== v1.1.6j =====
-- A hero off the board for a week (why = 'pause:' and until when, in ms). To put it back after a mistake; best and sea stand in its case (ev), and for three days its battles are still there (st = 4):
--   UPDATE heroes SET status = 'ok', why = NULL, best = <best>, sea = <sea> WHERE hid = '...'; UPDATE bossruns SET st = 1 WHERE hid = '...' AND st = 4; UPDATE heads SET hi = <best> WHERE hid = '...';
--   DELETE FROM pardons WHERE pid IN ('2:<hid>', '2:<pid>'); DELETE FROM cases WHERE hid = '...';
SELECT h.hid, h.pid, h.name, h.code, datetime(CAST(substr(h.why, 7) AS INTEGER) / 1000, 'unixepoch', '+7 hours') AS until, c.ev FROM heroes h LEFT JOIN cases c ON c.hid = h.hid WHERE h.why LIKE 'pause:%';
-- Heroes whose save was impossible once (a second time is punished)
SELECT substr(pid, 3) AS hid, datetime(t / 1000, 'unixepoch', '+7 hours') AS at FROM pardons WHERE pid LIKE 's:%' ORDER BY t DESC;
-- Season boss battles still waiting to be fought again
SELECT k, length(j) AS bytes FROM todo;

-- ===== v1.1.7b =====
-- battles whose first 400 turns count now, as they were before
SELECT substr(hid, 1, 6) AS hero, turns, dmg, sea, length(acts) AS skills FROM trims ORDER BY dmg DESC;
-- to put one back: UPDATE bossruns SET dmg = (SELECT dmg FROM trims WHERE sid = '...'), turns = (SELECT turns FROM trims WHERE sid = '...'), acts = (SELECT acts FROM trims WHERE sid = '...') WHERE sid = '...';
--                  UPDATE heroes SET sea = (SELECT sea FROM trims WHERE sid = '...') WHERE hid = '...';
