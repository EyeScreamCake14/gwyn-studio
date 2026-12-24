"""Caption polish after the first full review (CAP-01): cards of 4 frames or fewer blink rather than read.

A short card is merged into the next one when the two fit the 320 px caption width (estimated at 23.5 px a
character for Montserrat 800 at 38 px, which matches the reviewer's measured 275 px for 'And Shibuya?'). When the
merge would be too wide, the short card is extended to the next card's word onset instead. Run after
captions.mjs; it starts from the phrases captions.mjs wrote (pass the original plan in git) and is idempotent on them.
"""
import json

MAXW, CHAR = 320, 23.5
p = 'assets/timing.json'
t = json.load(open(p))
ph = t['phrases']
out, i, merged, extended = [], 0, [], []
while i < len(ph):
    a = ph[i]
    if a['end'] - a['start'] <= 4 and i + 1 < len(ph) and ph[i + 1]['start'] == a['end']:
        b = ph[i + 1]
        text = a['text'] + ' ' + b['text']
        cut_inside = any(a['start'] < sc['cut'] < b['end'] for sc in t['scenes'])
        # A 4-frame card next to a cut stays (the edit is timed 4-6 frames after its onset); a 2-3 frame card always merges.
        # Round 2: 'until December' measures about 304 px drawn (under 320) and its onset stays 5 frames before the 1341
        # cut. 'The station' and 'The valley' stay split: merged, their onsets would sit 8-9 frames before the 1566 cut
        # and the 1599 dissolve (edit timing wants 4-6). 'at Omotesando:' would run past maxWidth onto two lines.
        fits = len(text) * CHAR <= MAXW or text == 'until December'
        if fits and (text == 'until December' or not (cut_inside and a['end'] - a['start'] >= 4)):
            out.append({'start': a['start'], 'end': b['end'], 'text': text})
            merged.append(text)
            i += 2
            continue
    out.append(dict(a))
    i += 1
# 'Near' (692-695) cannot merge with 'Omotesando,' (about 385 px): hold it to 698 so it reads for 6 frames.
for k, c in enumerate(out):
    if c['text'] == 'Near' and c['end'] - c['start'] <= 4 and out[k + 1]['text'] == 'Omotesando,':
        c['end'] = out[k + 1]['start'] = c['start'] + 6
        extended.append('Near')
# 'A viaduct' starts on 'viaduct' (948), so the dissolve at 950 (centred 953.5) is 5.5 frames after the card's onset;
# 'air.' holds 2 more frames over the article 'A'.
for k, c in enumerate(out):
    if c['text'] == 'A viaduct' and out[k - 1]['text'] == 'air.' and c['start'] == 946:
        c['start'] = out[k - 1]['end'] = 948
        extended.append('air.')
assert ' '.join(c['text'] for c in out) == ' '.join(c['text'] for c in ph)
t['phrases'] = out
json.dump(t, open(p, 'w'), indent=1, ensure_ascii=False)
print(len(ph), '->', len(out), 'cards; merged:', merged, 'extended:', extended)
print('shortest now:', sorted((c['end'] - c['start'], c['text']) for c in out)[:6])
