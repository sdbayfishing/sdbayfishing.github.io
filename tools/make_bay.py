"""Builds bay.js, the shapes behind the "Where they hang out" chart.

    python tools/make_bay.py eelgrass.pdf tiles

eelgrass.pdf  2023 San Diego Bay Eelgrass Inventory, Navy and Port of San Diego (link in the README). Page 25 is the big map.
tiles         folder of OpenFreeMap z14 tiles named x_y.pbf, for the piers and the bridge
Needs numpy, opencv-python-headless and pypdfium2.
"""
import glob, json, math, os, sys
import cv2, numpy as np
import pypdfium2
from shapes import shapes, trace

HERE = os.path.dirname(os.path.abspath(__file__))
WEST, EAST, SOUTH, NORTH = -117.262, -117.082, 32.592, 32.738
M = 5.0  # meters per pixel while working
KX, KY = math.cos(math.radians(32.665)) * 111320, 110905
W, H = round((EAST - WEST) * KX / M), round((NORTH - SOUTH) * KY / M)
STEP = 1.5  # working pixels per unit in the finished drawing


def spot(lat, lon):
    return (lon - WEST) * KX / M, (NORTH - lat) * KY / M


# ---- Land, from the coastline the board already uses
text = open(f"{HERE}/../coast.js", encoding="utf-8").read()
start = text.index("const LAND = ") + 13
LAND = json.loads(text[start:text.index(";", start)])
land = np.zeros((H, W), np.uint8)
for ring in LAND:
    cv2.fillPoly(land, [np.array([spot(*p) for p in ring], np.int32)], 255)

# ---- The survey map, laid over that coastline
page = pypdfium2.PdfDocument(sys.argv[1])[24]
survey = np.array(page.render(scale=110 / 72).to_pil().convert("RGB")).astype(int)
r, g, b = survey[..., 0], survey[..., 1], survey[..., 2]
grass = (g > 200) & (r > 110) & (r < 190) & (b < 60)
wet = (b - r > 70) & (b > 90) & (b - g > 25)
deep = wet & (r < 25) & (b < 236)  # The blues for 30 feet and deeper
grass[2250:3000, :1500] = wet[2250:, :1500] = deep[2250:, :1500] = False  # Its key and lettering
FIT = np.array([[1.07306899, 0.00314873579, -121.409654], [-0.00854137996, 1.08373321, 325.380150]])  # Found by matching the two shorelines
def lay(mask):
    return cv2.warpAffine((mask * 255).astype(np.uint8), FIT, (W, H), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP) > 127


grass, wet, deep = lay(grass), lay(wet), lay(deep)

# ---- Piers and the bridge, from the map tiles
pier, bridge = np.zeros((H, W), np.uint8), []
for path in glob.glob(f"{sys.argv[2]}/*.pbf"):
    for _, info, kind, lines in shapes(path, 14, ["transportation"]):
        if info.get("class") == "pier":
            for line in lines:
                p = np.array([spot(*q) for q in line], np.int32)
                if kind == 3: cv2.fillPoly(pier, [p], 255)
                cv2.polylines(pier, [p], False, 255, 2)

# ---- The five areas the fish surveys use, cut along the same lines
def at(x, y): return int(x * 2.5), int(y * 2.5)
bay = (land == 0).astype(np.uint8) * 255
walls = bay.copy()
CUTS = {"mouth": [(196, 466), (272, 456)], "downtown": [(532, 282), (612, 104)], "bridge": [(856, 380), (775, 459), (728, 440)], "south": [(888, 903), (1116, 840)]}
for line in CUTS.values():
    cv2.polylines(walls, [np.array([at(*p) for p in line], np.int32)], False, 0, 5)
# The open ocean ends the mouth: a curve from Point Loma round to the beach
cv2.polylines(walls, [np.array([at(*p) for p in [(140, 640), (215, 664), (285, 652), (352, 610), (392, 540), (400, 440)]], np.int32)], False, 0, 5)
SEEDS = {"M": (240, 540), "N": (400, 160), "C": (700, 300), "B": (900, 620), "S": (1040, 960)}
area = {}
for name, seed in SEEDS.items():
    fill = walls.copy(); cv2.floodFill(fill, np.zeros((H + 2, W + 2), np.uint8), at(*seed), 77)
    area[name] = cv2.dilate((fill == 77).astype(np.uint8), np.ones((5, 5), np.uint8)).astype(bool) & (land == 0)
inside = np.logical_or.reduce(list(area.values()))
for a in area:  # A cut that stops short of the shore lets one area run into the next
    for b in area:
        assert a >= b or (area[a] & area[b]).mean() < 0.001, f"{a} and {b} run together"

# ---- The kinds of places fish like
def near(mask, meters):
    n = 2 * round(meters / M) + 1
    return cv2.dilate(mask.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))) > 0
def tidy(mask, n=7):
    e = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n)); m = mask.astype(np.uint8)
    return cv2.morphologyEx(cv2.morphologyEx(m, cv2.MORPH_CLOSE, e), cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))) > 0
thin = (land > 0) & ~(cv2.morphologyEx(land, cv2.MORPH_OPEN, np.ones((23, 23), np.uint8)) > 0)  # Long narrow bits of "land" out in the water are piers
count, tag, size_of, _ = cv2.connectedComponentsWithStats((thin & near(inside, 30)).astype(np.uint8))
thin = np.isin(tag, [i for i in range(1, count) if size_of[i][4] > 220])  # Not every nick in the shore
docks = near((pier > 0) | thin, 45) & inside
deepest = (~wet & ~grass & (area["N"] | area["C"] | area["M"])) & ~near(land > 0, 60)  # Too dark a blue to pick out by color, so it's what's left
channel = tidy((deep | deepest) & inside, 15)
grass = tidy(grass & inside, 5)
flats = tidy(inside & ~channel & ~grass, 9)
rocks = near(land > 0, 65) & (area["N"] | area["C"] | area["M"])
places = {"grass": grass, "flats": flats, "channel": channel, "docks": tidy(docks), "rocks": rocks, "open": inside}

# ---- Out as compact SVG paths
size = (round(W / STEP), round(H / STEP))
data = {
    "size": size,
    "land": trace(cv2.copyMakeBorder(land, 0, 0, 0, 0, cv2.BORDER_REPLICATE) > 0, STEP, 0.6, 30),
    "piers": trace((pier > 0) & (land == 0), STEP, 0.4, 3),
    "areas": {k: trace(v, STEP, 1.2, 60) for k, v in area.items()},
    "places": {k: {a: trace(m & area[a], STEP, 0.9 if k != "grass" else 0.8, 26) for a in area if (m & area[a]).sum() > 300} for k, m in places.items() if k != "open"},
    "cuts": {k: [[round(c * 2.5 / STEP) for c in p] for p in v] for k, v in CUTS.items()},
}
js = f"""// The bay as shapes, for the "Where they hang out" chart. Made by tools/make_bay.py, simplified for drawing. Not for navigation.
// Coastline and piers (c) OpenStreetMap contributors, Open Database License. Eelgrass and depths: Naval Facilities Engineering
// Systems Command Southwest 2024, San Diego Bay 2023 Eelgrass Inventory, prepared by Merkel & Associates, Inc.
// Areas: M the mouth, N north, C downtown and Coronado, B below the bridge, S south. The cuts between them follow the fish surveys.
const BAY_BOX = {json.dumps(dict(west=WEST, east=EAST, south=SOUTH, north=NORTH, wide=size[0], tall=size[1]))};
const BAY_SHAPES = {json.dumps({k: v for k, v in data.items() if k != "size"}, separators=(",", ":"))};
"""
open(f"{HERE}/../bay.js", "w", encoding="utf-8", newline="\n").write(js)
print(size, len(js) // 1024, "KB", {k: len(json.dumps(v)) // 1024 for k, v in data.items()}, {k: round(v.sum() * M * M / 4047) for k, v in {**area, **places}.items()})
np.savez_compressed("area_debug.npz", **{k: v for k, v in area.items()}) if os.environ.get("DEBUG") else None
