-- Handy queries for the D1 console of "homa-telemetry" (Workers & Pages → D1 → homa-telemetry → Console).

-- How many browsers share each level
SELECT lvl, COUNT(DISTINCT pid) AS browsers FROM events_all WHERE k = 'consent' GROUP BY lvl;

-- Drop-off funnel (level 1): the latest summary of each character, grouped by highest Endless stage
SELECT (json_extract(data,'$.best') / 10) * 10 AS endless_from, COUNT(*) AS characters
FROM (SELECT pid, json_extract(data,'$.c') AS c, data, MAX(t) FROM events_all WHERE k = 'sum' GROUP BY pid, c)
GROUP BY endless_from ORDER BY endless_from;

-- Endless stages (level 2): median-ish time and HP lost per stage band, and how often players fall there
SELECT (json_extract(data,'$.stage') / 5) * 5 AS stage_from, COUNT(*) AS clears,
       ROUND(AVG(json_extract(data,'$.sec')),1) AS avg_sec, ROUND(AVG(json_extract(data,'$.hpLost')),1) AS avg_hp_lost,
       ROUND(AVG(json_extract(data,'$.tries')),2) AS avg_falls_before
FROM events_all WHERE k = 'stage' AND json_extract(data,'$.mode') = 'endless' GROUP BY stage_from ORDER BY stage_from;

-- Falls by stage and boss / minion
SELECT json_extract(data,'$.stage') AS stage, SUM(json_extract(data,'$.boss')) AS by_boss, COUNT(*) AS falls
FROM events_all WHERE k = 'death' AND json_extract(data,'$.mode') = 'endless' GROUP BY stage ORDER BY falls DESC LIMIT 30;

-- Martial arts: highest stage cleared per art
SELECT json_extract(data,'$.art') AS art, COUNT(DISTINCT pid) AS browsers, MAX(json_extract(data,'$.stage')) AS best
FROM events_all WHERE k = 'stage' AND json_extract(data,'$.mode') = 'endless' GROUP BY art ORDER BY best DESC;

-- Newest feedback
SELECT id, datetime(rcv/1000,'unixepoch') AS at, ver, kind, text, info FROM feedback ORDER BY id DESC LIMIT 50;

-- ===== v1.1.1 Hero Board and PvP =====
-- The board as players see it (top 10 of the season)
SELECT name, code, elem, art, best, pw, status, why, datetime(upd/1000,'unixepoch') AS updated FROM heroes
WHERE season = '1.1.1' AND status = 'ok' ORDER BY best DESC, pw DESC LIMIT 10;

-- Entries waiting for review, with the reason; approve one with the UPDATE below
SELECT hid, name, code, best, pw, why, reports, imp FROM heroes WHERE status = 'pending' ORDER BY best DESC;
-- UPDATE heroes SET status = 'ok', why = NULL WHERE hid = '...';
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
