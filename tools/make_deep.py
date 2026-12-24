"""Cuts the oarfish and the sea devil out of an 1895 atlas for the long way down to Davy Jones.

    python tools/make_deep.py <folder with p288.jpg and p294.jpg>

Both are pages n288 and n294, 3000 pixels wide, of archive.org special-bulletin-oceanic-ichthyology_1895
(Goode and Bean, Oceanic Ichthyology, 1895, plates CXVII and CXX). Needs Pillow, numpy and opencv-python-headless.
"""
import os, sys
import cv2, numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
INK, BONE = np.array([10, 13, 13.0]), np.array([230, 220, 195.0])


def page(name, box):
    img = Image.open(f"{sys.argv[1]}/{name}.jpg").convert("L")
    w, h = img.size
    a = np.asarray(img.crop([int(v * s) for v, s in zip(box, (w, h, w, h))])).astype(np.float32)
    paper = cv2.GaussianBlur(cv2.dilate(cv2.resize(a, None, fx=0.1, fy=0.1), np.ones((25, 25))), (0, 0), 12)
    paper = np.maximum(cv2.resize(paper, a.shape[::-1]), 90)
    return np.clip((a / paper - 0.22) / 0.58, 0, 1)  # 0 is ink, 1 is paper


def outline(light, gap, mend=()):
    """Everything the paper outside can't reach. mend closes gaps the engraver left, as lines in shares of the picture."""
    h, w = light.shape
    walls = cv2.morphologyEx((light < 0.55).astype(np.uint8), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (gap, gap)))
    for line in mend:
        cv2.polylines(walls, [np.array([(x * w, y * h) for x, y in line], np.int32)], False, 1, 3)
    fill = cv2.copyMakeBorder(walls, 1, 1, 1, 1, cv2.BORDER_CONSTANT)
    cv2.floodFill(fill, np.zeros((h + 4, w + 4), np.uint8), (0, 0), 2)
    solid = cv2.morphologyEx((fill[1:-1, 1:-1] != 2).astype(np.uint8), cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))  # Loose lines aren't body
    count, tag, stats, _ = cv2.connectedComponentsWithStats(solid)
    return (tag == 1 + np.argmax(stats[1:, 4])).astype(np.float32)


def save(name, color, alpha, wide):
    ys, xs = np.where(alpha > 0.08)
    box = slice(max(ys.min() - 6, 0), ys.max() + 6), slice(max(xs.min() - 6, 0), xs.max() + 6)
    out = np.dstack([np.clip(color, 0, 255), alpha * 255])[box].astype(np.uint8)
    img = Image.fromarray(out, "RGBA")
    img = img.resize((wide, round(img.height * wide / img.width)), Image.LANCZOS)
    img.save(f"{HERE}/../art/{name}.webp", quality=82, method=6)
    print(name, img.size, os.path.getsize(f"{HERE}/../art/{name}.webp") // 1024, "KB")


mix = lambda a, b, t: a * (1 - t[..., None]) + b * t[..., None]

# ---- The sea devil: a black fish drawn with its bones showing. The bones stay pale, the lure is lit.
light = page("p294", (0.07, 0.09, 0.84, 0.462))
h, w = light.shape
body = cv2.GaussianBlur(outline(light, 7), (0, 0), 0.9)
row, col = np.mgrid[0:h, 0:w]
lure = np.clip((0.222 * h - row) / 60, 0, 1) * (col > 0.2 * w)  # Above its back there's only the rod and lure
color = mix(np.array([15, 24, 23.0]), np.array([222, 219, 196.0]), light ** 1.15)
color = mix(color, np.array([250, 212, 128.0]) * (0.45 + 0.55 * light[..., None]), lure)
alpha = np.maximum(body, (row < 0.222 * h) * np.clip((0.78 - light) * 1.7, 0, 1))
color = mix(color, np.array([250, 212, 128.0]), (row < 0.222 * h) * np.clip(1 - body * 2, 0, 1))
save("sea-devil", color, alpha, 1300)

# ---- The oarfish: silver, with a red crest and a red fin the whole length of its back
light = page("p288", (0.08, 0.066, 0.84, 0.303))
h, w = light.shape
row, col = np.mgrid[0:h, 0:w]
light[(row > 0.9 * h) & (abs(col - 0.49 * w) < 0.03 * w)] = 1  # The figure number
crest = (col < 0.243 * w) & (row < 0.425 * h)
body = outline(np.where(crest & (row < 0.4 * h), 1, light), 7, [[(0.16, 0.875), (0.185, 0.835), (0.25, 0.815), (0.38, 0.795)], [(0.918, 0.5), (0.935, 0.56), (0.945, 0.63)], [(0.19, 0.45), (0.247, 0.405), (0.247, 0.28)]])
# The fin along its back is a row of small cells between the rays; the body is a few big ones
cells = ((light > 0.5) & (body > 0)).astype(np.uint8)
count, tag, stats, _ = cv2.connectedComponentsWithStats(cells, connectivity=4)
fin = np.zeros(count, np.float32)
for i in range(1, count):
    x, y, cw, ch, area = stats[i]
    fin[i] = area < 9000 and max(cw, ch) > 26 and cw < 0.09 * w and ch < 0.16 * h and x > 0.24 * w and not (y > 0.45 * h and x < 0.3 * w)
fin = cv2.morphologyEx(fin[tag], cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8)) * body
flesh = ((body > 0) & (fin < 0.5)).astype(np.uint8)
edge = cv2.distanceTransform(flesh, cv2.DIST_L2, 5)
shade = np.clip(edge / 105, 0, 1) ** 0.55  # Rounder toward the middle
sheen = 0.5 + 0.5 * np.sin(edge / 9.0)
skin = mix(np.array([58, 74, 72.0]), np.array([196, 205, 188.0]), shade)
skin = skin * (1 - 0.07 * sheen[..., None])
skin = mix(skin, np.array([186, 58, 37.0]), cv2.GaussianBlur(fin, (0, 0), 1.5))
body = cv2.GaussianBlur(body, (0, 0), 0.9)
color = mix(np.broadcast_to(INK, skin.shape), skin, np.clip(light * 1.1, 0, 1))
rays = cv2.GaussianBlur(cv2.erode(light, np.ones((3, 3))), (0, 0), 0.8)
loose = np.clip((0.75 - rays) * 1.8, 0, 1) * (1 - body)  # Crest and fin rays outside the body
color = mix(color, np.array([206, 74, 48.0]), np.clip(loose * 3, 0, 1) * (1 - body))
save("oarfish", color, np.maximum(body, loose), 1500)
