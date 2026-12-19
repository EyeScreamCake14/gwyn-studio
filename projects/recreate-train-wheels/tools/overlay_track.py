#!/usr/bin/env python3
"""Measure colour-keyed overlays (glow lines, highlights, bars) frame by frame. Scoring only:
the paths it writes are never build inputs (prompt rule 5).

  overlay_track.py VIDEO SPEC.json OUT.json [--tables EXTRACT_DIR]

SPEC.json: [{"id", "key", "search": "x y w h" | null, "range": [a, b], "hero": [n, ...],
             "anchor_key": optional, "anchor_search": optional}, ...]
Keys use fidelity.py's grammar and its key_mask, skeleton and distance-transform rules, so the
numbers match `fidelity.py compare` (overlays metric).

Per overlay it writes:
  per_frame   n, px, bbox, centroid, width_px (2 x median distance at the skeleton), skel_len_px
  first/last  frames with px >= 10 % of the peak; drawon_10/drawon_90 = first frames reaching 10 % / 90 %
              of the peak (the compare rule), peak frame
  hero        per hero frame: path (skeleton points thinned to about one per 8 px, [x, y] at 720),
              width_px, median core hex, glow profile (share of hue-matching pixels and mean V in rings
              1..16 px outside the mask) with glow_half_px (ring where the hue share falls under 0.5)
  lock        when EXTRACT_DIR is given: for consecutive frames after the 90 % draw-on, the shift of the
              overlay mask (phase correlation, px at 720) against the median Farneback flow of the
              original's g270 at the overlay's pixels; lock_err_px = median |mask shift - scene flow|
  anchor      when anchor_key is given: overlay-to-anchor centroid offset at each hero frame
"""
import argparse
import json
import os
import subprocess
import sys

import cv2
import numpy as np
from scipy import ndimage

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fidelity  # noqa: E402


def box(s):
    if not s:
        return None
    v = [float(x) for x in str(s).replace(",", " ").replace(";", " ").split()]
    return v if len(v) == 4 else None


def decode(path, lo, hi):
    cmd = ["ffmpeg", "-nostdin", "-v", "error", "-i", path, "-map", "0:v:0", "-fps_mode", "passthrough", "-vf",
           "scale=in_range=tv:in_color_matrix=bt709:flags=accurate_rnd+full_chroma_int+bitexact,format=rgb24",
           "-f", "rawvideo", "-"]
    p = subprocess.Popen(cmd, stdout=subprocess.PIPE, bufsize=10 ** 8)
    sz = 720 * 1280 * 3
    n = 0
    while n <= hi:
        b = p.stdout.read(sz)
        if len(b) < sz:
            break
        if n >= lo:
            yield n, np.frombuffer(b, np.uint8).reshape(1280, 720, 3)
        n += 1
    p.kill()


def hue_range(key):
    kind, body, _ = fidelity.parse_key(key)
    if kind != "hsv":
        return None
    return fidelity._ranges(body)[0]


def glow_profile(F, m, key):
    hr = hue_range(key)
    hsv = cv2.cvtColor(np.ascontiguousarray(F), cv2.COLOR_RGB2HSV_FULL).astype(np.float32)
    H, S, V = hsv[..., 0] * 360 / 256, hsv[..., 1] / 255, hsv[..., 2] / 255
    dt = ndimage.distance_transform_edt(~m)
    share, vm = [], []
    for k in range(1, 17):
        ring = (dt > k - 0.5) & (dt <= k + 0.5)
        if not ring.any():
            share.append(None)
            vm.append(None)
            continue
        if hr:
            h0, h1 = hr[0] - 10, hr[1] + 10
            hm = (H >= h0) & (H <= h1) & (S >= 0.15)
            share.append(round(float(hm[ring].mean()), 3))
        vm.append(round(float(V[ring].mean()), 3))
    half = next((k + 1 for k, s in enumerate(share) if s is not None and s < 0.5), None) if hr else None
    return share, vm, half


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("video")
    ap.add_argument("spec")
    ap.add_argument("out")
    ap.add_argument("--tables")
    a = ap.parse_args()
    specs = json.load(open(a.spec))
    lo = min(s["range"][0] for s in specs) - 1
    hi = max(s["range"][1] for s in specs) + 1
    g = np.load(os.path.join(a.tables, "g270.npy"), mmap_mode="r") if a.tables else None
    res = {s["id"]: {"per_frame": [], "hero": {}, "masks": {}} for s in specs}
    for n, F in decode(a.video, lo, hi):
        for s in specs:
            if not (s["range"][0] <= n <= s["range"][1]):
                continue
            m = fidelity.key_mask(F, s["key"], box(s.get("search")))
            r = res[s["id"]]
            px = int(m.sum())
            row = {"n": n, "px": px}
            if px:
                ys, xs = np.nonzero(m)
                pts, sk = fidelity.skeleton_points(m)
                dt = ndimage.distance_transform_edt(m)
                row.update({"bbox": [int(xs.min()), int(ys.min()), int(xs.max() - xs.min() + 1), int(ys.max() - ys.min() + 1)],
                            "cx": round(float(xs.mean()), 1), "cy": round(float(ys.mean()), 1),
                            "width_px": round(2 * float(np.median(dt[sk])), 2) if sk.any() else None,
                            "skel_len_px": int(sk.sum())})
            r["per_frame"].append(row)
            r["masks"][n] = m
            if n in s.get("hero", []) and px:
                pts, sk = fidelity.skeleton_points(m)
                keep = []
                for p in pts[np.lexsort((pts[:, 0], pts[:, 1]))]:
                    if not keep or min(abs(p[0] - q[0]) + abs(p[1] - q[1]) for q in keep[-40:]) >= 8:
                        keep.append(p)
                dt = ndimage.distance_transform_edt(m)
                hx = fidelity._median_hex(F, dt >= 1.5)
                share, vm, half = glow_profile(F, m, s["key"])
                h = {"path": [[int(p[0]), int(p[1])] for p in keep], "width_px": round(2 * float(np.median(dt[sk])), 2),
                     "core_hex": fidelity.rgb2hex(hx) if hx is not None else None,
                     "glow_hue_share_by_ring": share, "glow_v_by_ring": vm, "glow_half_px": half}
                if s.get("anchor_key"):
                    am = fidelity._key_comp(F, s["anchor_key"], box(s.get("anchor_search")))
                    if am.any():
                        ay, ax = ndimage.center_of_mass(am)
                        h["anchor_offset"] = [round(row["cx"] - ax, 1), round(row["cy"] - ay, 1)]
                r["hero"][n] = h
    out = {}
    for s in specs:
        r = res[s["id"]]
        pf = r["per_frame"]
        c = np.array([x["px"] for x in pf], float)
        ns = [x["n"] for x in pf]
        o = {"id": s["id"], "key": s["key"], "search": s.get("search"), "range": s["range"], "peak_px": int(c.max()) if len(c) else 0}
        if len(c) and c.max() > 0:
            on = np.nonzero(c >= 0.1 * c.max())[0]
            o.update({"first": ns[on[0]], "last": ns[on[-1]], "peak_f": ns[int(np.argmax(c))],
                      "drawon_10": ns[int(np.nonzero(c >= 0.1 * c.max())[0][0])], "drawon_90": ns[int(np.nonzero(c >= 0.9 * c.max())[0][0])]})
            w = [x.get("width_px") for x in pf if x.get("width_px") and x["px"] >= 0.5 * c.max()]
            o["width_px_median_over_half_peak"] = round(float(np.median(w)), 2) if w else None
            if g is not None:
                errs = []
                for k in range(1, len(pf)):
                    n0, n1 = ns[k - 1], ns[k]
                    if n0 < o["drawon_90"] or c[k] < 0.5 * c.max() or c[k - 1] < 0.5 * c.max():
                        continue
                    m0, m1 = r["masks"][n0], r["masks"][n1]
                    (sx, sy), _ = cv2.phaseCorrelate(m0.astype(np.float32), m1.astype(np.float32))
                    a0 = cv2.resize(np.asarray(g[n0]), (270, 480))
                    a1 = cv2.resize(np.asarray(g[n1]), (270, 480))
                    fl = cv2.calcOpticalFlowFarneback(a0, a1, None, 0.5, 3, 15, 3, 5, 1.2, 0) * (720 / 270)
                    ms = cv2.resize(m1.astype(np.uint8), (270, 480), interpolation=cv2.INTER_NEAREST) > 0
                    if ms.sum() < 5:
                        continue
                    fx, fy = float(np.median(fl[..., 0][ms])), float(np.median(fl[..., 1][ms]))
                    errs.append((n1, round(sx, 2), round(sy, 2), round(fx, 2), round(fy, 2), round(float(np.hypot(sx - fx, sy - fy)), 2)))
                o["lock"] = {"pairs": len(errs), "lock_err_px_median": round(float(np.median([e[5] for e in errs])), 2) if errs else None,
                             "scene_flow_px_median": round(float(np.median([np.hypot(e[3], e[4]) for e in errs])), 2) if errs else None,
                             "detail": errs[:40]}
        o["hero"] = r["hero"]
        o["per_frame"] = pf
        out[s["id"]] = o
        print(s["id"], {k: o.get(k) for k in ("first", "last", "peak_f", "drawon_10", "drawon_90", "peak_px", "width_px_median_over_half_peak")},
              "lock", (o.get("lock") or {}).get("lock_err_px_median"), "flow", (o.get("lock") or {}).get("scene_flow_px_median"),
              "hero", {n: (h["width_px"], h["core_hex"], h["glow_half_px"]) for n, h in o["hero"].items()}, flush=True)
    json.dump(out, open(a.out, "w"))


if __name__ == "__main__":
    main()
