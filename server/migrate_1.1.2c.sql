-- v1.1.2c: run once in the D1 console after deploying the v1.1.2c worker
-- nothing waits for review any more: pending entries go back on the board, keeping their mark (why) as "unverified"
UPDATE heroes SET status = 'ok' WHERE status = 'pending';
-- the recommended-Power check is gone; its marks are cleared
UPDATE heroes SET why = NULL WHERE why IN ('strength check', 'pace');
-- to take an entry off the board by hand:  UPDATE heroes SET status = 'removed', why = 'removed by hand' WHERE hid = '...';
