"""Draws the pieces of the two small moving scenes under Sail and Fish, and the posts that hold the ropes up. Run: python tools/draw_scenes.py"""
from math import cos, sin, pi, radians
from random import Random

from draw_art import ART, BONE, DARK, INK, RED, STONE, WALL, gouge, pen, poly, smooth, sloop, waves

COAT, HAT, BRIM, SKIN, BEARD = "#75683c", "#a08e50", "#b9a55f", "#c9bc9d", "#f4ecd8"
LAMP, FLAME = "#f3c15f", "#fff0c4"
EDGE = f'stroke="{INK}" stroke-width="3.2" stroke-linejoin="round"'


def svg(box, art):
    x, y, w, h = box
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x} {y} {w} {h}" width="{w}" height="{h}">{art}</svg>'


def rows(length, amp, height):
    """One row of swells that repeats every 1200."""
    return svg((0, 0, 1200, height), waves(1200, amp + 6, amp, length, length * .4, height + 30))


def bridge():
    """The Coronado Bridge, shore to shore: a long bend of road over tall arched piers, running off both edges."""
    road = lambda x: 112 - 84 * sin(pi * (x + 60) / 900) ** 1.5
    deck = [(x, road(x)) for x in range(-10, 771, 10)]
    s = []
    for x in range(14, 760, 46):
        y, half = road(x), 6.5 + (112 - road(x)) * .03
        inner = half * .5
        arch = y + 13 + inner
        s.append(f'<path fill-rule="evenodd" d="M{x - half:.1f} {y:.1f}H{x + half:.1f}L{x + half + 1.5:.1f} 160H{x - half - 1.5:.1f}ZM{x - inner:.1f} 160V{arch:.1f}A{inner:.1f} {inner:.1f} 0 0 1 {x + inner:.1f} {arch:.1f}V160Z" fill="{WALL}"/>')
        s.append(pen([(x + half - 1.6, y + 10), (x + half - .6, 150)], 1.3))
    s.append(poly([(x, y - 3) for x, y in deck] + [(x, y + 7) for x, y in deck[::-1]], WALL))
    s.append(pen([(x, y + 1) for x, y in deck], 1.4) + pen([(x, y + 4.4) for x, y in deck], .9))
    s.append(pen([(x, y - 8) for x, y in deck], 1.1, WALL))
    s += [pen([(x, road(x) - 3), (x, road(x) - 8)], 1, WALL) for x in range(0, 765, 12)]
    s += [pen([(x, road(x) - 3), (x, road(x) - 20), (x + 6, road(x) - 21)], 1.5, WALL) for x in range(37, 760, 92)]
    for x, long in ((120, 15), (252, 26), (420, 15), (610, 15)):  # Traffic
        y, tilt = road(x), (road(x + 8) - road(x - 8)) / 16 * 57
        cab = f'M{-long} 0V-9H{long - 9}V-7H{long - 3}L{long} -3V0Z' if long > 20 else f'M{-long} 0V-4L{-long * .55:.1f} -5L{-long * .3:.1f} -9H{long * .35:.1f}L{long * .65:.1f} -5L{long} -4V0Z'
        s.append(f'<g transform="translate({x} {y - 4:.1f}) rotate({tilt:.1f}) scale(.8)"><path d="{cab}" fill="{BONE}" stroke="{INK}" stroke-width="1.6"/><circle cx="{-long * .55:.1f}" r="2.6" fill="{INK}" stroke="{BONE}"/><circle cx="{long * .55:.1f}" r="2.6" fill="{INK}" stroke="{BONE}"/></g>')
    return svg((0, 0, 760, 150), "".join(s))


def sun(disc=BONE, rays=BONE):
    s = [f'<circle r="25" fill="{disc}"' + (f' stroke="{rays}" stroke-width="3"/>' if rays != disc else "/>")]
    for k in range(24):
        a, r = radians(k * 15), 47 if k % 2 == 0 else 39
        s.append(poly([(30 * cos(a - .05), 30 * sin(a - .05)), (r * cos(a), r * sin(a)), (30 * cos(a + .05), 30 * sin(a + .05))], rays, "" if rays == disc else f'stroke="{rays}" stroke-width="1.4"'))
    s += [gouge([((21 - j * 4) * cos(radians(t)), (21 - j * 4) * sin(radians(t))) for t in range(-30 + j * 9, 92 - j * 7, 6)], 2.4 - j * .3, INK) for j in range(4)]
    return svg((-50, -50, 100, 100), "".join(s))


def moon():
    s = [f'<path d="M8 -30A31 31 0 1 0 29 14A25 25 0 0 1 8 -30Z" fill="{BONE}"/>']
    s += [gouge([((27 - j * 4.4) * cos(radians(t)), (27 - j * 4.4) * sin(radians(t))) for t in range(105 + j * 6, 215 - j * 9, 6)], 2.4 - j * .4, INK) for j in range(3)]
    for x, y, r in ((30, -28, 6), (-40, -34, 5), (40, 2, 3.5), (-44, 26, 4), (18, 40, 3)):
        s.append(f'<path d="M{x} {y - r}L{x + r * .22} {y - r * .22}L{x + r} {y}L{x + r * .22} {y + r * .22}L{x} {y + r}L{x - r * .22} {y + r * .22}L{x - r} {y}L{x - r * .22} {y - r * .22}Z" fill="{BONE}"/>')
    return svg((-50, -50, 100, 100), "".join(s))


def gusts():
    """Wind, as long thin cuts with a curl on the end of a few. Repeats every 800."""
    rng = Random(5)
    s = []
    for k in range(9):
        x, y, reach = 20 + k * 84, 14 + (k * 37) % 84, 60 + rng.random() * 70
        if x + reach > 790:
            continue
        s.append(gouge([(x + reach * t / 12, y + 2.4 * sin(t * .7 + k)) for t in range(13)], 2.4, BONE))
        if k % 3 == 0:
            cx, cy = x + reach * .8, y - 9
            s.append(gouge([(x + reach * .35 + t * reach * .05, y - 1 - t * .1) for t in range(9)] + [(cx + 9 * cos(radians(a)), cy + 8 * sin(radians(a))) for a in range(80, -190, -22)], 2.4, BONE))
    return svg((0, 0, 800, 110), "".join(s))


def head():
    """The lighthouse keeper's head, turned to face left. The neck is at 0,0."""
    return f'''<g transform="scale(-.6 .6) translate(-50 -86)" stroke="{INK}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">
<path fill="{SKIN}" stroke-width="3" d="M30 32H70V66H30Z"/><path fill="{BEARD}" stroke-width="3" d="M28 46C22 70 28 90 38 97L42 94L46 104L51 98L56 104L60 94L64 96C73 88 78 70 72 46Q70 62 62 66Q50 60 38 66Q30 62 28 46Z"/>
<path fill="none" stroke="{STONE}" stroke-width="3" d="M35 72Q36 82 41 89M45 78Q45 88 48 95M56 78Q56 88 53 95M65 72Q64 82 60 89"/><path fill="{BEARD}" stroke-width="2.5" d="M50 63Q40 60 33 71Q43 76 50 69Q57 76 67 71Q60 60 50 63Z"/>
<path fill="#a8997a" stroke-width="2.5" d="M47 52Q46 63 53 63Q60 63 57 52"/><path fill="none" stroke-width="4.5" d="M44 52v.1M63 52v.1"/><path fill="none" stroke="{BEARD}" stroke-width="3.5" d="M37 46L46 45M59 45L68 46"/>
<path fill="{WALL}" stroke-width="3" d="M60 71L77 74V63H89V75Q87 82 80 82L60 76Z"/><path fill="{HAT}" d="M27 36C24 10 40 3 50 3S76 10 73 36Q50 28 27 36Z"/>
<path fill="none" stroke="{BEARD}" stroke-width="4" d="M39 12Q34 20 35 28"/><path fill="none" stroke-width="3.5" d="M60 8Q65 18 64 28"/><path fill="{BRIM}" d="M6 49Q17 27 50 26T94 49Q73 38 50 39T6 49Z"/><path fill="none" stroke="{BEARD}" stroke-width="3" d="M20 38Q29 32 42 31"/></g>'''


def angler(rod):
    """Sitting, facing left, with a rod out over the water. He sits on 0,0. Legs are drawn by whoever seats him."""
    s = [f'<path d="M-15 -58C-26 -34 -26 -14 -24 2H27C32 -18 28 -46 17 -60Z" fill="{COAT}" {EDGE}/>']
    s += [gouge([(24 - k * 5 - t * .3, -48 + k * 5 + t * (5 - k * .4)) for t in range(9)], 2.6, INK) for k in range(4)]
    s.append(pen([(-9, -52), (-14, -34), (-15, -4)], 2) + "".join(f'<circle cx="{-19 + k * .4}" cy="{-34 + k * 12}" r="1.8" fill="{BONE}"/>' for k in range(3)))
    tip = smooth([(-26, -20), (-46, -36), (-46 + (rod[0] + 46) * .5, -36 + (rod[1] + 36) * .58), rod], 8)
    s.append(pen(tip, 6) + pen(tip[:14], 3.4, BONE) + pen(tip[13:], 2.2, BONE))
    s.append(f'<circle cx="-38" cy="-24" r="6" fill="{WALL}" stroke="{INK}" stroke-width="2.4"/><circle cx="-38" cy="-24" r="1.8" fill="{INK}"/>')
    s.append(f'<path d="M-2 -52C-14 -46 -20 -36 -24 -31L-44 -37L-48 -27L-24 -18C-8 -22 6 -34 10 -46Z" fill="{COAT}" {EDGE}/>' + pen([(-4, -43), (-14, -32), (-24, -26)], 1.8, HAT))
    s.append(f'<circle cx="-48" cy="-32" r="6" fill="{SKIN}" stroke="{INK}" stroke-width="2.6"/>')
    return "".join(s) + f'<g transform="translate(-2 -56)">{head()}</g>'


def pier():
    """A timber pier running off to the right. The top of the deck is at y=0 and the piles go down 260."""
    s = []
    for x, w in ((34, 15), (118, 16), (206, 17)):
        s.append(f'<path d="M{x - w / 2} 6L{x - w / 2 - 2} 262H{x + w / 2 + 2}L{x + w / 2} 6Z" fill="{WALL}" {EDGE}/>')
        for k in range(17):  # Wet, worn shade down the right of each pile
            s.append(gouge([(x + w * .42 - t * 1.1 * (1 + k % 2 * .5), 20 + k * 14.5 + t * .8) for t in range(7)], 2.2, INK))
        s += [pen([(x - w * .2, 24 + k * 44), (x - w * .16, 48 + k * 44)], 1.3) for k in range(5)]
        for k in range(12):  # Barnacles and weed below the high-tide line
            s.append(f'<circle cx="{x - w * .3 + (k * 7) % 11}" cy="{100 + k * 13}" r="{2.4 - k % 3 * .5}" fill="{BONE}" stroke="{INK}" stroke-width="1.5"/>')
    s.append(f'<path d="M34 34L118 92M118 34L34 92M118 34L206 92M206 34L118 92" stroke="{INK}" stroke-width="10"/><path d="M34 34L118 92M118 34L34 92M118 34L206 92M206 34L118 92" stroke="{WALL}" stroke-width="5"/>')
    s.append(f'<path d="M10 12H270V24H10Z" fill="{STONE}" {EDGE}/><path d="M0 0H270V13H0Z" fill="{WALL}" {EDGE}/>' + "".join(pen([(14 + k * 17, 1), (12.5 + k * 17, 12)], 1.6) for k in range(16)))
    s += [gouge([(20 + k * 12 + t * 1.4, 22 - t * .5) for t in range(7)], 1.8, INK) for k in range(21)]
    # Bucket with a tail sticking out, and a lamp post
    s.append(f'<path d="M126 -22H154L150 -1H130Z" fill="{RED}" {EDGE}/><path d="M125 -22Q140 -48 155 -22" fill="none" stroke="{BONE}" stroke-width="2.4"/><path d="M136 -23L132 -41L141 -34L150 -41L146 -23Z" fill="{BONE}" {EDGE}/>')
    s.append(f'<path d="M212 0V-74" stroke="{INK}" stroke-width="11"/><path d="M212 0V-74" stroke="{WALL}" stroke-width="6"/><path d="M202 -74H222L219 -96H205Z" fill="{BONE}" {EDGE}/><path d="M199 -96H225L212 -108Z" fill="{WALL}" {EDGE}/>' + pen([(212, -92), (212, -78)], 3, RED))
    legs = f'<path d="M40 -13H-2Q-15 -13 -15 0V32H3V7H40Z" fill="{STONE}" {EDGE}/><path d="M-17 28H4V46H-28Q-28 36 -17 36Z" fill="{DARK}" stroke="{BONE}" stroke-width="2.2" stroke-linejoin="round"/>' + pen([(-9, 4), (-9, 24)], 1.6)
    s.append(legs + f'<g transform="translate(44 0)">{angler((-150, -76))}</g>')
    return svg((-112, -130, 382, 392), "".join(s))


def kayak():
    """The same fisherman in a kayak. The water line is y=0."""
    s = [f'<g transform="translate(14 -4)">{angler((-140, -72))}</g>']
    s.append(f'<path d="M-128 -20C-84 -8 70 -8 132 -24C112 8 66 18 0 18C-62 18 -108 8 -128 -20Z" fill="{RED}" {EDGE}/>')
    s.append(f'<path d="M-122 -13C-70 0 66 0 124 -16C118 -8 112 -4 106 -1C50 8 -60 8 -108 -2C-114 -5 -118 -9 -122 -13Z" fill="{BONE}" stroke="{INK}" stroke-width="2"/>')
    s += [gouge([(-70 + k * 12 + t * 1.2, 15 - abs(k - 6) * .5 - t * 1.3) for t in range(6)], 2.2, INK) for k in range(14)]
    s.append(f'<path d="M-24 -15Q14 -24 54 -15Q14 -6 -24 -15Z" fill="{DARK}" {EDGE}/>')
    s.append(f'<g transform="rotate(-7 60 -20)"><path d="M12 -22H122" stroke="{INK}" stroke-width="7"/><path d="M12 -22H122" stroke="{WALL}" stroke-width="3.4"/><path d="M118 -28C134 -36 152 -34 158 -26C156 -16 138 -12 118 -17Z" fill="{WALL}" {EDGE}/></g>')
    return svg((-140, -134, 304, 156), "".join(s))


def bobber():
    s = f'<path d="M-2 -20H2V-8H-2Z" fill="{BONE}"/><circle r="10" fill="{BONE}" stroke="{INK}" stroke-width="2.4"/><path d="M-10 0A10 10 0 0 1 10 0Q0 4 -10 0Z" fill="{RED}" stroke="{INK}" stroke-width="2"/>'
    return svg((-14, -22, 28, 34), s + pen([(-5, -4), (-2, -7)], 1.6, BONE))


def bait():
    """Hook and worm on the end of the line, which comes in at the top middle."""
    hook = "M14 0V20C14 32 -2 32 -2 21"
    return svg((-6, 0, 30, 34), f'<path d="{hook}" fill="none" stroke="{BONE}" stroke-width="2.6" stroke-linecap="round"/>' + poly([(-5, 24), (-2, 14), (3, 23)], BONE) + f'<path d="M14 10Q21 14 16 19T13 28Q6 34 3 27" fill="none" stroke="{RED}" stroke-width="4.4" stroke-linecap="round"/>')


def seabed():
    """Sand, stones and eelgrass. Repeats every 600."""
    rng = Random(77)
    s = []
    for k in range(66):
        cluster = sin(k * .42) + .6 * sin(k * .17 + 2)
        if cluster < -.1:
            continue
        x, tall = 8 + k * 8.9, 20 + 24 * cluster + rng.random() * 14
        lean = -4 + rng.random() * 12
        s.append(gouge([(x + lean * (t / 10) ** 2 + 2.4 * sin(t * .6 + k), 84 - tall * t / 10) for t in range(-6, 11)], 4.6, BONE if k % 3 else STONE))
    floor = [(x, 78 + 3 * sin(2 * pi * x / 300) + 1.6 * sin(2 * pi * x / 120)) for x in range(0, 601, 10)]
    s.append(poly(floor + [(600, 100), (0, 100)], INK) + pen(floor, 2.6, BONE))
    for k in range(70):
        x = rng.random() * 570
        s.append(gouge([(x + t * (2 + k % 3), 85 + k % 4 * 4 + .6 * sin(t)) for t in range(8)], 1.5, STONE))
    return svg((0, 0, 600, 100), "".join(s))


def post(lit=True):
    """A pier piling for the end of a rope, with a caged lamp on top. The rope comes in along y=0."""
    lamp, flame = (LAMP, FLAME) if lit else ("#2b2923", "#3a372e")
    s = [f'<path d="M-46 66Q-24 56 0 57T46 66Q30 78 0 78T-46 66Z" fill="{INK}"/>']
    s.append(f'<path d="M-21 -58L-23 66Q0 74 23 66L21 -58Z" fill="{WALL}" {EDGE}/>')
    s += [gouge([(21 - t * (1 + k % 3 * .45), -50 + k * 5.6 + t * .7) for t in range(9)], 2.5, INK) for k in range(21)]  # Shade side
    s += [gouge([(x + sin(t * .5 + x) * .9, top + t * long / 12) for t in range(13)], 1.7, INK) for x, top, long in ((-14, -52, 34), (-6, -48, 28), (-15, 20, 40), (-7, 16, 30), (1, 22, 34), (3, -46, 22))]
    s.append(f'<ellipse cx="-5" cy="33" rx="4.4" ry="6" fill="{INK}"/><ellipse cx="-5" cy="33" rx="2" ry="3.2" fill="{STONE}"/>')  # A knot in the wood
    for k in range(9):  # Weed and barnacles at the waterline
        s.append(f'<circle cx="{-19 + k * 4.7:.1f}" cy="{57 + (k * 5) % 9}" r="{2.6 - k % 3 * .5}" fill="{BONE}" stroke="{INK}" stroke-width="1.4"/>')
    for j, (reach, y) in enumerate(((34, 70), (44, 66), (25, 75))):  # Rings on the water
        s.append(gouge([(reach * cos(radians(a)), y + 7 * sin(radians(a))) for a in range(160, 19, -7)], 2.6 - j * .4, BONE))
    for k in range(3):  # The rope's turns around it
        y = -11 + k * 11
        band = [(-27 + t * 4.5, y + 3.4 * sin(pi * t / 12)) for t in range(13)]
        s.append(poly([(x, v - 6.4) for x, v in band] + [(x, v + 6.4) for x, v in band[::-1]], BONE, EDGE))
        s += [pen([(x - 2.6, v + 5), (x + 2.6, v - 5)], 1.8) for x, v in band[1:-1]]
        s += [gouge([(27 - t * 1.4, y + 4.6 - t * .1) for t in range(9)], 2, INK)]
    # The lamp: a collar, the lit glass, its cage and a cap with a knob
    s.append(f'<path d="M-25 -60H25L20 -69H-20Z" fill="{STONE}" {EDGE}/>')
    s.append(f'<path d="M-15 -69C-19 -84 -17 -97 -9 -103H9C17 -97 19 -84 15 -69Z" fill="{lamp}" {EDGE}/><path d="M-7 -72C-10 -84 -9 -94 -4 -99H4C9 -94 10 -84 7 -72Z" fill="{flame}"/>')
    s.append(pen([(-18, -83), (18, -83)], 2.6) + pen([(0, -70), (0, -103)], 2.4) + f'<path d="M-9 -70C-12 -84 -11 -95 -6 -103M9 -70C12 -84 11 -95 6 -103" fill="none" stroke="{INK}" stroke-width="2.2"/>')
    s.append(f'<path d="M-19 -102C-14 -112 -6 -115 0 -115S14 -112 19 -102Z" fill="{WALL}" {EDGE}/><circle cy="-119" r="4.6" fill="{WALL}" stroke="{INK}" stroke-width="2.6"/>')
    s += [gouge([(14 - k * 4.5 - t * .4, -104 - t * .9) for t in range(8 - k)], 1.6, INK) for k in range(3)]
    if lit:
        s += [gouge([(-19 + k * 6 + t * .4, -56 + t * .9) for t in range(8 - k)], 2.2, LAMP) for k in range(4)]  # Lamplight on the wood
    return svg((-50, -126, 100, 208), "".join(s))


PIECES = {
    "sloop": svg((-110, -236, 210, 280), sloop()),
    "bay-far": rows(100, 13, 64), "bay-near": rows(150, 20, 84),
    "bridge": bridge(), "sun": sun(), "sun-day": sun(RED, INK), "moon": moon(), "gusts": gusts(),
    "pier": pier(), "kayak": kayak(), "bobber": bobber(), "bait": bait(), "seabed": seabed(), "post": post(), "post-out": post(lit=False),
}

if __name__ == "__main__":
    for name, art in PIECES.items():
        (ART / f"{name}.svg").write_text(art, encoding="utf-8")
