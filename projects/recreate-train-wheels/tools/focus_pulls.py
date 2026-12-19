#!/usr/bin/env python3
"""focus_pulls.py EXTRACT SHOTS.csv OUT.csv [--win 24] [--maxmag 4] [--min 0.35]

General measuring code. Looks for rack focus inside shots: per frame, the log10 Laplacian variance of
the g270 gray frame in a 3x3 grid of cells (caption band rows dropped). A pull shows as one cell
getting sharper while another gets softer over 6-45 frames while the camera is slow. For every
window of --win frames inside a shot with median flow mag <= --maxmag px/f (frames.csv), it takes
the cell pair with the largest opposite change d = (gain of cell A) and (loss of cell B), both
>= --min log10. Runs of flagged windows are merged into candidates.
OUT: cand,shot,start,end,sharpen_cell,soften_cell,gain,loss,mag_med  (cells r0c0..r2c2, r = row
from the top). Candidates are [I] until viewed."""
import argparse, csv, os
import numpy as np, cv2


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("extract"); ap.add_argument("shots"); ap.add_argument("out")
    ap.add_argument("--win", type=int, default=24); ap.add_argument("--maxmag", type=float, default=4.0)
    ap.add_argument("--min", type=float, default=0.35)
    a = ap.parse_args()
    G = np.load(os.path.join(a.extract, "g270.npy"), mmap_mode="r")
    N, H, W = G.shape
    mag = np.array([float(r["mag"] or 0) for r in csv.DictReader(open(os.path.join(a.extract, "frames.csv")))])
    rows = [(0, 200), (200, 318), (372, 480)]   # caption band 850-939 at 720 -> rows ~318-352 at 270 wide
    cols = [(0, 90), (90, 180), (180, 270)]
    sh = np.zeros((N, 9), np.float32)
    for n in range(N):
        L = cv2.Laplacian(G[n].astype(np.float32), cv2.CV_32F, ksize=3)
        for i, (y0, y1) in enumerate(rows):
            for j, (x0, x1) in enumerate(cols):
                sh[n, 3 * i + j] = np.log10(L[y0:y1, x0:x1].var() + 1e-6)
    # 5-frame median to drop single-frame blur spikes
    from scipy.ndimage import median_filter
    shm = median_filter(sh, size=(5, 1))
    np.save(os.path.join(os.path.dirname(os.path.abspath(a.out)), "cell_sharp.npy"), sh)
    flags = []
    for r in csv.DictReader(open(a.shots)):
        s0, s1 = int(r["start"]), int(r["end"])
        for t in range(s0 + 3, s1 - a.win - 2):
            m = np.median(mag[t:t + a.win])
            if m > a.maxmag:
                continue
            d = shm[t + a.win] - shm[t]
            gi, li = int(np.argmax(d)), int(np.argmin(d))
            if d[gi] >= a.min and -d[li] >= a.min:
                flags.append((r["shot"], t, t + a.win, gi, li, float(d[gi]), float(-d[li]), float(m)))
    out, cur = [], None
    for f in flags:
        if cur and f[0] == cur[0] and f[1] <= cur[2] and f[3] == cur[3] and f[4] == cur[4]:
            cur = (cur[0], cur[1], f[2], cur[3], cur[4], max(cur[5], f[5]), max(cur[6], f[6]), max(cur[7], f[7]))
        else:
            if cur:
                out.append(cur)
            cur = f
    if cur:
        out.append(cur)
    with open(a.out, "w", newline="") as fo:
        w = csv.writer(fo)
        w.writerow(["cand", "shot", "start", "end", "sharpen_cell", "soften_cell", "gain", "loss", "mag_med"])
        for i, c in enumerate(out):
            w.writerow(["P%02d" % (i + 1), c[0], c[1], c[2], "r%dc%d" % divmod(c[3], 3), "r%dc%d" % divmod(c[4], 3),
                        round(c[5], 2), round(c[6], 2), round(c[7], 2)])
    print("flagged windows", len(flags), "candidates", len(out))
    for c in out:
        print(c[0], c[1], c[2], divmod(c[3], 3), divmod(c[4], 3), round(c[5], 2), round(c[6], 2), round(c[7], 2))


if __name__ == "__main__":
    main()
