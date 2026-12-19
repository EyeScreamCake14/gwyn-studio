#!/usr/bin/env python3
"""blur_survey.py VIDEO EXTRACT OUT.csv [--mask M] [--step 3] [--minflow 4] [--box "x y w h"] [--frames a,b,...]

General measuring code. For frames whose median camera flow |(dx, dy)| (fidelity.py extract) is at
least --minflow px/frame at 720 wide, measure the blur length with the autocorrelation estimator
(fidelity.blur_len_acf, the one blurcal validated) ALONG the flow direction and ACROSS it (+90 deg),
on kept pixels (watermark boxes and caption band removed). Defocus blurs both ways; motion blur
only along the motion. shutter = L_along / flow_along (fraction of the frame interval).
Columns: n, dx, dy, flow, angle_deg, L_along, L_across, excess (= L_along - L_across), shutter,
shutter_excess (= excess / flow).
"""
import argparse, csv, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import fidelity as fd


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("video"); ap.add_argument("extract"); ap.add_argument("out")
    ap.add_argument("--mask"); ap.add_argument("--step", type=int, default=3)
    ap.add_argument("--minflow", type=float, default=4.0); ap.add_argument("--box")
    ap.add_argument("--frames")
    a = ap.parse_args()
    rows = fd.read_frames_csv(os.path.join(a.extract, "frames.csv"))
    mk = fd.Mask(a.mask) if a.mask else None
    if a.frames:
        want = [int(v) for v in a.frames.split(",")]
    else:
        want = [r["n"] for r in rows if r.get("dx") is not None and r["n"] % a.step == 0
                and math.hypot(r["dx"], r["dy"]) >= a.minflow]
    box = fd._box(a.box) if a.box else None
    src = fd.Source(a.video)
    F = src.get_frames(want)
    out = []
    for n in want:
        r = rows[n]
        ang = math.degrees(math.atan2(r["dy"], r["dx"]))
        Y = fd.luma(F[n])
        k = mk.keep(n) if mk else None
        La = fd.blur_len_acf(Y, ang, box, k)
        Lc = fd.blur_len_acf(Y, ang + 90, box, k)
        fl = math.hypot(r["dx"], r["dy"])
        out.append({"n": n, "dx": round(r["dx"], 2), "dy": round(r["dy"], 2), "flow": round(fl, 2), "angle_deg": round(ang, 1),
                    "L_along": round(La, 2), "L_across": round(Lc, 2), "excess": round(La - Lc, 2),
                    "shutter": round(La / fl, 3), "shutter_excess": round((La - Lc) / fl, 3)})
    with open(a.out, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(out[0]))
        w.writeheader()
        w.writerows(out)
    print("blur_survey:", len(out), "frames")


if __name__ == "__main__":
    main()
