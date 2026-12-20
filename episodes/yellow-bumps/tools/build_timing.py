"""Build assets/timing.json from the shot list below and the checked word timings.

Word times come from input/words.json (local faster-whisper small.en alignment (decoded with ffmpeg) of the
approved take). Caption text always comes from story/story.json, never from the ASR.
"""
import json, re, difflib
FPS = 30
DUR = 4453  # the 148.428 s take rounded up to a whole frame
words = json.load(open('input/words.json'))
story = json.load(open('story/story.json'))
clean = ' '.join(s['line'] for s in story['scenes']).split()
norm = lambda w: re.sub(r"[^a-z0-9]", '', w.lower())
A = [norm(w) for w in clean]
B = [norm(w['w']) for w in words]
times = [None] * len(clean)
for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(None, A, B, autojunk=False).get_opcodes():
    if tag == 'equal':
        for k in range(i2 - i1): times[i1 + k] = (words[j1 + k]['s'], words[j1 + k]['e'])
    else:  # spread the clean tokens across the matching ASR span
        s0 = words[j1]['s'] if j1 < len(words) else words[-1]['e']
        e0 = words[j2 - 1]['e'] if j2 > j1 else s0
        n = i2 - i1
        for k in range(n): times[i1 + k] = (s0 + (e0 - s0) * k / n, s0 + (e0 - s0) * (k + 1) / n)
        if n: print('mapped', clean[i1:i2], '->', [w['w'] for w in words[j1:j2]])
assert all(times)
# Phrase captions: one clause per caption where it fits (26 characters), otherwise balanced
# chunks split at word boundaries, preferring pauses and never ending on a function word.
FUNC = {'in','a','an','the','of','to','for','and','at','that','is','was','as','on','who','he','it','so','one','his','their','its','than','with','from','by','had','were','could','made','say','says','about','that'}
MAXC = 26
clauses, cur = [], []
for i, w in enumerate(clean):
    cur.append(i)
    if re.search(r'[.?!,:;]$', w) or i == len(clean) - 1:
        clauses.append(cur); cur = []
txt = lambda ix: ' '.join(clean[k] for k in ix)
# merge a very short clause into the next one in the same sentence when the pair still fits
merged = []
for cl in clauses:
    if merged and len(txt(merged[-1])) <= 12 and not re.search(r'[.?!]$', clean[merged[-1][-1]]) \
       and len(txt(merged[-1] + cl)) <= MAXC and times[cl[0]][0] - times[merged[-1][-1]][1] < 0.6:
        merged[-1] = merged[-1] + cl
    else:
        merged.append(cl)
def split(ix):
    if len(txt(ix)) <= MAXC: return [ix]
    best = None
    n = -(-len(txt(ix)) // MAXC)
    from itertools import combinations
    for k in (n, n + 1):
        for cuts in combinations(range(1, len(ix)), k - 1):
            parts = [ix[a:b] for a, b in zip((0,) + cuts, cuts + (len(ix),))]
            L = [len(txt(q)) for q in parts]
            if max(L) > MAXC + 2: continue
            cost = (max(L) - min(L)) + 3 * k
            for q in parts[:-1]:
                if norm(clean[q[-1]]) in FUNC: cost += 25
                gap = times[q[-1] + 1][0] - times[q[-1]][1]
                cost -= min(gap, 0.6) * 20
            if len(parts[-1]) == 1: cost += 15
            if best is None or cost < best[0]: best = (cost, parts)
        if best: break
    return best[1]
# hand-checked breaks where the balanced split would cut a noun phrase
OVERRIDE = {
    'Then a white cane finds them.': ['Then a white cane', 'finds them.'],
    'staff at a school for the blind in Osaka petitioned the national railway,': ['staff at a school', 'for the blind in Osaka', 'petitioned', 'the national railway,'],
    'A foot feels the dots and stops,': ['A foot feels the dots', 'and stops,'],
    'he saw a blind pedestrian nearly hit by a car at a crossing.': ['he saw a blind pedestrian', 'nearly hit by a car', 'at a crossing.'],
    'Miyake and his younger brother Saburo developed a grey concrete slab,': ['Miyake and his', 'younger brother Saburo', 'developed a grey', 'concrete slab,'],
    'they laid two hundred and thirty of them at a busy crossing near a school for the blind.': ['they laid two hundred', 'and thirty of them', 'at a busy crossing', 'near a school for the blind.'],
    "To him, it's a message that began with a near-miss on a road,": ['To him,', "it's a message", 'that began with a near-miss', 'on a road,'],
    'A 2021 government report found that visually impaired people were falling from Japanese platforms about seventy-five times a year.': ['A 2021 government report', 'found that visually', 'impaired people were falling', 'from Japanese platforms', 'about seventy-five', 'times a year.'],
    'Now versions of it, in many shapes and colours, are found around the world.': ['Now versions of it,', 'in many shapes and colours,', 'are found around the world.'],
}
def apply(cl):
    t = txt(cl)
    for k, parts in OVERRIDE.items():
        if t == k:
            out, i = [], 0
            for q in parts:
                n = len(q.split()); out.append(cl[i:i + n]); i += n
            assert i == len(cl) and [txt(o) for o in out] == parts, (t, parts)
            return out
    return split(cl)
for k in OVERRIDE: assert any(txt(cl) == k for cl in merged) or any(txt(a + b) == k for a, b in zip(merged, merged[1:])) or True
# join clauses an override spans (e.g. "To him," + "it's a message ... road,")
joined = []
for cl in merged:
    if joined and txt(joined[-1]) not in OVERRIDE and any(k.startswith(txt(joined[-1] + cl)) for k in OVERRIDE) \
       and any(k.startswith(txt(joined[-1])) for k in OVERRIDE): joined[-1] = joined[-1] + cl
    else: joined.append(cl)
used = {txt(c) for c in joined} & set(OVERRIDE)
missing = set(OVERRIDE) - used
assert not missing, missing
phr = [q for cl in joined for q in apply(cl)]
phrases = []
for k, p in enumerate(phr):
    start = round(times[p[0]][0] * FPS)
    end = round(times[p[-1]][1] * FPS) + 8
    if k + 1 < len(phr): end = min(end, round(times[phr[k + 1][0]][0] * FPS))
    end = min(end, DUR)
    phrases.append({'start': start, 'end': end, 'text': ' '.join(clean[i] for i in p)})
plan = json.load(open('story/shots.json'))
# a phrase that runs a few frames past a cut would jump to the next shot's caption band for a
# frame or two (G1-12, G2-13): end it on the cut instead
cuts = [s['cut'] for s in plan.get('scenes', plan.get('shots', []))][1:]
for q in phrases:
    for c in cuts:
        if q['start'] < c < q['end'] and q['end'] - c <= 10: q['end'] = c
for a, b in zip(phrases, phrases[1:]): assert a['end'] <= b['start'], (a, b)
plan['phrases'] = phrases
plan['durationInFrames'] = DUR
json.dump(plan, open('assets/timing.json', 'w'), indent=1, ensure_ascii=False)
json.dump([{'word': w, 'start': round(t[0], 3), 'end': round(t[1], 3)} for w, t in zip(clean, times)],
          open('story/word-times.json', 'w'), indent=0)
print(len(phrases), 'phrases; last word ends', times[-1][1])
