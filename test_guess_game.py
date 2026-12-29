"""숫자 맞추기 게임 자동 테스트. 실행 방법: python3 -m unittest"""

import io
import json
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from unittest.mock import patch

import guess_game

LAST_CHANCE = "마지막 기회예요!"


def run_game(function, *args, inputs, answer=50):
    """정답을 고정하고 inputs를 차례로 입력한다. (돌려준 값, 화면 문구)를 돌려준다."""
    screen = io.StringIO()
    with (
        patch("builtins.input", side_effect=inputs),
        patch("random.randint", return_value=answer),
        redirect_stdout(screen),
    ):
        result = function(*args)
    return result, screen.getvalue()


class HintTest(unittest.TestCase):
    def test_정답보다_작으면_더_큰_숫자라고_알려준다(self):
        self.assertEqual(guess_game.check(49, 50), "더 큰 숫자예요!")

    def test_정답보다_크면_더_작은_숫자라고_알려준다(self):
        self.assertEqual(guess_game.check(51, 50), "더 작은 숫자예요!")

    def test_같으면_정답이라고_알려준다(self):
        self.assertEqual(guess_game.check(50, 50), "정답!")


class PlayTest(unittest.TestCase):
    def test_맞히면_시도_횟수를_알려준다(self):
        tries, screen = run_game(guess_game.play, 5, inputs=["30", "70", "50"])
        self.assertEqual(tries, 3)
        self.assertIn("축하합니다! 3번 만에 맞혔어요!", screen)

    def test_기회를_다_쓰면_정답을_알려준다(self):
        tries, screen = run_game(guess_game.play, 3, inputs=["1", "2", "3"])
        self.assertIsNone(tries)
        self.assertIn("정답은 50입니다.", screen)
        self.assertNotIn("축하합니다!", screen)

    def test_잘못_입력해도_기회가_줄지_않는다(self):
        wrong_inputs = ["abc", "", "3.5", "0", "101", "-5"]
        tries, screen = run_game(guess_game.play, 5, inputs=wrong_inputs + ["50"])
        self.assertEqual(tries, 1)
        self.assertEqual(screen.count("소수점 없는 숫자로 입력해 주세요."), 3)
        self.assertEqual(screen.count("1부터 100 사이로 입력해 주세요."), 3)

    def test_1과_100은_입력할_수_있다(self):
        tries, _ = run_game(guess_game.play, 5, inputs=["1", "100", "50"])
        self.assertEqual(tries, 3)

    def test_기회가_1번_남으면_한_번만_알려준다(self):
        _, screen = run_game(guess_game.play, 3, inputs=["1", "2", "abc", "50"])
        self.assertEqual(screen.count(LAST_CHANCE), 1)

    def test_기회가_2번_남았을_때는_알리지_않는다(self):
        _, screen = run_game(guess_game.play, 3, inputs=["1", "50"])
        self.assertNotIn(LAST_CHANCE, screen)


class RecordTest(unittest.TestCase):
    def setUp(self):
        # 진짜 최고 기록을 건드리지 않도록 임시 폴더의 파일을 쓴다.
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.file = Path(folder.name) / "guess_records.json"
        change_file = patch.object(guess_game, "RECORDS_FILE", self.file)
        change_file.start()
        self.addCleanup(change_file.stop)

    def play_easy(self, *guesses):
        """쉬움 난이도로 한 판을 하고 끝낸다. 화면 문구를 돌려준다."""
        _, screen = run_game(guess_game.main, inputs=["1", *guesses, "n"])
        return screen

    def saved_records(self):
        return json.loads(self.file.read_text(encoding="utf-8"))

    def test_처음_맞히면_기록을_저장한다(self):
        screen = self.play_easy("30", "50")
        self.assertIn("쉬움 최고 기록!", screen)
        self.assertEqual(self.saved_records(), {"쉬움": 2})

    def test_더_적은_횟수로_맞히면_기록을_바꾼다(self):
        guess_game.save_records({"쉬움": 3, "보통": 4})
        self.play_easy("50")
        self.assertEqual(self.saved_records(), {"쉬움": 1, "보통": 4})

    def test_기록이_더_좋지_않으면_그대로_둔다(self):
        for guesses in (["30", "50"], ["30", "70", "50"]):
            with self.subTest(횟수=len(guesses)):
                guess_game.save_records({"쉬움": 2})
                screen = self.play_easy(*guesses)
                self.assertNotIn("쉬움 최고 기록!", screen)
                self.assertEqual(self.saved_records(), {"쉬움": 2})

    def test_실패하면_기록을_저장하지_않는다(self):
        self.play_easy(*["1"] * 10)
        self.assertFalse(self.file.exists())

    def test_기록_파일이_망가져도_게임을_시작한다(self):
        self.file.write_text("망가진 내용", encoding="utf-8")
        screen = self.play_easy("50")
        self.assertIn("빈 기록으로 시작할게요.", screen)
        self.assertEqual(self.saved_records(), {"쉬움": 1})

    def test_마칠_때_몇_판을_이겼는지_알려준다(self):
        win = ["3", "50"]
        lose = ["3", *["1"] * 5]
        inputs = [*win, "y", *lose, "y", *win, "n"]
        _, screen = run_game(guess_game.main, inputs=inputs)
        self.assertEqual(screen.count("이번에"), 1)
        self.assertIn("이번에 3판 중 2판을 이겼어요.\n게임을 마칠게요.", screen)

    def test_한_판도_못_이기면_0판이라고_알려준다(self):
        screen = self.play_easy(*["1"] * 10)
        self.assertIn("이번에 1판 중 0판을 이겼어요.", screen)

    def test_평균_시도_횟수는_이긴_판만_센다(self):
        win_in_1 = ["3", "50"]
        win_in_2 = ["3", "30", "50"]
        lose = ["3", *["1"] * 5]
        inputs = [*win_in_1, "y", *lose, "y", *win_in_2, "n"]
        _, screen = run_game(guess_game.main, inputs=inputs)
        self.assertIn("이긴 판의 평균 시도 횟수는 1.5번이에요.", screen)

    def test_한_판도_못_이기면_평균을_보여주지_않는다(self):
        screen = self.play_easy(*["1"] * 10)
        self.assertNotIn("평균", screen)


if __name__ == "__main__":
    unittest.main()
