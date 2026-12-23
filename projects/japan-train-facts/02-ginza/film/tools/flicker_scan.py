"""A-B-A flicker scan over rendered frames: flag a frame that differs from both neighbours much more than the
neighbours differ from each other (a single-frame pop), away from cuts.
Usage, from film/: python3 tools/flicker_scan.py out [ratio] [floor]
"""
import json, sys
import numpy as np
from PIL import Image

D = sys.argv[1] if len(sys.argv) > 1 else 'out'
RATIO = float(sys.argv[2]) if len(sys.argv) > 2 else 3.0
FLOOR = float(sys.argv[3]) if len(sys.argv) > 3 else 2.5
plan = json.load(open('assets/timing.json'))
cuts = {s['cut'] for s in plan['scenes']}
N = plan['durationInFrames']
load = lambda f: np.asarray(Image.open('%s/%04d.jpg' % (D, f)).convert('L').resize((180, 320)), dtype=np.float32)
a, b = load(0), load(1)
hits = []
for f in range(1, N - 1):
    c = load(f + 1)
    if f not in cuts and f + 1 not in cuts:
        ab, bc, ac = abs(a - b).mean(), abs(b - c).mean(), abs(a - c).mean()
        if min(ab, bc) > FLOOR and min(ab, bc) > RATIO * max(ac, 0.3):
            hits.append({'frame': f, 'ab': round(float(ab), 2), 'bc': round(float(bc), 2), 'ac': round(float(ac), 2)})
    a, b = b, c
print(json.dumps({'dir': D, 'frames': N, 'ratio': RATIO, 'floor': FLOOR, 'hits': hits}, indent=1))
