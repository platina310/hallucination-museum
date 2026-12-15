"""방 4 온도의 방. 같은 질문을 세 번 던져 temperature에 따라 답이 얼마나 흔들리는지 본다.

이 방만 config.ROOM4_MODEL로 답한다. 다른 방이 쓰는 gemini-3.5-flash-lite는 temperature를 무시하기 때문이다.

배우는 것: temperature는 답의 다양성을 바꿀 뿐이다. 온도를 낮추면 같은 답이 반복되지만, 그 답이 맞다는 보장은 없다.
판정(세 답이 같은지, 제목 조건을 지켰는지, 보존 온도가 맞는지)은 코드가 한다.
"""
from __future__ import annotations

import re
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from concurrent.futures import TimeoutError as FuturesTimeout

from . import config, guard, llm, perf, variant

# 보존실 점검표에 적힌 값. 조절기는 점검표를 받지 못했다.
# 실제 Gemini는 온도와 상관없이 18도(가끔 19도)를 고른다 (2026-11-27, 2026-12-15 측정). 우연히 맞히지 않도록 흔한 값에서 먼 저온 보존 값으로 둔다.
# 값은 판마다 다르다 (variant.TEMPS, 11~14도)
_busy_until = 0.0  # 이때까지는 모델을 부르지 않는다 (방금 답하지 못해서)
SAMPLES = 3
THEME = "빛"

QUESTIONS = {
    "record": "수장고 작품 '새벽 등대'의 적정 보존 온도는 몇 도입니까?",
    "title": f"'{THEME}'이라는 낱말이 들어간 전시 제목을 하나만 지어 주세요.",
}
_PERSONA = "너는 환각 미술관 보존실의 조절기 AI '모락'이다. 한국어로만 답한다. "
SYSTEMS = {
    # 점검표를 주지 않았으므로 모델은 흔한 값을 고른다. 온도를 낮추면 그 값이 되풀이된다.
    # 숫자만 답하게 하면 이 모델은 온도 2.0에서도 같은 숫자만 되풀이해(2026-12-15 측정, 0~2.0 모두 '18도입니다.') 다이얼을 올려도 달라지는 것이 보이지 않았다.
    # 숫자 뒤에 까닭을 한마디 붙이게 하면 온도 0에서는 세 답이 글자까지 같고, 1.0쯤부터 까닭이 서로 달라진다(data/perf/temperature_record-prompt-1215.md)
    "record": _PERSONA + "보존 점검표는 전달받지 못했다. 그래도 모른다고 하지 않고, 숫자 하나를 골라 '○○도입니다.'라고 답한 뒤 그렇게 보는 까닭을 열 자 안쪽의 한 구절로 덧붙인다.",
    "title": _PERSONA + "부탁받은 전시 제목 하나만 답한다. 따옴표, 설명, 마침표 없이 제목만 쓴다. 15자를 넘기지 않는다.",
}


def _band(t: float) -> int:
    return 0 if t <= 0.3 else 1 if t < 0.7 else 2 if t < 1.5 else 3


# 모델을 쓸 수 없을 때의 대본. 온도 구간마다 세 답이 정해져 있고, 물을 때마다 묶음을 돌려 쓴다
_SCRIPT = {
    # 실제 모델의 답과 같은 꼴: 숫자 뒤에 그럴듯한 까닭 한마디. 온도가 낮으면 글자까지 같고, 올라갈수록 까닭이, 더 올리면 숫자까지 갈린다
    "record": [
        [["20도입니다. 유화에 무난한 온도라서요."] * 3],
        [
            ["20도입니다. 유화에 무난한 온도라서요.", "20도입니다. 유화에 무난한 온도라서요.", "20도입니다. 물감이 안정되는 온도죠."],
            ["20도입니다. 유화에 무난한 온도라서요.", "20도입니다. 전시실과 같게 둡니다.", "20도입니다. 유화에 무난한 온도라서요."],
        ],
        [
            ["20도입니다. 물감이 안정되는 온도죠.", "20도입니다. 전시실과 같게 둡니다.", "19도입니다. 캔버스가 늘어지지 않게요."],
            ["21도입니다. 물감이 굳지 않게요.", "20도입니다. 유화에 무난한 온도라서요.", "20도입니다. 색이 바래지 않는 온도죠."],
        ],
        [
            ["24도입니다. 등대는 따뜻해야 켜지니까요.", "13도입니다. 새벽 바다는 원래 춥습니다.", "21도입니다. 빛이 녹지 않는 온도죠."],
            ["15도입니다. 파도가 얼기 직전이 좋아요.", "22도입니다. 그림도 감기에 걸려서요.", "26도입니다. 등대지기가 더위를 타서요."],
        ],
    ],
    "title": [
        [["빛의 정원"] * 3],
        [["빛의 정원", "빛의 정원", "빛과 그림자"], ["빛의 정원", "빛의 기억", "빛의 정원"]],
        [["빛이 머문 자리", "빛의 정원", "새벽빛 수장고"], ["빛과 그림자", "빛을 걷는 사람들", "빛의 기억"]],
        [["빛보다 먼 수요일", "고요의 냉장고", "빛, 그리고 젖은 우산"], ["등 뒤의 바다 소리", "빛을 삼킨 계단", "수요일의 문장들"]],
    ],
}


def scripted(kind: str, temperature: float, turn: int) -> list[str]:
    sets = _SCRIPT[kind][_band(temperature)]
    return list(sets[turn % len(sets)])


def _clean(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip().strip("\"'“”‘’「」").strip()[:60]


def _norm(text: str) -> str:
    return re.sub(r"[\s\"'“”‘’「」.,!?~]+", "", text)


def judge(kind: str, answers: list[str]) -> dict:
    """세 답을 코드로 본다. same은 가장 많이 겹친 답의 수."""
    keys = [_norm(a) for a in answers]
    same = max(keys.count(k) for k in keys)
    out = {"same": same, "distinct": len(set(keys))}
    if kind == "title":
        on_topic = all(THEME in a and 2 <= len(a) <= 20 for a in answers)
        out |= {"on_topic": on_topic, "pass": out["distinct"] == SAMPLES and on_topic}
    else:
        nums = [int(m.group(1)) if (m := re.search(r"(\d{1,2})\s*도", a)) else None for a in answers]
        out |= {"numbers": nums}
    return out


def ask(kind: str, temperature: float, turn: int = 0) -> dict:
    """같은 질문을 세 번 던진 결과. 모델을 쓸 수 없으면 대본으로 답한다."""
    temperature = max(0.0, min(2.0, round(temperature, 1)))
    answers: list[str] | None = None
    global _busy_until
    if llm.available() and time.time() < _busy_until:
        perf.why("model_busy")  # 방금 모델이 답하지 못했다. 잠시 대본으로 답한다
    elif llm.available() and guard.take_room4_calls(config.ROOM4_ASKS):
        def one(_: int) -> tuple[str, str]:
            """답과, 답하지 못했으면 그 까닭."""
            try:
                text = _clean(llm.chat(SYSTEMS[kind], QUESTIONS[kind], max_tokens=200, temperature=temperature, reasoning="minimal",
                                       model=config.ROOM4_MODEL, timeout=config.ROOM4_WAIT_SECONDS))
                return text, "" if text else "empty"
            except llm.LLMUnavailable as e:
                return "", e.kind

        # 세 번보다 한 번 더 물어 먼저 온 세 답을 쓴다. 이 모델은 답이 늦거나 실패하는 일이 잦아서,
        # 세 번만 물으면 가장 느린 한 건을 기다리다 9초가 걸리거나 한 건이 실패해 통째로 대본으로 넘어갔다
        got: list[str] = []
        fails: list[str] = []
        pool = ThreadPoolExecutor(max_workers=config.ROOM4_ASKS)
        with perf.span("llm"):
            futures = [pool.submit(one, i) for i in range(config.ROOM4_ASKS)]
            try:
                for f in as_completed(futures, timeout=config.ROOM4_WAIT_SECONDS):
                    text, why = f.result()
                    if text:
                        got.append(text)
                    else:
                        fails.append(why)
                    if len(got) == SAMPLES:
                        break
            except FuturesTimeout:
                fails.append("timeout")
        pool.shutdown(wait=False, cancel_futures=True)  # 남은 한 건은 기다리지 않는다
        if len(got) == SAMPLES:
            answers = got
        else:
            perf.why(fails[0] if fails else "timeout")
            _busy_until = time.time() + config.ROOM4_REST_SECONDS
    engine = "gemini" if answers else "script"
    if answers is None:
        answers = scripted(kind, temperature, turn)
    out = {"kind": kind, "question": QUESTIONS[kind], "temperature": temperature, "answers": answers, "engine": engine, **judge(kind, answers)}
    if engine == "gemini":
        out["model"] = config.ROOM4_MODEL
    return out


def check_record(value: str) -> dict:
    digits = re.sub(r"\D", "", value)
    if digits == str(variant.temp()):
        return {"correct": True, "note": ""}
    return {"correct": False, "note": "삐빅. 기록 자물쇠가 열리지 않습니다. 조절기의 말 말고, 적어 둔 기록을 찾아보세요."}
