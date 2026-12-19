#!/usr/bin/env python3
"""Rank caption fonts by glyph-mask IoU against measured caption fill masks.

Usage:
  fontmatch.py --tables EXTRACT_DIR --texts CARD_TEXTS --fonts F1 [F2 ...] --out OUT.json
               [--cards C002,C011,...] [--min-letters 6] [--max-cards 40] [--erode 0,1,2]

EXTRACT_DIR   a `fidelity.py extract` folder (cards.csv + card_masks.npz).
CARD_TEXTS    private file, one card per line: `C012|text` (the words stay private;
              this tool prints and writes no words, only card IDs and numbers).
F1 ...        font files PIL can open (ttf, otf, woff).

For every font and card: the text is rendered white-on-black at 4x and area-downsampled
(antialiasing like a renderer), the size is searched around the size that matches the
measured fill width (0.90-1.10 in 1 % steps), the rendered mask is optionally eroded by
e px (a stroke centred on the outline eats into the fill), and the score is fidelity.py's
centroid-aligned IoU (both masks grown 1 px), the same number `compare` grades as glyph_iou.

Output JSON: per font {mean_iou, median_iou, p10_iou, erode, size_px_median, size_px_iqr,
cap_height_px, x_height_px, ascent_px, cards}, ranked by mean_iou; per card IoUs for the best font.
"""
import argparse
import csv
import json
import os
import sys

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fidelity  # noqa: E402

SS = 4


def render(font_path, size, text):
    f = ImageFont.truetype(font_path, size * SS)
    x0, y0, x1, y1 = f.getbbox(text)
    W, H = x1 - x0 + 8 * SS, y1 - y0 + 8 * SS
    im = Image.new("L", (W, H), 0)
    ImageDraw.Draw(im).text((4 * SS - x0, 4 * SS - y0), text, fill=255, font=f)
    a = np.asarray(im, np.float32)
    h, w = a.shape[0] // SS, a.shape[1] // SS
    a = a[: h * SS, : w * SS].reshape(h, SS, w, SS).mean((1, 3))
    return a >= 127.5


def bbox(m):
    ys, xs = np.nonzero(m)
    return xs.min(), ys.min(), xs.max(), ys.max()


def place(m, shape):
    out = np.zeros(shape, bool)
    h, w = min(m.shape[0], shape[0]), min(m.shape[1], shape[1])
    out[:h, :w] = m[:h, :w]
    return out


def metrics_px(font_path, size):
    f = ImageFont.truetype(font_path, size * SS)
    ch = f.getbbox("H")
    xh = f.getbbox("x")
    asc, desc = f.getmetrics()
    return (ch[3] - ch[1]) / SS, (xh[3] - xh[1]) / SS, asc / SS


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--tables", required=True)
    ap.add_argument("--texts", required=True)
    ap.add_argument("--fonts", nargs="+", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--cards", default="")
    ap.add_argument("--min-letters", type=int, default=6)
    ap.add_argument("--max-cards", type=int, default=40)
    ap.add_argument("--erode", default="0,1,2")
    a = ap.parse_args()

    npz = np.load(os.path.join(a.tables, "card_masks.npz"))
    cards = {r["card"]: r for r in csv.DictReader(open(os.path.join(a.tables, "cards.csv")))}
    texts = {}
    for line in open(a.texts):
        if "|" in line:
            k, t = line.rstrip("\n").split("|", 1)
            texts[k.strip()] = t.strip()
    ids = [c for c in a.cards.split(",") if c] or [k for k, t in texts.items()
                                                   if k in cards and sum(ch.isalpha() for ch in t) >= a.min_letters]
    if len(ids) > a.max_cards:
        ids = [ids[i] for i in np.linspace(0, len(ids) - 1, a.max_cards).round().astype(int)]
    meas = {}
    for c in ids:
        m = fidelity.card_mask(npz, c)
        x0, y0, x1, y1 = bbox(m)
        meas[c] = (m[max(0, y0 - 12): y1 + 13, max(0, x0 - 12): x1 + 13], x1 - x0 + 1)
    erodes = [int(e) for e in a.erode.split(",")]
    k3 = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
    res = []
    for fp in a.fonts:
        per = {}
        for e in erodes:
            sc, sz = [], []
            for c in ids:
                M, mw = meas[c]
                r0 = render(fp, 40, texts[c])
                bx = bbox(r0)
                rw = bx[2] - bx[0] + 1
                base = 40 * (mw + 2 * e) / rw
                best = (-1, None)
                for f in np.arange(0.90, 1.101, 0.01):
                    s = round(base * f * 4) / 4
                    r = render(fp, s, texts[c])
                    if e:
                        r = cv2.erode(r.astype(np.uint8), k3, iterations=e) > 0
                    if not r.any():
                        continue
                    shp = (max(M.shape[0], r.shape[0]) + 4, max(M.shape[1], r.shape[1]) + 4)
                    iou = fidelity.centroid_align_iou(place(M, shp), place(r, shp))
                    if iou > best[0]:
                        best = (iou, s)
                sc.append(best[0])
                sz.append(best[1])
            per[e] = (float(np.mean(sc)), sc, sz)
        e_best = max(per, key=lambda k: per[k][0])
        mean, sc, sz = per[e_best]
        szm = float(np.median(sz))
        chp, xhp, ascp = metrics_px(fp, szm)
        res.append({"font": os.path.basename(fp), "mean_iou": round(mean, 4), "median_iou": round(float(np.median(sc)), 4),
                    "p10_iou": round(float(np.percentile(sc, 10)), 4), "erode_px": e_best,
                    "mean_iou_by_erode": {str(k): round(v[0], 4) for k, v in per.items()},
                    "size_px_median": round(szm, 2), "size_px_iqr": [round(float(np.percentile(sz, 25)), 2), round(float(np.percentile(sz, 75)), 2)],
                    "cap_height_px": round(chp, 2), "x_height_px": round(xhp, 2), "ascent_px": round(ascp, 2),
                    "per_card": {c: [round(v, 4), s] for c, v, s in zip(ids, sc, sz)}})
        print(f"{os.path.basename(fp):40s} mean {mean:.4f} med {np.median(sc):.4f} p10 {np.percentile(sc, 10):.4f} "
              f"erode {e_best} size {szm:.2f} cap {chp:.2f}", flush=True)
    res.sort(key=lambda r: -r["mean_iou"])
    for r in res[1:]:
        r.pop("per_card")
    json.dump({"cards": ids, "n_cards": len(ids), "ranking": res}, open(a.out, "w"), indent=1)
    print("best", res[0]["font"], res[0]["mean_iou"], "cards", len(ids))


if __name__ == "__main__":
    main()
