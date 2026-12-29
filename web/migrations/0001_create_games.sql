-- 게임 한 판을 한 줄로 저장한다. 정답은 여기에만 있고 화면에는 보내지 않는다.
CREATE TABLE games (
  id TEXT PRIMARY KEY,
  level TEXT NOT NULL,
  answer INTEGER NOT NULL CHECK (answer BETWEEN 1 AND 100),
  max_tries INTEGER NOT NULL,
  tries INTEGER NOT NULL DEFAULT 0 CHECK (tries <= max_tries),
  status TEXT NOT NULL DEFAULT 'playing' CHECK (status IN ('playing', 'won', 'lost')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
