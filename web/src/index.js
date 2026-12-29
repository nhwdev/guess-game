import { LEVELS, createGame, makeGuess, parseGuess } from "./game.js";
import { canStartGame } from "./limit.js";
import { addScore, parseNickname, topScores } from "./scores.js";
import { getTotals } from "./totals.js";

export { StartLimit } from "./limit.js";

const isLevel = (level) => typeof level === "string" && Object.hasOwn(LEVELS, level);
const fail = (status, error) => Response.json({ error }, { status });

/** 요청에 담긴 JSON 객체를 읽는다. 읽을 수 없으면 빈 객체를 돌려준다. */
async function readBody(request) {
  const body = await request.json().catch(() => null);
  return body ?? {};
}

export default {
  async fetch(request, env) {
    const { pathname, searchParams } = new URL(request.url);
    const route = `${request.method} ${pathname}`;

    if (route === "GET /api/levels") {
      return Response.json(LEVELS);
    }

    if (route === "POST /api/games") {
      const { level } = await readBody(request);
      if (!isLevel(level)) return fail(400, "난이도를 골라주세요.");
      if (!(await canStartGame(request, env))) {
        return fail(429, "게임을 너무 자주 시작했어요. 1분 뒤에 다시 시도해 주세요.");
      }
      const id = await createGame(env.DB, level);
      return Response.json({ id, triesLeft: LEVELS[level].maxTries }, { status: 201 });
    }

    const guessRoute = route.match(/^POST \/api\/games\/([0-9a-f-]{36})\/guesses$/);
    if (guessRoute) {
      const { guess, error } = parseGuess((await readBody(request)).guess);
      if (error) return fail(400, error);
      const result = await makeGuess(env.DB, guessRoute[1], guess);
      return result
        ? Response.json(result)
        : fail(404, "진행 중인 게임이 아니에요. 새 게임을 시작해 주세요.");
    }

    const scoreRoute = route.match(/^POST \/api\/games\/([0-9a-f-]{36})\/score$/);
    if (scoreRoute) {
      const { nickname, error } = parseNickname((await readBody(request)).nickname);
      if (error) return fail(400, error);
      const result = await addScore(env.DB, scoreRoute[1], nickname);
      return result
        ? Response.json(result, { status: 201 })
        : fail(409, "점수를 등록할 수 없는 게임이거나 이미 등록했어요.");
    }

    if (route === "GET /api/scores") {
      const level = searchParams.get("level");
      if (!isLevel(level)) return fail(400, "난이도를 골라주세요.");
      return Response.json(await topScores(env.DB, level));
    }

    if (route === "GET /api/totals") {
      return Response.json(await getTotals(env.DB));
    }

    return fail(404, "찾을 수 없는 주소예요.");
  },
};
