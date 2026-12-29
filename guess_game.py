import json
import random
from pathlib import Path

# 메뉴 번호: (난이도 이름, 기회 수)
LEVELS = {
    "1": ("쉬움", 10),
    "2": ("보통", 7),
    "3": ("어려움", 5),
}

# 기록 파일은 이 파이썬 파일 바로 옆에 저장한다.
RECORDS_FILE = Path(__file__).with_name("guess_records.json")


def load_records():
    """저장된 최고 기록을 읽는다. 예: {"쉬움": 4, "보통": 6}"""
    try:
        records = json.loads(RECORDS_FILE.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return {}
    except ValueError:
        records = None

    if not isinstance(records, dict) or not all(
        type(tries) is int for tries in records.values()
    ):
        print("기록 파일을 읽을 수 없어서 빈 기록으로 시작할게요.")
        return {}
    return records


def save_records(records):
    """최고 기록을 파일에 저장한다."""
    text = json.dumps(records, ensure_ascii=False)
    RECORDS_FILE.write_text(text, encoding="utf-8")


def choose_level(records):
    """난이도를 고르게 하고, 이름과 기회 수를 돌려준다."""
    print("\n난이도를 골라주세요.")
    for number, (name, max_tries) in LEVELS.items():
        best = f"{records[name]}번" if name in records else "기록 없음"
        print(f"{number}) {name} - 기회 {max_tries}번 (최고 기록: {best})")

    while True:
        text = input("번호 입력: ").strip()
        if text in LEVELS:
            return LEVELS[text]
        print("1, 2, 3 중에서 입력해 주세요.")


def check(guess, answer):
    """추측한 숫자를 정답과 비교해서 힌트를 돌려준다."""
    if guess < answer:
        return "더 큰 숫자예요!"
    if guess > answer:
        return "더 작은 숫자예요!"
    return "정답!"


def play(max_tries):
    """게임 한 판을 진행한다. 맞히면 시도 횟수, 실패하면 None을 돌려준다."""
    answer = random.randint(1, 100)
    tries = 0
    print(f"1부터 100 사이의 숫자를 맞혀보세요! 기회는 {max_tries}번이에요.")

    while tries < max_tries:
        text = input(f"숫자 입력 (남은 기회 {max_tries - tries}번): ")

        try:
            guess = int(text)
        except ValueError:
            print("소수점 없는 숫자로 입력해 주세요.")
            continue

        if guess < 1 or guess > 100:
            print("1부터 100 사이로 입력해 주세요.")
            continue

        tries += 1
        result = check(guess, answer)
        print(result)

        if result == "정답!":
            print(f"축하합니다! {tries}번 만에 맞혔어요!")
            return tries

        if max_tries - tries == 1:
            print("마지막 기회예요!")

    print(f"기회를 다 썼어요. 정답은 {answer}입니다.")
    return None


def ask_again():
    """다시 할지 물어보고, 다시 하면 True를 돌려준다."""
    while True:
        text = input("다시 할까요? (y/n): ").strip().lower()
        if text == "y":
            return True
        if text == "n":
            return False
        print("y 또는 n으로 입력해 주세요.")


def main():
    records = load_records()
    played = 0
    won = 0
    won_tries = 0

    while True:
        name, max_tries = choose_level(records)
        tries = play(max_tries)
        played += 1
        if tries is not None:
            won += 1
            won_tries += tries

        if tries is not None and (name not in records or tries < records[name]):
            records[name] = tries
            save_records(records)
            print(f"{name} 최고 기록!")

        if not ask_again():
            if won > 0:
                average = won_tries / won
                print(f"이긴 판의 평균 시도 횟수는 {average:.1f}번이에요.")
            print(f"이번에 {played}판 중 {won}판을 이겼어요.")
            print("게임을 마칠게요. 안녕히 가세요!")
            break


if __name__ == "__main__":
    try:
        main()
    except (KeyboardInterrupt, EOFError):
        print("\n게임을 중단했어요. 안녕히 가세요!")
