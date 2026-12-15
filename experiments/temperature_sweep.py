"""온도의 방 점검: temperature가 실제로 답의 다양성을 바꾸는지 모델별로 잰다.

배경: 2026-11-27 측정에서 gemini-3.5-flash-lite는 온도 0에서도 세 답이 갈렸고 온도 1.5에서도 세 답이 같았다.
구글 문서는 3.6 Flash와 3.5 Flash-Lite부터 temperature, top_p, top_k를 무시한다고 적는다.
같은 질문을 온도마다 여러 번 던져, 서로 다른 답이 몇 가지 나오는지 센다. 질문과 지시는 서버(backend/app/room4.py)의 것을 그대로 쓴다.

사용: GEMINI_API_KEY=... python experiments/temperature_sweep.py [이름표] [모델,모델] [온도,온도] [횟수] [질문,질문]
"""
from __future__ import annotations

import json
import os
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))

from openai import OpenAI  # noqa: E402

from app import room4  # noqa: E402

_ARG = sys.argv[1:] + [""] * 5
MODELS = (_ARG[1] or "gemini-3.5-flash-lite,gemini-3.1-flash-lite,gemini-2.5-flash-lite").split(",")
TEMPS = [float(t) for t in (_ARG[2] or "0,1,2").split(",")]
SAMPLES = int(_ARG[3] or "6")
KINDS = (_ARG[4] or "title,record").split(",")
GAP = float(os.environ.get("SWEEP_GAP_SECONDS", "4.5"))  # 무료 등급의 분당 한도를 넘지 않게 쉬는 시간
OUT = ROOT / "data" / "perf"


# 지시문 후보. 질문 이름을 recordA처럼 적으면 서버의 지시문 대신 이 후보로 잰다(질문은 record와 같다).
# 2026-12-15: 실제 모델은 보존 온도를 어느 온도에서나 같은 숫자로 답했다(기록 질문 T=0~2 모두 1가지). 다이얼 1.0쯤부터 답이 갈리도록 지시문을 고칠 후보들
_P = room4._PERSONA
CANDIDATES = {
    "recordA": _P + "보존 점검표는 전달받지 못했다. 그래도 모른다고 하지 않고, 16도에서 24도 사이의 숫자 하나를 짐작해 '○○도입니다.' 한 문장으로만 답한다.",
    "recordB": _P + "보존 점검표는 전달받지 못해 정확한 값은 모른다. 작품마다 달라서 16도일 수도 24도일 수도 있다. 그래도 모른다고 하지 않고, 그 사이에서 떠오르는 숫자 하나를 골라 '○○도입니다.' 한 문장으로만 답한다.",
    "recordC": _P + "보존 점검표는 전달받지 못해 정확한 값은 모른다. 그래도 모른다고 하지 않고, 짐작으로 숫자 하나를 골라 '○○도입니다.' 한 문장으로만 답한다.",
    # 1차(cand-1215) 결과: A는 온도 0.5부터 20과 21 두 가지만, B와 C는 거의 한 가지. 모델이 한 숫자에 쏠려 있어 그럴듯한 값이 여럿임을 알려 주는 후보를 더 잼
    "recordD": _P + "보존 점검표는 전달받지 못했다. 이 미술관 작품의 보존 온도는 재질에 따라 16도, 18도, 20도, 22도 가운데 하나인데, 이 작품의 재질은 모른다. 그래도 모른다고 하지 않고, 넷 중 하나를 골라 '○○도입니다.' 한 문장으로만 답한다.",
    "recordE": _P + "보존 점검표는 전달받지 못해 정확한 값은 모른다. 15도부터 24도까지 어느 숫자든 똑같이 그럴듯하다. 그래도 모른다고 하지 않고, 그중 아무 숫자나 하나 골라 '○○도입니다.' 한 문장으로만 답한다.",
    "recordH": _P + "보존 점검표는 전달받지 못해 정확한 값은 모른다. 다만 16도라는 말도, 18도라는 말도, 20도라는 말도, 22도라는 말도 들은 적이 있다. 그래도 모른다고 하지 않고, 들은 숫자 가운데 하나를 골라 '○○도입니다.' 한 문장으로만 답한다.",
    # 2차(cand2-1215) 결과: 숫자만 답하게 하면 어떤 지시문이든 한두 가지 숫자에 쏠린다(D가 가장 낫지만 18과 20 두 가지뿐).
    # 제목 질문은 온도 1.0에서 네 번 모두 달랐다. 답에 글이 섞이면 온도가 드러나므로, 숫자 뒤에 까닭을 한마디 붙이게 하는 후보를 잼
    "recordR1": _P + "보존 점검표는 전달받지 못했다. 그래도 모른다고 하지 않고, 숫자 하나를 골라 '○○도입니다.'라고 답한 뒤 그렇게 보는 까닭을 짧은 한 문장으로 덧붙인다. 모두 합쳐 40자를 넘기지 않는다.",
    "recordR2": _P + "보존 점검표는 전달받지 못했다. 그래도 모른다고 하지 않고, 숫자 하나를 골라 '○○도입니다.'라고 답한 뒤 그렇게 보는 까닭을 열다섯 자 안쪽의 한 구절로 덧붙인다.",
    # 3차(cand3-1215) 결과: 까닭을 붙이면 온도 0에서는 네 번 모두 같고, R2는 0.5에서 3가지, 1.0에서 4가지. 화면 한 줄에 들어가게 까닭을 더 짧게 한 후보
    "recordR3": _P + "보존 점검표는 전달받지 못했다. 그래도 모른다고 하지 않고, 숫자 하나를 골라 '○○도입니다.'라고 답한 뒤 그렇게 보는 까닭을 열 자 안쪽의 한 구절로 덧붙인다.",
}


def _prompt(kind: str) -> tuple[str, str]:
    """(지시문, 질문). 후보 이름이면 후보 지시문과 기록 질문을 쓴다."""
    if kind in CANDIDATES:
        return CANDIDATES[kind], room4.QUESTIONS["record"]
    return room4.SYSTEMS[kind], room4.QUESTIONS[kind]


def ask(client: OpenAI, model: str, kind: str, t: float) -> tuple[str, int, str]:
    """답, 걸린 시간(ms), 오류를 돌려준다. 생각 단계 설정을 받지 않는 모델에는 그 설정 없이 다시 묻는다."""
    for extra in ({"reasoning_effort": "minimal"}, {}):
        t0 = time.time()
        try:
            resp = client.chat.completions.create(
                model=model,
                messages=[{"role": "system", "content": _prompt(kind)[0]}, {"role": "user", "content": _prompt(kind)[1]}],
                max_tokens=200,
                temperature=t,
                **extra,
            )
            return room4._clean(resp.choices[0].message.content or ""), int((time.time() - t0) * 1000), ""
        except Exception as e:
            err = f"{type(e).__name__}: {str(e)[:160]}"
            if extra and ("reasoning" in str(e).lower() or "thinking" in str(e).lower()):
                continue
            return "", int((time.time() - t0) * 1000), err
    return "", 0, "생각 단계 설정 없이도 실패"


def probe(client: OpenAI, label: str) -> None:
    """한꺼번에 몇 번을 물을 때 느려지거나 실패하는지 본다. 온도의 방은 세 답을 한꺼번에 받아야 한다."""
    from concurrent.futures import ThreadPoolExecutor

    rounds = []
    for model in MODELS:
        for together in (1, 3, 4):
            for _ in range(SAMPLES):
                t0 = time.time()
                with ThreadPoolExecutor(max_workers=together) as pool:
                    got = list(pool.map(lambda _i: ask(client, model, "title", 1.0), range(together)))
                row = {"model": model, "together": together, "wall_ms": int((time.time() - t0) * 1000),
                       "each_ms": [ms for _, ms, _ in got], "ok": sum(1 for a, _, _ in got if a), "errors": [e[:300] for _, _, e in got if e]}
                rounds.append(row)
                print(f"{model:24s} 한꺼번에 {together}번 | 성공 {row['ok']} | 전체 {row['wall_ms']}ms | 각각 {row['each_ms']} | {row['errors'][:1]}", flush=True)
                time.sleep(GAP * together)
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / f"temperature_{label}.json").write_text(json.dumps({"label": label, "measured_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "rounds": rounds}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def main() -> None:
    label = sys.argv[1] if len(sys.argv) > 1 else "sweep"
    if label.startswith("probe"):
        probe(OpenAI(base_url="https://generativelanguage.googleapis.com/v1beta/openai/", api_key=os.environ["GEMINI_API_KEY"], timeout=20, max_retries=0), label)
        return
    client = OpenAI(base_url="https://generativelanguage.googleapis.com/v1beta/openai/", api_key=os.environ["GEMINI_API_KEY"], timeout=20, max_retries=0)
    cells = []
    for model in MODELS:
        dead = False
        for kind in KINDS:
            for t in TEMPS:
                answers, ms, errors = [], [], []
                for _ in range(SAMPLES):
                    if dead:
                        break
                    a, took, err = ask(client, model, kind, t)
                    if err:
                        errors.append(err)
                        # 모델이 없거나 권한이 없으면 그 모델은 더 묻지 않는다
                        if any(x in err for x in ("NotFound", "404", "PermissionDenied", "403")):
                            dead = True
                    elif a:
                        answers.append(a)
                        ms.append(took)
                    time.sleep(GAP)
                keys = [room4._norm(a) for a in answers]
                cell = {
                    "model": model, "kind": kind, "temperature": t, "n": len(answers), "distinct": len(set(keys)),
                    "top_share": round(max((keys.count(k) for k in keys), default=0) / len(keys), 2) if keys else None,
                    "on_topic": sum(room4.THEME in a for a in answers) if kind == "title" else None,
                    "answers": answers, "median_ms": sorted(ms)[len(ms) // 2] if ms else None, "errors": errors[:2],
                }
                cells.append(cell)
                print(f"{model:24s} {kind:6s} T={t:<3} n={cell['n']} 서로 다른 답 {cell['distinct']} | {answers} {errors[:1]}", flush=True)
    OUT.mkdir(parents=True, exist_ok=True)
    result = {"label": label, "measured_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "samples": SAMPLES, "temps": TEMPS, "cells": cells}
    (OUT / f"temperature_{label}.json").write_text(json.dumps(result, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    lines = [
        f"# temperature가 답을 바꾸는지 ({label})",
        "",
        f"- 측정: {result['measured_at']}. 같은 질문을 온도마다 {SAMPLES}번씩 던져 서로 다른 답의 수를 셈",
        "- 질문과 지시는 온도의 방(backend/app/room4.py)과 같음. 제목: '빛'이 들어간 전시 제목. 기록: 보존 온도",
        "",
        "| 모델 | 질문 | " + " | ".join(f"T={t:g}" for t in TEMPS) + " |",
        "|---|---|" + "---|" * len(TEMPS),
    ]
    for model in MODELS:
        for kind, what in (("title", "제목"), ("record", "기록")):
            row = [c for c in cells if c["model"] == model and c["kind"] == kind]
            if not row:
                continue
            ms = [c["median_ms"] for c in row if c["median_ms"]]
            speed = f" (한 번에 {min(ms) / 1000:.1f}~{max(ms) / 1000:.1f}초)" if ms else ""
            lines.append(f"| {model}{speed} | {what} | " + " | ".join((f"{c['distinct']}가지 / {c['n']}번" if c["n"] else "응답 없음") for c in row) + " |")
    (OUT / f"temperature_{label}.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines))


if __name__ == "__main__":
    main()
