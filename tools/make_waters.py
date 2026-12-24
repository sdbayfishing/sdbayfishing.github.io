"""Builds shore.js and lakes.js, the shapes behind the coast chart and the lakes and rivers chart.

    python tools/make_waters.py kelp tiles11 tiles13

kelp     folder of GeoJSON features from the state's aerial kelp surveys, 2014 to 2016 (link in the README)
tiles11  OpenFreeMap z11 tiles named x_y.pbf for the whole county: lakes and rivers
tiles13  z13 tiles for the back country: the creeks
Needs numpy and opencv-python-headless.
"""
import glob, json, math, os, re, sys
import cv2, numpy as np
from shapes import shapes, trace

HERE = os.path.dirname(os.path.abspath(__file__))
KY = 110905  # meters in a degree of latitude


def read(file, name):
    """A list out of one of the board's own data files."""
    text = open(f"{HERE}/../{file}", encoding="utf-8").read()
    return json.JSONDecoder().raw_decode(re.sub(r",\s*\]", "]", text[text.index(f"const {name} = ") + len(f"const {name} = "):]))[0]


class Sheet:
    """A blank sheet covering part of the county. m: meters per pixel. wide: units across in the finished drawing."""
    def __init__(self, west, east, south, north, m, wide):
        self.box, self.m = (west, east, south, north), m
        self.kx = math.cos(math.radians((south + north) / 2)) * 111320
        self.w, self.h = round((east - west) * self.kx / m), round((north - south) * KY / m)
        self.step = self.w / wide
        self.size = wide, round(self.h / self.step)
    def spot(self, lat, lon): return (lon - self.box[0]) * self.kx / self.m, (self.box[3] - lat) * KY / self.m
    def unit(self, lat, lon): return [round(v / self.step) for v in self.spot(lat, lon)]
    def points(self, line): return np.round([self.spot(*p) for p in line]).astype(np.int32)
    def blank(self): return np.zeros((self.h, self.w), np.uint8)
    def fill(self, rings, on=None):
        on = self.blank() if on is None else on
        cv2.fillPoly(on, [self.points(r) for r in rings], 255)
        return on
    def near(self, mask, meters):
        return cv2.distanceTransform((~(mask > 0)).astype(np.uint8), cv2.DIST_L2, 5) * self.m <= meters
    def line(self, line, loose=0.8):
        p = np.round(cv2.approxPolyDP(np.float32([self.spot(*q) for q in line]).reshape(-1, 1, 2), loose * self.step, False).reshape(-1, 2) / self.step).astype(int).tolist()
        p = [q for i, q in enumerate(p) if i == 0 or q != p[i - 1]]
        return f"M{p[0][0]} {p[0][1]}l" + " ".join(f"{c - a} {d - b}" for (a, b), (c, d) in zip(p, p[1:])).replace(" -", "-") if len(p) > 1 else ""
    def head(self): return json.dumps(dict(zip(("west", "east", "south", "north"), self.box), wide=self.size[0], tall=self.size[1]))


LAND, PROTECTED = read("coast.js", "LAND"), read("coast.js", "PROTECTED")

# ======== The coast ========
S = Sheet(-117.86, -116.97, 32.50, 33.26, 30, 2200)
land = S.fill(LAND)

# ---- Sections. Each cut runs from the shore out to sea.
CUTS = [[(33.249, -117.425), (33.20, -117.49)], [(33.166, -117.350), (33.125, -117.42)], [(33.012, -117.275), (32.995, -117.36)], [(32.876, -117.249), (32.876, -117.34)],
        [(32.8035, -117.255), (32.790, -117.35)], [(32.7575, -117.250), (32.7535, -117.262), (32.750, -117.34)], [(32.667, -117.239), (32.655, -117.236), (32.60, -117.262)], [(32.5343, -117.120), (32.5343, -117.21)]]
DOORS = [[(32.7605, -117.2595), (32.7545, -117.2595)], [(32.6675, -117.2400), (32.6655, -117.2385), (32.6655, -117.2225), (32.690, -117.2225)]]  # Across the mouths of Mission Bay and San Diego Bay
water = (land == 0).astype(np.uint8) * 255
walls = water.copy()
for line in DOORS: cv2.polylines(walls, [S.points(line)], False, 0, 5)
def pour(on, lat, lon):
    full = on.copy(); cv2.floodFill(full, np.zeros((S.h + 2, S.w + 2), np.uint8), tuple(map(int, S.spot(lat, lon))), 77)
    return full == 77
sea, mission, bay = pour(walls, 32.9, -117.6), pour(walls, 32.772, -117.232), pour(walls, 32.70, -117.23)
offshore = cv2.distanceTransform(sea.astype(np.uint8), cv2.DIST_L2, 5) * S.m
walls[offshore > 4600] = 0
for line in CUTS: cv2.polylines(walls, [S.points(line)], False, 0, 5)
SEEDS = {"O": (33.18, -117.385), "E": (33.09, -117.335), "D": (32.94, -117.275), "J": (32.835, -117.297), "P": (32.78, -117.27), "L": (32.71, -117.27), "I": (32.62, -117.17)}
wide = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))
area = {k: cv2.dilate(pour(walls, *at).astype(np.uint8), wide).astype(bool) & sea for k, at in SEEDS.items()}
area["Q"], area["Z"] = mission, bay
for a in area:
    for b in area: assert a >= b or (area[a] & area[b]).mean() < 0.001, f"{a} and {b} run together"
rim = np.logical_or.reduce([area[k] for k in SEEDS])

# ---- The kinds of places. The thin ones are drawn wider than life so they can be seen.
yy, xx = np.mgrid[0:S.h, 0:S.w]
lat = S.box[3] - yy * S.m / KY
kelp = S.blank()
for file in glob.glob(f"{sys.argv[1]}/*.json"):
    found = json.load(open(file)); found = found["features"] if isinstance(found, dict) else found
    for one in found:
        g = one["geometry"]
        for poly in [] if not g else [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]: S.fill([[(b, a) for a, b, *_ in ring] for ring in poly], kelp)
kelp = cv2.morphologyEx(S.near(kelp, 130).astype(np.uint8), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13))) > 0
kelp = cv2.morphologyEx(kelp.astype(np.uint8), cv2.MORPH_OPEN, wide) > 0
apart, tag = cv2.distanceTransformWithLabels((~kelp).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
far = np.zeros(tag.max() + 1); far[tag[kelp]] = offshore[kelp]
reach = far[tag]  # How far from shore the nearest kelp is
edge = (apart * S.m < 1000) & ~kelp & (offshore > reach + 60)  # Just outside it
ROCKY = [(32.666, 32.7465), (32.805, 32.8515), (33.013, 33.019), (33.028, 33.040), (33.124, 33.134)]  # Point Loma and Sunset Cliffs, La Jolla, the reefs at Cardiff, Swami's and Terramar
rocky = np.logical_or.reduce([(lat > a) & (lat < b) for a, b in ROCKY]) & ~((lat > 32.8) & (xx > S.spot(32.85, -117.2655)[0]))
beach = cv2.morphologyEx(land, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))  # Without the jetties
strip = S.near(beach, 800) & sea & ~((lat < 32.70) & (xx < S.spot(32.68, -117.212)[0]) & area["I"])
harbor = S.fill([[(33.2235, -117.405), (33.2235, -117.384), (33.2025, -117.386), (33.2035, -117.397), (33.2055, -117.4025), (33.212, -117.4065)]]) > 0
harbor = S.near(harbor & (land == 0), 120)
piers = S.blank()
spots = {name: (float(a), float(b)) for name, a, b in re.findall(r'name: "([^"]+ Pier)", type: "pier", at: \[([\d.]+), (-[\d.]+)\]', open(f"{HERE}/../config.js", encoding="utf-8").read())}
for name in ("Oceanside Pier", "Crystal Pier", "Imperial Beach Pier"): cv2.circle(piers, tuple(S.points([spots[name]])[0].tolist()), round(750 / S.m), 255, -1)
places = {"surf": strip & ~rocky, "rocks": strip & rocky & ~area["I"], "kelp": kelp, "edge": edge, "piers": piers > 0, "quiet": mission | (harbor & (land == 0))}
area["O"] = area["O"] | (harbor & (land == 0) & ~area["E"])

# ---- Depth lines for the open water, from the chart room's own depths
def deep(feet):
    on = S.blank()
    for mark, pieces in DEPTHS:
        if mark != feet: continue
        for piece in pieces:
            part = S.blank()
            for n, ring in enumerate(piece):
                p, at = [], [0, 0]
                for a, b in zip(ring[::2], ring[1::2]): at = [at[0] + a, at[1] + b]; p.append((at[0] / 1e5, at[1] / 1e5))
                S.fill([p], part) if n == 0 else cv2.fillPoly(part, [S.points(p)], 0)
            on |= part
    return on
DEPTHS = read("depths.js", "DEPTHS")
def contour(mask, least=60):
    mask = cv2.GaussianBlur(cv2.copyMakeBorder(mask, 9, 9, 9, 9, cv2.BORDER_REPLICATE), (0, 0), 6) > 127
    out = ""
    for c in cv2.findContours(mask.astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)[0]:
        p = c.reshape(-1, 2) - 9
        ok = (p[:, 0] > 3) & (p[:, 0] < S.w - 4) & (p[:, 1] > 3) & (p[:, 1] < S.h - 4)
        if not ok.any(): continue
        runs = [p] if ok.all() else [r for r in np.split(np.roll(p, -int(np.argmin(ok)), 0), np.flatnonzero(np.diff(np.roll(ok, -int(np.argmin(ok))).astype(int))) + 1)]
        for r in runs:
            if not ((r[0] > 3).all() and r[0][0] < S.w - 4 and r[0][1] < S.h - 4) or len(r) / S.step < least: continue
            q = np.round(cv2.approxPolyDP(np.float32(r).reshape(-1, 1, 2), 1.3 * S.step, len(runs) == 1 and ok.all()).reshape(-1, 2) / S.step).astype(int).tolist()
            out += f"M{q[0][0]} {q[0][1]}l" + " ".join(f"{c - a} {d - b}" for (a, b), (c, d) in zip(q, q[1:])).replace(" -", "-") + ("z" if ok.all() else "")
    return out


guarded = {}
for one in PROTECTED:
    at = one["rings"][0][0]
    if S.box[2] < at[0] < S.box[3] and S.box[0] < at[1] < S.box[1]: guarded[one["name"]] = trace(S.fill(one["rings"]), S.step, 0.5, 8)
data = {
    "land": trace(land, S.step, 0.7, 20),
    "areas": {k: trace(v, S.step, 1.1, 30) for k, v in area.items()},
    "places": {k: {a: trace(m & area[a], S.step, 0.9, 16) for a in area if (m & area[a]).sum() * S.m ** 2 > 60000} for k, m in places.items()},
    "depths": {feet: contour(deep(feet)) for feet in (60, 300, 1200, 3000)},
    "protected": {k: v for k, v in guarded.items() if v},
}
js = f"""// The San Diego coast as shapes, for the "Where they hang out" chart. Made by tools/make_waters.py, simplified for drawing. Not for navigation.
// Coastline (c) OpenStreetMap contributors, Open Database License. Kelp and protected areas: California Department of Fish and Wildlife. Depths: NOAA.
// Areas, north to south: O Oceanside, E Carlsbad to Encinitas, D Del Mar, J La Jolla, P Pacific and Mission Beach, Q Mission Bay, L Ocean Beach and Point Loma,
// I Coronado and Imperial Beach. Z is San Diego Bay, which has its own chart. Surf, rocks and harbors are drawn wider than life so you can see them.
const SHORE_BOX = {S.head()};
const SHORE_SHAPES = {json.dumps(data, separators=(",", ":"))};
"""
open(f"{HERE}/../shore.js", "w", encoding="utf-8", newline="\n").write(js)
print("shore.js", S.size, len(js) // 1024, "KB", {k: len(json.dumps(v)) // 1024 for k, v in data.items()}, {k: list(v) for k, v in data["places"].items()})

# ======== Lakes and rivers ========
S = Sheet(-117.80, -116.42, 32.50, 33.42, 25, 2400)
LAKES = {
    "guajome": (33.247, -117.272), "doane": (33.342, -116.905), "henshaw": (33.240, -116.755), "wohlford": (33.172, -117.000), "dixon": (33.165, -117.050), "sutherland": (33.115, -116.785),
    "hodges": (33.055, -117.110), "poway": (33.005, -117.010), "cuyamaca": (32.985, -116.585), "san-vicente": (32.925, -116.925), "miramar": (32.915, -117.100), "el-capitan": (32.895, -116.800),
    "jennings": (32.857, -116.885), "santee": (32.848, -117.005), "loveland": (32.790, -116.765), "murray": (32.785, -117.040), "chollas": (32.737, -117.063), "sweetwater": (32.695, -116.990),
    "barrett": (32.685, -116.675), "morena": (32.685, -116.535), "upper-otay": (32.6516, -116.9339), "lower-otay": (32.620, -116.925),
}
RIVERS = {"santa-margarita": ["Santa Margarita River"], "san-luis-rey": ["San Luis Rey River", "West Fork San Luis Rey River"], "san-diego-river": ["San Diego River"], "sweetwater-river": ["Sweetwater River"]}
RIVERS |= {"san-dieguito": ["San Dieguito River"], "otay-river": ["Otay River"], "tijuana-river": ["Tijuana River", "Río Tijuana", "Río Tecate", "Tecate River"]}
CREEKS = {"boulder-creek": ["Boulder Creek"], "cedar-creek": ["Cedar Creek"], "pine-valley-creek": ["Pine Valley Creek"], "cottonwood-creek": ["Cottonwood Creek"], "kitchen-creek": ["Kitchen Creek"]}
found, lines = S.blank(), {}
for folder, zoom in ((sys.argv[2], 11), (sys.argv[3], 13)):
    for path in glob.glob(f"{folder}/*.pbf"):
        for layer, info, kind, parts in shapes(path, zoom, ["water", "waterway"]):
            if layer == "waterway": lines.setdefault((info.get("name"), zoom), []).extend(parts)
            elif info.get("class") in ("lake", "pond", "river") and zoom == 11: S.fill(parts, found)
def draw(names, zoom):
    pieces = [(S.line(line), np.array([S.spot(*p) for p in line]) / S.step) for name in names for line in lines.get((name, zoom), []) if len(line) > 1]
    groups = []  # Pieces that touch. A speck that floats far from the rest of its river is left out.
    for text, spots in pieces:
        close = [g for g in groups if any(np.hypot(*(spots[:, None] - other[None]).transpose(2, 0, 1)).min() < 60 for _, other in g)]
        groups = [g for g in groups if not any(g is c for c in close)] + [sum(close, []) + [(text, spots)]]
    kept = {text for g in groups if len(groups) == 1 or np.ptp(np.vstack([s for _, s in g]), axis=0).max() >= 25 for text, _ in g}
    return "".join(text for text, _ in pieces if text in kept)
count, tag, stats, mid = cv2.connectedComponentsWithStats(cv2.morphologyEx(found, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8)))
lakes, at, taken = {}, {}, set()
for name, here in LAKES.items():
    x, y = S.spot(*here); r = round(2200 / S.m)
    x0, y0 = max(0, int(x) - r), max(0, int(y) - r)
    patch = tag[y0:int(y) + r, x0:int(x) + r]
    best = None
    for n in np.unique(patch[patch > 0]):
        py, px = np.nonzero(patch == n); gap = np.hypot(px + x0 - x, py + y0 - y).min()
        score = gap * S.m - min(200, stats[n][4] * S.m ** 2 / 2000)
        if n not in taken and (best is None or score < best[0]): best = score, n, gap * S.m
    if best and best[2] < 900:
        taken.add(best[1]); lakes[name] = trace(tag == best[1], S.step, 0.35, 0.5)
        ys, xs = np.nonzero(tag == best[1]); k = np.argmin((xs - xs.mean()) ** 2 + (ys - ys.mean()) ** 2)
        at[name] = [round(xs[k] / S.step), round(ys[k] / S.step)]
        print(name, round(best[2]), "m off,", round(stats[best[1]][4] * S.m ** 2 / 1e6, 2), "km2")
    else: at[name] = S.unit(*here); print(name, "has no shape at this scale")
rest = np.isin(tag, [n for n in range(1, count) if n not in taken and stats[n][4] * S.m ** 2 > 90000])
border = S.fill([[(32.5343, -117.30), (32.5343, -117.124), (32.7185, -114.72), (32.3, -114.72), (32.3, -117.3)]])
land = S.fill(LAND)
data = {
    "land": trace(land, S.step, 0.7, 20), "mexico": trace((border > 0) & (land > 0), S.step, 0.7, 20), "lakes": {k: v for k, v in lakes.items() if v}, "at": at, "others": trace(rest, S.step, 0.5, 2),
    "rivers": {**{k: draw(v, 11) + (draw(v, 13) if "Diego" in v[0] or "Sweet" in v[0] else "") for k, v in RIVERS.items()}, **{k: draw(v, 13) for k, v in CREEKS.items()}},
}
js = f"""// The county's lakes and rivers as shapes, for the "Where they hang out" chart. Made by tools/make_waters.py, simplified for drawing.
// (c) OpenStreetMap contributors, Open Database License, from OpenFreeMap tiles.
const LAKE_BOX = {S.head()};
const LAKE_SHAPES = {json.dumps(data, separators=(",", ":"))};
"""
open(f"{HERE}/../lakes.js", "w", encoding="utf-8", newline="\n").write(js)
print("lakes.js", S.size, len(js) // 1024, "KB", {k: len(json.dumps(v)) // 1024 for k, v in data.items()}, at)
