// 난이도는 파이썬 게임(guess_game.py)의 LEVELS와 똑같이 맞춘다.
export const LEVELS = {
  easy: { name: "쉬움", maxTries: 10 },
  normal: { name: "보통", maxTries: 7 },
  hard: { name: "어려움", maxTries: 5 },
};

/** 입력한 글자를 숫자로 바꾼다. { guess } 또는 { error }를 돌려준다. */
export function parseGuess(text) {
  if (typeof text !== "string" || !/^\s*[+-]?\d+\s*$/.test(text)) {
    return { error: "소수점 없는 숫자로 입력해 주세요." };
  }
  const guess = Number(text);
  if (guess < 1 || guess > 100) {
    return { error: "1부터 100 사이로 입력해 주세요." };
  }
  return { guess };
}

/** 1부터 100 사이의 정답을 무작위로 고른다. */
function pickAnswer() {
  const [number] = crypto.getRandomValues(new Uint32Array(1));
  return (number % 100) + 1;
}

/** 새 게임을 저장하고 게임 번호를 돌려준다. */
export async function createGame(db, levelKey) {
  const id = crypto.randomUUID();
  const { maxTries } = LEVELS[levelKey];
  await db
    .prepare("INSERT INTO games (id, level, answer, max_tries) VALUES (?, ?, ?, ?)")
    .bind(id, levelKey, pickAnswer(), maxTries)
    .run();
  return id;
}

/**
 * 추측을 한 번 기록하고 결과를 돌려준다. 진행 중인 게임이 아니면 null을 돌려준다.
 * 동시에 여러 번 요청해도 기회를 더 쓸 수 없도록, 확인과 기록을 SQL 한 문장으로 한다.
 */
export async function makeGuess(db, id, guess) {
  const game = await db
    .prepare(
      `UPDATE games
       SET tries = tries + 1,
           status = CASE
             WHEN answer = ?1 THEN 'won'
             WHEN tries + 1 = max_tries THEN 'lost'
             ELSE 'playing'
           END
       WHERE id = ?2 AND status = 'playing'
       RETURNING answer, tries, max_tries, status`,
    )
    .bind(guess, id)
    .first();
  if (!game) return null;

  const result = {
    status: game.status,
    tries: game.tries,
    triesLeft: game.max_tries - game.tries,
  };
  if (game.status !== "won") result.hint = guess < game.answer ? "bigger" : "smaller";
  // 정답은 게임이 끝난 뒤에만 알려준다.
  if (game.status === "lost") result.answer = game.answer;
  return result;
}
