#!/usr/bin/env python3
"""light_probe.py VIDEO OUT.csv --frames a,b,c [--mask M] [--sheet OUT.png] []

General measuring code. Uses round matte white discs (cartoon heads, plates, any near-white round
shape) as light probes, the way a grey ball is used on set.
  1. candidate discs: cv2.HoughCircles (gradient method, dp 1.5, radius 28-160 px at 720x1280) on
     the sigma-2 blurred luma; a circle is kept when >= 60 % of its interior (r*0.85) is near-white
     (CIE L* >= 55, C*ab <= 25) and kept by the mask, and its rim ring (0.95-1.10 r) is darker
     than the interior by >= 20 L* in median (an inked outline or a dark surround); overlapping
     circles keep the best-scored. circ = the near-white share of the interior.
  2. inside each disc (eroded 4 px; dark ink features below the disc's 15th percentile L* dropped)
     a plane L* = a + gx*x + gy*y is fitted. The light comes from the side where L* rises:
     key_deg = atan2(-gy, gx) in screen degrees (0 = from the right, 90 = from above, 180 = from
     the left, -90 = from below). grad = |g| * radius (L* change from centre to rim).
  3. lit_box / shadow_box: 10x10 boxes near 0.6 radius on the bright and the dark side along the
     gradient, moved (0.3-0.75 r along, up to 0.35 r across) until >= 85 % of the box is non-ink
     disc pixels (a disc with no such box is skipped); key_fill = mean limited-range Y in lit_box / in shadow_box (fidelity lighting input).
     kf_plane = the same ratio from a line fit of limited Y along the gradient over the disc's
     non-ink pixels, at +/-0.6 r (robust to eyes and mouth landing in a box).
  4. warm_cool: mean b* on the lit half minus mean b* on the shadow half (+ = warm key, cool fill).
OUT: frame,disc,cx,cy,r,circ,key_deg,grad,key_fill,kf_plane,lit_box,shadow_box,warm_cool,a_lit,b_lit,a_sh,b_sh
"""
import argparse, csv, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cv2
import fidelity as fd


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("video"); ap.add_argument("out"); ap.add_argument("--frames", required=True)
    ap.add_argument("--mask"); ap.add_argument("--sheet"); ap.add_argument("--minarea", type=int, default=1500)
    a = ap.parse_args()
    fr = [int(v) for v in a.frames.split(",")]
    mk = fd.Mask(a.mask) if a.mask else None
    F = fd.Source(a.video).get_frames(fr)
    out, tiles = [], []
    for n in fr:
        rgb = F[n]
        lab = fd.rgb2lab(rgb)
        L, A, B = lab[..., 0], lab[..., 1], lab[..., 2]
        C = np.hypot(A, B)
        keep = mk.keep(n) if mk else np.ones(L.shape, bool)
        g = cv2.GaussianBlur(fd.luma(rgb).astype(np.uint8), (0, 0), 2)
        hc = cv2.HoughCircles(g, cv2.HOUGH_GRADIENT, dp=1.5, minDist=40, param1=90, param2=40, minRadius=28, maxRadius=160)
        Yl = fd.ylim(fd.luma(rgb))
        vis = rgb.copy()
        k = 0
        HH, WW = L.shape
        yy, xx = np.mgrid[0:HH, 0:WW]
        white = (L >= 55) & (C <= 25) & keep
        cand = []
        for (cx, cy, r) in (hc[0] if hc is not None else []):
            x0, x1, y0, y1 = int(max(0, cx - 1.2 * r)), int(min(WW, cx + 1.2 * r)), int(max(0, cy - 1.2 * r)), int(min(HH, cy + 1.2 * r))
            dd = np.hypot(xx[y0:y1, x0:x1] - cx, yy[y0:y1, x0:x1] - cy)
            inn = dd <= 0.85 * r
            ring = (dd >= 0.95 * r) & (dd <= 1.10 * r)
            if inn.sum() < 200 or ring.sum() < 50:
                continue
            ws = float(white[y0:y1, x0:x1][inn].mean())
            dl = float(np.median(L[y0:y1, x0:x1][inn]) - np.median(L[y0:y1, x0:x1][ring]))
            if ws >= 0.60 and dl >= 20:
                cand.append((ws + dl / 100.0, cx, cy, r, ws))
        cand.sort(reverse=True)
        chosen = []
        for sc, cx, cy, r, ws in cand:
            if all(math.hypot(cx - c2[1], cy - c2[2]) > 0.8 * (r + c2[3]) for c2 in chosen):
                chosen.append((sc, cx, cy, r, ws))
        for sc, cx, cy, r, ws in chosen:
            circ = ws
            d = ((np.hypot(xx - cx, yy - cy) <= 0.85 * r) & white).astype(np.uint8)
            d = cv2.erode(d, np.ones((5, 5), np.uint8)).astype(bool)
            if d.sum() < 200:
                continue
            ys, xs = np.nonzero(d)
            l = L[ys, xs]
            ok = l >= np.percentile(l, 15)
            ys, xs, l = ys[ok], xs[ok], l[ok]
            M = np.c_[np.ones(len(xs)), xs - cx, ys - cy]
            coef, *_ = np.linalg.lstsq(M, l, rcond=None)
            gx, gy = coef[1], coef[2]
            key = math.degrees(math.atan2(-gy, gx))
            grad = math.hypot(gx, gy) * r
            nrm = max(1e-9, math.hypot(gx, gy)); ux, uy = gx / nrm, gy / nrm
            okm = np.zeros(L.shape, bool)
            okm[ys, xs] = True

            def place(sign):
                for t in (0.6, 0.5, 0.7, 0.4, 0.75, 0.3):
                    for lat in (0.0, 0.2, -0.2, 0.35, -0.35):
                        bx = int(cx + sign * t * r * ux - lat * r * uy) - 5
                        by = int(cy + sign * t * r * uy + lat * r * ux) - 5
                        if 0 <= bx and 0 <= by and okm[by:by + 10, bx:bx + 10].mean() >= 0.85:
                            return (bx, by, 10, 10)
                return None
            lb, sb = place(1), place(-1)
            if lb is None or sb is None:
                continue
            yl = float(np.median(Yl[lb[1]:lb[1] + 10, lb[0]:lb[0] + 10]))
            ysd = float(np.median(Yl[sb[1]:sb[1] + 10, sb[0]:sb[0] + 10]))
            Mq = np.c_[np.ones(len(xs)), (xs - cx) * ux + (ys - cy) * uy]
            cq, *_ = np.linalg.lstsq(Mq, Yl[ys, xs], rcond=None)
            kfp = (cq[0] + 0.6 * r * cq[1]) / max(1.0, cq[0] - 0.6 * r * cq[1])
            side = (xs - cx) * ux + (ys - cy) * uy
            lit, sh = side > 0, side < 0
            k += 1
            out.append({"frame": n, "disc": k, "cx": round(cx), "cy": round(cy), "r": round(r, 1), "circ": round(circ, 3),
                        "key_deg": round(key, 1), "grad": round(grad, 2), "key_fill": round(yl / max(1.0, ysd), 3), "kf_plane": round(float(kfp), 3),
                        "lit_box": "%d %d 10 10" % lb[:2], "shadow_box": "%d %d 10 10" % sb[:2],
                        "warm_cool": round(float(B[ys[lit], xs[lit]].mean() - B[ys[sh], xs[sh]].mean()), 2),
                        "a_lit": round(float(A[ys[lit], xs[lit]].mean()), 2), "b_lit": round(float(B[ys[lit], xs[lit]].mean()), 2),
                        "a_sh": round(float(A[ys[sh], xs[sh]].mean()), 2), "b_sh": round(float(B[ys[sh], xs[sh]].mean()), 2)})
            cv2.circle(vis, (int(cx), int(cy)), int(r), (0, 255, 0), 3)
            cv2.arrowedLine(vis, (int(cx), int(cy)), (int(cx + r * ux), int(cy + r * uy)), (255, 0, 255), 4, tipLength=0.3)
            cv2.putText(vis, "%d" % k, (int(cx - r), int(cy - r)), cv2.FONT_HERSHEY_SIMPLEX, 1.2, (255, 255, 0), 3)
        t = cv2.resize(vis, (240, 427), interpolation=cv2.INTER_AREA)
        cv2.putText(t, str(n), (4, 20), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255, 255, 0), 2)
        tiles.append(t)
    with open(a.out, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(out[0]) if out else ["frame"]); w.writeheader(); w.writerows(out)
    for r in out:
        print(r["frame"], r["disc"], r["cx"], r["cy"], r["r"], r["circ"], r["key_deg"], r["grad"], r["key_fill"], r["kf_plane"], r["warm_cool"])
    if a.sheet:
        while len(tiles) % 8:
            tiles.append(np.zeros_like(tiles[0]))
        img = np.vstack([np.hstack(tiles[i:i + 8]) for i in range(0, len(tiles), 8)])
        cv2.imwrite(a.sheet, img[:, :, ::-1])


if __name__ == "__main__":
    main()
