#!/usr/bin/env python3
"""camera_beats.py: camera beats per shot from a fidelity.py extract (general; names no film).

  camera_beats.py bands EXTRACT OUT.npy [--band 850,940]
      Farneback flow F(n-1)->F(n) on gray 270x480 (the extract's g270.npy, same parameters as
      fidelity.py), median dx and dy in 6 horizontal bands (rows 0-1/6 ... 5/6-1), px/frame at 720
      wide. Caption band rows are dropped. Output array (N, 6, 2); row 0 is NaN.
  camera_beats.py beats EXTRACT SHOTS.csv BANDS.npy OUT.csv [--pen 60] [--minlen 10]
      Splits every shot (shot,start,end) into beats by an optimal piecewise-constant fit of the
      7-frame-median series (dx, dy, 8*div) with penalty --pen per beat and a minimum length,
      then measures each beat (see README).
  camera_beats.py remeasure EXTRACT BEATS.csv BANDS.npy OUT.csv
      Re-measures an edited beat table (fixed boundaries) with the same measures; [V] move
      overrides are kept.

Beat measures (px per frame at 720 wide; frames 0-based):
  speed      |(dx, dy)| of the median flow (translation), 5-frame median filtered
  median_speed, peak_speed  over the beat, of the component named in `component`
  flow_dir_deg  angle of the mean (dx, dy), image coordinates (0 = content moves right, 90 = down).
                The camera moves the opposite way.
  div_mean   mean radial flow (+ = push in / zoom in, - = pull out)
  curl_mean  mean tangential flow (roll)
  band_ratio |flow| of the bottom band / |flow| of the top band (rows with a value): > 1.6 means
             near things move faster than far things -> the camera translates (truck, crane);
             near 1 -> it rotates (pan, tilt)
  resid      median residual spread after a similarity fit (fidelity.py)
  shake      std of (dx, dy) minus their 5-frame moving mean (E30 method)
  easing     shape of the component speed: in-out | in | out | constant | spike
  auto_move  rule: static (median translation < 1.0 and |div| < 0.4) | pushThrough (div+ dominant) | pull (div- dominant) |
             truck / pan (horizontal; band_ratio > 1.6 -> truck) | crane / tilt (vertical, same rule)
"""
import argparse, csv, math, os

import numpy as np
import cv2
from scipy import ndimage

FW = 720.0


def cmd_bands(a):
    G = np.load(os.path.join(a.extract, "g270.npy"), mmap_mode="r")
    N, h, w = G.shape
    y0, y1 = [int(round(int(v) * h / 1280.0)) for v in a.band.split(",")]
    keep = np.ones(h, bool)
    keep[y0:y1 + 1] = False
    edges = np.linspace(0, h, 7).astype(int)
    out = np.full((N, 6, 2), np.nan, np.float32)
    s = FW / w
    for n in range(1, N):
        fl = cv2.calcOpticalFlowFarneback(np.ascontiguousarray(G[n - 1]), np.ascontiguousarray(G[n]), None,
                                          0.5, 3, 15, 3, 5, 1.2, 0)
        for b in range(6):
            rows = np.arange(edges[b], edges[b + 1])
            rows = rows[keep[rows]]
            if len(rows) < 10:
                continue
            f = fl[rows, 8:-8]
            out[n, b, 0] = np.median(f[..., 0]) * s
            out[n, b, 1] = np.median(f[..., 1]) * s
    np.save(a.out, out)
    print("bands:", out.shape)


def segment(X, pen, minlen):
    """Optimal partition of rows of X (n, d) into constant pieces (squared error + pen per piece)."""
    n = len(X)
    cs = np.vstack([np.zeros((1, X.shape[1])), np.cumsum(X, 0)])
    cs2 = np.concatenate([[0.0], np.cumsum((X ** 2).sum(1))])

    def cost(i, j):          # rows i..j-1
        m = j - i
        s = cs[j] - cs[i]
        return cs2[j] - cs2[i] - float(s @ s) / m
    best = np.full(n + 1, np.inf)
    best[0] = 0.0
    prev = np.zeros(n + 1, int)
    for j in range(1, n + 1):
        for i in range(0, j - min(minlen, j) + 1):
            if i > 0 and i < minlen:
                continue
            if j - i < minlen and not (i == 0 and j == n):
                continue
            c = best[i] + cost(i, j) + pen
            if c < best[j]:
                best[j], prev[j] = c, i
    cuts, j = [], n
    while j > 0:
        cuts.append((prev[j], j))
        j = prev[j]
    return cuts[::-1]


def easing(v):
    v = np.asarray(v, float)
    if len(v) < 6 or v.max() < 1e-6:
        return "constant"
    q = max(1, len(v) // 4)
    a, m, b = v[:q].mean(), v[q:-q].mean() if len(v) > 2 * q else v.mean(), v[-q:].mean()
    pk = v.max()
    if pk > 2.5 * max(np.median(v), 1e-6) and np.argmax(v) not in (0, len(v) - 1):
        return "spike"
    lo_a, lo_b = a < 0.6 * m, b < 0.6 * m
    if lo_a and lo_b:
        return "in-out"
    if lo_a:
        return "in"
    if lo_b:
        return "out"
    if a > 1.6 * b:
        return "out"
    if b > 1.6 * a:
        return "in"
    return "constant"


STATIC_RULE = "static: median translation speed < 1.0 px/f and |mean div| < 0.4 px/f"


def measure(dx, dy, div, curl, resid, B, b0, b1):
    """Measures of one beat b0..b1 (see the module docstring). The move is static when the
    5-frame-median translation speed has a median under 1.0 px/f and the mean divergence is
    under 0.4 px/f in size (a median, so a spinning part or a dissolve at the beat's edge does
    not make a still camera move)."""
    sl = slice(max(1, b0), b1 + 1)
    sp = ndimage.median_filter(np.nan_to_num(np.hypot(dx[sl], dy[sl])), 5, mode="nearest")
    dv = ndimage.median_filter(np.nan_to_num(div[sl]), 5, mode="nearest")
    mdx, mdy, mdv = float(np.nanmean(dx[sl])), float(np.nanmean(dy[sl])), float(np.nanmean(div[sl]))
    tr = math.hypot(mdx, mdy)
    comp = "div" if abs(mdv) * 4 > tr and abs(mdv) >= 0.4 else "dxdy"
    v = np.abs(dv) if comp == "div" else sp
    bb = B[sl]
    top = np.nanmedian(np.hypot(bb[:, 0, 0], bb[:, 0, 1]))
    bot = np.nanmedian(np.hypot(bb[:, 5, 0], bb[:, 5, 1]))
    br = float(bot / max(top, 0.3))
    dxs, dys = np.nan_to_num(dx[sl]), np.nan_to_num(dy[sl])
    sm = lambda z: ndimage.uniform_filter1d(z, 5, mode="nearest")
    shake = float(np.sqrt(np.mean((dxs - sm(dxs)) ** 2 + (dys - sm(dys)) ** 2))) if len(dxs) >= 5 else float("nan")
    if float(np.median(sp)) < 1.0 and abs(mdv) < 0.4:
        mv = "static"
    elif comp == "div":
        mv = "pushThrough" if mdv > 0 else "pull"
    elif abs(mdx) >= abs(mdy):
        mv = "truck" if br > 1.6 else "pan"
    else:
        mv = "crane" if br > 1.6 else "tilt"
    return {"start": b0, "end": b1, "frames": b1 - b0 + 1, "auto_move": mv, "component": comp,
            "median_speed": round(float(np.median(v)), 2), "peak_speed": round(float(v.max()), 2),
            "flow_dir_deg": round(math.degrees(math.atan2(mdy, mdx))), "mean_dx": round(mdx, 2), "mean_dy": round(mdy, 2),
            "div_mean": round(mdv, 2), "curl_mean": round(float(np.nanmean(curl[sl])), 2),
            "band_ratio": round(br, 2), "resid": round(float(np.nanmedian(resid[sl])), 2),
            "shake": round(shake, 2), "easing": easing(v)}


def _flow_cols(extract):
    with open(os.path.join(extract, "frames.csv")) as f:
        rows = list(csv.DictReader(f))
    col = lambda k: np.array([float(r[k]) if r.get(k) not in ("", None) else np.nan for r in rows])
    return col("dx"), col("dy"), col("div"), col("curl"), col("resid")


def cmd_remeasure(a):
    """Re-measure an existing beat table (fixed beat, shot, start, end; other columns kept). A
    beat whose move equals its old auto_move takes the new auto_move; a [V] override keeps its
    move and its component."""
    dx, dy, div, curl, resid = _flow_cols(a.extract)
    B = np.load(a.bands)
    with open(a.beats) as f:
        rd = csv.DictReader(f)
        cols, rows = rd.fieldnames, list(rd)
    changed = []
    for r in rows:
        d = measure(dx, dy, div, curl, resid, B, int(r["start"]), int(r["end"]))
        old_auto = r.get("auto_move", "")
        override = r.get("move") not in (None, "", old_auto)
        for k, v in d.items():
            if k in cols and not (override and k == "component"):
                r[k] = v
        if "move" in cols and r.get("move") == old_auto and d["auto_move"] != old_auto:
            r["move"] = d["auto_move"]
            changed.append((r["beat"], old_auto, d["auto_move"]))
    with open(a.out, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=cols)
        w.writeheader()
        w.writerows(rows)
    print("beats:", len(rows), "move changed by the rule:", changed)


def cmd_beats(a):
    with open(os.path.join(a.extract, "frames.csv")) as f:
        rows = list(csv.DictReader(f))
    col = lambda k: np.array([float(r[k]) if r.get(k) not in ("", None) else np.nan for r in rows])
    dx, dy, div, curl, resid = col("dx"), col("dy"), col("div"), col("curl"), col("resid")
    B = np.load(a.bands)
    with open(a.shots) as f:
        shots = list(csv.DictReader(f))
    out = []
    k = 0
    for s in shots:
        s0, s1 = int(s["start"]), int(s["end"])
        lo = max(1, s0)
        X = np.stack([dx[lo:s1 + 1], dy[lo:s1 + 1], 8 * div[lo:s1 + 1]], 1)
        X = np.nan_to_num(ndimage.median_filter(np.nan_to_num(X), size=(7, 1), mode="nearest"))
        pieces = segment(X, a.pen, a.minlen) if len(X) >= 2 * a.minlen else [(0, len(X))]
        for i, j in pieces:
            b0, b1 = lo + i, lo + j - 1
            if i == 0:
                b0 = s0
            k += 1
            d = {"beat": "B%03d" % k, "shot": s["shot"]}
            d.update(measure(dx, dy, div, curl, resid, B, b0, b1))
            out.append(d)
    with open(a.out, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(out[0]))
        w.writeheader()
        w.writerows(out)
    print("beats:", len(out))


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = ap.add_subparsers(dest="cmd", required=True)
    p = sp.add_parser("bands")
    p.add_argument("extract"); p.add_argument("out"); p.add_argument("--band", default="850,940")
    p.set_defaults(fn=cmd_bands)
    p = sp.add_parser("beats")
    p.add_argument("extract"); p.add_argument("shots"); p.add_argument("bands"); p.add_argument("out")
    p.add_argument("--pen", type=float, default=60.0); p.add_argument("--minlen", type=int, default=10)
    p.set_defaults(fn=cmd_beats)
    p = sp.add_parser("remeasure")
    p.add_argument("extract"); p.add_argument("beats"); p.add_argument("bands"); p.add_argument("out")
    p.set_defaults(fn=cmd_remeasure)
    a = ap.parse_args(argv)
    a.fn(a)


if __name__ == "__main__":
    main()
