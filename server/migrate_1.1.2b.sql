-- v1.1.2b: run once in the D1 console before deploying the v1.1.2b worker
ALTER TABLE clears ADD COLUMN fast INTEGER DEFAULT 0;
-- clears that were left out only for being fast count again; heroes sent to review for speed go back on the board
UPDATE clears SET fast = 1, brk = 0 WHERE brk = 2;
UPDATE heroes SET best = MAX(best, COALESCE((SELECT MAX(st) FROM clears c WHERE c.hid = heroes.hid AND c.season = heroes.season AND c.brk = 0), 0)), status = 'ok', why = NULL WHERE status = 'pending' AND why = 'pace';
