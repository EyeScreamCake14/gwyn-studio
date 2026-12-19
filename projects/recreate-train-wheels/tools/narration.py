#!/usr/bin/env python3
"""Narration timing tables that hold counts and frame numbers, never words.

  narration.py pacing WORDS.json OUT.csv --frames N [--fps 30] [--paragraphs CARDS.json PARAS.json]
  narration.py onsets EDITS.csv WORDS.json OUT.csv [--fps 30]

Word time t (s, of the decoded WAV) sits on frame round(t * fps). Check the source's A/V offset
before relying on this (an AAC first-packet gap can shift the WAV against the container clock).

pacing → one CSV with a `kind` column:
  window     5 s windows: words whose start falls inside, words per second
  pause      every gap between consecutive words over 250 ms (after_word = word index)
  edge       first word start and last word end against the picture (frame 0 and frame N-1)
  paragraph  paragraphs (story beats): first and last word index, start, end, duration, words, wps
  total      word count, speech span, words per second and per minute

onsets → edit_id, type, centre_f, word_index, onset_f, offset_f (= centre_f - onset_f), onset_t,
  phrase_rule. The anchoring phrase is the last phrase that starts at or before the edit centre.
  A phrase starts at the first word and at every word after one ending in . ? ! , ; : or a quote
  (the rule of the earlier reference study). EDITS.csv needs id, type, first, last; the centre is
  (first + last) / 2, as fidelity.py compare computes it.
"""
import argparse
import csv
import json


def words(path):
    return [w for s in json.load(open(path))["segments"] for w in s["words"]]


def fr(t, fps):
    return int(round(t * fps))


def phrase_starts(W):
    ps = {0}
    for i in range(len(W) - 1):
        a = W[i]["word"].strip()
        if a[-1:] in ".?!,;:\"" or W[i + 1]["word"].strip().startswith('"'):
            ps.add(i + 1)
    return sorted(ps)


def pacing(a):
    W = words(a.words)
    fps, N = a.fps, a.frames
    pic_end = N / fps
    rows = []
    t0 = 0.0
    while t0 < pic_end:
        t1 = min(pic_end, t0 + 5)
        n = sum(1 for w in W if t0 <= w["start"] < t1)
        rows.append({"kind": "window", "id": "w%02d" % (int(t0) // 5 + 1), "start_s": round(t0, 3), "end_s": round(t1, 3),
                     "start_f": fr(t0, fps), "end_f": min(N - 1, fr(t1, fps) - 1), "words": n, "wps": round(n / (t1 - t0), 3)})
        t0 += 5
    k = 0
    for i in range(len(W) - 1):
        g = W[i + 1]["start"] - W[i]["end"]
        if g > 0.25:
            k += 1
            rows.append({"kind": "pause", "id": "p%02d" % k, "after_word": i, "start_s": round(W[i]["end"], 3),
                         "end_s": round(W[i + 1]["start"], 3), "start_f": fr(W[i]["end"], fps), "end_f": fr(W[i + 1]["start"], fps),
                         "dur_ms": int(round(g * 1000))})
    rows.append({"kind": "edge", "id": "first_word", "word_index": 0, "start_s": round(W[0]["start"], 3),
                 "start_f": fr(W[0]["start"], fps), "note": "lead before the first word = start_s (picture starts at frame 0)"})
    rows.append({"kind": "edge", "id": "last_word", "word_index": len(W) - 1, "end_s": round(W[-1]["end"], 3),
                 "end_f": fr(W[-1]["end"], fps), "tail_s": round(pic_end - W[-1]["end"], 3),
                 "tail_f": N - fr(W[-1]["end"], fps), "note": "picture ends after frame %d (%.3f s)" % (N - 1, pic_end)})
    if a.paragraphs:
        cards = json.load(open(a.paragraphs[0]))["cards"]
        firsts = json.load(open(a.paragraphs[1]))["paragraph_first_cards"]
        idx = [i for i, c in enumerate(cards) if c["card"] in firsts] + [len(cards)]
        for p in range(len(idx) - 1):
            cs = cards[idx[p]: idx[p + 1]]
            w0, w1 = cs[0]["words"][0], cs[-1]["words"][-1]
            dur = W[w1]["end"] - W[w0]["start"]
            rows.append({"kind": "paragraph", "id": "P%d" % (p + 1), "first_word": w0, "last_word": w1,
                         "first_card": cs[0]["card"], "last_card": cs[-1]["card"],
                         "start_s": round(W[w0]["start"], 3), "end_s": round(W[w1]["end"], 3), "start_f": fr(W[w0]["start"], fps),
                         "end_f": fr(W[w1]["end"], fps), "dur_s": round(dur, 3), "words": w1 - w0 + 1, "wps": round((w1 - w0 + 1) / dur, 3)})
    span = W[-1]["end"] - W[0]["start"]
    rows.append({"kind": "total", "id": "all", "words": len(W), "start_s": round(W[0]["start"], 3), "end_s": round(W[-1]["end"], 3),
                 "dur_s": round(span, 3), "wps": round(len(W) / span, 3), "wpm_picture": round(60 * len(W) / pic_end, 1),
                 "pauses_over_250ms": k})
    cols = ["kind", "id", "start_s", "end_s", "start_f", "end_f", "dur_s", "dur_ms", "words", "wps", "after_word", "word_index",
            "first_word", "last_word", "first_card", "last_card", "tail_s", "tail_f", "wpm_picture", "pauses_over_250ms", "note"]
    with open(a.out, "w", newline="") as f:
        w = csv.DictWriter(f, cols)
        w.writeheader()
        w.writerows(rows)
    print("words", len(W), "pauses>250ms", k, "windows", sum(r["kind"] == "window" for r in rows),
          "paragraphs", sum(r["kind"] == "paragraph" for r in rows))


def onsets(a):
    W = words(a.words)
    ps = phrase_starts(W)
    rows = []
    for r in csv.DictReader(open(a.edits)):
        first = int(float(r.get("first") or r.get("start")))
        last = int(float(r.get("last") or r.get("end") or first))
        c = (first + last) / 2.0
        cand = [i for i in ps if fr(W[i]["start"], a.fps) <= c]
        if not cand:
            rows.append({"edit_id": r.get("id"), "type": r.get("type"), "centre_f": c, "word_index": "", "onset_f": "",
                         "offset_f": "", "onset_t": "", "phrase_rule": "no phrase starts before this edit"})
            continue
        i = cand[-1]
        o = fr(W[i]["start"], a.fps)
        pw = [k for k in range(len(W)) if fr(W[k]["start"], a.fps) <= c][-1]
        rows.append({"edit_id": r.get("id"), "type": r.get("type"), "centre_f": c, "word_index": i, "onset_f": o,
                     "offset_f": c - o, "onset_t": round(W[i]["start"], 3), "phrase_rule": "first word or after . ? ! , ; : or quote",
                     "prev_word_index": pw, "prev_word_offset_f": c - fr(W[pw]["start"], a.fps)})
    with open(a.out, "w", newline="") as f:
        w = csv.DictWriter(f, list(rows[0].keys()))
        w.writeheader()
        w.writerows(rows)
    print("edits", len(rows), "phrase starts", len(ps))


def main():
    ap = argparse.ArgumentParser()
    sp = ap.add_subparsers(dest="cmd", required=True)
    p = sp.add_parser("pacing")
    p.add_argument("words")
    p.add_argument("out")
    p.add_argument("--frames", type=int, required=True)
    p.add_argument("--fps", type=float, default=30.0)
    p.add_argument("--paragraphs", nargs=2, metavar=("CARDS_JSON", "PARAS_JSON"))
    q = sp.add_parser("onsets")
    q.add_argument("edits")
    q.add_argument("words")
    q.add_argument("out")
    q.add_argument("--fps", type=float, default=30.0)
    a = ap.parse_args()
    pacing(a) if a.cmd == "pacing" else onsets(a)


if __name__ == "__main__":
    main()
