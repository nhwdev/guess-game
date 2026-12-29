import { env } from "cloudflare:workers";
import { beforeEach, expect, it } from "vitest";
import { call, guess, register, start, win } from "./helpers.js";

beforeEach(() => env.DB.prepare("UPDATE totals SET played = 0, won = 0").run());

const totals = async () => (await call("/api/totals")).data;

async function lose() {
  const id = await start("hard");
  for (let i = 0; i < 5; i++) await guess(id, "1");
  return id;
}

it("이긴 게임과 진 게임을 세고, 진행 중인 게임은 세지 않는다", async () => {
  expect(await totals()).toEqual({ played: 0, won: 0 });
  await win("easy", 3);
  await win("normal", 1);
  await lose();
  await guess(await start("easy"), "1");
  expect(await totals()).toEqual({ played: 3, won: 2 });
});

it("끝난 게임에 다시 요청해도 두 번 세지 않는다", async () => {
  const won = await win("easy", 1);
  const lost = await lose();
  for (const id of [won, lost]) await guess(id, "50");
  expect(await totals()).toEqual({ played: 2, won: 1 });
});

it("한꺼번에 여러 게임이 끝나도 모두 센다", async () => {
  await Promise.all(Array.from({ length: 12 }, () => win("easy", 1)));
  expect(await totals()).toEqual({ played: 12, won: 12 });
});

it("점수를 지워도 합계는 그대로다", async () => {
  await register(await win("easy", 1), "하나");
  await env.DB.prepare("DELETE FROM scores").run();
  expect(await totals()).toEqual({ played: 1, won: 1 });
});

it("표를 만들 때 이미 끝난 게임부터 센다", async () => {
  await env.DB.batch([
    env.DB.prepare("DROP TRIGGER count_finished_game"),
    env.DB.prepare("DROP TABLE totals"),
    env.DB.prepare("DELETE FROM games"),
  ]);
  await win("easy", 1);
  await lose();
  await start("easy");
  const { queries } = env.TEST_MIGRATIONS.find(({ name }) => name.startsWith("0004"));
  for (const query of queries) await env.DB.prepare(query).run();
  expect(await totals()).toEqual({ played: 2, won: 1 });
});
