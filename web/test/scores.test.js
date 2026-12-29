import { applyD1Migrations } from "cloudflare:test";
import { env, exports } from "cloudflare:workers";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";

beforeAll(() => applyD1Migrations(env.DB, env.TEST_MIGRATIONS));
beforeEach(() => env.DB.prepare("DELETE FROM scores").run());

async function call(path, body) {
  const options = body !== undefined && { method: "POST", body: JSON.stringify(body) };
  const response = await exports.default.fetch(`http://game.test${path}`, options || {});
  return { status: response.status, data: await response.json() };
}

/** 정답이 50인 게임을 시작해서 guesses를 차례로 입력한다. 게임 번호를 돌려준다. */
async function play(level, guesses) {
  const { data } = await call("/api/games", { level });
  await env.DB.prepare("UPDATE games SET answer = 50 WHERE id = ?").bind(data.id).run();
  for (const guess of guesses) await call(`/api/games/${data.id}/guesses`, { guess });
  return data.id;
}

const win = (level, tries) => play(level, [...Array(tries - 1).fill("1"), "50"]);
const register = (id, nickname, extra) => call(`/api/games/${id}/score`, { nickname, ...extra });
const scores = async (level) => (await call(`/api/scores?level=${level}`)).data;

describe("점수 등록", () => {
  it("이긴 게임의 점수를 등록하고 순위를 알려준다", async () => {
    expect(await register(await win("easy", 3), "하나")).toEqual({ status: 201, data: { rank: 1 } });
    expect((await register(await win("easy", 2), "둘")).data.rank).toBe(1);
    expect((await register(await win("easy", 3), "셋")).data.rank).toBe(3);
  });

  it("화면에서 보낸 횟수와 난이도는 무시한다", async () => {
    await register(await win("easy", 4), "조작", { tries: 1, level: "hard" });
    expect(await scores("easy")).toEqual([{ nickname: "조작", tries: 4 }]);
    expect(await scores("hard")).toEqual([]);
  });

  it("진행 중이거나 진 게임, 없는 게임은 등록할 수 없다", async () => {
    const ids = [await play("hard", ["1"]), await play("hard", Array(5).fill("1")), crypto.randomUUID()];
    for (const id of ids) expect((await register(id, "하나")).status).toBe(409);
    expect(await scores("hard")).toEqual([]);
  });

  it("한꺼번에 보내도 한 판에 한 번만 등록된다", async () => {
    const id = await win("easy", 1);
    const results = await Promise.all(Array.from({ length: 10 }, () => register(id, "하나")));
    expect(results.filter(({ status }) => status === 201)).toHaveLength(1);
    expect(await scores("easy")).toHaveLength(1);
  });

  it("잘못된 닉네임은 거절하고, 고쳐서 다시 등록할 수 있다", async () => {
    const id = await win("easy", 1);
    for (const nickname of ["", "   ", "열글자를넘는닉네임이에요", "<b>안녕</b>", "a b", 1, null]) {
      expect((await register(id, nickname)).status).toBe(400);
    }
    expect((await register(id, " 가나다라마바사아자1 ")).status).toBe(201);
    expect((await scores("easy"))[0].nickname).toBe("가나다라마바사아자1");
  });

  it("맥에서 나뉘어 입력된 한글도 합쳐서 저장한다", async () => {
    await register(await win("easy", 1), "한글".normalize("NFD"));
    expect((await scores("easy"))[0].nickname).toBe("한글");
  });
});

describe("점수판", () => {
  it("적은 횟수가 위, 같으면 먼저 등록한 사람이 위에 나온다", async () => {
    await register(await win("easy", 3), "셋");
    await register(await win("easy", 2), "먼저");
    await register(await win("easy", 2), "나중");
    expect((await scores("easy")).map(({ nickname }) => nickname)).toEqual(["먼저", "나중", "셋"]);
  });

  it("난이도마다 따로, 10명까지만 보여준다", async () => {
    for (let i = 1; i <= 11; i++) await register(await win("normal", 2), `사람${i}`);
    await register(await win("hard", 1), "어려움");
    const normal = await scores("normal");
    expect(normal).toHaveLength(10);
    expect(normal.at(-1).nickname).toBe("사람10");
    expect(await scores("hard")).toEqual([{ nickname: "어려움", tries: 1 }]);
  });

  it("없는 난이도는 거절한다", async () => {
    expect((await call("/api/scores")).status).toBe(400);
    expect((await call("/api/scores?level=toString")).status).toBe(400);
  });
});
