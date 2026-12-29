import { applyD1Migrations } from "cloudflare:test";
import { env, exports } from "cloudflare:workers";
import { beforeAll } from "vitest";

// 테스트용 데이터베이스는 따로 만들어지므로 실제 게임 기록과 섞이지 않는다.
beforeAll(() => applyD1Migrations(env.DB, env.TEST_MIGRATIONS));

let visitor = 0;

/** 서버에 요청한다. ip를 정하지 않으면 매번 다른 사람이 보낸 것으로 한다. */
export async function call(path, body, ip = `test-${visitor++}`) {
  const response = await exports.default.fetch(`http://game.test${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { "CF-Connecting-IP": ip },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, data: await response.json() };
}

/** 정답이 50인 게임을 시작하고 게임 번호를 돌려준다. */
export async function start(level) {
  const { data } = await call("/api/games", { level });
  await env.DB.prepare("UPDATE games SET answer = 50 WHERE id = ?").bind(data.id).run();
  return data.id;
}

/** 정답이 50인 게임을 tries번 만에 이기고 게임 번호를 돌려준다. */
export async function win(level, tries) {
  const id = await start(level);
  for (let i = 1; i < tries; i++) await guess(id, "1");
  await guess(id, "50");
  return id;
}

export const guess = (id, text) => call(`/api/games/${id}/guesses`, { guess: text });
export const register = (id, nickname, extra) =>
  call(`/api/games/${id}/score`, { nickname, ...extra });
export const scores = async (level) => (await call(`/api/scores?level=${level}`)).data;
