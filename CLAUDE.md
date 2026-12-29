# 숫자 맞추기 게임

터미널 게임(파이썬)과 웹 게임(Cloudflare, https://guess.noh.work) 두 가지가 있다.

## 실행 방법
```
python3 guess_game.py        # 터미널 게임
cd web && npm run dev        # 웹 게임: http://localhost:8787
```

## 테스트 방법
```
python3 -m unittest          # 터미널 게임
cd web && npm test           # 웹 게임 (처음에는 npm ci 먼저)
```
- 훅은 터미널 게임만 테스트한다. `web`을 고치면 `npm test`를 직접 실행한다.
- PR을 올리면 GitHub Actions가 둘 다 테스트한다.

## web 폴더
- `public/`: 화면
- `src/`: 서버 코드. 정답과 점수는 서버에서만 정한다.
- `migrations/`: 데이터베이스 변경. 이미 적용한 파일은 고치지 말고 새 번호로 추가한다.
- `test/`: 웹 테스트

## 웹 게임 배포
PR을 합쳐도 자동으로 배포되지 않는다. **배포 전에는 무엇이 바뀌는지 보여주고 꼭 사용자의 확인을 받는다.**

최신 `main`의 `web` 폴더에서 차례로 실행한다.
1. `npm test`
2. 새 마이그레이션이 있으면 `npx wrangler d1 migrations apply DB --remote`
3. `npx wrangler deploy`

배포한 뒤 실제 주소는 보기만 한다. 게임을 하면 모든 사람의 합계에 섞인다.

## 규칙
- 설명은 초보자도 알 수 있는 쉬운 한국어로 한다.
- 코드를 고치면 꼭 테스트한다.
- 게임 화면 문구는 존댓말로 쓴다.
- `guess_records.json`은 사용자의 실제 최고 기록이니 건드리지 않는다.
