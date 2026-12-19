#!/usr/bin/env python3
"""quotecheck.py - refuse a commit that carries 6+ consecutive narration words.

Usage (rule 4 of the recreation prompt; stdlib only, runs with plain python3):
    python3 tools/quotecheck.py MSG.txt                  # staged diff of the repo around the cwd
    python3 tools/quotecheck.py MSG.txt --diff-file D    # check a saved unified diff instead
    python3 tools/quotecheck.py --self-test              # tests in a temporary git repo

It lower-cases and strips punctuation, then fails on any run of N (default 6) or more
consecutive words from the transcript in the added lines of `git diff --cached` or in the
commit message, outside the quotes listed in private/quotes.txt.

Transcript sources (default, relative to the project folder that holds tools/):
private/clean.txt, plus private/words.json and private/cards.json when they exist.
--clean PATH replaces the defaults (repeatable). With no source at all it exits 2: a
commit is never waved through unchecked.

Exit codes: 0 clean, 1 violation found, 2 usage error or no transcript.
Matched words are not printed unless --show is given, so logs stay free of narration.
"""
import argparse
import io
import json
import os
import re
import subprocess
import sys
import tempfile
import unicodedata

HERE = os.path.dirname(os.path.abspath(__file__))
PROJECT = os.path.dirname(HERE)
MAX_QUOTES, MAX_QUOTE_WORDS = 2, 8


def _norm_variants(text):
    """Two token streams: (a) apostrophes dropped, other punctuation -> space;
    (b) all punctuation dropped (joins hyphenated words). Both lower-case."""
    t = unicodedata.normalize("NFKC", text).lower()
    t = t.replace("\u2019", "'").replace("\u2018", "'")
    a = re.sub(r"'", "", t)
    a = "".join(c if (c.isalnum() or c.isspace()) else " " for c in a)
    b = "".join(c if (c.isalnum() or c.isspace()) else "" for c in t)
    return a.split(), b.split()


def tokens(text):
    return _norm_variants(text)[0]


def _json_texts(obj, keys=("text", "word", "w")):
    out = []
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k in keys and isinstance(v, str):
                out.append(v)
            else:
                out.extend(_json_texts(v, keys))
    elif isinstance(obj, list):
        for v in obj:
            out.extend(_json_texts(v, keys))
    return out


def load_source(path):
    with open(path, encoding="utf-8") as f:
        raw = f.read()
    if path.endswith(".json"):
        try:
            return " ".join(_json_texts(json.loads(raw)))
        except ValueError:
            return raw
    return raw


def ngram_set(texts, n):
    grams = set()
    for t in texts:
        for toks in _norm_variants(t):
            for i in range(len(toks) - n + 1):
                grams.add(tuple(toks[i:i + n]))
    return grams


def load_quotes(path):
    if not path or not os.path.exists(path):
        return [], []
    qs, errs = [], []
    with open(path, encoding="utf-8") as f:
        for line in f:
            s = line.strip()
            if not s or s.startswith("#"):
                continue
            toks = tokens(s)
            if len(toks) > MAX_QUOTE_WORDS:
                errs.append("quote longer than %d words (%d)" % (MAX_QUOTE_WORDS, len(toks)))
            qs.append(toks)
    if len(qs) > MAX_QUOTES:
        errs.append("more than %d quotes listed (%d)" % (MAX_QUOTES, len(qs)))
    return qs, errs


def added_blocks(diff_text):
    """[(file, first_line_no, text)] for each run of consecutive added lines."""
    blocks, cur, fname, newno = [], None, None, 0
    for line in diff_text.splitlines():
        if line.startswith("+++ "):
            fname = line[4:].strip()
            if fname.startswith("b/"):
                fname = fname[2:]
            cur = None
            continue
        if line.startswith("--- ") or line.startswith("diff --git"):
            cur = None
            continue
        m = re.match(r"^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@", line)
        if m:
            newno = int(m.group(1))
            cur = None
            continue
        if line.startswith("+"):
            if cur is None:
                cur = [fname, newno, []]
                blocks.append(cur)
            cur[2].append(line[1:])
            newno += 1
        elif line.startswith("-"):
            cur = None
        else:
            cur = None
            if line.startswith(" "):
                newno += 1
    return [(f, ln, "\n".join(t)) for f, ln, t in blocks]


def scan(text, grams, quotes, n):
    """Return the violating runs [(start_token, length, words)] in text."""
    hits = []
    for toks in _norm_variants(text):
        covered = [None] * len(toks)
        qid = 0
        for q in quotes:
            L = len(q)
            if L == 0:
                continue
            for i in range(len(toks) - L + 1):
                if toks[i:i + L] == q:
                    qid += 1
                    for j in range(i, i + L):
                        covered[j] = qid
        bad = [False] * len(toks)
        for i in range(len(toks) - n + 1):
            if tuple(toks[i:i + n]) in grams:
                c = covered[i]
                if c is not None and all(covered[j] == c for j in range(i, i + n)):
                    continue
                for j in range(i, i + n):
                    bad[j] = True
        i = 0
        while i < len(toks):
            if bad[i]:
                j = i
                while j < len(toks) and bad[j]:
                    j += 1
                hits.append((i, j - i, toks[i:j]))
                i = j
            else:
                i += 1
        if hits:
            return hits
    return hits


def run(msg_path, diff_text, sources, quotes_path, n=6, show=False, out=sys.stdout):
    texts = []
    for s in sources:
        if os.path.exists(s):
            texts.append(load_source(s))
    if not any(t.strip() for t in texts):
        print("quotecheck: no transcript found (%s); refusing to pass unchecked." % ", ".join(sources), file=out)
        return 2
    grams = ngram_set(texts, n)
    quotes, qerr = load_quotes(quotes_path)
    status = 0
    for e in qerr:
        print("quotecheck: quotes.txt: " + e, file=out)
        status = 1
    items = []
    if msg_path:
        with open(msg_path, encoding="utf-8") as f:
            items.append(("<commit message>", 1, f.read()))
    items.extend(added_blocks(diff_text))
    nfound = 0
    for name, line, text in items:
        for start, length, words in scan(text, grams, quotes, n):
            nfound += 1
            where = "%s (added block from line %d)" % (name, line) if name != "<commit message>" else name
            msg = "quotecheck: %d-word transcript run in %s" % (length, where)
            if show:
                msg += ": " + " ".join(words)
            print(msg, file=out)
    if nfound:
        status = 1
    if status == 0:
        print("quotecheck: ok (%d blocks, %d-gram set of %d, %d allowed quotes)" % (len(items), n, len(grams), len(quotes)), file=out)
    return status


# --------------------------------------------------------------------------- self-test


def self_test():
    """Runs every case in a throw-away git repo; the real index is never touched."""
    clean = ("The quick brown fox jumps over the lazy dog near the river bank.\n"
             "Every evening the old ferry crosses slowly, carrying seven tired workers home.\n")
    cases = []
    with tempfile.TemporaryDirectory() as td:
        repo = os.path.join(td, "repo")
        os.makedirs(os.path.join(repo, "private"))
        os.makedirs(os.path.join(repo, "docs"))

        def git(*a):
            return subprocess.run(["git", "-C", repo] + list(a), capture_output=True, text=True, check=True).stdout
        git("init", "-q")
        git("config", "user.email", "test@example.invalid")
        git("config", "user.name", "test")
        cpath = os.path.join(td, "clean.txt")
        with open(cpath, "w") as f:
            f.write(clean)
        qpath = os.path.join(td, "quotes.txt")
        with open(qpath, "w") as f:
            f.write("# allowed quotes\ncarrying seven tired workers home\n")
        mpath = os.path.join(td, "msg.txt")
        notes = os.path.join(repo, "docs", "notes.md")
        staged = ["diff", "--cached", "--no-color", "--no-ext-diff", "-U0"]  # what main() reads

        def check(diff, msgfile=None, sources=None):
            buf = io.StringIO()
            rc = run(msgfile, diff, sources or [cpath], qpath, 6, False, buf)
            return rc, buf.getvalue().strip()

        def stage(content, msg="Add notes"):
            with open(notes, "w") as f:
                f.write(content)
            git("add", "-A")
            with open(mpath, "w") as f:
                f.write(msg)
            return check(git(*staged), mpath)

        cases.append(("6-word run in a staged file fails", 1, stage("Intro.\nIt said: the quick brown fox jumps over.\n")))
        cases.append(("5-word run passes", 0, stage("Intro.\nthe quick brown fox jumps.\n")))
        cases.append(("case and punctuation are ignored", 1, stage("THE quick, brown - fox; jumps OVER!\n")))
        cases.append(("run split over two added lines fails", 1, stage("lazy dog near\nthe river bank today\n")))
        cases.append(("run inside an allowed quote passes", 0, stage("> \"carrying seven tired workers home\"\n")))
        cases.append(("run reaching past the allowed quote fails", 1, stage("slowly, carrying seven tired workers home\n")))
        cases.append(("6-word run in the commit message fails", 1, stage("ok\n", "Note: jumps over the lazy dog near here")))
        # old content: a committed 6-word run is not re-checked when an unrelated line is added
        stage("the quick brown fox jumps over the lazy dog\n")
        git("commit", "-qm", "base")
        with open(notes, "a") as f:
            f.write("unrelated line\n")
        git("add", "-A")
        cases.append(("committed run untouched, new line passes", 0, check(git(*staged))))
        cases.append(("same with 3 context lines in the diff", 0, check(git("diff", "--cached", "--no-color"))))
        # diff-file mode
        dpath = os.path.join(td, "staged.diff")
        with open(dpath, "w") as f:
            f.write("diff --git a/x.md b/x.md\n--- a/x.md\n+++ b/x.md\n@@ -0,0 +1,2 @@\n+old ferry crosses slowly,\n+carrying seven tired\n")
        with open(dpath) as f:
            cases.append(("--diff-file input fails on a 6-word run", 1, check(f.read())))
        cases.append(("missing transcript refuses (exit 2)", 2, check("", sources=[os.path.join(td, "none.txt")])))
        with open(qpath, "w") as f:
            f.write("one two three four five six seven eight nine\nb\nc\n")
        cases.append(("quotes.txt over the limits fails", 1, check("")))
    ok = True
    for name, want, (got, _out) in cases:
        flag = "PASS" if got == want else "FAIL"
        ok &= got == want
        print("%s  %-48s expected %d got %d" % (flag, name, want, got))
    print("self-test: %d/%d cases pass" % (sum(1 for _, w, (g, _) in cases if g == w), len(cases)))
    return 0 if ok else 1


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("message", nargs="?", help="commit message file (checked too)")
    ap.add_argument("--repo", default=None, help="git repo to read `git diff --cached` from (default: cwd)")
    ap.add_argument("--diff-file", default=None, help="read a unified diff from this file instead of git")
    ap.add_argument("--clean", action="append", default=None, help="transcript file(s); default private/clean.txt (+ words.json, cards.json)")
    ap.add_argument("--quotes", default=os.path.join(PROJECT, "private", "quotes.txt"))
    ap.add_argument("-n", type=int, default=6, help="run length that fails (default 6)")
    ap.add_argument("--show", action="store_true", help="print the matched words (local console only)")
    ap.add_argument("--self-test", action="store_true")
    a = ap.parse_args()
    if a.self_test:
        return self_test()
    if not a.message and not a.diff_file:
        ap.error("give the commit message file")
    sources = a.clean or [os.path.join(PROJECT, "private", p) for p in ("clean.txt", "words.json", "cards.json")]
    if a.diff_file:
        with open(a.diff_file, encoding="utf-8") as f:
            diff = f.read()
    else:
        cmd = ["git"] + (["-C", a.repo] if a.repo else []) + ["diff", "--cached", "--no-color", "--no-ext-diff", "-U0"]
        diff = subprocess.run(cmd, capture_output=True, text=True, check=True).stdout
    return run(a.message, diff, sources, a.quotes, a.n, a.show)


if __name__ == "__main__":
    sys.exit(main())
