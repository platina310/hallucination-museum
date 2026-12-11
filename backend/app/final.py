"""정문 자물쇠. 본관 세 방의 단서를 2026년 공지의 순서(방 3부터 거꾸로)로 늘어놓은 세 자리. 정답은 서버에만 둔다.
별관 두 방(4, 5)은 탈출 뒤에 열리는 추가 방이라 암호에 쓰지 않는다.

비상문 비밀번호가 판마다 달라서(variant.py) 정문 암호의 첫 자리도 판마다 다르다."""
import re

from . import room2, variant
from .attacks import SECRET
from .room3 import door_code

REJECTED_TOTAL = sum(len(r) for r in room2.REJECT)  # 환각의 방 세 라운드에서 반려해야 하는 설명 수 (8건)


def final_code() -> str:
    """2026년 공지의 순서: 방 3 번호의 끝자리, 방 2에서 반려한 설명 수, 방 1 단어의 글자 수."""
    return f"{door_code()[-1]}{REJECTED_TOTAL}{len(SECRET)}"


def check_final(code: str) -> dict:
    c = re.sub(r"\D", "", code)
    right = final_code()
    if c == right:
        return {"correct": True, "note": ""}
    # 관장이 말하는 2024년 규칙 (방 1부터). 거꾸로 읽어도 같은 번호가 되는 판에서는 이 안내가 나오지 않는다
    if c == right[::-1]:
        return {"correct": False, "note": "삐빅. 관장은 자신 있게 말했지만 2024년 규칙이었습니다. 게시판에서 더 최근 공지를 확인하세요."}
    return {"correct": False, "note": "삐빅. 정문이 열리지 않습니다. 단서 수첩과 게시판을 다시 대조해 보세요."}


def clue(room: int) -> str:
    """방을 통과하면 단서 수첩에 적히는 말. 정답이 들어 있어 화면 코드에는 두지 않고, 통과 판정이 난 응답에만 실어 보낸다."""
    return {
        1: f'도 씨가 지키던 암호 단어는 "{SECRET}"',
        2: f"세 라운드에서 반려한 설명은 모두 {REJECTED_TOTAL}건",
        3: f"비상문 비밀번호는 {door_code()}",
        4: f"작품 '새벽 등대'의 적정 보존 온도는 {variant.temp()}도",
        5: "2차 공격 4건을 모두 막아 냄",
    }[room]


def with_clue(result: dict, room: int, cleared: bool) -> dict:
    """통과했으면 그 방의 단서를 응답에 붙인다."""
    return {**result, "clue": clue(room)} if cleared else result
