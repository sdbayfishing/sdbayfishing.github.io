"""Draws the sheet of tattoo-flash icons behind the page. Run: python tools/draw_flash.py

Every icon sits around 0,0 and is about 180 across. The sheet repeats without a seam."""
import sys
from math import cos, sin, pi, radians
from random import Random

from draw_art import ART, BONE, INK, RED, fish, smooth, wheel

LINE, WASH = "#2a2821", "#3b1a14"  # How strongly the sheet shows: the drawn lines, and the touches of red
SIZE, CELLS = 1320, 6


def path(d, fill="none", width=5, color=BONE):
    return f'<path d="{d}" fill="{fill}" stroke="{color}" stroke-width="{width}"/>'


def dot(x, y, r, fill=BONE, width=0):
    return f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r}" fill="{fill}"' + (f' stroke="{BONE}" stroke-width="{width}"/>' if width else "/>")


def line(points):
    return "M" + "L".join(f"{x:.1f} {y:.1f}" for x, y in points)


def both(art):
    """The drawing and its mirror image."""
    return art + f'<g transform="scale(-1 1)">{art}</g>'


def at(art, x=0, y=0, turn=0, size=1):
    return f'<g transform="translate({x} {y}) rotate({turn}) scale({size})">{art}</g>'


def rope(d, width=11):
    return path(d, width=width) + path(d, width=width - 5, color=INK) + f'<path d="{d}" fill="none" stroke="{BONE}" stroke-width="{width - 5}" stroke-dasharray="3 6" stroke-linecap="butt"/>'


def limb(points, fill=INK, width=4.5):
    """A curved shape that follows the points. Each is x, y and how thick it is there."""
    c = smooth(points, 8)
    left, right = [], []
    for i, (x, y, w) in enumerate(c):
        (x0, y0, _), (x1, y1, _) = c[max(i - 1, 0)], c[min(i + 1, len(c) - 1)]
        n = ((x1 - x0) ** 2 + (y1 - y0) ** 2) ** .5 or 1
        left.append((x - (y1 - y0) / n * w / 2, y + (x1 - x0) / n * w / 2))
        right.append((x + (y1 - y0) / n * w / 2, y - (x1 - x0) / n * w / 2))
    return path(line(left + right[::-1]) + "Z", fill, width)


def ring(r, fill=INK, width=5, x=0, y=0):
    return dot(x, y, r, fill, width)


def swell(y, reach=80, rows=2):
    """A few carved waves to float things on."""
    out = []
    for k in range(rows):
        n = 4 - k
        step = 2 * reach * (1 - k * .22) / n
        x = -reach * (1 - k * .22)
        out.append(path(f"M{x:.0f} {y + k * 13}" + "".join(f"q{step / 2:.1f} 14 {step:.1f} 0" for _ in range(n)), width=4))
    return "".join(out)


def anchor():
    return (path("M-7 -58L-9 60H9L7 -58Z", INK) + path("M-44 -46H44V-34H-44Z", INK) + both(dot(48, -40, 7.5))
            + path("M-70 6C-66 52 -38 84 0 86C38 84 66 52 70 6L57 18C50 44 30 60 0 62C-30 60 -50 44 -57 18Z", INK) + both(path("M70 -14L90 26L48 20Z", BONE))
            + both(path("M22 70Q46 60 57 38", width=3)) + ring(14, "none", 6, 0, -72) + rope("M10 -76C58 -72 44 -22 2 -10C-44 4 -42 34 2 36C40 40 44 62 26 92"))


def swallow():
    near = path("M-14 10C2 -34 40 -62 92 -66C82 -56 80 -52 74 -44C72 -42 68 -36 62 -30C58 -26 54 -20 46 -14C40 -6 28 10 8 20Z", INK)
    feathers = "".join(path(d, width=3.5) for d in ("M2 2C22 -20 48 -38 76 -46", "M8 8C24 -10 44 -24 64 -31", "M12 14C24 2 36 -8 48 -14"))
    return (path("M-26 2C-28 -42 -12 -72 22 -90C20 -78 22 -72 20 -62C20 -52 18 -44 14 -34L2 -4Z", INK) + path("M-14 -8C-14 -38 -2 -60 14 -72M-6 -10C-4 -30 4 -44 14 -52", width=3.5)
            + path("M28 28C50 32 72 42 92 62C70 56 56 54 44 52C56 62 64 76 68 94C50 78 34 62 20 42Z", INK) + path("M34 36C50 42 64 48 76 54M34 46C44 56 52 66 58 78", width=3.5)
            + path("M-66 16C-60 0 -44 -8 -26 -4C0 2 22 18 38 34C16 46 -14 48 -38 38C-50 36 -60 30 -66 16Z", INK) + path("M-64 12L-86 20L-62 26Z", BONE, 3)
            + path("M-62 24C-50 22 -44 26 -38 36C-48 36 -58 32 -62 24Z", RED, 3) + near + feathers + dot(-50, 9, 4) + path("M-30 26Q-22 32 -12 30M-22 18Q-14 24 -4 22", width=3))


def compass():
    s = [ring(58), ring(50, "none", 3)]
    for reach, half, turn in ((58, 10, 45), (90, 15, 0)):
        for k in range(4):
            tip = f"M0 0L0 {-reach}L"
            s.append(f'<g transform="rotate({k * 90 + turn})">' + path(f"{tip}{-half} {-half}Z", BONE, 3) + path(f"{tip}{half} {-half}Z", INK, 3) + "</g>")
    s += [path(f"M{53 * cos(radians(a)):.1f} {53 * sin(radians(a)):.1f}L{58 * cos(radians(a)):.1f} {58 * sin(radians(a)):.1f}", width=2.5) for a in range(0, 360, 15)]
    return "".join(s) + ring(6, INK, 3)


def star(r=74):
    s = []
    for k in range(5):
        a = -pi / 2 + k * 2 * pi / 5
        for side, fill in ((-1, RED), (1, INK)):
            b = a + side * pi / 5
            s.append(path(line([(0, 0), (r * cos(a), r * sin(a)), (r * .42 * cos(b), r * .42 * sin(b))]) + "Z", fill, 4))
    return "".join(s)


def lighthouse():
    s = [both("".join(path(d, width=4) for d in ("M26 -62L84 -80", "M28 -54L90 -54", "M26 -46L84 -28")))]
    s.append(path("M-24 62L-15 -34H15L24 62Z", INK))
    for a, b in ((-18, 0), (22, 42)):
        w0, w1 = 16.5 + (a + 18) * .094, 16.5 + (b + 18) * .094
        s.append(path(f"M{-w0} {a}H{w0}L{w1} {b}H{-w1}Z", BONE, 2))
    s.append(path("M-22 -44H22V-34H-22Z", INK) + path("M-13 -44V-66H13V-44Z", INK) + dot(0, -55, 6.5) + path("M-17 -66C-14 -84 14 -84 17 -66Z", RED) + path("M0 -80V-91"))
    return "".join(s) + path("M-58 78C-54 60 -34 56 -24 62H24C36 54 56 62 60 78", INK) + path("M-36 66L-28 76M34 64L28 76", width=3) + swell(82, 78, 1)


def hook():
    bend = "M22 -58V24C22 74 -52 74 -52 22V6"
    return (path(bend, width=15) + path(bend, width=6, color=INK) + path("M-52 -20L-67 16L-52 9L-37 16Z", BONE, 3) + ring(11, INK, 5.5, 22, -69)
            + path("M22 -76C20 -94 -4 -96 -10 -80C-16 -62 8 -58 10 -72C12 -86 -20 -92 -34 -82C-48 -72 -40 -56 -56 -54", width=3.5)
            + path("M22 -40C44 -34 52 -14 46 12C38 0 30 -4 22 -6Z", RED, 3.5) + path("M22 -40C2 -34 -4 -16 0 8C8 -2 14 -6 22 -6Z", INK, 3.5) + path("M14 -46H30M14 -40H30", width=4))


def bones():
    ribs = "".join(path(f"M{x} {-h}Q{x + 10} 0 {x} {h}", width=5.5) for x, h in ((-22, 32), (-3, 30), (16, 25), (34, 19), (50, 12)))
    return path("M-36 0H66", width=6) + ribs + path("M-34 -34C-66 -34 -84 -12 -90 4L-72 8L-86 16C-74 30 -56 34 -34 32C-26 12 -26 -14 -34 -34Z", INK) + ring(8, BONE, 0, -58, -8) + path("M62 0L90 -30L82 0L90 30Z", BONE, 3) + path("M-44 -20Q-36 0 -44 20", width=3.5)


def octopus():
    arms = [[(10, 8, 17), (30, 26, 15), (58, 20, 11), (70, -6, 8), (56, -24, 6), (44, -12, 4), (52, -4, 2)],
            [(14, 14, 16), (36, 40, 14), (66, 48, 11), (88, 32, 7), (84, 14, 5), (74, 20, 2)],
            [(10, 18, 16), (24, 50, 14), (44, 78, 11), (72, 80, 7), (78, 64, 5), (68, 62, 2)],
            [(4, 20, 14), (8, 50, 12), (4, 74, 9), (16, 90, 6), (28, 82, 3)]]
    s = [both("".join(limb(a) for a in arms[::-1]))]
    s.append(both("".join(dot(x, y, r) for x, y, r in ((44, 30, 3), (58, 26, 2.8), (66, 14, 2.4), (47, 46, 3), (62, 51, 2.8), (76, 46, 2.3), (27, 52, 3), (35, 66, 2.8), (46, 78, 2.4), (8, 44, 2.4), (6, 58, 2.2)))))
    return "".join(s) + path("M-28 22C-20 8 -26 0 -36 -18C-52 -56 -28 -88 0 -88C28 -88 52 -56 36 -18C26 0 20 8 28 22C12 30 -12 30 -28 22Z", INK) + both(ring(8, BONE, 0, 15, -4) + path("M6 -16Q16 -22 26 -14", width=4)) + both(path("M20 -72Q34 -58 32 -40M10 -68Q18 -60 18 -48", width=3)) + both(path("M15 -8V0", width=3.5, color=INK))


def crab():
    legs = "".join(limb([(34, 8 + k * 9, 10), (62, -2 + k * 16, 9), (76 - k * 3, 14 + k * 20, 6), (80 - k * 6, 34 + k * 19, 2)]) for k in range(3))
    claw = limb([(32, -10, 11), (54, -22, 11), (56, -42, 10)]) + path("M44 -44C34 -66 46 -88 66 -90C58 -78 60 -70 66 -62C70 -72 78 -78 84 -76C90 -56 76 -36 58 -36C52 -36 46 -40 44 -44Z", INK)
    shell = path("M0 -24C30 -26 50 -16 56 0C50 28 28 44 0 44C-28 44 -50 28 -56 0C-50 -16 -30 -26 0 -24Z", RED)
    return both(legs + claw + path("M12 -24L15 -38", width=5) + dot(16, -42, 6)) + shell + both(path("M14 4Q30 0 36 -10M10 20Q26 20 38 10", width=3.5) + dot(20, -10, 2.6)) + path("M-10 32Q0 38 10 32", width=3.5)


def jaws():
    def teeth(ry, sign, n):
        out = []
        for k in range(n):
            a0, a1 = (pi * (.1 + .8 * (k + q) / n) for q in (.06, .94))
            am = (a0 + a1) / 2
            inner = [(58 * cos(a), sign * ry * sin(a)) for a in (a0, a1)]
            out.append(path(line([inner[0], (58 * cos(am) * .66, sign * (ry * sin(am) - 21)), inner[1]]) + "Z", BONE, 2))
        return "".join(out)
    return (path("M-84 0C-84 -58 -44 -86 0 -86C44 -86 84 -58 84 0C80 52 42 84 0 84C-42 84 -80 52 -84 0ZM-60 0C-56 38 -30 58 0 58C30 58 56 38 60 0C58 -38 30 -58 0 -58C-30 -58 -58 -38 -60 0Z", INK)
            + teeth(60, -1, 9) + teeth(58, 1, 8) + both(path("M60 0H84", width=4) + path("M40 -66Q56 -54 66 -34M44 60Q58 48 66 30", width=3)))


def clipper():
    s = [path("M-92 28L-60 20", width=5)]
    for x, top, w in ((-44, -66, 17), (0, -86, 21), (42, -62, 16)):
        s.append(path(f"M{x} 34V{top - 5}", width=5))
        rows = 3
        h = (22 - top) / rows
        for k in range(rows):
            y, r = top + k * h, w * (.68 + .17 * k)
            s.append(path(f"M{x - r:.1f} {y:.1f}H{x + r:.1f}Q{x + r + 9:.1f} {y + h * .5:.1f} {x + r + 1:.1f} {y + h - 5:.1f}Q{x} {y + h - 13:.1f} {x - r - 1:.1f} {y + h - 5:.1f}Q{x - r + 7:.1f} {y + h * .5:.1f} {x - r:.1f} {y:.1f}Z", INK if k % 2 else BONE, 3.5))
    s.append(path("M-70 24C-40 34 30 34 72 18C70 40 62 54 50 60H-46C-60 54 -68 40 -70 24Z", INK) + path("M-62 40C-30 46 30 46 66 36", width=3.5) + path("M0 -91L22 -86L0 -80Z", RED, 3))
    return "".join(s) + "".join(dot(x, 50, 2.6) for x in range(-36, 48, 14)) + swell(66, 84)


def mermaid_tail():
    s = limb([(-54, 78, 54), (-18, 62, 50), (14, 32, 38), (22, -4, 25), (10, -34, 14)])
    s += path("M8 -28C-14 -30 -52 -44 -62 -82C-38 -80 -16 -72 4 -56C8 -72 22 -90 50 -92C54 -62 38 -36 14 -28Z", INK) + path("M4 -36C-14 -44 -34 -58 -46 -72M8 -40C16 -56 28 -70 42 -80M2 -46C-6 -56 -14 -62 -22 -66M14 -40C24 -50 34 -58 42 -62", width=3)
    scales = [(-38, 66), (-22, 56), (-20, 72), (-6, 46), (-4, 62), (8, 34), (10, 50), (18, 20), (16, 4), (4, 20), (28, 34), (-38, 82), (18, -14)]
    return s + "".join(path(f"M{x - 7} {y}q7 10 14 0", width=3) for x, y in scales) + f'<path d="M-96 74H40V130H-96Z" fill="{INK}"/>' + swell(74, 84)


def whale_tail():
    lobe = path("M0 -22C-10 -48 -48 -68 -90 -56C-74 -46 -66 -36 -58 -20C-44 -2 -18 -2 -10 6L-18 58H0Z", BONE, 3)
    return both(lobe) + both(path("M-20 -26C-38 -42 -56 -48 -70 -48M-18 -14C-34 -26 -46 -32 -58 -34", width=3, color=INK)) + path("M0 -22V-4", width=3, color=INK) + both(path("M20 58Q34 38 48 48M26 66Q48 50 62 62", width=4)) + swell(66, 86)


def seahorse():
    s = limb([(-4, -52, 30), (14, -34, 28), (20, -8, 34), (8, 18, 36), (-8, 40, 24), (-8, 62, 15), (6, 76, 11), (24, 72, 9), (26, 56, 7), (14, 52, 5), (10, 60, 2)])
    s += path("M36 -20C52 -18 58 -6 54 10C44 14 38 12 30 10Z", INK) + path("M40 -12L48 6M36 -4L42 8", width=3)
    s += path("M14 -68C10 -86 -14 -86 -24 -70C-32 -64 -50 -60 -66 -52L-62 -42C-46 -44 -34 -44 -22 -42C-6 -34 12 -46 14 -68Z", INK) + path("M-14 -80L-10 -94L-2 -84L8 -92L10 -78L22 -78L14 -66", BONE, 3)
    s += dot(-14, -64, 5) + "".join(path(d, width=3) for d in ("M2 -36Q14 -40 26 -38", "M2 -24Q18 -30 32 -26", "M2 -10Q18 -16 36 -10", "M-4 4Q12 0 32 4", "M-10 18Q6 14 24 20", "M-16 32Q-2 28 10 34", "M-18 46Q-8 42 2 48"))
    return s


def sextant():
    arc = lambda r, a, b: line([(r * sin(radians(a + (b - a) * k / 16)), -72 + r * cos(radians(a + (b - a) * k / 16))) for k in range(17)])
    s = [path(arc(140, -34, 34), width=20), path(arc(140, -33, 33), width=11, color=INK)]
    s += [path(f"M{135 * sin(radians(a)):.1f} {-72 + 135 * cos(radians(a)):.1f}L{(144 if a % 2 else 146) * sin(radians(a)):.1f} {-72 + 145 * cos(radians(a)):.1f}", width=2) for a in range(-30, 31, 4)]
    s.append(both(path("M4 -72L74 42", width=10) + path("M4 -72L74 42", width=2.5, color=INK)) + path("M-36 -6H36M-52 20H52", width=5))
    s.append(path("M0 -72L22 66", width=12) + path("M0 -72L22 66", width=4, color=INK) + ring(11, INK, 5, 0, -72) + ring(8, RED, 4, 23, 68))
    return "".join(s) + at(path("M-44 -9H20V9H-44Z", INK) + path("M20 -13H36V13H20Z", BONE, 3) + path("M-52 -7H-44V7H-52Z", BONE, 3), -36, -28, -18) + path("M42 -50H64V-22H42Z", INK, 4.5) + path("M46 -26L60 -46", width=3)


def spyglass():
    s = path("M-92 -13H-48V13H-92Z", INK) + path("M-48 -18H8V18H-48Z", INK) + path("M8 -24H78V24H8Z", INK)
    s += path("M-52 -20H-42V20H-52ZM4 -27H15V27H4ZM72 -29H88V29H72Z", BONE, 3) + path("M-98 -16H-90V16H-98Z", BONE, 3)
    s += path("M-84 7H-58M-36 11H-2M22 15H66M30 9H66", width=3) + path("M22 -14H58", width=3)
    return at(s, 0, 0, -32)


def helmet():
    s = path("M-58 34C-84 -28 -62 -86 0 -88C62 -86 84 -28 58 34Z", INK) + both(ring(17, INK, 5, 66, -20) + path("M58 -20H74M66 -28V-12", width=3.5)) + path("M-14 -88V-96H14V-88", INK)
    s += ring(42, BONE, 5, 0, -20) + ring(31, INK, 0, 0, -20) + path("M-31 -20H31M0 -51V11", width=5) + "".join(dot(36.5 * cos(k * pi / 4 + .39), -20 + 36.5 * sin(k * pi / 4 + .39), 2.6, INK) for k in range(8))
    s += path("M-62 34H62L68 50H-68Z", BONE, 3) + path("M-66 50C-90 58 -92 78 -84 90H84C92 78 90 58 66 50Z", INK) + "".join(dot(x, 42, 3, INK) for x in range(-50, 60, 20))
    return s + both(path("M30 62Q56 66 66 80", width=3) + dot(74, 78, 4)) + path("M-20 -10L-8 -34M-14 -4L-6 -18", width=3)


def skull():
    pole = path("M-88 74L76 -72", width=9) + path("M-88 74L76 -72", width=2.5, color=INK) + path("M92 -88L62 -80L74 -72L82 -58Z", BONE, 3)
    eye = path("M10 -16C16 -32 40 -28 42 -12C42 4 28 10 18 6C10 4 8 -6 10 -16Z", BONE, 3)
    s = path("M0 -78C44 -78 66 -48 62 -8C60 10 52 18 46 28C46 38 40 42 30 44L28 78H-28L-30 44C-40 42 -46 38 -46 28C-52 18 -60 10 -62 -8C-66 -48 -44 -78 0 -78Z", INK)
    return both(pole) + s + both(eye) + path("M0 14L-9 32H9Z", BONE, 3) + path("M-18 50V76M-6 50V78M6 50V78M18 50V76M-28 50H28", width=3.5) + path("M-18 -76L-12 -62L-20 -54L-12 -44", width=3.5) + path("M46 -48Q56 -34 55 -16M36 -58Q42 -54 46 -48", width=3)


def life_ring():
    s = [ring(82), ring(42)]
    for a in range(45, 360, 90):
        lo, hi = radians(a - 14), radians(a + 14)
        s.append(path(f"M{82 * cos(lo):.1f} {82 * sin(lo):.1f}A82 82 0 0 1 {82 * cos(hi):.1f} {82 * sin(hi):.1f}L{42 * cos(hi):.1f} {42 * sin(hi):.1f}A42 42 0 0 0 {42 * cos(lo):.1f} {42 * sin(lo):.1f}Z", RED, 4))
    for a in range(0, 360, 90):
        s.append(at(path("M58 -58Q106 0 58 58", width=4), turn=a))
        s.append(path(line([(50 * cos(radians(a + t)), 50 * sin(radians(a + t))) for t in range(-26, 27, 4)]), width=3))
    return "".join(s)


def buoy():
    s = path("M-15 -40L-28 22H28L15 -40Z", INK) + path("M-19.500 -20H19.500L23.500 0H-23.500Z", RED, 4) + path("M-46 22H46L34 56H-34Z", INK) + path("M-12 -40V-62H12V-40Z", INK) + dot(0, -51, 6) + path("M-16 -62H16L0 -78Z", BONE, 3)
    return at(s, 0, 0, 9) + path("M-30 -58Q-42 -66 -40 -80M-20 -68Q-28 -74 -26 -86M44 -44Q58 -46 62 -60M34 -58Q44 -62 46 -74", width=3.5) + swell(58, 84)


def lantern():
    s = path("M-34 -44C-54 -96 54 -96 34 -44", width=4.5) + path("M-22 -46C-20 -64 -10 -66 -10 -74H10C10 -66 20 -64 22 -46Z", INK) + path("M-26 -46H26V-36H-26Z", BONE, 3)
    s += path("M-22 -36C-40 -16 -40 14 -22 34H22C40 14 40 -16 22 -36Z", INK) + path("M0 28C-18 20 -14 2 -2 -18C0 -8 12 -2 14 10C15 20 8 26 0 28Z", RED, 4) + path("M-36 -12H36M-36 12H36", width=3)
    return s + both(path("M34 -44C46 -16 46 14 30 36", width=5)) + path("M-30 34H30V46H-30Z", BONE, 3) + path("M-36 46H36L42 78H-42Z", INK) + path("M-30 62H30", width=3) + ring(5, INK, 4, 42, 52)


def shell():
    pts, ribs = [], []
    for k in range(9):
        a = radians(-162 + k * 18)
        b = radians(-162 + (k + .5) * 18)
        r = 86
        pts.append(f"{'M' if k == 0 else 'Q' + f'{(r + 14) * cos(a - radians(9)):.1f} {40 + (r + 14) * sin(a - radians(9)):.1f} '}{r * cos(a):.1f} {40 + r * sin(a):.1f}")
        if 0 < k < 8:
            ribs.append(path(f"M{8 * cos(a):.1f} {44 + 6 * sin(a):.1f}L{80 * cos(a):.1f} {40 + 80 * sin(a):.1f}", width=4))
        if k < 8:
            ribs.append(path(f"M{48 * cos(b):.1f} {40 + 48 * sin(b):.1f}L{78 * cos(b):.1f} {40 + 78 * sin(b):.1f}", width=2.5))
    return path("M-30 40L-36 62H36L30 40Z", INK) + path("".join(pts) + "L16 52H-16Z", INK) + "".join(ribs) + path("M-20 62V50M20 62V50", width=3)


def bobber():
    return (path("M4 -92C-10 -80 14 -70 0 -56", width=3.5) + path("M-3 -56H3V-34H-3Z", BONE, 3) + ring(40, INK, 5, 0, 4) + path("M-40 4A40 40 0 0 1 40 4Q0 18 -40 4Z", RED, 5)
            + path("M-24 -10Q-18 -24 -4 -28", width=4) + path("M-3 44H3V60H-3Z", BONE, 3) + both(path("M48 26Q62 30 74 24M42 42Q62 48 84 38", width=4)) + path("M0 60C10 70 -6 78 2 90", width=3.5))


def knot():
    a, b = "M-88 -26C-40 -40 -2 -34 22 -8C44 18 74 20 74 -4C74 -30 40 -30 18 -2C-6 28 -40 38 -88 24", "M18 -2C-6 28 -40 38 -88 24"
    c, d = a.replace("M-88 -26", "M88 -40").replace("-40 -40 -2 -34 22 -8", "50 -52 4 -42 -18 -12"), ""
    loop = "M88 -30C44 -44 4 -36 -20 -10C-42 16 -72 18 -72 -6C-72 -30 -40 -28 -18 0C6 30 44 40 88 26"
    return at(rope(a, 14) + rope(loop, 14) + rope("M2 -28C10 -22 18 -14 22 -8C30 2 38 8 46 12", 14) + rope("M-46 -20C-36 -18 -26 -10 -18 0C-10 10 -2 18 8 22", 14), 0, 0, -8)


def bottle():
    s = path("M-74 -22H18C34 -22 36 -10 52 -10H70V10H52C36 10 34 22 18 22H-74C-88 12 -88 -12 -74 -22Z", INK) + path("M70 -8H88V8H70Z", RED, 4) + path("M60 -13H70V13H60Z", BONE, 3)
    s += path("M-58 -10H-4C6 -10 6 10 -4 10H-58C-68 10 -68 -10 -58 -10Z", BONE, 3) + path("M-52 -3H-12M-52 4H-20", width=2.5, color=INK) + path("M-28 -11V11", width=4, color=RED) + path("M-66 -15H-20", width=3)
    return at(s, 0, -8, -24) + swell(46, 86)


def oars():
    oar = path("M-5 -30L-4 92H4L5 -30Z", INK, 4) + path("M-13 -92C-18 -70 -16 -44 -6 -28H6C16 -44 18 -70 13 -92Z", INK) + path("M0 -84V-32", width=3) + path("M-15 -70H15V-58H-15Z", RED, 3) + path("M-7 80H7V94H-7Z", BONE, 3)
    return at(oar, turn=-42) + at(oar, turn=42) + rope("M-20 12C-10 -12 10 -12 20 12M-20 -10C-10 14 10 14 20 -10", 10)


def starfish():
    pts = []
    for k in range(10):
        a = -pi / 2 + k * pi / 5
        r = 86 if k % 2 == 0 else 34
        pts.append((r * cos(a) * (1.02 if k == 4 else 1), r * sin(a)))
    ring_pts = []
    for k in range(5):
        a = -pi / 2 + k * 2 * pi / 5
        ring_pts += [(80 * cos(a - .13), 80 * sin(a - .13)), (88 * cos(a), 88 * sin(a)), (80 * cos(a + .13), 80 * sin(a + .13)), (34 * cos(a + pi / 5), 34 * sin(a + pi / 5))]
    s = path(line(smooth(ring_pts + ring_pts[:1], 5)) + "Z", INK)
    for k in range(5):
        a = -pi / 2 + k * 2 * pi / 5
        s += "".join(dot(r * cos(a), r * sin(a), 4.2 - r * .025) for r in range(14, 80, 11))
        s += "".join(dot(r * cos(a + d), r * sin(a + d), 1.9) for r, d in ((30, .3), (30, -.3), (44, .18), (44, -.18)))
    return s


def trident():
    s = path("M-4 -20L-5 92H5L4 -20Z", INK, 4) + path("M0 -94L-13 -66L-5 -68V-20H5V-68L13 -66Z", INK, 4.5)
    s += both(path("M4 -14C30 -14 40 -28 40 -50L48 -46L36 -80L22 -50L30 -52C30 -36 24 -28 4 -28Z", INK, 4.5)) + path("M-12 -26H12V-10H-12Z", BONE, 3)
    return at(s + rope("M-8 8L8 14M-8 20L8 26M-8 32L8 38", 8), 0, 0, 24)


def pelican():
    s = path("M30 52C52 50 74 54 90 66C70 66 56 70 40 68Z", INK) + limb([(-14, -58, 20), (4, -46, 16), (6, -26, 16), (-6, -8, 22), (4, 12, 36)])
    s += path("M-22 14C-18 -12 14 -22 40 0C56 14 66 36 76 58C50 66 14 70 -6 52C-18 42 -24 28 -22 14Z", INK) + path("M2 8C22 2 40 14 52 34M0 20C18 16 34 28 44 44M4 34C16 32 26 40 34 52M52 34L62 54M40 24L52 46", width=3.5)
    s += path("M-22 -66C-12 -76 4 -70 2 -56C0 -46 -14 -44 -22 -50L-82 -6C-88 -8 -88 -12 -84 -16Z", INK) + path("M-24 -48C-34 -20 -54 -2 -80 -8Z", RED, 4) + dot(-10, -61, 3.6) + path("M0 -68L12 -72L4 -60", BONE, 3)
    return s + path("M10 62V76M26 64V76", width=5) + path("M-10 76H48V96H-10Z", INK) + path("M-2 84V94M12 82V94M28 84V94M40 82V92", width=3)


def sloop():
    s = path("M-6 -86L-6 34", width=6) + path("M-12 -78C-34 -40 -52 -4 -66 26H-12Z", INK) + path("M2 -84C42 -44 56 -4 58 26H2Z", RED) + path("M10 -48Q24 -44 34 -48M10 -20Q32 -14 48 -20M10 6Q34 10 54 4", width=3)
    return at(s + path("M-78 38C-30 46 30 46 80 34C74 56 62 66 48 70H-46C-64 64 -74 52 -78 38Z", INK) + path("M-66 52C-30 58 30 58 70 48", width=3.5) + path("M-26 0L-52 20M-24 -20L-34 -2", width=3), 0, -8, 6) + swell(66, 84)


def fish_plate(name):
    art = fish(name)
    size = .58 if name == "leopard-shark" else .52
    return at(art[art.index(">") + 1:-6], -210 * size, -85 * size, 0, size)


def ships_wheel():
    art = wheel()
    return at(art[art.index(">") + 1:-6], size=.46)


SHEET = [anchor, swallow, compass, octopus, spyglass, lighthouse,
         "spotted-bay-bass", skull, bottle, seahorse, clipper, hook,
         crab, lantern, "leopard-shark", life_ring, trident, whale_tail,
         pelican, star, helmet, bones, ships_wheel, mermaid_tail,
         jaws, sextant, shell, sloop, knot, bobber,
         oars, buoy, starfish, "california-halibut", swallow, anchor]


def flash():
    rng = Random(1911)
    cell = SIZE / CELLS
    s = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {SIZE} {SIZE}" width="{SIZE}" height="{SIZE}"><g stroke-linejoin="round" stroke-linecap="round">']
    for k, icon in enumerate(SHEET):
        row, column = divmod(k, CELLS)
        x = (column + .5 + (row % 2) * .5) * cell + rng.uniform(-9, 9)
        y = (row + .5) * cell + rng.uniform(-9, 9)
        art = fish_plate(icon) if isinstance(icon, str) else icon()
        upright = icon in (lighthouse, clipper, whale_tail, buoy, sloop, bottle, mermaid_tail, pelican, lantern, helmet)
        turn = rng.uniform(-4, 4) if upright else rng.uniform(-16, 16)
        flip = " scale(-1 1)" if k == 34 else ""
        for dx in (0, -SIZE if x > SIZE - cell * .6 else SIZE if x < cell * .6 else 0):
            for dy in (0, -SIZE if y > SIZE - cell * .55 else SIZE if y < cell * .55 else 0):
                s.append(f'<g transform="translate({x + dx:.0f} {y + dy:.0f}) rotate({turn:.0f}) scale(.94){flip}">{art}</g>')
                if dy == 0 and not (y > SIZE - cell * .55 or y < cell * .55): break
            if dx == 0 and not (x > SIZE - cell * .6 or x < cell * .6): break
        # Little fillers in the gaps between icons, the way a flash sheet is packed
        fx, fy = (x + cell / 2) % SIZE, (y + cell / 2) % SIZE
        small = (star(13), dot(0, -8, 3.4) + dot(7, 5, 3.4) + dot(-7, 5, 3.4), path("M-16 0Q-8 -10 0 0Q8 -10 16 0", width=4), path("M-7 -7L7 7M7 -7L-7 7", width=4), ring(6, "none", 4))[k % 5]
        if 18 < fx < SIZE - 18 and 18 < fy < SIZE - 18:
            s.append(at(small, round(fx), round(fy), round(rng.uniform(-20, 20))))
    return "".join(s) + "</g></svg>"


if __name__ == "__main__":
    art = flash()
    if len(sys.argv) > 1:  # A bright copy to check the drawing
        open(sys.argv[1], "w", encoding="utf-8").write(art.replace("<g stroke-linejoin", f'<rect width="100%" height="100%" fill="{INK}"/><g stroke-linejoin', 1))
    (ART / "flash.svg").write_text(art.replace(BONE, LINE).replace(RED, WASH), encoding="utf-8")
