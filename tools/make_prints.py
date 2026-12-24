"""Turns scans of public-domain engravings into art for a dark page.

Usage: python tools/make_prints.py <folder of scans> [names]   (needs Pillow and numpy)
Give names, like whale or harbor, to make only those. The scans and where they came from are listed in the README.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

BONE = (230, 220, 195)
SCANS = Path(sys.argv[1])
want = lambda name: len(sys.argv) < 3 or name in sys.argv[2:]
ART = Path(__file__).resolve().parent.parent / "art"


def gray(name, crop=None):
    im = Image.open(SCANS / name).convert("L")
    if crop:
        w, h = im.size
        im = im.crop((int(crop[0] * w), int(crop[1] * h), int(crop[2] * w), int(crop[3] * h)))
    return im


def levels(im, low, high):
    return np.clip((np.asarray(im, float) - low) / (high - low), 0, 1)


def soft_edges(shape, edge):
    """1 in the middle, fading to 0 over `edge` (a fraction) at the borders."""
    h, w = shape
    x = np.minimum(np.arange(w), np.arange(w)[::-1]) / (w * edge)
    y = np.minimum(np.arange(h), np.arange(h)[::-1]) / (h * edge)
    return np.clip(np.minimum.outer(y, x), 0, 1) ** 1.3


def oval_edges(shape):
    """1 in the middle, fading out in an oval, like a vignette in an old book."""
    h, w = shape
    y, x = np.mgrid[-1:1:h * 1j, -1:1:w * 1j]
    r = (np.abs(x) ** 2.6 + np.abs(y) ** 2.6) ** (1 / 2.6)
    t = np.clip((1 - r) / .3, 0, 1)
    return t * t * (3 - 2 * t)


def save(name, alpha, width, color=None, quality=82):
    h, w = alpha.shape
    rgba = np.zeros((h, w, 4), np.uint8)
    rgba[..., :3] = BONE if color is None else color
    rgba[..., 3] = (alpha * 255).astype(np.uint8)
    im = Image.fromarray(rgba, "RGBA")
    im = im.resize((width, round(h * width / w)), Image.LANCZOS)
    im.save(ART / f"{name}.webp", quality=quality, alpha_quality=80, method=6)
    print(name, im.size, (ART / f"{name}.webp").stat().st_size // 1024, "KB")


def cut_out(name, im, width, low=40, high=200, thresh=60, seal=0):
    """Knock out the paper around the subject and keep the engraving as bone paper with dark ink.
    seal closes gaps up to that many pixels in a faint outline, so the paper inside isn't knocked out too."""
    big = Image.new("L", (im.width + 40, im.height + 40), 255)
    big.paste(im, (20, 20))
    flood = big.filter(ImageFilter.MedianFilter(3)).point(lambda v: max(v, 1))
    if seal:
        flood = flood.point(lambda v: 1 if v < 238 else 255).filter(ImageFilter.MinFilter(seal))
    ImageDraw.floodfill(flood, (0, 0), 0, thresh=thresh)  # 0 now only means "outside"
    outside = Image.fromarray(((np.asarray(flood) == 0) * 255).astype(np.uint8))
    if seal:
        outside = outside.filter(ImageFilter.MaxFilter(seal))
    inside = 1 - np.asarray(outside.filter(ImageFilter.GaussianBlur(1.2)), float) / 255
    tone = levels(big, low, high)[..., None]
    save(name, inside, width, (np.array((10, 11, 11)) * (1 - tone) + np.array(BONE) * tone).astype(np.uint8))


def speckle():
    """Paper grain behind the page, and worn-ink flecks laid over everything."""
    rng = np.random.default_rng(1836)
    noise = rng.random((420, 420))
    tile = np.zeros((420, 420, 4), np.uint8)
    tile[..., :3] = BONE
    tile[..., 3] = np.where(noise > .985, 26, noise * 9)
    Image.fromarray(tile, "RGBA").save(ART / "grain.png", optimize=True)

    size = 900
    wear = Image.new("L", (size, size), 0)
    d = ImageDraw.Draw(wear)
    for _ in range(420):
        x, y = rng.random(2) * size
        r = rng.random() ** 3 * 1.5 + .25
        d.ellipse((x - r, y - r, x + r, y + r), fill=int(50 + rng.random() * 120))
    for _ in range(12):
        x, y = rng.random(2) * size
        a, n = rng.random() * 3.1, 20 + rng.random() * 90
        d.line((x, y, x + np.cos(a) * n, y + np.sin(a) * n), fill=int(40 + rng.random() * 70))
    tile = np.zeros((size, size, 4), np.uint8)
    tile[..., :3] = (10, 11, 11)
    tile[..., 3] = np.asarray(wear)
    Image.fromarray(tile, "RGBA").save(ART / "wear.png", optimize=True)


def beam():
    """Lamplight with no edges at all: it only fades, sideways and with distance."""
    w, h = 720, 360
    x = (np.arange(w) + .5) / w
    y = np.abs((np.arange(h) + .5) / h * 2 - 1)[:, None]
    spread = .04 + .86 * x
    glow = .8 * np.exp(-1.5 * (y / spread) ** 4) + .2 * np.exp(-2.2 * (y / (spread * .5)) ** 2)
    alpha = .95 * glow * (1 - x) ** 1.1 * (1 - x * x)
    edge = np.clip((1 - y) / .35, 0, 1)
    alpha *= edge * edge * (3 - 2 * edge)
    near, far = np.array((255, 236, 184)), np.array((243, 193, 95))
    rgba = np.zeros((h, w, 4), np.uint8)
    rgba[..., :3] = near + (far - near) * np.clip(x * 2.2, 0, 1)[None, :, None]
    noise = np.random.default_rng(5).random((h, w))  # Hides the banding you'd get in a long, faint fade
    rgba[..., 3] = np.clip(np.floor(alpha * 255 + noise * (alpha * 255 > .4)), 0, 255)
    Image.fromarray(rgba, "RGBA").save(ART / "beam.webp", quality=80, alpha_quality=100, method=6)


if __name__ == "__main__":
    if want("speckle"):
        speckle()
    if want("beam"):
        beam()
    # Dark plate: keep the white cuts, so the octopus comes out of the page's own black
    if want("octopus"):
        im = gray("octopus", (.232, .178, .724, .725))
        a = levels(im, 60, 190)
        save("octopus", a * soft_edges(a.shape, .16), 860, quality=60)
    for name, width, low, high in (("whale", 926, 40, 200), ("crab", 420, 70, 215), ("seahorse", 280, 60, 200), ("flyingfish", 460, 60, 215)):
        if want(name):
            cut_out(name, gray(name), width, low, high)

    # Ghost ship: keep only the ink, in bone, so it sails on a black sea
    if want("ship"):
        im = gray("ship", (.16, .02, .9, .93))
        a = 1 - levels(im, 70, 215)
        save("ship", a * soft_edges(a.shape, .13), 760, quality=55)

    # Ships and creatures for the chart, and the frigate at the bottom of the page
    for name in ("galleon", "frigate", "galley", "clipper", "junk", "dhow", "lugger", "felucca", "sloop", "kraken", "squid", "swordfish", "shark", "narwhal"):
        if want(name):
            im = Image.open(SCANS / name).convert("RGBA")
            im = Image.alpha_composite(Image.new("RGBA", im.size, "white"), im).convert("L")
            cut_out(name, im, 330, 60, 225, seal={"shark": 9, "swordfish": 9, "lugger": 7, "dhow": 5, "galley": 3, "frigate": 3}.get(name, 0))

    # Doré's plates for the sides of the page: like the octopus, only the white cuts are kept
    for name, crop, low, high in (("storm", (.06, .04, .94, .91), 62, 205), ("ice", (.06, .04, .94, .91), 48, 190), ("albatross", (.06, .04, .94, .91), 42, 165), ("serpents", (.06, .04, .94, .91), 44, 175),
                                  ("lookout", (.06, .04, .94, .91), 55, 200), ("harbor", (.06, .04, .94, .91), 44, 185), ("moonlit", (.03, .03, .97, .93), 60, 205),
                                  # These five are whole book pages, so the crop leaves out the caption too
                                  ("crew", (.069, .135, .9, .852), 51, 197), ("rigging", (.082, .121, .908, .83), 58, 201), ("wreck", (.081, .136, .905, .849), 47, 193),
                                  ("whirlpool", (.075, .131, .909, .844), 60, 197), ("fathoms", (.067, .122, .896, .85), 53, 194)):
        if want(name):
            im = gray(name, crop)
            a = levels(im, low, high)
            save(name, a * oval_edges(a.shape), 720, quality=58)

    # The fisherman stays a print on old paper
    if want("fisherman"):
        im = gray("fisher", (.045, .035, .965, .965)).resize((560, 794), Image.LANCZOS)
        tone = levels(im, 40, 215)[..., None]
        paper = (np.array((22, 18, 12)) * (1 - tone) + np.array((219, 203, 164)) * tone).astype(np.uint8)
        Image.fromarray(paper).save(ART / "fisherman.webp", quality=68, method=6)
