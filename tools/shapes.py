"""Shared by make_bay.py and make_waters.py: reads map tiles and turns black and white pictures into compact SVG paths."""
import math, re
import cv2, numpy as np


def fields(buf):
    i = 0
    def num():
        nonlocal i
        v = s = 0
        while True:
            c = buf[i]; i += 1; v |= (c & 127) << s; s += 7
            if c < 128: return v
    while i < len(buf):
        key = num(); kind = key & 7
        if kind == 0: yield key >> 3, num()
        elif kind == 2: n = num(); yield key >> 3, buf[i:i + n]; i += n
        else: n = 8 if kind == 1 else 4; yield key >> 3, buf[i:i + n]; i += n


def packed(buf):
    out, v, s = [], 0, 0
    for c in buf:
        v |= (c & 127) << s; s += 7
        if c < 128: out.append(v); v = s = 0
    return out


def shapes(path, zoom, wanted):
    """Everything in the wanted layers of a tile named x_y.pbf: layer, details, kind (2 line, 3 area) and its lines as (lat, lon)."""
    tx, ty = map(int, re.findall(r"(\d+)_(\d+)\.", path)[-1])
    for k, layer in fields(open(path, "rb").read()):
        if k != 3: continue
        parts = list(fields(layer)); name = next(v for k, v in parts if k == 1).decode()
        if name not in wanted: continue
        keys = [v.decode() for k, v in parts if k == 3]; size = next((v for k, v in parts if k == 5), 4096)
        values = [next((x.decode() if f == 1 else x for f, x in fields(v)), None) for k, v in parts if k == 4]
        for k, feature in parts:
            if k != 2: continue
            f = dict(fields(feature)); tags = packed(f.get(2, b"")); info = {keys[a]: values[c] for a, c in zip(tags[::2], tags[1::2])}
            geo, x, y, i, lines = packed(f[4]), 0, 0, 0, []
            while i < len(geo):
                op, n = geo[i] & 7, geo[i] >> 3; i += 1
                if op == 7: lines[-1].append(lines[-1][0]); continue
                for _ in range(n):
                    x += (geo[i] >> 1) ^ -(geo[i] & 1); y += (geo[i + 1] >> 1) ^ -(geo[i + 1] & 1); i += 2
                    lon = (tx + x / size) / 2 ** zoom * 360 - 180; lat = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * (ty + y / size) / 2 ** zoom))))
                    if op == 1: lines.append([])
                    lines[-1].append((lat, lon))
            yield name, info, f.get(3), lines


def trace(mask, step, loose=0.55, least=14):
    """step: pixels per unit in the drawing. loose: how far the line may stray. least: smallest piece to keep."""
    found, _ = cv2.findContours(cv2.copyMakeBorder(mask.astype(np.uint8), 2, 2, 2, 2, cv2.BORDER_CONSTANT), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    out = []
    for c in found:
        if cv2.contourArea(c) / step ** 2 < least: continue
        p = np.round((cv2.approxPolyDP(c, loose * step, True).reshape(-1, 2) - 2) / step).astype(int)
        p = [q for i, q in enumerate(p.tolist()) if i == 0 or q != p[i - 1].tolist()]
        if len(p) < 3: continue
        s = f"M{p[0][0]} {p[0][1]}l"
        s += " ".join(f"{x2 - x1} {y2 - y1}" for (x1, y1), (x2, y2) in zip(p, p[1:])).replace(" -", "-")
        out.append(s + "z")
    return "".join(out)
