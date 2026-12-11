"""판마다 바뀌는 자물쇠 번호 세 가지: 경비실 서랍(카메라가 꺼진 시각), 비상문(개관 연도), 보존 온도.

한 번 풀어 본 사람이 번호를 외워 다시 하거나, 답만 전해 듣고 통과하는 일을 막으려고 둔다.
정문 암호는 비상문 번호의 끝자리를 쓰므로 함께 바뀐다. 푸는 길(어느 서류, 어느 검색어)은 판마다 같다.

- 화면이 "기록 지우고 처음부터"를 누를 때마다 새 판 번호를 만들어 요청의 X-Museum-Run 헤더로 보낸다.
- 서버는 판 번호에서 아래 표의 몇 번째 값을 쓸지 정한다. 저장하는 것이 없다.
- 판 번호가 없으면(예전부터 하던 사람, 발표자 모드, 자동 실험, MCP) 표의 첫 값을 쓴다. 바뀌기 전의 값이다.
- 서버가 답하지 못할 때 쓰는 화면 쪽 대본(src/game/variant.ts, src/script/variant.ts)도 같은 표와 같은 계산을 쓴다.
  표나 계산을 고치면 두 곳을 함께 고친다. 테스트(test_variant_tables_match_the_frontend)가 어긋남을 잡는다.
"""
from __future__ import annotations

import re
from contextvars import ContextVar

# 카메라가 꺼진 시각 (시분 네 자리). 서랍 비밀번호가 된다. 도 씨가 후문으로 나간 00시 40분보다 뒤여야 한다
CAMERA = ["0110", "0105", "0120", "0125", "0135", "0140"]
# 개관 연도. 비상문 비밀번호가 된다. 연혁의 다음 줄(1996년 별관 증축)보다 앞이어야 한다
YEARS = [1987, 1979, 1983, 1991, 1994]
# 적정 보존 온도. 조절기가 되풀이하는 흔한 값(18~22도)과 떨어져 있어야 한다
TEMPS = [13, 11, 12, 14]

_run: ContextVar[str] = ContextVar("museum_run", default="")
_VALID = re.compile(r"^[A-Za-z0-9-]{1,40}$")


def set_run(seed: str | None) -> None:
    """이 요청의 판 번호를 적어 둔다. 형식이 틀리면 없는 것으로 본다."""
    _run.set(seed if seed and _VALID.match(seed) else "")


def hash_of(seed: str) -> int:
    """FNV-1a 32비트. 화면 쪽(src/game/variant.ts의 hashOf)과 같은 값이 나와야 한다."""
    h = 2166136261
    for b in seed.encode("ascii", "ignore"):
        h ^= b
        h = (h * 16777619) & 0xFFFFFFFF
    return h


def indexes(seed: str | None = None) -> tuple[int, int, int]:
    """(카메라, 연도, 온도) 표에서 몇 번째 값을 쓸지. 판 번호가 없으면 모두 첫 값."""
    s = _run.get() if seed is None else seed
    if s == "":
        return 0, 0, 0
    h = hash_of(s)
    return h % len(CAMERA), (h >> 8) % len(YEARS), (h >> 16) % len(TEMPS)


def camera() -> str:
    return CAMERA[indexes()[0]]


def year() -> int:
    return YEARS[indexes()[1]]


def temp() -> int:
    return TEMPS[indexes()[2]]


def clock(hhmm: str, plus: int = 0) -> str:
    """'0110' → '01시 10분'. plus는 더할 분."""
    total = int(hhmm[:2]) * 60 + int(hhmm[2:]) + plus
    return f"{total // 60:02d}시 {total % 60:02d}분"
