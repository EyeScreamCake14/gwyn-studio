"""Build assets/timing.json from the shot list below and the checked word timings.

Word times come from input/words.json (local faster-whisper small.en alignment of the
approved take). Caption text always comes from story/story.json, never from the ASR.
"""
import json, re, difflib
FPS = 30
DUR = 2971  # the 99.004 s take rounded up to a whole frame (skill rule: actual length, including decay)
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
# Phrase captions: break at punctuation, at most 4 words / 26 characters.
FUNC = {'in','a','an','the','of','to','for','and','at','that','is','was','as','on','who','he','it','so','one','his','their','its','than'}
phr, cur = [], []
for i, w in enumerate(clean):
    cur.append(i)
    text = ' '.join(clean[k] for k in cur)
    nxt = clean[i + 1] if i + 1 < len(clean) else None
    hard = re.search(r'[.?!]$', w)
    soft = re.search(r'[,:]$', w)
    gap = nxt and times[i + 1][0] - times[i][1] > 0.35
    longer = nxt and len(text + ' ' + nxt) > 27
    if not nxt or hard or (soft and len(cur) >= 2) or gap:
        phr.append(cur); cur = []
    elif len(cur) >= 5 or longer:
        # never leave a dangling function word at the end of a caption
        carry = []
        while len(cur) > 1 and norm(clean[cur[-1]]) in FUNC:
            carry.insert(0, cur.pop())
        phr.append(cur); cur = carry
phrases = []
for k, p in enumerate(phr):
    start = round(times[p[0]][0] * FPS)
    end = round(times[p[-1]][1] * FPS) + 8
    if k + 1 < len(phr): end = min(end, round(times[phr[k + 1][0]][0] * FPS))
    end = min(end, DUR)
    phrases.append({'start': start, 'end': end, 'text': ' '.join(clean[i] for i in p)})
for a, b in zip(phrases, phrases[1:]): assert a['end'] <= b['start'], (a, b)
plan = json.load(open('story/shots.json'))
plan['phrases'] = phrases
plan['durationInFrames'] = DUR
json.dump(plan, open('assets/timing.json', 'w'), indent=1, ensure_ascii=False)
json.dump([{'word': w, 'start': round(t[0], 3), 'end': round(t[1], 3)} for w, t in zip(clean, times)],
          open('story/word-times.json', 'w'), indent=0)
print(len(phrases), 'phrases; last word ends', times[-1][1])
