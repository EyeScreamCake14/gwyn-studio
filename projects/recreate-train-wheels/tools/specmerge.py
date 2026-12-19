#!/usr/bin/env python3
"""specmerge.py - merge fidelity-spec fragments into one spec.json, check it, print its table.

    python3 tools/specmerge.py merge OUT.json FRAG.json[@ROOT] [FRAG.json[@ROOT] ...]
            [--root ..] [--mask data/mask.json] [--set ID:inputs.KEY=VALUE ...] [--about TEXT]
    python3 tools/specmerge.py check SPEC.json --evidence FILE [--evidence FILE ...] [--n N]
    python3 tools/specmerge.py table SPEC.json            # markdown table of every F-row
    python3 tools/specmerge.py evidence OUT.md FRAG.md [FRAG.md ...]

merge   Each fragment is {"rows": [...]} with an optional "root" (relative to the fragment
        file). A fragment without "root" uses @ROOT from the command line, else its own folder.
        Every relative path in a row's "inputs" is resolved against the fragment's root and
        rewritten relative to OUT's root, so compare finds the same files. Row IDs are kept.
        Keys are written in a fixed order: id, element, frames, values, tag, eids, weight,
        metric, inputs, scored_by (when given), then any other keys.
check   Required keys (id, element, frames, values, tag, eids, weight, metric) on every row;
        unique IDs; frames [a, b] with 0 <= a <= b <= N-1; weight H/M/L; every tag with M or V
        names at least one E-ID; every E-ID is a heading "E<digits>" in the evidence files;
        metric is a compare metric or "none" with a scored_by; input files that do not exist
        yet are listed (compare reads them as "untestable: missing input").
        Exit 0 when no error (missing inputs are warnings), 1 otherwise.
table   One markdown line per row: ID | element | frames | values | tag | E-IDs | weight | metric.
evidence  Appends evidence fragments to OUT.md, leaving OUT's existing text untouched. Per
        fragment: its title becomes "## Fragment …", its preamble (conventions) follows, then its
        entries ("##"-"####" headings "E<digits> · …", outside code fences) in ID order with
        "## " headings. Other headings between entries (step sections) are dropped and listed in
        one "Sections:" line of the preamble. Fails if an E-ID is repeated or already in OUT.

Standard library only. Frames are 0-based decoded indices.
"""
import argparse
import json
import os
import re
import sys

METRICS = {"format", "edits", "edit_timing", "camera", "composition", "lens", "dof", "motion_blur", "grade",
           "lighting", "grain_vignette", "cast", "sets_props", "overlays", "vfx", "captions", "sound", "phone_view"}
REQUIRED = ("id", "element", "frames", "values", "tag", "eids", "weight", "metric")
ORDER = REQUIRED + ("inputs", "scored_by")


def _rel_inputs(inputs, src_root, dst_root):
    out = {}
    for k, v in (inputs or {}).items():
        if isinstance(v, str) and v and not os.path.isabs(v) and v != "inline":
            v = os.path.relpath(os.path.normpath(os.path.join(src_root, v)), dst_root)
        out[k] = v
    return out


def _ordered(row):
    d = {k: row[k] for k in ORDER if k in row}
    d.update({k: v for k, v in row.items() if k not in d})
    return d


def cmd_merge(a):
    out_dir = os.path.dirname(os.path.abspath(a.out))
    dst_root = os.path.normpath(os.path.join(out_dir, a.root))
    rows, seen = [], {}
    for spec in a.frags:
        path, _, cli_root = spec.partition("@")
        frag = json.load(open(path))
        fdir = os.path.dirname(os.path.abspath(path))
        if "root" in frag:
            src_root = os.path.normpath(os.path.join(fdir, frag["root"]))
        elif cli_root:
            src_root = os.path.abspath(cli_root)
        else:
            src_root = fdir
        for r in frag.get("rows", []):
            if r["id"] in seen:
                sys.exit("duplicate row id %s (%s and %s)" % (r["id"], seen[r["id"]], path))
            seen[r["id"]] = path
            r = dict(r)
            r["inputs"] = _rel_inputs(r.get("inputs"), src_root, dst_root)
            if "scored_by" in r and not r["scored_by"]:
                del r["scored_by"]
            rows.append(r)
    for s in a.set or []:
        rid, _, rest = s.partition(":")
        key, _, val = rest.partition("=")
        parts = key.split(".")
        hit = [r for r in rows if r["id"] == rid]
        if not hit:
            sys.exit("--set: no row %s" % rid)
        d = hit[0]
        for p in parts[:-1]:
            d = d.setdefault(p, {})
        old = d.get(parts[-1])
        d[parts[-1]] = val
        print("set %s %s: %s -> %s" % (rid, key, old, val))
    rows.sort(key=lambda r: (int(re.sub(r"\D", "", r["id"]) or 0), r["id"]))
    spec = {"version": 1, "root": a.root, "mask": a.mask}
    if a.about:
        spec["about"] = a.about
    spec["rows"] = [_ordered(r) for r in rows]
    with open(a.out, "w") as f:
        json.dump(spec, f, indent=1, ensure_ascii=False)
        f.write("\n")
    print("rows %d from %d fragments -> %s" % (len(rows), len(a.frags), a.out))


def _evidence_ids(paths):
    ids = set()
    for p in paths:
        for line in open(p, encoding="utf-8"):
            m = re.match(r"^#{2,4}\s+(E\d+)\b", line)
            if m:
                ids.add(m.group(1))
    return ids


def cmd_check(a):
    spec = json.load(open(a.spec))
    root = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(a.spec)), spec.get("root", ".")))
    eids = _evidence_ids(a.evidence)
    err, warn, ids = [], [], set()
    for r in spec.get("rows", []):
        rid = r.get("id", "?")
        for k in REQUIRED:
            if k not in r or r[k] in (None, "") or (k == "eids" and not isinstance(r[k], list)):
                err.append("%s: no %s" % (rid, k))
        if rid in ids:
            err.append("%s: duplicate id" % rid)
        ids.add(rid)
        fr = r.get("frames")
        if not (isinstance(fr, list) and len(fr) == 2 and all(isinstance(x, int) for x in fr)
                and 0 <= fr[0] <= fr[1] and (a.n is None or fr[1] <= a.n - 1)):
            err.append("%s: bad frames %s" % (rid, fr))
        if r.get("weight") not in ("H", "M", "L"):
            err.append("%s: weight %s" % (rid, r.get("weight")))
        tag = str(r.get("tag", ""))
        if re.search(r"\b[MV]\b", tag.replace("+", " ")) and not r.get("eids"):
            err.append("%s: tag %s without an E-ID" % (rid, tag))
        for e in r.get("eids") or []:
            if e not in eids:
                err.append("%s: E-ID %s not in the evidence" % (rid, e))
        m = r.get("metric")
        if m == "none":
            if not r.get("scored_by"):
                err.append("%s: metric none without scored_by" % rid)
        elif m not in METRICS:
            err.append("%s: unknown metric %s" % (rid, m))
        for k, v in (r.get("inputs") or {}).items():
            if isinstance(v, str) and v and v != "inline":
                p = v if os.path.isabs(v) else os.path.join(root, v)
                if not os.path.exists(p):
                    warn.append("%s: input %s=%s does not exist yet" % (rid, k, v))
    n_metric = sum(1 for r in spec.get("rows", []) if r.get("metric") in METRICS)
    print("rows %d (compare metric %d, build-spec none %d); evidence ids %d; errors %d; warnings %d" % (
        len(spec.get("rows", [])), n_metric, len(spec.get("rows", [])) - n_metric, len(eids), len(err), len(warn)))
    for x in err:
        print("ERROR", x)
    for x in warn:
        print("WARN", x)
    return 1 if err else 0


def _cell(s):
    return str(s).replace("|", "/").replace("\n", " ")


def cmd_table(a):
    spec = json.load(open(a.spec))
    print("| ID | element | frames | values | tag | E-IDs | weight | scoring metric |")
    print("|---|---|---|---|---|---|---|---|")
    for r in spec["rows"]:
        fr = r["frames"]
        m = r["metric"]
        ins = ", ".join("%s=%s" % (k, "inline" if isinstance(v, dict) else v) for k, v in (r.get("inputs") or {}).items())
        if m == "none":
            mcell = "none (→ %s)" % r.get("scored_by", "")
        else:
            mcell = "`%s`" % m + (" · %s" % ins if ins else "") + (" · %s" % r["scored_by"] if r.get("scored_by") else "")
        print("| %s | %s | %d–%d | %s | %s | %s | %s | %s |" % (
            r["id"], _cell(r["element"]), fr[0], fr[1], _cell(r["values"]), r["tag"], " ".join(r["eids"]), r["weight"], _cell(mcell)))


def _split_fragment(path):
    """-> title, preamble lines, [(num, id, heading_text, body_lines)], [(section, [ids])]."""
    lines = open(path, encoding="utf-8").read().split("\n")
    title, pre, entries, sections = None, [], [], []
    cur, fence = None, False
    for ln in lines:
        if ln.startswith("```"):
            fence = not fence
        m = None if fence else re.match(r"^(#{1,4})\s+(.*)$", ln)
        if m and not fence:
            level, text = len(m.group(1)), m.group(2)
            e = re.match(r"^(E(\d+))\b\s*(.*)$", text)
            if level == 1 and title is None and not entries:
                title = text
                continue
            if e and level >= 2:
                cur = [int(e.group(2)), e.group(1), text, []]
                entries.append(cur)
                if sections:
                    sections[-1][1].append(e.group(1))
                continue
            if entries or level == 2 and re.match(r"^\d", text):
                sections.append((text, []))
                cur = None
                continue
        if cur is not None:
            cur[3].append(ln)
        elif not entries and not sections:
            pre.append(ln)
    return title, pre, entries, sections


def cmd_evidence(a):
    base = open(a.out, encoding="utf-8").read()
    have = set(re.findall(r"(?m)^#{2,4}\s+(E\d+)\b", base))
    out = [base.rstrip("\n"), ""]
    seen = set(have)
    for p in a.frags:
        title, pre, entries, sections = _split_fragment(p)
        ids = [e[1] for e in entries]
        dup = [i for i in ids if i in seen]
        if dup:
            sys.exit("%s: E-IDs already present: %s" % (p, " ".join(dup)))
        seen.update(ids)
        title = re.sub(r"^Evidence fragment\s*", "Fragment ", title or os.path.basename(p))
        out += ["## " + title, ""]
        body = "\n".join(pre).strip("\n").split("\n")
        out += body
        secs = [(s, i) for s, i in sections if i]
        if secs:
            out.append("- Sections: " + "; ".join("%s: %s" % (s, ", ".join(i)) for s, i in secs) + ".")
        out.append("")
        for num, eid, text, blines in sorted(entries, key=lambda e: e[0]):
            out += ["## " + text] + "\n".join(blines).strip("\n").split("\n") + [""]
        print("%s: %d entries (%s-%s), %d sections listed" % (p, len(entries), min(ids, key=lambda x: int(x[1:])),
                                                              max(ids, key=lambda x: int(x[1:])), len(secs)))
    with open(a.out, "w", encoding="utf-8") as f:
        f.write("\n".join(out).rstrip("\n") + "\n")
    print("evidence ids now %d -> %s" % (len(seen), a.out))


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    m = sub.add_parser("merge")
    m.add_argument("out")
    m.add_argument("frags", nargs="+")
    m.add_argument("--root", default="..")
    m.add_argument("--mask", default="data/mask.json")
    m.add_argument("--set", action="append")
    m.add_argument("--about")
    c = sub.add_parser("check")
    c.add_argument("spec")
    c.add_argument("--evidence", action="append", required=True)
    c.add_argument("--n", type=int)
    t = sub.add_parser("table")
    t.add_argument("spec")
    e = sub.add_parser("evidence")
    e.add_argument("out")
    e.add_argument("frags", nargs="+")
    a = ap.parse_args(argv)
    if a.cmd == "merge":
        return cmd_merge(a)
    if a.cmd == "check":
        return cmd_check(a)
    if a.cmd == "evidence":
        return cmd_evidence(a)
    return cmd_table(a)


if __name__ == "__main__":
    sys.exit(main() or 0)
