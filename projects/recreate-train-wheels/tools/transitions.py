#!/usr/bin/env python3
"""transitions.py: edit candidates, whip spans and dissolve ramps from a fidelity.py extract.

General measuring code (names no film). Frames are 0-based decoded indices; px are at 720x1280.

  transitions.py cands EXTRACT OUT.csv [--scene scene.txt] [--scdet scdet.txt] [--stats stats.txt]
                       [--sd Scenes.csv] [--keyframes VIDEO] [--extra 475,1326] [--txt cands.txt]
      Merge every detector into one candidate list (joined within +-2 frames):
        hist   colour-histogram jump: Bhattacharyya distance between the HSV histograms of the
               thumbnails over [n-9, n-4] and [n+4, n+9]; a peak >= 0.25 with prominence >= 0.12.
               This is the detector that sees whip transitions, where blur hides the change.
        scene  ffmpeg select scene score (metadata file), local peak >= 0.05 and >= 3x its 31-frame median
        scdet  ffmpeg scdet hits (sc_pass=1)
        sd     PySceneDetect boundaries (list-scenes CSV)
        ydif   signalstats YDIF local peak >= 20 and >= 2x its 31-frame median
        key    encoder keyframes (I-frames often sit on scene changes)
        auto   the extract's edits_auto.csv
        extra  frames given by hand (other evidence)
  transitions.py sheets VIDEO CANDS.txt OUTDIR [--per 6]
      The template's contact sheets: one row per candidate, frames N-2..N+2, frame number burned in.
  transitions.py warp EXTRACT OUT.csv [--band 850,940]
      Hidden-cut test per frame n: Farneback flow F(n-1)->F(n) on gray 270x480, warp F(n-1) onto
      F(n), and report raw = mean|F(n)-F(n-1)|, warped = mean|F(n)-warp(F(n-1))| and
      ratio = warped/raw (caption band rows removed). Continuous motion, even blurred, leaves
      ratio well below 1; a cut leaves the flow nothing to explain (ratio near 1, raw high).
  transitions.py spans EXTRACT EDITS.csv OUT.csv
      For every edit in EDITS.csv (id,type,first,last,...): motion span and peak, blur, the
      dissolve alpha curve, and whether the outgoing shot keeps moving through a dissolve.
"""
import argparse, csv, json, math, os, re, subprocess, sys

import numpy as np
import cv2
from scipy.signal import find_peaks
from scipy import ndimage


def rows_of(extract):
    with open(os.path.join(extract, "frames.csv")) as f:
        rows = list(csv.DictReader(f))
    def col(k):
        return np.array([float(r[k]) if r.get(k) not in ("", None) else np.nan for r in rows])
    return rows, col


def hist_jump(extract, a=4, b=9):
    T = np.load(os.path.join(extract, "thumbs.npy"))
    N = len(T)
    hsv = np.stack([cv2.cvtColor(t, cv2.COLOR_RGB2HSV) for t in T]).reshape(N, -1, 3).astype(int)
    H = np.zeros((N, 12, 4, 4))
    for i in range(N):
        x = hsv[i]
        np.add.at(H[i], (x[:, 0] * 12 // 180, x[:, 1] * 4 // 256, x[:, 2] * 4 // 256), 1)
    C = np.cumsum(H, axis=0)
    def win(i0, i1):
        s = C[i1] - (C[i0 - 1] if i0 > 0 else 0)
        return s / s.sum()
    out = np.full(N, np.nan)
    for n in range(b, N - b):
        p, q = win(n - b, n - a), win(n + a, n + b)
        out[n] = math.sqrt(max(0.0, 1 - float(np.sum(np.sqrt(p * q)))))
    return out


def read_meta(path, key):
    """ffmpeg metadata=print file -> {frame: value}."""
    out, fr = {}, None
    for line in open(path):
        m = re.match(r"frame:(\d+)", line)
        if m:
            fr = int(m.group(1))
        elif key in line and fr is not None:
            out[fr] = float(line.split("=")[1])
    return out


def local_peaks(v, lo, ratio, w=15, width=31):
    v = np.nan_to_num(np.asarray(v, float))
    med = ndimage.median_filter(v, size=width, mode="nearest")
    out = []
    for i in range(1, len(v) - 1):
        if v[i] >= lo and v[i] >= ratio * max(med[i], 1e-6) and v[i] == v[max(0, i - w):i + w + 1].max():
            out.append(i)
    return out


def keyframes(video):
    r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "frame=key_frame",
                        "-of", "csv=p=0", video], capture_output=True, text=True, check=True)
    k = [int(x.strip().strip(",")) for x in r.stdout.split() if x.strip()]
    return [i for i, v in enumerate(k) if v == 1]


def cmd_cands(a):
    rows, col = rows_of(a.extract)
    N = len(rows)
    src = {}
    def add(n, s):
        src.setdefault(int(n), set()).add(s)
    hj = hist_jump(a.extract)
    pk, pr = find_peaks(np.nan_to_num(hj), height=0.25, distance=8, prominence=0.12)
    for p in pk:
        add(p, "hist")
    if a.scene:
        d = read_meta(a.scene, "lavfi.scene_score")
        v = np.array([d.get(i, 0.0) for i in range(N)])
        for p in local_peaks(v, 0.05, 3.0):
            add(p, "scene")
    if a.scdet:
        d = read_meta(a.scdet, "lavfi.scd.score")
        for p in d:
            add(p, "scdet")
    if a.stats:
        d = read_meta(a.stats, "lavfi.signalstats.YDIF")
        v = np.array([d.get(i, 0.0) for i in range(N)])
        for p in local_peaks(v, 20.0, 2.0):
            add(p, "ydif")
    if a.sd and os.path.exists(a.sd):
        lines = open(a.sd).read().splitlines()
        hdr_i = next(i for i, l in enumerate(lines) if l.startswith("Scene Number"))
        for r in csv.DictReader(lines[hdr_i:]):
            s = int(r["Start Frame"]) - 1          # PySceneDetect counts frames from 1
            if s > 0:
                add(s, "sd")
    if a.keyframes:
        for p in keyframes(a.keyframes):
            if p > 0:
                add(p, "key")
    ea = os.path.join(a.extract, "edits_auto.csv")
    if os.path.exists(ea):
        for r in csv.DictReader(open(ea)):
            add(round(float(r["centre"])), "auto")
    for p in (a.extra or "").split(","):
        if p.strip():
            add(int(p), "extra")
    # join within +-2 frames; the representative frame is the hist peak, else the earliest
    keys = sorted(src)
    groups, cur = [], []
    for k in keys:
        if cur and k - cur[-1] > 2:
            groups.append(cur)
            cur = []
        cur.append(k)
    if cur:
        groups.append(cur)
    mag, sharp = col("mag"), col("sharp")
    out = []
    for g in groups:
        ss = set().union(*[src[k] for k in g])
        rep = next((k for k in g if "hist" in src[k]), g[0])
        lo, hi = max(0, rep - 6), min(N, rep + 7)
        out.append({"cand": rep, "frames": " ".join(map(str, g)), "sources": "+".join(sorted(ss)),
                    "hist": round(float(np.nan_to_num(hj[rep])), 3),
                    "mag_max6": round(float(np.nanmax(np.nan_to_num(mag[lo:hi]))), 1),
                    "sharp_min6": round(float(np.nanmin(sharp[lo:hi])), 2)})
    with open(a.out, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(out[0]))
        w.writeheader()
        w.writerows(out)
    if a.txt:
        with open(a.txt, "w") as f:
            f.write("\n".join(str(o["cand"]) for o in out) + "\n")
    by = {}
    for o in out:
        for s in o["sources"].split("+"):
            by[s] = by.get(s, 0) + 1
    print(json.dumps({"candidates": len(out), "by_source": by}))


def cmd_sheets(a):
    cands = [int(x) for x in open(a.cands).read().split()]
    os.makedirs(a.outdir, exist_ok=True)
    for i in range(0, len(cands), a.per):
        grp = cands[i:i + a.per]
        sel = "+".join("between(n\\,%d\\,%d)" % (max(0, n - 2), n + 2) for n in grp)
        out = os.path.join(a.outdir, "cuts_%02d.png" % (i // a.per + 1))
        vf = ("drawtext=text='%{n}':x=8:y=8:fontsize=56:fontcolor=yellow:box=1:boxcolor=black@0.7,"
              "select='" + sel + "',scale=160:-2,tile=5x" + str(a.per) + ":padding=4")
        subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", a.video, "-an", "-vf", vf,
                        "-fps_mode", "passthrough", "-frames:v", "1", "-update", "1", out], check=True)
        print(out, grp)


def alpha_ramp(G, first, last):
    A = G[first - 1].astype(np.float32)
    B = G[last + 1].astype(np.float32)
    d = (A - B).ravel()
    den = float(d @ d)
    return [float(((G[n].astype(np.float32) - B).ravel() @ d) / den) for n in range(first - 1, last + 2)]


def cmd_warp(a):
    G = np.load(os.path.join(a.extract, "g270.npy"), mmap_mode="r")
    N, h, w = G.shape
    y0, y1 = [int(round(int(v) * h / 1280.0)) for v in a.band.split(",")]
    keep = np.ones((h, w), bool)
    keep[y0:y1 + 1] = False
    keep[:8], keep[-8:], keep[:, :8], keep[:, -8:] = False, False, False, False
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    out = []
    for n in range(1, N):
        A = np.ascontiguousarray(G[n - 1]); B = np.ascontiguousarray(G[n])
        fl = cv2.calcOpticalFlowFarneback(B, A, None, 0.5, 4, 21, 3, 5, 1.2, 0)   # B(x) ~ A(x + f)
        Wp = cv2.remap(A.astype(np.float32), xx + fl[..., 0], yy + fl[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        raw = float(np.abs(B.astype(np.float32) - A)[keep].mean())
        wrp = float(np.abs(B.astype(np.float32) - Wp)[keep].mean())
        out.append((n, raw, wrp, wrp / max(raw, 1e-6)))
    with open(a.out, "w", newline="") as f:
        wr = csv.writer(f)
        wr.writerow(["n", "raw", "warped", "ratio"])
        for r in out:
            wr.writerow([r[0], "%.3f" % r[1], "%.3f" % r[2], "%.4f" % r[3]])
    print("warp:", len(out), "frames")


def cmd_spans(a):
    rows, col = rows_of(a.extract)
    N = len(rows)
    mag, sharp, scn = col("mag"), col("sharp"), col("scene_m")
    dx, dy = col("dx"), col("dy")
    G = np.load(os.path.join(a.extract, "g270.npy"), mmap_mode="r")
    sm = ndimage.median_filter(np.nan_to_num(mag), size=3, mode="nearest")
    out = []
    for r in csv.DictReader(open(a.edits)):
        typ, f0, f1 = r["type"], int(r["first"]), int(r["last"])
        c = (f0 + f1) / 2.0
        lo, hi = max(1, int(c) - 15), min(N - 1, int(c) + 15)
        seg = sm[lo:hi + 1]
        pk = lo + int(np.argmax(seg))
        base = float(np.median(np.r_[sm[max(1, lo - 30):lo], sm[hi + 1:hi + 31]]))
        thr = base + 0.5 * (sm[pk] - base)
        s0 = pk
        while s0 > lo and sm[s0 - 1] >= thr:
            s0 -= 1
        s1 = pk
        while s1 < hi and sm[s1 + 1] >= thr:
            s1 += 1
        rec = {"id": r["id"], "type": typ, "first": f0, "last": f1,
               "peak_mag_f": pk, "peak_mag": round(float(np.nan_to_num(mag[pk])), 1),
               "half_span": "%d-%d" % (s0, s1), "base_mag": round(base, 1),
               "dir_deg": round(math.degrees(math.atan2(np.nanmean(dy[s0:s1 + 1]), np.nanmean(dx[s0:s1 + 1]))), 0),
               "sharp_min": round(float(np.nanmin(sharp[lo:hi + 1])), 2),
               "scene_max_f": lo + int(np.nanargmax(np.nan_to_num(scn[lo:hi + 1]))),
               "scene_max": round(float(np.nanmax(np.nan_to_num(scn[lo:hi + 1]))), 3)}
        if typ == "dissolve" and f0 >= 1 and f1 + 1 < N:
            al = alpha_ramp(G, f0, f1)
            rec["alpha"] = " ".join("%.3f" % v for v in al)
            # does the outgoing shot keep moving? flow magnitude on the 3 frames before the blend
            rec["out_mag_before"] = round(float(np.nanmean(mag[max(1, f0 - 3):f0])), 2)
            rec["in_mag_after"] = round(float(np.nanmean(mag[f1 + 2:f1 + 5])), 2)
        out.append(rec)
    keys = []
    for o in out:
        for k in o:
            if k not in keys:
                keys.append(k)
    with open(a.out, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=keys)
        w.writeheader()
        w.writerows(out)
    print("spans:", len(out))


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = ap.add_subparsers(dest="cmd", required=True)
    p = sp.add_parser("cands")
    p.add_argument("extract"); p.add_argument("out")
    for k in ("--scene", "--scdet", "--stats", "--sd", "--keyframes", "--extra", "--txt"):
        p.add_argument(k)
    p.set_defaults(fn=cmd_cands)
    p = sp.add_parser("sheets")
    p.add_argument("video"); p.add_argument("cands"); p.add_argument("outdir")
    p.add_argument("--per", type=int, default=6)
    p.set_defaults(fn=cmd_sheets)
    p = sp.add_parser("warp")
    p.add_argument("extract"); p.add_argument("out")
    p.add_argument("--band", default="850,940")
    p.set_defaults(fn=cmd_warp)
    p = sp.add_parser("spans")
    p.add_argument("extract"); p.add_argument("edits"); p.add_argument("out")
    p.set_defaults(fn=cmd_spans)
    a = ap.parse_args(argv)
    a.fn(a)


if __name__ == "__main__":
    main()
