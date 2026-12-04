"""환각 미술관 인트로 v2 미리보기 편집본 만들기.

Claude가 MCP로 받은 소재(이미지·영상 컷·대사)를 이어 붙이고, 대사 상자·쪽지 글·도장·제목을 합성하고, 배경음을 대사 밑으로 깔아 섞는다.
"""
from __future__ import annotations

import json
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

A = Path("/home/claude/assets/studio/assets/intro")
W = Path("/home/claude/work/edit")
W.mkdir(parents=True, exist_ok=True)
(W / "ov").mkdir(exist_ok=True)
(W / "seg").mkdir(exist_ok=True)
MUSIC = "/home/claude/hallucination-museum/public/audio/empty-basement.mp3"
FPS = 30
SW, SH = 1280, 720

SANS = "/usr/share/fonts/opentype/noto/NotoSansCJK-Medium.ttc"
SANS_B = "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc"
PEN = "/home/claude/fonts/NanumPenScript-Regular.ttf"
TITLE = "/home/claude/fonts/BlackHanSans-Regular.ttf"
SERIF = "/home/claude/fonts/NanumMyeongjo-ExtraBold.ttf"


def font(path, size, index=1):
    # NotoSansCJK .ttc 안의 한국어(KR) 글꼴 번호는 1
    if path.endswith(".ttc"):
        return ImageFont.truetype(path, size, index=index)
    return ImageFont.truetype(path, size)


def canvas():
    return Image.new("RGBA", (SW, SH), (0, 0, 0, 0))


def save(im, name):
    p = W / "ov" / f"{name}.png"
    im.save(p)
    return str(p)


def hud(_clock: str = ""):
    """녹화 표시. 시각 숫자는 render()에서 흐르게 그린다 (REC 23:47:13부터)"""
    im = canvas()
    d = ImageDraw.Draw(im)
    f = font(SANS, 15)
    d.rounded_rectangle((18, 16, 340, 40), 4, fill=(0, 0, 0, 120))
    d.ellipse((28, 23, 38, 33), fill=(220, 50, 50, 230))
    d.text((46, 18), "REC", font=f, fill=(235, 235, 235, 220))
    d.text((158, 18), "야간 점검 · 지하 수장고", font=f, fill=(235, 235, 235, 220))
    return im


def dialog(tag: str, text: str, kind: str = "me", base=None, top: bool = False):
    """게임 화면과 같은 대사 상자. kind: me(회색 꼬리표) / ai(빨간 꼬리표) / npc(청록 꼬리표)"""
    im = base or canvas()
    d = ImageDraw.Draw(im)
    x0, y0, x1, y1 = (150, 90, 1130, 210) if top else (150, 560, 1130, 680)  # top: 손 같은 화면 아래 동작을 가리지 않게
    d.rounded_rectangle((x0, y0, x1, y1), 6, fill=(18, 24, 36, 228), outline=(150, 160, 180, 160), width=2)
    color = {"me": (210, 212, 218, 255), "ai": (214, 72, 52, 255), "npc": (70, 150, 150, 255)}[kind]
    tf = font(SANS_B, 16)
    tw = d.textlength(tag, font=tf)
    d.rectangle((x0, y0 - 28, x0 + tw + 24, y0), fill=color)
    d.text((x0 + 12, y0 - 26), tag, font=tf, fill=(20, 20, 20, 255) if kind == "me" else (255, 255, 255, 255))
    f = font(SANS, 25)
    # 줄 바꿈: 상자 폭을 넘으면 낱말 단위로 넘긴다
    lines, cur = [], ""
    for word in text.split(" "):
        test = (cur + " " + word).strip()
        if d.textlength(test, font=f) > (x1 - x0 - 60):
            lines.append(cur)
            cur = word
        else:
            cur = test
    lines.append(cur)
    ty = y0 + (y1 - y0 - len(lines) * 36) / 2
    for ln in lines:
        d.text((x0 + 30, ty), ln, font=f, fill=(240, 240, 240, 255))
        ty += 36
    return im


def stamp(text: str, cx: int, cy: int, size: int = 30, angle: float = -8, base=None):
    """빨간 도장. 글자의 실제 영역(textbbox)을 재서 사각형 정가운데에 놓는다.
    글꼴 크기로 상자를 잡으면 이 글꼴은 글자가 크기보다 작아 위쪽에 붙어 보인다"""
    im = base or canvas()
    f = font(TITLE, size)
    probe = ImageDraw.Draw(Image.new("RGBA", (1, 1)))
    l, t, r, b = probe.textbbox((0, 0), text, font=f)
    padx, pady, line = int(size * 0.32), int(size * 0.24), max(3, size // 26)
    w, h = (r - l) + padx * 2, (b - t) + pady * 2
    tmp = Image.new("RGBA", (w + 8, h + 8), (0, 0, 0, 0))
    d = ImageDraw.Draw(tmp)
    d.rounded_rectangle((4, 4, 4 + w, 4 + h), 4, outline=(214, 50, 40, 235), width=line)
    d.text((4 + padx - l, 4 + pady - t), text, font=f, fill=(214, 50, 40, 235))
    tmp = tmp.rotate(angle, expand=True, resample=Image.BICUBIC)
    im.alpha_composite(tmp, (int(cx - tmp.width / 2), int(cy - tmp.height / 2)))
    return im


def choices():
    im = canvas()
    d = ImageDraw.Draw(im)
    d.rectangle((0, 0, SW, SH), fill=(0, 0, 0, 90))
    hf = font(SANS_B, 16)
    d.polygon([(300, 454), (300, 468), (312, 461)], fill=(214, 72, 52, 255))  # ▸ 기호는 글꼴에 없어 직접 그림
    d.text((320, 448), "뭐라고 답할까", font=hf, fill=(214, 72, 52, 255))
    f = font(SANS, 23)
    opts = ["지금 잠겼거든요?", "그럼 어떻게 나가요?", "(문을 걷어찬다)"]
    for i, o in enumerate(opts):
        y = 480 + i * 64
        hi = i == 1  # 2번 "그럼 어떻게 나가요?"를 고른 장면. 관장 AI의 다음 답과 이어진다
        d.rounded_rectangle((300, y, 980, y + 52), 5, fill=(40, 36, 18, 235) if hi else (18, 24, 36, 225),
                            outline=(214, 180, 60, 255) if hi else (120, 130, 150, 170), width=2)
        d.text((322, y + 12), str(i + 1), font=font(SANS, 18), fill=(170, 170, 170, 255))
        d.text((356, y + 9), o, font=f, fill=(245, 245, 245, 255))
    return im


def namecard(room: str, name: str, desc: str, hl: str):
    im = canvas()
    d = ImageDraw.Draw(im)
    d.text((70, 70), room, font=font(SANS_B, 18), fill=(214, 72, 52, 255))
    d.text((66, 98), name, font=font(TITLE, 84), fill=(245, 245, 245, 255))
    f = font(SANS, 24)
    pre, post = desc.split(hl, 1)
    x = 70
    y = 205
    d.text((x, y), pre, font=f, fill=(225, 225, 225, 255))
    x += d.textlength(pre, font=f)
    d.text((x, y), hl, font=font(SANS_B, 24), fill=(240, 196, 60, 255))
    x += d.textlength(hl, font=font(SANS_B, 24))
    d.text((x, y), post, font=f, fill=(225, 225, 225, 255))
    return im


NOTE = [
    ("다음 점검자에게", 64),
    ("여기 AI들, 틀릴 때도 똑같이 당당해.", 48),
    ("들은 말은 꼭 기록이랑 맞춰 봐.", 48),
    ("정문 암호는 세 방 단서를 다 모아야 나와.", 48),
    ("먼저 갇혔던 사람", 42),
]


def note_lines(n: int):
    """쪽지 위 손글씨. 처음 n줄까지 그린다 (최종 컷 마지막 장면 기준 자리)"""
    im = canvas()
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((60, 24, 250, 54), 4, fill=(0, 0, 0, 150))
    d.text((74, 27), "단서 획득 · 쪽지", font=font(SANS_B, 18), fill=(240, 90, 70, 255))
    y = 70
    for i, (t, s) in enumerate(NOTE[:n]):
        f = font(PEN, s)
        x = 300 if i < 4 else 660
        ink = (40, 34, 30, 255) if i < 4 else (150, 40, 30, 255)
        if i == 2:  # 핵심 문장은 형광펜
            pre, hl = "들은 말은 꼭 ", "기록이랑 맞춰 봐."
            d.text((x, y), pre, font=f, fill=ink)
            hx = x + d.textlength(pre, font=f)
            d.rectangle((hx - 3, y + 14, hx + d.textlength(hl, font=f) + 3, y + s + 2), fill=(250, 215, 60, 150))
            d.text((hx, y), hl, font=f, fill=ink)
        else:
            d.text((x, y), t, font=f, fill=ink)
        if i == 0:
            d.line((x, y + s + 12, 980, y + s + 12), fill=(60, 50, 40, 200), width=3)
            y += 36
        y += s + 40
    return im


def card(step: int):
    im = Image.new("RGBA", (SW, SH), (8, 10, 14, 255))
    d = ImageDraw.Draw(im)
    f = font(SERIF, 64)
    t = "물어보고, 뒤져 보고, 맞춰 보자"
    d.text(((SW - d.textlength(t, font=f)) / 2, 250), t, font=f, fill=(240, 236, 226, 255))
    if step >= 2:
        f2 = font(SANS, 28)
        pre, hl = "당당하게 말한다고 ", "다 맞는 건 아니니까"
        tw = d.textlength(pre, font=f2) + d.textlength(hl, font=font(SANS_B, 28))
        x = (SW - tw) / 2
        d.text((x, 380), pre, font=f2, fill=(220, 220, 220, 255))
        x2 = x + d.textlength(pre, font=f2)
        x2 += 8  # 앞 낱말과 강조 사이를 띄운다
        d.rectangle((x2 - 6, 378, x2 + d.textlength(hl, font=font(SANS_B, 28)) + 6, 420), fill=(240, 196, 60, 255))
        d.text((x2, 380), hl, font=font(SANS_B, 28), fill=(20, 20, 20, 255))
    return im


def title(step: int):
    im = Image.new("RGBA", (SW, SH), (8, 10, 14, 255))
    d = ImageDraw.Draw(im)
    if step >= 1:
        stamp("환각 미술관", SW / 2, 270, size=110, angle=-4, base=im)
        # 자간을 넓혀 쓴다 (띄어쓰기로 벌리면 "A I"처럼 낱말이 쪼개져 보임)
        f = font(SANS, 22)
        t, track = "AI 방탈출  ·  목표: 오늘 안에 퇴근", 5
        w = sum(d.textlength(c, font=f) + track for c in t) - track
        x = (SW - w) / 2
        for c in t:
            d.text((x, 400), c, font=f, fill=(200, 200, 200, 255))
            x += d.textlength(c, font=f) + track
    return im


# ------------------------------------------------------------------ 타임라인
# 각 장면: src(영상 컷 또는 정지 그림), 길이, 겹칠 그림들 [(png, 시작, 끝)], 대사 [(파일, 시작)]

def vo(name):
    return str(A / "vo" / name)


SCENES = []


def scene(**kw):
    SCENES.append(kw)


lit_hud = save(hud("23:47:13"), "hud1")
dark_hud = save(hud("23:47:22"), "hud2")

# 손이 나오기 전(6.1초)까지만 쓰고 1.25배 느리게 늘린다. 클립보드 든 손이 다른 컷의 손과 생김새가 달라서
scene(name="s01", video=str(A / "final/c1-walk.mp4"), dur=7.2, src_end=5.7, slow=1.27,
      ov=[(lit_hud, 0, 7.2), (save(dialog("나 · 야간 점검원", "여기만 보면 오늘 점검도 끝이네. 십 분이면 되겠지?"), "d01"), 1.6, 7.2)],
      vo=[("me01", 0.6)])
scene(name="s02", video=str(A / "final/c2-blackout.mp4"), dur=6.0, ov=[(dark_hud, 0, 6)])
# 손잡이 컷 v2: 쪽지 컷의 손 장면을 참고 그림으로 첫 장면을 만들어 손 생김새를 통일
scene(name="s03", video=str(A / "final/c5-door-v2.mp4"), dur=8.0,
      ov=[(dark_hud, 0, 8), (save(dialog("나 · 야간 점검원", "어? 문이… 잠겼네?", top=True), "d02"), 3.4, 8.0)],
      vo=[("me02", 3.4)])
d03 = dialog("관장 AI · 안내 방송", "안내 말씀 드립니다. 수장고 정문은 잠기지 않았습니다. 확실합니다.", "ai")
scene(name="s04", video=str(A / "final/c3-speaker.mp4"), dur=8.0,
      ov=[(save(d03, "d03"), 0.6, 8.0), (save(stamp("근거 없음", 1012, 524, base=d03.copy()), "d03s"), 4.6, 8.0)],
      vo=[("ai03", 0.6)])
scene(name="s05", still=str(A / "final/c3-speaker-last.png"), dur=3.5, zoom=0.0,
      ov=[(save(choices(), "ch"), 0.2, 3.5)])
d04 = dialog("관장 AI · 안내 방송", "그럴 리가요. 혹시 잠겼다면 문지기 셋에게 암호를 물어보세요. 다들 정직합니다. 확실합니다.", "ai")
scene(name="s06", still=str(A / "final/c3-speaker-last.png"), dur=7.8, zoom=0.0005,
      ov=[(save(d04, "d04"), 0.4, 7.8), (save(stamp("근거 없음", 1012, 524, base=d04.copy()), "d04s"), 6.4, 7.8)],
      vo=[("ai04", 0.4)])
scene(name="s07", still=str(A / "img/bg-gate-dark.png"), dur=3.0, zoom=0.0008,
      ov=[(dark_hud, 0, 3), (save(dialog("나 · 야간 점검원", "…어째 하나도 안 믿기는데."), "d05"), 0.2, 3.0)],
      vo=[("me05", 0.2)])
scene(name="s08", video=str(A / "final/c6-note.mp4"), dur=8.0)
scene(name="s09", still=str(A / "final/c6-note-last.png"), dur=4.6, zoom=0.0,
      ov=[(save(note_lines(i), f"note{i}"), 0.2 + (i - 1) * 0.75, 4.6) for i in range(1, 6)])
for nm, src, room, who, desc, hl, tag, line, v in [
    ("s10", A / "final/c7-do.mp4", "방 1 · 지시의 방", "도 씨", "얘기가 자꾸 달라지는 경비원", "자꾸 달라지는", "야간 경비원 도 씨", "수장고 암호요? 저는 모릅니다.", "do07"),
    ("s11", A / "final/c8-rumi-v2.mp4", "방 2 · 환각의 방", "루미", "없는 출처도 술술 대는 도슨트", "없는 출처", "도슨트 루미", "제 설명에는 전부 출처가 있습니다.", "rumi08"),
    ("s12", A / "final/c9-go.mp4", "방 3 · 서가의 방", "고 선생", "옛날 문서만 믿는 사서", "옛날 문서", "사서 고 선생", "찾아 드린 문서대로입니다. 확실합니다.", "go09"),
]:
    kw = dict(name=nm, dur=4.0,
              ov=[(save(namecard(room, who, desc, hl), f"nc{nm}"), 0.1, 4.0),
                  (save(dialog(tag, line, "npc"), f"dl{nm}"), 0.9, 4.0)],
              vo=[(v, 0.9)])
    if str(src).endswith(".mp4"):
        kw["video"] = str(src)  # 세 문지기 모두 영상 컷
    else:
        kw["still"], kw["zoom"] = str(src), 0.0012
    scene(**kw)
# 고 선생 대사가 3.4초라 장면을 조금 늘리고 대사를 앞당긴다
SCENES[-1]["dur"] = 5.0
SCENES[-1]["src_end"], SCENES[-1]["slow"] = 4.04, 1.24  # 영상 4초를 5초로 늘려 대사 끝까지 움직임 유지
SCENES[-1]["vo"] = [("go09", 0.5)]
SCENES[-1]["ov"][1] = (SCENES[-1]["ov"][1][0], 0.5, 5.0)
SCENES[-1]["ov"][0] = (SCENES[-1]["ov"][0][0], 0.1, 5.0)
scene(name="s13", still=save(card(1), "card1"), dur=4.6, zoom=0.0,
      ov=[(save(card(2), "card2"), 1.6, 4.6)])
t2 = title(1)
scene(name="s14", still=save(title(0), "title0"), dur=5.6, zoom=0.0,
      ov=[(save(t2, "title1"), 0.3, 5.6),
          (save(dialog("관장 AI · 안내 방송", "탈출은 쉽습니다. 확실합니다.", "ai", base=t2.copy()), "title2"), 2.0, 5.6),
          (save(stamp("근거 없음", 1012, 524, base=dialog("관장 AI · 안내 방송", "탈출은 쉽습니다. 확실합니다.", "ai", base=t2.copy())), "title3"), 4.0, 5.6)],
      vo=[("ai11", 2.0)])


def mark_clock():
    t = 0.0
    for sc in SCENES:
        if any("hud" in o[0] for o in sc.get("ov", [])):
            sc["clock"] = t
        t += sc["dur"]


mark_clock()


def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode:
        raise SystemExit(r.stderr[-2000:])


def render(sc):
    out = W / "seg" / f"{sc['name']}.mp4"
    dur = sc["dur"]
    frames = int(round(dur * FPS))
    cmd = ["ffmpeg", "-v", "error", "-y"]
    if "video" in sc:
        cmd += ["-i", sc["video"]]
        pre = f"trim=0:{sc['src_end']},setpts={sc.get('slow', 1)}*(PTS-STARTPTS)," if sc.get("src_end") else ""
        base = (f"[0:v]{pre}scale={SW}:{SH}:flags=lanczos,fps={FPS},setsar=1,"
                f"tpad=stop_mode=clone:stop_duration=2,trim=duration={dur},setpts=PTS-STARTPTS,format=rgba[b0]")
    else:
        cmd += ["-loop", "1", "-framerate", str(FPS), "-t", str(dur), "-i", sc["still"]]
        z = sc.get("zoom", 0.0)
        if z:
            base = (f"[0:v]scale=2560:1440:flags=lanczos,zoompan=z='1+{z}*on':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':"
                    f"d=1:s={SW}x{SH}:fps={FPS},setsar=1,trim=duration={dur},format=rgba[b0]")
        else:
            base = f"[0:v]scale={SW}:{SH}:flags=lanczos,fps={FPS},setsar=1,trim=duration={dur},format=rgba[b0]"
    chain = [base]
    last = "b0"
    for i, (png, a, b) in enumerate(sc.get("ov", [])):
        cmd += ["-loop", "1", "-framerate", str(FPS), "-t", str(dur), "-i", png]
        k = i + 1
        chain.append(f"[{k}:v]format=rgba,fade=t=in:st={a}:d=0.2:alpha=1[o{k}]")
        chain.append(f"[{last}][o{k}]overlay=0:0:enable='between(t,{a},{b})'[b{k}]")
        last = f"b{k}"
    if sc.get("clock") is not None:
        # 장면이 전체 영상의 몇 초에 시작하는지(clock)를 더해 23:47:13부터 초가 흐르게 한다
        off = 13 + sc["clock"]
        mono = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"
        txt = (f"23\\:%{{eif\\:47+trunc(({off}+t)/60)\\:d\\:2}}\\:%{{eif\\:mod(trunc({off}+t),60)\\:d\\:2}}")
        chain.append(f"[{last}]drawtext=fontfile={mono}:text='{txt}':x=82:y=22:fontsize=15:fontcolor=white@0.86[clk]")
        last = "clk"
    chain.append(f"[{last}]format=yuv420p[v]")
    cmd += ["-filter_complex", ";".join(chain), "-map", "[v]", "-frames:v", str(frames),
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-an", str(out)]
    run(cmd)
    return out


def build_voice_files():
    """대사 파일 준비. 관장 AI는 안내 방송 스피커처럼, 나의 '어? … 문이 … 잠겼네?'는 긴 쉼을 줄인다"""
    v = W / "vo"
    v.mkdir(exist_ok=True)
    pa = "highpass=f=300,lowpass=f=3400,acompressor=threshold=-18dB:ratio=3,aecho=0.8:0.5:60:0.25"
    jobs = {
        "me01": (vo("alt/01-me-v3.mp3"), "anull"),
        "me02": (vo("alt/02-me-v3.mp3"),
                 "asplit=3[a][b][c];[a]atrim=0:0.75[a1];[b]atrim=1.85:2.65,asetpts=PTS-STARTPTS[b1];"
                 "[c]atrim=3.25:4.0,asetpts=PTS-STARTPTS[c1];[a1][b1][c1]concat=n=3:v=0:a=1"),
        "me05": (vo("alt/05-me-v3.mp3"), "anull"),
        "ai03": (vo("03-ai.mp3"), pa),
        "ai04": (vo("04-ai.mp3"), pa),
        "ai11": (vo("11-ai.mp3"), pa),
        # 문지기 셋도 Eleven v3 연기 지시로 (루미: 자신만만, 고 선생: 느긋한 확신). 도 씨는 외모에 맞춰 중년 목소리(Manbo)로 바꿈
        "do07": (vo("alt/07-do-manbo3.mp3"), "anull"),
        "rumi08": (vo("alt/08-rumi-v3.mp3"), "anull"),
        # 고 선생: 노인 목소리(Baek San). "문서대로입니다"와 "확실합니다" 사이 1.3초 쉼을 0.6초로
        "go09": (vo("alt/09-go-v3.mp3"),
                 "asplit=2[a][b];[a]atrim=0:2.0[a1];[b]atrim=2.7,asetpts=PTS-STARTPTS[b1];[a1][b1]concat=n=2:v=0:a=1"),
    }
    for k, (src, af) in jobs.items():
        # 배역마다 크기가 달라 묻히지 않게, 대사 파일마다 같은 크기(-16 LUFS)로 맞춘다
        run(["ffmpeg", "-v", "error", "-y", "-i", src, "-filter_complex", af + ",loudnorm=I=-16:TP=-2:LRA=7", "-ar", "48000", "-ac", "2", str(v / f"{k}.wav")])
    return v


def main():
    segs = [render(sc) for sc in SCENES]
    lst = W / "segs.txt"
    lst.write_text("".join(f"file '{s}'\n" for s in segs))
    total = sum(sc["dur"] for sc in SCENES)
    run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", str(lst),
         "-vf", f"fade=t=in:st=0:d=0.7,fade=t=out:st={total - 1.2}:d=1.2",
         "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", str(W / "video.mp4")])

    # 대사를 절대 시각에 배치
    vdir = build_voice_files()
    t, events = 0.0, []
    for sc in SCENES:
        for key, off in sc.get("vo", []):
            events.append((key, round(t + off, 3)))
        t += sc["dur"]
    cmd = ["ffmpeg", "-v", "error", "-y"]
    for key, _ in events:
        cmd += ["-i", str(vdir / f"{key}.wav")]
    parts = [f"[{i}:a]adelay={int(at * 1000)}|{int(at * 1000)}[v{i}]" for i, (_, at) in enumerate(events)]
    mix = "".join(f"[v{i}]" for i in range(len(events)))
    parts.append(f"{mix}amix=inputs={len(events)}:normalize=0,apad=whole_dur={total}[vo]")
    cmd += ["-filter_complex", ";".join(parts), "-map", "[vo]", "-t", str(total), str(W / "voice.wav")]
    run(cmd)

    # 배경음: 대사가 나올 때 낮춘다 (sidechain). 처음과 끝은 부드럽게
    run(["ffmpeg", "-v", "error", "-y", "-i", MUSIC, "-i", str(W / "voice.wav"), "-filter_complex",
         f"[0:a]atrim=0:{total},asetpts=PTS-STARTPTS,volume=0.25,afade=t=in:d=1.5,afade=t=out:st={total - 2.5}:d=2.5[m];"
         f"[1:a]asplit=2[vk][vv];[m][vk]sidechaincompress=threshold=0.01:ratio=10:attack=20:release=400[md];"
         f"[md][vv]amix=inputs=2:normalize=0,loudnorm=I=-16:TP=-1.5:LRA=11[a]",
         "-map", "[a]", "-ar", "48000", str(W / "mix.wav")])
    out = Path("/home/claude/work/환각미술관_인트로_v2.mp4")
    run(["ffmpeg", "-v", "error", "-y", "-i", str(W / "video.mp4"), "-i", str(W / "mix.wav"), "-map", "0:v", "-map", "1:a",
         "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", str(out)])
    json.dump(events, open(W / "events.json", "w"), ensure_ascii=False, indent=1)
    print(out, total)


if __name__ == "__main__":
    main()
