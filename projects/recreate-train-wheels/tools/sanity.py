#!/usr/bin/env python3
"""sanity.py - calibration variants of a film for fidelity.py, and grading of their scorecards.

Step 2.14 of the recreation prompt calibrates the measuring harness before the 1:1 bar is
frozen: known changes are made to the original film, each variant is scored against the
original with `fidelity.py compare`, and every row's tiers are checked against what the change
should do. This tool makes the variants, writes the candidate-side hand boxes a person would draw
on a geometric variant, writes per-variant copies of the spec, and grades the scorecards.

  make VARIANT SRC OUT [--shots CSV] [--frames a,b,c] [--blur-len L] [--angle DEG] [--crf N]
  boxes VARIANT SUBJECTS OUT      hand boxes (method=hand rows) as they fall on the variant
  spec SPEC OUT [--root DIR] [--set ROW.inputs.KEY=VALUE ...] [--drop ROW.inputs.KEY ...]
                [--only-rows F1,F2] [--add-row JSON]
  grade PLAN OUT_CSV              expectation rules x scorecards -> calibration rows

Variants (frames are 0-based decoded indices; every output keeps the source's frame count and
first timestamp, because fidelity.py compares RT frames one to one):

  reencode   -c:v libx264 -crf 28 (the source's other settings, -fps_mode passthrough, audio copied)
  shift2/5   -vf trim=start_frame=K,setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop=K, then
             settb=AVTB,setpts=PTS+<source first PTS>/TB so the first timestamp is the source's
  mirror     -vf hflip
  crop       -vf crop=iw*0.9:ih*0.9,scale=720:1280
  desat      -vf eq=saturation=0.85
  darken     -vf eq=brightness=-0.03
  soften     -vf gblur=sigma=1.5
  othershot  every shot k shows shot k+1 (the last shows the first), resampled to shot k's
             length by nearest frame: frame a_k + j shows a_k+1 + round(j (len_k+1 - 1) / (len_k - 1))
  knownblur  a linear motion blur of L px (fidelity.line_kernel, the calibration kernel) at
             ANGLE on the listed frames only; luma at full size, chroma with L/2 at half size

Filter variants other than reencode are encoded with libx264 -crf N (default 18), yuv420p, the
source's colour tags and track timescale, -fps_mode passthrough and the audio copied. The two Python variants work
on raw yuv420p planes (no RGB round trip) and are encoded the same way.

It names no film and holds no subject data. Dependencies: numpy, opencv-python(-headless),
ffmpeg/ffprobe, and fidelity.py next to this file.
"""
import argparse
import csv
import json
import math
import os
import subprocess
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np   # noqa: E402
import cv2           # noqa: E402
import fidelity      # noqa: E402

VF = {
    "mirror": "hflip",
    "crop": "crop=iw*0.9:ih*0.9,scale=720:1280",
    "desat": "eq=saturation=0.85",
    "darken": "eq=brightness=-0.03",
    "soften": "gblur=sigma=1.5",
}
SHIFT = {"shift2": 2, "shift5": 5}
VARIANTS = ["reencode", "shift2", "shift5", "mirror", "crop", "desat", "darken", "soften", "othershot", "knownblur"]
CROP_SHARE = 0.9


def probe(src):
    out = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
                          "stream=width,height,start_time,time_base,color_range,color_space,color_transfer,color_primaries",
                          "-of", "json", src], capture_output=True, text=True, check=True).stdout
    return json.loads(out)["streams"][0]


def tags(v):
    out = []
    for opt, key, dflt in (("-colorspace", "color_space", "bt709"), ("-color_primaries", "color_primaries", "bt709"),
                           ("-color_trc", "color_transfer", "bt709"), ("-color_range", "color_range", "tv")):
        val = v.get(key) or dflt
        out += [opt, val]
    return out


def enc_args(v, crf):
    ts = str(v.get("time_base", "1/15360")).split("/")[-1]
    return ["-c:v", "libx264", "-crf", str(crf), "-preset", "medium", "-pix_fmt", "yuv420p"] + tags(v) + \
        ["-c:a", "copy", "-fps_mode", "passthrough", "-video_track_timescale", ts, "-movflags", "+faststart"]


def keep_t0(v):
    """Filter tail that puts the first frame at the source's first timestamp (exactly, in
    microseconds, so a coarse input time base such as 1/30 cannot round it away)."""
    return "settb=AVTB,setpts=PTS+%.6f/TB" % float(v.get("start_time") or 0.0)


def run(cmd):
    print(" ".join(cmd), file=sys.stderr)
    subprocess.run(cmd, check=True)


def make_filter(variant, src, out, crf):
    v = probe(src)
    if variant == "reencode":
        # the prompt's command, plus passthrough (the source's first PTS is not 0) and audio copy
        run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", src, "-fps_mode", "passthrough",
             "-c:v", "libx264", "-crf", "28", "-c:a", "copy", out])
        return
    if variant in SHIFT:
        k = SHIFT[variant]
        vf = "trim=start_frame=%d,setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop=%d," % (k, k) + keep_t0(v)
    else:
        vf = VF[variant]
    run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", src, "-map", "0:v:0", "-map", "0:a:0?", "-vf", vf]
        + enc_args(v, crf) + [out])


def read_yuv(src, w, h):
    """Yield raw yuv420p frames (bytes) in decoded order."""
    size = w * h * 3 // 2
    p = subprocess.Popen(["ffmpeg", "-nostdin", "-v", "error", "-i", src, "-map", "0:v:0", "-an", "-fps_mode",
                          "passthrough", "-pix_fmt", "yuv420p", "-f", "rawvideo", "-"], stdout=subprocess.PIPE,
                         bufsize=size * 2)
    try:
        while True:
            b = p.stdout.read(size)
            if len(b) < size:
                break
            yield b
    finally:
        p.kill()
        p.stdout.close()
        p.wait()


def writer(src, out, v, crf):
    w, h = int(v["width"]), int(v["height"])
    cmd = ["ffmpeg", "-nostdin", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "yuv420p", "-s", "%dx%d" % (w, h),
           "-framerate", "30"] + tags(v) + ["-i", "-", "-i", src, "-map", "0:v:0", "-map", "1:a:0?",
                                           "-vf", keep_t0(v)] + enc_args(v, crf) + [out]
    print(" ".join(cmd), file=sys.stderr)
    return subprocess.Popen(cmd, stdin=subprocess.PIPE)


def blur_yuv(buf, w, h, L, angle):
    a = np.frombuffer(buf, np.uint8)
    ys, cs = w * h, (w // 2) * (h // 2)
    Y = a[:ys].reshape(h, w).astype(np.float32)
    U = a[ys:ys + cs].reshape(h // 2, w // 2).astype(np.float32)
    V = a[ys + cs:].reshape(h // 2, w // 2).astype(np.float32)
    Y = fidelity.motion_blur(Y, L, angle)
    U = fidelity.motion_blur(U, L / 2.0, angle)
    V = fidelity.motion_blur(V, L / 2.0, angle)
    return b"".join(np.clip(np.round(p_), 0, 255).astype(np.uint8).tobytes() for p_ in (Y, U, V))


def read_shots(path):
    out = []
    with open(path, newline="") as f:
        for r in csv.DictReader(f):
            out.append((r.get("shot") or r.get("id"), int(float(r["start"])), int(float(r["end"]))))
    return sorted(out, key=lambda s: s[1])


def othershot_map(shots, n_frames):
    """cand frame -> source frame: shot k shows shot k+1 (wrapping), resampled by nearest frame."""
    m = list(range(n_frames))
    for i, (_, a, b) in enumerate(shots):
        _, a2, b2 = shots[(i + 1) % len(shots)]
        lk, l2 = b - a + 1, b2 - a2 + 1
        for j in range(lk):
            m[a + j] = a2 + (int(round(j * (l2 - 1) / float(lk - 1))) if lk > 1 else 0)
    return m


def make_py(variant, src, out, crf, shots_path=None, frames=None, L=12.0, angle=0.0):
    v = probe(src)
    w, h = int(v["width"]), int(v["height"])
    size = w * h * 3 // 2
    if variant == "knownblur":
        want = set(frames or [])
        p = writer(src, out, v, crf)
        n = 0
        for buf in read_yuv(src, w, h):
            p.stdin.write(blur_yuv(buf, w, h, L, angle) if n in want else buf)
            n += 1
        p.stdin.close()
        if p.wait():
            raise SystemExit("encoder failed")
        print(json.dumps({"variant": variant, "frames_total": n, "blurred": sorted(want), "L": L, "angle": angle}))
        return
    if variant == "othershot":
        shots = read_shots(shots_path)
        with tempfile.TemporaryDirectory(dir=os.path.dirname(os.path.abspath(out))) as td:
            mm_path = os.path.join(td, "yuv.raw")
            n = 0
            with open(mm_path, "wb") as f:
                for buf in read_yuv(src, w, h):
                    f.write(buf)
                    n += 1
            mm = np.memmap(mm_path, np.uint8, "r", shape=(n, size))
            mp = othershot_map(shots, n)
            p = writer(src, out, v, crf)
            for k in range(n):
                p.stdin.write(mm[mp[k]].tobytes())
            p.stdin.close()
            if p.wait():
                raise SystemExit("encoder failed")
            del mm
        mpath = os.path.splitext(out)[0] + "_map.csv"
        with open(mpath, "w", newline="") as f:
            wr = csv.writer(f)
            wr.writerow(["cand_frame", "source_frame"])
            for k in range(n):
                wr.writerow([k, mp[k]])
        print(json.dumps({"variant": variant, "frames_total": n, "shots": len(shots), "map": mpath}))
        return
    raise SystemExit("unknown python variant " + variant)


# --------------------------------------------------------------------------- hand boxes on a variant


def boxes(variant, subjects, out, W=fidelity.FW, H=fidelity.FH):
    """The hand boxes of SUBJECTS (method=hand rows) where the same rule, drawn on the variant,
    puts them. Content-preserving variants keep the boxes; mirror and crop move them by their
    exact transform; shift and othershot change the content under the box, so no box is
    written (fidelity.py then reads those checks as pending [V])."""
    keep = {"reencode", "desat", "darken", "soften", "knownblur"}
    rows = []
    with open(subjects, newline="") as f:
        for r in csv.DictReader(f):
            if (r.get("method") or "").strip().lower() != "hand":
                continue
            x, y, w, h = (float(r[k]) for k in ("x", "y", "w", "h"))
            if variant in keep:
                b = (x, y, w, h)
            elif variant == "mirror":
                b = (W - x - w, y, w, h)
            elif variant == "crop":
                s = 1.0 / CROP_SHARE
                x0c, y0c = W * (1 - CROP_SHARE) / 2.0, H * (1 - CROP_SHARE) / 2.0
                xa, ya = max(0.0, (x - x0c) * s), max(0.0, (y - y0c) * s)
                xb, yb = min(float(W), (x + w - x0c) * s), min(float(H), (y + h - y0c) * s)
                if xb <= xa or yb <= ya:
                    continue
                b = (xa, ya, xb - xa, yb - ya)
            else:
                continue
            rows.append([r["frame"], r["subject"]] + [round(v_, 1) for v_ in b])
    with open(out, "w", newline="") as f:
        wr = csv.writer(f)
        wr.writerow(["frame", "subject", "x", "y", "w", "h"])
        wr.writerows(rows)
    print(json.dumps({"variant": variant, "boxes": len(rows), "out": out}))


# --------------------------------------------------------------------------- spec copies


def spec_copy(src, out, root=None, sets=(), drops=(), only_rows=None, add_rows=()):
    with open(src) as f:
        sp = json.load(f)
    base = os.path.dirname(os.path.abspath(src))
    sp["root"] = os.path.abspath(root) if root else os.path.normpath(os.path.join(base, sp.get("root", ".")))
    rows = {r["id"]: r for r in sp["rows"]}
    for s in sets:
        k, _, v = s.partition("=")
        rid, _, key = k.partition(".inputs.")
        rows[rid].setdefault("inputs", {})[key] = v
    for d in drops:
        rid, _, key = d.partition(".inputs.")
        rows[rid].get("inputs", {}).pop(key, None)
    if only_rows:
        keep = set(only_rows.split(","))
        sp["rows"] = [r for r in sp["rows"] if r["id"] in keep]
    for a in add_rows:
        sp["rows"].append(json.loads(a))
    sp["about"] = "sanity copy of %s (Step 2.14 calibration). " % os.path.abspath(src) + sp.get("about", "")
    with open(out, "w") as f:
        json.dump(sp, f, indent=1)
    print(json.dumps({"spec": out, "rows": len(sp["rows"]), "root": sp["root"]}))


# --------------------------------------------------------------------------- grading


def read_card(path):
    with open(path, newline="") as f:
        return list(csv.DictReader(f))


def grade(plan_path, out_csv):
    """PLAN (JSON): {"variants": [{"name", "compare": DIR, "expect": [RULE...]}]}. A RULE is
    {"row": F-ID, "element", "expected": text, "rule": kind, ...}:
      all_pass                  every scored check of the row is Pass
      row_tier_eq  tier         the row tier equals tier, and more than half its checks are at tier
      most_le      tier         the row tier is <= tier and more than half its checks are <= tier
      share_le     tier, share  at least `share` of its checks are <= tier
      subs_pass    sub          every scored line of that sub-metric is Pass
      cand_within  sub, target, tol   every candidate value of the sub-metric is within tol (a share) of target
    Rows without a rule are listed with expected "none" and ok "n/a"."""
    with open(plan_path) as f:
        plan = json.load(f)
    out = []
    for v in plan["variants"]:
        card = read_card(os.path.join(v["compare"], "scorecard.csv"))
        checks = [r for r in card if r["kind"] == "check"]
        subs = [r for r in card if r["kind"] == "sub"]
        rowl = [r for r in card if r["kind"] == "row"]
        ruled = set()
        for e in v.get("expect", []):
            rid = e["row"]
            ruled.add(rid)
            ck = [int(c["tier"]) for c in checks if c["row"] == rid and c["tier"] != ""]
            cnt = {t: ck.count(t) for t in (3, 2, 1, 0)}
            rt = min(ck) if ck else None
            got = "row %s; P/C/O/M %d/%d/%d/%d of %d" % (rt if rt is not None else "-", cnt[3], cnt[2], cnt[1], cnt[0], len(ck))
            kind = e["rule"]
            ok = False
            if kind == "all_pass":
                ok = bool(ck) and rt == 3
            elif kind == "row_tier_eq":
                ok = bool(ck) and rt == e["tier"] and sum(1 for t in ck if t == e["tier"]) * 2 > len(ck)
            elif kind == "most_le":
                ok = bool(ck) and rt <= e["tier"] and sum(1 for t in ck if t <= e["tier"]) * 2 > len(ck)
            elif kind == "share_le":
                ok = bool(ck) and sum(1 for t in ck if t <= e["tier"]) >= e["share"] * len(ck)
            elif kind == "subs_pass":
                ss = [s for s in subs if s["row"] == rid and s["sub"] == e["sub"] and s["status"] == "scored" and s["tier"] != ""]
                st = [int(s["tier"]) for s in ss]
                got = "%s: %d of %d Pass (values %s)" % (e["sub"], st.count(3), len(st), " ".join(s["value"] for s in ss))
                ok = bool(st) and min(st) == 3
            elif kind == "cand_within":
                ss = [s for s in subs if s["row"] == rid and s["sub"] == e["sub"] and s["cand"] != ""]
                vals = [float(s["cand"]) for s in ss]
                errs = [abs(x - e["target"]) / e["target"] for x in vals]
                got = "%s cand %s (target %s, errors %s)" % (e["sub"], " ".join("%.2f" % x for x in vals), e["target"],
                                                          " ".join("%+.1f%%" % (100 * (x - e["target"]) / e["target"]) for x in vals))
                ok = bool(vals) and max(errs) <= e["tol"] + 1e-9
            else:
                raise SystemExit("unknown rule " + kind)
            out.append([v["name"], rid, e.get("expected", kind), got, "yes" if ok else "no", e.get("element", ""), kind])
        for r in rowl:
            if r["row"] in ruled:
                continue
            ck = [int(c["tier"]) for c in checks if c["row"] == r["row"] and c["tier"] != ""]
            if not ck:
                continue
            cnt = {t: ck.count(t) for t in (3, 2, 1, 0)}
            out.append([v["name"], r["row"], "none", "row %d; P/C/O/M %d/%d/%d/%d of %d" % (min(ck), cnt[3], cnt[2], cnt[1], cnt[0], len(ck)),
                        "n/a", r["element"], ""])
    with open(out_csv, "w", newline="") as f:
        wr = csv.writer(f)
        wr.writerow(["variant", "row", "expected", "got", "ok", "element", "rule"])
        wr.writerows(out)
    n_rules = [o for o in out if o[4] != "n/a"]
    print(json.dumps({"rows": len(out), "rules": len(n_rules), "ok": sum(1 for o in n_rules if o[4] == "yes"),
                      "not_ok": [(o[0], o[1]) for o in n_rules if o[4] == "no"]}))


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    m = sub.add_parser("make", help="make one variant")
    m.add_argument("variant", choices=VARIANTS)
    m.add_argument("src")
    m.add_argument("out")
    m.add_argument("--shots")
    m.add_argument("--frames", default="")
    m.add_argument("--blur-len", type=float, default=12.0)
    m.add_argument("--angle", type=float, default=0.0)
    m.add_argument("--crf", type=int, default=18)
    b = sub.add_parser("boxes", help="hand boxes as they fall on a variant")
    b.add_argument("variant", choices=VARIANTS)
    b.add_argument("subjects")
    b.add_argument("out")
    s = sub.add_parser("spec", help="per-variant copy of a spec")
    s.add_argument("spec")
    s.add_argument("out")
    s.add_argument("--root")
    s.add_argument("--set", action="append", default=[])
    s.add_argument("--drop", action="append", default=[])
    s.add_argument("--only-rows")
    s.add_argument("--add-row", action="append", default=[])
    g = sub.add_parser("grade", help="grade scorecards against expectation rules")
    g.add_argument("plan")
    g.add_argument("out")
    a = ap.parse_args(argv)
    if a.cmd == "make":
        if a.variant in ("othershot", "knownblur"):
            fr = [int(x) for x in a.frames.split(",") if x.strip()]
            make_py(a.variant, a.src, a.out, a.crf, a.shots, fr, a.blur_len, a.angle)
        else:
            make_filter(a.variant, a.src, a.out, a.crf)
    elif a.cmd == "boxes":
        boxes(a.variant, a.subjects, a.out)
    elif a.cmd == "spec":
        spec_copy(a.spec, a.out, a.root, a.set, a.drop, a.only_rows, a.add_row)
    elif a.cmd == "grade":
        grade(a.plan, a.out)


if __name__ == "__main__":
    main()
