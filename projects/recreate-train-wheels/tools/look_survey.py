#!/usr/bin/env python3
"""look_survey.py — per-shot look and grade numbers (general measuring code, names no film).

  look_survey.py grade VIDEO OUT.csv --shots SHOTS.csv [--mask M] [--tables EXTRACT]
                 [--patches OUT_PATCHES.csv] [--frames-per-shot 3]
  look_survey.py grade VIDEO OUT.csv --frames a,b,c [--label NAME]   (no shots file: one row per frame)

VIDEO is an MP4 or a folder of NNNN.jpg/png (fidelity.Source). Pixels in the watermark boxes and the
caption band are dropped when --mask is given.
Per shot (or frame) it writes:
  yavg, satavg, huemed      means over the shot's frames from EXTRACT/frames.csv (masked columns) if
                            --tables is given, else measured on the sampled frames (same formulas);
  y_p01, y_p50, y_p99, y_max   limited-range Y percentiles on the sampled frames (black/white levels);
  l_std                    std of CIE L* (contrast);
  lab_l, lab_a, lab_b      mean CIE Lab of kept pixels (sampled frames, half resolution);
  thumb_l, thumb_a, thumb_b  shot mean of the 36x64 thumbnail Lab (frames.csv lab_*; --tables only;
                           this is what fidelity compare's thumb_de uses);
  sh_a, sh_b, hi_a, hi_b   mean a*, b* of the darkest 10 % and brightest 10 % pixels (split tone);
  chroma_med               median CIE C*ab;
  glow                     % of kept pixels with limited Y > 235;
  falloff                  fidelity.vignette_falloff at the mid frame;
  ring_0..ring_4           mean limited Y in radius rings r = 0-.2-.4-.6-.8-1.0 over the r<0.2 ring,
                           averaged over the sampled frames (vignette curve);
  noise                    fidelity.noise_std in the flattest 48x48 patch of the mid frame
                           (lowest std of the sigma-3 blurred luma; mean Y 40-200); patch box written
                           to --patches as shot,frame,x,y,w,h (compare input for grain);
  pal1..pal6               PIL quantize(6) palette of the mid frame as hex:share.
"""
import argparse, csv, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cv2
import fidelity as fd

FH, FW = 1280, 720
YS, XS = np.mgrid[0:FH, 0:FW].astype(np.float32)
RR = np.hypot(XS - FW / 2.0, YS - FH / 2.0) / math.hypot(FW / 2.0, FH / 2.0)


def flat_patch(Yf, keep, s=48):
    b = cv2.GaussianBlur(Yf, (0, 0), 3)
    best = None
    for y in range(24, FH - s - 24, 16):
        for x in range(24, FW - s - 24, 16):
            if keep[y:y + s, x:x + s].mean() < 1:
                continue
            m = Yf[y:y + s, x:x + s].mean()
            if not 40 <= m <= 200:
                continue
            v = b[y:y + s, x:x + s].std()
            if best is None or v < best[0]:
                best = (v, x, y)
    return best


def frame_stats(F, keep):
    Yf = fd.luma(F)
    Yl = fd.ylim(Yf)
    k = keep
    lab = fd.rgb2lab(F[::2, ::2]).reshape(-1, 3)
    kk = k[::2, ::2].reshape(-1)
    lab = lab[kk]
    L = lab[:, 0]
    lo, hi = np.percentile(L, 10), np.percentile(L, 90)
    sat, hue = fd.sat_hue(F)
    rings = []
    base = Yl[(RR < 0.2) & k].mean()
    for a, b in ((0.2, 0.4), (0.4, 0.6), (0.6, 0.8), (0.8, 1.01)):
        m = (RR >= a) & (RR < b) & k
        rings.append(Yl[m].mean() / base if m.any() else float("nan"))
    hk = hue[k]
    ang = np.radians(hk)
    return {"yavg": float(Yl[k].mean()), "satavg": float(sat[k].mean()),
            "huemed": float((math.degrees(math.atan2(np.sin(ang).mean(), np.cos(ang).mean())) + 360) % 360),
            "y_p01": float(np.percentile(Yl[k], 1)), "y_p50": float(np.percentile(Yl[k], 50)),
            "y_p99": float(np.percentile(Yl[k], 99)), "y_max": float(Yl[k].max()),
            "l_std": float(L.std()), "lab_l": float(L.mean()), "lab_a": float(lab[:, 1].mean()), "lab_b": float(lab[:, 2].mean()),
            "sh_a": float(lab[L <= lo, 1].mean()), "sh_b": float(lab[L <= lo, 2].mean()),
            "hi_a": float(lab[L >= hi, 1].mean()), "hi_b": float(lab[L >= hi, 2].mean()),
            "chroma_med": float(np.median(np.hypot(lab[:, 1], lab[:, 2]))),
            "glow": float(100.0 * (Yl[k] > 235).mean()),
            "ring": rings}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("mode", choices=["grade"]); ap.add_argument("video"); ap.add_argument("out")
    ap.add_argument("--shots"); ap.add_argument("--frames"); ap.add_argument("--label", default="f")
    ap.add_argument("--mask"); ap.add_argument("--tables"); ap.add_argument("--patches")
    ap.add_argument("--frames-per-shot", type=int, default=3)
    a = ap.parse_args()
    mk = fd.Mask(a.mask) if a.mask else None
    if a.shots:
        shots = [(r["shot"], int(r["start"]), int(r["end"]), int(r.get("mid") or (int(r["start"]) + int(r["end"])) // 2))
                 for r in csv.DictReader(open(a.shots))]
    else:
        shots = [("%s%d" % (a.label, int(v)), int(v), int(v), int(v)) for v in a.frames.split(",")]
    samp = {}
    for sid, s0, s1, mid in shots:
        k = a.frames_per_shot
        pts = sorted(set([mid] + [int(round(s0 + (s1 - s0) * (i + 1) / (k + 1))) for i in range(k - 1)])) if s1 > s0 else [mid]
        samp[sid] = pts
    allf = sorted(set(n for v in samp.values() for n in v))
    src = fd.Source(a.video)
    F = src.get_frames(allf)
    tab = None
    if a.tables:
        rr = fd.read_frames_csv(os.path.join(a.tables, "frames.csv"))
        tab = {k: np.array([float(x[k]) if x[k] is not None else np.nan for x in rr]) for k in ("n", "yavg", "satavg", "huemed", "glow", "lab_l", "lab_a", "lab_b")}
    rows, prows = [], []
    for sid, s0, s1, mid in shots:
        st = []
        for n in samp[sid]:
            keep = mk.keep(n) if mk else np.ones((FH, FW), bool)
            st.append(frame_stats(F[n], keep))
        keep = mk.keep(mid) if mk else np.ones((FH, FW), bool)
        Fm = F[mid]
        r = {"shot": sid, "start": s0, "end": s1, "mid": mid, "sampled": " ".join(map(str, samp[sid]))}
        for key in ("yavg", "satavg", "y_p01", "y_p50", "y_p99", "y_max", "l_std", "lab_l", "lab_a", "lab_b",
                    "sh_a", "sh_b", "hi_a", "hi_b", "chroma_med", "glow"):
            r[key] = round(float(np.mean([x[key] for x in st])), 3)
        ang = np.radians([x["huemed"] for x in st])
        r["huemed"] = round((math.degrees(math.atan2(np.sin(ang).mean(), np.cos(ang).mean())) + 360) % 360, 1)
        r["src_yavg"] = r["src_satavg"] = "frames"
        if tab is not None:
            sel = [i for i in range(s0, s1 + 1) if i < len(tab["n"])]
            r["yavg"] = round(float(np.mean(tab["yavg"][sel])), 3)
            r["satavg"] = round(float(np.mean(tab["satavg"][sel])), 3)
            ang = np.radians(tab["huemed"][sel])
            r["huemed"] = round((math.degrees(math.atan2(np.sin(ang).mean(), np.cos(ang).mean())) + 360) % 360, 1)
            r["glow"] = round(float(np.mean(tab["glow"][sel])), 3)
            for k in ("lab_l", "lab_a", "lab_b"):
                r["thumb_" + k[-1]] = round(float(np.nanmean(tab[k][sel])), 3)
            r["src_yavg"] = r["src_satavg"] = "tables(all frames)"
        r["falloff"] = round(fd.vignette_falloff(fd.ylim(fd.luma(Fm)), keep), 4)
        rg = np.nanmean(np.array([x["ring"] for x in st]), axis=0)
        for i, v in enumerate(rg):
            r["ring_%d" % i] = round(float(v), 4)
        fp = flat_patch(fd.luma(Fm).astype(np.float32), keep)
        if fp:
            _, x, y = fp
            r["noise"] = round(fd.noise_std(fd.luma(Fm), (x, y, 48, 48)), 3)
            r["patch"] = "%d %d 48 48" % (x, y)
            prows.append({"shot": sid, "frame": mid, "x": x, "y": y, "w": 48, "h": 48})
        else:
            r["noise"] = ""; r["patch"] = ""
        pal = fd.palette6(Fm, keep)
        for i in range(6):
            r["pal%d" % (i + 1)] = ("%s:%.3f" % (fd.rgb2hex(pal[i][0]), pal[i][1])) if i < len(pal) else ""
        rows.append(r)
        print(sid, r["yavg"], r["satavg"], r["huemed"], r["lab_a"], r["lab_b"], r["falloff"], r["noise"], r["pal1"])
    with open(a.out, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0])); w.writeheader(); w.writerows(rows)
    if a.patches and prows:
        with open(a.patches, "w", newline="") as f:
            w = csv.DictWriter(f, fieldnames=list(prows[0])); w.writeheader(); w.writerows(prows)


if __name__ == "__main__":
    main()
