"""환각 미술관 엔딩 편집본 만들기.

정문이 열리고(컷 A), 새벽 계단으로 걸어 나가고(컷 B), 문지기 셋이 손을 흔드는(컷 C) Seedance 2.5 컷 셋을 잇는다.
대사 상자·REC 표시·제목과 도장을 합성하고, 대사(ElevenLabs) 밑으로 정문 배경음(Suno)을 깐다.
Seedance가 컷마다 붙여 준 소리는 효과음이 아니라 저마다 다른 배경음악이라 곡이 섞이지 않게 쓰지 않는다.
글자는 모두 여기서 그린다. 생성 영상에는 글자를 넣지 않는다.
"""
from __future__ import annotations

import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

A = Path("/home/claude/sa/studio/assets/game")
W = Path("/home/claude/work/ending/edit")
W.mkdir(parents=True, exist_ok=True)
OUT = Path("/home/claude/hallucination-museum/public/video")
MUSIC = "/home/claude/hallucination-museum/public/audio/gate-threshold-of-exit-en.mp3"
MUSIC_FROM = 166.0  # 곡이 끝으로 잦아드는 부분. 곡의 끝이 제목 화면 끝과 겹치게 맞춘다
FPS = 30
SW, SH = 1280, 720
XF = 0.6  # 컷 사이 겹치는 시간

SANS = "/usr/share/fonts/opentype/noto/NotoSansCJK-Medium.ttc"
SANS_B = "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc"
TITLE = "/home/claude/fonts/BlackHanSans-Regular.ttf"
MONO = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"
PA = "highpass=f=300,lowpass=f=3400,acompressor=threshold=-18dB:ratio=3,aecho=0.8:0.5:60:0.25"

# 컷: 파일, 쓸 길이(초), 느리게(배)
CUTS = [
    ("ending/cut-a.mp4", 6.0, 1.0),
    ("ending/cut-b.mp4", 6.0, 1.0),
    ("ending/cut-c.mp4", 10.0, 1.25),  # 셋의 대사가 다 들어가도록 조금 느리게
]
TITLE_LEN = 4.2

# 대사: 파일, 시작(초), 꼬리표, 자막, 종류, 스피커 효과
LINES = [
    ("vo/end-ai2.mp3", 0.9, "관장 AI", "최근 공지를 확인했습니다. 정문을 엽니다. 수고하셨습니다.", "ai", True),
    ("vo/end-me.mp3", 6.9, "나", "나왔다… 아침이야.", "me", False),
    ("../ending/vo/end-do2.mp3", 11.2, "도 씨", "다음 점검원한테는, 암호 절대 안 알려 줄게요!", "npc", False),
    ("vo/end-rumi.mp3", 15.4, "루미", "출처는 꼭 열어 보고 믿으세요!", "npc", False),
    ("vo/end-go.mp3", 18.0, "고 선생", "좋은 문서를 주면, 좋은 답을 하지요. 조심히 가십시오.", "npc", False),
]


# 대본에 말줄임표(…)를 넣으면 그 자리에 "허" 같은 숨소리가 녹음됨(첫 녹음 end-ai). 말줄임표 없이 다시 녹음하고
# "엽니다"와 "수고하셨습니다" 사이의 쉼은 편집에서 0.6초 넣는다
BEAT = {"vo/end-ai2.mp3": (3.35, 0.6)}


def run(cmd):
    subprocess.run(cmd, check=True)


def dur(p) -> float:
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(p)],
                       capture_output=True, text=True, check=True)
    return float(r.stdout.strip())


def voice_file(vo: str) -> Path:
    """쉼을 넣어야 하는 대사는 잘라서 무음을 끼운 파일을 만든다"""
    if vo not in BEAT:
        return A / vo
    at, gap = BEAT[vo]
    out = W / (Path(vo).stem + "-beat.wav")
    run(["ffmpeg", "-v", "error", "-y", "-i", str(A / vo), "-filter_complex",
         f"[0:a]asplit=2[a][b];[a]atrim=0:{at},asetpts=PTS-STARTPTS[x];[b]atrim={at},asetpts=PTS-STARTPTS[y];"
         f"anullsrc=r=44100:cl=mono,atrim=0:{gap}[z];[x][z][y]concat=n=3:v=0:a=1[o]", "-map", "[o]", "-ar", "44100", "-ac", "1", str(out)])
    return out


def font(path, size):
    if path.endswith(".ttc"):
        return ImageFont.truetype(path, size, index=1)  # .ttc 안의 한국어(KR) 글꼴 번호는 1
    return ImageFont.truetype(path, size)


def canvas():
    return Image.new("RGBA", (SW, SH), (0, 0, 0, 0))


def dialog(tag: str, text: str, kind: str):
    """인트로·게임 화면과 같은 대사 상자"""
    im = canvas()
    d = ImageDraw.Draw(im)
    x0, y0, x1, y1 = 150, 580, 1130, 680
    d.rounded_rectangle((x0, y0, x1, y1), 6, fill=(18, 24, 36, 228), outline=(150, 160, 180, 160), width=2)
    color = {"me": (210, 212, 218, 255), "ai": (214, 72, 52, 255), "npc": (70, 150, 150, 255)}[kind]
    tf = font(SANS_B, 16)
    tw = d.textlength(tag, font=tf)
    d.rectangle((x0, y0 - 28, x0 + tw + 24, y0), fill=color)
    d.text((x0 + 12, y0 - 26), tag, font=tf, fill=(20, 20, 20, 255) if kind == "me" else (255, 255, 255, 255))
    f = font(SANS, 25)
    l, t, r, b = d.textbbox((0, 0), text, font=f)
    d.text((x0 + 30 - l, y0 + (y1 - y0 - (b - t)) / 2 - t), text, font=f, fill=(240, 240, 240, 255))
    return im


def hud():
    """녹화 표시. 시각 숫자는 drawtext로 흐르게 그린다 (05:52:07부터)"""
    im = canvas()
    d = ImageDraw.Draw(im)
    f = font(SANS, 15)
    d.rounded_rectangle((18, 16, 320, 40), 4, fill=(0, 0, 0, 120))
    d.ellipse((28, 23, 38, 33), fill=(220, 50, 50, 230))
    d.text((46, 18), "REC", font=f, fill=(235, 235, 235, 220))
    d.text((158, 18), "야간 점검 · 정문 로비", font=f, fill=(235, 235, 235, 220))
    return im


def stamp(im, text: str, cx: int, cy: int, size: int, angle: float):
    """빨간 도장. 글자의 실제 영역(textbbox)을 재서 사각형 정가운데에 놓는다"""
    f = font(TITLE, size)
    probe = ImageDraw.Draw(Image.new("RGBA", (1, 1)))
    l, t, r, b = probe.textbbox((0, 0), text, font=f)
    padx, pady, line = int(size * 0.32), int(size * 0.24), max(3, size // 26)
    w, h = (r - l) + padx * 2, (b - t) + pady * 2
    tmp = Image.new("RGBA", (w + 8, h + 8), (0, 0, 0, 0))
    dd = ImageDraw.Draw(tmp)
    dd.rounded_rectangle((4, 4, 4 + w, 4 + h), 4, outline=(214, 50, 40, 235), width=line)
    dd.text((4 + padx - l, 4 + pady - t), text, font=f, fill=(214, 50, 40, 235))
    tmp = tmp.rotate(angle, expand=True, resample=Image.BICUBIC)
    im.alpha_composite(tmp, (int(cx - tmp.width / 2), int(cy - tmp.height / 2)))


def title_card(last_frame: Path) -> Path:
    """컷 C 마지막 장면을 흐리게 깔고 제목과 도장"""
    bg = Image.open(last_frame).convert("RGB").resize((SW, SH)).filter(ImageFilter.GaussianBlur(9))
    im = Image.alpha_composite(bg.convert("RGBA"), Image.new("RGBA", (SW, SH), (10, 8, 6, 140)))
    d = ImageDraw.Draw(im)
    f = font(TITLE, 92)
    text = "환각 미술관"
    l, t, r, b = d.textbbox((0, 0), text, font=f)
    x, y = (SW - (r - l)) / 2 - l, 250 - t
    d.text((x + 3, y + 4), text, font=f, fill=(0, 0, 0, 150))
    d.text((x, y), text, font=f, fill=(246, 238, 220, 255))
    stamp(im, "탈출", int(SW / 2 + (r - l) / 2 + 78), 222, 40, -10)
    sf = font(SANS, 24)
    sub = "그럴듯한 말보다, 근거를"
    l2, t2, r2, b2 = d.textbbox((0, 0), sub, font=sf)
    d.text(((SW - (r2 - l2)) / 2 - l2, 392 - t2), sub, font=sf, fill=(235, 228, 210, 230))
    cf = font(SANS, 15)
    credit = "그림 ChatGPT Images 2.0 · 영상 Seedance 2.5 · 목소리 ElevenLabs · 음악 Suno · 편집·검수 Claude"
    l3, t3, r3, b3 = d.textbbox((0, 0), credit, font=cf)
    d.text(((SW - (r3 - l3)) / 2 - l3, 640 - t3), credit, font=cf, fill=(220, 214, 200, 190))
    p = W / "title.png"
    im.convert("RGB").save(p)
    return p


def build():
    # 1) 컷을 같은 규격(1280x720, 30fps)으로. 느리게 할 컷은 늘인다
    segs = []
    for i, (src, length, slow) in enumerate(CUTS):
        out = W / f"seg{i}.mp4"
        vf = f"setpts={slow}*PTS,fps={FPS},scale={SW}:{SH}:flags=lanczos,format=yuv420p"
        run(["ffmpeg", "-v", "error", "-y", "-i", str(A / src), "-vf", vf, "-t", f"{length * slow:.3f}", "-an",
             "-c:v", "libx264", "-preset", "veryfast", "-crf", "16", str(out)])
        segs.append((out, length * slow))
    last = W / "c-last.png"
    run(["ffmpeg", "-v", "error", "-y", "-sseof", "-0.1", "-i", str(segs[-1][0]), "-frames:v", "1", str(last)])
    tpng = title_card(last)
    tseg = W / "seg-title.mp4"
    run(["ffmpeg", "-v", "error", "-y", "-loop", "1", "-i", str(tpng), "-t", f"{TITLE_LEN}", "-vf",
         f"fps={FPS},format=yuv420p", "-c:v", "libx264", "-preset", "veryfast", "-crf", "16", str(tseg)])
    segs.append((tseg, TITLE_LEN))

    # 2) 컷 사이를 겹쳐 잇는다
    cmd = ["ffmpeg", "-v", "error", "-y"]
    for p, _ in segs:
        cmd += ["-i", str(p)]
    chain, lastv, t = [], "0:v", segs[0][1]
    starts = [0.0]
    for i in range(1, len(segs)):
        off = t - XF
        starts.append(off)
        chain.append(f"[{lastv}][{i}:v]xfade=transition=fade:duration={XF}:offset={off:.3f}[x{i}]")
        lastv = f"x{i}"
        t = off + segs[i][1]
    total = t
    chain.append(f"[{lastv}]fade=t=in:st=0:d=0.6,fade=t=out:st={total - 0.8:.3f}:d=0.8[base]")
    joined = W / "joined.mp4"
    run(cmd + ["-filter_complex", ";".join(chain), "-map", "[base]", "-c:v", "libx264", "-preset", "veryfast", "-crf", "16", str(joined)])

    # 3) 대사 상자와 REC 표시를 겹친다
    ovs = []
    for i, (vo, at, tag, text, kind, _) in enumerate(LINES):
        p = W / f"dlg{i}.png"
        dialog(tag, text, kind).save(p)
        end = at + dur(voice_file(vo)) + 0.5
        ovs.append((p, at, end))
    hp = W / "hud.png"
    hud().save(hp)
    cmd = ["ffmpeg", "-v", "error", "-y", "-i", str(joined), "-i", str(hp)]
    for p, _, _ in ovs:
        cmd += ["-i", str(p)]
    hud_end = starts[1] + XF / 2  # 밖으로 나가면 녹화 표시를 끈다
    chain = [f"[0:v][1:v]overlay=0:0:enable='lt(t,{hud_end:.2f})'[h]"]
    clock = "05\\:%{eif\\:52+trunc((7+t)/60)\\:d\\:2}\\:%{eif\\:mod(trunc(7+t),60)\\:d\\:2}"
    chain.append(f"[h]drawtext=fontfile={MONO}:text='{clock}':x=82:y=22:fontsize=15:fontcolor=white@0.86:enable='lt(t,{hud_end:.2f})'[v0]")
    lastv = "v0"
    for i, (_, a, b) in enumerate(ovs):
        chain.append(f"[{lastv}][{i + 2}:v]overlay=0:0:enable='between(t,{a:.2f},{b:.2f})'[v{i + 1}]")
        lastv = f"v{i + 1}"
    chain.append(f"[{lastv}]format=yuv420p[v]")
    video = W / "video.mp4"
    run(cmd + ["-filter_complex", ";".join(chain), "-map", "[v]", "-c:v", "libx264", "-preset", "slow", "-crf", "21", str(video)])

    # 4) 소리: 대사 + 배경음(대사가 나오면 줄어든다)
    cmd = ["ffmpeg", "-v", "error", "-y"]
    parts, vo_labels = [], []
    for i, (vo, at, *_rest) in enumerate(LINES):
        cmd += ["-i", str(voice_file(vo))]
        fx = (PA + ",") if LINES[i][5] else ""
        parts.append(f"[{i}:a]{fx}loudnorm=I=-16:TP=-2:LRA=7,aresample=48000,adelay={int(at * 1000)}:all=1[o{i}]")
        vo_labels.append(f"[o{i}]")
    n = len(LINES)
    cmd += ["-ss", f"{MUSIC_FROM}", "-i", MUSIC]
    parts.append(f"[{n}:a]atrim=0:{total:.3f},asetpts=PTS-STARTPTS,volume=0.6,afade=t=in:d=1.5,afade=t=out:st={total - 1.5:.3f}:d=1.5,aresample=48000[m]")
    parts.append(f"{''.join(vo_labels)}amix=inputs={len(vo_labels)}:normalize=0,asplit=2[vo][key]")
    parts.append("[m][key]sidechaincompress=threshold=0.03:ratio=6:attack=20:release=400[mduck]")
    parts.append(f"[mduck][vo]amix=inputs=2:normalize=0,alimiter=limit=0.93,apad,atrim=0:{total:.3f}[a]")
    audio = W / "audio.wav"
    run(cmd + ["-filter_complex", ";".join(parts), "-map", "[a]", "-ac", "2", str(audio)])

    # 5) 합치기
    out = OUT / "ending.mp4"
    run(["ffmpeg", "-v", "error", "-y", "-i", str(video), "-i", str(audio), "-c:v", "copy", "-c:a", "aac", "-b:a", "128k",
         "-movflags", "+faststart", str(out)])
    poster = OUT / "ending-poster.jpg"
    run(["ffmpeg", "-v", "error", "-y", "-i", str(A / "ending/start-c.png"), "-vf", f"scale={SW}:{SH}", "-q:v", "4", str(poster)])
    print(f"엔딩 {total:.2f}초 → {out}")
    print("컷 시작:", [round(s, 2) for s in starts])


if __name__ == "__main__":
    build()
