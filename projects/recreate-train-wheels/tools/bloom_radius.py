#!/usr/bin/env python3
"""bloom_radius.py VIDEO OUT.csv --frames a,b,c [--mask M]

General measuring code. Glow around the brightest source in a frame: the peak is the max of the
sigma-3 blurred limited-range Y on kept pixels; the radial profile is the median Y in 2 px rings
out to 200 px; background = median Y in the 160-200 px ring. Reported: peak_y, bg_y, r50 and r20
(radius in px at 720 where Y - bg falls to 50 % and 20 % of peak - bg), core (radius where Y falls
below peak - 5), and the halo tail ratio r20 / r50 (a hard-edged lamp has a ratio near 1; a bloom
or haze glow has a long tail, ratio >= 2)."""
import argparse, csv, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cv2
import fidelity as fd


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("video"); ap.add_argument("out"); ap.add_argument("--frames", required=True); ap.add_argument("--mask")
    a = ap.parse_args()
    fr = [int(v) for v in a.frames.split(",")]
    mk = fd.Mask(a.mask) if a.mask else None
    F = fd.Source(a.video).get_frames(fr)
    out = []
    for n in fr:
        Yl = fd.ylim(fd.luma(F[n]))
        keep = mk.keep(n) if mk else np.ones(Yl.shape, bool)
        b = cv2.GaussianBlur(Yl, (0, 0), 3)
        b[~keep] = 0
        y, x = np.unravel_index(int(np.argmax(b)), b.shape)
        ys, xs = np.mgrid[0:Yl.shape[0], 0:Yl.shape[1]]
        d = np.hypot(xs - x, ys - y)
        prof = []
        for r0 in range(0, 200, 2):
            m = (d >= r0) & (d < r0 + 2) & keep
            prof.append(float(np.median(Yl[m])) if m.any() else np.nan)
        prof = np.array(prof)
        bg = float(np.nanmedian(prof[80:]))
        pk = float(np.nanmax(prof[:3]))
        ex = (prof - bg) / max(1e-6, pk - bg)

        def first_below(v):
            i = np.nonzero(ex < v)[0]
            return float(2 * i[0]) if len(i) else float("nan")
        core = np.nonzero(prof < pk - 5)[0]
        r50, r20 = first_below(0.5), first_below(0.2)
        out.append({"frame": n, "x": int(x), "y": int(y), "peak_y": round(pk, 1), "bg_y": round(bg, 1),
                    "core": float(2 * core[0]) if len(core) else "", "r50": r50, "r20": r20,
                    "tail": round(r20 / r50, 2) if r50 and r50 == r50 and r50 > 0 else ""})
        print(out[-1])
    with open(a.out, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(out[0])); w.writeheader(); w.writerows(out)


if __name__ == "__main__":
    main()
