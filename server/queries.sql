-- Handy queries for the D1 console of "homa-telemetry" (Workers & Pages → D1 → homa-telemetry → Console).

-- How many browsers share each level
SELECT lvl, COUNT(DISTINCT pid) AS browsers FROM events WHERE k = 'consent' GROUP BY lvl;

-- Drop-off funnel (level 1): the latest summary of each character, grouped by highest Endless stage
SELECT (json_extract(data,'$.best') / 10) * 10 AS endless_from, COUNT(*) AS characters
FROM (SELECT pid, json_extract(data,'$.c') AS c, data, MAX(t) FROM events WHERE k = 'sum' GROUP BY pid, c)
GROUP BY endless_from ORDER BY endless_from;

-- Endless stages (level 2): median-ish time and HP lost per stage band, and how often players fall there
SELECT (json_extract(data,'$.stage') / 5) * 5 AS stage_from, COUNT(*) AS clears,
       ROUND(AVG(json_extract(data,'$.sec')),1) AS avg_sec, ROUND(AVG(json_extract(data,'$.hpLost')),1) AS avg_hp_lost,
       ROUND(AVG(json_extract(data,'$.tries')),2) AS avg_falls_before
FROM events WHERE k = 'stage' AND json_extract(data,'$.mode') = 'endless' GROUP BY stage_from ORDER BY stage_from;

-- Falls by stage and boss / minion
SELECT json_extract(data,'$.stage') AS stage, SUM(json_extract(data,'$.boss')) AS by_boss, COUNT(*) AS falls
FROM events WHERE k = 'death' AND json_extract(data,'$.mode') = 'endless' GROUP BY stage ORDER BY falls DESC LIMIT 30;

-- Martial arts: highest stage cleared per art
SELECT json_extract(data,'$.art') AS art, COUNT(DISTINCT pid) AS browsers, MAX(json_extract(data,'$.stage')) AS best
FROM events WHERE k = 'stage' AND json_extract(data,'$.mode') = 'endless' GROUP BY art ORDER BY best DESC;

-- Newest feedback
SELECT id, datetime(rcv/1000,'unixepoch') AS at, ver, kind, text, info FROM feedback ORDER BY id DESC LIMIT 50;
