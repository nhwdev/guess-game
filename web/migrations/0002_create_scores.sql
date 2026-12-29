-- 이긴 게임의 점수를 저장한다. game_id가 겹칠 수 없어서 한 판에 한 번만 등록된다.
CREATE TABLE scores (
  id INTEGER PRIMARY KEY,
  game_id TEXT NOT NULL UNIQUE REFERENCES games (id),
  level TEXT NOT NULL,
  nickname TEXT NOT NULL,
  tries INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 순위: 적은 횟수가 먼저, 같으면 먼저 등록한 사람(id가 작은 쪽)이 먼저
CREATE INDEX scores_ranking ON scores (level, tries, id);
