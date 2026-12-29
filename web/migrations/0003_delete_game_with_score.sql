-- 점수를 지우면 그 게임도 함께 지운다. 게임이 남아 있으면 같은 점수를 다시 등록할 수 있기 때문이다.
CREATE TRIGGER delete_game_with_score AFTER DELETE ON scores
BEGIN
  DELETE FROM games WHERE id = OLD.game_id;
END;
