"""Builds the sea behind the fish guide: an undersea engraving from Jules Verne, split into a top and a sea floor
with room for water in between, and an old map's title frame. Both hand-tinted the way it was done in the 1700s.

Also the jellyfish that drift up behind the fish. Each one is a small script, like the big fish (see make_fish.py).

Usage: python tools/make_sea.py <folder of scans> [verne frame giantkelp water wash pelagia aurelia rhizostoma]   (needs Pillow and numpy)

verne.jpg: "A walk under the waters", Twenty Thousand Leagues Under the Seas, 1875. Page n168 at
           https://archive.org/details/twentythousandle1875vern
frame.jpg: Plate 6 of Twelve Cartouches, Stefano della Bella and Francois Collignon, about 1640. The Met, 397483 (public domain).
giantkelp.jpg: Macrocystis, the kelp off San Diego. W. H. Harvey, Phycologia Australica 4, plate 202. Page n97 at
           https://archive.org/details/phycologiaaustra04harv
pelagia.jpg: after Agassiz, from a Popular Science Monthly article bound into a copy of Seaside Studies in Natural History, 1871.
           Page n189 at https://archive.org/details/seasidestudiesin01agas
aurelia.jpg, rhizostoma.jpg: the moon jelly and the barrel jelly. Louis Figuier, The Ocean World, 1872. Pages n171 and n176 at
           https://archive.org/details/oceanworldbeingd00figuuoft
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ONLY = sys.argv[2:]
sys.argv = [sys.argv[0], sys.argv[1], "none"]  # make_fish reads the folder too, and draws no fish
from make_fish import INK, SCANS, blur, data, flatten, outline, ramp

OUT = Path(__file__).resolve().parent.parent / "art" / "sea"
OUT.mkdir(parents=True, exist_ok=True)


def sharp(im, amount=130):
    return im.filter(ImageFilter.UnsharpMask(1.4, amount, 2))


def tint(size, scale, base, dabs, soft, dark=None):
    """A loose layer of watercolor. dabs: (color, strength, points...), 3 numbers make a dot, 4 an oval, more an outline.
    A strength over 1 (1.8 means .8) makes the paint cling to the dark shapes in the drawing, so it stays inside the lines."""
    w, h = size
    color = Image.fromarray(np.uint8(base)).resize(size, Image.BILINEAR)
    rng = np.random.default_rng(4)
    for paint, much, *shape in dabs:
        cling, much = much > 1, much - (much > 1)
        spot = Image.new("L", size, 0)
        pen = ImageDraw.Draw(spot)
        for s in shape:
            s = [n * scale for n in s]
            if len(s) == 3:
                pen.ellipse((s[0] - s[2], s[1] - s[2], s[0] + s[2], s[1] + s[2]), fill=255)
            elif len(s) == 4:
                pen.ellipse((s[0] - s[2], s[1] - s[3], s[0] + s[2], s[1] + s[3]), fill=255)
            else:
                pen.polygon(list(zip(s[::2], s[1::2])), fill=255)
        uneven = Image.fromarray(np.uint8(rng.uniform(.72, 1, (h // 30 + 2, w // 30 + 2)) * 255)).resize(size, Image.BICUBIC)
        wet = np.asarray(spot.filter(ImageFilter.GaussianBlur(soft)), float) / 255 * np.asarray(uneven, float) / 255 * much
        if cling:
            wet = wet * dark
        color = Image.composite(Image.new("RGB", size, paint), color, Image.fromarray(np.uint8(wet * 255)))
    return np.asarray(color, float)


def verne():
    # Everything below is in thousandths of the page's width
    page = Image.open(SCANS / "verne.jpg").convert("L")
    k = page.width / 1000
    left, top, right, bottom = 41, 58, 897, 1428
    ink = sharp(flatten(page.crop([int(n * k) for n in (left, top, right, bottom)])))
    W = 1500
    ink = ink.resize((W, round(ink.height * W / ink.width)), Image.LANCZOS)
    s = W / (right - left)
    move = lambda *p: tuple(n - (left if i % 2 == 0 else top) for i, n in enumerate(p))
    at = lambda x, y, *r: (x - left, y - top, *r)
    KELP, DEEP, OCHRE, ROSE, CORAL, ROCK, SAND, BRASS, CANVAS, CREAM, STAR = (128, 112, 48), (92, 92, 46), (190, 142, 56), (218, 146, 116), (184, 66, 42), (168, 140, 92), (222, 196, 134), (222, 164, 40), (190, 134, 84), (246, 232, 204), (214, 112, 40)
    base = np.array([[(190, 192, 148)] * 2, [(172, 180, 138)] * 2, [(152, 166, 128)] * 2, [(174, 172, 124)] * 2, [(196, 178, 122)] * 2])
    dabs = [
        (KELP, 1.95, move(41, 58, 490, 58, 500, 110, 440, 150, 330, 130, 310, 180, 200, 262, 110, 300, 41, 285)),
        (KELP, 1.95, move(430, 58, 700, 58, 800, 95, 730, 135, 560, 290, 500, 340, 470, 330, 540, 250, 440, 200)),
        (KELP, .9, move(425, 250, 350, 325, 345, 420, 255, 500, 240, 590, 222, 590, 236, 490, 328, 408, 332, 318, 400, 230)),
        (OCHRE, .9, at(410, 245, 31), at(492, 333, 21)),
        (DEEP, 1.95, move(41, 330, 100, 420, 150, 480, 180, 590, 262, 700, 190, 760, 140, 880, 41, 890)),
        (DEEP, 1.8, move(230, 590, 270, 520, 400, 510, 330, 580, 300, 660, 240, 660)),
        (ROSE, .85, at(270, 230, 84, 48), at(135, 330, 62, 38), at(820, 158, 72, 27), at(715, 192, 58, 22), at(703, 310, 50, 22), at(605, 410, 60, 18), at(482, 442, 46, 13), at(436, 497, 26, 11), at(522, 540, 44, 13), at(618, 515, 38, 11), at(467, 578, 30, 10), at(642, 603, 23, 8), at(541, 591, 26, 9)),
        (SAND, .95, move(41, 1020, 260, 1075, 330, 1010, 430, 960, 600, 800, 640, 800, 480, 1010, 520, 1150, 600, 1230, 700, 1330, 600, 1428, 41, 1428)),
        (ROCK, .9, move(450, 960, 520, 935, 640, 890, 780, 860, 897, 830, 897, 1110, 700, 1100, 500, 1105, 495, 1075, 560, 1040, 470, 1010)),
        (ROCK, .7, move(660, 800, 750, 738, 897, 745, 897, 850, 640, 890)),
        (ROCK, .7, move(41, 1140, 200, 1200, 320, 1300, 360, 1428, 41, 1428)),
        (CORAL, 1.96, move(41, 910, 110, 885, 180, 900, 252, 930, 240, 1000, 245, 1060, 160, 1098, 90, 1080, 41, 1010)),
        (CORAL, 1.96, move(330, 1110, 380, 1070, 445, 1055, 440, 1110, 505, 1170, 540, 1290, 480, 1335, 350, 1335, 320, 1250)),
        (CORAL, 1.92, move(728, 1110, 790, 1080, 897, 1085, 897, 1250, 770, 1290, 715, 1215)),
        (CORAL, 1.92, move(575, 1240, 610, 1215, 640, 1230, 690, 1245, 650, 1330, 600, 1310)),
        (ROSE, .7, move(780, 760, 895, 745, 890, 850, 800, 838)),
        (STAR, 1.97, move(155, 1158, 225, 1148, 292, 1128, 280, 1162, 328, 1196, 262, 1192, 248, 1235, 222, 1190)),
        (ROSE, .95, at(835, 912, 25), at(730, 995, 32, 24), at(600, 1068, 20), at(498, 955, 20), at(565, 955, 17), at(620, 920, 16), at(140, 1205, 50, 34)),
        (BRASS, .8, at(210, 1283, 30, 28), at(525, 1325, 19), at(572, 1346, 21), at(288, 1062, 32, 20)),
        (CREAM, .95, at(635, 1130, 26, 20), at(420, 1398, 80, 28), at(650, 1396, 30, 26), at(765, 1330, 48, 40), at(840, 1330, 44, 34), at(790, 1415, 75, 20)),
        (ROSE, .5, at(420, 1398, 70, 20), at(790, 1415, 70, 16)),
        (CANVAS, 1.95, move(262, 850, 330, 845, 385, 850, 432, 860, 432, 985, 385, 985, 352, 1010, 335, 1000, 285, 978)),
        (BRASS, 1, at(302, 837, 14), at(360, 833, 15), at(405, 839, 14)),
    ]
    tone = np.clip((np.asarray(ink, float) - 55) / 160, 0, 1)
    near = np.asarray(Image.fromarray(np.uint8(tone * 255)).filter(ImageFilter.GaussianBlur(7)), float) / 255
    color = tint(ink.size, s, base, dabs, 5, ramp(.62, .44, near))
    rows = np.arange(ink.height) / s + top

    def save(name, start, stop, strength, fade):
        a, b = int((start - top) * s), int((stop - top) * s)
        dark = (1 - (1 - tone[a:b]) * strength)[..., None]
        rgb = INK * (1 - dark) + color[a:b] * dark
        im = Image.fromarray(np.dstack([rgb, np.repeat(fade(rows[a:b])[:, None], W, 1) * 255]).clip(0, 255).astype(np.uint8), "RGBA")
        im.save(OUT / f"{name}.webp", quality=72, alpha_quality=80, method=6)
        print(name, im.size, (OUT / f"{name}.webp").stat().st_size // 1024, "KB")

    save("kelp", 58, 760, .62, lambda y: 1 - ramp(560, 750, y))
    save("floor", 690, 1428, .88, lambda y: ramp(690, 800, y))


def frame():
    im = Image.open(SCANS / "frame.jpg").convert("L")
    k = im.width / 1500
    im = im.crop([int(n * k) for n in (34, 28, 1470, 710)])
    pen = ImageDraw.Draw(im)
    for box in ((0, 632, 505, 690), (870, 632, 1440, 690), (640, 664, 668, 690)):  # The engravers' names
        pen.rectangle([n * k for n in box], fill=228)
    im = sharp(flatten(im), 90)
    W = 1250
    im = im.resize((W, round(im.height * W / im.width)), Image.LANCZOS)
    s = W / 1436
    mask = outline(im, 5, 205)
    left = Image.new("L", im.size, 0)  # The outline is broken on the left, so that side gets a coarser cut
    ImageDraw.Draw(left).polygon([((x - 34) * s, (y - 28) * s) for x, y in ((128, 90), (165, 44), (205, 38), (250, 62), (262, 105), (330, 82), (480, 56), (560, 60), (720, 300), (720, 560), (520, 560), (300, 560), (190, 560), (150, 520), (150, 260), (138, 215), (122, 170))], fill=255)
    mask |= outline(im, 9, 226) & (np.asarray(left) > 0)
    off = lambda *p: tuple(n - (34 if i % 2 == 0 else 28) for i, n in enumerate(p))
    dot = lambda x, y, *r: (x - 34, y - 28, *r)
    PAPER = (243, 231, 202)
    dabs = [
        ((206, 160, 84), .75, off(130, 60, 560, 50, 700, 250, 480, 215, 290, 260, 240, 480, 520, 540, 740, 580, 980, 540, 1230, 490, 1220, 280, 1030, 215, 800, 270, 930, 60, 1370, 60, 1370, 230, 1330, 500, 1230, 590, 900, 690, 620, 690, 250, 560, 130, 480, 190, 230)),
        (PAPER, 1, off(480, 222, 620, 262, 740, 285, 880, 262, 1040, 222, 1160, 250, 1222, 340, 1190, 450, 1040, 530, 860, 545, 740, 580, 640, 545, 440, 520, 320, 450, 275, 350, 320, 262, 400, 230)),
        (PAPER, 1, off(690, 90, 800, 90, 790, 180, 755, 300, 730, 300, 695, 180)),
        ((150, 70, 44), .8, off(75, 240, 180, 240, 215, 430, 190, 490, 100, 500, 60, 440), off(1320, 240, 1420, 240, 1430, 490, 1330, 490, 1300, 400)),
        ((112, 120, 60), .75, dot(110, 270, 40, 26), dot(1360, 270, 44, 28), dot(110, 460, 34, 30), dot(1390, 470, 34, 30), off(340, 110, 490, 90, 520, 130, 440, 150, 350, 185), off(1000, 100, 1100, 70, 1170, 120, 1165, 180, 1060, 140)),
        ((140, 104, 60), .7, off(580, 60, 700, 40, 740, 28, 800, 40, 920, 60, 900, 165, 800, 90, 680, 90, 590, 165)),
        ((160, 52, 36), .8, off(120, 520, 200, 520, 320, 600, 440, 650, 300, 650, 150, 600), off(1330, 530, 1385, 530, 1385, 645, 1200, 655, 1010, 650, 1200, 600)),
    ]
    color = tint(im.size, s, np.array([[PAPER] * 2] * 2), dabs, 7)
    dark = np.clip((np.asarray(im, float) - 60) / 165, 0, 1)[..., None]
    alpha = Image.fromarray(np.uint8(mask * 255)).filter(ImageFilter.GaussianBlur(.9))
    rgba = np.dstack([INK * (1 - dark) + color * dark, np.asarray(alpha, float)])
    out = Image.fromarray(rgba.clip(0, 255).astype(np.uint8), "RGBA")
    out = out.crop(out.getbbox())
    out.save(OUT / "title.webp", quality=82, alpha_quality=85, method=6)
    print("title", out.size, (OUT / "title.webp").stat().st_size // 1024, "KB")


def water():
    """Engraved water: fine lines that swell and thin out. Repeats without a seam."""
    W, H, GAP = 1200, 1000, 8
    y, x = np.mgrid[0:H, 0:W].astype(float)
    X, Y = x / W * 2 * np.pi, y / H * 2 * np.pi
    row = y + 1.5 * np.sin(2 * X + 3 * Y) + .7 * np.sin(5 * X - 2 * Y) + .4 * np.sin(9 * X + 7 * Y)
    swell = .5 + .22 * np.sin(X * 1 - 4 * Y + 1.3 * np.sin(2 * Y)) + .16 * np.sin(3 * X + 5 * Y) + .12 * np.sin(4 * X - 9 * Y)
    line = np.abs((row / GAP) % 1 - .5) * GAP  # 0 in the middle of each line
    ink = np.clip(.45 + 1.1 * np.clip(swell, 0, 1) - line, 0, 1) * (.3 + .34 * np.clip(swell, 0, 1))
    im = Image.fromarray(np.dstack([np.full((H, W), 38), np.full((H, W), 46), np.full((H, W), 36), ink * 255]).astype(np.uint8), "RGBA")
    im.save(OUT / "water.webp", quality=60, alpha_quality=60, method=6)
    print("water", (OUT / "water.webp").stat().st_size // 1024, "KB")


def giantkelp():
    """Lifts the plant off its yellowed page, folds and all."""
    im = Image.open(SCANS / "giantkelp.jpg").convert("RGB").resize((1500, 1121), Image.LANCZOS)
    page = np.asarray(im, float)
    clean = np.dstack([np.asarray(flatten(Image.fromarray(page[..., c].astype(np.uint8))), float) / 250 for c in range(3)])
    paint = 1 - clean.mean(2) * .5 - clean[..., 2] * .5
    alpha = Image.fromarray(np.uint8(ramp(.07, .2, paint) * 255))
    pen = ImageDraw.Draw(alpha)
    for box in ((0, 0, 70, 1121), (1430, 0, 1500, 1121), (1290, 480, 1330, 860), (0, 0, 1500, 52), (0, 1085, 1500, 1121)):  # Captions and stains
        pen.rectangle(box, fill=0)
    alpha = np.asarray(alpha.filter(ImageFilter.MedianFilter(3)), float) / 255
    y, x = np.mgrid[0:1121, 0:1500]
    plant = np.asarray(Image.fromarray(np.uint8(alpha * 255)).filter(ImageFilter.GaussianBlur(9)), float) / 255
    alpha *= ramp(.05, .3, plant)  # Dust and fold lines are thin, so a blur washes them out
    veins = sharp(im.convert("L"), 180)
    lines = (1 - np.asarray(veins, float) / np.asarray(veins.filter(ImageFilter.GaussianBlur(10)), float)).clip(0, .4) / .4
    green = np.array((140, 134, 58)) + (np.array((62, 66, 28)) - np.array((140, 134, 58))) * ramp(.2, .75, 1 - clean.mean(2))[..., None]
    rgb = green * (1 - lines * .9)[..., None]
    out = Image.fromarray(np.dstack([rgb, alpha * 255]).clip(0, 255).astype(np.uint8), "RGBA")
    out.crop(out.getbbox()).save(OUT / "giantkelp.webp", quality=70, alpha_quality=75, method=6)
    print("giantkelp", out.getbbox(), (OUT / "giantkelp.webp").stat().st_size // 1024, "KB")


def wash():
    """Watercolor that dried unevenly, for the water in the middle. Stretched way up, so it can be tiny."""
    rng = np.random.default_rng(8)
    cloud = lambda n: np.asarray(Image.fromarray(np.uint8(np.pad(rng.random((n, n)), 1, mode="wrap") * 255)).resize((240, 240), Image.BICUBIC), float) / 255
    v = .5 * cloud(4) + .3 * cloud(8) + .2 * cloud(19)
    ochre, pine = np.array((196, 170, 96)), np.array((74, 98, 68))
    rgb = ochre + (pine - ochre) * (v > .5)[..., None]
    Image.fromarray(np.dstack([rgb, np.clip(np.abs(v - .5) * 260, 0, 60)]).astype(np.uint8), "RGBA").save(OUT / "wash.webp", quality=70, method=6)


# ---- Jellyfish ----

def shapes(size, polygons=(), ribbons=(), wide=0, scale=1):
    """Hand-traced areas. ribbons: center lines of tentacles, thinning toward the tip."""
    big = Image.new("L", (size[0] * 2, size[1] * 2), 0)
    pen = ImageDraw.Draw(big)
    for p in polygons:
        pen.polygon([(x * 2 * scale, y * 2 * scale) for x, y in p], fill=255)
    if polygons:  # Rounds off the corners between traced points
        big = big.filter(ImageFilter.GaussianBlur(5 * scale)).point(lambda v: max(0, min(255, (v - 118) * 12)))
        pen = ImageDraw.Draw(big)
    for line in ribbons:
        p = np.array(line, float) * 2 * scale
        along = np.linspace(0, len(p) - 1, 60 * len(p))
        i = np.minimum(along.astype(int), len(p) - 2)
        s = (along - i)[:, None]
        a, b, c, d = (p[np.clip(i + n, 0, len(p) - 1)] for n in (-1, 0, 1, 2))
        curve = b + .5 * s * (c - a + s * (2 * a - 5 * b + 4 * c - d + s * (3 * (b - c) + d - a)))  # Runs smoothly through every point
        for a, (px, py) in zip(along / along[-1], curve):
            half = wide * scale * (1 - .8 * ramp(.86, 1, a))
            pen.ellipse((px - half, py - half, px + half, py + half), fill=255)
    return np.asarray(big.resize(size, Image.LANCZOS), float) / 255


def jelly(name, line, color, alpha):
    """line: how much ink, 0 to 1. Saved lying on its side with the bell to the left, like a fish swimming left."""
    ys, xs = np.nonzero(alpha > .06)
    box = slice(ys.min(), ys.max() + 1), slice(xs.min(), xs.max() + 1)
    ink = Image.fromarray(np.uint8((1 - line[box]).clip(0, 1) * 255)).rotate(90, expand=True)
    paint = Image.fromarray(np.dstack([color[box], alpha[box] * 255]).clip(0, 255).astype(np.uint8), "RGBA").rotate(90, expand=True)
    size = 1150, round(1150 * ink.height / ink.width)
    texts = [data(ink.resize(size, Image.LANCZOS), quality=66, method=6), data(paint.resize(size, Image.LANCZOS), quality=62, alpha_quality=70, method=6)]
    (OUT / f"{name}.js").write_text(f'fishArt("{name}", "{texts[0]}", "{texts[1]}");\n', encoding="ascii", newline="\n")
    print(f"{name}: shape {ink.width / ink.height:.2f}, {sum(map(len, texts)) // 1024} KB")  # The shape goes into rising.js


def fade(h, w, top, middle, end):
    """Color from the top of the bell, through the middle, to the tips."""
    v = np.linspace(0, 1, h)[:, None, None]
    top, middle, end = (np.array(c, float) for c in (top, middle, end))
    return np.broadcast_to(top + (middle - top) * ramp(0, .4, v) + (end - middle) * ramp(.4, 1, v), (h, w, 3)).copy()


def pelagia():
    page = Image.open(SCANS / "pelagia.jpg").convert("L")
    w, h = page.size
    im = flatten(page.crop((int(.11 * w), int(.455 * h), int(.5 * w), int(.81 * h))))
    im = im.resize((1100, im.height * 1100 // im.width), Image.LANCZOS)
    w, h = im.size
    line = 1 - ramp(70, 205, np.asarray(sharp(im), float))
    frill = shapes((w, h), [[(x + a * np.cos(q), low - 50 + 50 * np.sin(q)) for q in np.linspace(0, 6.28, 24)] for x, low, a in ((226, 474, 21), (274, 482, 24), (335, 492, 29), (427, 498, 40), (533, 498, 42), (623, 478, 28), (680, 465, 21), (736, 456, 21))])
    bell = outline(im, 3, 205) * np.maximum(ramp(446, 404, np.arange(h))[:, None], frill)
    arms = shapes((w, h), [
        [(405, 490), (490, 490), (490, 650), (455, 730), (410, 860), (370, 980), (350, 1080), (320, 1220), (290, 1300), (250, 1430), (217, 1535), (213, 1450), (225, 1280), (243, 1120), (285, 960), (340, 800), (385, 680)],
        [(430, 490), (560, 490), (560, 700), (545, 900), (540, 1010), (505, 1130), (485, 1220), (440, 1310), (408, 1400), (395, 1480), (375, 1532), (362, 1290), (385, 1160), (430, 1020), (462, 880), (470, 760), (430, 640)],
        [(560, 490), (600, 490), (620, 700), (640, 900), (650, 1060), (655, 1180), (665, 1330), (690, 1430), (735, 1500), (660, 1445), (615, 1350), (590, 1230), (570, 1160), (565, 1000), (560, 850), (520, 700)],
        [(560, 490), (600, 560), (640, 750), (690, 890), (760, 1070), (850, 1200), (905, 1290), (933, 1380), (870, 1330), (800, 1265), (745, 1195), (690, 1150), (640, 1010), (600, 850), (560, 700)]])
    threads = shapes((w, h), ribbons=[
        [(240, 470), (235, 540), (230, 600), (205, 680), (190, 760), (188, 860), (190, 960), (185, 1050), (140, 1150), (90, 1240), (70, 1310), (78, 1420), (85, 1490), (103, 1550), (98, 1585)],
        [(262, 485), (265, 600), (258, 700), (235, 790), (190, 860), (140, 920), (122, 1010), (110, 1090), (88, 1160), (90, 1225), (105, 1280), (145, 1360), (157, 1420), (152, 1500)],
        [(378, 440), (365, 520), (362, 640), (366, 760), (358, 870), (340, 960), (325, 1060), (335, 1150), (365, 1240), (410, 1340), (440, 1420), (452, 1500), (452, 1600)],
        [(354, 680), (300, 770), (245, 870), (225, 960), (232, 1050), (245, 1110)], [(290, 1280), (312, 1350), (310, 1420), (290, 1500), (282, 1600)],
        [(582, 430), (600, 520), (615, 640), (625, 760), (650, 870), (667, 960), (655, 1050), (615, 1140), (575, 1240), (555, 1330), (560, 1430), (590, 1520), (622, 1590), (634, 1665)],
        [(708, 460), (703, 540), (708, 640), (727, 740), (734, 860), (722, 960)],
        [(722, 460), (732, 560), (750, 650), (772, 740), (778, 860), (795, 950), (785, 1080), (755, 1180), (752, 1260), (785, 1360), (850, 1430), (878, 1500), (852, 1590)],
        [(550, 1100), (538, 1170), (530, 1270), (490, 1370), (455, 1440), (430, 1480), (420, 1530), (385, 1620)], [(630, 1400), (575, 1480), (540, 1540), (515, 1625)]], wide=9)
    color = fade(h, w, (226, 178, 176), (232, 196, 184), (214, 150, 148))
    inner = shapes((w, h), [[(228, 330), (235, 250), (280, 165), (350, 115), (450, 92), (560, 95), (650, 140), (700, 220), (716, 330), (716, 440), (240, 440)]])
    color += (np.array((186, 108, 134)) - color) * (.55 * blur(inner, 5))[..., None]
    color += (np.array((178, 92, 112)) - color) * (.8 * threads)[..., None]
    dust = np.zeros((h, w))
    ImageDraw.Draw(spot := Image.new("L", (w, h), 0)).ellipse((315, 1470, 340, 1500), fill=255)
    line = np.where(np.asarray(spot) > 0, dust, line) * ramp(1010, 930, np.arange(w))
    alpha = np.maximum(np.maximum(.52 * blur(bell.astype(float), 1.2) + .16 * inner * bell, .74 * arms), .85 * threads)
    jelly("pelagia", line, color, np.maximum(alpha, line))


def figuier(scan, x0, y0, x1, y1):
    """A plate from The Ocean World. Traced points are in thousandths of the page's width."""
    page = Image.open(SCANS / f"{scan}.jpg").convert("L")
    k = page.width / 1000
    im = sharp(page.crop([int(n * k) for n in (x0, y0, x1, y1)]), 90)
    im = im.resize((1100, im.height * 1100 // im.width), Image.LANCZOS)
    at = lambda text: [tuple(float(n) - o for n, o in zip(p.split(","), (x0, y0))) for p in text.split()]
    return im, im.size, 1100 / (x1 - x0), at


def aurelia():
    im, (w, h), k, at = figuier("aurelia", 165, 515, 865, 1000)
    bell = shapes((w, h), [at("181,648 183,640 200,615 225,590 250,575 280,562 300,553 350,542 400,534 450,531 500,530 550,533 600,540 650,550 700,560 750,573 790,590 815,610 835,635 846,655 849,668 840,678 820,688 800,695 775,700 750,708 715,712 680,714 640,716 600,722 560,725 520,725 490,722 440,722 400,720 370,715 345,708 310,706 285,703 262,695 245,686 225,680 205,670 190,660")], scale=k)
    arms = shapes((w, h), [at(p) for p in (
        "395,712 375,745 362,765 350,785 345,800 325,807 305,815 298,830 296,850 287,868 270,874 255,868 243,862 232,867 222,876 212,880 222,888 235,884 255,882 275,888 300,886 313,875 322,860 330,845 345,833 365,826 380,815 387,795 395,780 410,765 430,752 435,712",
        "460,712 452,745 445,765 438,790 440,810 448,830 450,850 442,870 428,888 420,905 410,920 403,940 395,955 388,965 395,968 410,960 418,945 428,930 440,912 450,892 465,878 478,862 485,845 484,825 475,808 470,790 475,770 488,745 490,712",
        "495,712 497,760 510,785 525,805 535,825 548,840 555,855 548,872 535,885 528,900 530,918 542,935 555,950 545,962 537,975 542,988 550,985 548,975 560,970 572,958 575,942 568,925 560,905 562,888 566,870 563,850 567,835 570,815 565,798 552,783 535,772 520,765 515,712",
        "558,712 562,755 575,780 595,800 615,815 632,830 637,850 632,870 632,890 640,910 645,930 643,945 652,958 665,966 670,980 677,975 675,960 665,945 658,930 663,915 665,895 658,880 655,865 663,848 668,830 665,805 655,785 640,770 625,757 610,745 595,712")], scale=k)
    hem = shapes((w, h), [at("181,645 262,690 345,702 440,716 520,718 640,710 750,702 820,682 846,664 840,738 790,756 740,766 670,776 600,781 520,786 450,777 340,769 290,767 255,750 222,738 185,734")], scale=k)
    # The fringe is white threads over sideways hatching. Averaging downward leaves only what runs up and down.
    tone = np.asarray(im, float) / 255
    n = int(15 * k)
    down = np.cumsum(np.pad(tone, ((n, n), (0, 0)), mode="edge"), 0)
    down = (down[2 * n:] - down[:-2 * n]) / (2 * n)
    fringe = ramp(.015, .13, down - blur(down, 7)) * blur(hem, 3)
    solid = np.maximum(bell, arms)
    line = (1 - ramp(45, 200, np.asarray(im, float))) * .78 * solid
    color = fade(h, w, (240, 226, 204), (240, 214, 198), (228, 178, 160))
    rings = shapes((w, h), [[(x + rx * np.cos(q), y + 17 * np.sin(q)) for q in np.linspace(0, 6.28, 40)] for x, y, rx in ((405 - 165, 566 - 515, 31), (490 - 165, 570 - 515, 42), (580 - 165, 565 - 515, 34))], scale=k)
    color += (np.array((196, 104, 128)) - color) * (.72 * blur(rings, 4) * bell)[..., None]
    color += (np.array((206, 132, 124)) - color) * (.5 * blur(arms * (1 - bell), 10))[..., None]
    jelly("aurelia", line, color, np.maximum(np.maximum(.86 * bell, .93 * arms), .85 * fringe * (1 - solid)))


def rhizostoma():
    im, (w, h), k, at = figuier("rhizostoma", 270, 370, 735, 1120)
    bell = shapes((w, h), [at("293,532 296,508 310,480 330,455 355,432 380,416 410,401 440,391 470,384 500,382 530,383 560,387 590,397 615,408 640,421 660,437 680,457 697,478 710,500 718,520 722,538 712,541 700,537 640,536 600,534 405,537 370,541 330,537 305,533")], scale=k)
    ruffles = shapes((w, h), [
        at("405,530 430,505 445,490 560,487 585,510 600,530 622,557 610,562 597,555 594,580 580,591 568,582 555,575 530,578 515,575 500,562 480,578 464,582 452,570 432,574 420,583 409,572 402,581 390,581 400,560"),
        at("412,662 395,660 380,675 372,690 362,705 358,730 352,745 344,765 340,790 340,830 352,838 370,836 384,825 395,834 412,830 412,845 420,858 435,865 450,864 462,860 475,862 482,850 484,838 498,835 500,860 510,872 520,878 535,877 542,880 550,892 560,893 572,880 576,865 578,835 590,845 597,860 610,870 620,870 627,858 628,840 640,848 655,860 665,863 675,860 684,850 687,830 690,800 686,770 682,745 676,720 670,705 660,690 650,672 640,662 625,658 605,660 595,690 450,690")], scale=k)
    trunk = shapes((w, h), [at("450,575 440,605 425,640 410,668 440,720 620,700 605,660 595,640 583,615 575,590 560,578 500,562 465,582")], scale=k)
    tips = shapes((w, h), ribbons=[at(p) for p in (
        "348,832 340,870 323,900 313,930 311,980 311,1005 298,1030 282,1058", "430,860 400,895 370,925 352,960 349,1000 350,1040 347,1078", "393,830 391,870 400,905 401,930 397,955 387,985 375,1022",
        "468,856 466,900 458,940 438,970 417,1000 412,1030 402,1058", "523,872 529,910 528,950 512,985 500,1015 499,1050 504,1085 508,1108", "561,885 565,930 567,960 561,1000 557,1040 556,1070 554,1095",
        "619,862 621,900 613,935 607,970 612,1005 619,1035 620,1063", "669,855 677,900 675,950 673,990 683,1020 697,1045 697,1066")], wide=10.6, scale=k)
    alpha = np.maximum.reduce([.93 * bell, ruffles, trunk, .95 * tips])
    line = (1 - ramp(50, 200, np.asarray(im, float))) * (.86 - .22 * blur(tips * (1 - ruffles), 4))
    color = fade(h, w, (244, 214, 186), (236, 190, 148), (226, 164, 128))
    color += (np.array((205, 134, 108)) - color) * (.55 * blur(ruffles * (1 - bell), 26))[..., None]
    color += (np.array((178, 104, 112)) - color) * (.6 * blur(tips * (1 - ruffles), 8))[..., None]
    jelly("rhizostoma", line, color, alpha)


for make in (verne, frame, water, giantkelp, wash, pelagia, aurelia, rhizostoma):
    if not ONLY or make.__name__ in ONLY:
        make()
