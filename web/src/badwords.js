// 닉네임에 쓸 수 없는 말. 추가하려면 따옴표로 감싸서 한 줄 더 적는다.
// "새끼고양이"처럼 평범한 말까지 막지 않도록, 뜻이 분명한 말만 넣는다.
const BAD_WORDS = [
  "시발", "씨발", "씨팔", "시팔", "쓰발", "ㅅㅂ", "ㅆㅂ",
  "병신", "븅신", "ㅂㅅ", "ㅄ",
  "지랄", "ㅈㄹ", "좆", "존나", "ㅈㄴ",
  "개새끼", "개새기", "개색기", "미친놈", "미친년", "쌍놈", "쌍년",
  "느금마", "니애미", "니미럴", "엠창",
  "섹스", "창녀", "강간",
  "fuck", "shit", "bitch", "cunt", "nigger", "faggot",
];

/** 욕설이 들어 있으면 true를 돌려준다. "시1발"처럼 사이에 숫자를 넣은 것도 찾는다. */
export function hasBadWord(nickname) {
  const letters = nickname.toLowerCase().replace(/[0-9]/g, "");
  return BAD_WORDS.some((word) => letters.includes(word));
}
