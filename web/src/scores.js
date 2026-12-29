import { hasBadWord } from "./badwords.js";

/** 닉네임을 확인한다. { nickname } 또는 { error }를 돌려준다. */
export function parseNickname(text) {
  // 맥에서 나뉘어 입력된 한글(ㅎㅏㄴ)도 한 글자(한)로 합친다.
  const nickname = typeof text === "string" ? text.trim().normalize("NFC") : "";
  if (!/^[가-힣ㄱ-ㅎㅏ-ㅣa-zA-Z0-9]{1,10}$/.test(nickname)) {
    return { error: "닉네임은 한글, 영어, 숫자로 1~10글자까지 입력해 주세요." };
  }
  if (hasBadWord(nickname)) return { error: "사용할 수 없는 닉네임이에요. 다른 닉네임을 입력해 주세요." };
  return { nickname };
}

/**
 * 이긴 게임의 점수를 등록하고 순위를 돌려준다. 등록할 수 없는 게임이면 null을 돌려준다.
 * 난이도와 횟수는 화면에서 받지 않고 games 표에서 가져온다.
 */
export async function addScore(db, gameId, nickname) {
  const score = await db
    .prepare(
      `INSERT INTO scores (game_id, level, nickname, tries)
       SELECT id, level, ?1, tries FROM games WHERE id = ?2 AND status = 'won'
       ON CONFLICT (game_id) DO NOTHING
       RETURNING id, level, tries`,
    )
    .bind(nickname, gameId)
    .first();
  if (!score) return null;

  const { rank } = await db
    .prepare(
      `SELECT COUNT(*) AS rank FROM scores
       WHERE level = ?1 AND (tries < ?2 OR (tries = ?2 AND id <= ?3))`,
    )
    .bind(score.level, score.tries, score.id)
    .first();
  return { rank };
}

/** 난이도별 상위 10명을 돌려준다. */
export async function topScores(db, level) {
  const { results } = await db
    .prepare("SELECT nickname, tries FROM scores WHERE level = ? ORDER BY tries, id LIMIT 10")
    .bind(level)
    .all();
  return results;
}
