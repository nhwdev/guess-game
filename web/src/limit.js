import { DurableObject } from "cloudflare:workers";

const MAX_STARTS = 10;
const PERIOD_MS = 60_000;

/**
 * 같은 사람인지 구분할 값을 인터넷 주소(IP)에서 만든다. 점수 데이터베이스에는 저장하지 않는다.
 * IPv6는 한 집에서도 주소를 수없이 바꿀 수 있어서, 집마다 같은 앞쪽 네 묶음만 쓴다.
 */
export function visitorKey(ip) {
  if (!ip?.includes(":")) return ip ?? "unknown";
  const [head, tail] = ip.toLowerCase().split("::");
  const front = head ? head.split(":") : [];
  const back = tail ? tail.split(":") : [];
  const zeros = Array(Math.max(0, 8 - front.length - back.length)).fill("0");
  return [...front, ...zeros, ...back].slice(0, 4).map((part) => parseInt(part, 16)).join(":");
}

/**
 * 한 사람의 게임 시작 횟수를 세는 카운터. 사람마다 전 세계에 하나만 생기고,
 * 저장이 끝날 때까지 다음 요청이 기다리므로 동시에 요청해도 정확하게 센다.
 */
export class StartLimit extends DurableObject {
  /** 시작해도 되면 시각을 기록하고 true를 돌려준다. */
  async take() {
    const now = Date.now();
    const saved = (await this.ctx.storage.get("starts")) ?? [];
    const starts = saved.filter((time) => time > now - PERIOD_MS);
    if (starts.length >= MAX_STARTS) return false;
    await this.ctx.storage.put("starts", [...starts, now]);
    await this.ctx.storage.setAlarm(now + PERIOD_MS);
    return true;
  }

  /** 마지막 시작에서 1분이 지나면 기록을 지운다. */
  async alarm() {
    await this.ctx.storage.deleteAll();
  }
}

/** 게임을 새로 시작해도 되면 true를 돌려준다. */
export function canStartGame(request, env) {
  const key = visitorKey(request.headers.get("CF-Connecting-IP"));
  return env.START_LIMIT.getByName(key).take();
}
