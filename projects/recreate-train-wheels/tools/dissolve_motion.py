#!/usr/bin/env python3
"""dissolve_motion.py EXTRACT FIRST LAST [FIRST LAST ...]: does each shot keep moving inside a dissolve?

General measuring code. For blended frames n = first..last of a dissolve, fit
F(n) = a*A + b*B by least squares on gray 270x480 (caption band rows removed) with two models:
  frozen: A = F(first-1), B = F(last+1)                       (both shots hold still, as in clyde 3.4)
  moving: A = F(first-1) warped forward by k times its own flow (F(first-2)->F(first-1)), k = n-first+1;
          B = F(last+1) warped backward by j times its flow (F(last+1)->F(last+2)), j = last+1-n
Prints the residual RMS of each model as a share of RMS(A-B). If the moving model fits clearly better,
the shots keep moving through the blend. Also prints alpha = a/(a+b) of the moving model.
"""
import os, sys
import numpy as np, cv2


def flow(a, b):
    return cv2.calcOpticalFlowFarneback(a, b, None, 0.5, 4, 21, 3, 5, 1.2, 0)


def shift(img, fl, k):
    h, w = img.shape
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    # backward warp: out(x) = img(x - k*f)
    return cv2.remap(img.astype(np.float32), xx - k * fl[..., 0], yy - k * fl[..., 1], cv2.INTER_LINEAR,
                     borderMode=cv2.BORDER_REPLICATE)


def main(argv):
    G = np.load(os.path.join(argv[0], "g270.npy"), mmap_mode="r")
    keep = np.ones(G.shape[1:], bool)
    keep[int(850 * 480 / 1280):int(940 * 480 / 1280) + 1] = False
    keep[:10], keep[-10:], keep[:, :10], keep[:, -10:] = False, False, False, False
    pairs = [(int(argv[i]), int(argv[i + 1])) for i in range(1, len(argv), 2)]
    for f0, f1 in pairs:
        A0, B0 = np.asarray(G[f0 - 1]), np.asarray(G[f1 + 1])
        fa = flow(np.asarray(G[f0 - 2]), A0)          # outgoing motion per frame
        fb = flow(B0, np.asarray(G[f1 + 2]))          # incoming motion per frame
        rms_ab = float(np.sqrt(((A0.astype(np.float32) - B0) ** 2)[keep].mean()))
        out = []
        for n in range(f0, f1 + 1):
            F = np.asarray(G[n], np.float32)[keep]
            res = {}
            for name, A, B in (("frozen", A0.astype(np.float32), B0.astype(np.float32)),
                               ("moving", shift(A0, fa, n - f0 + 1), shift(B0, fb, -(f1 + 1 - n)))):
                X = np.stack([A[keep], B[keep]], 1)
                coef, *_ = np.linalg.lstsq(X, F, rcond=None)
                r = F - X @ coef
                res[name] = (float(np.sqrt((r ** 2).mean())) / rms_ab, float(coef[0] / max(1e-6, coef.sum())))
            out.append((n, res["frozen"][0], res["moving"][0], res["moving"][1]))
        fz, mv = np.mean([o[1] for o in out]), np.mean([o[2] for o in out])
        print("dissolve %d-%d out_flow %.2f px/f(270) in_flow %.2f | residual frozen %.3f moving %.3f | alpha_moving %s" % (
            f0, f1, float(np.median(np.hypot(fa[..., 0], fa[..., 1]))), float(np.median(np.hypot(fb[..., 0], fb[..., 1]))),
            fz, mv, " ".join("%.2f" % o[3] for o in out)))


if __name__ == "__main__":
    main(sys.argv[1:])
