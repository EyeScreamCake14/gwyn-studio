#!/usr/bin/env python3
"""lens_vp.py: field of view and camera height from vanishing points (general; names no film).

  lens_vp.py FRAME.png --fam "a0:a1" --fam "b0:b1" [--box "x y w h"] [--minlen 40]
      LSD line segments inside --box, split into families by image angle (degrees, 0..180, measured
      with y down; a family may wrap, e.g. "160:20"). Each family's vanishing point is a RANSAC +
      least-squares intersection. Two orthogonal ground directions give the focal length
      f = sqrt(-(v1 - c).(v2 - c)) (principal point c = image centre), and the vertical and
      horizontal FOV of a 720x1280 frame.
  lens_vp.py FRAME.png --fam ... --gauge ROW --rails "x1,x2" [--gauge_m 1.435]
      Camera height from a known width on the ground: h = gauge_m * (ROW - y_h) / (x2 - x1), where
      y_h is the row of the first family's vanishing point (rails), x1 and x2 the rail centres on
      image row ROW. Valid for small roll and rails near the view axis; the yaw correction
      cos(theta) = f / |v1 - c| is applied when f is known (two families).
Output: one JSON line.
"""
import argparse, json, math

import numpy as np
import cv2


def segs(gray, box, minlen):
    lsd = cv2.createLineSegmentDetector()
    x0, y0, w, h = box
    sub = gray[y0:y0 + h, x0:x0 + w]
    L = lsd.detect(sub)[0]
    out = []
    if L is None:
        return out
    for (a, b, c, d) in L.reshape(-1, 4):
        a, b, c, d = a + x0, b + y0, c + x0, d + y0
        ln = math.hypot(c - a, d - b)
        if ln >= minlen:
            ang = math.degrees(math.atan2(d - b, c - a)) % 180
            out.append((a, b, c, d, ln, ang))
    return out


def in_fam(ang, lo, hi):
    return lo <= ang <= hi if lo <= hi else (ang >= lo or ang <= hi)


def vp(S, iters=400, tol=2.0, seed=1):
    """RANSAC vanishing point of segments S; inlier = the VP lies within tol degrees of the segment line."""
    rng = np.random.default_rng(seed)
    if len(S) < 2:
        return None, 0
    P = np.array([[s[0], s[1], 1.0] for s in S]); Q = np.array([[s[2], s[3], 1.0] for s in S])
    Ls = np.cross(P, Q)
    W = np.array([s[4] for s in S])

    def err(v):
        mids = (P[:, :2] + Q[:, :2]) / 2
        d1 = Q[:, :2] - P[:, :2]
        d2 = v[:2] / v[2] - mids if abs(v[2]) > 1e-9 else np.tile(v[:2], (len(S), 1))
        c = np.abs(np.sum(d1 * d2, 1)) / (np.linalg.norm(d1, axis=1) * np.linalg.norm(d2, axis=1) + 1e-9)
        return np.degrees(np.arccos(np.clip(c, -1, 1)))
    best, bi = None, None
    for _ in range(iters):
        i, j = rng.choice(len(S), 2, replace=False)
        v = np.cross(Ls[i], Ls[j])
        if np.linalg.norm(v) < 1e-9:
            continue
        inl = err(v) < tol
        sc = W[inl].sum()
        if best is None or sc > best:
            best, bi = sc, inl
    if bi is None or bi.sum() < 2:
        return None, 0
    A = Ls[bi] / np.linalg.norm(Ls[bi][:, :2], axis=1)[:, None]
    _, _, vt = np.linalg.svd(A * W[bi][:, None])
    v = vt[-1]
    return (v[:2] / v[2] if abs(v[2]) > 1e-12 else None), int(bi.sum())


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("frame")
    ap.add_argument("--fam", action="append", required=True)
    ap.add_argument("--box", default="0 0 720 1280")
    ap.add_argument("--minlen", type=float, default=40)
    ap.add_argument("--gauge", type=float)
    ap.add_argument("--rails")
    ap.add_argument("--gauge_m", type=float, default=1.435)
    a = ap.parse_args()
    img = cv2.imread(a.frame, cv2.IMREAD_GRAYSCALE)
    H, Wd = img.shape
    box = [int(float(v)) for v in a.box.replace(",", " ").split()]
    S = segs(img, box, a.minlen)
    res = {"frame": a.frame.split("/")[-1], "segments": len(S), "families": []}
    vps = []
    for f in a.fam:
        lo, hi = [float(v) for v in f.split(":")]
        F = [s for s in S if in_fam(s[5], lo, hi)]
        v, n = vp(F)
        vps.append(v)
        res["families"].append({"range": f, "segments": len(F), "inliers": n,
                                "vp": None if v is None else [round(float(v[0]), 1), round(float(v[1]), 1)]})
    c = np.array([Wd / 2.0, H / 2.0])
    f = None
    if len(vps) >= 2 and vps[0] is not None and vps[1] is not None:
        d = -float(np.dot(vps[0] - c, vps[1] - c))
        if d > 0:
            f = math.sqrt(d)
            res["f_px"] = round(f, 1)
            res["vfov_deg"] = round(2 * math.degrees(math.atan(H / 2.0 / f)), 1)
            res["hfov_deg"] = round(2 * math.degrees(math.atan(Wd / 2.0 / f)), 1)
        else:
            res["f_px"] = None
            res["note"] = "vanishing points not consistent with orthogonal directions"
    if a.gauge is not None and a.rails and vps[0] is not None:
        x1, x2 = [float(v) for v in a.rails.split(",")]
        yh = float(vps[0][1])
        h = a.gauge_m * (a.gauge - yh) / abs(x2 - x1)
        res["horizon_y"] = round(yh, 1)
        res["cam_height_m"] = round(h, 2)
        if f:
            cos_t = f / math.hypot(f, float(vps[0][0] - c[0]))
            res["cam_height_m_yaw_corrected"] = round(h * cos_t, 2)
    print(json.dumps(res))


if __name__ == "__main__":
    main()
