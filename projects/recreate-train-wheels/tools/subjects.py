#!/usr/bin/env python3
"""Hero frames, subject boxes, horizon and key lines, phone frames (Step 2.13).

General measuring code: it names no film. Frames are 0-based decoded indices; px at 720x1280.

Subcommands
  hero   SHOTS.csv CAMERA.csv OUT.csv [--step 15] [--h-frames 30] [--m-frames 15]
         Each shot's first, middle and last frame, plus one frame every STEP frames
         (counted from the shot start) that lies inside a camera beat whose move is not
         "static". Shot weight: H if the shot has >= H_FRAMES frames, M if >= M_FRAMES, else L.
  phone  HERO.csv OUT.csv [--max 40]
         first, middle and last frame of each H-weight shot; if that is more than MAX frames,
         keep the longest shots (whole shots, ties by earlier start).
  geom   VIDEO HERO.csv OUT.csv --tables EXTRACT_DIR [--mask data/mask.json]
         [--max-mag 12] [--min-len 140] [--nlines 3]
         Proposes the frame geometry by a fixed rule (see GEOM_RULE) on every hero frame:
         up to NLINES key lines and the horizon row (sky_horizon). Writes frame, mag, lines,
         horizon_y, vp_xy (where the first two lines meet, if within 3 frame widths of the centre)
         and vp = 0 (a viewer sets vp = 1 only where the two lines are parallel in the scene).
         build copies vp = 1 to subjects.csv and leaves it empty otherwise, because
         fidelity.py's composition scorer reads any non-empty vp (even "0") as set.
  sheet  VIDEO FRAMES OUT_PREFIX [--subjects SUBJECTS.csv] [--per 24] [--cols 6] [--width 200]
         [--grid 180] [--geom GEOM.csv]
         Contact sheets (<= 2000 px) with the frame number, a grid every GRID px (at 720) and,
         optionally, the subject boxes (key boxes computed on the frame) and the lines.
         FRAMES is a CSV with a frame column, or a list "a,b,c".
  keytest ORIG REENC SUBJECTS.csv OUT.csv
         For every key row: the largest-component box on ORIG and on REENC (e.g. a CRF 28
         re-encode), their IoU, the largest component's share of the key pixels in the search
         box, the box size and the centroid shift (fraction of the frame). A key "separates cleanly"
         when IoU >= 0.9, share >= 0.6 and the centroid shift <= 0.02.
  comps  VIDEO FRAMES KEYS.json OUT.csv [--mask M] [--top 4] [--min-area 800]
         The largest components of each named colour key (JSON {name: key}) on each frame.
  build  VIDEO PLAN.csv KEYS.json HERO.csv OUT.csv [--geom GEOM.csv] [--mask M]
         [--eids "key=E1 E2;hand=E3;none=E3;geom=E4"]
         Resolves a subject plan into data/subjects.csv (see cmd_build). Every row gets an eids
         column: the --eids IDs for its method, plus the IDs in the plan's (or GEOM's) own eids
         column when it has one.
  check  SUBJECTS.csv HERO.csv
         Every hero frame has at least one row; every row's frame is a hero frame; boxes lie
         inside the frame.
"""
import argparse
import csv
import json
import math
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fidelity as F  # noqa: E402

FW, FH = 720, 1280
GEOM_RULE = ("lines: Canny(60,160) on the 720x1280 luma after a 3x3 Gaussian, masked by the watermark "
             "boxes and caption band; probabilistic Hough (rho 1, theta 0.5 deg, votes 80, min length "
             "MIN_LEN px, gap 6); segments within 4 deg and 12 px of a longer one are merged away; keep "
             "the NLINES longest whose angles differ by >= 8 deg and that fidelity.find_line re-finds "
             "within 2 deg; none on frames whose flow mag > MAX_MAG px/f (blur streaks). "
             "horizon: sky_horizon (the lowest row of the smooth bright region connected to the top "
             "border, flat across the width), refined by fidelity.horizon_y; none on frames whose "
             "flow mag > MAX_MAG.")


def read_csv(p):
    with open(p, newline="") as f:
        return list(csv.DictReader(f))


def write_csv(p, rows, cols):
    with open(p, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=cols, extrasaction="ignore")
        w.writeheader()
        for r in rows:
            w.writerow(r)


# ---------------------------------------------------------------- hero / phone
def cmd_hero(a):
    shots = read_csv(a.shots)
    beats = read_csv(a.camera)
    out = []
    for s in shots:
        s0, s1 = int(s["start"]), int(s["end"])
        n = s1 - s0 + 1
        wt = "H" if n >= a.h_frames else ("M" if n >= a.m_frames else "L")
        mid = (s0 + s1) // 2
        sb = [b for b in beats if b["shot"] == s["shot"]]

        def beat_of(f):
            for b in sb:
                if int(b["start"]) <= f <= int(b["end"]):
                    return b
            return None

        roles = {}
        for f, r in ((s0, "first"), (mid, "mid"), (s1, "last")):
            roles.setdefault(f, []).append(r)
        f = s0 + a.step
        while f < s1:
            b = beat_of(f)
            if b is not None and b["move"].strip().lower() != "static":
                roles.setdefault(f, []).append("move")
            f += a.step
        for f in sorted(roles):
            b = beat_of(f)
            out.append({"frame": f, "shot": s["shot"], "role": ";".join(roles[f]),
                        "beat": b["beat"] if b else "", "move": b["move"] if b else "",
                        "shot_frames": n, "shot_weight": wt})
    write_csv(a.out, out, ["frame", "shot", "role", "beat", "move", "shot_frames", "shot_weight"])
    print("hero frames %d in %d shots; H shots %d" % (len(out), len(shots),
                                                     len({r["shot"] for r in out if r["shot_weight"] == "H"})))


def cmd_phone(a):
    hero = read_csv(a.hero)
    shots = {}
    for r in hero:
        if r["shot_weight"] != "H":
            continue
        d = shots.setdefault(r["shot"], {"n": int(r["shot_frames"]), "frames": {}})
        for role in r["role"].split(";"):
            if role in ("first", "mid", "last"):
                d["frames"][role] = int(r["frame"])
    order = sorted(shots, key=lambda k: (-shots[k]["n"], min(shots[k]["frames"].values())))
    keep, total = [], 0
    for k in order:
        c = len(shots[k]["frames"])
        if total + c > a.max:
            break
        keep.append(k)
        total += c
    out = []
    for k in sorted(keep, key=lambda k: min(shots[k]["frames"].values())):
        for role in ("first", "mid", "last"):
            if role in shots[k]["frames"]:
                out.append({"frame": shots[k]["frames"][role], "shot": k, "role": role, "shot_frames": shots[k]["n"]})
    dropped = [k for k in order if k not in keep]
    write_csv(a.out, out, ["frame", "shot", "role", "shot_frames"])
    print("phone frames %d from %d H shots; dropped (shorter) %s" % (len(out), len(keep), " ".join(sorted(dropped)) or "none"))


# ---------------------------------------------------------------- geometry proposal
def _merge_segs(segs, ang_tol=4.0, dist_tol=12.0):
    """Drop a segment when a longer kept one has a similar angle and passes within dist_tol of
    both its end points."""
    segs = sorted(segs, key=lambda s: -math.hypot(s[2] - s[0], s[3] - s[1]))
    kept = []
    for s in segs:
        a = math.degrees(math.atan2(s[3] - s[1], s[2] - s[0])) % 180
        dup = False
        for k in kept:
            ak = math.degrees(math.atan2(k[3] - k[1], k[2] - k[0])) % 180
            d = abs(a - ak) % 180
            if min(d, 180 - d) > ang_tol:
                continue
            # distance of s's end points from k's infinite line
            x1, y1, x2, y2 = k
            L = math.hypot(x2 - x1, y2 - y1) or 1.0
            dd = [abs((y2 - y1) * px - (x2 - x1) * py + x2 * y1 - y2 * x1) / L for px, py in ((s[0], s[1]), (s[2], s[3]))]
            if max(dd) <= dist_tol:
                dup = True
                break
        if not dup:
            kept.append(s)
    return kept


def sky_horizon(rgb, keep, Y=None, min_cols=0.6, max_iqr=80):
    """Horizon row from the sky: the sky is the part of a smooth, bright mask (luma std over 7x7 < 6,
    HSV value >= 0.6, saturation <= 0.5) connected to the top border. Per column, take the lowest sky
    row; if >= min_cols of the columns have sky and the IQR of those rows is <= max_iqr px, the
    reference row is their median, refined by fidelity.horizon_y (+-64 px). Else ''."""
    import cv2
    import scipy.ndimage as ndi
    if Y is None:
        Y = F.luma(rgb).astype(np.float32)
    m1 = cv2.blur(Y, (7, 7))
    m2 = cv2.blur(Y * Y, (7, 7))
    sd = np.sqrt(np.maximum(m2 - m1 * m1, 0))
    hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV_FULL).astype(np.float32)
    sky = (sd < 6) & (hsv[..., 2] >= 0.6 * 255) & (hsv[..., 1] <= 0.5 * 255) & keep
    lab, nl = ndi.label(sky)
    top = set(np.unique(lab[0][lab[0] > 0]).tolist())
    if not top:
        return ""
    sky = np.isin(lab, list(top))
    cols = sky.any(0)
    if cols.mean() < min_cols:
        return ""
    low = np.array([np.nonzero(sky[:, x])[0].max() for x in np.nonzero(cols)[0]])
    q1, q3 = np.percentile(low, [25, 75])
    if q3 - q1 > max_iqr:
        return ""
    ref = float(np.median(low))
    hy = F.horizon_y(Y, ref, span=0.05)
    return "" if hy is None else round(hy, 1)


def propose_geom(rgb, keep, max_lines=3, min_len=140):
    import cv2
    Y = F.luma(rgb).astype(np.float32)
    Yb = cv2.GaussianBlur(Y, (3, 3), 0)
    e = cv2.Canny(np.clip(Yb, 0, 255).astype(np.uint8), 60, 160)
    e[~keep] = 0
    hl = cv2.HoughLinesP(e, 1, np.pi / 360, 80, minLineLength=min_len, maxLineGap=6)
    segs = [] if hl is None else [tuple(float(v) for v in h) for h in np.asarray(hl).reshape(-1, 4)]
    segs = _merge_segs(segs)
    lines = []
    for s in segs:
        a = math.degrees(math.atan2(s[3] - s[1], s[2] - s[0])) % 180
        if any(min(abs(a - b) % 180, 180 - abs(a - b) % 180) < 8 for b in [l[4] for l in lines]):
            continue
        fl = F.find_line(Y, s)
        if fl is None:
            continue
        d = abs(fl[4] - a) % 180
        if min(d, 180 - d) > 2.0:
            continue
        lines.append((s[0], s[1], s[2], s[3], a))
        if len(lines) >= max_lines:
            break
    hy_ok = sky_horizon(rgb, keep, Y)
    vp_xy, vp = "", 0
    if len(lines) >= 2:
        p = F.line_intersection(lines[0][:4], lines[1][:4])
        if p is not None and math.hypot(p[0] - FW / 2, p[1] - FH / 2) <= 3 * FW:
            vp_xy = "%.0f %.0f" % p
    return lines, hy_ok, vp_xy, vp


def cmd_geom(a):
    hero = read_csv(a.hero)
    T = F.Tables(a.tables)
    mk = F.Mask(a.mask) if a.mask else None
    frames = sorted({int(r["frame"]) for r in hero})
    src = F.Source(a.video)
    out = []
    for n, rgb in src.iter_frames(set(frames)):
        row = T.row(n)
        mag = F._num(row.get("mag")) if row else None
        keep = mk.keep(n) if mk else np.ones((FH, FW), bool)
        if mag is not None and mag > a.max_mag:
            lines, hy, vp_xy, vp = [], "", "", 0
            note = "flow mag %.1f > %.0f: no lines, no horizon" % (mag, a.max_mag)
        else:
            lines, hy, vp_xy, vp = propose_geom(rgb, keep, a.nlines, a.min_len)
            note = ""
        out.append({"frame": n, "mag": "" if mag is None else round(mag, 2),
                    "lines": ";".join("%.0f %.0f %.0f %.0f" % l[:4] for l in lines),
                    "angles": ";".join("%.1f" % l[4] for l in lines),
                    "horizon_y": hy, "vp_xy": vp_xy, "vp": vp, "note": note})
    out.sort(key=lambda r: r["frame"])
    write_csv(a.out, out, ["frame", "mag", "lines", "angles", "horizon_y", "vp_xy", "vp", "note"])
    print("geom frames %d; with lines %d; with horizon %d; with vp %d" % (
        len(out), sum(1 for r in out if r["lines"]), sum(1 for r in out if r["horizon_y"] != ""), sum(r["vp"] for r in out)))


# ---------------------------------------------------------------- sheets
def _frames_arg(s):
    if os.path.exists(s):
        return sorted({int(float(r["frame"])) for r in read_csv(s)})
    out = []
    for part in s.split(","):
        if "-" in part:
            x, y = part.split("-")
            out += list(range(int(x), int(y) + 1))
        elif part.strip():
            out.append(int(part))
    return sorted(set(out))


def cmd_sheet(a):
    from PIL import Image, ImageDraw
    frames = _frames_arg(a.frames)
    subj = {}
    if a.subjects:
        for r in read_csv(a.subjects):
            subj.setdefault(int(float(r["frame"])), []).append(r)
    geom = {}
    if a.geom:
        for r in read_csv(a.geom):
            geom[int(float(r["frame"]))] = r
    sc = a.width / FW
    th = int(round(FH * sc))
    src = F.Source(a.video)
    tiles = {}
    for n, rgb in src.iter_frames(set(frames)):
        im = Image.fromarray(rgb)
        d = ImageDraw.Draw(im)
        if a.grid:
            for x in range(a.grid, FW, a.grid):
                d.line([(x, 0), (x, FH)], fill=(0, 255, 255), width=2)
            for y in range(a.grid, FH, a.grid):
                d.line([(0, y), (FW, y)], fill=(0, 255, 255), width=2)
        for r in subj.get(n, []):
            m = (r.get("method") or "").strip().lower()
            box = None
            if m == "key" and r.get("key"):
                km = F.key_mask(rgb, r["key"], F._box(r.get("search")) if r.get("search") else None)
                if km.any():
                    import scipy.ndimage as ndi
                    lab, nl = ndi.label(km)
                    sizes = ndi.sum(km, lab, range(1, nl + 1))
                    km = lab == (1 + int(np.argmax(sizes)))
                    box = F.mask_box(km, False)
                    ov = np.array(im)
                    ov[km] = (0.5 * ov[km] + 0.5 * np.array([255, 0, 255])).astype(np.uint8)
                    im = Image.fromarray(ov)
                    d = ImageDraw.Draw(im)
                if r.get("search"):
                    sx, sy, sw, sh = F._box(r["search"])
                    d.rectangle([sx, sy, sx + sw, sy + sh], outline=(255, 255, 255), width=3)
                col = (255, 0, 255)
            elif m == "hand":
                box = F._box((r.get("x"), r.get("y"), r.get("w"), r.get("h")))
                col = (255, 255, 0)
            if box is not None:
                x, y, w, h = box
                d.rectangle([x, y, x + w, y + h], outline=col, width=6)
            hy = F._num(r.get("horizon_y"))
            if hy is not None:
                d.line([(0, hy), (FW, hy)], fill=(255, 64, 64), width=5)
            for sg in F._segs(r.get("lines")):
                d.line([(sg[0], sg[1]), (sg[2], sg[3])], fill=(64, 255, 64), width=6)
        g = geom.get(n)
        if g is not None:
            for sg in F._segs(g.get("lines")):
                d.line([(sg[0], sg[1]), (sg[2], sg[3])], fill=(64, 255, 64), width=6)
            hy = F._num(g.get("horizon_y"))
            if hy is not None:
                d.line([(0, hy), (FW, hy)], fill=(255, 64, 64), width=5)
        im = im.resize((a.width, th), Image.LANCZOS)
        d = ImageDraw.Draw(im)
        d.rectangle([0, 0, 64, 18], fill=(0, 0, 0))
        d.text((3, 3), str(n), fill=(255, 255, 0))
        tiles[n] = im
    per, cols = a.per, a.cols
    rows_n = int(math.ceil(per / cols))
    outs = []
    for i in range(0, len(frames), per):
        chunk = frames[i:i + per]
        W = cols * (a.width + 4) + 4
        H = rows_n * (th + 4) + 4
        sheet = Image.new("RGB", (W, H), (30, 30, 30))
        for j, n in enumerate(chunk):
            r_, c_ = divmod(j, cols)
            sheet.paste(tiles[n], (4 + c_ * (a.width + 4), 4 + r_ * (th + 4)))
        p = "%s_%02d.png" % (a.out_prefix, i // per + 1)
        sheet.save(p)
        outs.append((p, sheet.size))
    for p, s in outs:
        print(p, "%dx%d" % s)


# ---------------------------------------------------------------- key test
def cmd_keytest(a):
    import scipy.ndimage as ndi
    rows = [r for r in read_csv(a.subjects) if (r.get("method") or "").strip().lower() == "key" and r.get("key")]
    frames = sorted({int(float(r["frame"])) for r in rows})
    S1, S2 = F.Source(a.orig), F.Source(a.reenc)
    f1 = dict(S1.iter_frames(set(frames)))
    f2 = dict(S2.iter_frames(set(frames)))
    out = []
    for r in rows:
        n = int(float(r["frame"]))
        search = F._box(r.get("search")) if r.get("search") else None
        res = {"frame": n, "subject": r.get("subject", "")}
        boxes, cents = [], []
        for tag, fr in (("orig", f1.get(n)), ("reenc", f2.get(n))):
            m = F.key_mask(fr, r["key"], search)
            if not m.any():
                boxes.append(None)
                res[tag + "_box"] = ""
                continue
            lab, nl = ndi.label(m)
            sizes = ndi.sum(m, lab, range(1, nl + 1))
            big = lab == (1 + int(np.argmax(sizes)))
            b = F.mask_box(big, False)
            boxes.append(b)
            cy, cx = ndi.center_of_mass(big)
            cents.append((cx, cy))
            res[tag + "_box"] = "%d %d %d %d" % tuple(int(v) for v in b)
            if tag == "orig":
                res["share"] = round(float(sizes.max() / m.sum()), 3)
                res["area"] = int(sizes.max())
        if boxes[0] is not None and boxes[1] is not None:
            res["iou"] = round(F.box_iou(boxes[0], boxes[1]), 3)
            res["cent_shift"] = round(max(abs(cents[0][0] - cents[1][0]) / FW, abs(cents[0][1] - cents[1][1]) / FH), 4)
        else:
            res["iou"] = ""
            res["cent_shift"] = ""
        # clean: box IoU >= 0.9, largest-component share >= 0.6 and its centroid within 2 % of the frame
        # (the composition scorer's centroid pass limit) between the original and the re-encode
        res["clean"] = int(res["iou"] != "" and res["iou"] >= 0.9 and res.get("share", 0) >= 0.6 and res["cent_shift"] <= 0.02)
        out.append(res)
    write_csv(a.out, out, ["frame", "subject", "orig_box", "reenc_box", "iou", "share", "area", "cent_shift", "clean"])
    ious = [r["iou"] for r in out if r["iou"] != ""]
    print("key rows %d; clean %d; iou min %.3f median %.3f" % (
        len(out), sum(r["clean"] for r in out), min(ious) if ious else float("nan"), float(np.median(ious)) if ious else float("nan")))


# ---------------------------------------------------------------- check
def cmd_check(a):
    subj = read_csv(a.subjects)
    hero = {int(r["frame"]) for r in read_csv(a.hero)}
    sf = {int(float(r["frame"])) for r in subj}
    bad = []
    for r in subj:
        m = (r.get("method") or "").strip().lower()
        if m == "hand":
            x, y, w, h = F._box((r["x"], r["y"], r["w"], r["h"]))
            if x < 0 or y < 0 or w <= 0 or h <= 0 or x + w > FW or y + h > FH:
                bad.append("box outside frame %s %s" % (r["frame"], r.get("subject")))
    print("hero frames %d; with a row %d; rows %d; rows off hero frames %d; bad boxes %d" % (
        len(hero), len(hero & sf), len(subj), len(sf - hero), len(bad)))
    for b in bad[:20]:
        print(" ", b)
    missing = sorted(hero - sf)
    if missing:
        print("hero frames without a row:", " ".join(map(str, missing[:60])))
    return 0 if not bad and not missing and not (sf - hero) else 1


# ---------------------------------------------------------------- component listing
def cmd_comps(a):
    """For each frame and each named key: the largest components (box, area, centroid)."""
    import scipy.ndimage as ndi
    keys = json.load(open(a.keys))
    frames = _frames_arg(a.frames)
    mk = F.Mask(a.mask) if a.mask else None
    src = F.Source(a.video)
    out = []
    for n, rgb in src.iter_frames(set(frames)):
        keep = mk.keep(n) if mk else np.ones((FH, FW), bool)
        for name, key in keys.items():
            m = F.key_mask(rgb, key, None) & keep
            if not m.any():
                continue
            lab, nl = ndi.label(m)
            sizes = ndi.sum(m, lab, range(1, nl + 1))
            for i in np.argsort(-sizes)[:a.top]:
                if sizes[i] < a.min_area:
                    break
                c = lab == (i + 1)
                x, y, w, h = F.mask_box(c, False)
                cy, cx = ndi.center_of_mass(c)
                out.append({"frame": n, "key": name, "x": int(x), "y": int(y), "w": int(w), "h": int(h),
                            "area": int(sizes[i]), "cx": int(cx), "cy": int(cy)})
    out.sort(key=lambda r: (r["frame"], r["key"], -r["area"]))
    write_csv(a.out, out, ["frame", "key", "x", "y", "w", "h", "area", "cx", "cy"])
    print("components %d on %d frames" % (len(out), len({r["frame"] for r in out})))


# ---------------------------------------------------------------- build subjects.csv from a plan
def _grow(b, frac=0.2, min_px=24):
    x, y, w, h = b
    gx, gy = max(min_px, frac * w), max(min_px, frac * h)
    x0, y0 = max(0, int(x - gx)), max(0, int(y - gy))
    x1, y1 = min(FW, int(math.ceil(x + w + gx))), min(FH, int(math.ceil(y + h + gy)))
    return (x0, y0, x1 - x0, y1 - y0)


def cmd_build(a):
    """PLAN rows: frame, subject, method (key|hand|none), key (a name in KEYS.json or a key string),
    px, py (a point on the subject, for key rows), x, y, w, h (hand rows), note.
    A key row takes the component of the key (watermark and caption band masked) that contains the
    point, else the one whose box is nearest to it; search = that box grown by 20 % (>= 24 px).
    The geometry of each hero frame (GEOM.csv, after viewing) goes on its own row
    (subject 'frame', method 'geom'). eids = the --eids IDs of the row's method + the row's own eids."""
    import scipy.ndimage as ndi
    keys = json.load(open(a.keys))
    plan = read_csv(a.plan)
    geom = {int(r["frame"]): r for r in read_csv(a.geom)} if a.geom else {}
    hero = read_csv(a.hero)
    hinfo = {int(r["frame"]): r for r in hero}
    mk = F.Mask(a.mask) if a.mask else None
    dflt = {}
    for part in (a.eids or "").split(";"):
        if "=" in part:
            k, v = part.split("=", 1)
            dflt[k.strip()] = v.split()

    def eids_for(method, own):
        e = list(dflt.get(method, []))
        for x in (own or "").split():
            if x not in e:
                e.append(x)
        return " ".join(e)
    need = sorted({int(r["frame"]) for r in plan if r["method"] == "key"})
    src = F.Source(a.video)
    frames = dict(src.iter_frames(set(need))) if need else {}
    out = []
    for r in plan:
        n = int(r["frame"])
        h = hinfo.get(n, {})
        base = {"frame": n, "shot": h.get("shot", ""), "role": h.get("role", ""), "subject": r["subject"],
                "method": r["method"], "key": "", "search": "", "x": "", "y": "", "w": "", "h": "",
                "horizon_y": "", "lines": "", "vp": "", "tag": "", "note": r.get("note", "")}
        own = r.get("eids", "")
        if r["method"] == "key":
            key = keys.get(r["key"], r["key"])
            rgb = frames[n]
            keep = mk.keep(n) if mk else np.ones((FH, FW), bool)
            m = F.key_mask(rgb, key, None) & keep
            lab, nl = ndi.label(m)
            px, py = int(float(r["px"])), int(float(r["py"]))
            i = lab[py, px] if 0 <= py < FH and 0 <= px < FW else 0
            if i == 0 and nl:
                best, bd = None, 1e9
                for j, sl in enumerate(ndi.find_objects(lab), 1):
                    if sl is None:
                        continue
                    area = int((lab[sl] == j).sum())
                    if area < a.min_area:
                        continue
                    y0, y1, x0, x1 = sl[0].start, sl[0].stop, sl[1].start, sl[1].stop
                    dx = max(x0 - px, 0, px - x1)
                    dy = max(y0 - py, 0, py - y1)
                    d = math.hypot(dx, dy)
                    if d < bd:
                        best, bd = j, d
                if best is not None and bd <= a.max_dist:
                    i = best
            if i == 0:
                base.update({"method": "none", "note": (base["note"] + "; " if base["note"] else "") + "key finds no component near the point"})
            else:
                b = F.mask_box(lab == i, False)
                sb = _grow(b)
                # the scorer keeps the largest component inside the search box: check it is this one
                mm = F.key_mask(rgb, key, sb)
                l2, n2 = ndi.label(mm)
                sz = ndi.sum(mm, l2, range(1, n2 + 1))
                b2 = F.mask_box(l2 == (1 + int(np.argmax(sz))), False)
                base.update({"key": key, "search": "%d %d %d %d" % sb,
                             "x": int(b2[0]), "y": int(b2[1]), "w": int(b2[2]), "h": int(b2[3]), "tag": "M"})
        elif r["method"] == "hand":
            base.update({"x": int(float(r["x"])), "y": int(float(r["y"])), "w": int(float(r["w"])), "h": int(float(r["h"])), "tag": "V"})
        else:
            base["tag"] = "V"
        base["eids"] = eids_for(base["method"], own)
        out.append(base)
    for n, g in sorted(geom.items()):
        if n not in hinfo:
            continue
        if not g.get("lines") and g.get("horizon_y", "") == "":
            continue
        h = hinfo[n]
        out.append({"frame": n, "shot": h["shot"], "role": h["role"], "subject": "frame", "method": "geom",
                    # vp is written "1" or left empty: fidelity.py treats any non-empty vp (even "0") as set
                    "horizon_y": g.get("horizon_y", ""), "lines": g.get("lines", ""),
                    "vp": "1" if str(g.get("vp", "")).strip() in ("1", "1.0") else "",
                    "tag": "M+V" if g.get("horizon_y", "") != "" else "M", "note": g.get("note", ""),
                    "eids": eids_for("geom", g.get("eids", ""))})
    out.sort(key=lambda r: (r["frame"], r["subject"] == "frame"))
    cols = ["frame", "shot", "role", "subject", "method", "key", "search", "x", "y", "w", "h",
            "horizon_y", "lines", "vp", "tag", "eids", "note"]
    write_csv(a.out, out, cols)
    print("rows %d: key %d, hand %d, none %d, geom %d; frames %d" % (
        len(out), sum(r["method"] == "key" for r in out), sum(r["method"] == "hand" for r in out),
        sum(r["method"] == "none" for r in out), sum(r["method"] == "geom" for r in out), len({r["frame"] for r in out})))


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = ap.add_subparsers(dest="cmd", required=True)
    p = sp.add_parser("hero"); p.add_argument("shots"); p.add_argument("camera"); p.add_argument("out")
    p.add_argument("--step", type=int, default=15); p.add_argument("--h-frames", type=int, default=30)
    p.add_argument("--m-frames", type=int, default=15); p.set_defaults(fn=cmd_hero)
    p = sp.add_parser("phone"); p.add_argument("hero"); p.add_argument("out"); p.add_argument("--max", type=int, default=40)
    p.set_defaults(fn=cmd_phone)
    p = sp.add_parser("geom"); p.add_argument("video"); p.add_argument("hero"); p.add_argument("out")
    p.add_argument("--tables", required=True); p.add_argument("--mask")
    p.add_argument("--max-mag", type=float, default=12.0); p.add_argument("--min-len", type=int, default=140)
    p.add_argument("--nlines", type=int, default=3); p.set_defaults(fn=cmd_geom)
    p = sp.add_parser("sheet"); p.add_argument("video"); p.add_argument("frames"); p.add_argument("out_prefix")
    p.add_argument("--subjects"); p.add_argument("--geom"); p.add_argument("--per", type=int, default=24)
    p.add_argument("--cols", type=int, default=6); p.add_argument("--width", type=int, default=200)
    p.add_argument("--grid", type=int, default=180); p.set_defaults(fn=cmd_sheet)
    p = sp.add_parser("keytest"); p.add_argument("orig"); p.add_argument("reenc"); p.add_argument("subjects"); p.add_argument("out")
    p.set_defaults(fn=cmd_keytest)
    p = sp.add_parser("comps"); p.add_argument("video"); p.add_argument("frames"); p.add_argument("keys"); p.add_argument("out")
    p.add_argument("--mask"); p.add_argument("--top", type=int, default=4); p.add_argument("--min-area", type=int, default=800)
    p.set_defaults(fn=cmd_comps)
    p = sp.add_parser("build"); p.add_argument("video"); p.add_argument("plan"); p.add_argument("keys"); p.add_argument("hero"); p.add_argument("out")
    p.add_argument("--geom"); p.add_argument("--mask"); p.add_argument("--min-area", type=int, default=300)
    p.add_argument("--max-dist", type=float, default=60.0); p.add_argument("--eids", default="")
    p.set_defaults(fn=cmd_build)
    p = sp.add_parser("check"); p.add_argument("subjects"); p.add_argument("hero"); p.set_defaults(fn=cmd_check)
    a = ap.parse_args(argv)
    r = a.fn(a)
    return r or 0


if __name__ == "__main__":
    sys.exit(main())
