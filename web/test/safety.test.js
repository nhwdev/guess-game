import { runDurableObjectAlarm, runInDurableObject } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { hasBadWord } from "../src/badwords.js";
import { visitorKey } from "../src/limit.js";
import { call, guess, register, scores, win } from "./helpers.js";

describe("게임 시작 제한", () => {
  const begin = (ip) => call("/api/games", { level: "easy" }, ip);

  it("같은 주소에서는 1분에 10판까지만 시작할 수 있고, 다른 사람은 괜찮다", async () => {
    let last;
    for (let i = 0; i < 10; i++) {
      last = await begin("203.0.113.1");
      expect(last.status).toBe(201);
    }
    const blocked = await begin("203.0.113.1");
    expect(blocked.status).toBe(429);
    expect(blocked.data.error).toContain("1분 뒤에");
    expect((await begin("203.0.113.2")).status).toBe(201);
    // 이미 시작한 게임은 계속할 수 있다.
    expect((await guess(last.data.id, "1")).status).toBe(200);
  });

  it("한꺼번에 40번 시작해도 정확히 10판만 시작된다", async () => {
    const results = await Promise.all(Array.from({ length: 40 }, () => begin("203.0.113.3")));
    expect(results.filter(({ status }) => status === 201)).toHaveLength(10);
  });

  it("1분이 지난 시작은 세지 않는다", async () => {
    const counter = env.START_LIMIT.getByName("203.0.113.4");
    const now = Date.now();
    const old = Array(4).fill(now - 61_000);
    const recent = Array(6).fill(now - 30_000);
    await runInDurableObject(counter, (_, state) => state.storage.put("starts", [...old, ...recent]));
    const results = [];
    for (let i = 0; i < 5; i++) results.push((await begin("203.0.113.4")).status);
    expect(results).toEqual([201, 201, 201, 201, 429]);
  });

  it("시간이 지나면 기록을 지운다", async () => {
    await begin("203.0.113.5");
    const counter = env.START_LIMIT.getByName("203.0.113.5");
    expect(await runDurableObjectAlarm(counter)).toBe(true);
    const left = await runInDurableObject(counter, (_, state) => state.storage.get("starts"));
    expect(left).toBeUndefined();
  });

  it("IPv6는 같은 집의 주소를 한 사람으로 본다", () => {
    const home = visitorKey("2001:db8:1:2:aaaa:bbbb:cccc:dddd");
    expect(visitorKey("2001:DB8:1:2::1")).toBe(home);
    expect(visitorKey("2001:0db8:0001:0002::9")).toBe(home);
    expect(visitorKey("2001:db8:1:3::1")).not.toBe(home);
    expect(visitorKey("2001:db8::1")).toBe(visitorKey("2001:db8:0:0:5::1"));
    expect(visitorKey("203.0.113.1")).toBe("203.0.113.1");
  });
});

describe("욕설 닉네임", () => {
  it.each(["시발", "시1발", "나는병신", "ㅅㅂ", "FuCk", "sh1it"])("%s은(는) 막는다", (nickname) => {
    expect(hasBadWord(nickname)).toBe(true);
  });

  it.each(["숫자왕", "새끼고양이", "신발", "시작", "class1", "ㅋㅋㅋ", "777"])(
    "%s은(는) 쓸 수 있다",
    (nickname) => {
      expect(hasBadWord(nickname)).toBe(false);
    },
  );

  it("막힌 뒤에 다른 닉네임으로 등록할 수 있다", async () => {
    const id = await win("easy", 2);
    expect((await register(id, "시1발")).status).toBe(400);
    expect((await register(id, "숫자왕")).status).toBe(201);
  });
});

it("점수를 지우면 점수판에서 사라지고, 같은 게임으로 다시 등록할 수 없다", async () => {
  const bad = await win("hard", 1);
  await register(bad, "지울사람");
  await register(await win("hard", 2), "남을사람");
  await env.DB.prepare("DELETE FROM scores WHERE nickname = '지울사람'").run();
  expect(await scores("hard")).toEqual([{ nickname: "남을사람", tries: 2 }]);
  expect((await register(bad, "지울사람")).status).toBe(409);
});
