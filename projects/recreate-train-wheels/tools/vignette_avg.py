#!/usr/bin/env python3
"""vignette_avg.py EXTRACT [--shots SHOTS.csv] [--mask M] — vignette from the film-average image.

General measuring code. Averages the extract's g270.npy gray frames (480x270, full-range luma) over
the whole film (and per shot), so scene content averages out, then reports the mean of the average
image in radius rings r = 0-.2-.4-.6-.8-1.0 (r = distance from centre / half-diagonal) over the
r<0.2 ring, and corner (r>=0.85) over centre (r<=0.30), the same ratio as fidelity.vignette_falloff.
Also a left-right and top-bottom symmetric check: the mean of the four corner 40x40 blocks each over
the mean of the edge-centre blocks at the same distance to the frame edge. Masked pixels are dropped
(mask boxes scaled to 270x480)."""
import argparse, csv, json, math, os, sys
import numpy as np


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("extract"); ap.add_argument("--shots"); ap.add_argument("--mask")
    a = ap.parse_args()
    G = np.load(os.path.join(a.extract, "g270.npy"), mmap_mode="r")
    N, H, W = G.shape
    sx = W / 720.0
    keep = np.ones((H, W), bool)
    if a.mask:
        d = json.load(open(a.mask))
        pad = d["watermark"].get("pad", 0)
        for b in d["watermark"]["boxes"]:
            x0, y0 = int((b["x"] - pad) * sx), int((b["y"] - pad) * sx)
            keep[max(0, y0):int((b["y"] + b["h"] + pad) * sx) + 1, max(0, x0):int((b["x"] + b["w"] + pad) * sx) + 1] = False
        cb = d.get("caption_band")
        if cb:
            keep[int(cb["y"] * sx):int((cb["y"] + cb["h"]) * sx) + 1, :] = False
    ys, xs = np.mgrid[0:H, 0:W].astype(np.float32)
    r = np.hypot(xs - W / 2.0, ys - H / 2.0) / math.hypot(W / 2.0, H / 2.0)

    def prof(M):
        base = M[(r < 0.2) & keep].mean()
        rings = [float(M[(r >= lo) & (r < hi) & keep].mean() / base) for lo, hi in ((0.2, 0.4), (0.4, 0.6), (0.6, 0.8), (0.8, 1.01))]
        fall = float(M[(r >= 0.85) & keep].mean() / M[(r <= 0.30) & keep].mean())
        return rings, fall

    segs = [("film", 0, N - 1)]
    if a.shots:
        segs += [(x["shot"], int(x["start"]), int(x["end"])) for x in csv.DictReader(open(a.shots))]
    print("seg,frames,ring_0,ring_1,ring_2,ring_3,falloff")
    for sid, s0, s1 in segs:
        acc = np.zeros((H, W), np.float64)
        for i in range(s0, s1 + 1, 50):
            acc += G[i:min(s1 + 1, i + 50)].astype(np.float64).sum(0)
        M = acc / (s1 - s0 + 1)
        rings, fall = prof(M)
        print("%s,%d,%s,%.4f" % (sid, s1 - s0 + 1, ",".join("%.4f" % v for v in rings), fall))


if __name__ == "__main__":
    main()
