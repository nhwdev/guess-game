import { applyD1Migrations } from "cloudflare:test";
import { env, exports } from "cloudflare:workers";
import { beforeAll, describe, expect, it } from "vitest";

// 테스트용 데이터베이스는 따로 만들어지므로 실제 게임 기록과 섞이지 않는다.
beforeAll(() => applyD1Migrations(env.DB, env.TEST_MIGRATIONS));

async function call(path, body) {
  const options = body !== undefined && { method: "POST", body: JSON.stringify(body) };
  const response = await exports.default.fetch(`http://game.test${path}`, options || {});
  return { status: response.status, data: await response.json() };
}

/** 정답이 50인 게임을 시작한다. */
async function start(level) {
  const { data } = await call("/api/games", { level });
  await env.DB.prepare("UPDATE games SET answer = 50 WHERE id = ?").bind(data.id).run();
  return data.id;
}

const guess = (id, text) => call(`/api/games/${id}/guesses`, { guess: text });

describe("게임 시작", () => {
  it("난이도와 기회 수가 파이썬 게임과 같다", async () => {
    const { data } = await call("/api/levels");
    expect(Object.values(data)).toEqual([
      { name: "쉬움", maxTries: 10 },
      { name: "보통", maxTries: 7 },
      { name: "어려움", maxTries: 5 },
    ]);
  });

  it("시작할 때 정답을 보내지 않는다", async () => {
    const { status, data } = await call("/api/games", { level: "hard" });
    expect(status).toBe(201);
    expect(data).toEqual({ id: expect.any(String), triesLeft: 5 });
  });

  it.each([{ level: "없는 난이도" }, { level: "toString" }, { level: ["easy"] }, {}, null])(
    "잘못된 난이도 %j는 거절한다",
    async (body) => {
      expect((await call("/api/games", body)).status).toBe(400);
    },
  );
});

describe("숫자 맞히기", () => {
  it("힌트를 주고, 정답은 알려주지 않는다", async () => {
    const id = await start("easy");
    expect((await guess(id, "49")).data).toEqual({
      status: "playing", tries: 1, triesLeft: 9, hint: "bigger",
    });
    expect((await guess(id, "51")).data).toEqual({
      status: "playing", tries: 2, triesLeft: 8, hint: "smaller",
    });
  });

  it("맞히면 시도 횟수를 알려주고 게임을 끝낸다", async () => {
    const id = await start("easy");
    await guess(id, "1");
    expect((await guess(id, " 50 ")).data).toEqual({ status: "won", tries: 2, triesLeft: 8 });
    expect((await guess(id, "50")).status).toBe(404);
  });

  it.each([["easy", 10], ["normal", 7], ["hard", 5]])(
    "%s는 %i번 틀리면 끝나고 정답을 알려준다",
    async (level, maxTries) => {
      const id = await start(level);
      for (let i = 1; i < maxTries; i++) {
        expect((await guess(id, "1")).data.status).toBe("playing");
      }
      expect((await guess(id, "1")).data).toEqual({
        status: "lost", tries: maxTries, triesLeft: 0, hint: "bigger", answer: 50,
      });
      expect((await guess(id, "50")).status).toBe(404);
    },
  );

  it("마지막 기회에도 맞힐 수 있다", async () => {
    const id = await start("hard");
    for (let i = 0; i < 4; i++) await guess(id, "100");
    expect((await guess(id, "50")).data).toEqual({ status: "won", tries: 5, triesLeft: 0 });
  });

  it("잘못 입력하면 이유를 알려주고 기회는 줄지 않는다", async () => {
    const id = await start("hard");
    for (const text of ["abc", "", "3.5", "1e1", 50, null]) {
      const { status, data } = await guess(id, text);
      expect(status).toBe(400);
      expect(data.error).toBe("소수점 없는 숫자로 입력해 주세요.");
    }
    for (const text of ["0", "101", "-5"]) {
      const { status, data } = await guess(id, text);
      expect(status).toBe(400);
      expect(data.error).toBe("1부터 100 사이로 입력해 주세요.");
    }
    expect((await guess(id, "1")).data.triesLeft).toBe(4);
  });

  it("한꺼번에 여러 번 보내도 기회를 넘길 수 없다", async () => {
    const id = await start("hard");
    const results = await Promise.all(Array.from({ length: 20 }, () => guess(id, "1")));
    expect(results.filter(({ status }) => status === 200)).toHaveLength(5);
  });

  it("없는 게임과 없는 주소는 404로 알려준다", async () => {
    expect((await guess(crypto.randomUUID(), "50")).status).toBe(404);
    expect((await call("/api/없는주소")).status).toBe(404);
  });
});
