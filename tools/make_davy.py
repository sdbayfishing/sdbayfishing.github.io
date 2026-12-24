"""Cuts "Davy Jones's Locker" (John Tenniel, Punch, December 10, 1892) into pieces the page can move, and hand-tints them.

Usage: python tools/make_davy.py <folder of scans>   (needs Pillow and numpy)
The folder needs davy.jpg: page n8 of archive.org/details/sim_punch_1892-12-10_103_2683, 3344 pixels wide.
All coordinates are pixels of that scan. The cigar is the one thing that isn't in the print.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ART = Path(__file__).resolve().parent.parent / "art"
FRAME = (380, 690, 2600, 3570)  # The part of the page that's used
WIDTH = 1100
INK, BONE = np.array((14, 13, 11.0)), np.array((230, 220, 195.0))

BODY = """1572 1388 1580 1365 1598 1338 1625 1318 1660 1302 1700 1296 1740 1302 1780 1318 1820 1343 1850 1368 1880 1402 1900 1435 1915 1475
1925 1515 1935 1560 1950 1605 1965 1640 1985 1650 2010 1655 2045 1654 2062 1668 2059 1690 2048 1703 2058 1716 2076 1740 2092 1775 2096 1810 2085 1833
2100 1853 2122 1872 2147 1898 2175 1920 2205 1922 2230 1933 2250 1953 2263 1985 2255 2006 2235 2012 2205 2010 2190 1995 2178 1965 2160 1947
2130 1937 2108 1932 2117 1945 2132 1975 2147 2010 2170 2040 2184 2075 2182 2110 2197 2150 2207 2200 2222 2250 2237 2288 2265 2308 2300 2333
2324 2350 2316 2375 2300 2400 2232 2422 2236 2460 2246 2500 2256 2560 2266 2620 2273 2680 2281 2760 2283 2830 2276 2900 2270 2960 2263 3020
2251 3080 2236 3130 2217 3180 2195 3202 2170 3199 2185 3172 2200 3130 2212 3060 2219 2990 2223 2940 2223 2850 2223 2780 2216 2700 2206 2620
2198 2560 2188 2500 2180 2462 2170 2500 2100 2545 2040 2575 2000 2600 1950 2615 1910 2622 1890 2650 1882 2690 1862 2692 1845 2650 1838 2610
1806 2600 1800 2650 1793 2700 1783 2760 1762 2800 1737 2830 1712 2870 1692 2895 1660 2910 1632 2917 1620 2937 1590 2952 1572 2967 1552 3000
1532 3040 1512 3073 1480 3091 1445 3087 1420 3062 1410 3020 1416 2985 1440 2972 1438 2950 1420 2920 1411 2890 1419 2840 1434 2800 1460 2770
1490 2755 1508 2740 1504 2715 1530 2700 1552 2683 1556 2660 1570 2640 1590 2602 1560 2596 1505 2601 1470 2582 1445 2557 1400 2562 1340 2562
1292 2582 1292 2605 1302 2660 1292 2737 1255 2727 1215 2713 1190 2721 1170 2745 1140 2751 1100 2746 1080 2731 1050 2721 1040 2706 1010 2713
970 2711 955 2700 940 2726 910 2741 850 2750 810 2750 794 2730 793 2640 769 2610 739 2570 726 2530 723 2470 724 2420 744 2399 775 2393 810 2394
833 2408 840 2430 837 2450 852 2475 881 2504 920 2528 960 2539 1000 2536 1020 2518 1028 2489 1060 2481 1095 2477 1130 2459 1170 2439 1215 2435
1236 2460 1255 2463 1290 2429 1330 2407 1336 2396 1333 2350 1370 2344 1430 2339 1460 2329 1480 2300 1500 2285 1478 2270 1415 2267 1400 2240
1380 2264 1330 2264 1273 2255 1263 2235 1238 2180 1213 2120 1178 2070 1128 2020 1078 1985 1043 1955 1023 1925 1011 1880 1008 1820 1010 1780
1005 1762 995 1745 987 1725 995 1717 1010 1720 1030 1738 1037 1758 1072 1793 1112 1838 1152 1878 1172 1902 1200 1893 1250 1863 1300 1828
1350 1788 1385 1763 1373 1755 1363 1730 1354 1715 1357 1699 1375 1696 1390 1708 1398 1728 1415 1744 1424 1762 1458 1798 1470 1788 1492 1784
1520 1794 1540 1798 1538 1760 1537 1735 1518 1733 1490 1742 1455 1754 1436 1749 1440 1734 1460 1724 1474 1714 1480 1690 1490 1640 1500 1590
1515 1540 1527 1490 1537 1450 1543 1410 1550 1394"""
LOCKER = """912 2416 1000 2398 1100 2378 1330 2333 1480 2290 1800 2300 2240 2400 2300 2398 2400 2405 2480 2411 2508 2432 2510 2600 2506 2700 2500 2800 2545 2798
2590 2806 2590 3200 2574 3270 2540 3316 2500 3334 2400 3318 2446 3352 2164 3531 2120 3545 2050 3530 1950 3530 1850 3512 1752 3508 1748 3385 1758 3372 1800 3340 1770 3318 1700 3300 1600 3280 1560 3240 1500 3236 1440 3240 1385 3258 1330 3240
1280 3210 1230 3170 1150 3150 1110 3110 1080 3090 1010 3080 960 3050 930 3015 918 2980 918 2700 908 2600 905 2500"""
FISH = """640 945 700 973 742 1013 792 1063 832 1123 867 1188 892 1258 907 1308 942 1348 962 1388 972 1440 977 1493 986 1508 1005 1498 1022 1501 1017 1530
1002 1570 995 1600 1002 1625 997 1647 975 1653 950 1643 915 1642 890 1657 860 1672 822 1697 792 1737 752 1787 702 1832 640 1873 570 1908 482 1939
555 1898 620 1858 678 1808 713 1763 738 1720 757 1682 743 1642 713 1617 698 1580 690 1552 672 1560 662 1600 652 1640 637 1682 608 1702 618 1660 618 1620
610 1570 618 1530 638 1508 633 1460 633 1400 630 1350 623 1303 652 1338 667 1390 672 1438 700 1461 723 1438 748 1398 788 1353 823 1318 830 1280 813 1220 793 1140 758 1070 710 1010"""
ANCHOR = """483 2100 518 2038 588 1978 658 1943 718 1908 745 1906 759 1935 757 2000 760 2060 752 2122 727 2172 690 2212 683 2202 658 2197 602 2172 582 2202 562 2272
547 2350 542 2420 548 2474 520 2484 445 2484 445 2400 453 2320 473 2240 498 2170 533 2122"""

# Watercolor, loosely brushed on. Each wash: its color, then the shape it covers.
SKIN, NAVY, GOLD, RED, BOOT, WOOD, PINE = (160, 184, 150), (116, 146, 158), (226, 178, 88), (205, 98, 72), (176, 128, 82), (196, 150, 96), (186, 158, 112)
WASHES = {
    "locker": [(WOOD, LOCKER), (PINE, "1745 3370 2005 3210 2460 3350 2160 3550 1745 3520"), ((172, 134, 92), "2270 3300 2280 3100 2400 2880 2530 2780 2600 2780 2600 3350 2400 3350")],
    "body": [
        (NAVY, "1905 1880 1900 1700 2110 1700 2110 1840 2300 2300 2330 2350 2300 2410 2190 2470 2060 2400 1985 2365 1915 2290 1895 2240 1905 2130 1880 2060 1870 2000"),
        (NAVY, "1470 1720 1560 1380 1700 1280 1900 1380 1990 1700 1470 1760"), (NAVY, "1440 1770 1540 1770 1560 1960 1590 2060 1500 1900"),
        (tuple(BONE), "1530 1465 1590 1455 1630 1490 1640 1535 1690 1535 1690 1570 1640 1580 1610 1610 1670 1625 1665 1680 1590 1660 1510 1675 1510 1640 1560 1600 1530 1560"),  # Skull and crossbones
        (GOLD, "1546 1395 1600 1384 1700 1378 1785 1400 1838 1446 1875 1510 1905 1580 1972 1702 1892 1706 1840 1600 1790 1512 1730 1455 1660 1434 1600 1434 1542 1440"),
        ((232, 214, 170), "1870 2140 1900 2190 2060 2280 2230 2400 2185 2470 2000 2380 1880 2280"),  # The coat's lining
        ((214, 176, 122), "1700 2290 1500 2290 1330 2340 1330 2420 1440 2560 1500 2605 1680 2400 1860 2280"),  # Old sailcloth apron
        (GOLD, "1893 1790 1990 1740 2098 1730 2100 1840 2060 1850 1900 1895"), (RED, "1960 1640 2070 1645 2066 1706 1965 1712"),
        (GOLD, "2040 2100 2160 2100 2210 2230 2200 2290 2060 2340 2040 2320 2090 2280"), (RED, "1232 2465 1330 2400 1400 2395 1420 2560 1290 2590"),
        (RED, "1690 2430 1740 2410 1810 2540 1800 2670 1770 2670 1690 2560"),
        (BOOT, "715 2385 840 2390 850 2470 1000 2530 1060 2475 1220 2430 1290 2580 1305 2750 1100 2760 1000 2715 800 2760 780 2640 715 2540"),
        (BOOT, "1500 2720 1600 2590 1690 2540 1790 2680 1780 2780 1640 2930 1540 3040 1450 3100 1405 3050 1405 2880 1470 2750"),
        (SKIN, "1536 1722 1600 1704 1700 1700 1812 1706 1832 1745 1806 1830 1790 1905 1750 1950 1700 1985 1640 1995 1588 1985 1556 1925 1545 1850 1532 1790"),
        (SKIN, "1548 2090 1600 2062 1660 2058 1702 2090 1714 2150 1692 2205 1640 2210 1568 2185 1550 2140"), (SKIN, "2075 1835 2180 1910 2270 1940 2280 2020 2190 2020 2150 1940 2090 1930"),
        ((244, 238, 214), "1541 1765 1550 1735 1572 1733 1588 1760 1583 1790 1565 1800 1546 1790"), ((244, 238, 214), "1634 1755 1648 1730 1676 1727 1696 1745 1696 1772 1676 1789 1650 1787"),
        ((240, 224, 168), "1588 1896 1690 1884 1692 1908 1660 1926 1598 1924"),
    ],
    "fish": [((226, 152, 74), FISH), ((236, 196, 122), "700 1560 720 1500 800 1450 880 1430 920 1560 990 1500 1030 1490 1010 1660 860 1690 760 1690"), ((198, 104, 70), "600 930 760 1000 905 1310 830 1320 700 1040"), ((198, 104, 70), "600 1290 690 1470 690 1540 600 1710")],
    "anchor": [((150, 166, 152), ANCHOR)],
}


def points(text):
    v = [int(n) for n in text.split()]
    return [(x - FRAME[0], y - FRAME[1]) for x, y in zip(v[::2], v[1::2])]


def shape(size, text, blur=0, grow=0):
    im = Image.new("L", size, 0)
    ImageDraw.Draw(im).polygon(points(text), fill=255)
    if grow:
        im = im.filter(ImageFilter.MaxFilter(grow * 2 + 1))
    return np.asarray(im.filter(ImageFilter.GaussianBlur(blur)), float) / 255 if blur else np.asarray(im) > 127


def fill(gray, hole, reach=420):
    """Covers a hole by mirroring what's just past its nearest edge, so the engraver's lines carry on into it."""
    best, out = np.full(gray.shape, np.inf), gray.copy()
    for turn in range(4):
        g, h = np.rot90(gray, turn), np.rot90(hole, turn)
        x = np.arange(g.shape[1])[None, :].repeat(g.shape[0], 0)
        edge = np.maximum.accumulate(np.where(h, -1, x), 1)  # Nearest good pixel to the left
        far = x - edge
        from_ = np.clip(2 * edge - x + 1, 0, g.shape[1] - 1)
        ok = h & (edge >= 0) & (far < reach) & ~np.take_along_axis(h, from_, 1)
        near, value = np.where(ok, far, np.inf), np.take_along_axis(g, from_, 1)
        near, value = np.rot90(near, -turn), np.rot90(value, -turn)
        better = near < best
        best, out = np.where(better, near, best), np.where(better, value, out)
    return out


def save(name, rgb, alpha, quality, width=WIDTH):
    rgba = np.dstack([rgb, alpha * 255]).clip(0, 255).astype(np.uint8)
    im = Image.fromarray(rgba, "RGBA")
    # Shrink with the color already faded in, so no paper-colored fringe shows at the edges
    flat = np.asarray(im, float)
    a = flat[..., 3:] / 255
    size = (width, round(im.height * width / im.width))
    layers = [Image.fromarray(np.float32(c)).resize(size, Image.LANCZOS) for c in np.moveaxis(np.dstack([flat[..., :3] * a, a]), 2, 0)]
    small = np.dstack([np.asarray(l) for l in layers])
    solid = np.clip(small[..., 3:], 1e-3, 1)
    out = np.dstack([small[..., :3] / solid, small[..., 3:] * 255]).clip(0, 255).astype(np.uint8)
    path = ART / f"davy-{name}.webp"
    Image.fromarray(out, "RGBA").save(path, quality=quality, alpha_quality=80 if width == WIDTH else 45, method=6)
    print(path.name, size, path.stat().st_size // 1024, "KB")


def cigar(rgb, alpha):
    """Not in the print, but the old sailors' tales do give him blue smoke. Drawn in the same pen."""
    big = 3
    x0, y0, w, h = 1400 - FRAME[0], 1800 - FRAME[1], 270, 150
    im = Image.new("RGBA", (w * big, h * big), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    lips, tip = np.array((1628, 1909.0)), np.array((1430, 1838.0))
    along = (tip - lips) / np.linalg.norm(tip - lips)
    side, long = np.array((-along[1], along[0])), np.linalg.norm(tip - lips)
    at = lambda t, v: tuple((lips + along * long * t + side * v - np.array(FRAME[:2]) - (x0, y0)) * big)
    wide = lambda t: 11 + 9 * min(1, t * 2.2) - 2 * max(0, t - .8) * 5
    band = lambda a, b, color: d.polygon([at(t, -wide(t)) for t in np.linspace(a, b, 12)] + [at(t, wide(t)) for t in np.linspace(b, a, 12)], fill=color)
    band(0, 1, (138, 86, 50, 255))
    band(.86, 1, (206, 200, 186, 255))
    band(.3, .43, (190, 64, 44, 255))
    band(.345, .385, (232, 186, 96, 255))
    ink = tuple(int(n) for n in INK) + (255,)
    for k in range(17):  # Shading along the underside, which is the plus side here
        t = .05 + k * .048
        if not .28 < t < .44:
            d.line([at(t, -wide(t) * .95), at(t + .03, -wide(t) * (.1 if k % 2 else .35))], fill=ink, width=2 * big)
    d.line([at(.86, -wide(.86)), at(.84, 0), at(.86, wide(.86))], fill=(224, 99, 60, 255), width=5 * big)
    for v in (-1, 1):
        d.line([at(t, v * wide(t)) for t in np.linspace(0, 1, 20)], fill=ink, width=5 * big, joint="curve")
    d.line([at(1, -wide(1)), at(1.03, 0), at(1, wide(1))], fill=ink, width=5 * big, joint="curve")
    d.line([at(0, -wide(0)), at(0, wide(0))], fill=ink, width=6 * big)
    small = np.asarray(im.resize((w, h), Image.LANCZOS), float)
    a = small[..., 3:] / 255
    here = np.s_[y0:y0 + h, x0:x0 + w]
    rgb[here] = rgb[here] * (1 - a) + small[..., :3] * a
    alpha[here] = np.maximum(alpha[here], a[..., 0])


def main():
    page = Image.open(Path(sys.argv[1]) / "davy.jpg").convert("L").crop(FRAME)
    size, gray = page.size, np.asarray(page, float)
    body, locker, fish, anchor = (shape(size, s, grow=3) for s in (BODY, LOCKER, FISH, ANCHOR))
    speck = shape(size, "2024 3026 2074 3026 2074 3076 2024 3076")
    covered = body | speck

    def cut(name, scan, mask_text, quality=74):
        tone = np.clip((scan - 45) / 165, 0, 1)[..., None]
        wash = np.broadcast_to(BONE, (*scan.shape, 3)).copy()
        for color, where in WASHES[name]:
            a = shape(size, where, blur=7)[..., None]
            wash = wash * (1 - a) + np.array(color, float) * a
        rgb, alpha = INK * (1 - tone) + wash * tone, shape(size, mask_text, blur=1.6)
        if name == "body":
            cigar(rgb, alpha)
        if name == "locker":  # The barrel runs off the edge of the print, so it slips into the dark
            y, x = np.mgrid[0:size[1], 0:size[0]]
            alpha *= np.where(y > 2795 - FRAME[1], np.clip((2588 - FRAME[0] - x) / 110, 0, 1) ** .8, 1)
        save(name, rgb, alpha, quality)

    cut("body", gray, BODY)
    cut("locker", fill(gray, covered), LOCKER)
    cut("fish", gray, FISH)
    cut("anchor", gray, ANCHOR)

    # The deep behind him: only the engraver's lines, in bone on the black page, fading out all around
    water = fill(gray, body | locker | fish | anchor)
    lines = 1 - np.clip((water - 60) / 150, 0, 1)
    dense = np.asarray(Image.fromarray(np.uint8(lines * 255)).filter(ImageFilter.GaussianBlur(9)), float) / 255
    lines = np.clip(lines - .62 * dense ** 1.5, 0, 1)  # Opens up the darkest patches, so they stay lines
    save("deep", np.broadcast_to(BONE, (*gray.shape, 3)), lines, 30, 860)  # The page fades out its edges


if __name__ == "__main__":
    main()
