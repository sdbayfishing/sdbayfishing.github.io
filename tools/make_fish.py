"""Cuts fish out of scans of 1800s engravings and colors them by hand-tinting, the way it was done in the 1700s.

Usage: python tools/make_fish.py <folder of scans> [fish ...]   (needs Pillow and numpy)

Scans are named <name>.jpg. Plain numbers are the "FMIB" numbers on Wikimedia Commons. A letter and a number is
a page scan at the Internet Archive (page n<number> of the book): m = fishesofnorthmid04jord,
b = guidetostudyoffi02jord, g = fisheriesfisheryx01good, p = memoirsofmuseumo3602harv, c = germancarpinunit00cole.

Every fish comes out twice. art/fish/<name>.webp is the small one for the lists. art/fish/big/<name>.js holds the fine one
for the closeup: the ink at the scan's full detail and the paint on its own, so it can be stamped first and painted after.
It's a script because a page opened straight from a folder may not hand picture files to the graphics card.

The eyes are painted fresh, since the old printers left them gray. Where they sit and their colors are in bodies.js.
"""
import base64
import io
import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

INK = np.array((30, 24, 17.))
PAPER = np.array((238, 226, 196.))
SCANS = Path(sys.argv[1])
ONLY = sys.argv[2:]
SMALL = 640
OUT = Path(__file__).resolve().parent.parent / "art" / "fish"


def ramp(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def blur(a, r):
    return np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)), float) / 255


# ---- Cutting out ----

def flatten(im):
    """Evens out the paper: page shadows and yellowing go, only the ink stays."""
    small = im.resize((im.width // 8, im.height // 8), Image.BILINEAR)
    for _ in range(4):
        small = small.filter(ImageFilter.MaxFilter(9))
    paper = np.asarray(small.filter(ImageFilter.GaussianBlur(12)).resize(im.size, Image.BICUBIC), float)
    return Image.fromarray(np.clip(np.asarray(im, float) / np.maximum(paper, 60) * 250, 0, 255).astype(np.uint8))


def middle(mask):
    """Only the piece in the middle of the picture, so scale bars and captions fall away."""
    h, w = mask.shape
    small = Image.fromarray((mask * 255).astype(np.uint8)).resize((w // 4, h // 4), Image.BILINEAR).point(lambda v: 255 if v > 90 else 0)
    ys, xs = np.nonzero(np.asarray(small))
    k = np.argmin((ys - small.height / 2) ** 2 + (xs - small.width / 2) ** 2)
    ImageDraw.floodfill(small, (int(xs[k]), int(ys[k])), 128)
    near = small.point(lambda v: 255 if v == 128 else 0).filter(ImageFilter.MaxFilter(3)).resize((w, h), Image.NEAREST)
    return mask & (np.asarray(near) > 0)


def outline(im, seal, white):
    """True where the animal is: everywhere the paper can't reach from the edge.
    white: anything lighter counts as paper. seal: closes gaps up to that many pixels in a faint outline."""
    big = Image.new("L", (im.width + 40, im.height + 40), 255)
    big.paste(im, (20, 20))
    dark = big.filter(ImageFilter.MedianFilter(3)).point(lambda v: 1 if v < white else 255).filter(ImageFilter.MinFilter(seal))
    ImageDraw.floodfill(dark, (0, 0), 0, thresh=60)
    paper = Image.fromarray(((np.asarray(dark) == 0) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(seal))
    return middle(np.asarray(paper)[20:-20, 20:-20] == 0)


def hollows(im, seeds, white, seal=3):
    """Paper you can see through the animal, like the water between a lobster's legs. It's poured in from each seed."""
    dark = im.point(lambda v: 1 if v < white else 255).filter(ImageFilter.MinFilter(seal))
    for x, y in seeds:
        spot = int(x * im.width), int(y * im.height)
        if dark.getpixel(spot) == 255:
            ImageDraw.floodfill(dark, spot, 128)
    poured = dark.point(lambda v: 255 if v == 128 else 0).filter(ImageFilter.MaxFilter(seal))
    return np.asarray(poured.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.MinFilter(3))) > 0  # Swallows stray dots


def cut(scan, crop=None, seal=5, white=235, channel=None, turn=0, wipe=(), flat=False, even=0, gaps=(), trim=(), mend=()):
    im = Image.open(SCANS / f"{scan}.jpg").convert("RGB")
    im = im.getchannel(channel) if channel else im.convert("L")
    if crop:
        w, h = im.size
        im = im.crop((int(crop[0] * w), int(crop[1] * h), int(crop[2] * w), int(crop[3] * h)))
    if flat:
        im = flatten(im)
    for spot in wipe:  # Things too close to the animal to fall away by themselves
        ImageDraw.Draw(im).polygon([(x * im.width, y * im.height) for x, y in spot], fill=255)
    if turn:
        im = im.rotate(turn, Image.BICUBIC, expand=True, fillcolor=int(np.percentile(np.asarray(im), 90)))
    fine = im
    im = im.resize((1400, round(im.height * 1400 / im.width)), Image.LANCZOS)
    mask = outline(im, seal, white)
    if even:
        mask = middle(blur(mask.astype(float), even) > .5)
    ys, xs = np.nonzero(mask)
    box = slice(ys.min(), ys.max() + 1), slice(xs.min(), xs.max() + 1)
    k = fine.width / 1400
    fine = fine.crop([round(n * k) for n in (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)])
    mask, w, h = mask[box].copy(), fine.width, fine.height
    if gaps:
        mask &= ~hollows(im.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)), gaps, white)
    for spot in trim:  # Scraps of another drawing that stick to the outline
        scrap = Image.new("L", mask.shape[::-1], 0)
        ImageDraw.Draw(scrap).polygon([(x * scrap.width, y * scrap.height) for x, y in spot], fill=255)
        mask &= np.asarray(scrap) == 0
    for x0, y0, x1, y1, half, away in mend:  # A line across the animal gets covered with skin from right beside it
        band = Image.new("L", fine.size, 0)
        ImageDraw.Draw(band).line([(x0 * w, y0 * h), (x1 * w, y1 * h)], fill=255, width=round(2 * half * h))
        fine.paste(ImageChops.offset(fine, 0, round(away * h)), (0, 0), band.filter(ImageFilter.GaussianBlur(2)))
    return mask, np.asarray(im, float)[box], fine


# ---- Coloring ----

def body(mask, marks):
    """Top and bottom of the body in every column, leaving the fins out.
    marks: top edge at 30, 40, 50, 60 and 70% of the length / bottom edge at the same places / where the tail fin starts,
    all in percent of the picture."""
    h, w = mask.shape
    tops, bottoms, (tail,) = [[float(n) / 100 for n in part.split()] for part in marks.split("/")]
    column = lambda u: np.nonzero(mask[:, int(u * w)])[0]
    at = [0, .03, .08, .14, .2]
    head = [column(max(u, .004)) for u in at]
    end = column(tail - .01)
    at += [.3, .4, .5, .6, .7, tail, 1]
    x = np.arange(w) / w
    n = w // 24 | 1
    kernel = np.hanning(n + 2)[1:-1]
    line = lambda a: np.convolve(np.pad(np.interp(x, at, a) * h, n // 2, mode="edge"), kernel / kernel.sum(), "valid")
    return line([c[0] / h for c in head] + tops + [end[0] / h] * 2), line([c[-1] / h for c in head] + bottoms + [end[-1] / h] * 2), tail


# ---- Eyes ----

def eyes(name):
    """Where the eyes are, from bodies.js, so the page and this script always agree."""
    row = re.search(rf'"{name}": .*?eye: "([^"]+)"', (OUT.parent.parent / "bodies.js").read_text("utf-8"))
    for one in row[1].split(", ") if row else ():
        x, y, a, b, color, *kind = one.split()
        yield *(float(n) / 100 for n in (x, y, a, b)), [int(color[n:n + 2], 16) for n in (1, 3, 5)], (kind or [""])[0]


def paint_eye(size, eye):
    """One eye: the ink, the paint, and how much of each to lay over the drawing. Drawn four times too big, then shrunk."""
    (w, h), (x, y, a, b, color, kind), rng = size, eye, np.random.default_rng(7)
    x, y, a, b = x * w, y * h, a * w, b * h
    box = [int(x - 1.2 * a) - 1, int(y - 1.2 * b) - 1, int(x + 1.2 * a) + 2, int(y + 1.2 * b) + 2]
    n = 4
    py, px = (np.mgrid[0:(box[3] - box[1]) * n, 0:(box[2] - box[0]) * n] + .5) / n
    px, py = px + box[0] - x, py + box[1] - y
    r, turn, up, m = np.hypot(px / a, py / b), np.arctan2(py / b, px / a), -py / b, min(a, b)
    soft = 1.1 / m  # About a pixel
    wide, tall = {"slit": (.86, .56), "bead": (9, 9)}.get(kind, (.53, .53))
    wide = min(wide, .62 * a / m)
    pupil = np.hypot(px / (wide * m), py / (tall * m))
    gl = min(tall, .55) * m  # The glint of light, always from the upper left
    glint = np.hypot(px + .42 * gl, py + .42 * gl) / (.3 * gl)
    spark = np.hypot(px - .42 * gl, py - .46 * gl) / (.11 * gl)

    # Ink: a rim that's heavier on top, like the shadow of a brow, then fine pen lines running in toward the pupil
    wave = .012 * np.sin(3 * turn + 1) + .008 * np.sin(7 * turn)  # No hand draws a perfect circle
    ink = ramp(.915 - .085 * up, .945 - .07 * up, r + wave) * ramp(1.09, 1.03, r)
    for spacing, start, end, weight in ((4.2, .58, 1, .75), (6.1, .74, 1, .9), (7.3, .36, .72, .4)):
        lines = max(14, int(2 * np.pi * m / spacing))
        at = ((turn + .16 * (r - .8)) / (2 * np.pi) % 1) * lines
        which = at.astype(int) % lines
        from_, to, bold, off = (rng.random((4, lines)) * np.array([[.2], [.16], [.13], [.3]]) + np.array([[start], [end - .16], [.1], [-.15]]))[:, which]
        ink = np.maximum(ink, ramp(bold + .1, bold, np.abs(at % 1 - .5 + off)) * ramp(from_, from_ + .05, r) * ramp(to + .05, to, r) * weight * (.62 + .38 * np.clip(up + .4, 0, 1)))
    ink = np.maximum(ink, ramp(1 + soft, 1 - soft, pupil))
    if kind == "bead":
        ink = ramp(1.02 + soft, 1.02 - soft, r + wave)
        ink *= 1 - .6 * ramp(.5, .8, r) * ramp(.98, .84, r) * ramp(.2, .9, np.cos(turn - .9))  # Light curling around the far side
    ink *= 1 - ramp(1 + 3 * soft, 1 - soft, glint)
    ink *= 1 - .75 * ramp(1.2 + 6 * soft, 1 - soft, spark)

    # Paint: bright near the pupil and at the bottom, deeper at the rim and under the brow
    glow = (.92 - .15 * up) * (1 - .34 * ramp(.66, 1, r)) * (1 + .1 * np.sin(2.3 * turn + 2) * ramp(.4, .8, r))
    color = np.array(color, float) + (PAPER - np.array(color, float)) * (.12 + .3 * ramp(1.5, 1.05, pupil))[..., None]
    color = color * glow[..., None]
    color += (np.array((255, 250, 238.)) - color) * np.maximum(ramp(1.9, 1.5, glint), ramp(2.6, 1.8, spark))[..., None]
    over = ramp(1.03, .98, r)
    shrink = lambda v: v.reshape(v.shape[0] // n, n, v.shape[1] // n, n, *v.shape[2:]).mean((1, 3))
    return box, shrink(ink), shrink(color.clip(0, 255)), shrink(over)


def fish(name, scan, back, side, belly, fin, marks, low=60, high=225, strength=.95, patches=(), gamma=1, **how):
    """Thin watercolor over black ink, a little uneven. Colors run from the back, over the side, to the belly.
    patches: dabs of another color, as (x, y, half width, half height, color, how much), in shares of the picture."""
    if ONLY and name not in ONLY:
        return
    mask, ink, fine = cut(scan, **how)
    h, w = mask.shape
    y, x = np.mgrid[0:h, 0:w].astype(float)
    u = x / w
    rng = np.random.default_rng(1)
    cloud = lambda n: np.asarray(Image.fromarray((rng.random((max(2, h * n // w) + 1, n)) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC), float) / 255 - .5
    if marks:
        top, bottom, tail = body(mask, marks)
        soft = w * .012
        wobble = cloud(20) * soft * 1.6
        fins = np.maximum(ramp(-soft, soft, top - y + wobble), ramp(-soft, soft, y - bottom + wobble))
        fins = np.maximum(fins, ramp(tail - .02, tail + .05, u + .03 * cloud(8))) * ramp(.13, .19, u)
    else:
        columns, full, n = np.arange(w), mask.any(0), w // 10 | 1
        edge = lambda a: np.convolve(np.pad(np.interp(columns, columns[full], a[full]), n // 2, mode="edge"), np.ones(n) / n, "valid")
        top, bottom, fins = edge(np.argmax(mask, 0).astype(float)), edge(h - np.argmax(mask[::-1], 0).astype(float)), np.zeros((h, w))
    v = (y - top) / np.maximum(bottom - top, 1) + .12 * cloud(9)
    back, side, belly, fin = (np.array(c, float) for c in (back, side, belly, fin))
    color = back + (side - back) * ramp(.08, .45, v)[..., None]
    color += (belly - color) * ramp(.52, .88, v)[..., None]
    color += (fin - color) * fins[..., None]
    for px, py, rx, ry, dab, much in patches:
        r = np.sqrt(((u - px) / rx) ** 2 + ((y / h - py) / ry) ** 2) + .25 * cloud(14)
        color += (np.array(dab, float) - color) * (much * (1 - ramp(.75, 1.15, r)))[..., None]
    pool = np.clip(1 - blur(mask.astype(float), w / 110), 0, .5)  # Paint gathers at the edges
    wet = np.clip(strength * (.86 + .26 * cloud(7) + .22 * cloud(30) + .35 * pool), 0, 1)[..., None]
    wash = PAPER * (1 - wet + wet * color / 255)
    edge = Image.fromarray(np.uint8(blur(mask.astype(float), 1.1) * 255))
    for eye in eyes(name):
        (x0, y0, x1, y1), _, color, over = paint_eye((w, h), eye)
        wash[y0:y1, x0:x1] += (color - wash[y0:y1, x0:x1]) * over[..., None]
    paint = Image.fromarray(wash.clip(0, 255).astype(np.uint8), "RGB")
    size = min(1700, max(1300, fine.width))
    size = size, round(size * h / w)
    fine = fine.resize(size, Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.6, 110, 2))
    tone = np.clip((np.asarray(fine, float) - low) / (high - low), 0, 1) ** gamma
    for eye in eyes(name):
        (x0, y0, x1, y1), line, _, over = paint_eye(size, eye)
        tone[y0:y1, x0:x1] += (1 - line - tone[y0:y1, x0:x1]) * over
    ink = Image.fromarray(np.uint8(tone * 255))

    paint.putalpha(edge)
    texts = [data(ink, quality=72, method=6), data(paint.resize((900, round(900 * h / w)), Image.LANCZOS), quality=60, alpha_quality=80, method=6)]
    (OUT / "big").mkdir(exist_ok=True)
    (OUT / "big" / f"{name}.js").write_text(f'fishArt("{name}", "{texts[0]}", "{texts[1]}");\n', encoding="ascii", newline="\n")

    both = np.asarray(paint.convert("RGB").resize(size, Image.BICUBIC), float) * tone[..., None] + INK * (1 - tone[..., None])
    small = Image.fromarray(both.astype(np.uint8)).convert("RGB")
    small.putalpha(edge.resize(size, Image.BICUBIC))
    small = small.resize((SMALL, round(SMALL * h / w)), Image.LANCZOS)
    small = Image.merge("RGBA", (*small.convert("RGB").filter(ImageFilter.UnsharpMask(1.3, 135, 1)).split(), small.getchannel("A")))
    small.save(OUT / f"{name}.webp", quality=86, alpha_quality=85, method=6)
    print(f"{name}: shape {w / h:.2f}, {sum(map(len, texts)) // 1024} KB")  # The shape goes into fishes.js


def data(im, **how):
    file = io.BytesIO()
    im.save(file, "WEBP", **how)
    return "data:image/webp;base64," + base64.b64encode(file.getvalue()).decode()


def page(*args, **how):
    """A picture from a gray book page."""
    fish(*args, **{"flat": True, "white": 232, **how})


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    # name, scan, back, side, belly, fins, body marks
    page("spotted-bass", "m664", (150, 122, 70), (204, 174, 108), (244, 226, 182), (212, 170, 92), "28 29 29 33 43/75 76 76 71 67/79", crop=(0, 0.08, 1, 0.308), low=95, high=235)
    fish("sand-bass", "34301", (136, 134, 108), (196, 186, 146), (248, 238, 214), (200, 180, 116), "26 26 28 32 40/70 72 68 64 62/78", seal=7, patches=[(0.24, 0.42, 0.03, 0.2, (104, 98, 76), 0.6), (0.36, 0.42, 0.03, 0.2, (104, 98, 76), 0.6), (0.48, 0.42, 0.03, 0.2, (104, 98, 76), 0.6), (0.6, 0.42, 0.03, 0.2, (104, 98, 76), 0.6), (0.71, 0.42, 0.03, 0.2, (104, 98, 76), 0.6)])
    fish("kelp-bass", "51029", (104, 112, 62), (178, 160, 84), (242, 222, 158), (206, 162, 66), "22 22 25 30 35/70 71 68 63 57/77")
    fish("halibut", "41962", (178, 142, 88), (192, 156, 100), (178, 142, 88), (200, 160, 100), None, white=205, high=190, low=40)
    fish("corvina", "50982", (104, 142, 158), (208, 218, 212), (252, 244, 226), (240, 204, 110), "20 20 23 29 39/71 74 73 69 63/82")
    fish("white-seabass", "44625", (112, 132, 148), (206, 212, 206), (252, 246, 232), (176, 176, 164), "19 17 21 30 45/82 84 84 82 76/88", channel="G", white=200, gamma=0.6, low=20)
    fish("yellowfin-croaker", "52035", (122, 150, 140), (214, 208, 164), (252, 240, 212), (244, 200, 92), "25 26 29 35 44/75 77 75 68 62/80", seal=3, patches=[(0.3, 0.57, 0.07, 0.09, (244, 200, 92), 0.8)])
    fish("spotfin-croaker", "50996", (124, 146, 146), (212, 210, 186), (252, 242, 220), (214, 186, 122), "21 23 26 32 40/70 71 71 65 60/80")
    fish("black-croaker", "50984", (92, 78, 102), (158, 132, 142), (218, 194, 180), (112, 94, 112), "16 18 23 31 39/74 76 76 72 64/83")
    fish("white-croaker", "50995", (158, 146, 104), (222, 208, 164), (252, 242, 222), (230, 198, 118), "24 23 25 29 34/73 74 72 68 60/84")
    page("queenfish", "50988", (108, 142, 164), (214, 222, 218), (252, 246, 230), (242, 206, 100), "22 22 23.5 28 38/73 74.5 74 70 64/83")
    page("black-perch", "m744", (122, 82, 58), (184, 124, 76), (238, 184, 116), (150, 98, 72), "16 14 16 22 32/76 78 77 71 62/79", crop=(0, 0.515, 1, 0.765), patches=[(0.02, 0.5, 0.035, 0.08, (238, 160, 70), 0.7)])
    fish("rubberlip-perch", "50941", (124, 122, 116), (192, 176, 144), (242, 222, 182), (176, 148, 110), "12 12 15 22 30/77 79 77 69 59/83", crop=(0, 0.02, 1, 0.84), white=228, patches=[(0.02, 0.48, 0.035, 0.07, (240, 170, 150), 0.8)])
    page("pile-perch", "m748", (98, 102, 112), (182, 186, 182), (246, 238, 220), (126, 116, 116), "11 11 14 21 33/77 78 76 67 58.5/82", crop=(0, 0.09, 1, 0.352))
    fish("rainbow-perch", "52049", (156, 86, 58), (228, 152, 84), (246, 206, 142), (230, 128, 56), "15 16 19 27 39.5/84 86 86 86 82/85", crop=(0, 0, 1, 0.86), white=205, patches=[(0.12, 0.55, 0.1, 0.05, (110, 160, 180), 0.7)])
    fish("shiner-perch", "39340", (110, 132, 108), (208, 214, 186), (252, 244, 222), (216, 202, 150), "18 17 20 27 37/78 80 79 72 65/83", white=215, crop=(0, 0, 1, 0.93), patches=[(0.33, 0.42, 0.018, 0.2, (246, 204, 70), 0.9), (0.44, 0.42, 0.018, 0.2, (246, 204, 70), 0.9), (0.55, 0.42, 0.018, 0.18, (246, 204, 70), 0.9)])
    fish("opaleye", "51006", (82, 102, 68), (134, 148, 96), (192, 188, 134), (98, 112, 80), "10 9 12 18 30/76 78 78 74 63/81", patches=[(0.078, 0.45, 0.024, 0.05, (80, 176, 200), 1)])
    fish("halfmoon", "51007", (72, 98, 130), (134, 158, 178), (218, 222, 216), (94, 114, 140), "11 10 13 19 30/75 78 77 68 57/82")
    fish("sargo", "38074", (122, 126, 116), (200, 194, 168), (246, 234, 208), (158, 142, 104), "16 16 19 30 45/73.5 75 75 72 65/79", white=205, patches=[(0.44, 0.36, 0.024, 0.26, (70, 64, 58), 0.8)])
    fish("barracuda", "51049", (102, 122, 130), (208, 216, 210), (252, 246, 230), (232, 200, 104), "33 31 30 31 33/72 73 72 70 66/88")
    fish("bonito", "50946", (58, 104, 136), (188, 208, 212), (252, 248, 234), (98, 116, 130), "23 22 23 27 33/84 85 84 79 72/87")
    fish("mackerel", "50944", (44, 132, 128), (172, 210, 194), (252, 246, 228), (162, 158, 116), "30 28 28 29 36/76 77 75 71 65/88", crop=(0, 0.04, 1, 1))
    page("jack-mackerel", "m564", (74, 128, 124), (206, 218, 204), (252, 246, 228), (226, 194, 102), "25 25 25.5 30 37.5/74 77 75 70 64/81", crop=(0, 0.59, 0.97, 0.828), wipe=[[(0, 0), (0.07, 0), (0.07, 0.33), (0.034, 0.4), (0.022, 0.46), (0.02, 0.52), (0.03, 0.57), (0.07, 0.655), (0.07, 1), (0, 1)]])
    fish("topsmelt", "g396", (96, 142, 114), (212, 224, 210), (252, 248, 234), (214, 200, 146), "24 24 26 30 35/69 70 67 62 58/84", crop=(0.03, 0.05, 0.385, 0.93), turn=-90, white=243, flat=True, even=3)
    fish("jacksmelt", "51053", (78, 120, 134), (206, 220, 218), (252, 248, 234), (226, 196, 104), "17 16 16 17 21/74 75 75 68 60/83")
    page("bonefish", "m420", (118, 142, 132), (214, 220, 206), (252, 248, 234), (214, 192, 140), "35.5 34 34 36 42/82 82 80.5 77 71/85", crop=(0, 0.075, 0.97, 0.272))
    page("mullet", "m536", (84, 108, 122), (190, 202, 196), (250, 242, 224), (182, 168, 132), "28 25 25 28 33/76 77 76 72 66/81", crop=(0, 0.32, 1, 0.523))
    page("needlefish", "m516", (66, 136, 116), (202, 220, 206), (252, 248, 234), (158, 166, 132), "18 17 17 19 22/52 56 59 61 59/91", crop=(0, 0.09, 0.97, 0.185))
    page("anchovy", "m432", (66, 118, 138), (208, 220, 218), (252, 248, 236), (214, 204, 168), "29 27 28 30 33/78 80 79 76 70/88", crop=(0, 0.1, 1, 0.262))
    page("turbot", "m1034", (132, 130, 92), (158, 150, 108), (132, 130, 92), (150, 142, 100), None, crop=(0, 0.462, 1, 0.81), patches=[(0.45, 0.3, 0.012, 0.018, (130, 176, 190), 0.9), (0.6, 0.7, 0.012, 0.018, (130, 176, 190), 0.9), (0.38, 0.62, 0.012, 0.018, (130, 176, 190), 0.9), (0.68, 0.32, 0.012, 0.018, (130, 176, 190), 0.9), (0.52, 0.5, 0.01, 0.015, (130, 176, 190), 0.9)])
    page("scorpionfish", "m838", (160, 62, 40), (210, 108, 64), (246, 192, 146), (202, 90, 52), "22 23 27 33.5 40.5/71 72 70 66 57.5/80", crop=(0, 0.1, 1, 0.355))
    page("staghorn", "m888", (122, 120, 80), (184, 170, 114), (248, 236, 202), (214, 188, 104), "23 23.5 25.5 30 36/75 74 68 63 59/85", crop=(0, 0.372, 1, 0.538))
    page("lizardfish", "b161", (134, 108, 72), (196, 168, 116), (248, 236, 208), (228, 190, 98), "45 43 43 43 44.5/72 72 72 70 66/88", crop=(0.1, 0.585, 0.88, 0.732))
    page("midshipman", "m954", (108, 82, 100), (174, 140, 132), (242, 206, 136), (150, 116, 114), "14 15 18.5 22 26.5/83 79 74 68.5 63/90", crop=(0, 0.305, 1, 0.462))
    fish("sheephead", "50939", (186, 62, 52), (212, 90, 70), (232, 136, 106), (150, 58, 54), "11 11 15 19.5 25/70.5 72 72 66 58.5/84", white=205, patches=[(0.12, 0.32, 0.19, 0.3, (74, 60, 60), 0.9), (0.12, 0.68, 0.17, 0.09, (250, 242, 224), 1), (0.8, 0.42, 0.25, 0.55, (74, 60, 60), 0.88)])
    fish("garibaldi", "m752", (236, 104, 20), (246, 124, 28), (250, 152, 50), (246, 138, 34), "5 4.5 7 12 26/74 77 77 70 60/80", crop=(0, 0.505, 1, 0.838), white=240, flat=True, seal=7, strength=1)
    page("round-stingray", "p132", (176, 144, 96), (196, 164, 112), (176, 144, 96), (176, 144, 96), None, crop=(0.28, 0.15, 0.8, 0.83), turn=90)
    page("bat-ray", "p160", (126, 100, 76), (146, 116, 86), (126, 100, 76), (120, 96, 72), None, crop=(0.17, 0.43, 0.86, 0.88), turn=50, gamma=0.7, low=30, trim=[[(0, 0.6), (0.1, 0.7), (0.2, 0.83), (0.283, 0.9), (0.278, 0.915), (0, 0.8)], [(0.41, 0.945), (0.41, 0.965), (1, 1), (1, 0.985)]], mend=[(0.275, 0.899, 0.34, 0.927, 0.012, 0.045), (0.33, 0.923, 0.415, 0.955, 0.015, 0.05)])
    page("butterfly-ray", "p152", (158, 136, 98), (182, 156, 114), (158, 136, 98), (150, 130, 96), None, crop=(0.23, 0.56, 0.87, 0.86), turn=90, gamma=0.8, low=30)
    page("guitarfish", "m302", (172, 142, 96), (196, 166, 114), (172, 142, 96), (172, 142, 96), None, crop=(0.03, 0.065, 0.95, 0.232))
    fish("leopard-shark", "p34", (156, 150, 134), (204, 196, 174), (252, 244, 226), (160, 150, 130), "35 36.5 41 44 47/67 68 65 62 59/82", crop=(0.09, 0.11, 0.41, 0.89), turn=-90, white=243, flat=True, seal=7, even=7, wipe=[[(0.7, 0), (1, 0), (1, 0.42), (0.7, 0.42)], [(0, 0), (1, 0), (1, 0.03), (0, 0.03)]], patches=[(0.17, 0.42, 0.03, 0.055, (84, 72, 58), 0.85), (0.26, 0.4, 0.03, 0.055, (84, 72, 58), 0.85), (0.36, 0.41, 0.03, 0.055, (84, 72, 58), 0.85), (0.46, 0.45, 0.03, 0.055, (84, 72, 58), 0.85), (0.555, 0.48, 0.03, 0.055, (84, 72, 58), 0.85), (0.65, 0.5, 0.03, 0.055, (84, 72, 58), 0.85), (0.745, 0.52, 0.03, 0.055, (84, 72, 58), 0.85), (0.84, 0.5, 0.03, 0.055, (84, 72, 58), 0.85), (0.92, 0.42, 0.03, 0.055, (84, 72, 58), 0.85), (0.215, 0.5, 0.011, 0.03, (84, 72, 58), 0.8), (0.31, 0.53, 0.011, 0.03, (84, 72, 58), 0.8), (0.41, 0.54, 0.011, 0.03, (84, 72, 58), 0.8), (0.505, 0.55, 0.011, 0.03, (84, 72, 58), 0.8), (0.6, 0.56, 0.011, 0.03, (84, 72, 58), 0.8), (0.695, 0.56, 0.011, 0.03, (84, 72, 58), 0.8)])
    fish("smoothhound", "p30", (130, 132, 132), (190, 190, 182), (252, 246, 232), (140, 136, 130), "33 36 41 45.5 49/68 68 64 60 57/80", crop=(0.5, 0.1, 0.86, 0.91), turn=-90, white=243, flat=True, seal=7, even=7)
    page("horn-shark", "m290", (154, 118, 74), (198, 162, 110), (246, 230, 192), (176, 138, 88), "34 35.5 39 42 45/72.5 71 66 61.5 59.5/78", crop=(0, 0.06, 0.95, 0.285))
    fish("lobster", "g596", (184, 62, 34), (210, 88, 48), (184, 62, 34), (184, 62, 34), None, crop=(0.03, 0.03, 0.97, 0.925), turn=90, white=240, flat=True, seal=7, gaps=[(0.24, 0.33), (0.325, 0.30), (0.373, 0.30), (0.421, 0.30), (0.45, 0.23), (0.23, 0.68), (0.32, 0.713), (0.369, 0.71), (0.384, 0.76), (0.445, 0.77)], trim=[[(0.22, 0.635), (0.237, 0.635), (0.237, 0.66), (0.22, 0.66)]], patches=[(0.93, 0.52, 0.07, 0.28, (230, 140, 64), 0.6), (0.33, 0.5, 0.14, 0.12, (166, 46, 28), 0.6)])
    # The open coast
    page("yellowtail", "m564", (64, 100, 124), (206, 214, 204), (252, 246, 230), (232, 192, 84), "19.5 19.5 23 30 38/74.5 76 73 67 60/82", crop=(0, 0.08, 1, 0.285), patches=[(0.42, 0.46, 0.42, 0.05, (232, 186, 70), 0.6)])
    page("barred-surfperch", "m738", (128, 140, 120), (216, 210, 180), (252, 246, 230), (196, 180, 132), "17 17 21 29 37/79 81 80 75 66/82", crop=(0, 0.475, 1, 0.765), wipe=[[(0.68, 0.83), (1, 0.83), (1, 1), (0.68, 1)]], seal=9, trim=[[(0.497, 0.813), (0.509, 0.813), (0.509, 0.85), (0.497, 0.85)]], patches=[(0.33, 0.44, 0.022, 0.21, (160, 132, 74), 0.5), (0.43, 0.44, 0.022, 0.21, (160, 132, 74), 0.5), (0.53, 0.46, 0.022, 0.21, (160, 132, 74), 0.5), (0.63, 0.49, 0.022, 0.21, (160, 132, 74), 0.5), (0.72, 0.51, 0.022, 0.21, (160, 132, 74), 0.5)])
    page("walleye-surfperch", "m744", (104, 132, 150), (216, 222, 216), (252, 246, 230), (196, 190, 170), "19.5 19.5 21.5 27 33/80 81 81 72 57.5/82", crop=(0, 0.105, 1, 0.35), wipe=[[(0.63, 0.93), (1, 0.93), (1, 1), (0.63, 1)]], trim=[[(0.474, 0.815), (0.488, 0.815), (0.488, 0.85), (0.474, 0.85)]])
    page("corbina", "m734", (104, 114, 128), (192, 194, 186), (252, 246, 230), (172, 160, 132), "28 30 34 38 43/75 77 75.5 72 69/85", crop=(0, 0.12, 1, 0.345), wipe=[[(0.68, 0.8), (1, 0.8), (1, 1), (0.68, 1)]], trim=[[(0.478, 0.765), (0.492, 0.765), (0.492, 0.83), (0.478, 0.83)]])
    page("grunion", "m532", (84, 134, 116), (212, 224, 214), (252, 246, 230), (206, 204, 168), "27 25.5 26 29 33/70 71.5 69 64 59/82", crop=(0, 0.355, 1, 0.53), patches=[(0.52, 0.42, 0.36, 0.035, (110, 160, 190), 0.6)])
    page("lingcod", "m848", (104, 92, 66), (160, 142, 98), (234, 218, 180), (130, 112, 78), "19 19 21 24 31/71 71 69.5 67 62/86", crop=(0, 0.1, 1, 0.26))
    page("vermilion", "m830", (196, 58, 36), (226, 88, 54), (246, 168, 126), (206, 54, 36), "19 20 24 31 39/68.5 71 70 66 61/82", crop=(0, 0.12, 1, 0.41), seal=9)
    page("cabezon", "m864", (112, 82, 56), (164, 126, 84), (232, 210, 168), (156, 104, 64), "26 28 31 37 44/70 70 71 69 63/83", crop=(0, 0.345, 1, 0.575))
    page("whitefish", "m944", (122, 118, 92), (198, 186, 146), (248, 238, 214), (210, 178, 88), "14 14 17.5 23 31/75.5 74.5 69.5 65 61/83", crop=(0, 0.615, 1, 0.805), wipe=[[(0.68, 0.72), (0.88, 0.72), (0.88, 0.8), (0.68, 0.8)]])
    # Lakes and rivers
    page("largemouth", "m610", (78, 98, 52), (148, 160, 94), (244, 236, 204), (124, 128, 80), "17 15.5 17 22 30/73.5 76.5 75 70 63/82", crop=(0, 0.12, 1, 0.335), wipe=[[(0, 0), (0.031, 0), (0.031, 1), (0, 1)]], patches=[(0.52, 0.46, 0.36, 0.045, (56, 66, 42), 0.6)])
    page("smallmouth", "m608", (96, 84, 48), (162, 138, 80), (240, 226, 186), (138, 116, 72), "13.5 14 18 24 31/73.5 76 74 68 60/80", crop=(0, 0.105, 1, 0.318), wipe=[[(0.38, 0.86), (0.52, 0.86), (0.52, 1), (0.38, 1)]], trim=[[(0.473, 0.765), (0.489, 0.765), (0.489, 0.84), (0.473, 0.84)]], patches=[(0.33, 0.4, 0.014, 0.17, (84, 70, 40), 0.45), (0.42, 0.4, 0.014, 0.17, (84, 70, 40), 0.45), (0.51, 0.4, 0.014, 0.17, (84, 70, 40), 0.45), (0.6, 0.4, 0.014, 0.17, (84, 70, 40), 0.45), (0.69, 0.4, 0.014, 0.17, (84, 70, 40), 0.45)])
    page("bluegill", "m604", (62, 92, 84), (126, 148, 118), (236, 158, 74), (98, 116, 98), "13.5 14 18 25 35/76 76.5 75 69 61/82", crop=(0, 0.49, 1, 0.797), wipe=[[(0, 0), (0.025, 0), (0.025, 0.38), (0.017, 0.45), (0.009, 0.475), (0.009, 0.495), (0.016, 0.525), (0.026, 0.55), (0.035, 0.58), (0.03, 0.64), (0.03, 1), (0, 1)]], patches=[(0.265, 0.415, 0.03, 0.042, (34, 44, 66), 0.85), (0.13, 0.55, 0.07, 0.06, (96, 144, 184), 0.6)])
    page("redear", "m606", (106, 116, 66), (178, 176, 110), (246, 220, 128), (152, 142, 88), "12 12.5 16 25 38/76 77 76 71 61.5/82", crop=(0, 0.495, 1, 0.808), wipe=[[(0, 0), (0.04, 0), (0.04, 0.46), (0.034, 0.49), (0.034, 0.52), (0.038, 0.55), (0.05, 0.6), (0.05, 1), (0, 1)]], trim=[[(0.49, 0.777), (0.515, 0.777), (0.515, 0.86), (0.49, 0.86)]], patches=[(0.275, 0.42, 0.016, 0.05, (212, 48, 32), 0.95)])
    page("green-sunfish", "m602", (54, 96, 84), (108, 148, 108), (240, 200, 92), (136, 140, 74), "16 15 17.5 25 36/75 75.5 74 70 62/84", crop=(0, 0.045, 1, 0.355), patches=[(0.14, 0.52, 0.09, 0.07, (70, 156, 170), 0.45)])
    page("crappie", "m592", (78, 92, 72), (178, 188, 160), (246, 240, 222), (120, 130, 104), "15.3 14.8 18 25.8 35/77 79.5 77.5 69 60.5/80", crop=(0, 0.455, 1, 0.765), wipe=[[(0.68, 0.78), (0.85, 0.78), (0.85, 0.9), (0.68, 0.9)], [(0, 0), (0.034, 0), (0.034, 0.45), (0.024, 0.49), (0.018, 0.515), (0.018, 0.53), (0.026, 0.56), (0.036, 0.6), (0.045, 1), (0, 1)]], trim=[[(0, 0.4), (0.013, 0.4), (0.013, 0.475), (0.004, 0.49), (0, 0.5)], [(0, 0.525), (0.006, 0.53), (0.014, 0.556), (0.02, 0.6), (0, 0.6)]])
    page("channel-catfish", "m334", (104, 114, 118), (178, 182, 172), (250, 244, 228), (140, 134, 118), "35 36.5 37.5 39 45/76 77 76 72 65/78", crop=(0, 0.6, 1, 0.797), wipe=[[(0.6, 0.76), (0.73, 0.76), (0.73, 0.86), (0.6, 0.86)]])
    page("blue-catfish", "m334", (78, 108, 142), (160, 184, 198), (250, 246, 236), (116, 140, 158), "36 37 39.5 43.5 49/77 80 78 75 71/80", crop=(0, 0.095, 1, 0.298), wipe=[[(0.63, 0.79), (0.76, 0.79), (0.76, 0.9), (0.63, 0.9)]])
    page("bullhead", "m336", (74, 66, 40), (144, 124, 68), (244, 220, 140), (88, 74, 50), "25 26 28 30.5 38/82 80 75 70 63/82", crop=(0, 0.59, 1, 0.818), wipe=[[(0.7, 0.78), (0.86, 0.78), (0.86, 0.9), (0.7, 0.9)]])
    page("carp", "c9", (128, 94, 42), (206, 160, 78), (246, 222, 160), (192, 108, 60), "22.5 23 24 27 35/73 74 71 66 60.5/84", crop=(0, 0.05, 0.965, 0.287))
    page("rainbow-trout", "m446", (78, 108, 72), (188, 196, 168), (252, 246, 230), (178, 162, 116), "19 18.5 20 24.5 29/72 75.5 74 71 65/82", crop=(0, 0.59, 1, 0.793), patches=[(0.5, 0.46, 0.42, 0.06, (222, 92, 88), 0.75), (0.17, 0.46, 0.055, 0.1, (214, 84, 82), 0.7)])
    page("sturgeon", "m326", (112, 114, 104), (174, 170, 150), (246, 238, 218), (134, 130, 114), "8 8 11 22 33/70 72 70 67 60/85", crop=(0, 0.12, 1, 0.212))
