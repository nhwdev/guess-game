/**
 * 같은 사람인지 구분할 값을 인터넷 주소(IP)에서 만든다. 데이터베이스에는 저장하지 않는다.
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

/** 게임을 새로 시작해도 되면 true를 돌려준다. 제한 횟수는 wrangler.jsonc에 있다. */
export async function canStartGame(request, env) {
  const key = visitorKey(request.headers.get("CF-Connecting-IP"));
  const { success } = await env.START_LIMIT.limit({ key });
  return success;
}
