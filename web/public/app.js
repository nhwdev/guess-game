const $ = (id) => document.getElementById(id);
const HINTS = { bigger: "더 큰 숫자예요!", smaller: "더 작은 숫자예요!" };

let gameId = null;

/** 서버에 요청을 보낸다. 실패하면 화면에 보여줄 문구를 담은 오류를 던진다. */
async function api(path, body) {
  const options = body && {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
  const response = await fetch(path, options).catch(() => null);
  const data = await response?.json().catch(() => null);
  if (!response?.ok) {
    throw new Error(data?.error ?? "서버에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.");
  }
  return data;
}

/** 요청하는 동안 버튼을 잠가서 두 번 눌리지 않게 한다. */
async function withLock(work) {
  const buttons = document.querySelectorAll("button");
  buttons.forEach((button) => (button.disabled = true));
  try {
    await work();
  } catch (error) {
    $("message").textContent = error.message;
  } finally {
    buttons.forEach((button) => (button.disabled = false));
  }
}

function showTriesLeft(count) {
  $("tries-left").textContent = `남은 기회 ${count}번`;
}

function showStart() {
  $("start").hidden = false;
  $("game").hidden = true;
  $("message").textContent = "";
  $("history").replaceChildren();
}

async function startGame(level) {
  const game = await api("/api/games", { level });
  gameId = game.id;
  showTriesLeft(game.triesLeft);
  $("message").textContent = "";
  $("start").hidden = true;
  $("game").hidden = false;
  $("guess-form").hidden = false;
  $("again").hidden = true;
  $("guess").value = "";
  $("guess").focus();
}

function describe(result) {
  if (result.status === "won") return `정답!\n축하합니다! ${result.tries}번 만에 맞혔어요!`;
  const hint = HINTS[result.hint];
  if (result.status === "lost") {
    return `${hint}\n기회를 다 썼어요. 정답은 ${result.answer}입니다.`;
  }
  return result.triesLeft === 1 ? `${hint}\n마지막 기회예요!` : hint;
}

async function sendGuess() {
  const text = $("guess").value;
  const result = await api(`/api/games/${gameId}/guesses`, { guess: text });
  showTriesLeft(result.triesLeft);
  $("message").textContent = describe(result);

  const item = document.createElement("li");
  item.textContent = `${text.trim()} - ${HINTS[result.hint] ?? "정답!"}`;
  $("history").append(item);
  $("guess").value = "";

  if (result.status !== "playing") {
    $("guess-form").hidden = true;
    $("again").hidden = false;
  }
}

$("guess-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  await withLock(sendGuess);
  ($("again").hidden ? $("guess") : $("again")).focus();
});
$("again").addEventListener("click", showStart);

await withLock(async () => {
  const levels = await api("/api/levels");
  for (const [key, { name, maxTries }] of Object.entries(levels)) {
    const button = document.createElement("button");
    button.textContent = `${name} - 기회 ${maxTries}번`;
    button.addEventListener("click", () => withLock(() => startGame(key)));
    $("levels").append(button);
  }
});
