#!/usr/bin/env python3
"""fidelity.py - one measuring harness for an original film, a probe and a recreation.

Every input (MP4 or a folder of NNNN.jpg renderer frames) decodes to RGB through one
path, so every number it writes is comparable across films. Subcommands:

  extract VIDEO OUTDIR      per-frame tables (colour, edits, dissolve weights, flow, captions)
  compare ORIG CAND SPEC [TIMEMAP]   score every F-row of SPEC -> scorecard.csv + verdict.json
  sbs ORIG CAND OUT.mp4     private side-by-side video plus pairs_NN.png sheets
  frames VIDEO OUTDIR N...  write decoded frames as PNG (the same colour path)
  key VIDEO FRAME KEY       test a colour key on one frame (box, area, mask PNG)
  edge VIDEO FRAME X Y ANG  10-90 % edge-spread width at one edge
  blurcal VIDEO OUT.json    calibrate the motion-blur curve on sharp static frames
  thresholds                print the default draft thresholds (the 1:1 bar) as JSON

Documentation of the CLI and every output column: README.md next to this file.
Dependencies: numpy, opencv-python(-headless), scikit-image, scipy, Pillow, plus the
ffmpeg and ffprobe binaries. It names no film and holds no subject data.
"""
import argparse
import csv
import hashlib
import json
import math
import os
import re
import subprocess
import sys
import time
import warnings

import numpy as np
import cv2
from PIL import Image
from scipy import ndimage
from scipy.spatial.distance import directed_hausdorff
from skimage import color as skcolor
from skimage.metrics import structural_similarity

VERSION = "1.0"
warnings.filterwarnings("ignore", category=RuntimeWarning)
FW, FH = 720, 1280            # every frame is measured at 720x1280
G_W, G_H = 270, 480           # gray stack for flow and dissolve weights (E28, E30)
T_W, T_H = 36, 64             # grade thumbnail
FLOW_SCALE = FW / G_W         # flow px at 270 wide -> px at 720 wide
FFLAGS = "accurate_rnd+full_chroma_int+bitexact"
FPS = 30.0

# --------------------------------------------------------------------------- decode


def sha256_file(path, limit=None):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        n = 0
        while True:
            b = f.read(1 << 20)
            if not b:
                break
            h.update(b)
            n += len(b)
            if limit and n >= limit:
                break
    return h.hexdigest()


def ffprobe_json(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_format", "-show_streams", "-of", "json", path],
                         capture_output=True, text=True, check=True).stdout
    return json.loads(out)


_RANGE = {"tv": "tv", "mpeg": "tv", "limited": "tv", "pc": "pc", "jpeg": "pc", "full": "pc"}
_MATRIX = {"bt709": "bt709", "smpte170m": "bt601", "bt470bg": "bt601", "bt601": "bt601",
           "bt2020nc": "bt2020", "bt2020c": "bt2020", "smpte240m": "smpte240m", "fcc": "fcc"}

JPG_RE = re.compile(r"^(\d+)\.(jpe?g|png)$", re.I)


class Source:
    """A film to measure: an MP4 (any ffmpeg-readable file) or a folder of NNNN.jpg/png frames.

    iter_frames() yields (n, rgb) with rgb a 1280x720x3 uint8 array; n is the 0-based decoded
    index (MP4) or the number in the file name (folder)."""

    def __init__(self, path):
        self.path = os.path.abspath(path)
        self.meta = {"path": self.path, "tool": "fidelity.py " + VERSION}
        if os.path.isdir(self.path):
            self.kind = "frames"
            files = []
            for f in os.listdir(self.path):
                m = JPG_RE.match(f)
                if m:
                    files.append((int(m.group(1)), f))
            files.sort()
            if not files:
                raise SystemExit("no NNNN.jpg/png frames in " + self.path)
            self.files = files
            idx = [n for n, _ in files]
            gaps = sorted(set(range(idx[0], idx[-1] + 1)) - set(idx))
            first = Image.open(os.path.join(self.path, files[0][1]))
            self.src_size = first.size
            self.n = len(files)
            st = [os.stat(os.path.join(self.path, f)) for _, f in files]
            fp = hashlib.sha256(("\n".join("%s %d %d" % (f, s.st_size, int(s.st_mtime))
                                           for (_, f), s in zip(files, st))).encode()).hexdigest()
            self.meta.update({"kind": "frames", "frames": self.n, "first_index": idx[0], "last_index": idx[-1],
                              "missing_indices": gaps[:50], "missing_count": len(gaps),
                              "src_size": list(self.src_size), "fingerprint": fp,
                              "decode": {"method": "PIL Image.convert('RGB') (JFIF: full-range BT.601)",
                                         "assumed": []},
                              "fps": "30/1 (assumed for a frame folder)"})
        else:
            self.kind = "video"
            pj = ffprobe_json(self.path)
            vs = [s for s in pj["streams"] if s.get("codec_type") == "video"]
            aus = [s for s in pj["streams"] if s.get("codec_type") == "audio"]
            if not vs:
                raise SystemExit("no video stream in " + self.path)
            v = vs[0]
            assumed = []
            rng = _RANGE.get(str(v.get("color_range", "")).lower())
            if rng is None:
                rng = "tv"
                assumed.append("color_range untagged: assumed tv (limited) [I]")
            mat = _MATRIX.get(str(v.get("color_space", "")).lower())
            if mat is None:
                mat = "bt709"
                assumed.append("color_space untagged: assumed bt709 [I]")
            self.range, self.matrix = rng, mat
            self.src_size = (int(v["width"]), int(v["height"]))
            self.n = None
            self.meta.update({
                "kind": "video", "sha256": sha256_file(self.path), "bytes": os.path.getsize(self.path),
                "fingerprint": None, "src_size": list(self.src_size),
                "vcodec": v.get("codec_name"), "pix_fmt": v.get("pix_fmt"),
                "r_frame_rate": v.get("r_frame_rate"), "avg_frame_rate": v.get("avg_frame_rate"),
                "color_range": v.get("color_range"), "color_space": v.get("color_space"),
                "color_transfer": v.get("color_transfer"), "color_primaries": v.get("color_primaries"),
                "acodec": aus[0].get("codec_name") if aus else None,
                "a_sample_rate": int(aus[0]["sample_rate"]) if aus else None,
                "a_channels": aus[0].get("channels") if aus else None,
                "format_duration": float(pj["format"].get("duration", "nan")),
                "decode": {"method": "ffmpeg scale=in_range=%s:in_color_matrix=%s:flags=%s,format=rgb24"
                                     % (rng, mat, FFLAGS), "assumed": assumed}})
            self.meta["fingerprint"] = self.meta["sha256"]

    def _vf(self):
        return "scale=in_range=%s:in_color_matrix=%s:flags=%s,format=rgb24" % (self.range, self.matrix, FFLAGS)

    def pts(self):
        """Frame timestamps in seconds (MP4: ffprobe best_effort pts; folder: n/30)."""
        if self.kind == "frames":
            return [n / FPS for n, _ in self.files]
        out = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
                              "frame=pts_time,best_effort_timestamp_time", "-of", "csv=p=0", self.path],
                             capture_output=True, text=True, check=True).stdout
        ts = []
        for line in out.splitlines():
            parts = [p for p in line.split(",") if p not in ("", "N/A")]
            ts.append(float(parts[0]) if parts else float("nan"))
        return ts

    def iter_frames(self, wanted=None):
        """Yield (n, rgb 1280x720x3 uint8). If wanted (a set) is given, only those frames are
        converted (all frames are still decoded in order, so indices are exact)."""
        if self.kind == "frames":
            for n, f in self.files:
                if wanted is not None and n not in wanted:
                    continue
                im = Image.open(os.path.join(self.path, f)).convert("RGB")
                yield n, to720(np.asarray(im))
            return
        w, h = self.src_size
        cmd = ["ffmpeg", "-nostdin", "-v", "error", "-i", self.path, "-map", "0:v:0", "-an", "-sn",
               "-fps_mode", "passthrough", "-vf", self._vf(), "-f", "rawvideo", "-"]
        p = subprocess.Popen(cmd, stdout=subprocess.PIPE, bufsize=w * h * 3 * 2)
        size = w * h * 3
        n = 0
        last = max(wanted) if wanted else None
        try:
            while True:
                buf = p.stdout.read(size)
                if len(buf) < size:
                    break
                if wanted is None or n in wanted:
                    yield n, to720(np.frombuffer(buf, np.uint8).reshape(h, w, 3))
                n += 1
                if last is not None and n > last:
                    break
        finally:
            p.kill()
            p.stdout.close()
            p.wait()
        if wanted is None:
            self.n = n

    def get_frames(self, idx):
        idx = set(int(i) for i in idx)
        return {n: f for n, f in self.iter_frames(idx)}


def to720(a):
    h, w = a.shape[:2]
    if (w, h) == (FW, FH):
        return a
    interp = cv2.INTER_AREA if w > FW else cv2.INTER_CUBIC
    return cv2.resize(np.ascontiguousarray(a), (FW, FH), interpolation=interp)


# --------------------------------------------------------------------------- colour (one formula)
KR, KB = 0.2126, 0.0722
KG = 1 - KR - KB


def luma(rgb):
    """Full-range BT.709 luma Y' in 0..255 (float32)."""
    a = rgb.astype(np.float32)
    return KR * a[..., 0] + KG * a[..., 1] + KB * a[..., 2]


def ylim(yfull):
    """Limited-range Y (16..235) as signalstats reports YAVG on a BT.709 tv file."""
    return 16.0 + yfull * (219.0 / 255.0)


def chroma(rgb):
    """Limited-range BT.709 Cb, Cr (centred on 128) from RGB."""
    a = rgb.astype(np.float32)
    y = KR * a[..., 0] + KG * a[..., 1] + KB * a[..., 2]
    cb = 128.0 + (224.0 / 255.0) * (a[..., 2] - y) / (2 * (1 - KB))
    cr = 128.0 + (224.0 / 255.0) * (a[..., 0] - y) / (2 * (1 - KR))
    return cb, cr


def sat_hue(rgb):
    """signalstats SAT and HUE (degrees 0..360) per pixel."""
    cb, cr = chroma(rgb)
    u, v = cb - 128.0, cr - 128.0
    sat = np.sqrt(u * u + v * v)
    hue = np.floor(np.degrees(np.arctan2(u, v)) + 180.0)
    return sat, hue


def rgb2lab(rgb):
    return skcolor.rgb2lab(np.asarray(rgb, np.float64).reshape(-1, 1, 3) / 255.0).reshape(np.shape(rgb)[:-1] + (3,)) \
        if np.ndim(rgb) > 1 else skcolor.rgb2lab(np.asarray(rgb, np.float64).reshape(1, 1, 3) / 255.0)[0, 0]


def de2000(lab1, lab2):
    return skcolor.deltaE_ciede2000(np.asarray(lab1, np.float64), np.asarray(lab2, np.float64))


def hex2rgb(h):
    h = h.lstrip("#")
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.float64)


def rgb2hex(c):
    c = np.clip(np.round(np.asarray(c, np.float64)), 0, 255).astype(int)
    return "#%02x%02x%02x" % tuple(c)


# --------------------------------------------------------------------------- masks (data/mask.json)


class Mask:
    """Watermark boxes (with frame ranges) and the caption band, all in px at 720x1280.
    keep(n) is True where a pixel counts in flow, sharpness and colour metrics."""

    def __init__(self, path=None, timemap=None):
        self.path = path
        self.d = {"watermark": {"boxes": [], "pad": 0}, "caption_band": None}
        if path:
            with open(path) as f:
                self.d = json.load(f)
        self.timemap = timemap      # cand frame -> orig frame (for TT tables)
        self._cache = {}
        self.sha = sha256_file(path) if path else None

    def boxes(self, n):
        if self.timemap is not None:
            n = self.timemap.cand_to_orig(n)
        wm = self.d.get("watermark") or {}
        pad = int(wm.get("pad", 0))
        out = []
        for b in wm.get("boxes", []):
            if b.get("first", 0) <= n <= b.get("last", 10 ** 9):
                out.append((max(0, b["x"] - pad), max(0, b["y"] - pad), b["w"] + 2 * pad, b["h"] + 2 * pad))
        return tuple(out)

    def band(self):
        cb = self.d.get("caption_band")
        if not cb:
            return None
        return (int(cb.get("x", 0)), int(cb["y"]), int(cb.get("w", FW)), int(cb["h"]))

    def keep(self, n):
        key = self.boxes(n)
        if key in self._cache:
            return self._cache[key]
        k = np.ones((FH, FW), bool)
        for x, y, w, h in key:
            k[y:y + h, x:x + w] = False
        b = self.band()
        if b:
            x, y, w, h = b
            k[y:y + h, x:x + w] = False
        if len(self._cache) > 64:
            self._cache.clear()
        self._cache[key] = k
        return k

    def wm_only(self, n):
        k = np.zeros((FH, FW), bool)
        for x, y, w, h in self.boxes(n):
            k[y:y + h, x:x + w] = True
        return k


def small_keep(keep, w, h):
    """Downsample a keep mask: a small pixel counts only if fully covered by kept pixels."""
    return cv2.resize(keep.astype(np.float32), (w, h), interpolation=cv2.INTER_AREA) > 0.999


# --------------------------------------------------------------------------- time map (TT)


class TimeMap:
    """data/timemap.csv: columns orig_frame,cand_frame (anchors, linear between).
    Optional header comment '# cand_frames=N' gives the TT cut's expected length."""

    def __init__(self, path):
        self.path = path
        o, c = [], []
        self.cand_frames = None
        with open(path) as f:
            for line in f:
                s = line.strip()
                if s.startswith("#"):
                    m = re.search(r"cand_frames\s*=\s*(\d+)", s)
                    if m:
                        self.cand_frames = int(m.group(1))
                    continue
                if not s or s[0].isalpha():
                    continue
                a, b = s.split(",")[:2]
                o.append(float(a))
                c.append(float(b))
        self.o, self.c = np.array(o), np.array(c)

    def orig_to_cand(self, n):
        return int(round(float(np.interp(n, self.o, self.c))))

    def cand_to_orig(self, m):
        return int(round(float(np.interp(m, self.c, self.o))))


class Identity:
    def orig_to_cand(self, n):
        return int(n)

    def cand_to_orig(self, m):
        return int(m)


# --------------------------------------------------------------------------- colour keys


def parse_key(spec):
    """Colour key grammar (all on the one colour path):
      hsv:H0-H1,S0-S1,V0-V1     H in degrees (wraps if H0>H1), S and V in 0..1
      lab:L0-L1,a0-a1,b0-b1     CIELAB (D65)
      de:#rrggbb,T              pixels within CIEDE2000 T of the colour
      y:Y0-Y1                   limited-range luma
    Optional suffixes ';open=R' ';close=R' (morphology radius px at 720) ';min=A' (min component area)."""
    parts = spec.split(";")
    head = parts[0].strip()
    opts = {}
    for p in parts[1:]:
        if "=" in p:
            k, v = p.split("=", 1)
            opts[k.strip()] = float(v)
    kind, _, body = head.partition(":")
    return kind.strip().lower(), body.strip(), opts


def _rng(s):
    a, b = s.split("-") if not s.startswith("-") else ("-" + s[1:].split("-", 1)[0], s[1:].split("-", 1)[1])
    return float(a), float(b)


def _ranges(body):
    out = []
    for s in body.split(","):
        s = s.strip()
        m = re.match(r"^(-?[\d.]+)-(-?[\d.]+)$", s)
        if not m:
            raise ValueError("bad range " + s)
        out.append((float(m.group(1)), float(m.group(2))))
    return out


def key_mask(rgb, spec, region=None):
    """Boolean mask of pixels matching a colour key, optionally inside region (x,y,w,h)."""
    kind, body, opts = parse_key(spec)
    x0, y0, x1, y1 = 0, 0, rgb.shape[1], rgb.shape[0]
    if region is not None:
        x, y, w, h = [int(round(v)) for v in region]
        x0, y0, x1, y1 = max(0, x), max(0, y), min(rgb.shape[1], x + w), min(rgb.shape[0], y + h)
    sub = rgb[y0:y1, x0:x1]
    if kind == "hsv":
        (h0, h1), (s0, s1), (v0, v1) = _ranges(body)
        hsv = cv2.cvtColor(np.ascontiguousarray(sub), cv2.COLOR_RGB2HSV_FULL).astype(np.float32)
        H = hsv[..., 0] * 360.0 / 256.0
        S = hsv[..., 1] / 255.0
        Vv = hsv[..., 2] / 255.0
        mh = (H >= h0) & (H <= h1) if h0 <= h1 else (H >= h0) | (H <= h1)
        m = mh & (S >= s0) & (S <= s1) & (Vv >= v0) & (Vv <= v1)
    elif kind == "lab":
        (l0, l1), (a0, a1), (b0, b1) = _ranges(body)
        lab = skcolor.rgb2lab(sub / 255.0)
        m = (lab[..., 0] >= l0) & (lab[..., 0] <= l1) & (lab[..., 1] >= a0) & (lab[..., 1] <= a1) & \
            (lab[..., 2] >= b0) & (lab[..., 2] <= b1)
    elif kind == "de":
        hx, t = body.split(",")
        ref = rgb2lab(hex2rgb(hx))
        lab = skcolor.rgb2lab(sub / 255.0)
        m = skcolor.deltaE_ciede2000(lab, np.broadcast_to(ref, lab.shape)) <= float(t)
    elif kind == "y":
        (a, b), = _ranges(body)
        yy = ylim(luma(sub))
        m = (yy >= a) & (yy <= b)
    else:
        raise ValueError("unknown key kind " + kind)
    r = int(opts.get("open", 0))
    if r:
        m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))) > 0
    r = int(opts.get("close", 0))
    if r:
        m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))) > 0
    mn = int(opts.get("min", 0))
    if mn:
        lab_, nlab = ndimage.label(m)
        if nlab:
            sizes = ndimage.sum(m, lab_, range(1, nlab + 1))
            m = np.isin(lab_, 1 + np.nonzero(sizes >= mn)[0])
    full = np.zeros(rgb.shape[:2], bool)
    full[y0:y1, x0:x1] = m
    return full


def mask_box(m, largest=True):
    """Box (x,y,w,h) of the largest connected component (or of all pixels); None if empty."""
    if not m.any():
        return None
    if largest:
        lab_, nlab = ndimage.label(m)
        sizes = ndimage.sum(m, lab_, range(1, nlab + 1))
        m = lab_ == (1 + int(np.argmax(sizes)))
    ys, xs = np.nonzero(m)
    return (int(xs.min()), int(ys.min()), int(xs.max() - xs.min() + 1), int(ys.max() - ys.min() + 1))


def box_iou(a, b):
    if a is None or b is None:
        return 0.0
    ax0, ay0, aw, ah = a
    bx0, by0, bw, bh = b
    ix = max(0, min(ax0 + aw, bx0 + bw) - max(ax0, bx0))
    iy = max(0, min(ay0 + ah, by0 + bh) - max(ay0, by0))
    inter = ix * iy
    u = aw * ah + bw * bh - inter
    return inter / u if u > 0 else 0.0


def mask_iou(a, b):
    u = (a | b).sum()
    return float((a & b).sum() / u) if u else 1.0


def _shift_mask(m, dx, dy):
    out = np.zeros_like(m)
    h, w = m.shape
    ys, yd = (slice(0, h - dy), slice(dy, h)) if dy >= 0 else (slice(-dy, h), slice(0, h + dy))
    xs, xd = (slice(0, w - dx), slice(dx, w)) if dx >= 0 else (slice(-dx, w), slice(0, w + dx))
    out[yd, xd] = m[ys, xs]
    return out


def centroid_align_iou(a, b, grow=1, search=1):
    """IoU after shifting b so its centroid sits on a's (shape, not position). Both masks are
    first grown by `grow` px so 1-px edge noise from compression does not count. The centroid
    shift is rounded to whole pixels, then the best of the integer shifts within `search` px of it
    is kept (GLYPH_ALIGN_RULE: a 0.8 px centroid difference rounded to a 1 px offset alone turned a
    0.99 match of the same glyphs into 0.88)."""
    if grow:
        k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * grow + 1, 2 * grow + 1))
        a = cv2.dilate(a.astype(np.uint8), k) > 0
        b = cv2.dilate(b.astype(np.uint8), k) > 0
    if not a.any() or not b.any():
        return 0.0
    ya, xa = ndimage.center_of_mass(a)
    yb, xb = ndimage.center_of_mass(b)
    dx0, dy0 = int(round(xa - xb)), int(round(ya - yb))
    # work on the union box (padded by the largest shift) for speed
    pad = max(abs(dx0), abs(dy0)) + search + 2
    yy, xx = np.nonzero(a | b)
    y0, y1 = max(0, yy.min() - pad), min(a.shape[0], yy.max() + pad + 1)
    x0, x1 = max(0, xx.min() - pad), min(a.shape[1], xx.max() + pad + 1)
    ac, bc = a[y0:y1, x0:x1], b[y0:y1, x0:x1]
    best = 0.0
    for dy in range(dy0 - search, dy0 + search + 1):
        for dx in range(dx0 - search, dx0 + search + 1):
            best = max(best, mask_iou(ac, _shift_mask(bc, dx, dy)))
    return best


GLYPH_ALIGN_RULE = "glyph IoU: centroid shift rounded to whole px, best of the shifts within 1 px of it, both masks grown 1 px"


# --------------------------------------------------------------------------- captions (E39/E40 rule, at 720)
CAP = {"fill_y": 215.0, "dark_y": 60.0, "near_px": 6, "ring_px": 3, "min_ring_dark": 0.55,
       "min_stroke_dt": 3.5, "max_stroke_dt": 9.0, "min_area": 60, "min_fill_y": 228.0,
       "line_tol": 60, "min_px": 120, "search_margin": 128}
_DISK = {}


def _disk(r):
    if r not in _DISK:
        _DISK[r] = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))
    return _DISK[r]


def caption_mask(rgb, y0, y1, exclude=()):
    """Caption fill mask inside rows y0..y1 (full width): a bool array (y1-y0, 720).
    Rule (all limited-range Y): white fill Y > 215 within 6 px of a dark edge Y < 60; keep
    connected components that look like bold glyph strokes wrapped in a dark stroke:
    area >= 60 px, mean Y >= 228, stroke half-width (distance-transform max) 3.5..9 px,
    and >= 55 % of the 3-px ring around the component dark. Keep components whose centroid
    lies within 60 px of the pixel-weighted median line. Watermark boxes are excluded."""
    band = rgb[y0:y1]
    Y = ylim(luma(band))
    dark = Y < CAP["dark_y"]
    near = cv2.dilate(dark.astype(np.uint8), _disk(CAP["near_px"])) > 0
    fill = (Y > CAP["fill_y"]) & near
    for x, y, w, h in exclude:
        a, b = max(0, y - y0), min(y1 - y0, y + h - y0)
        if b > a:
            fill[a:b, max(0, x):x + w] = False
    empty = np.zeros_like(fill)
    if fill.sum() < CAP["min_px"]:
        return empty
    lab_, nl = ndimage.label(fill)
    idx = np.arange(1, nl + 1)
    area = ndimage.sum(fill, lab_, idx)
    big = area >= CAP["min_area"]
    if not big.any():
        return empty
    lab_ = np.where(np.isin(lab_, idx[big]), lab_, 0)
    dt = ndimage.distance_transform_edt(lab_ > 0)
    dmax = ndimage.maximum(dt, lab_, idx)
    ymean = ndimage.mean(Y, lab_, idx)
    r = CAP["ring_px"]
    grown = ndimage.grey_dilation(lab_, footprint=_disk(r) > 0)
    ring = (grown > 0) & (lab_ == 0)
    ringlab = np.where(ring, grown, 0)
    rdark = ndimage.mean(dark, ringlab, idx)
    cy = np.array(ndimage.center_of_mass(lab_ > 0, lab_, idx))[:, 0] if nl else np.zeros(0)
    ok = big & (dmax >= CAP["min_stroke_dt"]) & (dmax <= CAP["max_stroke_dt"]) & \
        (ymean >= CAP["min_fill_y"]) & (np.nan_to_num(rdark) >= CAP["min_ring_dark"])
    if not ok.any():
        return empty
    w = area[ok]
    order = np.argsort(cy[ok])
    cw = np.cumsum(w[order])
    line = cy[ok][order][np.searchsorted(cw, cw[-1] / 2)]
    ok &= np.abs(cy - line) <= CAP["line_tol"]
    m = np.isin(lab_, idx[ok])
    if m.sum() < CAP["min_px"]:
        return empty
    return m


def stroke_width_from_profile(prof, ref_d=8):
    """prof[i] = median limited Y of the ring i+1 px outside a fill mask. The stroke width is
    the distance where Y has risen half-way from its darkest ring (within 6 px) to the ring
    at ref_d px (half-rise, interpolated). Sharp stroke on a bright ground -> the stroke's outer
    edge; stroke plus soft shadow -> stroke plus the shadow's inner half. NaN without contrast."""
    prof = np.asarray(prof, float)
    if len(prof) < ref_d:
        return float("nan")
    i0 = int(np.argmin(prof[:6]))
    lo, ref = prof[i0], prof[ref_d - 1]
    if ref - lo < 8:
        return float("nan")
    half = lo + (ref - lo) / 2.0
    for i in range(i0 + 1, ref_d):
        if prof[i] >= half:
            p0 = prof[i - 1]
            return float(i + (half - p0) / max(1e-6, prof[i] - p0))
    return float(ref_d)


def caption_geometry(rgb, m, y0):
    """Per-frame caption numbers from the fill mask m (rows y0..): box, centre, stroke width
    (half-rise of the ring-median luma outside the fill, px at 720), fill and stroke colours."""
    ys, xs = np.nonzero(m)
    if len(xs) == 0:
        return None
    band = rgb[y0:y0 + m.shape[0]]
    Y = ylim(luma(band))
    dist = ndimage.distance_transform_edt(~m)
    rings = [(dist > d - 0.5) & (dist <= d + 0.5) for d in range(1, 13)]
    prof = [float(np.median(Y[r])) if r.any() else float("nan") for r in rings]
    sw = stroke_width_from_profile(prof)
    core = cv2.erode(m.astype(np.uint8), _disk(1)) > 0
    if core.sum() < 10:
        core = m
    fill = np.median(band[core], axis=0)
    smax = 2.0 if math.isnan(sw) else max(2.0, sw - 0.5)
    sring = (dist >= 1.5) & (dist <= smax)
    stroke = np.median(band[sring], axis=0) if sring.sum() >= 10 else np.array([np.nan] * 3)
    return {"cap_px": int(len(xs)), "cap_x0": int(xs.min()), "cap_x1": int(xs.max()),
            "cap_y0": int(ys.min() + y0), "cap_y1": int(ys.max() + y0),
            "cap_cx": float((xs.min() + xs.max()) / 2.0), "cap_cy": float((ys.min() + ys.max()) / 2.0 + y0),
            "cap_w": int(xs.max() - xs.min() + 1), "cap_h": int(ys.max() - ys.min() + 1),
            "cap_stroke_w": round(sw, 2) if not math.isnan(sw) else None, "cap_fill": rgb2hex(fill),
            "cap_stroke": rgb2hex(stroke) if not np.isnan(stroke).any() else ""}


# --------------------------------------------------------------------------- flow


def flow_stats(g0, g1, keep_s):
    """Farneback flow g0->g1 on 270x480 gray (E30 parameters). Returns px/frame at 720 wide:
    median dx, dy; div = mean radial component; curl = mean tangential component (clockwise
    positive in image coordinates); resid = std of the residual after a similarity fit
    (parallax); mag = mean |flow|; zoom = similarity scale change per frame (unitless)."""
    f = cv2.calcOpticalFlowFarneback(g0, g1, None, 0.5, 3, 15, 3, 5, 1.2, 0)
    H, W = g0.shape
    ys, xs = np.mgrid[0:H, 0:W].astype(np.float32)
    rx, ry = xs - W / 2.0, ys - H / 2.0
    k = keep_s
    u, v = f[..., 0][k], f[..., 1][k]
    rxk, ryk = rx[k], ry[k]
    rr = np.sqrt(rxk ** 2 + ryk ** 2) + 1e-6
    radial = (u * rxk + v * ryk) / rr
    tang = (-u * ryk + v * rxk) / rr
    A = np.stack([np.ones_like(u), np.zeros_like(u), rxk, -ryk], 1)
    B = np.stack([np.zeros_like(v), np.ones_like(v), ryk, rxk], 1)
    M = np.concatenate([A, B])
    y = np.concatenate([u, v])
    p, *_ = np.linalg.lstsq(M, y, rcond=None)
    res = y - M @ p
    s = FLOW_SCALE
    return {"dx": float(np.median(u)) * s, "dy": float(np.median(v)) * s, "div": float(radial.mean()) * s,
            "curl": float(tang.mean()) * s, "resid": float(res.std()) * s, "mag": float(np.hypot(u, v).mean()) * s,
            "zoom": float(p[2])}


# --------------------------------------------------------------------------- dissolves (E28)


def alpha_curve(G, first, last, keep=None):
    """alpha(n) = <F(n)-B, A-B>/<A-B, A-B> with A = frame first-1, B = frame last+1, for
    n = first-1 .. last+1 (so the ends read 1 and 0). G: gray stack (N,480,270)."""
    A = G[first - 1].astype(np.float32)
    B = G[last + 1].astype(np.float32)
    d = A - B
    if keep is not None:
        d = d * keep
    den = float((d * d).sum())
    if den < 1e-3:
        return None
    out = []
    for n in range(first - 1, last + 2):
        out.append(float(((G[n].astype(np.float32) - B) * d).sum() / den))
    return out


def refine_dissolve(G, c, keep=None, lo=0.04, hi=0.96, maxw=20):
    """Find the blended run around centre c: iterate A=F(first-1), B=F(last+1) until the run of
    frames with lo < alpha < hi around c is stable. Returns (first, last, alpha list, fit)."""
    N = len(G)
    first, last = c - 2, c + 2
    for _ in range(8):
        if first < 1 or last > N - 2:
            return None
        A = G[first - 1].astype(np.float32)
        B = G[last + 1].astype(np.float32)
        d = A - B
        if keep is not None:
            d = d * keep
        den = float((d * d).sum())
        if den < 1e-3:
            return None
        a = {}
        for n in range(max(1, c - maxw), min(N - 1, c + maxw + 1)):
            a[n] = float(((G[n].astype(np.float32) - B) * d).sum() / den)
        if not (lo < a.get(c, -1) < hi):
            return None
        f2 = c
        while f2 - 1 in a and lo < a[f2 - 1] < hi:
            f2 -= 1
        l2 = c
        while l2 + 1 in a and lo < a[l2 + 1] < hi:
            l2 += 1
        if (f2, l2) == (first, last):
            break
        first, last = f2, l2
    if first < 1 or last > N - 2:
        return None
    curve = alpha_curve(G, first, last, keep)
    if curve is None:
        return None
    A = G[first - 1].astype(np.float32)
    B = G[last + 1].astype(np.float32)
    rms_ab = float(np.sqrt(((A - B) ** 2).mean())) + 1e-6
    res = []
    for i, n in enumerate(range(first, last + 1)):
        al = curve[i + 1]
        r = G[n].astype(np.float32) - (al * A + (1 - al) * B)
        res.append(float(np.sqrt((r ** 2).mean())) / rms_ab)
    return first, last, curve, float(np.mean(res)) if res else 1.0


# --------------------------------------------------------------------------- extract

FRAME_COLS = ["n", "t", "yavg", "yavg_u", "satavg", "satavg_u", "huemed", "glow", "sharp",
              "lab_l", "lab_a", "lab_b", "scene", "scene_m", "scdet", "ydif", "ydif_m",
              "blend_r", "blend_dab", "dx", "dy", "div", "curl", "resid", "mag", "zoom",
              "cap_px", "cap_x0", "cap_x1", "cap_y0", "cap_y1", "cap_cx", "cap_cy", "cap_w", "cap_h",
              "cap_stroke_w", "cap_fill", "cap_stroke", "cap_d", "wm_boxes"]


def _fmt(v):
    if v is None:
        return ""
    if isinstance(v, float):
        if math.isnan(v):
            return ""
        return "%.4f" % v if abs(v) < 1000 else "%.1f" % v
    return str(v)


def caption_rows(mask):
    b = mask.band()
    if b:
        return max(0, b[1] - CAP["search_margin"]), min(FH, b[1] + b[3] + CAP["search_margin"])
    return int(0.55 * FH), int(0.85 * FH)


def extract(path, outdir, mask_path=None, timemap_path=None, quiet=False):
    t0 = time.time()
    src = Source(path)
    tm = TimeMap(timemap_path) if timemap_path else None
    mk = Mask(mask_path, tm)
    os.makedirs(outdir, exist_ok=True)
    pts = src.pts()
    cy0, cy1 = caption_rows(mk)
    rows, G, TH, capm = [], [], [], []
    prev = {}
    for n, rgb in src.iter_frames():
        keep = mk.keep(n)
        wmb = mk.boxes(n)
        r = {"n": n, "t": pts[len(rows)] if len(rows) < len(pts) else n / FPS}
        Yf = luma(rgb)
        Yl = ylim(Yf)
        r["yavg"] = float(Yl[keep].mean())
        r["yavg_u"] = float(Yl.mean())
        half = cv2.resize(rgb, (FW // 2, FH // 2), interpolation=cv2.INTER_AREA)
        keep_h = small_keep(keep, FW // 2, FH // 2)
        sat, hue = sat_hue(half)
        r["satavg"] = float(sat[keep_h].mean())
        r["satavg_u"] = float(sat.mean())
        r["huemed"] = float(np.median(hue[keep_h]))
        r["glow"] = float((Yl[keep] > 235).mean() * 100.0)
        lap = cv2.Laplacian(Yf, cv2.CV_32F, ksize=3)
        keep_e = cv2.erode(keep.astype(np.uint8), _disk(2)) > 0
        r["sharp"] = float(np.log10(lap[keep_e].var() + 1e-9))
        th = cv2.resize(rgb, (T_W, T_H), interpolation=cv2.INTER_AREA)
        TH.append(th)
        keep_t = small_keep(keep, T_W, T_H)
        lab = skcolor.rgb2lab(th / 255.0)
        r["lab_l"], r["lab_a"], r["lab_b"] = [float(v) for v in lab[keep_t].mean(0)]
        g = np.clip(np.round(cv2.resize(Yf, (G_W, G_H), interpolation=cv2.INTER_AREA)), 0, 255).astype(np.uint8)
        G.append(g)
        keep_g = small_keep(keep, G_W, G_H)
        # edit scores (ffmpeg select/scdet formulas on RGB; YDIF as signalstats)
        if "rgb" in prev:
            ad = cv2.absdiff(rgb, prev["rgb"])
            sad = float(ad.sum(dtype=np.int64))
            mafd = sad / ad.size
            sad_m = float(ad[keep].sum(dtype=np.int64))
            mafd_m = sad_m / (keep.sum() * 3)
            diff = abs(mafd - prev["mafd"]) if prev.get("mafd") is not None else mafd
            diff_m = abs(mafd_m - prev["mafd_m"]) if prev.get("mafd_m") is not None else mafd_m
            r["scene"] = min(1.0, max(0.0, min(mafd, diff) / 100.0))
            r["scene_m"] = min(1.0, max(0.0, min(mafd_m, diff_m) / 100.0))
            ms = mafd * 100.0 / 256.0
            ds = abs(ms - prev["mafd"] * 100.0 / 256.0) if prev.get("mafd") is not None else ms
            r["scdet"] = min(100.0, max(0.0, min(ms, ds)))
            yd = np.abs(Yl - prev["Yl"])
            r["ydif"] = float(yd.mean())
            r["ydif_m"] = float(yd[keep].mean())
            prev["mafd"], prev["mafd_m"] = mafd, mafd_m
            r.update(flow_stats(prev["g"], g, keep_g))
        else:
            for k in ("scene", "scene_m", "scdet", "ydif", "ydif_m", "dx", "dy", "div", "curl", "resid", "mag", "zoom"):
                r[k] = None
        # captions
        m = caption_mask(rgb, cy0, cy1, wmb)
        geo = caption_geometry(rgb, m, cy0)
        if geo:
            r.update(geo)
        else:
            r.update({"cap_px": 0})
        if "capm" in prev:
            u = (m | prev["capm"]).sum()
            r["cap_d"] = float((m ^ prev["capm"]).sum() / u) if u > 20 else 0.0
        else:
            r["cap_d"] = 0.0
        capm.append(np.packbits(m))
        r["wm_boxes"] = len(wmb)
        prev.update({"rgb": rgb, "Yl": Yl, "g": g, "capm": m})
        rows.append(r)
        if not quiet and n % 300 == 0:
            print("extract: frame %d (%.0f s)" % (n, time.time() - t0), flush=True)
    N = len(rows)
    G = np.stack(G)
    TH = np.stack(TH)
    # dissolve test (cands.py): residual of F(n) against the mean of F(n-6), F(n+6)
    Gf = G.astype(np.float32)
    k = 6
    for n in range(N):
        if k <= n < N - k:
            a, b, c = Gf[n - k], Gf[n + k], Gf[n]
            rr = np.abs(c - 0.5 * (a + b)).mean()
            da, db = np.abs(c - a).mean(), np.abs(c - b).mean()
            rows[n]["blend_r"] = float(rr / max(1e-6, min(da, db)))
            rows[n]["blend_dab"] = float(np.abs(a - b).mean())
        else:
            rows[n]["blend_r"], rows[n]["blend_dab"] = None, None
    np.save(os.path.join(outdir, "g270.npy"), G)
    np.save(os.path.join(outdir, "thumbs.npy"), TH)
    with open(os.path.join(outdir, "frames.csv"), "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(FRAME_COLS)
        for r in rows:
            w.writerow([_fmt(r.get(c)) for c in FRAME_COLS])
    cards = segment_cards(rows)
    write_cards(outdir, cards, rows, capm, cy0, cy1)
    keep_c = small_keep(mk.keep(0) if not mk.band() else _band_keep(mk), G_W, G_H)
    edits = detect_edits(rows, G, keep_c)
    write_edits(outdir, edits)
    meta = dict(src.meta)
    meta.update({"frames": N, "N": N, "first_pts": rows[0]["t"] if rows else None,
                 "pts_gap_min": float(np.min(np.diff(pts))) if len(pts) > 1 else None,
                 "pts_gap_max": float(np.max(np.diff(pts))) if len(pts) > 1 else None,
                 "mask": os.path.abspath(mask_path) if mask_path else None, "mask_sha256": mk.sha,
                 "timemap": os.path.abspath(timemap_path) if timemap_path else None,
                 "caption_search_rows": [cy0, cy1], "cap_rule": CAP, "cards_rule": CARDS_RULE, "version": VERSION,
                 "seconds": round(time.time() - t0, 1)})
    with open(os.path.join(outdir, "meta.json"), "w") as f:
        json.dump(meta, f, indent=1)
    if not quiet:
        print("extract: %d frames, %d cards, %d edit candidates, %.0f s -> %s" % (N, len(cards), len(edits), time.time() - t0, outdir))
    return meta


def _band_keep(mk):
    k = np.ones((FH, FW), bool)
    x, y, w, h = mk.band()
    k[y:y + h, x:x + w] = False
    return k


def read_frames_csv(path):
    rows = []
    with open(path) as f:
        for r in csv.DictReader(f):
            d = {}
            for k, v in r.items():
                if v == "":
                    d[k] = None
                elif k in ("cap_fill", "cap_stroke"):
                    d[k] = v
                else:
                    try:
                        d[k] = int(v) if re.match(r"^-?\d+$", v) else float(v)
                    except ValueError:
                        d[k] = v
            rows.append(d)
    return rows


# --------------------------------------------------------------------------- caption cards (E40)
CAMERA_LAG_RULE = ("speeds, curve r and direction compare the candidate at the lag within the start/end Pass tolerance "
                   "that minimises the mean |speed difference| (ties: the smaller lag)")
REL_SLACK_RULE = ("rel kinds with pass_abs / close_abs: Pass when |c - o| <= max(pass x max(|o|, floor), pass_abs), "
                  "Close likewise; abs kinds with pass_rel / close_rel: bound = max(pass, pass_rel x |o|)")
SPEED_CENTRE_RULE = ("median_speed = interquartile mean (mean of the middle half) of the beat's 5-frame median-filtered "
                     "speed curve on both films; a plain median jumps when it falls on a gap of a spiky curve")


def _iqm(x):
    """Interquartile mean: mean of the values between the 25th and 75th rank (SPEED_CENTRE_RULE)."""
    x = np.sort(np.asarray(x, float))
    k = len(x) // 4
    return float(np.mean(x[k:len(x) - k])) if len(x) - 2 * k > 0 else float(np.mean(x))


CAMERA_ONSET_RULE = ("beat onset/end against 25 % of the beat's peak speed: rule A = first up-crossing / last down-crossing "
                     "in the window, rule B = start/end of the run (1-frame dips closed) holding the original's peak frame; "
                     "the original's zone spans both values and the frames round each where the speed is within 25 % of the "
                     "threshold; the candidate's value by either rule is scored as frames outside that zone")
CARD_SPLIT = 0.6
CARD_POP = (0.8, 1.15)
CARDS_RULE = "2: frame 0 opens a card; pop merge only for width ratio 0.8-1.15; a 1-frame card kept when a card follows at once"


def segment_cards(rows, split=CARD_SPLIT, merge=2, min_len=2, pop=CARD_POP):
    """Cards from per-frame caption masks: a boundary where the caption appears/disappears or
    the XOR/union distance to the previous frame exceeds 0.6. A boundary within 2 frames of the
    previous one (frame 0 counts as one when a caption is on screen) is the pop animation and
    merges into it, but only while the caption width changes by a pop step (ratio 0.8-1.15 to
    the previous frame); a larger jump is a new card. Runs shorter than 2 frames are dropped,
    except a run that another card follows at once (a 1-frame card). Returns [(start, end)]."""
    N = len(rows)
    pres = [bool(r.get("cap_px")) and r["cap_px"] > 0 for r in rows]
    bounds = []
    last = 0 if N and pres[0] else None
    for n in range(1, N):
        b = pres[n] != pres[n - 1] or (pres[n] and pres[n - 1] and (rows[n].get("cap_d") or 0) > split)
        if not b:
            continue
        if last is not None and n - last <= merge and pres[n] == pres[last]:
            if not pres[n]:
                continue
            w0, w1 = rows[n - 1].get("cap_w"), rows[n].get("cap_w")
            if not (w0 and w1) or pop[0] <= w1 / float(w0) <= pop[1]:
                continue
        bounds.append(n)
        last = n
    edges = [0] + bounds + [N]
    cards = []
    for a, b in zip(edges[:-1], edges[1:]):
        if not pres[a]:
            continue
        if b - a >= min_len or (a > 0 and b < N and pres[b]):
            cards.append((a, b - 1))
    return cards


def recard(src_path, outdir, mask_path=None, timemap_path=None, quiet=False):
    """Re-segment the cards of an existing extract (frames.csv) with the current CARDS_RULE and
    rewrite cards.csv and card_masks.npz; only the cards' middle frames are decoded again."""
    rows = read_frames_csv(os.path.join(outdir, "frames.csv"))
    with open(os.path.join(outdir, "meta.json")) as f:
        meta = json.load(f)
    cy0, cy1 = meta["caption_search_rows"]
    mk = Mask(mask_path, TimeMap(timemap_path) if timemap_path else None)
    cards = segment_cards(rows)
    mids = {(min(b, a + 2) + b) // 2 for a, b in cards}
    capm = {}
    for n, rgb in Source(src_path).iter_frames(mids):
        capm[n] = np.packbits(caption_mask(rgb, cy0, cy1, mk.boxes(n)))
    write_cards(outdir, cards, rows, capm, cy0, cy1)
    meta["cards_rule"] = CARDS_RULE
    with open(os.path.join(outdir, "meta.json"), "w") as f:
        json.dump(meta, f, indent=1)
    if not quiet:
        print("recard: %d cards -> %s" % (len(cards), outdir))
    return cards


CARD_COLS = ["card", "start", "end", "frames", "cx", "cy", "w", "h", "stroke_w", "fill", "stroke",
             "pop0", "pop1", "pop2", "pop3", "mid"]


def write_cards(outdir, cards, rows, capm, cy0, cy1):

    out, masks = [], {}
    for i, (a, b) in enumerate(cards):
        cid = "C%03d" % (i + 1)
        s = min(b, a + 2)
        sel = [rows[n] for n in range(s, b + 1) if rows[n].get("cap_px")]
        if not sel:
            sel = [rows[n] for n in range(a, b + 1) if rows[n].get("cap_px")]
        med = lambda k: float(np.median([r[k] for r in sel if r.get(k) is not None])) if sel else None
        fills = [hex2rgb(r["cap_fill"]) for r in sel if r.get("cap_fill")]
        strokes = [hex2rgb(r["cap_stroke"]) for r in sel if r.get("cap_stroke")]
        wmed = med("cap_w") or 1.0
        pops = []
        for j in range(4):
            n = a + j
            pops.append(round(rows[n]["cap_w"] / wmed, 3) if n <= b and rows[n].get("cap_w") else "")
        mid = (s + b) // 2
        masks[cid] = capm[mid]
        out.append({"card": cid, "start": a, "end": b, "frames": b - a + 1, "cx": med("cap_cx"), "cy": med("cap_cy"),
                    "w": med("cap_w"), "h": med("cap_h"), "stroke_w": med("cap_stroke_w"),
                    "fill": rgb2hex(np.median(fills, 0)) if fills else "",
                    "stroke": rgb2hex(np.median(strokes, 0)) if strokes else "",
                    "pop0": pops[0], "pop1": pops[1], "pop2": pops[2], "pop3": pops[3], "mid": mid})
    with open(os.path.join(outdir, "cards.csv"), "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=CARD_COLS)
        w.writeheader()
        for r in out:
            w.writerow({k: _fmt(v) for k, v in r.items()})
    np.savez_compressed(os.path.join(outdir, "card_masks.npz"), rows=np.array([cy0, cy1]), **masks)
    return out


def card_mask(npz, cid):
    y0, y1 = [int(v) for v in npz["rows"]]
    bits = np.unpackbits(npz[cid])[: (y1 - y0) * FW]
    m = np.zeros((FH, FW), bool)
    m[y0:y1] = bits.reshape(y1 - y0, FW).astype(bool)
    return m


def read_csv(path):
    with open(path) as f:
        return list(csv.DictReader(f))


# --------------------------------------------------------------------------- edit detector
WHIP_CENTRE_RULE = "a whip's frame is the peak of the 3-frame mean of the flow magnitude in the match window (both films)"
EDIT = {"cut_scene": 0.12, "cut_ratio": 3.0, "cut_ydif": 12.0, "dis_dab": 14.0, "dis_ratio": 0.6,
        "dis_fit": 0.35, "dis_fit_known": 0.45, "flash_dy": 25.0, "whip_mag": 60.0}


def _locmed(a, i, w=15):
    lo, hi = max(0, i - w), min(len(a), i + w + 1)
    v = [x for x in a[lo:hi] if x is not None]
    return float(np.median(v)) if v else 0.0


def detect_edits(rows, G, keep_g=None):
    """Automatic edit candidates, the same rule for every film:
    dissolve: blend residual ratio < 0.6 with endpoints apart (dab > 14) at a local minimum,
              refined by the alpha iteration; kept if >= 2 blended frames and fit < 0.35;
    cut:      masked scene score a local peak >= 0.12 and >= 3x its 31-frame median, or a
              masked YDIF local peak >= 12 and >= 3x its median, outside any dissolve;
    flash:    masked YAVG >= 25 above its 11-frame median for <= 3 frames;
    whip:     a cut candidate whose flow magnitude is >= 60 px/f at 720 (fast pan, not a cut)."""
    N = len(rows)
    sc = [r.get("scene_m") or 0.0 for r in rows]
    yd = [r.get("ydif_m") or 0.0 for r in rows]
    br = [r.get("blend_r") for r in rows]
    dab = [r.get("blend_dab") for r in rows]
    mag = [r.get("mag") or 0.0 for r in rows]
    Gf = G
    out = []
    used = np.zeros(N, bool)
    for n in range(7, N - 7):
        if br[n] is None or dab[n] is None:
            continue
        if dab[n] > EDIT["dis_dab"] and br[n] < EDIT["dis_ratio"] and \
                (br[n - 1] is None or br[n] <= br[n - 1]) and (br[n + 1] is None or br[n] <= br[n + 1]):
            if used[n]:
                continue
            ref = refine_dissolve(Gf, n, keep_g)
            if ref is None:
                continue
            first, last, curve, fit = ref
            if last - first + 1 < 2 or fit > EDIT["dis_fit"]:
                continue
            if used[first:last + 1].any():
                continue
            used[max(0, first - 1):last + 2] = True
            out.append({"type": "dissolve", "first": first, "last": last, "centre": (first + last) / 2.0,
                        "score": round(1 - fit, 3), "sources": "blend", "alpha": curve})
    for n in range(1, N - 1):
        s_ok = sc[n] >= EDIT["cut_scene"] and sc[n] >= sc[n - 1] and sc[n] >= sc[n + 1] and \
            sc[n] >= EDIT["cut_ratio"] * max(1e-4, _locmed(sc, n))
        y_ok = yd[n] >= EDIT["cut_ydif"] and yd[n] >= yd[n - 1] and yd[n] >= yd[n + 1] and \
            yd[n] >= EDIT["cut_ratio"] * max(1e-4, _locmed(yd, n))
        if (s_ok or y_ok) and not used[n]:
            typ = "whip" if mag[n] >= EDIT["whip_mag"] else "cut"
            src = "+".join(s for s, ok in (("scene", s_ok), ("ydif", y_ok)) if ok)
            out.append({"type": typ, "first": n, "last": n, "centre": float(n), "score": round(sc[n], 4),
                        "sources": src, "alpha": None})
            used[n] = True
    ya = [r.get("yavg") or 0.0 for r in rows]
    n = 1
    while n < N - 1:
        if ya[n] - _locmed(ya, n, 5) >= EDIT["flash_dy"]:
            m = n
            while m + 1 < N and ya[m + 1] - _locmed(ya, m + 1, 5) >= EDIT["flash_dy"]:
                m += 1
            if m - n + 1 <= 3 and not used[n:m + 1].any():
                out.append({"type": "flash", "first": n, "last": m, "centre": (n + m) / 2.0,
                            "score": round(ya[n] - _locmed(ya, n, 5), 2), "sources": "yavg", "alpha": None})
            n = m + 1
        else:
            n += 1
    out.sort(key=lambda e: e["centre"])
    for i, e in enumerate(out):
        e["id"] = "X%03d" % (i + 1)
    return out


def write_edits(outdir, edits):
    with open(os.path.join(outdir, "edits_auto.csv"), "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["id", "type", "first", "last", "centre", "length", "score", "sources"])
        for e in edits:
            w.writerow([e["id"], e["type"], e["first"], e["last"], "%.1f" % e["centre"], e["last"] - e["first"] + 1,
                        e["score"], e["sources"]])
    with open(os.path.join(outdir, "alpha.csv"), "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["id", "n", "alpha"])
        for e in edits:
            if e.get("alpha"):
                for i, a in enumerate(e["alpha"]):
                    w.writerow([e["id"], e["first"] - 1 + i, "%.4f" % a])


# --------------------------------------------------------------------------- image measurements
# Every helper below runs identically on the original and on a candidate frame.


def edge_spread(Yf, x, y, angle_deg, half_len=12, half_w=4, step=0.25):
    """10-90 % edge-spread width (px at 720) of the edge through (x, y). angle_deg is the
    direction ACROSS the edge (the profile direction; 0 = +x, 90 = +y). The profile is the
    mean of 2*half_w+1 parallel lines. Returns (width, contrast, profile_centre_offset)."""
    th = math.radians(angle_deg)
    ux, uy = math.cos(th), math.sin(th)
    vx, vy = -uy, ux
    ts = np.arange(-half_len, half_len + step / 2, step)
    prof = np.zeros_like(ts)
    for k in range(-half_w, half_w + 1):
        xs = x + ts * ux + k * vx
        ys = y + ts * uy + k * vy
        prof += ndimage.map_coordinates(Yf, [ys, xs], order=1, mode="nearest")
    prof /= (2 * half_w + 1)
    m = max(2, int(round(2 / step)))
    lo, hi = float(np.mean(prof[:m])), float(np.mean(prof[-m:]))
    if abs(hi - lo) < 4:
        return float("nan"), abs(hi - lo), 0.0
    p = (prof - lo) / (hi - lo)
    g = np.gradient(p)
    ic = int(np.argmax(g))

    def cross(level):
        j = ic
        if p[ic] < level:
            while j < len(p) - 1 and p[j] < level:
                j += 1
        else:
            while j > 0 and p[j] >= level:
                j -= 1
            j += 1
        j = min(max(j, 1), len(p) - 1)
        a, b = p[j - 1], p[j]
        return ts[j - 1] + (level - a) / (b - a) * step if b != a else ts[j]
    return float(abs(cross(0.9) - cross(0.1))), abs(hi - lo), float(ts[ic])


def grad_ratio(Yf, angle_deg, box=None, keep=None):
    """Gradient energy across / along a direction (motion-blur estimator)."""
    if box is not None:
        x, y, w, h = [int(v) for v in box]
        Yf = Yf[y:y + h, x:x + w]
        if keep is not None:
            keep = keep[y:y + h, x:x + w]
    gx = cv2.Sobel(Yf, cv2.CV_32F, 1, 0, ksize=3)
    gy = cv2.Sobel(Yf, cv2.CV_32F, 0, 1, ksize=3)
    th = math.radians(angle_deg)
    ga = gx * math.cos(th) + gy * math.sin(th)
    gc = -gx * math.sin(th) + gy * math.cos(th)
    if keep is not None:
        k = cv2.erode(keep.astype(np.uint8), _disk(2)) > 0
        ga, gc = ga[k], gc[k]
    return float((gc ** 2).mean() / max(1e-9, (ga ** 2).mean()))


def line_kernel(L, angle_deg):
    L = max(1.0, float(L))
    n = int(math.ceil(L)) | 1
    n += 2
    k = np.zeros((n, n), np.float32)
    c = n // 2
    th = math.radians(angle_deg)
    for t in np.linspace(-(L - 1) / 2, (L - 1) / 2, max(2, int(L * 4))):
        xx, yy = c + t * math.cos(th), c + t * math.sin(th)
        x0, y0 = int(math.floor(xx)), int(math.floor(yy))
        fx, fy = xx - x0, yy - y0
        for dx, dy, wgt in ((0, 0, (1 - fx) * (1 - fy)), (1, 0, fx * (1 - fy)), (0, 1, (1 - fx) * fy), (1, 1, fx * fy)):
            if 0 <= x0 + dx < n and 0 <= y0 + dy < n:
                k[y0 + dy, x0 + dx] += wgt
    return k / k.sum()


def motion_blur(Yf, L, angle_deg):
    if L < 1:
        return Yf.copy()
    return cv2.filter2D(Yf, -1, line_kernel(L, angle_deg), borderType=cv2.BORDER_REFLECT)


def _curve_for(curve, angle):
    """The calibration curve for an angle: the nearest per-angle curve (mod 180) if stored."""
    per = curve.get("per_angle")
    if per and angle is not None:
        best = min(per, key=lambda a: min(abs((float(a) - angle) % 180), 180 - abs((float(a) - angle) % 180)))
        return per[best]
    return curve["ratio"]


def blur_length(ratio, curve, angle=None):
    """Invert a calibration curve {'L': [...], 'ratio': [...], 'per_angle': {...}}."""
    Ls = np.asarray(curve["L"], float)
    rs = np.maximum.accumulate(np.asarray(_curve_for(curve, angle), float))
    if ratio <= rs[0]:
        return 0.0
    if ratio >= rs[-1]:
        return float(Ls[-1])
    return float(np.interp(ratio, rs, Ls))


def blur_len_acf(Yf, angle_deg, box=None, keep=None, maxlen=48):
    """Alternative blur-length estimator (no calibration): rotate so the blur runs along +x,
    take the x-derivative, and return the lag (px at 720) of the most negative normalised
    autocorrelation in 2..maxlen (a linear blur of length L puts a negative peak at lag L)."""
    if box is not None:
        x, y, w, h = [int(v) for v in box]
        Yf = Yf[y:y + h, x:x + w]
        keep = keep[y:y + h, x:x + w] if keep is not None else None
    h, w = Yf.shape
    M = cv2.getRotationMatrix2D((w / 2.0, h / 2.0), angle_deg, 1.0)
    R_ = cv2.warpAffine(np.ascontiguousarray(Yf, np.float32), M, (w, h), flags=cv2.INTER_LINEAR)
    valid = np.ones((h, w), np.uint8) if keep is None else keep.astype(np.uint8)
    Vm = cv2.warpAffine(valid, M, (w, h), flags=cv2.INTER_NEAREST)
    Vm = cv2.erode(Vm, np.ones((3, 5), np.uint8)) > 0
    d = np.diff(R_, axis=1)
    Vd = Vm[:, 1:] & Vm[:, :-1]
    if Vd.sum() < 1000:
        return float("nan")
    d = np.where(Vd, d - d[Vd].mean(), 0.0)
    den = float((d * d).sum())
    ac = np.array([(d[:, :-k] * d[:, k:]).sum() / den for k in range(1, maxlen + 1)])
    k = int(np.argmin(ac[1:])) + 2
    if 2 <= k < maxlen:
        y0, y1, y2 = ac[k - 2], ac[k - 1], ac[k]
        dd = y0 - 2 * y1 + y2
        return float(k + (0.5 * (y0 - y2) / dd if dd != 0 else 0.0))
    return float(k)


def _grad(Yf):
    Yb = cv2.GaussianBlur(np.asarray(Yf, np.float32), (0, 0), 1.0)
    gx = cv2.Sobel(Yb, cv2.CV_32F, 1, 0, ksize=3)
    gy = cv2.Sobel(Yb, cv2.CV_32F, 0, 1, ksize=3)
    return gx, gy


def find_line(Yf, seg, corridor=24, max_dangle=15, min_px=20):
    """Straight edge near a reference segment (x1,y1,x2,y2): inside a corridor of +-corridor px,
    take edge pixels (gradient magnitude >= max(8, 70th percentile)) whose edge direction lies
    within +-max_dangle of the reference, then fit a line by gradient-weighted PCA (total least
    squares). Returns (x1,y1,x2,y2,angle_deg 0..180) or None."""
    x1, y1, x2, y2 = [float(v) for v in seg]
    ref = math.degrees(math.atan2(y2 - y1, x2 - x1)) % 180
    m = np.zeros(Yf.shape, np.uint8)
    cv2.line(m, (int(round(x1)), int(round(y1))), (int(round(x2)), int(round(y2))), 255, 2 * corridor + 1)
    gx, gy = _grad(Yf)
    g = np.hypot(gx, gy)
    inside = m > 0
    if not inside.any():
        return None
    thr = max(8.0, float(np.percentile(g[inside], 70)))
    edge_dir = (np.degrees(np.arctan2(gy, gx)) + 90.0) % 180
    da = np.abs(edge_dir - ref)
    da = np.minimum(da, 180 - da)
    sel = inside & (g >= thr) & (da <= max_dangle)
    ys, xs = np.nonzero(sel)
    if len(xs) < min_px:
        return None
    w = g[sel].astype(np.float64)
    cx, cy = np.average(xs, weights=w), np.average(ys, weights=w)
    X = np.stack([xs - cx, ys - cy], 1)
    C = (X * w[:, None]).T @ X / w.sum()
    ev, evec = np.linalg.eigh(C)
    d = evec[:, 1]
    t = X @ d
    ang = math.degrees(math.atan2(d[1], d[0])) % 180
    return [float(cx + t.min() * d[0]), float(cy + t.min() * d[1]), float(cx + t.max() * d[0]), float(cy + t.max() * d[1]), ang]


def line_intersection(l1, l2):
    x1, y1, x2, y2 = l1[:4]
    x3, y3, x4, y4 = l2[:4]
    d = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4)
    if abs(d) < 1e-9:
        return None
    px = ((x1 * y2 - y1 * x2) * (x3 - x4) - (x1 - x2) * (x3 * y4 - y3 * x4)) / d
    py = ((x1 * y2 - y1 * x2) * (y3 - y4) - (y1 - y2) * (x3 * y4 - y3 * x4)) / d
    return px, py


def horizon_y(Yf, y_ref, span=0.10, max_dangle=10):
    """Row (y, px at 720x1280) of the strongest horizontal edge within +-span*1280 of y_ref:
    per row, the sum of gradient magnitude of pixels whose edge direction is within
    +-max_dangle of horizontal, smoothed over 5 rows; None if the band has no such edge."""
    h = int(span * FH)
    y0, y1 = max(0, int(y_ref) - h), min(FH, int(y_ref) + h + 1)
    gx, gy = _grad(Yf[max(0, y0 - 3):min(FH, y1 + 3)])
    off = y0 - max(0, y0 - 3)
    gx, gy = gx[off:off + (y1 - y0)], gy[off:off + (y1 - y0)]
    g = np.hypot(gx, gy)
    edge_dir = (np.degrees(np.arctan2(gy, gx)) + 90.0) % 180
    da = np.minimum(edge_dir, 180 - edge_dir)
    prof = np.where((da <= max_dangle) & (g >= 8), g, 0).sum(1)
    prof = ndimage.uniform_filter1d(prof.astype(np.float64), 5)
    if prof.max() <= 0:
        return None
    i = int(np.argmax(prof))
    if 0 < i < len(prof) - 1:
        a_, b_, c_ = prof[i - 1], prof[i], prof[i + 1]
        dd = a_ - 2 * b_ + c_
        return float(y0 + i + (0.5 * (a_ - c_) / dd if dd != 0 else 0.0))
    return float(y0 + i)


def fov_from_vps(v1, v2):
    """Vertical FOV (deg) from two orthogonal vanishing points, principal point at the centre."""
    cx, cy = FW / 2.0, FH / 2.0
    d = -((v1[0] - cx) * (v2[0] - cx) + (v1[1] - cy) * (v2[1] - cy))
    if d <= 0:
        return None
    f = math.sqrt(d)
    return math.degrees(2 * math.atan(FH / 2.0 / f))


def skeleton_points(m):
    from skimage.morphology import skeletonize
    sk = skeletonize(m)
    ys, xs = np.nonzero(sk)
    return np.stack([xs, ys], 1).astype(float), sk


def hausdorff(a, b):
    if len(a) == 0 or len(b) == 0:
        return float("inf")
    return max(directed_hausdorff(a, b)[0], directed_hausdorff(b, a)[0])


def hd95(a, b):
    """Symmetric 95th-percentile point-set distance (robust Hausdorff)."""
    if len(a) == 0 or len(b) == 0:
        return float("inf")
    from scipy.spatial import cKDTree
    da, _ = cKDTree(b).query(a)
    db, _ = cKDTree(a).query(b)
    return float(max(np.percentile(da, 95), np.percentile(db, 95)))


def palette6(rgb, keep):
    """PIL quantize(6) palette of the kept pixels -> [(rgb, share)] sorted by share."""
    px = rgb[keep].reshape(1, -1, 3)
    if px.shape[1] < 6:
        return []
    q = Image.fromarray(np.ascontiguousarray(px)).quantize(6, method=Image.Quantize.MEDIANCUT)
    pal = q.getpalette()[:18]
    cnt = sorted(q.getcolors(), reverse=True)
    tot = float(sum(c for c, _ in cnt))
    return [(np.array(pal[3 * i:3 * i + 3], float), c / tot) for c, i in cnt]


PALETTE_RULE = ("the original's PIL quantize(6) palette is applied to both films: every kept pixel goes to its nearest "
                "palette colour (Lab); palette_de = sum over the 6 cells of the original's share x CIEDE2000 between the "
                "mean Lab of the original's and the candidate's pixels in that cell (an empty candidate cell uses the "
                "candidate's nearest non-empty cell). Two independent median cuts of the same picture split differently "
                "under compression (7.2 on a CRF 28 re-encode), the shared palette does not (<= 0.42).")


def palette_cells(rgb_o, rgb_c, keep, step=3):
    """PALETTE_RULE. Returns (palette_de, orig palette [(rgb, share)], cand cells [(rgb, share)])."""
    po = palette6(rgb_o, keep)
    if not po:
        return float("nan"), [], []
    P = np.array([rgb2lab(c) for c, _ in po])
    out = []
    for F_ in (rgb_o, rgb_c):
        px = F_[keep][::step].astype(np.float64) / 255.0
        lab = skcolor.rgb2lab(px.reshape(-1, 1, 3)).reshape(-1, 3)
        a = np.argmin(((lab[:, None, :] - P[None, :, :]) ** 2).sum(2), 1)
        sh = np.bincount(a, minlength=len(P)) / float(max(1, len(a)))
        means = [lab[a == i].mean(0) if (a == i).any() else None for i in range(len(P))]
        out.append((means, sh))
    (mo, so), (mc, sc) = out
    full = [i for i in range(len(P)) if mc[i] is not None]
    if not full:
        return float("nan"), po, []
    tot = 0.0
    for i in range(len(P)):
        a_ = mo[i] if mo[i] is not None else P[i]
        if mc[i] is not None:
            d = float(de2000(a_, mc[i]))
        else:
            d = min(float(de2000(a_, mc[j])) for j in full)
        tot += po[i][1] * d
    cells = [(np.clip(skcolor.lab2rgb(np.array(mc[i], float).reshape(1, 1, 3)).reshape(3) * 255, 0, 255) if mc[i] is not None
              else np.zeros(3), float(sc[i])) for i in range(len(P))]
    return tot / max(1e-9, sum(s for _, s in po)), po, cells


def palette_de(p1, p2):
    """Share-weighted palette distance: each colour's nearest CIEDE2000 in the other palette,
    weighted by its share, averaged over both directions (two independent palettes; kept for
    reference, the grade scorer uses palette_cells / PALETTE_RULE)."""
    if not p1 or not p2:
        return float("nan")
    L1 = [rgb2lab(c) for c, _ in p1]
    L2 = [rgb2lab(c) for c, _ in p2]

    def one(La, pa, Lb):
        return sum(s * min(float(de2000(a, b)) for b in Lb) for a, (_, s) in zip(La, pa)) / max(1e-9, sum(s for _, s in pa))
    return (one(L1, p1, L2) + one(L2, p2, L1)) / 2.0


def vignette_falloff(Yl, keep):
    """Mean limited Y at r >= 0.85 over mean at r <= 0.30 (r = distance from the centre over
    the half-diagonal), kept pixels only."""
    ys, xs = np.mgrid[0:FH, 0:FW].astype(np.float32)
    r = np.hypot(xs - FW / 2.0, ys - FH / 2.0) / math.hypot(FW / 2.0, FH / 2.0)
    a = Yl[(r >= 0.85) & keep]
    b = Yl[(r <= 0.30) & keep]
    return float(a.mean() / max(1e-6, b.mean())) if len(a) and len(b) else float("nan")


def noise_std(Yf, box):
    x, y, w, h = [int(v) for v in box]
    p = Yf[y:y + h, x:x + w].astype(np.float32)
    return float((p - cv2.medianBlur(np.clip(p, 0, 255).astype(np.uint8), 3).astype(np.float32))[1:-1, 1:-1].std())


def lapvar(Yf, box):
    x, y, w, h = [int(v) for v in box]
    return float(np.log10(cv2.Laplacian(Yf[y:y + h, x:x + w], cv2.CV_32F, ksize=3).var() + 1e-9))


def comp_s(ga, gb):
    """Composition score parts on two 270x480 gray frames: SSIM of sigma-2 blurred luma at
    90x160 and dilated Canny-edge IoU at 180x320."""
    a = cv2.GaussianBlur(cv2.resize(ga.astype(np.float32), (90, 160), interpolation=cv2.INTER_AREA), (0, 0), 2)
    b = cv2.GaussianBlur(cv2.resize(gb.astype(np.float32), (90, 160), interpolation=cv2.INTER_AREA), (0, 0), 2)
    ss = float(structural_similarity(a, b, data_range=255.0))
    ea = cv2.dilate(cv2.Canny(cv2.resize(ga, (180, 320), interpolation=cv2.INTER_AREA), 50, 150), _disk(1)) > 0
    eb = cv2.dilate(cv2.Canny(cv2.resize(gb, (180, 320), interpolation=cv2.INTER_AREA), 50, 150), _disk(1)) > 0
    return ss, mask_iou(ea, eb)


OUTLINE_MIN_CONTRAST = 8.0     # stroke_width_from_profile needs ref - darkest ring >= 8 (limited Y)


def _outline_profile(rgb, m):
    Y = ylim(luma(rgb))
    dist = ndimage.distance_transform_edt(~m)
    prof = []
    for d in range(1, 13):
        r = (dist > d - 0.5) & (dist <= d + 0.5)
        prof.append(float(np.median(Y[r])) if r.any() else float("nan"))
    return prof


def outline_contrast(rgb, m, ref_d=8):
    """Luma rise from the darkest ring (within 6 px) to the ring at ref_d px outside the mask."""
    p = np.asarray(_outline_profile(rgb, m), float)
    return float(p[ref_d - 1] - np.nanmin(p[:6]))


def outline_width(rgb, m, ref_d=8):
    """Dark outline width (px at 720) around a silhouette mask: the half-rise rule of
    stroke_width_from_profile on ring-median luma."""
    Y = ylim(luma(rgb))
    dist = ndimage.distance_transform_edt(~m)
    prof = []
    for d in range(1, 13):
        r = (dist > d - 0.5) & (dist <= d + 0.5)
        prof.append(float(np.median(Y[r])) if r.any() else float("nan"))
    # the outline is dark relative to the inside of the silhouette: use the inner edge too
    return stroke_width_from_profile(prof, ref_d)


# --------------------------------------------------------------------------- audio


def ebur128(path):
    """Integrated loudness (LUFS), loudness range (LU) and true peak (dBTP) via ffmpeg."""
    p = subprocess.run(["ffmpeg", "-nostdin", "-hide_banner", "-nostats", "-i", path, "-map", "0:a:0",
                        "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True)
    t = p.stderr[p.stderr.rfind("Summary:"):] if "Summary:" in p.stderr else ""
    def g(pat):
        m = re.search(pat, t)
        return float(m.group(1)) if m else None
    return {"I": g(r"I:\s+(-?[\d.]+) LUFS"), "LRA": g(r"LRA:\s+(-?[\d.]+) LU"), "TP": g(r"Peak:\s+(-?[\d.]+) dBFS")}


def audio_onsets(path, sr=22050, hop=512):
    """Spectral-flux onset times (s) of the mono mix: log-magnitude STFT, positive flux,
    median-adaptive threshold, peak picking with a 50 ms minimum gap."""
    from scipy.signal import stft, find_peaks
    p = subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-i", path, "-map", "0:a:0", "-ac", "1", "-ar", str(sr),
                        "-f", "f32le", "-"], capture_output=True, check=True)
    x = np.frombuffer(p.stdout, np.float32)
    if len(x) < sr // 10:
        return []
    _, _, Z = stft(x, fs=sr, nperseg=2048, noverlap=2048 - hop)
    S = np.log1p(10 * np.abs(Z))
    flux = np.maximum(0, np.diff(S, axis=1)).sum(0)
    flux = np.concatenate([[0], flux])
    thr = ndimage.median_filter(flux, size=31) + 0.5 * flux.std()
    pk, _ = find_peaks(flux, height=thr, distance=max(1, int(0.05 * sr / hop)))
    return [float(i * hop / sr) for i in pk]


# --------------------------------------------------------------------------- thresholds (the 1:1 bar, draft)
# kind: abs  |cand - orig| <= v            rel  |cand - orig| / max(|orig|, floor) <= v
#       max  value <= v (a distance)       min  value >= v (IoU, r, share)
#       eq   equal / present               view a [V] judgement from --views (3/2/1)
# close None = the bar gives no Close value for that sub-metric (outside Pass -> Off).
DEFAULT_THRESHOLDS = {
    "_about": "Draft 1:1 bar from prompts/recreate-reference-video-1to1-with-clyde.md Step 2. Units: frames (f), px at 720x1280, "
              "fractions of frame width/height, CIEDE2000, LU. Freeze after Step 2.14 calibration.",
    "format": {"size": {"kind": "eq"}, "fps": {"kind": "eq"}, "cfr": {"kind": "eq"}, "vcodec": {"kind": "eq"},
               "acodec": {"kind": "eq"}, "frames": {"kind": "eq"}},
    "edits": {"present": {"kind": "eq"}, "type": {"kind": "eq"},
              "centre_f": {"kind": "abs", "pass": 1, "close": 3},
              "dissolve_len_f": {"kind": "abs", "pass": 1, "close": 2},
              "alpha_maxdiff": {"kind": "max", "pass": 0.15, "close": 0.30},
              "extra": {"kind": "eq"}, "match_window_f": 6},
    "edit_timing": {"offset_f": {"kind": "abs", "pass": 1, "close": 3}},
    "camera": {"move_dir": {"kind": "eq", "angle_tol_deg": 45},
               "start_f": {"kind": "abs", "pass": 2, "close": None}, "end_f": {"kind": "abs", "pass": 2, "close": None},
               "median_speed": {"kind": "rel", "pass": 0.20, "close": 0.40, "floor": 0.5},
               "peak_speed": {"kind": "rel", "pass": 0.20, "close": 0.40, "floor": 0.5},
               "curve_r": {"kind": "min", "pass": 0.8, "close": 0.6},
               "moving_px": 1.0, "onset_share": 0.25, "window_f": 10},
    "composition": {"iou": {"kind": "min", "pass": 0.75, "close": 0.5},
                    "size": {"kind": "max", "pass": 0.05, "close": 0.10},
                    "centroid": {"kind": "max", "pass": 0.02, "close": 0.05},
                    "horizon": {"kind": "max", "pass": 0.02, "close": 0.05},
                    "line_angle": {"kind": "max", "pass": 3.0, "close": 6.0},
                    "vp": {"kind": "max", "pass": 0.03, "close": 0.06}},
    "lens": {"fov_deg": {"kind": "abs", "pass": 3.0, "close": 6.0},
             "cam_height": {"kind": "rel", "pass": 0.10, "close": 0.20, "floor": 1e-6}},
    "dof": {"subject_esw_px": {"kind": "abs", "pass": 1.0, "close": 2.0},
            "background_esw": {"kind": "rel", "pass": 0.20, "close": 0.40, "floor": 0.5},
            "foreground_esw": {"kind": "rel", "pass": 0.20, "close": 0.40, "floor": 0.5},
            "pull_f": {"kind": "abs", "pass": 3, "close": 6}},
    "motion_blur": {"blur_len": {"kind": "rel", "pass": 0.25, "close": 0.50, "floor": 1.0},
                    "shutter": {"kind": "abs", "pass": 0.10, "close": 0.20}},
    "grade": {"thumb_de": {"kind": "max", "pass": 4.0, "close": 8.0},
              "palette_de": {"kind": "max", "pass": 6.0, "close": 12.0},
              "yavg": {"kind": "abs", "pass": 4.0, "close": 8.0},
              "satavg": {"kind": "rel", "pass": 0.10, "close": 0.20, "floor": 1.0},
              "glow": {"kind": "rel", "pass": 0.50, "close": 1.00, "floor": 0.05}},
    "lighting": {"shadow_dir_deg": {"kind": "abs", "pass": 15.0, "close": 30.0},
                 "softness": {"kind": "rel", "pass": 0.30, "close": 0.60, "floor": 1e-6},
                 "key_fill": {"kind": "rel", "pass": 0.25, "close": 0.50, "floor": 1e-6},
                 "rim": {"kind": "view"}},
    "grain_vignette": {"noise_std": {"kind": "rel", "pass": 0.30, "close": 0.60, "floor": 0.1},
                       "falloff": {"kind": "rel", "pass": 0.10, "close": 0.20, "floor": 1e-6}},
    "cast": {"present": {"kind": "eq"}, "silhouette_iou": {"kind": "min", "pass": 0.8, "close": 0.6},
             "height": {"kind": "rel", "pass": 0.05, "close": 0.10, "floor": 1.0},
             "costume_de": {"kind": "max", "pass": 5.0, "close": 10.0},
             "outline_px": {"kind": "abs", "pass": 1.0, "close": 2.0},
             "lock_sheet": {"kind": "view"}, "mouth_agree": {"kind": "min", "pass": 0.85, "close": 0.70}},
    "sets_props": {"present": {"kind": "eq"}, "box_iou": {"kind": "min", "pass": 0.7, "close": 0.5},
                   "de": {"kind": "max", "pass": 6.0, "close": 12.0},
                   "proportion": {"kind": "rel", "pass": 0.05, "close": 0.10, "floor": 1e-6}},
    "overlays": {"present": {"kind": "eq"}, "hausdorff": {"kind": "max", "pass": 0.02, "close": 0.04},
                 "width_px": {"kind": "abs", "pass": 1.0, "close": 2.0},
                 "de": {"kind": "max", "pass": 5.0, "close": 10.0},
                 "drawon_f": {"kind": "abs", "pass": 2, "close": 4},
                 "anchor_px": {"kind": "max", "pass": 2.0, "close": 4.0}},
    "vfx": {"present": {"kind": "eq"}, "start_f": {"kind": "abs", "pass": 2, "close": 4},
            "duration": {"kind": "rel", "pass": 0.20, "close": 0.40, "floor": 1.0},
            "region_iou": {"kind": "min", "pass": 0.5, "close": 0.3},
            "de": {"kind": "max", "pass": 8.0, "close": 16.0}, "on_share": 0.2},
    "captions": {"present": {"kind": "eq"}, "extra": {"kind": "eq"},
                 "start_f": {"kind": "abs", "pass": 2, "close": 4}, "end_f": {"kind": "abs", "pass": 2, "close": 4},
                 "cx": {"kind": "max", "pass": 0.01, "close": 0.03}, "cy": {"kind": "max", "pass": 0.01, "close": 0.03},
                 "cap_h": {"kind": "rel", "pass": 0.05, "close": 0.10, "floor": 1.0},
                 "stroke_px": {"kind": "abs", "pass": 1.0, "close": 2.0},
                 "fill_de": {"kind": "max", "pass": 5.0, "close": 10.0},
                 "stroke_de": {"kind": "max", "pass": 5.0, "close": 10.0},
                 "glyph_iou": {"kind": "min", "pass": 0.9, "close": 0.8}},
    "sound": {"integrated_lu": {"kind": "abs", "pass": 1.0, "close": 2.0},
              "range_lu": {"kind": "abs", "pass": 1.0, "close": 2.0},
              "true_peak": {"kind": "eq", "margin_db": 0.5, "ceiling_dbtp": -1.0},
              "bed_lu": {"kind": "abs", "pass": 2.0, "close": 4.0},
              "cues": {"kind": "min", "pass": 0.90, "close": 0.75, "pass_f": 2, "close_f": 4}},
    "phone_view": {"view": {"kind": "view"}},
}

ELEMENT = {"format": "Format", "edits": "Edits", "edit_timing": "Edit timing", "camera": "Camera beats",
           "composition": "Composition", "lens": "Lens", "dof": "Depth of field", "motion_blur": "Motion blur",
           "grade": "Grade", "lighting": "Lighting", "grain_vignette": "Grain, vignette", "cast": "Cast",
           "sets_props": "Sets and props", "overlays": "Overlays", "vfx": "VFX", "captions": "Captions",
           "sound": "Sound", "phone_view": "Phone view"}
CUTS = {"format": "both", "edits": "RT", "edit_timing": "TT", "camera": "RT", "composition": "RT", "lens": "RT",
        "dof": "RT", "motion_blur": "RT", "grade": "RT", "lighting": "RT", "grain_vignette": "RT", "cast": "RT",
        "sets_props": "RT", "overlays": "RT", "vfx": "RT", "captions": "both", "sound": "TT", "phone_view": "both"}
GATES = ("format", "edits", "edit_timing", "captions", "sound")


# --------------------------------------------------------------------------- tables of one film


class Tables:
    """The extract output of one film (frames.csv, g270.npy, thumbs.npy, cards, edits)."""

    def __init__(self, d, src_path=None):
        self.dir = d
        with open(os.path.join(d, "meta.json")) as f:
            self.meta = json.load(f)
        self.rows = read_frames_csv(os.path.join(d, "frames.csv"))
        self.idx = {r["n"]: i for i, r in enumerate(self.rows)}
        self.G = np.load(os.path.join(d, "g270.npy"), mmap_mode="r")
        self.TH = np.load(os.path.join(d, "thumbs.npy"), mmap_mode="r")
        self.cards = read_csv(os.path.join(d, "cards.csv"))
        self.card_npz = np.load(os.path.join(d, "card_masks.npz"))
        self.edits = read_csv(os.path.join(d, "edits_auto.csv"))
        self.src = Source(src_path or self.meta["path"])

    def row(self, n):
        i = self.idx.get(int(n))
        return None if i is None else self.rows[i]

    def g(self, n):
        i = self.idx.get(int(n))
        return None if i is None else np.asarray(self.G[i])

    def thumb(self, n):
        i = self.idx.get(int(n))
        return None if i is None else np.asarray(self.TH[i])

    def has(self, n):
        return int(n) in self.idx

    @property
    def N(self):
        return len(self.rows)


def ensure_tables(src_path, outdir, mask_path, timemap_path=None, force=False):
    """Reuse OUTDIR if its meta.json matches the input fingerprint, mask and tool version;
    else (re)extract."""
    src = Source(src_path)
    mp = os.path.join(outdir, "meta.json")
    msha = sha256_file(mask_path) if mask_path else None
    if not force and os.path.exists(mp):
        with open(mp) as f:
            m = json.load(f)
        if m.get("fingerprint") == src.meta["fingerprint"] and m.get("mask_sha256") == msha and \
                m.get("version") == VERSION and (m.get("timemap") or None) == (os.path.abspath(timemap_path) if timemap_path else None):
            if m.get("cards_rule") != CARDS_RULE:
                recard(src_path, outdir, mask_path, timemap_path)
            return Tables(outdir, src_path)
    extract(src_path, outdir, mask_path, timemap_path)
    return Tables(outdir, src_path)


# --------------------------------------------------------------------------- scoring context

REC_COLS = ["row", "element", "metric", "kind", "check", "sub", "frames", "orig", "cand", "value",
            "pass_thr", "close_thr", "tier", "status", "note"]


def _num(v):
    try:
        f = float(v)
        return None if math.isnan(f) else f
    except (TypeError, ValueError):
        return None


def _box(s):
    if s is None or s == "":
        return None
    if isinstance(s, (list, tuple)):
        return tuple(float(v) for v in s)
    v = [float(x) for x in re.split(r"[\s,;]+", str(s).strip()) if x]
    return tuple(v[:4]) if len(v) >= 4 else None


def _segs(s):
    if not s:
        return []
    out = []
    for part in str(s).split(";"):
        v = [float(x) for x in re.split(r"[\s,]+", part.strip()) if x]
        if len(v) >= 4:
            out.append(tuple(v[:4]))
    return out


class Ctx:
    def __init__(self, spec, spec_path, O, C, thr, cut, tm, views, only, outdir):
        self.spec, self.O, self.C, self.thr, self.cut, self.tm = spec, O, C, thr, cut, tm
        self.views, self.only, self.out = views, only, outdir
        base = os.path.dirname(os.path.abspath(spec_path))
        self.root = os.path.normpath(os.path.join(base, spec.get("root", ".")))
        self.recs = []
        self.needs = {"O": {}, "C": {}}
        self.cache = {"O": {}, "C": {}}
        self.skipped = {}
        self.Ofps = FPS

    # --- inputs
    def path(self, row, key):
        v = (row.get("inputs") or {}).get(key)
        if not v or not isinstance(v, str):
            return None
        p = v if os.path.isabs(v) else os.path.join(self.root, v)
        return p if os.path.exists(p) else None

    def inp(self, row, key, default=None):
        return (row.get("inputs") or {}).get(key, default)

    def in_scope(self, row, n0, n1=None):
        n1 = n0 if n1 is None else n1
        fr = row.get("frames")
        if fr and (n1 < fr[0] or n0 > fr[1]):
            return False
        if self.only and not any(a <= n0 and n1 <= b for a, b in self.only):
            self.skipped[row["id"]] = self.skipped.get(row["id"], 0) + 1
            return False
        return True

    def map(self, n):
        return self.tm.orig_to_cand(n)

    # --- frames (planned, decoded once per film)
    def need(self, which, n, box=None):
        d = self.needs[which]
        if box is None:
            d[int(n)] = None
        elif int(n) not in d or d[int(n)] is not None:
            x, y, w, h = [int(round(v)) for v in box]
            old = d.get(int(n))
            if old:
                x0, y0 = min(old[0], x), min(old[1], y)
                x1, y1 = max(old[0] + old[2], x + w), max(old[1] + old[3], y + h)
                d[int(n)] = (x0, y0, x1 - x0, y1 - y0)
            else:
                d[int(n)] = (x, y, w, h)

    def load(self):
        for which, T in (("O", self.O), ("C", self.C)):
            want = self.needs[which]
            if not want:
                continue
            for n, rgb in T.src.iter_frames(set(want)):
                b = want[n]
                if b is None:
                    self.cache[which][n] = (rgb, 0, 0)
                else:
                    x, y, w, h = b
                    x0, y0 = max(0, x), max(0, y)
                    self.cache[which][n] = (rgb[y0:y + h, x0:x + w].copy(), x0, y0)

    def frame(self, which, n):
        """Full frame (zeros outside a stored crop)."""
        c = self.cache[which].get(int(n))
        if c is None:
            return None
        a, x0, y0 = c
        if a.shape[:2] == (FH, FW):
            return a
        full = np.zeros((FH, FW, 3), np.uint8)
        full[y0:y0 + a.shape[0], x0:x0 + a.shape[1]] = a
        return full

    # --- records
    def add(self, row, check, sub, frames, orig, cand, value, tier, status="scored", note="", thr=None):
        t = thr or {}
        self.recs.append({"row": row["id"], "element": ELEMENT.get(row["metric"], row["metric"]), "metric": row["metric"],
                          "kind": "sub", "check": check, "sub": sub, "frames": frames, "orig": orig, "cand": cand,
                          "value": value, "pass_thr": t.get("pass", ""), "close_thr": t.get("close", ""),
                          "tier": tier, "status": status, "note": note})

    def untestable(self, row, check, sub, why):
        self.add(row, check, sub, "", "", "", "", "", "untestable: " + why)

    def score(self, row, check, sub, frames, orig, cand, value=None, note=""):
        """Grade one sub-metric with its threshold; value defaults from orig/cand by kind."""
        t = self.thr.get(row["metric"], {}).get(sub)
        if t is None:
            raise KeyError("no threshold for %s.%s" % (row["metric"], sub))
        kind = t["kind"]
        o, c = _num(orig), _num(cand)
        if kind == "abs" and o is not None and ("pass_rel" in t or "close_rel" in t):
            # an absolute band that widens with the original's size: max(pass, pass_rel x |orig|)
            t = dict(t)
            t["pass"] = max(t["pass"], t.get("pass_rel", 0.0) * abs(o))
            if t.get("close") is not None:
                t["close"] = max(t["close"], t.get("close_rel", 0.0) * abs(o))
        if kind == "rel" and o is not None and ("pass_abs" in t or "close_abs" in t):
            # REL_SLACK_RULE: a relative band that never drops below an absolute slack (the measurement's
            # own noise): Pass when |c - o| <= max(pass x max(|o|, floor), pass_abs); Close likewise
            den = max(abs(o), t.get("floor", 0.0), 1e-12)
            t = dict(t)
            t["pass"] = max(t["pass"], t.get("pass_abs", 0.0) / den)
            if t.get("close") is not None:
                t["close"] = max(t["close"], t.get("close_abs", 0.0) / den)
        if value is None:
            if kind == "abs" and o is not None and c is not None:
                value = abs(c - o)
            elif kind == "rel" and o is not None and c is not None:
                fl = t.get("floor", 0.0)
                value = 0.0 if (abs(o) < fl and abs(c) < fl) else abs(c - o) / max(abs(o), fl, 1e-12)
            elif kind in ("max", "min"):
                value = c
        tier = grade(t, value)
        self.add(row, check, sub, frames, _r(orig), _r(cand), _r(value), tier, "scored" if tier != "" else "untestable: no value", note, t)
        return tier

    def missing(self, row, check, sub, frames, orig="", note="absent in candidate"):
        t = self.thr.get(row["metric"], {}).get(sub, {})
        self.add(row, check, sub, frames, _r(orig), "", "", 0, "scored", note, t)

    def view(self, row, check, sub, frames=""):
        v = self.views.get((row["id"], str(check), sub)) or self.views.get((row["id"], "*", sub))
        if v is None:
            self.add(row, check, sub, frames, "", "", "", "", "pending [V]", "needs a viewed judgement (--views)")
        else:
            st = "scored" if "user" in v.get("note", "").lower() or row["metric"] != "phone_view" else "agent-checked"
            self.add(row, check, sub, frames, "", "", "", int(v["tier"]), st, v.get("note", ""))


def _r(v):
    if isinstance(v, float):
        if math.isnan(v) or math.isinf(v):
            return ""
        return round(v, 4)
    if isinstance(v, (np.floating, np.integer)):
        return _r(float(v))
    return v


def grade(t, value):
    kind = t["kind"]
    if kind == "eq":
        if value is None or value == "":
            return ""
        return 3 if bool(value) else 1
    v = _num(value)
    if v is None:
        return ""
    p, c = t.get("pass"), t.get("close")
    if kind in ("abs", "rel", "max"):
        if v <= p + 1e-9:
            return 3
        if c is not None and v <= c + 1e-9:
            return 2
        return 1
    if kind == "min":
        if v >= p - 1e-9:
            return 3
        if c is not None and v >= c - 1e-9:
            return 2
        return 1
    return ""


# --------------------------------------------------------------------------- scorers
# Each scorer(ctx, row, plan): with plan=True it only declares the frames it needs
# (ctx.need); with plan=False it measures ORIG and CAND the same way and records sub-metrics.

_EDIT_CLASS = {"cut": "cut", "hard cut": "cut", "hard": "cut", "scene_change": "cut", "scene change": "cut",
               "in-camera": "cut", "match cut": "cut", "match": "cut", "dissolve": "dissolve", "whip": "whip",
               "whip-pan": "whip", "flash": "flash", "impact": "flash"}


def _edits_from(path):
    out = []
    for r in read_csv(path):
        first = int(float(r.get("first", r.get("start", r.get("frame")))))
        last = int(float(r.get("last", r.get("end", first)) or first))
        typ = _EDIT_CLASS.get(str(r.get("type", "cut")).strip().lower(), str(r.get("type", "cut")).strip().lower())
        out.append({"id": r.get("id") or r.get("edit") or "E?", "type": typ, "first": first, "last": last,
                    "centre": (first + last) / 2.0})
    return out


def _keep_g(ctx):
    k = np.ones((FH, FW), bool)
    b = Mask(ctx.spec_mask).band() if getattr(ctx, "spec_mask", None) else None
    if b:
        x, y, w, h = b
        k[y:y + h, x:x + w] = False
    return small_keep(k, G_W, G_H)


def _keep_pair(ctx, a, b):
    """Gray-stack keep mask for a dissolve: caption band and the watermark boxes active on the
    original's frames a or b (the end frames A and B)."""
    mk = getattr(ctx, "maskobj", None)
    if mk is None or not mk.path:
        return ctx.keepg
    return small_keep(mk.keep(a) & mk.keep(b), G_W, G_H)


def _alpha_on(T, first, last, keepg):
    if not (T.has(first - 1) and T.has(last + 1)):
        return None
    G = {n: T.g(n) for n in range(first - 1, last + 2) if T.has(n)}
    if len(G) != last - first + 3:
        return None
    A = G[first - 1].astype(np.float32)
    B = G[last + 1].astype(np.float32)
    d = (A - B) * keepg
    den = float((d * d).sum())
    if den < 1e-3:
        return None
    return [float(((G[n].astype(np.float32) - B) * d).sum() / den) for n in range(first - 1, last + 2)]


def sc_format(ctx, row, plan):
    if plan:
        return
    m, o = ctx.C.meta, ctx.O.meta
    ck = "cut " + ctx.cut
    sz = "x".join(str(v) for v in m["src_size"])
    ctx.score(row, ck, "size", "", "720x1280", sz, value=(sz == "720x1280"))
    if m["kind"] == "frames":
        for s in ("fps", "cfr", "vcodec", "acodec"):
            ctx.untestable(row, ck, s, "candidate is a frame folder (encode it first)")
    else:
        ctx.score(row, ck, "fps", "", "30/1", "%s|%s" % (m.get("r_frame_rate"), m.get("avg_frame_rate")),
                  value=(m.get("r_frame_rate") == "30/1" and m.get("avg_frame_rate") == "30/1"))
        gmin, gmax = m.get("pts_gap_min"), m.get("pts_gap_max")
        ctx.score(row, ck, "cfr", "", "gap 1/30 s", "%s..%s" % (_r(gmin), _r(gmax)),
                  value=(gmin is not None and abs(gmax - gmin) < 0.001 and abs(gmin - 1 / 30.0) < 0.001))
        ctx.score(row, ck, "vcodec", "", "h264", m.get("vcodec"), value=(m.get("vcodec") == "h264"))
        if not m.get("acodec"):
            ctx.missing(row, ck, "acodec", "", "aac", "no audio stream")
        else:
            ctx.score(row, ck, "acodec", "", "aac", m.get("acodec"), value=(m.get("acodec") == "aac"))
    if ctx.cut == "RT":
        exp = o["N"]
    else:
        exp = getattr(ctx.tm, "cand_frames", None) or ctx.inp(row, "tt_frames")
    if exp is None:
        ctx.untestable(row, ck, "frames", "TT length unknown (timemap '# cand_frames=N' or inputs.tt_frames)")
    else:
        ctx.score(row, ck, "frames", "", int(exp), m["N"], value=(int(exp) == int(m["N"])))


def _gstack(T, a, b):
    """Gray frames a..b of a film as a dict-backed sequence (None if a frame is missing)."""
    if not all(T.has(n) for n in range(a, b + 1)):
        return None
    return np.stack([T.g(n) for n in range(a, b + 1)])


def edit_signature(T, typ, lo, hi, centre, keepg, fit_max=None):
    """Locate one edit of a known type inside frames lo..hi of a film, the same way on every
    film. cut: peak masked scene score (>= 0.03 and >= 3x the window median); dissolve: the
    alpha iteration started at every window frame, keeping the valid run whose end frames differ
    most (falls back to a cut peak); whip: peak flow
    magnitude; flash: peak YAVG rise over the 11-frame median. Returns dict(type, first, last,
    centre, strength) or None."""
    lo, hi = max(1, lo), min(T.N - 2, hi)
    if hi <= lo:
        return None
    rows = [T.row(n) for n in range(lo, hi + 1)]
    if any(r is None for r in rows):
        return None

    def cut_peak():
        sc = np.array([r.get("scene_m") or 0.0 for r in rows])
        i = int(np.argmax(sc))
        if sc[i] >= 0.03 and sc[i] >= 3 * max(1e-4, float(np.median(sc))):
            return {"type": "cut", "first": lo + i, "last": lo + i, "centre": float(lo + i), "strength": float(sc[i])}
        return None
    if typ == "dissolve":
        G = _gstack(T, lo - 1, hi + 1)
        if G is not None:
            # every start point in the window; of the valid blended runs keep the one whose end
            # frames differ most (a real dissolve joins two different pictures; a near-static
            # stretch can also fit a blend but with little contrast). Ties: nearest the centre.
            c = int(round(centre)) - (lo - 1)
            seen, cands = set(), []
            for c0 in range(2, len(G) - 2):
                ref = refine_dissolve(G, c0, keepg)
                if not ref or ref[1] - ref[0] + 1 < 2 or ref[3] > (fit_max or EDIT["dis_fit"]) or (ref[0], ref[1]) in seen:
                    continue
                seen.add((ref[0], ref[1]))
                d = G[ref[0] - 1].astype(np.float32) - G[ref[1] + 1].astype(np.float32)
                if keepg is not None:
                    d = d[keepg > 0]
                cands.append((float(np.sqrt((d ** 2).mean())), -abs((ref[0] + ref[1]) / 2.0 - c), ref))
            best = max(cands, key=lambda x: (x[0], x[1]))[2] if cands else None
            if best:
                f, l, _, fit = best
                return {"type": "dissolve", "first": lo - 1 + f, "last": lo - 1 + l, "centre": lo - 1 + (f + l) / 2.0,
                        "strength": 1 - fit}
        return cut_peak()
    if typ == "whip":
        # WHIP_CENTRE_RULE: the peak of the 3-frame mean of the flow magnitude (a raw argmax flips between
        # near-equal double peaks under compression: D14 70.28 / 70.23 at 1292 / 1294)
        mg = np.array([r.get("mag") or 0.0 for r in rows])
        sm = ndimage.uniform_filter1d(mg, 3, mode="nearest")
        i = int(np.argmax(sm))
        return {"type": "whip", "first": lo + i, "last": lo + i, "centre": float(lo + i), "strength": float(mg.max())}
    if typ == "flash":
        ya = [T.row(n).get("yavg") or 0.0 for n in range(max(0, lo - 5), min(T.N, hi + 6))]
        off = lo - max(0, lo - 5)
        rise = np.array([ya[off + i] - np.median(ya[max(0, off + i - 5):off + i + 6]) for i in range(hi - lo + 1)])
        i = int(np.argmax(rise))
        return {"type": "flash", "first": lo + i, "last": lo + i, "centre": float(lo + i), "strength": float(rise[i])}
    return cut_peak()


def sc_edits(ctx, row, plan):
    """Each verified original edit is located on BOTH films by the signature of its type inside
    the match window (edit_signature); extras are candidate auto-detections with no original
    edit and no original auto-detection (detector noise that both films share is not extra)."""
    if plan:
        return
    p = ctx.path(row, "edits")
    if p is None and ctx.inp(row, "edits") != "auto":
        ctx.untestable(row, "all", "present", "missing input edits (data/edits.csv)")
        return
    orig = _edits_from(p) if p else [{"id": e["id"], "type": e["type"], "first": int(e["first"]), "last": int(e["last"]),
                                      "centre": float(e["centre"])} for e in ctx.O.edits]
    keepg = ctx.keepg
    t = ctx.thr["edits"]
    win0 = t.get("match_window_f", 6)
    found = []
    for e in sorted(orig, key=lambda e: e["centre"]):
        if not ctx.in_scope(row, e["first"], e["last"]):
            continue
        ck = e["id"]
        fr = "%d-%d" % (e["first"], e["last"])
        win = max(win0, (e["last"] - e["first"] + 1) + 3)
        lo, hi = e["first"] - win, e["last"] + win
        if not all(ctx.C.has(n) for n in range(max(0, lo - 1), min(ctx.O.N, hi + 2))):
            ctx.untestable(row, ck, "present", "candidate lacks frames %d-%d" % (lo, hi))
            continue
        kd = _keep_pair(ctx, e["first"] - 1, e["last"] + 1) if e["type"] == "dissolve" else keepg
        if e["type"] == "dissolve" and _alpha_on(ctx.O, e["first"], e["last"], kd) is not None:
            # a verified dissolve: the original's span is the verified one; the candidate's dissolve is
            # searched in the window with the looser fit limit for a dissolve known to be there
            so = {"type": "dissolve", "first": e["first"], "last": e["last"], "centre": e["centre"], "strength": 1.0}
            sc = edit_signature(ctx.C, "dissolve", lo, hi, e["centre"], kd, EDIT["dis_fit_known"])
        else:
            so = edit_signature(ctx.O, e["type"], lo, hi, e["centre"], keepg)
            sc = edit_signature(ctx.C, e["type"], lo, hi, e["centre"], keepg)
        if so is None:
            ctx.untestable(row, ck, "present", "the %s signature is not found on the original" % e["type"])
            continue
        if sc is None:
            ctx.missing(row, ck, "present", fr, e["type"], "no %s signature in candidate frames %d-%d" % (e["type"], lo, hi))
            continue
        if e["type"] in ("whip", "flash") and sc["strength"] < 0.5 * so["strength"]:
            ctx.missing(row, ck, "present", fr, e["type"], "candidate %s peak %.1f < half of original %.1f" % (e["type"], sc["strength"], so["strength"]))
            continue
        found.append((sc["first"] - 2, sc["last"] + 2))
        ctx.score(row, ck, "type", fr, so["type"], sc["type"], value=(so["type"] == sc["type"]),
                  note="verified type %s" % e["type"])
        ctx.score(row, ck, "centre_f", fr, so["centre"], sc["centre"])
        if e["type"] == "dissolve" and so["type"] == "dissolve":
            lo_, lc_ = so["last"] - so["first"] + 1, (sc["last"] - sc["first"] + 1 if sc["type"] == "dissolve" else 0)
            ctx.score(row, ck, "dissolve_len_f", fr, lo_, lc_)
            ao = _alpha_on(ctx.O, so["first"], so["last"], kd)
            ac = _alpha_on(ctx.C, so["first"], so["last"], kd)
            if ao is None:
                ctx.untestable(row, ck, "alpha_maxdiff", "alpha undefined on orig (A = B)")
            elif ac is None:
                ctx.add(row, ck, "alpha_maxdiff", fr, "", "", "", 1, "scored", "alpha undefined on candidate", t["alpha_maxdiff"])
            else:
                md = max(abs(a_ - b_) for a_, b_ in zip(ao[1:-1], ac[1:-1]))
                ctx.score(row, ck, "alpha_maxdiff", fr, "", "", value=md,
                          note="alpha over the original's blended frames; orig " + " ".join("%.2f" % a_ for a_ in ao[1:-1]) +
                          " | cand " + " ".join("%.2f" % a_ for a_ in ac[1:-1]))
    # extras
    ocent = [float(e["centre"]) for e in orig] + [float(e["centre"]) for e in ctx.O.edits]
    for c in ctx.C.edits:
        cc, a_, b_ = float(c["centre"]), int(c["first"]), int(c["last"])
        if not ctx.in_scope(row, a_, b_):
            continue
        if any(abs(cc - o) <= win0 for o in ocent) or any(x <= cc <= y for x, y in found):
            continue
        ctx.score(row, "extra " + c["id"], "extra", "%d-%d" % (a_, b_), "", c["type"], value=False,
                  note="candidate edit with no original edit or original detection within %d f" % win0)


def _take_onsets(path, fps=FPS):
    with open(path) as f:
        d = json.load(f)
    ws = [w for s in d.get("segments", []) for w in s.get("words", [])]
    return [int(round(float(w["start"]) * fps)) for w in ws]


def sc_edit_timing(ctx, row, plan):
    if plan:
        return
    pe, po, pw = ctx.path(row, "edits"), ctx.path(row, "onsets"), ctx.path(row, "take_words")
    if not (pe and po and pw):
        ctx.untestable(row, "all", "offset_f", "missing input (edits, onsets = data/edit_onsets.csv, take_words)")
        return
    edits = {e["id"]: e for e in _edits_from(pe)}
    on = _take_onsets(pw)
    cand = [float(e["centre"]) for e in ctx.C.edits]
    for r in read_csv(po):
        eid = r.get("edit_id") or r.get("edit")
        e = edits.get(eid)
        wi = int(float(r.get("word_index")))
        if e is None or wi >= len(on):
            ctx.untestable(row, eid, "offset_f", "edit or take word index not found")
            continue
        exp = ctx.map(e["centre"])
        near = [c for c in cand if abs(c - exp) <= 10]
        if not near:
            ctx.missing(row, eid, "offset_f", "%d" % exp, r.get("offset_f"), "no candidate edit within 10 f of the mapped frame")
            continue
        c = min(near, key=lambda c: abs(c - exp))
        ctx.score(row, eid, "offset_f", "%d" % c, float(r.get("offset_f")), c - on[wi])


_DIV_MOVES = ("push", "pull", "pushthrough", "dolly", "zoom", "crash zoom")
_CURL_MOVES = ("roll",)


def _speed(T, n, comp):
    r = T.row(n)
    if r is None or r.get("dx") is None:
        return None
    if comp == "div":
        return abs(r["div"])
    if comp == "curl":
        return abs(r["curl"])
    if comp == "dx":
        return abs(r["dx"])
    if comp == "dy":
        return abs(r["dy"])
    return math.hypot(r["dx"], r["dy"])


def _series(T, a, b, comp, pad=2):
    """Speed curve a..b, 5-frame median filtered (computed with pad frames each side when they
    exist, so the ends are filtered from real neighbours)."""
    lo, hi = a, b
    while lo > a - pad and _speed(T, lo - 1, comp) is not None:
        lo -= 1
    while hi < b + pad and _speed(T, hi + 1, comp) is not None:
        hi += 1
    s = [_speed(T, n, comp) for n in range(lo, hi + 1)]
    if any(v is None for v in s):
        return None
    f = ndimage.median_filter(np.array(s, float), size=5, mode="nearest")
    return f[a - lo:a - lo + (b - a + 1)]


def sc_camera(ctx, row, plan):
    if plan:
        return
    p = ctx.path(row, "camera")
    if p is None:
        ctx.untestable(row, "all", "move_dir", "missing input camera (data/camera.csv)")
        return
    t = ctx.thr["camera"]
    for r in read_csv(p):
        a, b = int(float(r["start"])), int(float(r["end"]))
        if not ctx.in_scope(row, a, b):
            continue
        ck = r.get("beat") or r.get("id") or "%d-%d" % (a, b)
        move = str(r.get("move", "")).strip().lower()
        comp = (r.get("component") or "").strip().lower() or ("div" if move in _DIV_MOVES else "curl" if move in _CURL_MOVES else "dxdy")
        fr = "%d-%d" % (a, b)
        so, sc = _series(ctx.O, a, b, comp), _series(ctx.C, a, b, comp)
        if so is None:
            ctx.untestable(row, ck, "median_speed", "no flow on orig frames")
            continue
        if sc is None:
            ctx.untestable(row, ck, "median_speed", "candidate lacks consecutive frames %s" % fr)
            continue
        # CAMERA_LAG_RULE: the candidate's speed curve is compared at the lag within the start/end Pass
        # tolerance (+-2 f) that minimises the mean |difference|, so timing inside that tolerance is not
        # counted again by the speeds and the curve correlation (start_f / end_f score timing)
        lag, best = 0, float(np.mean(np.abs(so - sc)))
        W = int(t["start_f"].get("pass") or 0)
        for L in sorted(range(-W, W + 1), key=abs):
            if L == 0:
                continue
            s_ = _series(ctx.C, a + L, b + L, comp)
            if s_ is None:
                continue
            d_ = float(np.mean(np.abs(so - s_)))
            if d_ < best - 1e-9:
                best, lag, sc = d_, L, s_
        lag_note = "; cand at %+d f (CAMERA_LAG_RULE)" % lag if lag else ""
        po, pc = float(so.max()), float(sc.max())
        moving = po >= t["moving_px"]
        if moving:
            if comp in ("div", "curl"):
                mo = np.mean([ctx.O.row(n)[comp] for n in range(a, b + 1)])
                mc = np.mean([ctx.C.row(n + lag)[comp] for n in range(a, b + 1)])
                ctx.score(row, ck, "move_dir", fr, "%s%s" % (comp, "+" if mo > 0 else "-"), "%s%s" % (comp, "+" if mc > 0 else "-"),
                          value=(np.sign(mo) == np.sign(mc) and pc >= t["moving_px"]))
            else:
                ang = lambda T, L: math.degrees(math.atan2(np.mean([T.row(n + L)["dy"] for n in range(a, b + 1)]),
                                                           np.mean([T.row(n + L)["dx"] for n in range(a, b + 1)])))
                ao, ac = ang(ctx.O, 0), ang(ctx.C, lag)
                da = abs((ac - ao + 180) % 360 - 180)
                ctx.score(row, ck, "move_dir", fr, round(ao, 1), round(ac, 1),
                          value=(da <= t["move_dir"].get("angle_tol_deg", 45) and pc >= t["moving_px"]),
                          note="direction angle of mean flow (deg, image coords)")
            # onset / end with the same rule on both films
            w = t.get("window_f", 10)
            lo_, hi_ = max(1, a - w), min(ctx.O.N - 1, b + w)
            thr_ = max(0.5, t.get("onset_share", 0.25) * po)

            def runs_above(ser, close):
                on = ser > thr_
                if close:  # 1-frame dips closed
                    on = on.copy()
                    for i in range(1, len(on) - 1):
                        if not on[i] and on[i - 1] and on[i + 1]:
                            on[i] = True
                out, i = [], 0
                while i < len(on):
                    if on[i]:
                        j = i
                        while j + 1 < len(on) and on[j + 1]:
                            j += 1
                        out.append((lo_ + i, lo_ + j))
                        i = j + 1
                    else:
                        i += 1
                return out

            def bounds(T, peak_f):
                """(onsets, ends): by rule A, the first up-crossing and last down-crossing in the window;
                by rule B, the start and end of the run (1-frame dips closed) that holds peak_f."""
                ser = _series(T, lo_, hi_, comp)
                if ser is None:
                    return None, None
                ra, rb = runs_above(ser, False), runs_above(ser, True)
                if not ra:
                    return [], ser
                m = min(rb, key=lambda q: (0 if q[0] <= peak_f <= q[1] else min(abs(peak_f - q[0]), abs(peak_f - q[1])), q[0]))
                return ((ra[0][0], m[0]), (ra[-1][1], m[1])), ser

            def zone(ser, x):
                """Frames round the crossing x where the speed stays within 25 % of the threshold."""
                i = x - lo_
                z0 = z1 = i
                while z0 - 1 >= 0 and abs(ser[z0 - 1] - thr_) <= 0.25 * thr_:
                    z0 -= 1
                while z1 + 1 < len(ser) and abs(ser[z1 + 1] - thr_) <= 0.25 * thr_:
                    z1 += 1
                return lo_ + z0, lo_ + z1
            # CAMERA_ONSET_RULE: the original's onset (end) zone spans its rule-A and rule-B values and the
            # flat zone round each; the candidate's value by either rule is scored as frames outside it
            pk = a + int(np.argmax(so))
            bo, s_o = bounds(ctx.O, pk)
            bc, _ = bounds(ctx.C, pk)
            if not bo:
                ctx.untestable(row, ck, "start_f", "onset rule finds nothing on orig")
            elif not bc:
                ctx.missing(row, ck, "start_f", fr, bo[0][0], "no motion above %.2f px/f in candidate" % thr_)
                ctx.missing(row, ck, "end_f", fr, bo[1][0], "no motion above %.2f px/f in candidate" % thr_)
            else:
                for k, sub in ((0, "start_f"), (1, "end_f")):
                    zs = [zone(s_o, x) for x in bo[k]]
                    z0, z1 = min(z[0] for z in zs), max(z[1] for z in zs)
                    dist = lambda x: 0 if z0 <= x <= z1 else min(abs(x - z0), abs(x - z1))
                    xc_ = min(bc[k], key=dist)
                    ctx.score(row, ck, sub, fr, bo[k][0], xc_, value=dist(xc_),
                              note="frames outside the original's zone %d-%d" % (z0, z1) if z0 != z1 else "")
            if len(so) >= 4 and so.std() > 1e-6 and sc.std() > 1e-6:
                ctx.score(row, ck, "curve_r", fr, "", "", value=float(np.corrcoef(so, sc)[0, 1]), note=lag_note.lstrip("; "))
            else:
                ctx.add(row, ck, "curve_r", fr, "", "", "", "", "n/a", "flat speed curve")
        else:
            ctx.score(row, ck, "move_dir", fr, "static", "static" if pc < t["moving_px"] else "moving", value=(pc < t["moving_px"]))
        ctx.score(row, ck, "median_speed", fr, _iqm(so), _iqm(sc), note="component " + comp + "; interquartile mean (SPEED_CENTRE_RULE)" + lag_note)
        ctx.score(row, ck, "peak_speed", fr, po, pc, note="max of 5-frame median-filtered speed" + lag_note)


def _key_comp(rgb, key, search, largest=True, fill=False, link=0):
    """Key mask inside search; with largest, only the biggest component. With link > 0 components are
    found on the key dilated by link px (so a 1-2 px break does not split a subject) and the key pixels
    of the biggest linked component are returned."""
    m = key_mask(rgb, key, search)
    if not m.any():
        return m
    if largest:
        lm = cv2.dilate(m.astype(np.uint8), _disk(link)) > 0 if link else m
        lab_, nl = ndimage.label(lm)
        sizes = ndimage.sum(m, lab_, range(1, nl + 1))
        m = m & (lab_ == (1 + int(np.argmax(sizes))))
    if fill:
        m = ndimage.binary_fill_holes(m)
    return m


def _centroid(m):
    y, x = ndimage.center_of_mass(m)
    return x, y


COMP_GRADE_RULE = ("when a hero frame's grade differs beyond the Grade Pass band (|YAVG difference| > grade.yavg.pass "
                   "or SATAVG relative difference > grade.satavg.pass, read from the frame tables), composition keys "
                   "run on the candidate after its whole frame is moved onto the original frame's colour statistics "
                   "(per-channel mean and std in CIELAB, Reinhard transfer), so that grade error is scored by Grade, "
                   "not again by Composition; inside the Pass band, and always for the original, keys run on the "
                   "frame as it is")


def _grade_differs(ctx, n, m):
    """True when frame n (orig) and m (cand) differ beyond the Grade Pass band in YAVG or SATAVG."""
    ro, rc = ctx.O.row(n), ctx.C.row(m)
    g = ctx.thr.get("grade", {})
    yo, yc, so, sc = (_num(ro.get("yavg")), _num(rc.get("yavg")), _num(ro.get("satavg")), _num(rc.get("satavg")))
    if None in (yo, yc, so, sc):
        return False
    ty, ts = g.get("yavg", {"pass": 4.0}), g.get("satavg", {"pass": 0.10, "floor": 1.0})
    return abs(yc - yo) > ty["pass"] or abs(sc - so) / max(abs(so), ts.get("floor", 1.0)) > ts["pass"]


def match_grade(src, ref):
    """Move src's CIELAB per-channel mean and std onto ref's (uint8 RGB in and out). Smooth and global:
    near-identity when the two grades already agree."""
    lab_s = cv2.cvtColor(src.astype(np.float32) / 255.0, cv2.COLOR_RGB2LAB)
    lab_r = cv2.cvtColor(ref.astype(np.float32) / 255.0, cv2.COLOR_RGB2LAB)
    ms, ss = lab_s.reshape(-1, 3).mean(0), lab_s.reshape(-1, 3).std(0)
    mr, sr = lab_r.reshape(-1, 3).mean(0), lab_r.reshape(-1, 3).std(0)
    out = (lab_s - ms) * (sr / np.maximum(ss, 1e-6)) + mr
    rgb = cv2.cvtColor(out.astype(np.float32), cv2.COLOR_LAB2RGB)
    return np.clip(np.round(rgb * 255.0), 0, 255).astype(np.uint8)


def sc_composition(ctx, row, plan):
    p = ctx.path(row, "subjects")
    if p is None:
        if not plan:
            ctx.untestable(row, "all", "iou", "missing input subjects (data/subjects.csv)")
        return
    rows = read_csv(p)
    cand_hand = {}
    pc = ctx.path(row, "cand_subjects")
    if pc:
        for r in read_csv(pc):
            cand_hand[(int(float(r["frame"])), r["subject"])] = _box((r["x"], r["y"], r["w"], r["h"]))
    if plan:
        for r in rows:
            n = int(float(r["frame"]))
            if ctx.in_scope(row, n):
                ctx.need("O", n)
                ctx.need("C", ctx.map(n))
        return
    reg = ctx.path(row, "reencode_tables")
    R2 = Tables(reg) if reg else None
    done_diag = set()
    for r in rows:
        n = int(float(r["frame"]))
        if not ctx.in_scope(row, n):
            continue
        m = ctx.map(n)
        ck = "f%d" % n
        Fo, Fc = ctx.frame("O", n), ctx.frame("C", m)
        if Fc is None:
            ctx.untestable(row, ck, "iou", "candidate lacks frame %d" % m)
            continue
        subj = r.get("subject", "")
        method = (r.get("method") or "key").strip().lower()
        fr = str(n)
        if method == "key" and r.get("key"):
            search = _box(r.get("search"))
            mo = _key_comp(Fo, r["key"], search)
            mc = _key_comp(match_grade(Fc, Fo) if _grade_differs(ctx, n, m) else Fc, r["key"], search)     # COMP_GRADE_RULE
            if not mo.any():
                ctx.untestable(row, ck, "iou", "%s: key finds nothing on orig" % subj)
            elif not mc.any():
                ctx.missing(row, ck, "iou", fr, "", "%s: key finds nothing in candidate" % subj)
            else:
                bo, bc = mask_box(mo, False), mask_box(mc, False)
                ctx.score(row, ck, "iou", fr, str(bo), str(bc), value=box_iou(bo, bc), note=subj)
                ctx.score(row, ck, "size", fr, bo[2] * bo[3], bc[2] * bc[3], value=abs(math.sqrt(bc[2] * bc[3] / (bo[2] * bo[3])) - 1), note=subj)
                (xo, yo), (xc, yc) = _centroid(mo), _centroid(mc)
                ctx.score(row, ck, "centroid", fr, "%.0f,%.0f" % (xo, yo), "%.0f,%.0f" % (xc, yc),
                          value=max(abs(xc - xo) / FW, abs(yc - yo) / FH), note=subj)
        elif method == "hand":
            bo = _box((r.get("x"), r.get("y"), r.get("w"), r.get("h")))
            bc = cand_hand.get((n, subj))
            if bc is None:
                ctx.add(row, ck, "iou", fr, str(bo), "", "", "", "pending [V]", "%s: hand rule needs the same rule drawn on the candidate (inputs.cand_subjects)" % subj)
            else:
                ctx.score(row, ck, "iou", fr, str(bo), str(bc), value=box_iou(bo, bc), note=subj)
                ctx.score(row, ck, "size", fr, bo[2] * bo[3], bc[2] * bc[3], value=abs(math.sqrt(bc[2] * bc[3] / (bo[2] * bo[3])) - 1), note=subj)
                ctx.score(row, ck, "centroid", fr, "", "", value=max(abs((bc[0] + bc[2] / 2) - (bo[0] + bo[2] / 2)) / FW,
                                                                   abs((bc[1] + bc[3] / 2) - (bo[1] + bo[3] / 2)) / FH), note=subj)
        Yo, Yc = luma(Fo), luma(Fc)
        hy = _num(r.get("horizon_y"))
        if hy is not None:
            ho, hc = horizon_y(Yo, hy), horizon_y(Yc, hy)
            if ho is None:
                ctx.untestable(row, ck, "horizon", "horizon detector finds nothing on orig")
            elif hc is None:
                ctx.missing(row, ck, "horizon", fr, ho, "no horizon line in candidate")
            else:
                ctx.score(row, ck, "horizon", fr, ho, hc, value=abs(hc - ho) / FH)
        segs = _segs(r.get("lines"))
        found = []
        i_lines = len(ctx.recs)
        for i, sg in enumerate(segs):
            lo, lc = find_line(Yo, sg), find_line(Yc, sg)
            if lo is None:
                ctx.untestable(row, ck, "line_angle", "line %d not found on orig" % (i + 1))
                continue
            if lc is None:
                ctx.missing(row, ck, "line_angle", fr, round(lo[4], 1), "line %d not found in candidate" % (i + 1))
                continue
            d = abs(lc[4] - lo[4]) % 180
            ctx.score(row, ck, "line_angle", fr, round(lo[4], 2), round(lc[4], 2), value=min(d, 180 - d), note="line %d" % (i + 1))
            found.append((lo, lc))
        if r.get("vp") and len(found) >= 2:
            vo = line_intersection(found[0][0], found[1][0])
            vc = line_intersection(found[0][1], found[1][1])
            if vo and vc:
                ctx.score(row, ck, "vp", fr, "%.0f,%.0f" % vo, "%.0f,%.0f" % vc, value=math.hypot(vc[0] - vo[0], vc[1] - vo[1]) / FW)
            # the bar reads "key-line angles OR vanishing point": the better of the two counts,
            # the other is kept as a diagnostic line
            grp = [x for x in ctx.recs[i_lines:] if x["check"] == ck and x["sub"] in ("line_angle", "vp")
                   and x["status"] == "scored" and x["tier"] != ""]
            la = [x for x in grp if x["sub"] == "line_angle"]
            vp = [x for x in grp if x["sub"] == "vp"]
            if la and vp:
                worse = vp if min(int(x["tier"]) for x in la) >= int(vp[0]["tier"]) else la
                for x in worse:
                    x["status"] = "diagnostic"
                    x["note"] = (x["note"] + "; " if x["note"] else "") + "bar: line angles or vp, the other scored better"
        # diagnostic composition score s (never a gate)
        if n not in done_diag and ctx.O.has(n) and ctx.C.has(m):
            done_diag.add(n)
            ss, ei = comp_s(ctx.O.g(n), ctx.C.g(m))
            s = (ss + ei) / 2.0
            note = "ssim %.3f edge-iou %.3f" % (ss, ei)
            if R2 is not None and R2.has(n):
                hs = sum(comp_s(ctx.O.g(n), R2.g(n))) / 2.0
                others = [k for k in (n - 450, n - 300, n + 300, n + 450) if 0 <= k < ctx.O.N]
                ls = np.mean([sum(comp_s(ctx.O.g(n), ctx.O.g(k))) / 2.0 for k in others]) if others else 0.0
                note += " | normalised %.3f (re-encode %.3f, other shots %.3f)" % ((s - ls) / max(1e-6, hs - ls), hs, ls)
            ctx.add(row, ck, "s", fr, "", "", round(s, 4), "", "diagnostic", note)


def _low_conf(v):
    return str(v or "").strip().lower() in ("l", "low", "i-low", "u", "unknown")


def sc_lens(ctx, row, plan):
    p = ctx.path(row, "lens")
    if p is None:
        if not plan:
            ctx.untestable(row, "all", "fov_deg", "missing input lens (data/lens.csv)")
        return
    rows = read_csv(p)
    if plan:
        for r in rows:
            n = int(float(r["frame"]))
            if ctx.in_scope(row, n):
                ctx.need("O", n)
                ctx.need("C", ctx.map(n))
        return
    for r in rows:
        n = int(float(r["frame"]))
        if not ctx.in_scope(row, n):
            continue
        ck = r.get("shot") or "f%d" % n
        Fo, Fc = ctx.frame("O", n), ctx.frame("C", ctx.map(n))
        if Fc is None:
            ctx.untestable(row, ck, "fov_deg", "candidate lacks frame")
            continue
        Yo, Yc = luma(Fo), luma(Fc)
        segs = _segs(r.get("lines"))
        if _low_conf(r.get("fov_conf")):
            ctx.untestable(row, ck, "fov_deg", "orig FOV is [I]-Low or [U]")
        elif len(segs) >= 4:
            def fov(Y):
                ls = [find_line(Y, s) for s in segs[:4]]
                if any(l is None for l in ls):
                    return None
                v1, v2 = line_intersection(ls[0], ls[1]), line_intersection(ls[2], ls[3])
                return fov_from_vps(v1, v2) if v1 and v2 else None
            fo, fc = fov(Yo), fov(Yc)
            if fo is None:
                ctx.untestable(row, ck, "fov_deg", "vanishing-point estimator fails on orig")
            elif fc is None:
                ctx.missing(row, ck, "fov_deg", str(n), fo, "vanishing-point estimator fails on candidate")
            else:
                ctx.score(row, ck, "fov_deg", str(n), fo, fc, note="two orthogonal vanishing points")
        else:
            ctx.untestable(row, ck, "fov_deg", "no estimator inputs (4 line segments) for the same estimator on both films")
        key, hm, hy = r.get("ruler_key"), _num(r.get("ruler_m")), _num(r.get("horizon_y"))
        if _low_conf(r.get("cam_h_conf")):
            ctx.untestable(row, ck, "cam_height", "orig camera height is [I]-Low or [U]")
        elif key and hm and hy is not None:
            def camh(F, Y):
                m = _key_comp(F, key, _box(r.get("ruler_search")))
                yh = horizon_y(Y, hy)
                if not m.any() or yh is None:
                    return None
                x, y, w, h = mask_box(m, False)
                yb, yt = y + h, y
                return hm * (yb - yh) / max(1e-6, yb - yt)
            ho, hc = camh(Fo, Yo), camh(Fc, Yc)
            if ho is None:
                ctx.untestable(row, ck, "cam_height", "ruler or horizon not found on orig")
            elif hc is None:
                ctx.missing(row, ck, "cam_height", str(n), ho, "ruler or horizon not found in candidate")
            else:
                ctx.score(row, ck, "cam_height", str(n), ho, hc, note="ruler height x (base - horizon)/(base - top)")
        else:
            ctx.untestable(row, ck, "cam_height", "no ruler_key/ruler_m/horizon_y inputs")


def sc_dof(ctx, row, plan):
    p, pp = ctx.path(row, "optics"), ctx.path(row, "pulls")
    if p is None and pp is None:
        if not plan:
            ctx.untestable(row, "all", "subject_esw_px", "missing input optics (data/optics.csv)")
        return
    rows = read_csv(p) if p else []
    pulls = read_csv(pp) if pp else []
    if plan:
        for r in rows:
            n = int(float(r["frame"]))
            if ctx.in_scope(row, n):
                ctx.need("O", n)
                ctx.need("C", ctx.map(n))
        for r in pulls:
            a, b = int(float(r["start"])), int(float(r["end"]))
            if not ctx.in_scope(row, a, b):
                continue
            sb, bb = _box(r["sbox"]), _box(r["bbox"])
            u = (min(sb[0], bb[0]), min(sb[1], bb[1]), max(sb[0] + sb[2], bb[0] + bb[2]) - min(sb[0], bb[0]),
                 max(sb[1] + sb[3], bb[1] + bb[3]) - min(sb[1], bb[1]))
            for n in range(a - 6, b + 7):
                ctx.need("O", n, u)
                ctx.need("C", ctx.map(n), u)
        return
    Ycache = {}

    def Y(which, n):
        k = (which, n)
        if k not in Ycache:
            F = ctx.frame(which, n)
            Ycache[k] = None if F is None else luma(F)
        return Ycache[k]
    for r in rows:
        n = int(float(r["frame"]))
        if not ctx.in_scope(row, n):
            continue
        ck = "f%d" % n
        role = (r.get("role") or "subject").strip().lower()
        x, y, ang = float(r["x"]), float(r["y"]), float(r.get("angle") or 0)
        hl = int(float(r.get("half_len") or 12))
        Yo, Yc = Y("O", n), Y("C", ctx.map(n))
        if Yc is None:
            ctx.untestable(row, ck, "subject_esw_px", "candidate lacks frame")
            continue
        eo, _, _ = edge_spread(Yo, x, y, ang, hl)
        ec, _, _ = edge_spread(Yc, x, y, ang, hl)
        sub = {"subject": "subject_esw_px", "foreground": "foreground_esw"}.get(role, "background_esw")
        if math.isnan(eo):
            ctx.untestable(row, ck, sub, "edge %s: no contrast on orig" % r.get("edge", ""))
        elif math.isnan(ec):
            ctx.missing(row, ck, sub, str(n), eo, "edge %s: no edge in candidate" % r.get("edge", ""))
        else:
            ctx.score(row, ck, sub, str(n), eo, ec, note="edge %s" % r.get("edge", ""))
    for r in pulls:
        a, b = int(float(r["start"])), int(float(r["end"]))
        if not ctx.in_scope(row, a, b):
            continue
        sb, bb = _box(r["sbox"]), _box(r["bbox"])

        def pull_frame(which, mp):
            vals = []
            for n in range(a - 6, b + 7):
                F = ctx.frame(which, mp(n))
                if F is None:
                    return None
                Yf = luma(F)
                vals.append(lapvar(Yf, sb) - lapvar(Yf, bb))
            v = np.array(vals)
            lvl = (v[0] + v[-1]) / 2.0
            s = np.sign(v - lvl)
            ch = np.nonzero(s[1:] != s[:-1])[0]
            return None if len(ch) == 0 else a - 6 + int(ch[0]) + 1
        fo, fc = pull_frame("O", lambda n: n), pull_frame("C", ctx.map)
        ck = r.get("id") or "pull %d" % a
        if fo is None:
            ctx.untestable(row, ck, "pull_f", "no crossing on orig")
        elif fc is None:
            ctx.missing(row, ck, "pull_f", "%d-%d" % (a, b), fo, "no focus change in candidate")
        else:
            ctx.score(row, ck, "pull_f", "%d-%d" % (a, b), fo, ctx.tm.cand_to_orig(fc))


def sc_motion_blur(ctx, row, plan):
    p, pc = ctx.path(row, "blur"), ctx.path(row, "blurcal")
    if p is None or pc is None:
        if not plan:
            ctx.untestable(row, "all", "blur_len", "missing input blur (frames + boxes) or blurcal (calibration JSON)")
        return
    rows = read_csv(p)
    if plan:
        for r in rows:
            n = int(float(r["frame"]))
            if ctx.in_scope(row, n):
                ctx.need("O", n, _box((r["x"], r["y"], r["w"], r["h"])))
                ctx.need("C", ctx.map(n), _box((r["x"], r["y"], r["w"], r["h"])))
        return
    with open(pc) as f:
        curve = json.load(f)
    for r in rows:
        n = int(float(r["frame"]))
        if not ctx.in_scope(row, n):
            continue
        m = ctx.map(n)
        ck = "f%d" % n
        if _low_conf(r.get("tag")):
            # BLUR_ROW_TAG_RULE: a scoring frame whose original value is [I]-Low or [U] is untestable
            ctx.untestable(row, ck, "blur_len", "original value is %s (%s)" % (r.get("tag"), r.get("eids", "")))
            continue
        box = _box((r["x"], r["y"], r["w"], r["h"]))
        Fo, Fc = ctx.frame("O", n), ctx.frame("C", m)
        ro, rc = ctx.O.row(n), ctx.C.row(m)
        if Fc is None or rc is None or rc.get("dx") is None:
            ctx.untestable(row, ck, "blur_len", "candidate lacks the frame or its flow")
            continue

        def meas(F, rr):
            ang = _num(r.get("angle"))
            if ang is None:
                ang = math.degrees(math.atan2(rr["dy"], rr["dx"]))
            k = ctx.maskobj.keep(n)
            if curve.get("method") == "acf":
                L = blur_len_acf(luma(F), ang, box, k)
            else:
                L = blur_length(grad_ratio(luma(F), ang, box, k), curve, ang if curve.get("use_per_angle") else None)
            th = math.radians(ang)
            flow = abs(rr["dx"] * math.cos(th) + rr["dy"] * math.sin(th))
            return L, flow
        Lo, flo = meas(Fo, ro)
        Lc, flc = meas(Fc, rc)
        ctx.score(row, ck, "blur_len", str(n), Lo, Lc, note="px at 720 along the flow")
        if flo >= 0.5 and flc >= 0.5:
            ctx.score(row, ck, "shutter", str(n), Lo / flo, Lc / flc, note="blur length / flow per frame")
        else:
            ctx.add(row, ck, "shutter", str(n), "", "", "", "", "n/a", "flow below 0.5 px/f")


def _shots(ctx, row):
    p = ctx.path(row, "shots")
    if p is None:
        return [("film", 0, ctx.O.N - 1, (ctx.O.N - 1) // 2)], "no shots table: whole film as one check"
    out = []
    for r in read_csv(p):
        a, b = int(float(r["start"])), int(float(r["end"]))
        mid = int(float(r.get("mid") or (a + b) // 2))
        out.append((r.get("shot") or r.get("id") or "%d-%d" % (a, b), a, b, mid))
    return out, ""


def sc_grade(ctx, row, plan):
    shots, note = _shots(ctx, row)
    if plan:
        for _, a, b, mid in shots:
            if ctx.in_scope(row, a, b):
                ctx.need("O", mid)
                ctx.need("C", ctx.map(mid))
        return
    mk = ctx.maskobj
    for sid, a, b, mid in shots:
        if not ctx.in_scope(row, a, b):
            continue
        ck = str(sid)
        fr = "%d-%d" % (a, b)
        ro = [ctx.O.row(n) for n in range(a, b + 1)]
        rc = [ctx.C.row(ctx.map(n)) for n in range(a, b + 1)]
        if any(r is None for r in rc):
            ctx.untestable(row, ck, "yavg", "candidate lacks frames of %s" % fr)
            continue
        avg = lambda rs, k: float(np.mean([r[k] for r in rs if r.get(k) is not None]))
        lo = np.array([avg(ro, "lab_l"), avg(ro, "lab_a"), avg(ro, "lab_b")])
        lc = np.array([avg(rc, "lab_l"), avg(rc, "lab_a"), avg(rc, "lab_b")])
        ctx.score(row, ck, "thumb_de", fr, "%.1f %.1f %.1f" % tuple(lo), "%.1f %.1f %.1f" % tuple(lc), value=float(de2000(lo, lc)),
                  note=("mean Lab of the 36x64 thumbnail over the shot. " + note).strip())
        Fo, Fc = ctx.frame("O", mid), ctx.frame("C", ctx.map(mid))
        if Fc is not None:
            ko = mk.keep(mid)
            pde, po, pc = palette_cells(Fo, Fc, ko)
            ctx.score(row, ck, "palette_de", str(mid), " ".join("%s:%.2f" % (rgb2hex(c), s) for c, s in po),
                      " ".join("%s:%.2f" % (rgb2hex(c), s) for c, s in pc), value=pde,
                      note="original's palette on both films (PALETTE_RULE); cand = mean colour and share per cell")
        ctx.score(row, ck, "yavg", fr, avg(ro, "yavg"), avg(rc, "yavg"))
        ctx.score(row, ck, "satavg", fr, avg(ro, "satavg"), avg(rc, "satavg"))
        ctx.score(row, ck, "glow", fr, avg(ro, "glow"), avg(rc, "glow"), note="% of kept pixels with Y > 235")
        # diagnostic: pixel-wise thumbnail distance
        kt = small_keep(mk.keep(mid), T_W, T_H)
        des = []
        for n in range(a, b + 1, max(1, (b - a) // 12 or 1)):
            to, tc = ctx.O.thumb(n), ctx.C.thumb(ctx.map(n))
            if to is None or tc is None:
                continue
            d = skcolor.deltaE_ciede2000(skcolor.rgb2lab(to / 255.0), skcolor.rgb2lab(tc / 255.0))
            des.append(float(d[kt].mean()))
        if des:
            ctx.add(row, ck, "thumb_de_px", fr, "", "", round(float(np.mean(des)), 3), "", "diagnostic",
                    "mean per-pixel CIEDE2000 of matched thumbnails")


def sc_lighting(ctx, row, plan):
    p = ctx.path(row, "lighting")
    if p is None:
        if not plan:
            ctx.untestable(row, "all", "key_fill", "missing input lighting (data/lighting.csv)")
        return
    rows = read_csv(p)
    if plan:
        for r in rows:
            n = int(float(r["frame"]))
            if ctx.in_scope(row, n):
                ctx.need("O", n)
                ctx.need("C", ctx.map(n))
        return
    for r in rows:
        n = int(float(r["frame"]))
        if not ctx.in_scope(row, n):
            continue
        ck = r.get("shot") or "f%d" % n
        Fo, Fc = ctx.frame("O", n), ctx.frame("C", ctx.map(n))
        if Fc is None:
            ctx.untestable(row, ck, "key_fill", "candidate lacks frame")
            continue
        Yo, Yc = ylim(luma(Fo)), ylim(luma(Fc))
        lb, sb = _box(r.get("lit_box")), _box(r.get("shadow_box"))
        if lb and sb:
            kf = lambda Yl: float(np.median(Yl[int(lb[1]):int(lb[1] + lb[3]), int(lb[0]):int(lb[0] + lb[2])])) / \
                max(1e-6, float(np.median(Yl[int(sb[1]):int(sb[1] + sb[3]), int(sb[0]):int(sb[0] + sb[2])])))
            ctx.score(row, ck, "key_fill", str(n), kf(Yo), kf(Yc), note="median Y lit box / shadow box")
        else:
            ctx.untestable(row, ck, "key_fill", "no lit_box/shadow_box")
        sk, base = r.get("shadow_key"), _box(r.get("caster_base") + " 0 0") if r.get("caster_base") else None
        if sk and base:
            def sdir(F):
                m = _key_comp(F, sk, _box(r.get("shadow_search")))
                if not m.any():
                    return None
                cx, cy = _centroid(m)
                return math.degrees(math.atan2(cy - base[1], cx - base[0]))
            do, dc = sdir(Fo), sdir(Fc)
            if do is None:
                ctx.untestable(row, ck, "shadow_dir_deg", "shadow key finds nothing on orig")
            elif dc is None:
                ctx.missing(row, ck, "shadow_dir_deg", str(n), do, "no shadow in candidate")
            else:
                ctx.score(row, ck, "shadow_dir_deg", str(n), do, dc, value=abs((dc - do + 180) % 360 - 180))
        else:
            ctx.untestable(row, ck, "shadow_dir_deg", "no shadow_key/caster_base")
        se, ch = r.get("soft_edge"), _num(r.get("caster_h"))
        if se and ch:
            x, y, a = [float(v) for v in re.split(r"[\s,]+", se.strip())[:3]]
            eo, ec = edge_spread(luma(Fo), x, y, a)[0], edge_spread(luma(Fc), x, y, a)[0]
            if math.isnan(eo):
                ctx.untestable(row, ck, "softness", "no shadow edge on orig")
            elif math.isnan(ec):
                ctx.missing(row, ck, "softness", str(n), eo / ch, "no shadow edge in candidate")
            else:
                ctx.score(row, ck, "softness", str(n), eo / ch, ec / ch, note="penumbra 10-90 width / caster height")
        else:
            ctx.untestable(row, ck, "softness", "no soft_edge/caster_h")
        ctx.view(row, ck, "rim", str(n))


def sc_grain_vignette(ctx, row, plan):
    pp = ctx.path(row, "patches")
    shots, note = _shots(ctx, row)
    prow = read_csv(pp) if pp else []
    if plan:
        for r in prow:
            n = int(float(r["frame"]))
            if ctx.in_scope(row, n):
                ctx.need("O", n)
                ctx.need("C", ctx.map(n))
        for _, a, b, mid in shots:
            if ctx.in_scope(row, a, b):
                ctx.need("O", mid)
                ctx.need("C", ctx.map(mid))
        return
    if not prow:
        ctx.untestable(row, "all", "noise_std", "missing input patches (flat patches for grain)")
    for r in prow:
        n = int(float(r["frame"]))
        if not ctx.in_scope(row, n):
            continue
        ck = r.get("shot") or "f%d" % n
        Fo, Fc = ctx.frame("O", n), ctx.frame("C", ctx.map(n))
        if Fc is None:
            ctx.untestable(row, ck, "noise_std", "candidate lacks frame")
            continue
        box = _box((r["x"], r["y"], r["w"], r["h"]))
        ctx.score(row, ck, "noise_std", str(n), noise_std(luma(Fo), box), noise_std(luma(Fc), box),
                  note="std of Y minus its 3x3 median")
    mk = ctx.maskobj
    for sid, a, b, mid in shots:
        if not ctx.in_scope(row, a, b):
            continue
        Fo, Fc = ctx.frame("O", mid), ctx.frame("C", ctx.map(mid))
        if Fc is None:
            continue
        k = mk.keep(mid)
        ctx.score(row, str(sid), "falloff", str(mid), vignette_falloff(ylim(luma(Fo)), k), vignette_falloff(ylim(luma(Fc)), k),
                  note=("mean Y r>=0.85 / r<=0.30. " + note).strip())


def _median_hex(F, m):
    return np.median(F[m], axis=0) if m.any() else None


def sc_cast(ctx, row, plan):
    p = ctx.path(row, "cast")
    if p is None:
        if not plan:
            ctx.untestable(row, "all", "silhouette_iou", "missing input cast (data/cast.json with keys)")
        return
    with open(p) as f:
        cast = json.load(f)
    cast = cast.get("cast", cast) if isinstance(cast, dict) else cast
    if plan:
        for c in cast:
            for n in c.get("frames", []):
                if c.get("key") and ctx.in_scope(row, int(n)):
                    ctx.need("O", int(n))
                    ctx.need("C", ctx.map(int(n)))
        return
    for c in cast:
        cid = c.get("id", "?")
        if not c.get("key"):
            ctx.untestable(row, cid, "silhouette_iou", "no colour key for this character")
            continue
        for n in c.get("frames", []):
            n = int(n)
            if not ctx.in_scope(row, n):
                continue
            ck = "%s@%d" % (cid, n)
            Fo, Fc = ctx.frame("O", n), ctx.frame("C", ctx.map(n))
            if Fc is None:
                ctx.untestable(row, ck, "silhouette_iou", "candidate lacks frame")
                continue
            sr = _box(c.get("search"))
            mo = _key_comp(Fo, c["key"], sr, fill=True)
            mc = _key_comp(Fc, c["key"], sr, fill=True)
            if not mo.any():
                ctx.untestable(row, ck, "silhouette_iou", "key finds nothing on orig")
                continue
            if not mc.any():
                ctx.missing(row, ck, "present", str(n), "", "character key finds nothing in candidate")
                continue
            ctx.score(row, ck, "silhouette_iou", str(n), int(mo.sum()), int(mc.sum()), value=mask_iou(mo, mc))
            bo, bc = mask_box(mo, False), mask_box(mc, False)
            ctx.score(row, ck, "height", str(n), bo[3], bc[3])
            if c.get("costume_key"):
                co = key_mask(Fo, c["costume_key"], bo)
                cc = key_mask(Fc, c["costume_key"], bc)
                ho, hc = _median_hex(Fo, co), _median_hex(Fc, cc)
                if ho is None:
                    ctx.untestable(row, ck, "costume_de", "costume key empty on orig")
                elif hc is None:
                    ctx.missing(row, ck, "costume_de", str(n), rgb2hex(ho), "costume key empty in candidate")
                else:
                    ctx.score(row, ck, "costume_de", str(n), rgb2hex(ho), rgb2hex(hc), value=float(de2000(rgb2lab(ho), rgb2lab(hc))))
            wo, wc = outline_width(Fo, mo), outline_width(Fc, mc)
            if math.isnan(wo):
                ctx.untestable(row, ck, "outline_px", "no outline contrast on orig")
            elif math.isnan(wc) and outline_contrast(Fo, mo) < 2 * OUTLINE_MIN_CONTRAST:
                ctx.untestable(row, ck, "outline_px", "outline contrast on orig %.1f is under twice the %.0f limit: "
                               "too marginal to read a missing outline" % (outline_contrast(Fo, mo), OUTLINE_MIN_CONTRAST))
            elif math.isnan(wc):
                ctx.missing(row, ck, "outline_px", str(n), wo, "no outline in candidate")
            else:
                ctx.score(row, ck, "outline_px", str(n), wo, wc)
            ctx.view(row, ck, "lock_sheet", str(n))
        po, pcand = ctx.path(row, "mouth_orig"), ctx.path(row, "mouth_cand")
        if po and pcand:
            mo_ = {int(float(r["frame"])): r["state"] for r in read_csv(po) if r.get("character", cid) == cid}
            mc_ = {int(float(r["frame"])): r["state"] for r in read_csv(pcand) if r.get("character", cid) == cid}
            common = [n for n in mo_ if ctx.map(n) in mc_ and ctx.in_scope(row, n)]
            if common:
                ctx.score(row, cid, "mouth_agree", "%d frames" % len(common), "", "",
                          value=float(np.mean([mo_[n] == mc_[ctx.map(n)] for n in common])))
        elif any(ctx.in_scope(row, int(n)) for n in c.get("frames", [])):
            ctx.view(row, cid, "mouth_agree")


def sc_sets_props(ctx, row, plan):
    p = ctx.path(row, "assets")
    if p is None:
        if not plan:
            ctx.untestable(row, "all", "present", "missing input assets (data/assets.csv with keys)")
        return
    rows = read_csv(p)
    if plan:
        for r in rows:
            n = int(float(r.get("hero") or r.get("frame")))
            if ctx.in_scope(row, n):
                ctx.need("O", n)
                ctx.need("C", ctx.map(n))
        return
    for r in rows:
        n = int(float(r.get("hero") or r.get("frame")))
        if not ctx.in_scope(row, n):
            continue
        ck = r.get("item") or r.get("id") or "f%d" % n
        if not r.get("key"):
            ctx.view(row, ck, "present", str(n))
            continue
        Fo, Fc = ctx.frame("O", n), ctx.frame("C", ctx.map(n))
        if Fc is None:
            ctx.untestable(row, ck, "present", "candidate lacks frame")
            continue
        sr = _box(r.get("search"))
        mo, mc = _key_comp(Fo, r["key"], sr), _key_comp(Fc, r["key"], sr)
        if not mo.any():
            ctx.untestable(row, ck, "present", "key finds nothing on orig")
            continue
        if not mc.any():
            ctx.missing(row, ck, "present", str(n), "", "item key finds nothing in candidate")
            continue
        ctx.score(row, ck, "present", str(n), True, True, value=True)
        bo, bc = mask_box(mo, False), mask_box(mc, False)
        ctx.score(row, ck, "box_iou", str(n), str(bo), str(bc), value=box_iou(bo, bc))
        ho, hc = _median_hex(Fo, mo), _median_hex(Fc, mc)
        ctx.score(row, ck, "de", str(n), rgb2hex(ho), rgb2hex(hc), value=float(de2000(rgb2lab(ho), rgb2lab(hc))))
        ctx.score(row, ck, "proportion", str(n), bo[2] / bo[3], bc[2] / bc[3], note="box width/height")


OVERLAY_SHAPE_RULE = ("hausdorff = symmetric HD95 of the mask boundaries / frame width; width_px = 2 x the mean of the "
                      "edge distances (distance transform over the mask) at or above their 80th percentile. A single "
                      "percentile lands on the transform's discrete values (sqrt of integers), so one step moved the width "
                      "by up to 2 px on a CRF 28 re-encode; the top-20 % mean is sub-pixel")


def _band_width(dt_vals):
    """OVERLAY_SHAPE_RULE width from the distance-transform values inside a mask."""
    v = np.asarray(dt_vals, float)
    if v.size == 0:
        return float("nan")
    return 2.0 * float(v[v >= np.percentile(v, 80)].mean())
DRAWON_MIN_PX = 150      # draw-on start: first frame of the run (>= this many cleaned key px, at 720) that holds the peak
DRAWON_PRE = 20          # frames searched before the spec's draw-on start


OVERLAY_LINK_PX = 2      # key pixels within this many px of each other belong to one component (speck rule)


def _overlay_mask(F, key, search, min_area=40, min_share=0.1, link=OVERLAY_LINK_PX):
    """Overlay key inside its search box, without specks: components under 40 px or under 10 % of
    the largest component are dropped (compression noise and stray same-hue pixels would
    otherwise set the Hausdorff distance and the draw-on frames). Components are found on the key
    dilated by `link` px, so a thin part that compression cuts off by a gap of a few px stays with
    its overlay (on a CRF 28 re-encode a 744 px ribbon tip was split off and dropped, which set
    HD95 to 25 px). A 2 px link bridges that gap; 3 px also joins a stray same-hue piece next to a
    translucent bar (re-encode HD95 worst: link 0 0.035, 1 0.034, 2 0.014, 3 0.022). The returned
    mask holds only key pixels."""
    m = key_mask(F, key, search)
    if not m.any():
        return m
    grown = cv2.dilate(m.astype(np.uint8), _disk(link)) > 0 if link else m
    lab_, nl = ndimage.label(grown)
    idx = np.arange(1, nl + 1)
    area = ndimage.sum(m, lab_, idx)          # key pixels per linked component
    keep = area >= max(min_area, min_share * float(area.max()))
    return np.isin(lab_, idx[keep]) & m


def sc_overlays(ctx, row, plan):
    p = ctx.path(row, "overlays")
    if p is None:
        if not plan:
            ctx.untestable(row, "all", "hausdorff", "missing input overlays (data/overlays.json with keys)")
        return
    with open(p) as f:
        ovs = json.load(f)
    ovs = ovs.get("overlays", ovs) if isinstance(ovs, dict) else ovs
    if plan:
        for o in ovs:
            if not o.get("key"):
                continue
            for n in o.get("hero", []):
                if ctx.in_scope(row, int(n)):
                    ctx.need("O", int(n))
                    ctx.need("C", ctx.map(int(n)))
            d = o.get("drawon")
            if d and ctx.in_scope(row, d[0], d[1]):
                sr = _box(o.get("search")) or (0, 0, FW, FH)
                for n in range(int(d[0]) - DRAWON_PRE, int(d[1]) + 7):
                    ctx.need("O", n, sr)
                    ctx.need("C", ctx.map(n), sr)
        return
    for o in ovs:
        oid = o.get("id", "?")
        if not o.get("key"):
            ctx.untestable(row, oid, "hausdorff", "no colour key for this overlay")
            continue
        sr = _box(o.get("search"))
        offs = []
        for n in o.get("hero", []):
            n = int(n)
            if not ctx.in_scope(row, n):
                continue
            ck = "%s@%d" % (oid, n)
            Fo, Fc = ctx.frame("O", n), ctx.frame("C", ctx.map(n))
            if Fc is None:
                ctx.untestable(row, ck, "hausdorff", "candidate lacks frame")
                continue
            mo, mc = _overlay_mask(Fo, o["key"], sr), _overlay_mask(Fc, o["key"], sr)
            if not mo.any():
                ctx.untestable(row, ck, "hausdorff", "key finds nothing on orig")
                continue
            if not mc.any():
                ctx.missing(row, ck, "present", str(n), "", "overlay key finds nothing in candidate")
                continue
            # OVERLAY_SHAPE_RULE: the skeleton's max Hausdorff and median width jump with spur branches
            # under compression even when the masks agree (IoU 0.91-0.99); the boundary HD95 and the
            # 90th-percentile half-width do not
            bo = np.argwhere(mo & ~ndimage.binary_erosion(mo))
            bc_ = np.argwhere(mc & ~ndimage.binary_erosion(mc))
            ctx.score(row, ck, "hausdorff", str(n), len(bo), len(bc_), value=hd95(bo, bc_) / FW,
                      note="95th-percentile symmetric boundary distance / frame width")
            dto, dtc = ndimage.distance_transform_edt(mo), ndimage.distance_transform_edt(mc)
            wo, wc = _band_width(dto[mo]), _band_width(dtc[mc])
            ctx.score(row, ck, "width_px", str(n), wo, wc, note="2 x mean of the edge distances at or above their 80th percentile (OVERLAY_SHAPE_RULE)")
            ho, hc = _median_hex(Fo, dto >= 1.5), _median_hex(Fc, dtc >= 1.5)
            if ho is not None and hc is not None:
                ctx.score(row, ck, "de", str(n), rgb2hex(ho), rgb2hex(hc), value=float(de2000(rgb2lab(ho), rgb2lab(hc))))
            if o.get("anchor_key"):
                ao = _key_comp(Fo, o["anchor_key"], _box(o.get("anchor_search")))
                ac = _key_comp(Fc, o["anchor_key"], _box(o.get("anchor_search")))
                if ao.any() and ac.any():
                    (x1, y1), (x2, y2) = _centroid(mo), _centroid(ao)
                    (x3, y3), (x4, y4) = _centroid(mc), _centroid(ac)
                    offs.append((n, x1 - x2, y1 - y2, x3 - x4, y3 - y4))
        if len(offs) >= 2:
            n0, a, b, c, d = offs[0]
            v = max(math.hypot((c2 - c) - (a2 - a), (d2 - d) - (b2 - b)) for _, a2, b2, c2, d2 in offs[1:])
            ctx.score(row, oid, "anchor_px", ",".join(str(x[0]) for x in offs), "", "", value=v,
                      note="drift of overlay-to-anchor offset, candidate minus original")
        d = o.get("drawon")
        if d and ctx.in_scope(row, d[0], d[1]):
            def times(which, mp):
                cnt = []
                for n in range(int(d[0]) - DRAWON_PRE, int(d[1]) + 7):
                    F = ctx.frame(which, mp(n))
                    if F is None:
                        return None
                    cnt.append(int(_overlay_mask(F, o["key"], sr).sum()))
                cnt = np.array(cnt, float)
                if cnt.max() < DRAWON_MIN_PX:
                    return None
                # the overlay's run: consecutive frames with >= DRAWON_MIN_PX px that hold the window's peak
                # (stray same-hue objects passing earlier in the window do not start the draw-on)
                s = int(np.argmax(cnt))
                while s > 0 and cnt[s - 1] >= DRAWON_MIN_PX:
                    s -= 1
                e = s + int(np.nonzero(cnt[s:] >= 0.9 * cnt.max())[0][0])
                return int(d[0]) - DRAWON_PRE + s, int(d[0]) - DRAWON_PRE + e
            to, tc = times("O", lambda n: n), times("C", ctx.map)
            if to is None:
                ctx.untestable(row, oid, "drawon_f", "no overlay pixels on orig in the draw-on window")
            elif tc is None:
                ctx.missing(row, oid, "drawon_f", "%d-%d" % tuple(d), "%d-%d" % to, "no overlay pixels in candidate")
            else:
                ctx.score(row, oid, "drawon_f", "%d-%d" % tuple(d), "%d-%d" % to, "%d-%d" % tc,
                          value=max(abs(tc[0] - to[0]), abs(tc[1] - to[1])),
                          note="start of the run of frames with >= %d key px (specks removed) holding the peak; first frame at 90 %% of the peak" % DRAWON_MIN_PX)


def sc_vfx(ctx, row, plan):
    p = ctx.path(row, "vfx")
    if p is None:
        if not plan:
            ctx.untestable(row, "all", "start_f", "missing input vfx (data/vfx.csv with keys)")
        return
    rows = read_csv(p)

    def region(r):
        b = _box((r["x"], r["y"], r["w"], r["h"]))
        gx, gy = b[2] * 0.25, b[3] * 0.25
        return (max(0, b[0] - gx), max(0, b[1] - gy), b[2] + 2 * gx, b[3] + 2 * gy)
    if plan:
        for r in rows:
            a, b = int(float(r["first"])), int(float(r["last"]))
            if r.get("key") and ctx.in_scope(row, a, b):
                for n in range(a - 8, b + 9):
                    if 0 <= n < ctx.O.N:
                        ctx.need("O", n, region(r))
                        ctx.need("C", ctx.map(n), region(r))
        return
    share = ctx.thr["vfx"].get("on_share", 0.2)
    for r in rows:
        a, b = int(float(r["first"])), int(float(r["last"]))
        if not ctx.in_scope(row, a, b):
            continue
        ck = r.get("id") or "%d-%d" % (a, b)
        if not r.get("key"):
            ctx.view(row, ck, "start_f", "%d-%d" % (a, b))
            continue
        sr = region(r)

        def event(which, mp):
            cnt, boxes, cols = [], [], []
            for n in range(max(0, a - 8), min(ctx.O.N, b + 9)):
                F = ctx.frame(which, mp(n))
                if F is None:
                    return None
                m = key_mask(F, r["key"], sr)
                cnt.append(int(m.sum()))
                boxes.append(mask_box(m, False))
                if m.any():
                    cols.append(np.median(F[m], 0))
            cnt = np.array(cnt, float)
            if cnt.max() <= 0:
                return None
            on = np.nonzero(cnt >= share * cnt.max())[0]
            s, e = int(on[0]), int(on[-1])
            bb = [bx for bx in boxes[s:e + 1] if bx]
            x0 = min(v[0] for v in bb); y0 = min(v[1] for v in bb)
            x1 = max(v[0] + v[2] for v in bb); y1 = max(v[1] + v[3] for v in bb)
            return max(0, a - 8) + s, e - s + 1, (x0, y0, x1 - x0, y1 - y0), np.median(cols, 0)
        eo, ec = event("O", lambda n: n), event("C", ctx.map)
        fr = "%d-%d" % (a, b)
        if eo is None:
            ctx.untestable(row, ck, "start_f", "key finds nothing on orig")
            continue
        if ec is None:
            ctx.missing(row, ck, "present", fr, r.get("kind", ""), "effect key finds nothing in candidate")
            continue
        ctx.score(row, ck, "start_f", fr, eo[0], ctx.tm.cand_to_orig(ec[0]) if ctx.cut == "TT" else ec[0])
        ctx.score(row, ck, "duration", fr, eo[1], ec[1])
        ctx.score(row, ck, "region_iou", fr, str(eo[2]), str(ec[2]), value=box_iou(eo[2], ec[2]))
        ctx.score(row, ck, "de", fr, rgb2hex(eo[3]), rgb2hex(ec[3]), value=float(de2000(rgb2lab(eo[3]), rgb2lab(ec[3]))))


def _card_geo(T, s, e):
    rs = [T.row(n) for n in range(min(e, s + 2), e + 1)]
    rs = [r for r in rs if r and r.get("cap_px")]
    if not rs:
        return None
    med = lambda k: float(np.median([r[k] for r in rs if r.get(k) is not None])) if any(r.get(k) is not None for r in rs) else None
    fills = [hex2rgb(r["cap_fill"]) for r in rs if r.get("cap_fill")]
    strokes = [hex2rgb(r["cap_stroke"]) for r in rs if r.get("cap_stroke")]
    return {"cx": med("cap_cx"), "cy": med("cap_cy"), "h": med("cap_h"), "w": med("cap_w"), "sw": med("cap_stroke_w"),
            "fill": np.median(fills, 0) if fills else None, "stroke": np.median(strokes, 0) if strokes else None}


def _loose_glyph(rgb, y0, y1, ref, grow_box=8, min_area=40):
    """Glyph mask for shape scoring: caption fill pixels (Y > 215 within 6 px of Y < 60) inside the
    box of the reference mask `ref` (the original card's fill mask) grown 8 px, in components of
    >= 40 px. Unlike caption_mask it does not drop whole letters whose ring or mean luma moves
    under compression. Returns a full-frame bool mask."""
    ys, xs = np.nonzero(ref)
    out = np.zeros((FH, FW), bool)
    if len(xs) == 0:
        return out
    Y = ylim(luma(rgb[y0:y1]))
    near = cv2.dilate((Y < CAP["dark_y"]).astype(np.uint8), _disk(CAP["near_px"])) > 0
    fill = (Y > CAP["fill_y"]) & near
    bx0, bx1 = max(0, xs.min() - grow_box), min(FW, xs.max() + grow_box + 1)
    by0, by1 = max(y0, ys.min() - grow_box), min(y1, ys.max() + grow_box + 1)
    box = np.zeros_like(fill)
    box[by0 - y0:by1 - y0, bx0:bx1] = True
    m = fill & box
    lab_, nl = ndimage.label(m)
    if nl:
        idx = np.arange(1, nl + 1)
        area = ndimage.sum(m, lab_, idx)
        m = np.isin(lab_, idx[area >= min_area])
    out[y0:y1] = m
    return out


def _det_box(T, s, e):
    """Union of the caption detector's per-frame boxes over frames s+2..e of a card (x, y, w, h)."""
    rs = [T.row(n) for n in range(min(e, s + 2), e + 1)]
    rs = [r for r in rs if r and r.get("cap_px") and r.get("cap_x0") is not None]
    if not rs:
        return None
    x0, x1 = min(r["cap_x0"] for r in rs), max(r["cap_x1"] for r in rs)
    y0, y1 = min(r["cap_y0"] for r in rs), max(r["cap_y1"] for r in rs)
    return (int(x0), int(y0), int(x1 - x0 + 1), int(y1 - y0 + 1))


def _union_box(boxes, grow=0):
    bb = [b for b in boxes if b]
    if not bb:
        return None
    x0 = min(b[0] for b in bb) - grow
    y0 = min(b[1] for b in bb) - grow
    x1 = max(b[0] + b[2] for b in bb) + grow
    y1 = max(b[1] + b[3] for b in bb) + grow
    return (max(0, x0), max(0, y0), min(FW, x1) - max(0, x0), min(FH, y1) - max(0, y0))


def _glyph_in_box(rgb, y0, y1, box, min_area=40):
    """Caption fill pixels (Y > 215 within 6 px of Y < 60) inside box, in components of >= 40 px
    (the _loose_glyph rule with an explicit box). Full-frame bool mask."""
    ref = np.zeros((FH, FW), bool)
    x, y, w, h = [int(v) for v in box]
    yy0, yy1 = max(y0, y), min(y1, y + h)
    if yy1 <= yy0 or w <= 0:
        return ref
    ref[yy0, x] = ref[yy1 - 1, x + w - 1] = True    # the two corners define the box for _loose_glyph
    return _loose_glyph(rgb, y0, y1, ref, grow_box=0, min_area=min_area)


CAPTION_CENTRE_RULE = ("cx, cy = centre of the glyph-mask box on each film's middle frame of the card, inside one box for "
                       "both films: the original card mask's box and both films' detected boxes, grown 8 px")
CAPTION_PAIR_RULE = "cards pair by a global greedy on the IoU of their intervals, each grown by the Close start tolerance"


def _card_glyph(T, n):
    for c in T.cards:
        if int(c["start"]) <= n <= int(c["end"]):
            return card_mask(T.card_npz, c["card"])
    return None


def sc_captions(ctx, row, plan):
    if plan:
        return
    pcards = ctx.path(row, "cards")
    if pcards:
        orig = [(r.get("card") or r.get("id"), int(float(r["start"])), int(float(r["end"]))) for r in read_csv(pcards)]
        src = "verified cards"
    else:
        orig = [(c["card"], int(c["start"]), int(c["end"])) for c in ctx.O.cards]
        src = "auto cards (unverified)"
    cand = [(c["card"], int(c["start"]), int(c["end"])) for c in ctx.C.cards]
    tw, cw = ctx.path(row, "take_words"), ctx.path(row, "card_words")
    take = None
    if ctx.cut == "TT" and tw and cw:
        with open(tw) as f:
            d = json.load(f)
        ws = [w for s in d.get("segments", []) for w in s.get("words", [])]
        with open(cw) as f:
            cmap = {str(k): v for k, v in json.load(f).items()}
        take = (ws, cmap)
    exp = {}
    for cid, s, e in orig:
        if take and cid in take[1]:
            i0 = take[1][cid][0]
            exp[cid] = (int(round(take[0][i0]["start"] * FPS)), ctx.map(e), "take words")
        else:
            exp[cid] = (ctx.map(s), ctx.map(e), "time map" if ctx.cut == "TT" else "same clock")
    pairs, glyph_jobs = [], []
    # CAPTION_PAIR_RULE: cards are paired by a global greedy on the IoU of their intervals, each grown by
    # the Close start tolerance, so a 1-frame card that is 2 frames late (a Pass) still finds its partner
    g = int(ctx.thr["captions"]["start_f"].get("close") or 0)
    for i, (cid, s, e) in enumerate(orig):
        es, ee, _ = exp[cid]
        for j, (k, a, b) in enumerate(cand):
            ov = min(b + g, ee + g) - max(a - g, es - g) + 1
            if ov > 0:
                pairs.append((ov / float(max(b, ee) - min(a, es) + 1 + 2 * g), i, j))
    match, used = {}, set()
    for iou, i, j in sorted(pairs, reverse=True):
        if i not in match and j not in used:
            match[i] = (iou, j)
            used.add(j)
    for i, (cid, s, e) in enumerate(orig):
        if not ctx.in_scope(row, s, e):
            continue
        fr = "%d-%d" % (s, e)
        es, ee, how = exp[cid]
        best = match.get(i)
        if best is None:
            if ctx.C.has(es):
                ctx.missing(row, cid, "present", fr, "", "no candidate card overlaps %d-%d" % (es, ee))
            else:
                ctx.untestable(row, cid, "present", "candidate lacks frame %d" % es)
            continue
        k, a, b = cand[best[1]]
        ctx.score(row, cid, "present", fr, cid, k, value=True, note=src)
        ctx.score(row, cid, "start_f", fr, es, a, note="expected from " + how)
        ctx.score(row, cid, "end_f", fr, ee, b, note="expected from " + how)
        go, gc = _card_geo(ctx.O, s, e), _card_geo(ctx.C, a, b)
        if go is None or gc is None:
            ctx.untestable(row, cid, "cx", "no caption pixels to measure")
            continue
        glyph_jobs.append((cid, fr, (min(e, s + 2) + e) // 2, (min(b, a + 2) + b) // 2, go, gc, (s, e, a, b)))
        if go["sw"] is not None and gc["sw"] is not None:
            ctx.score(row, cid, "stroke_px", fr, go["sw"], gc["sw"])
        else:
            ctx.untestable(row, cid, "stroke_px", "no stroke contrast")
        for sub, kk in (("fill_de", "fill"), ("stroke_de", "stroke")):
            if go[kk] is not None and gc[kk] is not None:
                ctx.score(row, cid, sub, fr, rgb2hex(go[kk]), rgb2hex(gc[kk]), value=float(de2000(rgb2lab(go[kk]), rgb2lab(gc[kk]))))
    # cap height and glyph shape on each card's middle frame, from the loose glyph mask inside the
    # original card's box (both films), decoded in one pass per film
    if glyph_jobs:
        y0c, y1c = ctx.O.meta["caption_search_rows"]
        fo = dict(ctx.O.src.iter_frames({j[2] for j in glyph_jobs}))
        fc = dict(ctx.C.src.iter_frames({j[3] for j in glyph_jobs}))
        for cid, fr, no, nc, go, gc, (s, e, a, b) in glyph_jobs:
            ref = _card_glyph(ctx.O, no)
            if ref is None or no not in fo or nc not in fc:
                ctx.untestable(row, cid, "glyph_iou", "no card mask or frame")
                continue
            # CAPTION_CENTRE_RULE: centre of the glyph mask's box on each film's middle frame, inside one box
            # shared by both films (the original card mask's box and both films' detected boxes, grown 8 px).
            # The detector's per-frame box drops a whole letter on some frames (a 7.5 px swing on one card).
            ub = _union_box([mask_box(ref, False), _det_box(ctx.O, s, e), _det_box(ctx.C, a, b)], 8)
            if ub is not None:
                go_, gc_ = _glyph_in_box(fo[no], y0c, y1c, ub), _glyph_in_box(fc[nc], y0c, y1c, ub)
                if go_.any() and gc_.any():
                    bo_, bc_ = mask_box(go_, False), mask_box(gc_, False)
                    xo, yo = bo_[0] + (bo_[2] - 1) / 2.0, bo_[1] + (bo_[3] - 1) / 2.0
                    xc, yc = bc_[0] + (bc_[2] - 1) / 2.0, bc_[1] + (bc_[3] - 1) / 2.0
                    ctx.score(row, cid, "cx", fr, xo, xc, value=abs(xc - xo) / FW, note="glyph-mask box centre (CAPTION_CENTRE_RULE)")
                    ctx.score(row, cid, "cy", fr, yo, yc, value=abs(yc - yo) / FH, note="glyph-mask box centre (CAPTION_CENTRE_RULE)")
                elif go_.any():
                    ctx.missing(row, cid, "cx", fr, "", "no caption glyph pixels in the candidate's middle frame")
            else:
                ctx.untestable(row, cid, "cx", "no caption box")
            mo, mc = _loose_glyph(fo[no], y0c, y1c, ref), _loose_glyph(fc[nc], y0c, y1c, ref)
            if not mo.any():
                ctx.untestable(row, cid, "glyph_iou", "no fill pixels on orig")
                continue
            ho = int(np.ptp(np.nonzero(mo.any(1))[0]) + 1)
            hc = int(np.ptp(np.nonzero(mc.any(1))[0]) + 1) if mc.any() else 0
            ctx.score(row, cid, "cap_h", fr, ho, hc, note="glyph-mask height on the middle frame (cap-height proxy)")
            ctx.score(row, cid, "glyph_iou", fr, int(mo.sum()), int(mc.sum()), value=centroid_align_iou(mo, mc) if mc.any() else 0.0,
                      note="centroid-aligned IoU (1 px grow) of the fill pixels inside the original card's box")
    for j, (k, a, b) in enumerate(cand):
        if j not in used and ctx.in_scope(row, ctx.tm.cand_to_orig(a), ctx.tm.cand_to_orig(b)):
            ctx.score(row, "extra " + k, "extra", "%d-%d" % (a, b), "", k, value=False, note="candidate card with no original card")


def sc_sound(ctx, row, plan):
    if plan:
        return
    ck = "cut " + ctx.cut
    if ctx.C.src.kind != "video" or not ctx.C.meta.get("acodec"):
        ctx.untestable(row, ck, "integrated_lu", "candidate has no audio stream")
        return
    lo = ebur128(ctx.O.src.path)
    lc = ebur128(ctx.C.src.path)
    ctx.score(row, ck, "integrated_lu", "", lo["I"], lc["I"], note="LUFS")
    ctx.score(row, ck, "range_lu", "", lo["LRA"], lc["LRA"], note="LU")
    t = ctx.thr["sound"]["true_peak"]
    if lo["TP"] is not None and lc["TP"] is not None:
        lim = min(lo["TP"] + t.get("margin_db", 0.5), t.get("ceiling_dbtp", -1.0))
        ctx.score(row, ck, "true_peak", "", lo["TP"], lc["TP"], value=(lc["TP"] <= lim + 1e-9), note="limit %.2f dBTP" % lim)
    bed = ctx.inp(row, "bed")
    if isinstance(bed, dict) and "orig_lu" in bed and "cand_lu" in bed:
        ctx.score(row, ck, "bed_lu", "", bed["orig_lu"], bed["cand_lu"], note=bed.get("method", ""))
    else:
        ctx.untestable(row, ck, "bed_lu", "no bed-under-voice levels for both films (inputs.bed)")
    pc = ctx.path(row, "cues")
    if pc is None:
        ctx.untestable(row, ck, "cues", "missing input cues (data/audio_cues.csv)")
        return
    cues = [int(float(r["frame"])) for r in read_csv(pc) if r.get("frame") not in (None, "")]
    on = [int(round(x * FPS)) for x in audio_onsets(ctx.C.src.path)]
    tc = ctx.thr["sound"]["cues"]
    if not cues:
        ctx.untestable(row, ck, "cues", "no cue frames")
        return
    d = [min([abs(o - ctx.map(c)) for o in on] or [999]) for c in cues]
    s2 = float(np.mean([x <= tc.get("pass_f", 2) for x in d]))
    s4 = float(np.mean([x <= tc.get("close_f", 4) for x in d]))
    tier = 3 if s2 >= tc["pass"] else 2 if s4 >= tc["close"] else 1
    ctx.add(row, ck, "cues", "%d cues" % len(cues), "", "", "%.3f@%df %.3f@%df" % (s2, tc.get("pass_f", 2), s4, tc.get("close_f", 4)),
            tier, "scored", "share of cues with a candidate onset within the window (spectral flux)", tc)


def sc_phone_view(ctx, row, plan):
    if plan:
        return
    p = ctx.path(row, "phone_frames")
    if p is None:
        ctx.untestable(row, "all", "view", "missing input phone_frames (data/phone_frames.csv)")
        return
    for r in read_csv(p):
        n = int(float(r.get("frame")))
        if ctx.in_scope(row, n):
            ctx.view(row, "f%d" % n, "view", str(n))


SCORERS = {"format": sc_format, "edits": sc_edits, "edit_timing": sc_edit_timing, "camera": sc_camera,
           "composition": sc_composition, "lens": sc_lens, "dof": sc_dof, "motion_blur": sc_motion_blur,
           "grade": sc_grade, "lighting": sc_lighting, "grain_vignette": sc_grain_vignette, "cast": sc_cast,
           "sets_props": sc_sets_props, "overlays": sc_overlays, "vfx": sc_vfx, "captions": sc_captions,
           "sound": sc_sound, "phone_view": sc_phone_view}


# --------------------------------------------------------------------------- compare


def load_thresholds(path):
    thr = json.loads(json.dumps(DEFAULT_THRESHOLDS))
    if path:
        with open(path) as f:
            user = json.load(f)
        for k, v in user.items():
            if isinstance(v, dict) and isinstance(thr.get(k), dict):
                for s, d in v.items():
                    if isinstance(d, dict) and isinstance(thr[k].get(s), dict):
                        thr[k][s].update(d)
                    else:
                        thr[k][s] = d
            else:
                thr[k] = v
    return thr


def load_views(path):
    out = {}
    if path and os.path.exists(path):
        for r in read_csv(path):
            out[(r["row"], str(r.get("check", "*")), r["sub"])] = r
    return out


def parse_ranges(s):
    if not s:
        return None
    out = []
    for part in s.split(","):
        a, _, b = part.partition("-")
        out.append((int(a), int(b or a)))
    return out


def summarise(recs, rows, cut):
    """Check tiers (min over a check's scored sub-metrics), row tiers and the verdict words."""
    checks = {}
    for r in recs:
        if r["kind"] != "sub":
            continue
        key = (r["row"], r["check"])
        c = checks.setdefault(key, {"row": r["row"], "metric": r["metric"], "check": r["check"], "tiers": [],
                                    "status": set(), "frames": r["frames"]})
        if r["status"] in ("scored", "agent-checked") and r["tier"] != "":
            c["tiers"].append(int(r["tier"]))
        c["status"].add(r["status"].split(":")[0])
    out_checks = []
    for (rid, ck), c in checks.items():
        if c["tiers"]:
            t = min(c["tiers"])
            st = "agent-checked" if c["metric"] == "phone_view" and "agent-checked" in c["status"] else "scored"
            if c["status"] & {"pending [V]"}:
                st = "scored+pending"
        else:
            t = ""
            order = ["pending [V]", "untestable", "n/a", "agent-checked", "diagnostic", "scored"]
            st = min(c["status"], key=lambda x: order.index(x) if x in order else 1) if c["status"] else "untestable"
        out_checks.append({"row": rid, "metric": c["metric"], "check": ck, "tier": t, "status": st, "frames": c["frames"]})
    scored = [c for c in out_checks if c["tier"] != ""]
    gates = [c for c in scored if c["metric"] in GATES]
    others = [c for c in scored if c["metric"] not in GATES and c["metric"] != "phone_view"]
    phone = [c for c in out_checks if c["metric"] == "phone_view"]
    cnt = {k: sum(1 for c in scored if c["tier"] == v) for k, v in (("pass", 3), ("close", 2), ("off", 1), ("missing", 0))}
    n = len(scored)
    share = {k: (round(v / n, 4) if n else None) for k, v in cnt.items()}
    gates_ok = all(c["tier"] == 3 for c in gates) and bool(gates)
    oth_pass = (sum(1 for c in others if c["tier"] == 3) / len(others)) if others else None
    oth_ok = others == [] or (oth_pass >= 0.9 and all(c["tier"] >= 2 for c in others))
    phone_ok = bool(phone) and all(c["tier"] == 3 and c["status"] == "scored" for c in phone)
    pc = (sum(1 for c in scored if c["tier"] >= 2) / n) if n else 0
    present_gates = {r.get("metric") for r in rows if r.get("metric") in GATES and CUTS[r["metric"]] in ("both", cut)}
    scored_gates = {c["metric"] for c in gates}
    gates_missing = sorted(present_gates - scored_gates) + sorted(set(m for m in GATES if CUTS[m] in ("both", cut)) - present_gates)
    gates_ok = gates_ok and not gates_missing
    scope = " (picture only)" if cut == "RT" else ""
    if gates_ok and oth_ok and phone_ok:
        word = "1:1 PASS" + scope
    elif gates_ok and oth_ok and phone and all(c["tier"] == 3 for c in phone if c["tier"] != ""):
        word = "1:1 PASS pending phone check" + scope
    elif n and pc >= 0.9 and cnt["missing"] == 0:
        word = "CLOSE"
    else:
        word = "NOT 1:1"
    untest = sorted({"%s %s" % (c["row"], c["check"]) for c in out_checks if c["tier"] == "" and c["status"].startswith("untestable")})
    pending = sorted({"%s %s" % (c["row"], c["check"]) for c in out_checks if "pending" in c["status"]})
    by_row = {}
    for c in scored:
        by_row.setdefault(c["row"], []).append(c["tier"])
    return out_checks, {
        "cut": cut, "checks_scored": n, "counts": cnt, "shares": share,
        "gate_rows_all_pass": gates_ok, "gate_checks": len(gates), "gate_rows_without_scored_checks": gates_missing,
        "other_checks": len(others), "other_pass_share": round(oth_pass, 4) if oth_pass is not None else None,
        "other_none_off_or_missing": all(c["tier"] >= 2 for c in others) if others else None,
        "phone_view": "confirmed" if phone_ok else ("agent-checked" if any(c["status"] == "agent-checked" for c in phone) else "pending"),
        "verdict_this_cut": word,
        "row_tiers": {k: min(v) for k, v in by_row.items()},
        "untestable": untest, "pending_view": pending,
        "rule": "1:1 PASS needs the latest RT and TT rounds together; RT alone reports 'picture only'. "
                "Every gate row of this cut needs at least one scored check. "
                "Gates (Format, Edits, Edit timing, Captions, Sound) all Pass; >= 90 % of other checks Pass and none Off "
                "or Missing; Phone view confirmed by the user. CLOSE: >= 90 % of checks Pass or Close, none Missing."}


def check_alignment(O, C, cut):
    """RT frames are compared one to one, so the candidate must have the original's decoded frame
    count and (for an MP4) its first timestamp within half a frame. A candidate encoded without
    -fps_mode passthrough from a source whose first PTS is not 0 gains a frame at t = 0, which
    shifts every frame by one."""
    out = {"orig_frames": O.N, "cand_frames": C.N, "orig_first_pts": O.meta.get("first_pts"),
           "cand_first_pts": C.meta.get("first_pts"), "problems": []}
    if cut != "RT":
        return out
    if C.N != O.N:
        out["problems"].append("candidate has %d frames, original %d" % (C.N, O.N))
    po, pc = O.meta.get("first_pts"), C.meta.get("first_pts")
    if C.meta.get("kind") != "frames" and po is not None and pc is not None and abs(float(pc) - float(po)) > 0.5 / FPS:
        out["problems"].append("first PTS %.6f s vs original %.6f s" % (float(pc), float(po)))
    return out


def compare(orig, cand, spec_path, timemap=None, outdir=None, orig_tables=None, cand_tables=None,
            mask_path=None, thr_path=None, views_path=None, cut=None, only=None, metrics=None,
            allow_misaligned=False):
    t0 = time.time()
    with open(spec_path) as f:
        spec = json.load(f)
    base = os.path.dirname(os.path.abspath(spec_path))
    root = os.path.normpath(os.path.join(base, spec.get("root", ".")))
    if mask_path is None and spec.get("mask"):
        mp = spec["mask"] if os.path.isabs(spec["mask"]) else os.path.join(root, spec["mask"])
        mask_path = mp if os.path.exists(mp) else None
    outdir = outdir or os.path.join(os.getcwd(), "compare")
    os.makedirs(outdir, exist_ok=True)
    tm = TimeMap(timemap) if timemap else Identity()
    cut = cut or ("TT" if timemap else "RT")
    O = ensure_tables(orig, orig_tables or os.path.join(outdir, "tables-orig"), mask_path)
    C = ensure_tables(cand, cand_tables or os.path.join(outdir, "tables-cand"), mask_path, timemap)
    align = check_alignment(O, C, cut)
    for msg in align["problems"]:
        print("compare: WARNING " + msg, file=sys.stderr)
    if align["problems"] and cut == "RT" and not allow_misaligned:
        raise SystemExit("compare: refusing an RT comparison of misaligned frames (%s); re-encode the candidate with "
                         "-fps_mode passthrough (or -copyts), or pass --allow-misaligned to score it anyway"
                         % "; ".join(align["problems"]))
    thr = load_thresholds(thr_path)
    ctx = Ctx(spec, spec_path, O, C, thr, cut, tm, load_views(views_path), parse_ranges(only), outdir)
    ctx.maskobj = Mask(mask_path)
    ctx.spec_mask = mask_path
    ctx.keepg = _keep_g(ctx)
    rows = [r for r in spec.get("rows", []) if not metrics or r.get("metric") in metrics]
    active = []
    for r in rows:
        m = r.get("metric")
        if m not in SCORERS:
            ctx.add(r, "all", "-", "", "", "", "", "", "untestable: unknown metric '%s'" % m)
            continue
        if CUTS[m] not in ("both", cut):
            ctx.add(r, "all", "-", "", "", "", "", "", "n/a (%s row, cut %s)" % (CUTS[m], cut))
            continue
        if _low_conf(r.get("tag")) or str(r.get("tag", "")).upper() == "U":
            ctx.add(r, "all", "-", "", "", "", "", "", "untestable: original value is %s" % r.get("tag"))
            continue
        active.append(r)
        SCORERS[m](ctx, r, True)
    ctx.load()
    for r in active:
        try:
            SCORERS[r["metric"]](ctx, r, False)
        except Exception as e:      # one broken row must not hide the others
            ctx.add(r, "all", "-", "", "", "", "", "", "untestable: scorer error %s: %s" % (type(e).__name__, e))
    checks, verdict = summarise(ctx.recs, rows, cut)
    # scorecard: sub lines, then check lines, then row lines
    with open(os.path.join(outdir, "scorecard.csv"), "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=REC_COLS)
        w.writeheader()
        for r in ctx.recs:
            w.writerow({k: _fmt(r.get(k)) if not isinstance(r.get(k), str) else r.get(k) for k in REC_COLS})
        for c in checks:
            w.writerow({"row": c["row"], "element": ELEMENT.get(c["metric"], c["metric"]), "metric": c["metric"], "kind": "check",
                        "check": c["check"], "frames": c["frames"], "tier": c["tier"], "status": c["status"]})
        for r in rows:
            ts = [c["tier"] for c in checks if c["row"] == r["id"] and c["tier"] != ""]
            sk = ctx.skipped.get(r["id"], 0)
            w.writerow({"row": r["id"], "element": ELEMENT.get(r.get("metric"), r.get("metric")), "metric": r.get("metric"),
                        "kind": "row", "check": "ROW", "tier": min(ts) if ts else "",
                        "status": "scored" if ts else "no scored checks",
                        "note": ("%d checks scored" % len(ts)) + ("; %d not probed (outside --only)" % sk if sk else "")})
    verdict.update({"alignment": align})
    verdict.update({"orig": O.src.path, "cand": C.src.path, "spec": os.path.abspath(spec_path),
                    "thresholds": os.path.abspath(thr_path) if thr_path else "built-in draft",
                    "thresholds_sha256": sha256_file(thr_path) if thr_path else None,
                    "timemap": os.path.abspath(timemap) if timemap else None, "only": only,
                    "seconds": round(time.time() - t0, 1), "tool": "fidelity.py " + VERSION})
    with open(os.path.join(outdir, "verdict.json"), "w") as f:
        json.dump(verdict, f, indent=1)
    print("compare: %d sub-metrics, %d checks scored; pass %s close %s off %s missing %s; %s (%s cut) -> %s" % (
        len(ctx.recs), verdict["checks_scored"], verdict["counts"]["pass"], verdict["counts"]["close"],
        verdict["counts"]["off"], verdict["counts"]["missing"], verdict["verdict_this_cut"], cut, outdir))
    return verdict


# --------------------------------------------------------------------------- side by side


def _frame_list(spec, N):
    if not spec:
        return [int(round(i * (N - 1) / 7.0)) for i in range(8)]
    if os.path.exists(spec):
        rows = read_csv(spec)
        return [int(float(r.get("frame") or r.get("n"))) for r in rows]
    out = []
    for part in str(spec).split(","):
        a, _, b = part.partition("-")
        out.extend(range(int(a), int(b or a) + 1))
    return out


def _contiguous_pattern(src):
    names = [f for _, f in src.files]
    idx = [n for n, _ in src.files]
    if idx != list(range(idx[0], idx[0] + len(idx))):
        return None
    m = re.match(r"^(\d+)\.(\w+)$", names[0])
    width = len(m.group(1))
    if not all(len(JPG_RE.match(f).group(1)) == width for f in names):
        return None
    return os.path.join(src.path, "%%0%dd.%s" % (width, m.group(2))), idx[0]


def _label(img, text):
    im = img.copy()
    cv2.rectangle(im, (4, 4), (8 + 12 * len(text), 34), (0, 0, 0), -1)
    cv2.putText(im, text, (8, 28), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (255, 255, 0), 2, cv2.LINE_AA)
    return im


def sbs(orig, cand, out, timemap=None, frames=None, tile=360, sheets_dir=None):
    O, C = Source(orig), Source(cand)
    tm = TimeMap(timemap) if timemap else Identity()
    os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
    # The prompt's core command, with one change: both inputs are re-timed to their decoded
    # frame index (setpts=N/(30*TB)) so output frame k pairs ORIG k with CAND k. Without it the
    # source's first PTS (0.033 s) against a candidate starting at 0 mis-pairs frames 2 and 4
    # and adds 3 duplicated frames (E-entry of the sbs test).
    fc = ("[0:v]setpts=N/(30*TB),scale=360:640,split[o1][o2];[1:v]setpts=N/(30*TB),scale=360:640,split[n1][n2];"
          "[o1]drawtext=text='orig %{n}':x=8:y=8:fontsize=22:fontcolor=yellow:box=1:boxcolor=black@0.6[a];"
          "[n1]drawtext=text='new %{n}':x=8:y=8:fontsize=22:fontcolor=yellow:box=1:boxcolor=black@0.6[b];"
          "[o2][n2]blend=all_mode=average[e];[a][b][e]hstack=inputs=3")
    pat = _contiguous_pattern(C) if C.kind == "frames" else None
    if timemap is None and (C.kind == "video" or pat):
        cin = ["-i", C.path] if C.kind == "video" else ["-framerate", "30", "-start_number", str(pat[1]), "-i", pat[0]]
        cmd = ["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", O.path] + cin + [
            "-filter_complex", fc, "-map", "0:a?", "-c:v", "libx264", "-crf", "18", "-c:a", "aac", out]
        subprocess.run(cmd, check=True)
    else:
        # candidate resampled on the original's clock (TT) and labelled with its own frame number
        fc2 = ("[0:v]setpts=N/(30*TB),scale=360:640,split[o1][o2];[1:v]setpts=N/(30*TB),split[n1][n2];"
               "[o1]drawtext=text='orig %{n}':x=8:y=8:fontsize=22:fontcolor=yellow:box=1:boxcolor=black@0.6[a];"
               "[o2][n2]blend=all_mode=average[e];[a][n1][e]hstack=inputs=3")
        cmd = ["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", O.path, "-f", "rawvideo", "-pix_fmt", "rgb24",
               "-s", "360x640", "-framerate", "30", "-i", "-", "-filter_complex", fc2, "-map", "0:a?",
               "-c:v", "libx264", "-crf", "18", "-c:a", "aac", out]
        p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
        N = O.n or len(O.pts())
        gen = C.iter_frames()
        cur_n, cur = -1, None
        blank = np.zeros((640, 360, 3), np.uint8)
        try:
            for n in range(N):
                m = tm.orig_to_cand(n)
                while cur_n < m:
                    try:
                        cur_n, cur = next(gen)
                    except StopIteration:
                        break
                img = _label(cv2.resize(cur, (360, 640), interpolation=cv2.INTER_AREA), "new %d" % m) if cur is not None and cur_n == m else blank
                p.stdin.write(np.ascontiguousarray(img).tobytes())
        finally:
            p.stdin.close()
            p.wait()
    # pair sheets: 4 matched pairs per sheet, original above recreation
    N = O.n or len(O.pts())
    fl = [n for n in _frame_list(frames, N) if 0 <= n < N]
    fo = O.get_frames(fl)
    fcand = C.get_frames([tm.orig_to_cand(n) for n in fl])
    sd = sheets_dir or os.path.dirname(os.path.abspath(out))
    os.makedirs(sd, exist_ok=True)
    th = int(round(tile * FH / FW))
    written = []
    for s in range(0, len(fl), 4):
        grp = fl[s:s + 4]
        sheet = np.full((2 * th + 3 * 6, len(grp) * tile + (len(grp) + 1) * 6, 3), 24, np.uint8)
        for i, n in enumerate(grp):
            m = tm.orig_to_cand(n)
            a = cv2.resize(fo[n], (tile, th), interpolation=cv2.INTER_AREA)
            b = cv2.resize(fcand[m], (tile, th), interpolation=cv2.INTER_AREA) if m in fcand else np.zeros((th, tile, 3), np.uint8)
            x = 6 + i * (tile + 6)
            sheet[6:6 + th, x:x + tile] = _label(a, "orig %d" % n)
            sheet[12 + th:12 + 2 * th, x:x + tile] = _label(b, "new %d" % m)
        path = os.path.join(sd, "pairs_%02d.png" % (s // 4 + 1))
        Image.fromarray(sheet).save(path)
        written.append(path)
    print("sbs: %s + %d pair sheets (%s)" % (out, len(written), ", ".join(os.path.basename(w) for w in written)))
    return written


# --------------------------------------------------------------------------- small tools


def cmd_frames(a):
    src = Source(a.video)
    want = []
    for part in a.frames:
        x, _, y = part.partition("-")
        want.extend(range(int(x), int(y or x) + 1))
    os.makedirs(a.outdir, exist_ok=True)
    for n, rgb in src.iter_frames(set(want)):
        im = Image.fromarray(rgb)
        if a.width and a.width != FW:
            im = im.resize((a.width, int(round(a.width * FH / FW))), Image.LANCZOS)
        im.save(os.path.join(a.outdir, "%04d.png" % n))
    print("frames: wrote %d PNG to %s" % (len(want), a.outdir))


def cmd_key(a):
    src = Source(a.video)
    F = src.get_frames([a.frame])[a.frame]
    m = key_mask(F, a.key, _box(a.search))
    lab_, nl = ndimage.label(m)
    print(json.dumps({"frame": a.frame, "pixels": int(m.sum()), "components": int(nl),
                      "box_all": mask_box(m, False), "box_largest": mask_box(m, True),
                      "centroid": [round(v, 1) for v in _centroid(m)] if m.any() else None,
                      "median_hex": rgb2hex(np.median(F[m], 0)) if m.any() else None}))
    if a.out:
        o = F.copy()
        o[m] = (0.4 * o[m] + 0.6 * np.array([255, 0, 255])).astype(np.uint8)
        Image.fromarray(o).save(a.out)


def cmd_edge(a):
    src = Source(a.video)
    F = src.get_frames([a.frame])[a.frame]
    w, c, off = edge_spread(luma(F), a.x, a.y, a.angle, a.half_len)
    print(json.dumps({"frame": a.frame, "esw_px": _r(w), "contrast": _r(c), "edge_offset_px": _r(off)}))


def cmd_blurcal(a):
    src = Source(a.video)
    fr = [int(v) for v in a.frames.split(",")]
    val = [int(v) for v in a.validate.split(",")] if a.validate else []
    angs = [float(v) for v in a.angles.split(",")]
    box = _box(a.box)
    mk = Mask(a.mask) if a.mask else None
    F = src.get_frames(fr + val)
    Ls = list(range(0, a.maxlen + 1, 2))
    per = {str(int(ang)): [] for ang in angs}
    curve = []
    for L in Ls:
        rs = []
        for ang in angs:
            ra = []
            for n in fr:
                Y = luma(F[n])
                k = mk.keep(n) if mk else None
                ra.append(grad_ratio(motion_blur(Y, L, ang), ang, box, k))
            per[str(int(ang))].append(float(np.mean(ra)))
            rs.extend(ra)
        curve.append(float(np.mean(rs)))
    cal = {"L": Ls, "ratio": curve, "per_angle": per, "frames": fr, "angles": angs, "box": box, "mask": a.mask,
           "about": "grad energy across/along a synthetic linear blur of L px (720 wide); mean curve and per-angle curves"}
    res = []
    for n in val:
        Y = luma(F[n])
        k = mk.keep(n) if mk else None
        for L in (4, 8, 12, 16, 24, 32):
            for ang in angs:
                B = motion_blur(Y, L, ang)
                r = grad_ratio(B, ang, box, k)
                res.append({"frame": n, "angle": ang, "L_true": L,
                            "ratio_mean": round(blur_length(r, {"L": Ls, "ratio": curve}), 2),
                            "ratio_angle": round(blur_length(r, cal, ang), 2),
                            "acf": round(blur_len_acf(B, ang, box, k, max(48, a.maxlen + 8)), 2)})
    cal["validation"] = res
    summ = {}
    for meth in ("ratio_mean", "ratio_angle", "acf"):
        by = {}
        for r in res:
            by.setdefault(r["L_true"], []).append(r[meth])
        summ[meth] = {str(L): {"median": round(float(np.median(v)), 2), "err_pct_median": round(100 * (np.median(v) - L) / L, 1),
                               "within10pct": round(float(np.mean([abs(x - L) <= 0.1 * L for x in v])), 2)} for L, v in by.items()}
    if res:
        cal["validation_summary"] = summ
        score = {m: np.mean([summ[m][str(L)]["within10pct"] for L in (8, 12, 16, 24, 32)]) for m in summ}
        cal["method"] = a.method or max(score, key=score.get).split("_")[0]
        cal["method_scores_within10pct"] = {m: round(float(v), 3) for m, v in score.items()}
        if cal["method"] == "ratio" and score.get("ratio_angle", 0) >= score.get("ratio_mean", 0):
            cal["use_per_angle"] = True
    else:
        cal["method"] = a.method or "ratio"
    with open(a.out, "w") as f:
        json.dump(cal, f, indent=1)
    print(json.dumps({"method": cal["method"], "scores_within10pct": cal.get("method_scores_within10pct"),
                      "L12": {m: summ[m].get("12") for m in summ} if res else None}))


def main(argv=None):
    ap = argparse.ArgumentParser(prog="fidelity.py", description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = ap.add_subparsers(dest="cmd", required=True)
    p = sp.add_parser("extract", help="per-frame tables of one film")
    p.add_argument("video", help="MP4 or folder of NNNN.jpg")
    p.add_argument("outdir")
    p.add_argument("--mask", help="data/mask.json")
    p.add_argument("--timemap", help="timemap.csv (candidate of a TT cut: watermark boxes via cand->orig)")
    p = sp.add_parser("compare", help="score a candidate against the original")
    p.add_argument("orig")
    p.add_argument("cand")
    p.add_argument("spec", help="data/spec.json")
    p.add_argument("timemap", nargs="?", help="timemap.csv for a TT cut")
    p.add_argument("--out", required=True, help="output folder (scorecard.csv, verdict.json, tables)")
    p.add_argument("--orig-tables", help="existing extract folder of ORIG (reused if it matches)")
    p.add_argument("--cand-tables", help="extract folder of CAND (default OUT/tables-cand)")
    p.add_argument("--mask", help="mask.json (default: spec 'mask')")
    p.add_argument("--thresholds", help="data/thresholds.json (default: built-in draft)")
    p.add_argument("--views", help="CSV row,check,sub,tier,note of [V] judgements")
    p.add_argument("--cut", choices=["RT", "TT"])
    p.add_argument("--only", help="frame ranges to score, e.g. 120-210,900-960 (probe shots)")
    p.add_argument("--metrics", help="comma list of metrics to run")
    p.add_argument("--allow-misaligned", action="store_true",
                   help="score an RT candidate whose frame count or first PTS differs from the original's")
    p = sp.add_parser("sbs", help="private side-by-side + pair sheets")
    p.add_argument("orig")
    p.add_argument("cand")
    p.add_argument("out")
    p.add_argument("--timemap")
    p.add_argument("--frames", help="pair-sheet frames: list/ranges or a CSV with a 'frame' column")
    p.add_argument("--tile", type=int, default=360)
    p.add_argument("--sheets", help="folder for pairs_NN.png (default: next to OUT)")
    p = sp.add_parser("frames", help="decoded frames as PNG (one colour path)")
    p.add_argument("video")
    p.add_argument("outdir")
    p.add_argument("frames", nargs="+", help="frame numbers or ranges a-b")
    p.add_argument("--width", type=int, default=None)
    p = sp.add_parser("key", help="test a colour key on one frame")
    p.add_argument("video")
    p.add_argument("frame", type=int)
    p.add_argument("key")
    p.add_argument("--search")
    p.add_argument("--out")
    p = sp.add_parser("edge", help="10-90%% edge-spread width at one edge")
    p.add_argument("video")
    p.add_argument("frame", type=int)
    p.add_argument("x", type=float)
    p.add_argument("y", type=float)
    p.add_argument("angle", type=float, help="profile direction across the edge, degrees")
    p.add_argument("--half-len", type=int, default=12)
    p = sp.add_parser("blurcal", help="motion-blur calibration curve")
    p.add_argument("video")
    p.add_argument("out")
    p.add_argument("--frames", required=True, help="sharp static frames a,b,c")
    p.add_argument("--validate", help="other static frames d,e,f")
    p.add_argument("--box", help="x,y,w,h region (default whole frame)")
    p.add_argument("--angles", default="0,45,90,135")
    p.add_argument("--maxlen", type=int, default=40)
    p.add_argument("--mask")
    p.add_argument("--method", choices=["ratio", "acf"], help="force the estimator compare will use")
    sp.add_parser("thresholds", help="print the built-in draft thresholds")
    a = ap.parse_args(argv)
    if a.cmd == "extract":
        extract(a.video, a.outdir, a.mask, a.timemap)
    elif a.cmd == "compare":
        compare(a.orig, a.cand, a.spec, a.timemap, a.out, a.orig_tables, a.cand_tables, a.mask, a.thresholds,
                a.views, a.cut, a.only, a.metrics.split(",") if a.metrics else None, a.allow_misaligned)
    elif a.cmd == "sbs":
        sbs(a.orig, a.cand, a.out, a.timemap, a.frames, a.tile, a.sheets)
    elif a.cmd == "frames":
        cmd_frames(a)
    elif a.cmd == "key":
        cmd_key(a)
    elif a.cmd == "edge":
        cmd_edge(a)
    elif a.cmd == "blurcal":
        cmd_blurcal(a)
    elif a.cmd == "thresholds":
        print(json.dumps(DEFAULT_THRESHOLDS, indent=1))
    return 0


if __name__ == "__main__":
    sys.exit(main())
