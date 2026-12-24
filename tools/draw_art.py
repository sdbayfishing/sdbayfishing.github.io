"""Draws the woodcut-style artwork in art/. Run: python tools/draw_art.py"""
import re
from math import cos, sin, pi, radians
from pathlib import Path
from random import Random

INK, BONE, RED = "#0a0b0b", "#e6dcc3", "#b3321f"
WALL, DARK, STONE = "#cbbf9f", "#2b2923", "#8b8574"  # The lighthouse: weathered plaster, black paint, rock
ART = Path(__file__).resolve().parent.parent / "art"


def poly(points, fill, extra=""):
    d = " ".join(f"{x:.1f},{y:.1f}" for x, y in points)
    return f'<polygon points="{d}" fill="{fill}" {extra}/>'


def gouge(points, width, fill):
    """A line that swells in the middle and tapers at both ends, like a carved cut."""
    left, right = [], []
    n = len(points) - 1
    for i, (x, y) in enumerate(points):
        x0, y0 = points[max(i - 1, 0)]
        x1, y1 = points[min(i + 1, n)]
        length = ((x1 - x0) ** 2 + (y1 - y0) ** 2) ** 0.5 or 1
        w = width / 2 * sin(pi * i / n)
        nx, ny = -(y1 - y0) / length * w, (x1 - x0) / length * w
        left.append((x + nx, y + ny))
        right.append((x - nx, y - ny))
    return poly(left + right[::-1], fill)


def star(cx, cy, r):
    """Five-point nautical star, each point split light and dark."""
    out = []
    for k in range(5):
        a = -pi / 2 + k * 2 * pi / 5
        tip = (cx + r * cos(a), cy + r * sin(a))
        for side, color in ((-1, RED), (1, BONE)):
            b = a + side * pi / 5
            out.append(poly([(cx, cy), tip, (cx + r * .42 * cos(b), cy + r * .42 * sin(b))], color))
    return "".join(out)


def waves(width, base, amp, length, shift, bottom):
    """One row of pointed swells with carved contour lines under each crest."""
    def y(x):
        return base - amp * (1 - abs(sin(pi * (x - shift) / length))) ** 1.3

    xs = range(-20, width + 21, 4)
    line = " L".join(f"{x} {y(x):.1f}" for x in xs)
    out = [f'<path d="M{line} L{width + 20} {bottom} L-20 {bottom}Z" fill="{INK}" stroke="{BONE}" stroke-width="5"/>']
    k = -1
    while shift + k * length < width + length:
        crest = shift + k * length
        for j in range(1, 6):
            reach = length * (.5 - j * .055)
            # The lee side of each swell is cut heavier than the weather side.
            for side, weight in ((-1, 3), (1, 6.5)):
                pts = [(crest + side * reach * t / 12, y(crest + side * reach * t / 12) + j * 11) for t in range(13)]
                out.append(gouge(pts, weight - j * .4, BONE))
        k += 1
    return "".join(out)


def emblem_rope():
    s = [f'<circle cx="400" cy="400" r="394" fill="none" stroke="{BONE}" stroke-width="5"/><circle cx="400" cy="400" r="367" fill="none" stroke="{INK}" stroke-width="50"/>']
    for k in range(96):
        a = radians(k * 3.75)
        p = [(400 + r * cos(a + t), 400 + r * sin(a + t)) for r, t in
             ((355, 0), (366, .012), (378, .04), (383, .075), (372, .07), (360, .045))]
        s.append(poly(p, BONE))
    return "".join(s) + f'<circle cx="400" cy="400" r="343" fill="none" stroke="{BONE}" stroke-width="5"/>'


def emblem_rays():
    s = [f'<circle cx="400" cy="400" r="393" fill="{INK}"/>']
    for k in range(72):
        a, long = radians(k * 5), k % 2 == 0
        r0, w = (182, .017) if long else (222, .009)
        s.append(poly([(400 + r0 * cos(a), 325 + r0 * sin(a)),
                       (400 + 460 * cos(a - w), 325 + 460 * sin(a - w)),
                       (400 + 460 * cos(a + w), 325 + 460 * sin(a + w))], BONE))
    return "".join(s)


def emblem_skull():
    s = [f'<path d="M400 165C500 165 565 235 560 325C558 365 545 385 530 405C525 425 528 440 505 452C490 458 478 460 474 475L470 580L330 580L326 475C322 460 310 458 295 452C272 440 275 425 270 405C255 385 242 365 240 325C235 235 300 165 400 165Z" fill="{BONE}" stroke="{INK}" stroke-width="10"/>']
    for j in range(8):
        rx, ry = 148 - j * 10, 148 - j * 7
        pts = [(400 + rx * cos(radians(a)), 322 + ry * sin(radians(a))) for a in range(-66 + j * 5, 14 - j * 3, 3)]
        s.append(gouge(pts, 6.5 - j * .55, INK))
    for j in range(4):
        pts = [(400 + (148 - j * 10) * cos(radians(a)), 322 + (148 - j * 8) * sin(radians(a))) for a in range(172 + j * 3, 226 - j * 6, 3)]
        s.append(gouge(pts, 4 - j * .5, INK))
    eye = "M296 350C300 310 362 312 380 344C388 376 362 402 332 400C304 398 292 376 296 350Z"
    s.append(f'<path d="{eye}" fill="{INK}"/><path d="{eye}" fill="{INK}" transform="matrix(-1 0 0 1 800 0)"/>')
    s.append(f'<path d="M400 392L379 438C386 449 396 444 400 435C404 444 414 449 421 438Z" fill="{INK}"/>')
    for dx in (-52, -31, -10, 10, 31, 52):
        s.append(f'<path d="M{400 + dx} 470q3 25 0 60" stroke="{INK}" stroke-width="5" fill="none"/>')
    s.append(f'<path d="M352 170l12 26-14 15 17 20-7 21" stroke="{INK}" stroke-width="5" fill="none"/>')
    return "".join(s)


def sloop():
    return f'''<g stroke="{INK}" stroke-width="5" stroke-linejoin="round">
<path d="M-7 -205C-34 -130 -62 -78 -92 -38L-7 -30Z" fill="{BONE}"/>
<path d="M7 -218C48 -150 66 -86 70 -36L7 -30Z" fill="{RED}"/>
<path d="M-4 -226H4V-8H-4Z" fill="{BONE}"/>
<path d="M-98 -22C-40 -12 30 -12 88 -26C82 6 66 26 48 34H-50C-74 20 -90 0 -98 -22Z" fill="{BONE}"/>
<path d="M-84 -4C-30 6 30 6 80 -8" fill="none"/>
<path d="M12 -150Q32 -146 46 -152M12 -108Q40 -102 62 -108M12 -68Q42 -62 69 -68" fill="none" stroke-width="4"/></g>'''


# The emblem's three rows of swells: height, size, length and where the first crest sits
SWELLS = ((520, 34, 150, 65), (602, 42, 190, 150), (694, 50, 230, 60))


def emblem():
    """The whole emblem in one picture, for the browser tab and the README."""
    rows = [waves(800, *row, 800) for row in SWELLS]
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800"><defs><clipPath id="port"><circle cx="400" cy="400" r="340"/></clipPath></defs>'
            f'<circle cx="400" cy="400" r="394" fill="{INK}"/><g clip-path="url(#port)">' + emblem_rays() + emblem_skull() + star(338, 357, 27) + rows[0]
            + f'<g transform="translate(568 548) rotate(7)">{sloop()}</g>' + rows[1] + rows[2] + "</g>" + emblem_rope() + "</svg>")


def emblem_layers():
    """The same emblem in pieces, so each can move on its own. The swells are two lengths wider than the porthole, to slide."""
    whole = lambda art: f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800">{art}</svg>'
    pieces = {"rope": whole(emblem_rope()), "rays": whole(emblem_rays()), "skull": whole(emblem_skull()),
              "star": f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-30 -30 60 60" width="60" height="60">{star(0, 0, 27)}</svg>'}
    for k, (base, amp, length, shift) in enumerate(SWELLS, 1):
        top = base - amp - 10
        pieces[f"swell-{k}"] = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 {top} {800 + 2 * length} {800 - top}">'
                                + waves(800 + 2 * length, base, amp, length, shift, 830) + "</svg>")
    return pieces


def cloth():
    """A strip of torn red sailcloth that repeats every 1200, for the warning banner."""
    rng = Random(1812)
    n = 150

    def tear(seed):  # A ragged edge that meets itself at the seam
        rough = Random(seed)
        waves_ = [(rough.randint(2, 40), rough.random() * 6.3, rough.random()) for _ in range(9)]
        edge = [sum(size * sin(2 * pi * f * k / n + a) for f, a, size in waves_) * 1.1 + (rough.random() - .5) * 3 for k in range(n)]
        for _ in range(5):  # Nicks
            k = rough.randrange(4, n - 4)
            edge[k] += 11
            edge[k + 1] += 4
        return edge + edge[:1]

    upper, lower = tear(3), tear(8)
    top = [(k * 8, 12 + y) for k, y in enumerate(upper)]
    bottom = [(k * 8, 108 - y) for k, y in enumerate(lower)]
    line = lambda pts: "M" + "L".join(f"{x} {y:.1f}" for x, y in pts)
    s = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 120" width="1200" height="120">', poly(top + bottom[::-1], RED)]
    for k in range(230):  # The weave, cut into the edges
        x = 4 + k * 5.2
        i = min(int(x / 8), n - 1)
        if x < 1190:
            s.append(gouge([(x + t * .5, top[i][1] + 3 + t * (1.4 + rng.random() * .3) * (1, 1.8, 1.2)[k % 3]) for t in range(7)], 1.8, INK))
            s.append(gouge([(x + 2 + t * .5, bottom[i][1] - 3 - t * (1.8 + rng.random() * .4) * (1.3, 1, 2)[k % 3]) for t in range(7)], 2.3, INK))
    for y in (25, 95):  # Hem stitches
        s.append(f'<path d="M4 {y}H1200" stroke="{BONE}" stroke-width="2.4" stroke-dasharray="13 11" fill="none"/>')
    for _ in range(46):  # Loose threads
        x, y = 20 + rng.random() * 1120, 32 + rng.random() * 56
        s.append(gouge([(x + t * (3 + rng.random()), y + .8 * sin(t)) for t in range(9)], 1.3, "#7f2114"))
    s.append(f'<path d="{line(top)}{line(bottom)}" fill="none" stroke="{INK}" stroke-width="5" stroke-linejoin="round"/>')
    return "".join(s) + "</svg>"


def cloth_fold(color):
    """Carved shading for one side of each ripple in the banner."""
    s = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 84" width="110" height="84">']
    for k in range(13):
        x, reach = 8 + k * 7.6, 1 - abs(k - 6) / 9
        s.append(gouge([(x + 5 * sin(pi * t / 12), 42 + (t - 6) * 6.6 * reach) for t in range(13)], 5.4 * reach, color))
    return "".join(s) + "</svg>"


def surf(k):
    """The sea at the bottom of the page, one row at a time. The top row is cut in clean bone, and each one under it is
    closer to the color of the deep water, until they're gone. Clear above the crests, and 1200 wide so it tiles without a seam."""
    show = (1, .74, .47, .27, .14)[k]
    mix = lambda a, b, t: "#" + "".join(f"{round(int(a[i:i + 2], 16) * (1 - t) + int(b[i:i + 2], 16) * t):02x}" for i in (1, 3, 5))
    water = mix(INK, "#0e1f1a", k / 4)
    s = waves(1200, 52, (38, 43, 46, 50, 54)[k], (200, 240, 300, 240, 400)[k], (60, 150, 20, 95, 210)[k], 230)
    s = s.replace(BONE, mix(water, BONE, show))
    crest = re.match(r'<path d="(.*?) L1220 230 L-20 230Z" fill="#0a0b0b" stroke="(.*?)" stroke-width="5"/>', s)
    cut = f'<path d="{crest[1]} L1220 230 L-20 230Z" fill="{water}"/><path d="{crest[1]}" fill="none" stroke="{crest[2]}" stroke-width="5"/>'  # No line along the bottom
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 230">{cut}{s[crest.end():]}</svg>'


def ring(cx, cy, rx, ry, start, stop, width, color):
    """A tapered cut that follows part of an ellipse. Angles in degrees, 0 is right, 90 is down."""
    n = 28
    pts = [(cx + rx * cos(radians(start + (stop - start) * i / n)), cy + ry * sin(radians(start + (stop - start) * i / n))) for i in range(n + 1)]
    return gouge(pts, width, color)


def bolt(x, y, r=9):
    return (f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r}" fill="{BONE}" stroke="{INK}" stroke-width="3"/>'
            f'<path d="M{x - r * .55:.1f} {y + r * .3:.1f}L{x + r * .55:.1f} {y - r * .3:.1f}" stroke="{INK}" stroke-width="2.5"/>')


def bezier(p, t):
    u = 1 - t
    return tuple(u ** 3 * a + 3 * u * u * t * b + 3 * u * t * t * c + t ** 3 * d for a, b, c, d in zip(*p))


def edge_hatch(curve, count, start, stop, reach, width, side=1):
    """Cuts that run inward from an outline, long and short by turns, to round it into shadow."""
    out = []
    for k in range(count):
        t = start + (stop - start) * k / (count - 1)
        (x0, y0), (x1, y1) = bezier(curve, max(t - .01, 0)), bezier(curve, min(t + .01, 1))
        x, y = bezier(curve, t)
        length = ((x1 - x0) ** 2 + (y1 - y0) ** 2) ** .5
        nx, ny = -(y1 - y0) / length * side, (x1 - x0) / length * side
        far = reach * (1, .55, .8, .45)[k % 4] * (.55 + .45 * sin(pi * k / (count - 1)))
        out.append(gouge([(x + nx * (far * j / 6 - 3) - ny * j * j * .25, y + ny * (far * j / 6 - 3) + nx * j * j * .25) for j in range(7)], width, INK))
    return "".join(out)


def barnacle(x, y, r):
    """A little ribbed cone with a dark mouth."""
    ridge = [(x + r * (1 + .13 * (k % 2)) * cos(k * pi / 9), y + r * (1 + .13 * (k % 2)) * sin(k * pi / 9)) for k in range(18)]
    s = [poly(ridge, BONE, f'stroke="{INK}" stroke-width="2.5" stroke-linejoin="round"')]
    s += [gouge([(x + r * f * cos(a), y + r * f * sin(a)) for f in (.5, .65, .8, 1)], 2.2, INK) for a in (k * pi / 4.5 + .2 for k in range(9))]
    return "".join(s) + f'<ellipse cx="{x}" cy="{y}" rx="{r * .42:.1f}" ry="{r * .34:.1f}" fill="{INK}"/><path d="M{x - r * .2:.1f} {y}L{x} {y + r * .2:.1f}L{x + r * .2:.1f} {y}" fill="none" stroke="{BONE}" stroke-width="1.5"/>'


def helmet():
    """Old copper diving helmet. The faceplate is an empty hole, centered at 320,340, radius 192."""
    line = f'stroke="{INK}" stroke-width="5" stroke-linejoin="round"'
    s = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="-20 -10 680 860">',
         f'<defs><mask id="hole"><rect x="-20" y="-10" width="680" height="860" fill="#fff"/><circle cx="320" cy="340" r="192" fill="#000"/></mask></defs><g mask="url(#hole)">']
    # Side ports, behind the dome
    for m in (1, -1):
        s.append(f'<g transform="translate(320 0) scale({m} 1)">'
                 f'<path d="M236 236H300C330 260 330 420 300 446H236Z" fill="{BONE}" {line}/>'
                 f'<ellipse cx="304" cy="341" rx="27" ry="98" fill="{BONE}" {line}/><ellipse cx="306" cy="341" rx="16" ry="76" fill="{INK}"/>'
                 f'<path d="M306 268V414M292 316H320M292 366H320" stroke="{BONE}" stroke-width="6"/>'
                 + "".join(ring(262 + j * 9, 341, 14, 96, -70, 70, 5 - j, INK) for j in range(3)) + '</g>')
    # Top port and air valve
    s.append(f'<path d="M226 78L238 20Q320 -4 402 20L414 78Z" fill="{BONE}" {line}/><path d="M252 62L260 34Q320 18 380 34L388 62Z" fill="{INK}"/>'
             f'<path d="M290 24V66M320 20V66M350 24V66" stroke="{BONE}" stroke-width="7"/>')
    # Dome
    s.append(f'<path d="M84 580C28 470 34 62 320 58C606 62 612 470 556 580Z" fill="{BONE}" {line}/>')
    for j in range(13):  # Shadow side
        s.append(ring(320, 330, 252 - j * 5.5, 262 - j * 5, -52 + j * 4, 62 - j * 2.5, 6.5 - j * .4, INK))
    for j in range(6):
        s.append(ring(320, 330, 252 - j * 5.5, 262 - j * 5, 128 + j * 3, 218 - j * 7, 4 - j * .5, INK))
    for j in range(7):  # Under the brow
        s.append(ring(320, 330, 246 - j * 5, 254 - j * 6, -128 + j * 3, -74 - j * 2, 4 - j * .4, INK))
    right, left = ((320, 58), (606, 62), (612, 470), (556, 580)), ((320, 58), (34, 62), (28, 470), (84, 580))
    s.append(edge_hatch(right, 58, .08, .97, 52, 4.2) + edge_hatch(left, 34, .3, .97, 30, 3, -1))
    s.append(f'<path d="M188 104Q320 66 452 104" fill="none" stroke="{INK}" stroke-width="3"/>')  # Seam, with its rivets
    for k in range(11):
        x = 200 + k * 24
        s.append(f'<circle cx="{x}" cy="{92 - 12 * sin(pi * k / 10):.1f}" r="3.6" fill="{BONE}" stroke="{INK}" stroke-width="2.2"/>')
    s += [gouge([(262 + k * 9.7, 76 + abs(k - 6) * .5 + t * (1.5 + k % 3)) for t in range(7)], 3.2, INK) for k in range(13)]  # Shadow of the top port
    for x, y, d in ((150, 170, "l14 10-6 12 12 8"), (478, 520, "l-12 6 4 12-14 6"), (118, 470, "l10-4 6 12 12-2")):  # Dents
        s.append(f'<path d="M{x} {y}{d}" fill="none" stroke="{INK}" stroke-width="3"/>')
    # Faceplate rim
    s.append(f'<circle cx="320" cy="340" r="238" fill="{BONE}" {line}/><circle cx="320" cy="340" r="228" fill="none" stroke="{INK}" stroke-width="2.5"/>')
    for j in range(5):
        s.append(ring(320, 340, 224 - j * 5, 224 - j * 5, -40 + j * 5, 75 - j * 5, 4.5 - j * .6, INK))
        s.append(ring(320, 340, 224 - j * 5, 224 - j * 5, 170 + j * 6, 230 - j * 6, 3 - j * .4, INK))
    for k in range(12):
        a = radians(k * 30 + 15)
        s.append(bolt(320 + 214 * cos(a), 340 + 214 * sin(a), 11))
    s.append(f'<circle cx="320" cy="340" r="197" fill="none" stroke="{INK}" stroke-width="7"/>')
    # Hinge and wing nut
    s.append(f'<path d="M68 306H104V374H68Z" fill="{BONE}" {line}/><path d="M68 328H104M68 352H104" stroke="{INK}" stroke-width="4"/>'
             f'<path d="M560 334C552 306 566 286 586 288C604 292 600 316 578 334ZM560 346C552 374 566 394 586 392C604 388 600 364 578 346Z" fill="{BONE}" {line}/>'
             f'<path d="M578 298Q572 312 570 326M578 382Q572 368 570 354" fill="none" stroke="{INK}" stroke-width="3"/><circle cx="566" cy="340" r="14" fill="{BONE}" {line}/><circle cx="566" cy="340" r="5" fill="{INK}"/>')
    # Neck ring
    s.append(f'<path d="M70 566H570L580 624H60Z" fill="{BONE}" {line}/><path d="M66 594H574" stroke="{INK}" stroke-width="4"/>')
    for k in range(27):
        x = 78 + k * 18.2
        s.append(gouge([(x + (x - 320) * .01 * t, 568 + t * 5) for t in range(6)], 3 + 3.5 * k / 27, INK))
    # Breastplate
    s.append(f'<path d="M62 624H578C640 660 662 740 640 800C540 846 420 846 320 846C220 846 100 846 0 800C-22 740 0 660 62 624Z" fill="{BONE}" {line}/>'
             f'<path d="M84 648H556C604 680 622 734 608 780C520 818 420 820 320 820C220 820 120 818 32 780C18 734 36 680 84 648Z" fill="none" stroke="{INK}" stroke-width="3"/>')
    for j in range(9):
        s.append(gouge([(470 + j * 13 + t * 2.2, 660 + j * 5 + t * (11 - j * .7)) for t in range(12)], 6 - j * .35, INK))
        s.append(gouge([(170 - j * 13 - t * 2.2, 664 + j * 6 + t * (9 - j * .7)) for t in range(12)], 3.5 - j * .25, INK))
    base = ((578, 624), (640, 660), (662, 740), (640, 800)), ((62, 624), (0, 660), (-22, 740), (0, 800))
    s.append(edge_hatch(base[0], 26, .04, .98, 44, 4) + edge_hatch(base[1], 20, .1, .98, 26, 3, -1))
    for row in range(3):  # Shade along the bottom edge
        s += [gouge([(60 + row * 14 + k * 21 + t * 2.4, 828 - row * 11 + 8 * sin(pi * k / 25) - t * .6) for t in range(8)], 2.6 - row * .5, INK) for k in range(25 - row)]
    for x, y, r in ((96, 742, 15), (122, 762, 11), (74, 766, 10), (104, 778, 8), (520, 640, 10), (538, 652, 7), (140, 560, 11), (160, 552, 8), (122, 548, 7)):
        s.append(barnacle(x, y, r))
    for x, y in ((34, 690), (22, 752), (84, 812), (190, 832), (450, 832), (556, 812), (618, 752), (606, 690)):
        s.append(bolt(x, y, 10))
    # Name plate, left blank for the page to fill in
    s.append(f'<path d="M172 684Q320 660 468 684V772Q320 796 172 772Z" fill="{INK}" stroke="{INK}" stroke-width="8"/><path d="M180 691Q320 668 460 691V765Q320 787 180 765Z" fill="none" stroke="{BONE}" stroke-width="2.5"/>')
    s.append("</g></svg>")
    return "".join(s)


def wheel():
    """Ship's wheel with turned spokes and an open hub."""
    s = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-200 -200 400 400"><g stroke="{INK}" stroke-width="3" stroke-linejoin="round">']
    for k in range(8):
        s.append(f'<g transform="rotate({k * 45})"><path d="M-6 -40L-8 -70L-5 -76L-9 -100L-7 -124H7L9 -100L5 -76L8 -70L6 -40Z" fill="{BONE}"/>'
                 f'<path d="M-6 -152L-5 -160C-13 -168 -10 -190 0 -196C10 -190 13 -168 5 -160L6 -152Z" fill="{BONE}"/>'
                 f'<path d="M3 -44V-68M4 -82V-118M5 -170Q6 -182 2 -188" stroke-width="2.5" fill="none"/></g>')
    s.append(f'<path fill-rule="evenodd" d="M0 -154A154 154 0 1 1 0 154A154 154 0 1 1 0 -154ZM0 -120A120 120 0 1 0 0 120A120 120 0 1 0 0 -120Z" fill="{BONE}"/></g>')
    s.append(f'<g fill="none" stroke="{INK}"><circle r="147" stroke-width="2"/><circle r="127" stroke-width="2"/></g>')
    for k in range(8):
        a = k * 45 + 22.5
        s.append(f'<path transform="rotate({a})" d="M-4 -153V-121M4 -153V-121" stroke="{INK}" stroke-width="2.5"/>')
        s += [ring(0, 0, 143 - j * 5, 143 - j * 5, a - 18 + j * 2, a + 18 - j * 2, 3, INK) for j in range(3) if 0 <= k <= 4]
        x, y = 137 * cos(radians(k * 45)), 137 * sin(radians(k * 45))
        s.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="5" fill="{INK}"/>')
    s.append(f'<circle r="42" fill="{BONE}" stroke="{INK}" stroke-width="4"/><circle r="27" fill="{INK}"/><circle r="19" fill="{BONE}"/>' + star(0, 0, 17) + "</svg>")
    return "".join(s)


def rope(vertical=False):
    """A length of three-strand rope that repeats without a seam."""
    s = [f'<rect width="48" height="22" fill="{INK}"/>']
    for k in range(-1, 4):
        x = k * 16
        s.append(f'<path d="M{x} 19C{x + 3} 11 {x + 10} 11 {x + 15} 3C{x + 21} 3 {x + 21} 8 {x + 18} 12C{x + 14} 18 {x + 7} 20 {x} 19Z" fill="{BONE}"/>'
                 f'<path d="M{x + 5} 16C{x + 9} 13 {x + 13} 12 {x + 16} 7M{x + 9} 17C{x + 12} 15 {x + 15} 13 {x + 17} 10" stroke="{INK}" stroke-width="1.2" fill="none"/>')
    if vertical:
        return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 22 48"><g transform="matrix(0 1 1 0 0 0)">{"".join(s)}</g></svg>'
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 22">{"".join(s)}</svg>'


def ribbon():
    """A swallow-tailed banner for the Chart Room's name."""
    edge = f'stroke="{INK}" stroke-width="3" stroke-linejoin="round"'
    s = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 540 104" preserveAspectRatio="none">']
    for flip in ("", ' transform="matrix(-1 0 0 1 540 0)"'):
        s.append(f'<g{flip}>' + poly([(4, 30), (92, 22), (92, 92), (4, 100), (30, 66)], BONE, edge) + poly([(66, 80), (92, 92), (92, 76)], RED, edge))
        s += [gouge([(26 + k * 7 + t, 34 - k * .6 + t * 5) for t in range(8 + k % 3 * 2)], 2.4, INK) for k in range(8)]
        s.append("</g>")
    top = [(66 + 408 * t / 24, 8 + 7 * sin(pi * t / 24)) for t in range(25)]
    s.append(poly(top + [(x, y + 70) for x, y in top[::-1]], BONE, edge))
    s += [gouge([(x, y + 6 + off) for x, y in top[1:-1]], 2.2, INK) for off in (0, 58)]
    for side in (1, -1):  # Shade where the cloth turns under
        s += [gouge([((78 if side == 1 else 462) + side * t * (3 + k % 3), 24 + k * 5 + t * .3) for t in range(9)], 2.2, INK) for k in range(9)]
    return "".join(s) + "</svg>"


def stars():
    """Night sky behind the lighthouse."""
    s = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 900">']
    rng = Random(7)
    for k in range(90):
        x, y, r = round(rng.random() * 200), round(rng.random() * 900), .5 + rng.random()
        if k % 9:
            s.append(f'<circle cx="{x}" cy="{y}" r="{r:.1f}" fill="{BONE}" opacity=".7"/>')
        else:
            s.append(f'<path d="M{x} {y - 6}L{x + 1.2} {y - 1.2}L{x + 6} {y}L{x + 1.2} {y + 1.2}L{x} {y + 6}L{x - 1.2} {y + 1.2}L{x - 6} {y}L{x - 1.2} {y - 1.2}Z" fill="{BONE}"/>')
    return "".join(s) + "</svg>"


def smooth(points, steps=10):
    """Catmull-Rom curve through the points."""
    p = [points[0], *points, points[-1]]
    out = []
    for a, b, c, d in zip(p, p[1:], p[2:], p[3:]):
        for k in range(steps):
            t = k / steps
            out.append(tuple(.5 * (2 * b[i] + (c[i] - a[i]) * t + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t * t + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * t ** 3) for i in range(len(b))))
    return out + [points[-1]]


# Each fish faces left. Body is (x, top, bottom); fins are the outline and how many rays to cut; tail is an outline.
FISH = {
    "spotted-bay-bass": dict(
        body=[(14, 92, 96), (40, 72, 112), (80, 52, 126), (130, 42, 132), (190, 44, 132), (250, 56, 120), (305, 72, 104), (336, 76, 102)],
        fins=[([(112, 48), (122, 26), (136, 8), (150, 20), (168, 24), (186, 28), (206, 38), (222, 26), (254, 24), (278, 40), (286, 66)], 17),
              ([(222, 124), (232, 150), (250, 156), (268, 142), (272, 112)], 7), ([(118, 128), (128, 158), (146, 162), (156, 130)], 6)],
        tail=[(330, 76), (356, 62), (388, 50), (398, 70), (400, 90), (398, 110), (388, 130), (356, 116), (330, 102)], gill=104, eye=(62, 76, 8), mouth=[(14, 95), (36, 100), (56, 101)], pectoral=(112, 98, 46), marks="spots"),
    "shortfin-corvina": dict(
        body=[(10, 88, 98), (44, 72, 110), (90, 58, 120), (150, 52, 122), (215, 56, 116), (280, 68, 106), (330, 78, 100), (346, 80, 99)],
        fins=[([(118, 57), (130, 32), (142, 18), (162, 32), (184, 46), (196, 56)], 9), ([(200, 58), (206, 38), (240, 40), (280, 48), (306, 60), (308, 76)], 17),
              ([(246, 112), (254, 136), (270, 138), (280, 108)], 7), ([(130, 122), (142, 148), (158, 150), (164, 122)], 6)],
        tail=[(342, 80), (368, 66), (396, 54), (400, 74), (408, 90), (400, 106), (396, 126), (368, 112), (342, 99)], gill=100, eye=(56, 80, 7), mouth=[(8, 94), (30, 95), (52, 101)], pectoral=(108, 96, 44), marks="wavy"),
    "pacific-bonito": dict(
        body=[(10, 90, 92), (44, 70, 110), (96, 52, 126), (160, 48, 130), (225, 58, 120), (285, 74, 104), (334, 85, 94), (352, 86, 93)],
        fins=[([(108, 52), (114, 28), (128, 30), (150, 36), (176, 42), (200, 50), (212, 56)], 14), ([(216, 58), (226, 34), (238, 36), (240, 52), (252, 64)], 6),
              ([(226, 119), (238, 146), (248, 142), (248, 126), (258, 112)], 6), ([(116, 128), (124, 146), (136, 148), (142, 130)], 5),
              *[([(262 + k * 14, 66 + k * 4), (270 + k * 14, 58 + k * 4), (272 + k * 14, 70 + k * 4)], 0) for k in range(5)],
              *[([(262 + k * 14, 112 - k * 4), (270 + k * 14, 121 - k * 4), (272 + k * 14, 108 - k * 4)], 0) for k in range(5)]],
        tail=[(348, 86), (366, 74), (384, 46), (408, 24), (396, 62), (388, 90), (396, 118), (408, 156), (384, 134), (366, 106), (348, 93)], gill=98, eye=(46, 80, 6.5), mouth=[(10, 91), (32, 97), (52, 99)], pectoral=(104, 88, 36), marks="stripes"),
    "bonefish": dict(
        body=[(10, 92, 100), (36, 78, 110), (80, 62, 118), (140, 54, 120), (205, 56, 118), (270, 70, 108), (326, 82, 99), (342, 83, 98)],
        fins=[([(158, 55), (166, 34), (178, 16), (192, 32), (208, 48), (226, 60)], 10), ([(268, 108), (276, 126), (288, 124), (296, 104)], 5), ([(196, 118), (208, 142), (222, 142), (228, 115)], 6)],
        tail=[(338, 83), (360, 68), (384, 38), (406, 22), (396, 56), (378, 90), (396, 126), (406, 160), (384, 142), (360, 113), (338, 98)], gill=88, eye=(50, 82, 8.5), mouth=[(20, 105), (34, 104), (44, 106)], pectoral=(96, 106, 38), marks="lines"),
    "leopard-shark": dict(
        body=[(6, 92, 98), (36, 76, 108), (84, 66, 114), (140, 62, 114), (200, 68, 110), (260, 78, 104), (310, 84, 99), (346, 82, 95)],
        fins=[([(134, 64), (152, 40), (168, 26), (180, 32), (180, 50), (188, 66)], 7), ([(232, 74), (248, 52), (262, 44), (270, 50), (268, 64), (276, 80)], 6),
              ([(252, 104), (266, 122), (276, 120), (280, 101)], 4), ([(190, 110), (204, 130), (216, 128), (216, 107)], 4), ([(98, 110), (120, 140), (140, 154), (150, 146), (142, 126), (134, 112)], 8)],
        tail=[(338, 82), (364, 66), (392, 44), (412, 34), (406, 54), (394, 70), (382, 82), (378, 98), (368, 120), (358, 116), (352, 102), (338, 96)], gill=0, eye=(40, 85, 5), mouth=[(20, 104), (30, 101), (42, 106)], pectoral=None, marks="saddles"),
    "california-halibut": dict(
        body=[(12, 82, 92), (38, 58, 112), (80, 36, 132), (140, 24, 144), (200, 28, 140), (262, 48, 120), (312, 72, 98), (338, 76, 95)],
        fins=[([(52, 50), (70, 28), (104, 10), (150, 2), (204, 6), (256, 26), (300, 54), (314, 74)], 40), ([(74, 128), (92, 150), (130, 164), (174, 166), (222, 158), (266, 138), (302, 114), (314, 97)], 34)],
        tail=[(332, 76), (358, 60), (390, 46), (396, 66), (390, 86), (396, 106), (390, 126), (358, 112), (332, 95)], gill=92, eye=(50, 70, 7), mouth=[(12, 90), (34, 94), (58, 92)], pectoral=(98, 88, 40), marks="mottled"),
}


def fish(name):
    f = FISH[name]
    rng = Random(name)
    edge = f'stroke="{INK}" stroke-width="2.4" stroke-linejoin="round"'
    curve = smooth(f["body"])
    x_first, x_last = curve[0][0], curve[-1][0]

    def at(x):
        for (x0, a0, b0), (x1, a1, b1) in zip(curve, curve[1:]):
            if x0 <= x <= x1 and x1 > x0:
                t = (x - x0) / (x1 - x0)
                return a0 + (a1 - a0) * t, b0 + (b1 - b0) * t
        return curve[0][1:] if x < x_first else curve[-1][1:]

    def body(x, v):
        """A point on the flank: v is 0 along the back and 1 along the belly."""
        top, bottom = at(x)
        return x, top + (bottom - top) * v

    s = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 170">']
    for outline, rays in f["fins"]:
        s.append(poly(smooth(outline, 5) if rays else outline, BONE, edge))
        (ax, ay), (bx, by), n = outline[0], outline[-1], len(outline) - 1
        for k in range(1, rays):
            t = k / rays
            i = min(int(t * n), n - 1)
            u = t * n - i
            ex, ey = (outline[i][j] + (outline[i + 1][j] - outline[i][j]) * u for j in (0, 1))
            rx = ax + (bx - ax) * t
            top, bottom = at(rx)
            ry = top if ey < (top + bottom) / 2 else bottom
            s.append(gouge([(rx + (ex - rx) * q, ry + (ey - ry) * q) for q in (0, .25, .5, .75, .93)], 2, INK))
    tail = f["tail"]
    s.append(poly(tail, BONE, edge))
    mid_y = (tail[0][1] + tail[-1][1]) / 2
    for k in range(17):
        t = .06 + k * .88 / 16
        i = min(int(t * (len(tail) - 1)), len(tail) - 2)
        u = t * (len(tail) - 1) - i
        ex, ey = (tail[i][j] + (tail[i + 1][j] - tail[i][j]) * u for j in (0, 1))
        sx = tail[0][0] + 4
        s.append(gouge([(sx + (ex - sx) * q, mid_y + (ey - mid_y) * (q ** 1.15)) for q in (.12, .35, .6, .92)], 2.2, INK))
    s.append(poly([(x, a) for x, a, _ in curve] + [(x, b) for x, _, b in curve[::-1]], BONE, edge))

    gill = f["gill"] or 112
    # Scales: little cupped cuts, smaller toward the tail
    if f["marks"] != "saddles":
        for row in range(1, 10):
            x = gill + 14 + (row % 2) * 4
            while x < x_last - 8:
                px, py = body(x, row / 10)
                r = 1.4 + 2.4 * (at(x)[1] - at(x)[0]) / 100
                s.append(f'<path d="M{px - r:.1f} {py - r:.1f}q{r * 1.5:.1f} {r:.1f} 0 {2 * r:.1f}" fill="none" stroke="{INK}" stroke-width=".9"/>')
                x += 8
    # Shade under the back and up from the belly
    for k in range(44):
        x = gill + 6 + (x_last - gill - 10) * k / 43
        deep = (.2, .12, .16, .1)[k % 4]
        s.append(gouge([body(x + 5 * q, .01 + deep * 1.5 * q) for q in (0, .3, .6, 1)], 2.6, INK))
        s.append(gouge([body(x + 4 * q, .99 - deep * q) for q in (0, .3, .6, 1)], 1.7, INK))
    # Lateral line
    s.append(gouge([body(gill + 4 + (x_last - gill - 6) * t / 20, .36 + .14 * (t / 20) - (.05 * sin(pi * t / 12) if t < 12 else 0)) for t in range(21)], 2.6, INK))

    marks = f["marks"]
    if marks in ("spots", "mottled"):
        for _ in range(150 if marks == "spots" else 80):
            x, v = gill + rng.random() * (x_last - gill - 8), .06 + rng.random() * (.72 if marks == "spots" else .88)
            px, py = body(x, v)
            r = (1.2 + rng.random() * 1.5) if marks == "spots" else (1.4 + rng.random() ** 2 * 6)
            if marks == "mottled" and r > 3.4:
                s.append(f'<ellipse cx="{px:.1f}" cy="{py:.1f}" rx="{r:.1f}" ry="{r * .8:.1f}" fill="none" stroke="{INK}" stroke-width="2" stroke-dasharray="3 1.6"/>')
            else:
                s.append(f'<circle cx="{px:.1f}" cy="{py:.1f}" r="{r:.1f}" fill="{INK}"/>')
        if marks == "spots":
            for _ in range(26):  # Its cheeks are spotted too
                x, v = 44 + rng.random() * (gill - 48), .3 + rng.random() * .55
                px, py = body(x, v)
                s.append(f'<circle cx="{px:.1f}" cy="{py:.1f}" r="{1 + rng.random() * .8:.1f}" fill="{INK}"/>')
    elif marks == "stripes":  # Slanted bars, up and back
        for k in range(9):
            s.append(gouge([body(gill + 4 + k * 21 + t * 6, .5 - t * .042) for t in range(12)], 4, INK))
    elif marks == "lines":
        for k in range(6):
            s.append(gouge([body(gill + 10 + t * (x_last - gill - 30) / 14, .1 + k * .055) for t in range(15)], 1.8, INK))
    elif marks == "wavy":
        for k in range(9):
            s.append(gouge([body(gill + 10 + k * 20 + t * 4, .42 - t * .035 + .02 * sin(t * 1.6)) for t in range(10)], 1.8, INK))
    elif marks == "saddles":
        for k, x in enumerate((74, 112, 158, 206, 252, 298, 334)):
            w = 15 - k * .9
            s.append(poly([body(x - w, .02), body(x + w, .02), body(x + w * .9, .26), body(x + w * .35, .42), body(x - w * .4, .4), body(x - w * .95, .24)], INK))
            s.append(poly([body(x - w * .45, .1), body(x + w * .45, .1), body(x + w * .3, .26), body(x - w * .3, .25)], BONE))
            px, py = body(x + 21, .3)
            if x < 330:
                s.append(f'<ellipse cx="{px:.1f}" cy="{py:.1f}" rx="{5 - k * .4:.1f}" ry="{4.4 - k * .4:.1f}" fill="{INK}"/>')
                px, py = body(x + 19, .56)
                s.append(f'<circle cx="{px:.1f}" cy="{py:.1f}" r="2.4" fill="{INK}"/>')
        for k in range(5):
            s.append(gouge([(88 + k * 6 - 3 * sin(pi * t / 6), 82 + t * 3.2) for t in range(7)], 2.6, INK))

    # Head
    if f["gill"]:
        for off, v0, v1, w in ((0, .1, .93, 5), (-12, .24, .84, 2.6)):
            s.append(gouge([(body(gill + off, v)[0] + (10 if off == 0 else 7) * sin(pi * (v - v0) / (v1 - v0)), body(gill + off, v)[1]) for v in (v0 + (v1 - v0) * t / 14 for t in range(15))], w, INK))
        for k in range(6):
            s.append(gouge([body(gill - 26 + k * 3.4 + q * 8, .62 + k * .04 + q * .03) for q in (0, .5, 1)], 1.8, INK))
        for k in range(9):
            s.append(gouge([body(x_first + 24 + k * (gill - x_first - 30) / 9 + q * 4, .02 + q * .1) for q in (0, .5, 1)], 2, INK))
    s.append(gouge(smooth(f["mouth"], 6), 3.6, INK))
    x, y, r = f["eye"]
    eyes = [(x, y, r)] + ([(x + 11, y - 17, r * .9)] if name == "california-halibut" else [])
    for x, y, r in eyes:
        s.append(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{BONE}" {edge}/><circle cx="{x}" cy="{y}" r="{r * .55:.1f}" fill="{INK}"/><circle cx="{x - r * .2:.1f}" cy="{y - r * .22:.1f}" r="{r * .17:.1f}" fill="{BONE}"/>')
    if f["pectoral"]:
        x, y, length = f["pectoral"]
        fan = [(x, y - 5), (x + length * .5, y - 7), (x + length, y + 3), (x + length * .92, y + 11), (x + length * .5, y + 13), (x, y + 5)]
        s.append(poly(smooth(fan, 5), BONE, edge))
        s += [gouge([(x + 4 + (length - 8) * q, y - 3 + k * 1.6 + (k - 1.2) * 2.6 * q) for q in (0, .3, .6, 1)], 1.7, INK) for k in range(5)]
    return "".join(s) + "</svg>"


def pen(points, width, color=INK, extra=""):
    """A plain pen line. Keeps its thickness when the drawing is stretched."""
    d = "L".join(f"{x:.1f} {y:.1f}" for x, y in points)
    return f'<path d="M{d}" fill="none" stroke="{color}" stroke-width="{width:.1f}" stroke-linecap="round" stroke-linejoin="round" {extra}/>'


def lighthouse_tower():
    """The shaft. It stretches to any width and height, so the menu can squash it."""
    rng = Random(1889)
    s = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 800" preserveAspectRatio="none"><style>path{vector-effect:non-scaling-stroke}</style>']
    left = lambda y: 36 - 24 * y / 800
    right = lambda y: 200 - left(y)
    s.append(poly([(left(0), 0), (right(0), 0), (right(800), 800), (left(800), 800)], WALL))

    def across(y, a, b, sag=7):
        """Part of a level line around the shaft; a and b run 0 (left edge) to 1 (right edge)."""
        w = right(y) - left(y)
        return [(left(y) + w * (a + (b - a) * t / 8), y + sag * sin(pi * (a + (b - a) * t / 8)) - sag * .5) for t in range(9)]

    for k in range(0, 8, 2):  # Every other course is painted black, with the detail scratched back out in white
        top, bottom = across(k * 100, 0, 1), across(k * 100 + 100, 0, 1)
        s.append(poly(top + bottom[::-1], DARK))
        for row in range(1, 7):  # Bricks showing through, mostly at the sides so the label stays clear
            y = k * 100 + row * 15
            for col in range(10):
                a = (col + row % 2 * .5) / 10
                if rng.random() < (.75 if a < .16 or a > .72 else .1) and a < .98:
                    s.append(pen(across(y, a + .01, min(1, a + .09)), 1, "#7d7664"))
                    if rng.random() < .6:
                        x, y0 = across(y, a, a + .001)[0]
                        s.append(pen([(x, y0), (x, y0 + 12)], 1, "#7d7664"))
        y = k * 100 + 4
        while y < k * 100 + 98:  # Light catching the left side
            s.append(pen(across(y, .012, .03 + rng.random() * .1), .9 + rng.random() * .8, BONE))
            y += 3.6 + rng.random() * 2.6
        for a, w in ((.012, 2), (.985, 1.3)):
            s.append(pen([across(k * 100 + 3 + t * 9.4, a, a + .001)[0] for t in range(11)], w, BONE))
        s.append(pen(across(k * 100 + 5, .03, .5), 1, BONE))
    y, drift = 3, .14
    while y < 798:  # Shadow side: level strokes that run in from the edge, some long, some short
        drift = min(.2, max(.08, drift + (rng.random() - .5) * .04))
        reach = drift + (rng.random() - .5) * .07
        if rng.random() > .05:
            s.append(pen(across(y, 1 - reach, 1), .9 + rng.random() * .9))
        if rng.random() > .3:
            s.append(pen(across(y + 2.4, 1 - reach * .5, 1), 1 + rng.random() * .9))
        y += 5.2 + rng.random() * 2.2
    for k in range(92):  # Crosshatch where it turns away
        y = 4 + k * 8.6 + rng.random() * 3
        w = right(y) - left(y)
        s.append(pen([(right(y) - 1, y), (right(y) - w * (.05 + rng.random() * .07), y + 11 + rng.random() * 6)], 1 + rng.random() * .5))
    for k in range(46):  # A few strokes on the lit side
        y = 6 + rng.random() * 786
        s.append(pen(across(y, 0, .03 + rng.random() * .07), .8 + rng.random() * .6))
    for k in range(9):  # Chipped plaster
        y, x = 30 + k * 86 + rng.random() * 30, left(400) + 4 + rng.random() * 8
        s.append(pen([(x, y), (x + 7, y + 3), (x + 5, y + 9), (x + 12, y + 12)], 1.1))
    for k in range(1, 8):  # One course for each section of the menu
        s.append(pen(across(k * 100, 0, 1), 2.2) + pen(across(k * 100 + 3.5, .02, .55 + rng.random() * .2), .9) + pen(across(k * 100 + 3.5, .72, 1), 1.6))
    for side in (left, right):  # Gone over twice, like a sketch
        for off, w in ((0, 2.6), (1.6, 1.1)):
            s.append(pen([(side(y) + (off if side is left else -off) + (rng.random() - .5) * 1.1, y) for y in range(0, 801, 40)], w))
    return "".join(s) + "</svg>"


def lighthouse_top():
    """Weathervane, dome, lamp room and gallery. The panes are open so the lamp shows through."""
    rng = Random(41)
    edge = f'stroke="{INK}" stroke-width="2.4" stroke-linejoin="round"'
    s = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 232">']
    ell = lambda cy, rx, ry, a: (120 + rx * cos(radians(a)), cy + ry * sin(radians(a)))
    # Back of the gallery rail
    for a in range(195, 346, 15):
        s.append(pen([ell(131, 97, 10, a), ell(158, 99, 12, a)], 1.6, BONE, 'opacity=".55"'))
    s.append(pen([ell(131, 97, 10, a) for a in range(180, 361, 6)], 2, BONE, 'opacity=".55"'))
    # Weathervane: a fish that points into the wind
    s.append(f'<path d="M118.5 6h3v26h-3z" fill="{BONE}"/>' + poly(smooth([(94, 13), (102, 8), (113, 7.5), (124, 9), (133, 12), (143, 6.5), (141, 13), (143, 19.5), (133, 14.5), (124, 17), (113, 18.5), (102, 17.5), (94, 13)], 4), BONE, edge))
    s.append(f'<circle cx="102" cy="12" r="1.5" fill="{INK}"/>' + "".join(pen([(110 + k * 5, 10), (112 + k * 5, 13), (110 + k * 5, 16)], 1) for k in range(4)))
    s.append(f'<ellipse cx="120" cy="29" rx="7" ry="5.5" fill="{BONE}" {edge}/>')
    # Dome
    s.append(f'<path d="M62 78C62 44 94 33 120 33S178 44 178 78Q120 88 62 78Z" fill="{RED}" {edge}/>')
    for x, w in ((78, 1.4), (98, 1.5), (120, 1.6), (142, 2), (162, 2.6)):  # Seams
        s.append(gouge([(120 + (x - 120) * (1 - (1 - t / 10) ** 2) ** .5 if t else 120, 34 + 47 * t / 10) for t in range(11)], w + 1.2, INK))
    for k in range(20):  # Hatching round the dark side
        t = k / 19
        y = 42 + 36 * t
        half = 58 * (1 - ((78 - y) / 45) ** 2) ** .5
        s.append(gouge([(120 + half * q, y + 4 * (1 - q) - 1) for q in (.98, .85, .7, .52 + rng.random() * .2)], 2.6, INK))
    for k in range(8):
        s.append(gouge([(72 + k * 3.4, 70 - k * 3.8 + t * 1.6) for t in range(6)], 1.6, INK))
    s.append(f'<path d="M56 77Q120 89 184 77V84Q120 97 56 84Z" fill="{BONE}" {edge}/>')
    s += [gouge([(150 + k * 4.2, 83.5 - k * .5), (150.5 + k * 4.2, 86.5 - k * .5), (150 + k * 4.2, 90 - k * .6)], 1.8, INK) for k in range(8)]
    # Lamp room: posts with open panes between
    for x, w in ((66, 5), (90, 3.6), (120, 3.6), (150, 3.6), (174, 5)):
        dip = 6 * (1 - ((x - 120) / 58) ** 2)
        s.append(f'<path d="M{x - w / 2} {86 + dip}V{154 + dip}H{x + w / 2}V{86 + dip}Z" fill="{BONE}" stroke="{INK}" stroke-width="1.6"/>')
    s.append(pen([(64 + t * 11.2, 112 + 5 * sin(pi * t / 10)) for t in range(11)], 4.6) + pen([(64 + t * 11.2, 112 + 5 * sin(pi * t / 10)) for t in range(11)], 2.2, BONE))
    for x in (156, 160.5, 165):  # Reflections
        s.append(pen([(x, 96), (x - 3, 107)], 1.2, BONE, 'opacity=".6"'))
    # Skirt wall, deck and brackets
    s.append(f'<path d="M62 146Q120 158 178 146V164Q120 176 62 164Z" fill="{BONE}" {edge}/>')
    s += [gouge([(140 + k * 4.8, 153 - k * .4 + t * 2.4) for t in range(6)], 2 + k * .12, INK) for k in range(8)]
    s.append(f'<path d="M43 178Q48 200 43.5 223Q120 237 196.5 223Q192 200 197 178Z" fill="{BONE}" {edge}/>')
    for k in range(9):  # Brackets, with deep shadow between
        a = -1 + k / 4
        x = 120 + a * 76
        s.append(f'<path d="M{x - 4.5 * (1 - abs(a) * .4):.1f} 176Q{x + 1:.1f} 186 {120 + a * 72:.1f} {200 - 5 * abs(a):.1f}Q{x + 6:.1f} 188 {x + 6 * (1 - abs(a) * .4):.1f} 176Z" fill="{INK}"/>')
    s += [gouge([(196 - t * (2.4 + k % 3), 203 + k * 4.2 + t * .7) for t in range(9)], 2.4, INK) for k in range(7)]
    for x in (74, 113, 152):  # Little square windows under the gallery
        s.append(f'<path d="M{x} 207l14 .5v14l-14-.5z" fill="{INK}"/><path d="M{x + 2.5} 209.500l9 .3v9l-9-.3z" fill="none" stroke="{BONE}" stroke-width="1"/>')
    s.append(poly([ell(160, 101, 13, a) for a in range(0, 181, 6)] + [ell(169, 99, 13, a) for a in range(180, -1, -6)], BONE, edge))
    s += [gouge([ell(161, 101, 13, a), ell(165, 100, 13, a), ell(169, 99, 13, a)], 2.2, INK) for a in range(8, 84, 5)]
    # Front of the rail
    for a in range(0, 181, 12):
        top, foot = ell(131, 97, 12, a), ell(160, 100, 13, a)
        s.append(pen([top, foot], 4.4) + pen([top, foot], 2.3, BONE))
    for cy, w in ((131, 3.2), (145, 1.8)):
        s.append(pen([ell(cy, 98, 12, a) for a in range(0, 181, 5)], w + 2.4) + pen([ell(cy, 98, 12, a) for a in range(0, 181, 5)], w, BONE))
    return "".join(s).replace(BONE, WALL) + "</svg>"


def boulder(cx, cy, rx, ry, rng):
    pts = [(cx + rx * cos(k * pi / 4.5) * (.84 + rng.random() * .3), cy + ry * sin(k * pi / 4.5) * (.84 + rng.random() * .3)) for k in range(9)]
    s = [poly(smooth(pts + pts[:1], 3), STONE, f'stroke="{INK}" stroke-width="2.2" stroke-linejoin="round"')]
    s += [gouge([(cx - rx * (.62 - k * .13) + t * rx * .09, cy - ry * (.12 + k * .13) - t * ry * .05) for t in range(6)], 1.6, BONE) for k in range(4)]
    for k in range(int(rx / 1.9)):  # Shade on the side away from the light
        x = cx + rx * (-.15 + .95 * k / (rx / 1.9))
        fall = max(0, 1 - ((x - cx) / rx) ** 2) ** .5 * ry
        s.append(gouge([(x - t * .7, cy + fall * (.88 - t * (.1 + .06 * (k % 3)))) for t in range(8)], 1.5 + .7 * k / rx * 1.9, INK))
    s.append(pen([(cx - rx * .5, cy - ry * .25), (cx - rx * .2, cy - ry * .45), (cx + rx * .1, cy - ry * .3)], 1))
    return "".join(s)


def lighthouse_base():
    """Dark footing, porch and steps, heaped rocks and the water. The doorway is left empty for the fisherman."""
    rng = Random(12)
    edge = f'stroke="{INK}" stroke-width="2.2" stroke-linejoin="round"'
    s = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 200" preserveAspectRatio="xMidYMax slice">']
    s.append(f'<path d="M14 0Q120 9 226 0L231 154H9Z" fill="{BONE}" {edge}/><path d="M14 4Q120 13 226 4L229 98Q120 108 11 98Z" fill="{INK}"/>')
    for k in range(58):  # Scratched-back highlights on the dark footing
        x = 16 + k * 3.3
        s.append(gouge([(x + t * 1.3, 10 + 6 * sin(pi * x / 240) + t * (5 + k % 3)) for t in range(int(6 + rng.random() * (3 if x > 170 else 8)))], max(.7, 2.6 - x / 110), BONE))
    s += [gouge([(224 - t * 7, 106 + k * 5 + t * .6) for t in range(6)], 2, INK) for k in range(8)]
    for x in (38, 202):
        s.append(f'<path d="M{x - 8} 82V52a8 8 0 0 1 16 0v30z" fill="{INK}" stroke="{BONE}" stroke-width="2.4"/><path d="M{x} 45v37M{x - 8} 64h16" stroke="{BONE}" stroke-width="1.6"/>')
    for cx, cy, rx, ry in ((10, 132, 23, 18), (44, 128, 20, 16), (66, 138, 15, 12), (172, 140, 14, 11), (237, 139, 15, 13),
                           (22, 152, 24, 14), (56, 153, 19, 12)):
        s.append(boulder(cx, cy, rx, ry, rng))
    # The jetty he fishes from, with his rod propped in the corner
    for x in (176, 204, 232):
        s.append(f'<path d="M{x - 4} 156h8v24h-8z" fill="{STONE}" stroke="{INK}" stroke-width="1.6"/>' + pen([(x + 2, 160), (x + 2, 178)], 1.4) + pen([(x - 4, 163), (x + 4, 165)], 1.6))
    s.append(f'<path d="M156 150L240 150V159H152Z" fill="{WALL}" {edge}/>' + "".join(pen([(166 + k * 11, 151), (164.5 + k * 11, 158)], 1.4) for k in range(7)))
    s.append(pen([(216, 151), (222, 120), (228, 92), (236, 66)], 3.4) + pen([(216, 151), (222, 120), (228, 92), (236, 66)], 1.6, BONE) + f'<circle cx="219" cy="136" r="3.4" fill="{BONE}" stroke="{INK}" stroke-width="1.4"/>' + pen([(236, 66), (238, 110), (238, 174)], .7, BONE))
    s.append(f'<path d="M80 62V150H160V62Z" fill="{BONE}" {edge}/><path d="M70 66L120 27L170 66L163 72L120 40L77 72Z" fill="{BONE}" {edge}/><path d="M92 62L120 41L148 62Z" fill="{INK}"/>' + star(120, 54, 8))
    s.append(f'<path d="M87 148V95a33 33 0 0 1 66 0V148Z" fill="{BONE}" stroke="{INK}" stroke-width="1.6"/><path d="M90 148V95a30 30 0 0 1 60 0V148Z" fill="{INK}"/>')
    s += [gouge([(158.5 - t * .8, 74 + k * 7 + t) for t in range(6)], 1.8, INK) for k in range(10)] + [gouge([(82 + t * .6, 76 + k * 9 + t) for t in range(5)], 1.2, INK) for k in range(8)]
    for k in range(3):
        w = 42 + k * 5
        s.append(f'<path d="M{120 - w} {148 + k * 6}H{120 + w}V{154 + k * 6}H{120 - w}Z" fill="{BONE}" stroke="{INK}" stroke-width="1.8"/>' + pen([(120 + w * .2, 151.5 + k * 6), (120 + w - 3, 151.5 + k * 6)], 1.3))
    s.append(f'<path d="M0 165Q30 160 62 165T124 170T186 165T240 164V200H0Z" fill="{INK}"/>')
    for k in range(58):  # Water, broken up like a pen sketch
        y = 167 + (k / 57) ** .8 * 31
        x = rng.random() * 240
        reach = 12 + rng.random() * 34
        s.append(gouge([(x - reach + t * reach / 4, y + 1.2 * sin(t * .8 + k)) for t in range(9)], 1 + rng.random() * 2, BONE))
    return "".join(s).replace(f'fill="{BONE}" stroke', f'fill="{WALL}" stroke') + "</svg>"


def door():
    """The plank door that shuts behind the fisherman. Same shape as the doorway in lighthouse_base."""
    s = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 168"><defs><clipPath id="d"><path d="M0 168V60a60 60 0 0 1 120 0V168Z"/></clipPath></defs><g clip-path="url(#d)"><rect width="120" height="168" fill="{RED}"/>']
    for k in range(1, 6):
        s.append(gouge([(k * 20 + .6 * sin(t), t * 17 - 2) for t in range(11)], 4.4, INK))
    for k in range(30):  # Wood grain
        x, y = 5 + k * 37 % 112, 6 + k * 53 % 140
        s.append(gouge([(x + .8 * sin(t + k), y + t * (3 + k % 3)) for t in range(8)], 1.8, INK))
    for y in (58, 132):  # Iron straps
        s.append(f'<path d="M-4 {y - 6}H78L92 {y}L78 {y + 6}H-4Z" fill="{INK}"/>' + "".join(f'<circle cx="{x}" cy="{y}" r="2.6" fill="{BONE}"/>' for x in (12, 36, 60)))
    s.append(f'<circle cx="60" cy="92" r="19" fill="{BONE}" stroke="{INK}" stroke-width="4"/><circle cx="60" cy="92" r="12" fill="#f3c15f" stroke="{INK}" stroke-width="3"/><path d="M60 80V104M48 92H72" stroke="{INK}" stroke-width="2.6"/>')
    s.append(f'<circle cx="105" cy="100" r="6" fill="{BONE}" stroke="{INK}" stroke-width="3"/></g><path d="M2 168V60a58 58 0 0 1 116 0V168Z" fill="none" stroke="{INK}" stroke-width="5"/></svg>')
    return "".join(s)


if __name__ == "__main__":
    ART.mkdir(exist_ok=True)
    for name, art in (("lighthouse-tower", lighthouse_tower()), ("lighthouse-top", lighthouse_top()), ("lighthouse-base", lighthouse_base()), ("door", door())):
        (ART / f"{name}.svg").write_text(art, encoding="utf-8")
    for name in FISH:
        (ART / f"{name}.svg").write_text(fish(name), encoding="utf-8")
    for name, art in (("ribbon", ribbon()), ("stars", stars()), ("helmet", helmet()), ("wheel", wheel()), ("rope", rope()), ("rope-up", rope(True))):
        (ART / f"{name}.svg").write_text(art, encoding="utf-8")
    (ART / "emblem.svg").write_text(emblem(), encoding="utf-8")
    for name, art in emblem_layers().items():
        (ART / f"emblem-{name}.svg").write_text(art, encoding="utf-8")
    for name, art in (("cloth", cloth()), ("cloth-fold", cloth_fold(INK)), ("cloth-shine", cloth_fold("#d4573c"))):
        (ART / f"{name}.svg").write_text(art, encoding="utf-8")
    for k in range(5):
        (ART / f"surf-{k + 1}.svg").write_text(surf(k), encoding="utf-8")
