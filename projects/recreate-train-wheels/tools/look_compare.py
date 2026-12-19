#!/usr/bin/env python3
"""look_compare.py GRADE.csv DEMO.csv OUT.csv

General code. Puts a film's per-shot grade table (look_survey.py output, weighted by shot length)
next to reference renders (look_survey.py rows with a 'look' column, averaged per look) on the
same numbers, and gives each reference a distance to the film: the mean over the listed numbers of
|ref - film| / spread, where spread = the std across the film's shots (a value of 1 = one shot-to-shot
standard deviation away). Columns: source, n, then the numbers, then dist and the 3 largest gaps."""
import csv, sys
import numpy as np

KEYS = ["yavg", "satavg", "y_p01", "y_p50", "y_p99", "l_std", "chroma_med", "lab_l", "lab_a", "lab_b",
        "sh_a", "sh_b", "hi_a", "hi_b", "noise", "falloff"]


def main():
    g, d, out = sys.argv[1:4]
    G = list(csv.DictReader(open(g)))
    w = np.array([int(r["end"]) - int(r["start"]) + 1 for r in G], float)
    film = {k: float((np.array([float(r[k]) for r in G]) * w).sum() / w.sum()) for k in KEYS}
    spread = {k: float(np.std([float(r[k]) for r in G])) for k in KEYS}
    D = list(csv.DictReader(open(d)))
    rows = [{"source": "film (length-weighted)", "n": len(G), **{k: round(film[k], 2) for k in KEYS}, "dist": 0, "gaps": ""}]
    for look in sorted(set(r["look"] for r in D)):
        rr = [r for r in D if r["look"] == look]
        m = {k: float(np.mean([float(r[k]) for r in rr])) for k in KEYS}
        z = {k: abs(m[k] - film[k]) / max(1e-6, spread[k]) for k in KEYS}
        top = sorted(z, key=z.get, reverse=True)[:3]
        rows.append({"source": look, "n": len(rr), **{k: round(m[k], 2) for k in KEYS},
                     "dist": round(float(np.mean(list(z.values()))), 3),
                     "gaps": " ".join("%s:%+.1f" % (k, (m[k] - film[k]) / max(1e-6, spread[k])) for k in top)})
    rows.append({"source": "film shot-to-shot std", "n": len(G), **{k: round(spread[k], 2) for k in KEYS}, "dist": "", "gaps": ""})
    with open(out, "w", newline="") as f:
        wr = csv.DictWriter(f, fieldnames=list(rows[0])); wr.writeheader(); wr.writerows(rows)
    for r in rows:
        print(r)


if __name__ == "__main__":
    main()
