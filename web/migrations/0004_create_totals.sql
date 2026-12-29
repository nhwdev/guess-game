-- 모든 사람이 끝까지 한 판 수와 이긴 판 수. 한 줄만 있다.
-- 볼 때마다 모든 게임을 세지 않도록 합계를 따로 적어둔다.
CREATE TABLE totals (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  played INTEGER NOT NULL,
  won INTEGER NOT NULL
);

-- 이미 끝난 게임부터 세고 시작한다.
INSERT INTO totals (id, played, won)
SELECT 1, COUNT(*), COUNT(CASE WHEN status = 'won' THEN 1 END) FROM games WHERE status <> 'playing';

-- 게임이 끝나는 순간 합계에 더한다.
CREATE TRIGGER count_finished_game AFTER UPDATE OF status ON games
WHEN OLD.status = 'playing' AND NEW.status <> 'playing'
BEGIN
  UPDATE totals SET played = played + 1, won = won + (NEW.status = 'won');
END;
