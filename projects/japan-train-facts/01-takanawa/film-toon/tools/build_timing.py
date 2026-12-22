"""Build assets/timing.json from story/story.json and the approved take.

Word times: input/words.json, a local faster-whisper small.en alignment of input/narration.mp3 (decoded with
ffmpeg). Caption text always comes from the clean story lines, never from the ASR. The take starts after a
silent frame-0 hold of VO_AT frames, so every word time is shifted by VO_AT / 30 s.
Run from the film folder: python3 tools/build_timing.py
"""
import json, re, difflib
from itertools import combinations
FPS = 30
VO_AT = 69          # 2.3 s silent opening hold before the voice
TAIL = 3.8          # silent final hold after the last word, seconds
CUT_LAG = 5         # cut this many frames after the motivating phrase begins
MAP_SHOTS = {'map-shorelines', 'map-landholders', 'map-gate-closes', 'map-line-offshore', 'okuma-card', 'map-reclamation'}
CAP_Y = {s: 548 for s in MAP_SHOTS}  # captions sit in the open sea, clear of the shore and station labels
CAP_Y.update({'causeway-shrug': 270, 'first-guesses': 270, 'where-the-sea-was': 300, 'gap-today': 300, 'embankment-close': 250})  # above the onlooker, in the sky
story = json.load(open('../story/story.json'))
words = json.load(open('input/words.json'))
off = VO_AT / FPS
scenes = story['scenes']
clean, owner = [], []
for i, sc in enumerate(scenes):
    for w in sc['line'].split():
        clean.append(w); owner.append(i)
norm = lambda w: re.sub(r"[^a-z0-9]", '', w.lower())
A = [norm(w) for w in clean]
B = [norm(w['w']) for w in words]
times = [None] * len(clean)
for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(None, A, B, autojunk=False).get_opcodes():
    if tag == 'equal':
        for k in range(i2 - i1): times[i1 + k] = (words[j1 + k]['s'] + off, words[j1 + k]['e'] + off)
    else:
        s0 = (words[j1]['s'] if j1 < len(words) else words[-1]['e']) + off
        e0 = (words[j2 - 1]['e'] + off) if j2 > j1 else s0
        n = i2 - i1
        for k in range(n): times[i1 + k] = (s0 + (e0 - s0) * k / n, s0 + (e0 - s0) * (k + 1) / n)
        if n: print('mapped', clean[i1:i2], '->', [w['w'] for w in words[j1:j2]])
assert all(times)
last = times[-1][1]
DUR = int(round((last + TAIL) * FPS))
# Scene cuts: frame 0, then CUT_LAG frames after each scene's first spoken word.
first = {}
for i, o in enumerate(owner): first.setdefault(o, i)
cuts = [0] + [round(times[first[k]][0] * FPS) + CUT_LAG for k in range(1, len(scenes))]
for a, b in zip(cuts, cuts[1:]): assert b - a >= 15, ('shot too short', a, b)
# Phrase captions: one clause per card where it fits, balanced splits otherwise, never across a cut.
FUNC = {'in','a','an','the','of','to','for','and','at','that','is','was','as','on','who','he','it','so','one','his','their','its','than','with','from','by','had','were','could','about','but','or','what','then','more','by'}
MAXC = 25
txt = lambda ix: ' '.join(clean[k] for k in ix)
clauses, cur = [], []
for i, w in enumerate(clean):
    cur.append(i)
    if re.search(r'[.?!,:;]$', w) or i == len(clean) - 1 or owner[i + 1] != owner[i]:
        clauses.append(cur); cur = []
def split(ix):
    if len(txt(ix)) <= MAXC: return [ix]
    n = -(-len(txt(ix)) // MAXC)
    for k in (n, n + 1, n + 2):
        best = None
        for cs in combinations(range(1, len(ix)), k - 1):
            parts = [ix[a:b] for a, b in zip((0,) + cs, cs + (len(ix),))]
            L = [len(txt(q)) for q in parts]
            if max(L) > MAXC + 2: continue
            cost = (max(L) - min(L)) + 3 * k
            for q in parts[:-1]:
                if norm(clean[q[-1]]) in FUNC: cost += 25
                cost -= min(times[q[-1] + 1][0] - times[q[-1]][1], 0.6) * 20
            if len(parts[-1]) == 1: cost += 15
            if best is None or cost < best[0]: best = (cost, parts)
        if best: return best[1]
    raise SystemExit('cannot split ' + txt(ix))
OVERRIDE = {
    "Japan's first railway, Shimbashi to Yokohama, 1872.": ["Japan's first railway,", 'Shimbashi to Yokohama,', '1872.'],
    "According to Minato City's museum, the Ministry refused to hand over the Takanawa land, citing national defence.":
        ['According to', "Minato City's museum,", 'the Ministry refused', 'to hand over', 'the Takanawa land,', 'citing national defence.'],
    'One railway pioneer later credited the sea route to a bold decision by Okuma Shigenobu.':
        ['One railway pioneer', 'later credited', 'the sea route', 'to a bold decision', 'by Okuma Shigenobu.'],
    'In April 2019, construction near Shinagawa Station uncovered part of the old stone wall.':
        ['In April 2019,', 'construction near', 'Shinagawa Station', 'uncovered part', 'of the old stone wall.'],
    'A full excavation then revealed one of those gaps, bridge number seven.':
        ['A full excavation', 'then revealed', 'one of those gaps,', 'bridge number seven.'],
    "It's planned to go on show in spring 2028.": ["It's planned to go", 'on show in spring 2028.'],
    'The gap the locals asked for is dry now.': ['The gap the locals', 'asked for is dry now.'],
    "Japan's first railway went to sea because it couldn't get the land, and then the land came out to meet it.":
        ["Japan's first railway", 'went to sea', "because it couldn't", 'get the land,', 'and then the land', 'came out to meet it.'],
}
# rebuild whole sentences for the overrides
joined = []
for cl in clauses:
    if joined and owner[joined[-1][0]] == owner[cl[0]] and any(k.startswith(txt(joined[-1] + cl)) for k in OVERRIDE) \
       and any(k.startswith(txt(joined[-1])) and txt(joined[-1]) != k for k in OVERRIDE):
        joined[-1] = joined[-1] + cl
    else: joined.append(cl)
phr = []
for cl in joined:
    t = txt(cl)
    if t in OVERRIDE:
        i = 0
        for q in OVERRIDE[t]:
            n = len(q.split()); phr.append(cl[i:i + n]); i += n
        assert i == len(cl)
    else: phr += split(cl)
assert set(OVERRIDE) <= {txt(c) for c in joined}, set(OVERRIDE) - {txt(c) for c in joined}
phrases = []
for k, p in enumerate(phr):
    start = round(times[p[0]][0] * FPS)
    end = round(times[p[-1]][1] * FPS) + 12
    if k + 1 < len(phr): end = min(end, round(times[phr[k + 1][0]][0] * FPS))
    # a card belongs to the shot whose line it speaks: it may start a few frames before that shot's cut
    # (the cut lags the phrase), and it ends no later than the next shot's cut.
    sc = owner[p[-1]]
    if sc + 1 < len(cuts): end = min(end, cuts[sc + 1])
    # where the caption dock moves at a cut, the card enters with the new shot instead of in the old one
    o = owner[p[0]]
    if o and CAP_Y.get(scenes[o]['shot'], 636) != CAP_Y.get(scenes[o - 1]['shot'], 636): start = max(start, cuts[o])
    q = {'start': start, 'end': min(end, DUR), 'text': txt(p)}
    shot = scenes[owner[p[0]]]['shot']
    if shot in CAP_Y: q['y'] = CAP_Y[shot]
    phrases.append(q)
# A blank of under 6 frames between two cards at the same dock reads as a blink: hold the first card until the next.
for a, b in zip(phrases, phrases[1:]):
    if 0 < b['start'] - a['end'] < 6 and a.get('y') == b.get('y'): a['end'] = b['start']
for a, b in zip(phrases, phrases[1:]): assert a['end'] <= b['start'], (a, b)
plan = json.load(open('assets/timing.json'))
old = {s['shot']: s for s in plan['scenes']}
plan['scenes'] = []
for k, sc in enumerate(scenes):
    rec = dict(old.get(sc['shot'], {'shot': sc['shot']}))
    rec['cut'] = cuts[k]
    rec['transitionIn'] = 'cut'
    rec['sound'] = 'Narration: ' + sc['line']
    rec['verify'] = 'Picture matches story.json for this shot; cut lands %d frames after "%s" begins.' % (CUT_LAG, sc['line'].split()[0]) if k else 'Silent hold to frame %d, then the voice.' % VO_AT
    rec['camera'] = sc.get('picture', rec.get('camera', ''))
    plan['scenes'].append(rec)
plan['durationInFrames'] = DUR
plan['phrases'] = phrases
plan.pop('status', None)
plan['editOnsets'] = True
# Sparse cues on visible causes, each tied to the word that drives the picture (see src/shots.js).
def wf(word, shot=None, n=0):
    hits = [i for i, w in enumerate(clean) if norm(w) == word and (shot is None or scenes[owner[i]]['shot'] == shot)]
    return round(times[hits[n]][0] * FPS)
cues = [(8, 'steam', -14), (34, 'whistle', -20),
        (wf('shorter'), 'pop', -16), (wf('cheaper'), 'pop', -16), (wf('showing') - 4, 'pop', -16),
        (wf('refused') + 14, 'clack', -8), (wf('tamachi'), 'pencil', -12), (wf('okuma', 'okuma-card'), 'ping', -16),
        (wf('reclaimed'), 'strain', -16), (wf('buried'), 'rub', -12),
        (wf('april'), 'click', -14), (wf('uncovered') - 3, 'pop', -14),
        (wf('bridge', 'excavation-overhead'), 'chime', -16)]
cues += [(wf('gap', 'gap-today') + 6 + 4 + 13 * k, 'step', -14) for k in range(4)]
cues += [(wf('land', 'where-the-sea-was', 1) - 6, 'bell', -16)]
plan['mix'] = {'voice': {'file': 'input/narration.mp3', 'at': VO_AT}, 'bed': {'style': 'steady', 'under': 19}, 'target': -21, 'tolerance': 1,  # pre-master level; tools/master.sh delivers -16
              
               'cues': [{'frame': f, 'synth': n, 'gain': g} for f, n, g in sorted(cues)]}
json.dump(plan, open('assets/timing.json', 'w'), indent=1, ensure_ascii=False)
json.dump([{'word': w, 'start': round(t[0], 3), 'end': round(t[1], 3), 'shot': scenes[owner[i]]['shot']} for i, (w, t) in enumerate(zip(clean, times))],
          open('assets/word-times.json', 'w'), indent=0, ensure_ascii=False)
# Word onsets for the shot code (src/words.js): [word, start frame, end frame, shot].
open('src/words.js', 'w').write('// Generated by tools/build_timing.py from the approved take. [word, startFrame, endFrame, shot]\nexport default ' +
    json.dumps([[w, round(t[0] * FPS), round(t[1] * FPS), scenes[owner[i]]['shot']] for i, (w, t) in enumerate(zip(clean, times))], ensure_ascii=False) + '\n')
print(len(clean), 'words;', len(phrases), 'phrases; last word ends %.2f s; %d frames (%.2f s)' % (last, DUR, DUR / FPS))
for k, sc in enumerate(scenes): print('%5d %6.2fs %s' % (cuts[k], cuts[k] / FPS, sc['shot']))
