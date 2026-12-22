"""Fill the factual proof and review ranges in assets/timing.json from story/evidence.json and the word times.
Run after tools/build_timing.py, from film/."""
import json, collections
FPS = 30
plan = json.load(open('assets/timing.json'))
ev = json.load(open('../story/evidence.json'))
words = json.load(open('assets/word-times.json'))
cut = {s['shot']: s['cut'] for s in plan['scenes']}
def onset(word, shot):
    norm = lambda w: ''.join(c for c in w.lower() if c.isalnum())
    return round(next(w['start'] for w in words if norm(w['word']) == norm(word) and w['shot'] == shot) * FPS)
# One source record per page. Pages that explain why the line went to sea are mechanism sources;
# pages that report the 2019-2020 finds and the 2028 plan are event sources.
ROLE = {'news_003.html': 'mechanism', 'tikutei_04.pdf': 'mechanism', '?p=106178': 'mechanism',
        'tikutei_05.pdf': 'event', '1504929.html': 'event', '2145262.html': 'event'}
groups = collections.OrderedDict()
for r in ev['records']: groups.setdefault(r['url'], []).append(r)
sources = []
for url, rs in groups.items():
    role = next(v for k, v in ROLE.items() if url.endswith(k))
    assert all(r['status'].startswith('verified') for r in rs), url
    sources.append({
        'claim': ' / '.join(r['claim'] for r in rs),
        'publisher': rs[0]['publisher'], 'url': url, 'role': role, 'status': 'verified',
        'passage': ' / '.join('%s: %s' % (r['locator'], r['passage']) for r in rs),
        'checkedOn': max(r['checkedOn'] for r in rs),
        'limits': ' / '.join(dict.fromkeys(r['limits'] for r in rs if r.get('limits'))) or 'None noted.',
        'shots': sorted({s for r in rs for s in r['shots'] if s in cut}, key=lambda s: cut[s]),
        'claims': [r['id'] for r in rs]})
d = plan.pop('proofDraft', None) or plan.get('proof', {})
rec = 'map-reclamation'
proof = {
    'kind': 'event',
    'question': d['question'],
    'change': 'The shoreline and the land around the line over time: the 1880s sea, the embankment offshore, reclamation that buried it, and the dry No. 7 gap today.',
    'heldConstant': 'One locked north-up map frame for all map shots, and one shared camera for frame 0 and the dry gap today (same position, height and lens at the cut).',
    'result': 'Flat land along the Tokaido coast was scarce and the former Satsuma estate and Ministry of War land were hard to acquire, so about 2.7 km of the line was laid on an embankment built in the sea (Agency for Cultural Affairs; Waseda). Minato City\'s local history museum says the Ministry of War refused to hand over the Takanawa land, citing national defence. Railway pioneer Inoue Masaru later credited Okuma Shigenobu\'s bold decision. Reclamation and new tracks buried the embankment until construction near Shinagawa Station exposed part of its stone wall in April 2019; the full excavation revealed the No. 7 bridge, one of the gaps left for boats, which is planned to go on show in spring 2028.',
    'callback': d['callback'],
    'limits': 'The 1872 bay, train, boat, houses and No. 7 bridge are reconstructions from dimensions and period sources; the landholder parcels are approximate (no surveyed boundaries); "citing national defence" is Minato City\'s paraphrase; which landholder mattered more is debated (Matsuyama 2022), and the closing line holds either way; the reclamation is an undated time-lapse; the 2019 trench, hoarding height and present-day towers are simplified illustrations.',
    'take': 'input/narration.mp3 (Joel, ElevenLabs export 2026-12-22 14:47:16, sha256 %s), 61.47 s, used unaltered; voice starts at frame %d.' % (open('/tmp/claude-0/s/115293782050/scratchpad/take.sha').read().strip(), plan['mix']['voice']['at']),
    'words': ' '.join(p['text'] for p in plan['phrases']),
    'before': onset('shore', 'map-shorelines'),
    'test': onset('reclaimed', rec),
    'after': onset('wall', rec) + 6,
    'reaction': onset('dry', 'gap-today'),
    'sources': sources,
}
plan['proof'] = proof
# The plan summary repeats the checked result (the board's draft had an extra Waseda detail that the film does not use).
tl = plan['throughline']
plan['throughline'] = proof['question'] + ' ' + proof['result'] + tl[tl.index('\n\nOpening image'):] if '\n\nOpening image' in tl else proof['question'] + ' ' + proof['result'] + '\n\n' + proof['callback']
nxt = lambda s: min([c for c in cut.values() if c > cut[s]] + [plan['durationInFrames']])
plan['review'] = [
    {'start': 0, 'end': nxt('causeway-frame0'), 'continuous': True, 'sightlines': ['train'], 'note': 'Frame 0: the train on the wall and the boat sliding toward the No. 7 gap.'},
    {'start': cut['boat-through-gap'], 'end': nxt('boat-through-gap'), 'continuous': True, 'sightlines': ['boat'], 'note': 'The frame-0 boat passes under the No. 7 deck.'},
    {'start': cut[rec], 'end': nxt(rec), 'continuous': True, 'sightlines': ['line', 'shore'], 'note': 'Decisive change: the 1880s sea fills to today\'s coast and the line is buried.'},
    {'start': cut['first-guesses'], 'end': onset('cheaper', 'first-guesses'), 'gesture': {'id': 'guide', 'kind': 'point', 'target': 'wall', 'active': [cut['first-guesses'], onset('cheaper', 'first-guesses')]}, 'note': "'Shorter?': the onlooker points at the wall line across the water."},
    {'start': cut['gap-today'], 'end': nxt('gap-today'), 'continuous': True, 'sightlines': ['figure', 'gap'], 'note': 'Payoff: the dry gap at the frame-0 camera; the onlooker walks in.'},
]
json.dump(plan, open('assets/timing.json', 'w'), ensure_ascii=False, indent=1)
print({k: proof[k] for k in ('before', 'test', 'after', 'reaction')}, [(s['role'], s['publisher'][:30], len(s['shots'])) for s in sources])
