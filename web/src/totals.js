/** 모든 사람이 끝까지 한 판 수와 이긴 판 수를 돌려준다. 게임이 끝날 때 데이터베이스가 더한다. */
export function getTotals(db) {
  return db.prepare("SELECT played, won FROM totals").first();
}
