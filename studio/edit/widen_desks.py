"""경비실 책상과 자료실 대출대를 가로로 늘인다. 사람을 키우니 책상 밖으로 튀어나와 보여서
책상의 무늬 없는 세로 띠를 반복해 끼워 넣고, 그 바깥쪽 책상 부분은 통째로 옆으로 민다
옮기고 남은 자리(머그잔·메모가 있던 벽)는 주변 벽으로 메운다"""
import numpy as np
import cv2
from PIL import Image

SRC = '/home/claude/sa/studio/assets/game/bg'
PUB = '/home/claude/hallucination-museum/public/art/bg'
OUT = '/home/claude/work/big'


def shift_cols(layer, x0, x1, d):
    """layer[:, x0:x1]을 d만큼 옮긴 새 층(RGBA). 빈 곳은 투명"""
    out = np.zeros_like(layer)
    out[:, x0 + d:x1 + d] = layer[:, x0:x1]
    return out


def fill_gap(layer, src, g0, g1, s0, s1):
    """layer의 [g0,g1) 열을 src의 [s0,s1) 띠를 앞뒤로 접어 가며 되풀이해 채운다(같은 무늬가 줄지어 보이지 않게)"""
    w = s1 - s0
    for x in range(g0, g1):
        k = (x - g0) % (2 * w)
        layer[:, x] = src[:, s0 + (k if k < w else 2 * w - 1 - k)]


def over(base_rgb, layer):
    a = layer[..., 3:4].astype(np.float32) / 255
    return (base_rgb.astype(np.float32) * (1 - a) + layer[..., :3].astype(np.float32) * a).astype(np.uint8)


def contact_shadow(rgb, x0, x1, y, strength=.35):
    """책상이 새로 닿는 바닥에 그림자를 깐다"""
    h = 14
    for i in range(h):
        k = strength * (1 - i / h)
        rgb[y + i, x0:x1] = (rgb[y + i, x0:x1].astype(np.float32) * (1 - k)).astype(np.uint8)


# ── 경비실: 왼쪽으로 100px(7.8%) 늘인다 ──
g = np.array(Image.open(f'{SRC}/guard.png').convert('RGB'))
H, W = g.shape[:2]
desk = np.zeros((H, W, 4), np.uint8)
desk[..., :3] = g
# 책상 왼쪽 부분의 모양: 윗판(398~435행, 224열부터)과 몸통(434~656행, 251열부터). 띠를 끼울 자리는 275열(무늬 없는 곳)
m = np.zeros((H, W), np.uint8)
m[398:436, 224:290] = 255
m[434:657, 251:290] = 255
m = cv2.GaussianBlur(m, (3, 3), 0)
desk[..., 3] = m
D = 100
SEAM = 275
left = shift_cols(desk, 200, SEAM, -D)
fill_gap(left, desk, SEAM - D, SEAM, SEAM - 18, SEAM)
newg = over(g, left)
# 끼워 넣은 띠의 윗판 뒤쪽 가장자리가 울퉁불퉁해지므로, 곧은 가장자리(330열부터)를 그 위에 옮겨 붙인다
band = newg[391:406, 330:330 + 120].astype(np.float32)
fade = np.concatenate([np.linspace(0, 1, 4), np.ones(7), np.linspace(1, 0, 4)])[:, None, None]
newg[391:406, 160:280] = (newg[391:406, 160:280] * (1 - fade) + band * fade).astype(np.uint8)
contact_shadow(newg, 251 - D, 252, 655)
Image.fromarray(newg).save(f'{OUT}/guard-wide.png')
Image.fromarray(newg).save(f'{PUB}/guard.webp', quality=86, method=6)

# ── 자료실: 왼쪽으로 50px(3.9%), 오른쪽으로 26px(2%) 늘인다. 머그잔·메모·대출대 모양은 원래 덮개 그림(archive-desk)의 알파를 쓴다 ──
a = np.array(Image.open(f'{SRC}/archive.png').convert('RGB'))
ov = Image.open(f'{PUB}/archive-desk.webp').convert('RGBA')
OX, OY = round(145 * 1.6), round(263.125 * 1.6)  # 덮개의 위치(800×450 기준 → 1280×720)
lay = np.zeros((H, W, 4), np.uint8)
lay[OY:OY + ov.height, OX:OX + ov.width] = np.array(ov)
DL, DR = 50, 26
SL, SR = 320, 490  # 머그잔과 이름판 사이, 이름판과 메모 사이의 무늬 없는 세로선
newlay = np.zeros_like(lay)
newlay[:, SL:SR] = lay[:, SL:SR]
newlay = np.maximum(newlay, shift_cols(lay, DL, SL, -DL))
newlay = np.maximum(newlay, shift_cols(lay, SR, W - DR, DR))
gapL = np.zeros_like(lay)
fill_gap(gapL, lay, SL - DL, SL, SL - 3, SL)
gapR = np.zeros_like(lay)
fill_gap(gapR, lay, SR, SR + DR, SR, SR + 3)
newlay = np.maximum(np.maximum(newlay, gapL), gapR)
# 원래 대출대가 있던 자리 중 새 대출대가 덮지 않는 곳(옛 머그잔·메모의 윗부분)은 주변 벽으로 메운다
old_a = lay[..., 3] > 20
new_a = newlay[..., 3] > 200
hole = (old_a & ~new_a).astype(np.uint8) * 255
hole = cv2.dilate(hole, np.ones((5, 5), np.uint8))
# 바로 위의 벽을 끌어내려 메우고 가장자리만 부드럽게
filled = a.copy()
ys, xs = np.where(hole > 0)
filled[ys, xs] = a[ys - 34, xs]
soft = cv2.GaussianBlur(hole, (9, 9), 0)[..., None].astype(np.float32) / 255
filled = (a * (1 - soft) + filled * soft).astype(np.uint8)
newa = over(filled, newlay)
contact_shadow(newa, 248 - DL, 249, 694, .3)
contact_shadow(newa, 557, 558 + DR, 694, .3)
Image.fromarray(newa).save(f'{OUT}/archive-wide.png')
Image.fromarray(newa).save(f'{PUB}/archive.webp', quality=86, method=6)
# 덮개 그림도 새 대출대로 다시 자른다
ys, xs = np.where(newlay[..., 3] > 0)
x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
crop = newlay[y0:y1, x0:x1].copy()
crop[..., :3] = newa[y0:y1, x0:x1]
Image.fromarray(crop, 'RGBA').save(f'{PUB}/archive-desk.webp', quality=90, method=6)
print('archive-desk', x0 / 1.6, y0 / 1.6, (x1 - x0) / 1.6, (y1 - y0) / 1.6)
for name, im in [('guard', newg), ('archive', newa)]:
    Image.fromarray(im).crop((100, 340, 760, 720)).save(f'{OUT}/{name}-wide-crop.png')
