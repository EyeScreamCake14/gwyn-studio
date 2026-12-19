#!/usr/bin/env python3
"""crosscheck.py - consistency checks across the Step 2 tables of a recreation project.

    python3 tools/crosscheck.py [--project DIR] [--n N] [--evidence FILE ...]

Reads (relative to the project folder): data/shots.csv, data/edits_scored.csv, data/edits.csv,
data/edit_onsets.csv, data/hero_frames.csv, data/phone_frames.csv, data/subjects.csv,
data/captions.csv, data/card_words.json, and the word COUNT of private/words.json (no word is
read into the output). Every data table with a `tag` column is checked for E-IDs.

Checks (each prints "ok" or "FAIL" with numbers, never words):
  shots      contiguous, cover 0..N-1
  edits      one scored edit per shot boundary: edit first frame == next shot's start
  incamera   in-camera changes (edits.csv rows not scored) start no shot
  onsets     edit_onsets ids == scored edit ids; word indices inside the take's word range
  hero       every hero frame lies inside its shot (an unknown shot id counts as outside); each shot
             has its first, middle, last frame
  phone      phone frames are hero frames of H-weight shots, <= 40
  subjects   every hero frame has a subjects row; no row off a hero frame
  cards      captions.csv cards == card_words.json keys; n_words, first_word, last_word agree;
             word indices run 0..W-1 once each, in card order; W == word count of the take
  shottext   shots.csv `text` card ranges == the cards that overlap each shot
  pershot    grade, patches, lighting and vignette carry exactly the shot ids of shots.csv, with the
             same start/end where they have them and their sample frame inside the shot
  tags       every row tagged M or V in a table with an `eids` column names E-IDs that exist in
             the evidence files; tables with a tag but no eids column are listed
Exit 0 when every check is ok, 1 otherwise. Standard library only.
"""
import argparse
import csv
import json
import os
import re
import sys


# per-shot tables: (file, shot column); their shot ids, start/end and probe frame must follow shots.csv
PERSHOT = [("grade.csv", "shot"), ("patches.csv", "shot"), ("lighting.csv", "shot"), ("vignette.csv", "seg")]


def rd(p):
    with open(p, newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--project", default=os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    ap.add_argument("--n", type=int, default=None, help="decoded frame count (default: last shot end + 1)")
    ap.add_argument("--evidence", action="append", default=None)
    a = ap.parse_args(argv)
    P = lambda *x: os.path.join(a.project, *x)
    res = []

    def report(name, ok, msg):
        res.append(ok)
        print("%-9s %s  %s" % (name, "ok  " if ok else "FAIL", msg))

    shots = rd(P("data", "shots.csv"))
    sh = [(s["shot"], int(s["start"]), int(s["end"])) for s in shots]
    N = a.n or sh[-1][2] + 1
    gaps = [s[0] for s, t in zip(sh, sh[1:]) if t[1] != s[2] + 1]
    report("shots", sh[0][1] == 0 and sh[-1][2] == N - 1 and not gaps,
           "%d shots, frames %d-%d, N %d, gaps/overlaps %d" % (len(sh), sh[0][1], sh[-1][2], N, len(gaps)))

    ed = sorted(rd(P("data", "edits_scored.csv")), key=lambda r: int(r["first"]))
    starts = [s[1] for s in sh[1:]]
    firsts = [int(r["first"]) for r in ed]
    bad = [(r["id"], int(r["first"])) for r in ed if int(r["first"]) not in starts]
    report("edits", len(ed) == len(sh) - 1 and firsts == starts,
           "%d scored edits, %d shot boundaries, edit first != shot start: %d %s" % (len(ed), len(starts), len(bad), bad[:5]))

    allev = rd(P("data", "edits.csv"))
    inc = [r for r in allev if str(r.get("scored", "")).lower() not in ("yes", "1", "true")]
    hit = [r["id"] for r in inc if int(r["first"]) in starts]
    report("incamera", not hit, "%d unscored events, starting a shot: %d %s" % (len(inc), len(hit), hit[:5]))

    W = None
    wp = P("private", "words.json")
    if os.path.exists(wp):
        wj = json.load(open(wp, encoding="utf-8"))
        W = sum(len(s.get("words", [])) for s in wj.get("segments", []))
    on = rd(P("data", "edit_onsets.csv"))
    ids_on = sorted(r["edit_id"] for r in on)
    ids_ed = sorted(r["id"] for r in ed)
    wi = [int(float(r["word_index"])) for r in on if r.get("word_index") not in ("", None)]
    okw = W is None or all(0 <= x < W for x in wi)
    report("onsets", ids_on == ids_ed and okw, "%d onset rows, ids equal %s, word indices %s within 0-%s" % (
        len(on), ids_on == ids_ed, ("%d-%d" % (min(wi), max(wi))) if wi else "-", (W - 1) if W else "?"))

    hero = rd(P("data", "hero_frames.csv"))
    shot_of = {s[0]: s for s in sh}
    off = [r["frame"] for r in hero if r["shot"] not in shot_of
           or not (shot_of[r["shot"]][1] <= int(r["frame"]) <= shot_of[r["shot"]][2])]
    hf = {int(r["frame"]) for r in hero}
    miss = [s[0] for s in sh if not {s[1], (s[1] + s[2]) // 2, s[2]} <= hf]
    report("hero", not off and not miss, "%d hero frames, outside their shot %d, shots lacking first/mid/last %d" % (
        len(hero), len(off), len(miss)))

    ph = rd(P("data", "phone_frames.csv"))
    wt = {r["frame"]: r["shot_weight"] for r in hero}
    badp = [r["frame"] for r in ph if wt.get(r["frame"]) != "H"]
    report("phone", not badp and len(ph) <= 40, "%d phone frames, not an H hero frame %d" % (len(ph), len(badp)))

    sj = rd(P("data", "subjects.csv"))
    sf = {int(r["frame"]) for r in sj}
    report("subjects", hf <= sf and sf <= hf, "%d rows, hero frames without a row %d, rows off hero frames %d" % (
        len(sj), len(hf - sf), len(sf - hf)))

    caps = rd(P("data", "captions.csv"))
    cw = json.load(open(P("data", "card_words.json"), encoding="utf-8"))
    probs = []
    if [c["card"] for c in caps] != list(cw.keys()):
        probs.append("card ids differ")
    seq = []
    for c in caps:
        w = cw.get(c["card"], [])
        seq += w
        if int(c["n_words"]) != len(w) or (w and (int(c["first_word"]) != w[0] or int(c["last_word"]) != w[-1])):
            probs.append(c["card"])
    if seq != list(range(len(seq))):
        probs.append("word indices not 0..W-1 in order")
    if W is not None and len(seq) != W:
        probs.append("cards hold %d words, take has %d" % (len(seq), W))
    report("cards", not probs, "%d cards, %d word indices, take words %s; problems %d %s" % (
        len(caps), len(seq), W, len(probs), probs[:5]))

    bads = []
    for s in shots:
        a0, b0 = int(s["start"]), int(s["end"])
        ov = [c["card"] for c in caps if int(c["start"]) <= b0 and int(c["end"]) >= a0]
        want = "captions %s-%s (%d cards)" % (ov[0], ov[-1], len(ov)) if ov else "no caption"
        if s.get("text", "") != want:
            bads.append(s["shot"])
    report("shottext", not bads, "%d shots, card range differs %d %s" % (len(shots), len(bads), bads[:5]))

    sid = {s["shot"]: (int(s["start"]), int(s["end"])) for s in shots}
    perr, pn = [], 0
    for fn, col in PERSHOT:
        if not os.path.exists(P("data", fn)):
            continue
        rows = [r for r in rd(P("data", fn)) if r.get(col, "") in sid or re.match(r"^S\d", r.get(col, ""))]
        pn += 1
        got = [r[col] for r in rows]
        if sorted(got) != sorted(sid):
            perr.append("%s ids" % fn)
        for r in rows:
            if r[col] in sid and "start" in r and r.get("start", "") != "" and \
                    (int(r["start"]), int(r["end"])) != sid[r[col]]:
                perr.append("%s:%s" % (fn, r[col]))
            if r[col] in sid and r.get("frame", "") not in ("", None):
                n = int(float(r["frame"]))
                if not sid[r[col]][0] <= n <= sid[r[col]][1]:
                    perr.append("%s:%s@%d" % (fn, r[col], n))
    report("pershot", not perr, "%d per-shot tables, shot ids/frames that differ from shots.csv %d %s" % (pn, len(perr), perr[:6]))

    evs = a.evidence or [P("evidence.md")]
    eids = set()
    for e in evs:
        eids |= set(re.findall(r"(?m)^#{2,4}\s+(E\d+)\b", open(e, encoding="utf-8").read()))
    lines, notab, nmv = [], [], 0
    for fn in sorted(os.listdir(P("data"))):
        if not fn.endswith(".csv"):
            continue
        rows = rd(P("data", fn))
        if not rows or "tag" not in rows[0]:
            continue
        if "eids" not in rows[0]:
            notab.append(fn)
            continue
        for r in rows:
            tag = str(r.get("tag", ""))
            if re.search(r"\b[MV]\b", tag.replace("+", " ")):
                nmv += 1
                ids = re.findall(r"E\d+", r.get("eids") or "")
                if not ids or any(i not in eids for i in ids):
                    lines.append("%s:%s" % (fn, r.get(list(rows[0].keys())[0])))
    report("tags", not lines, "%d M/V rows in tables with eids; without a valid E-ID %d %s; tag but no eids column: %s" % (
        nmv, len(lines), lines[:6], " ".join(notab) or "-"))
    return 0 if all(res) else 1


if __name__ == "__main__":
    sys.exit(main())
