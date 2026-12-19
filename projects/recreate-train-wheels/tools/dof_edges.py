#!/usr/bin/env python3
"""dof_edges.py VIDEO OUT.csv --frames a,b,c [--mask M] [--summary S.csv] [--k 3] [--all-profiles]

General measuring code (names no film). Depth of field from edge spread on still frames:
  1. luma at 720x1280; watermark boxes and caption band dropped (mask.json);
  2. a 40x40-tile sharpness map (log10 variance of the 3x3 Laplacian);
     subject tiles = sharpness >= the 90th percentile; background tiles = sharpness <= the
     30th percentile among tiles with luma std >= 8 (they have edges, but soft ones);
  3. in each region, gradient-magnitude peaks (non-maximum suppressed over 30 px) give edge points;
     the profile runs along the gradient (across the edge);
  4. fidelity.edge_spread: 10-90 % width (px at 720), half_len 12 (subject) or 28 (background);
     an edge is kept if its contrast >= 20 limited-luma levels AND its width is stable (STABLE_RULE:
     re-measured with half the profile length and with a 3-line profile, both within
     max(0.5 px, 30 %) of the standard width); the k highest-contrast edges per role are written.
     --all-profiles skips the stability test (the E122 behaviour).
OUT rows: frame, edge, role, x, y, angle, half_len, esw_px, contrast, w_short, w_narrow (the columns fidelity.py
compare reads for the dof metric, plus the measured value). --summary adds per frame the median
subject and background widths of the written edges and the diagnostic log10 Laplacian-variance difference
subject - background (the bar's 'diagnostic only' ratio, as a log10 difference).
"""
import argparse, csv, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cv2
import fidelity as fd

STABLE_RULE = ("the 10-90 % width must be well defined: re-measured with half the profile length "
               "(>= 6 px) and with a 3-line instead of a 9-line profile, both widths agree with the "
               "standard width within max(0.5 px, 30 %); a profile across texture, a corner or a second "
               "edge changes width when its length or breadth changes")


def stable(Yf, x, y, ang, hl, w):
    w_short = fd.edge_spread(Yf, x, y, ang, max(6, hl // 2))[0]
    w_narrow = fd.edge_spread(Yf, x, y, ang, hl, half_w=1)[0]
    tol = max(0.5, 0.30 * w)
    ok = not (math.isnan(w_short) or math.isnan(w_narrow)) and abs(w_short - w) <= tol and abs(w_narrow - w) <= tol
    return ok, w_short, w_narrow


def tiles(Y, keep, t=40):
    H, W = Y.shape
    L = cv2.Laplacian(Y.astype(np.float32), cv2.CV_32F, ksize=3)
    out = []
    for y in range(0, H - t + 1, t):
        for x in range(0, W - t + 1, t):
            k = keep[y:y + t, x:x + t]
            if k.mean() < 0.95:
                continue
            out.append((x, y, float(np.log10(L[y:y + t, x:x + t].var() + 1e-6)), float(Y[y:y + t, x:x + t].std())))
    return out


def edge_points(Y, region, keep, n=40, r=30):
    g = cv2.GaussianBlur(Y.astype(np.float32), (0, 0), 1.0)
    gx, gy = cv2.Sobel(g, cv2.CV_32F, 1, 0, ksize=3), cv2.Sobel(g, cv2.CV_32F, 0, 1, ksize=3)
    m = np.hypot(gx, gy) * region * cv2.erode(keep.astype(np.uint8), np.ones((25, 25), np.uint8))
    pts = []
    m = m.copy()
    for _ in range(n):
        i = int(np.argmax(m))
        if m.flat[i] <= 0:
            break
        y, x = divmod(i, m.shape[1])
        pts.append((x, y, math.degrees(math.atan2(gy[y, x], gx[y, x]))))
        m[max(0, y - r):y + r, max(0, x - r):x + r] = 0
    return pts


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("video"); ap.add_argument("out"); ap.add_argument("--frames", required=True)
    ap.add_argument("--mask"); ap.add_argument("--summary"); ap.add_argument("--k", type=int, default=3)
    ap.add_argument("--all-profiles", action="store_true")
    a = ap.parse_args()
    fr = [int(v) for v in a.frames.split(",")]
    mk = fd.Mask(a.mask) if a.mask else None
    F = fd.Source(a.video).get_frames(fr)
    rows, summ = [], []
    for n in fr:
        Y = fd.luma(F[n]).astype(np.float32)
        keep = mk.keep(n) if mk else np.ones(Y.shape, bool)
        T = tiles(Y, keep)
        s = np.array([t[2] for t in T])
        hi = np.percentile(s, 90)
        tex = [t for t in T if t[3] >= 8]
        lo = np.percentile([t[2] for t in tex], 30) if tex else -1
        res = {}
        for role, sel, hl in (("subject", [t for t in T if t[2] >= hi], 12), ("background", [t for t in tex if t[2] <= lo], 28)):
            reg = np.zeros(Y.shape, np.float32)
            for (x, y, _, _) in sel:
                reg[y:y + 40, x:x + 40] = 1
            got = []
            for (x, y, ang) in edge_points(Y, reg, keep):
                w, c, _ = fd.edge_spread(Y, x, y, ang, hl)
                if math.isnan(w) or c < 20:
                    continue
                ok, ws, wn = stable(Y, x, y, ang, hl, w)
                if a.all_profiles or ok:
                    got.append((c, x, y, ang, w, ws, wn))
            got.sort(reverse=True)
            res[role] = got[:a.k]
            for j, (c, x, y, ang, w, ws, wn) in enumerate(got[:a.k]):
                rows.append({"frame": n, "edge": "%s%d" % (role[0], j + 1), "role": role, "x": x, "y": y,
                             "angle": round(ang, 1), "half_len": hl, "esw_px": round(w, 2), "contrast": round(c, 1),
                             "w_short": round(ws, 2), "w_narrow": round(wn, 2)})
        sb = [t for t in T if t[2] >= hi]
        bb = [t for t in tex if t[2] <= lo]
        summ.append({"frame": n,
                     "subject_esw_med": round(float(np.median([g[4] for g in res["subject"]])), 2) if res["subject"] else "",
                     "background_esw_med": round(float(np.median([g[4] for g in res["background"]])), 2) if res["background"] else "",
                     "lapvar_subject": round(float(np.mean([t[2] for t in sb])), 2),
                     "lapvar_background": round(float(np.mean([t[2] for t in bb])), 2) if bb else "",
                     "lapvar_diff": round(float(np.mean([t[2] for t in sb]) - np.mean([t[2] for t in bb])), 2) if bb else "",
                     "subject_tiles_cy": round(float(np.mean([t[1] + 20 for t in sb])), 0)})
    with open(a.out, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0])); w.writeheader(); w.writerows(rows)
    if a.summary:
        with open(a.summary, "w", newline="") as f:
            w = csv.DictWriter(f, fieldnames=list(summ[0])); w.writeheader(); w.writerows(summ)
    for s_ in summ:
        print(s_)


if __name__ == "__main__":
    main()
