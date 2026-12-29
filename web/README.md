# 숫자 맞추기 웹 게임

아래 명령어는 모두 `web` 폴더에서 입력해요.

## 실행과 테스트

```
npm install
npm run dev
npm test
```

실행한 뒤 브라우저에서 http://localhost:8787 을 열어요.

## 이상한 점수 지우기

**1. 최근 점수 20개를 보고 지울 점수의 `id`를 찾아요.**

```
npx wrangler d1 execute DB --local --command "SELECT id, level, nickname, tries, created_at FROM scores ORDER BY id DESC LIMIT 20"
```

**2. `id`를 넣어서 지워요.** 아래는 3번을 지우는 예시예요.

```
npx wrangler d1 execute DB --local --command "DELETE FROM scores WHERE id = 3"
```

- 지운 점수는 되돌리기 어려우니 `id`를 꼭 확인해요.
- `WHERE id = 숫자`를 빼면 **모든 점수가 지워져요.**
- `--local`은 내 컴퓨터의 점수예요. 인터넷에 공개한 뒤 실제 점수를 다룰 때는 `--remote`로 바꿔요.

## 안전장치 바꾸기

- 게임 시작 제한: `wrangler.jsonc`의 `ratelimits`
- 막을 닉네임: `src/badwords.js`
