const $ = (id) => document.getElementById(id);
const HINTS = {
  bigger: { text: "더 큰 숫자예요!", cat: "higher", icon: "up" },
  smaller: { text: "더 작은 숫자예요!", cat: "lower", icon: "down" },
};
const CORRECT = { text: "정답!", cat: "win", icon: "star" };
const WELCOME = "안녕하세요, 별냥이예요!\n난이도를 골라주세요.";

let gameId = null;
let gameLevel = null;
let maxTries = 0;
let pose = "idle";

function icon(name, alt = "") {
  const image = document.createElement("img");
  image.src = `/img/icons/${name}.webp`;
  image.alt = alt;
  return image;
}

function showCat(name) {
  $("cat").src = `/img/cat/${name}.webp`;
}

/** 별냥이가 표정을 바꾸고 말한다. */
function say(newPose, text) {
  pose = newPose;
  showCat(pose);
  $("message").textContent = text;
}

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
    say("thinking", error.message);
  } finally {
    buttons.forEach((button) => (button.disabled = false));
  }
}

function showTriesLeft(count) {
  $("tries-left").textContent = `남은 기회 ${count}번`;
  $("hearts").replaceChildren(
    ...Array.from({ length: maxTries }, (_, i) => icon(i < count ? "heart" : "heart-empty")),
  );
}

function showStart() {
  $("start").hidden = false;
  $("game").hidden = true;
  $("score-form").hidden = true;
  say("idle", WELCOME);
  $("history").replaceChildren();
}

async function startGame(level) {
  const game = await api("/api/games", { level });
  gameId = game.id;
  gameLevel = level;
  maxTries = game.triesLeft;
  showTriesLeft(maxTries);
  say("idle", "1부터 100 사이의 숫자를 맞혀보세요!");
  $("start").hidden = true;
  $("game").hidden = false;
  $("guess-form").hidden = false;
  $("again").hidden = true;
  $("guess").value = "";
  $("guess").focus();
}

function describe(result) {
  if (result.status === "won") return `정답!\n축하합니다! ${result.tries}번 만에 맞혔어요!`;
  const hint = HINTS[result.hint].text;
  if (result.status === "lost") {
    return `${hint}\n기회를 다 썼어요. 정답은 ${result.answer}입니다.`;
  }
  return result.triesLeft === 1 ? `${hint}\n마지막 기회예요!` : hint;
}

async function sendGuess() {
  const text = $("guess").value;
  const result = await api(`/api/games/${gameId}/guesses`, { guess: text });
  showTriesLeft(result.triesLeft);
  const { text: hintText, cat, icon: hintIcon } = HINTS[result.hint] ?? CORRECT;
  say(result.status === "lost" ? "lose" : cat, describe(result));

  const item = document.createElement("li");
  item.append(text.trim(), icon(hintIcon, hintText));
  $("history").append(item);
  $("guess").value = "";

  if (result.status !== "playing") {
    $("guess-form").hidden = true;
    $("again").hidden = false;
    $("score-form").hidden = result.status !== "won";
    await showTotals();
  }
}

/** 모든 사람의 합계를 보여준다. 게임에는 꼭 필요하지 않으므로 불러오지 못하면 숨긴다. */
async function showTotals() {
  const totals = await api("/api/totals").catch(() => null);
  $("totals").hidden = !totals?.played;
  if (totals) $("totals").textContent = `모두 ${totals.played}판 중 ${totals.won}판을 이겼어요!`;
}

async function showScores(level) {
  const scores = await api(`/api/scores?level=${level}`);
  for (const button of $("score-levels").children) {
    button.setAttribute("aria-pressed", button.dataset.level === level);
  }
  $("scores").replaceChildren(
    ...scores.map(({ nickname, tries }, i) => {
      const item = document.createElement("li");
      const count = document.createElement("strong");
      count.textContent = `${tries}번`;
      item.append(`${i + 1}. ${nickname}`, count);
      if (i === 0) item.prepend(icon("crown"));
      return item;
    }),
  );
  $("no-scores").hidden = scores.length > 0;
}

async function sendScore() {
  const { rank } = await api(`/api/games/${gameId}/score`, { nickname: $("nickname").value });
  $("score-form").hidden = true;
  say("win", `점수를 등록했어요! 지금 ${rank}위예요.`);
  await showScores(gameLevel);
}

$("guess-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  await withLock(sendGuess);
  const next = !$("score-form").hidden ? "nickname" : !$("again").hidden ? "again" : "guess";
  $(next).focus();
});
$("score-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  await withLock(sendScore);
  $($("score-form").hidden ? "again" : "nickname").focus();
});
$("again").addEventListener("click", showStart);
$("guess").addEventListener("input", () => showCat($("guess").value ? "thinking" : pose));

// 표정이 바뀔 때 깜빡이지 않도록 그림을 미리 받아둔다.
for (const name of ["thinking", "higher", "lower", "win", "lose"]) {
  new Image().src = `/img/cat/${name}.webp`;
}

await withLock(async () => {
  const levels = await api("/api/levels");
  for (const [key, level] of Object.entries(levels)) {
    const button = document.createElement("button");
    const chances = document.createElement("small");
    chances.textContent = `기회 ${level.maxTries}번`;
    button.append(icon(key), level.name, chances);
    button.addEventListener("click", () => withLock(() => startGame(key)));
    $("levels").append(button);

    const scoreButton = document.createElement("button");
    scoreButton.append(icon(key), level.name);
    scoreButton.dataset.level = key;
    scoreButton.addEventListener("click", () => withLock(() => showScores(key)));
    $("score-levels").append(scoreButton);
  }
  await showTotals();
  await showScores(Object.keys(levels)[0]);
});
