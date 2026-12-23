#!/usr/bin/env python3
"""Write the remake's mix block (mix.next.json) from the cue sheet below (plan section 6).

Every gain is derived, not guessed: a transient cue names the sample peak it should reach when the voice
sits at the -16 LUFS target ('pk', dBFS), a sustained one names its integrated loudness ('lu', LUFS); the
gain is that level minus the source's own level (built-in synth peaks come from mix.mjs itself, file
levels from the files, via FFmpeg's ebur128 for loudness), rounded to 0.5 dB.
mix.sounds records every generated file with its sha256 and licence "original (this project)".

Run from the project root after tools/loop.py and tools/sfx.py:  python3 tools/build_mix.py [--out mix.next.json]
"""
import argparse
import hashlib
import json
import os
import re
import subprocess
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sndlib import read_wav  # noqa: E402

VOICE = {'file': 'input/narration.mp3', 'at': 69}
SEED = 304231371  # the current title's seedOf() value, pinned so a title edit cannot change the synth noise
LICENCE = 'original (this project)'
SOUND_DIR = 'assets/sound'
MUSIC_UNDER = 18  # LU under the voice (the voice is brought to the target, -16 LUFS)
AMB_SEA = -26.0  # LUFS of each bed's own integrated level; tuned for a 12-14 dB pause floor
AMB_CITY = -27.0

SOURCES = {
    'loop': 'tools/loop.py: Karplus-Strong pluck over a soft pad, F major, 99.802 BPM, 7 cycles of 4 bars, '
            'thinning baked in at frames 1663-1740',
    'splash': 'tools/sfx.py splash(): a wave slapping a stone abutment',
    'lap': 'tools/sfx.py lap(): a small water lap against stone',
    'woodknock': 'tools/sfx.py woodknock(): a wooden hull or oar knock',
    'hollowknock': 'tools/sfx.py hollowknock(): a pole striking a pier under the deck',
    'plunge': 'tools/sfx.py plunge(): an oar blade entering water',
    'wings': 'tools/sfx.py wings(): a gull taking off',
    'rumble': 'tools/sfx.py rumble(): a far electric train passing (4.5 s, no wheel accents)',
    'rumble-short': 'tools/sfx.py rumble_short(): a short far train pass (2.6 s with its recession, soft wheel accents)',
    'horn': 'tools/sfx.py horn(): a short, low, far train horn (steady reed dyad)',
    'clink': 'tools/sfx.py clink(): a pebble on dressed stone',
    'plink': 'tools/sfx.py plink(): a drip into a puddle',
    'amb-sea': 'tools/ambience.py sea(): a calm bay washing against stone, envelope baked in',
    'amb-city': 'tools/ambience.py city(): a far city hum, envelope baked in',
}

# (frame, kind, name, (spec, level), extra, visible cause) -- plan section 6, in frame order
CUES = [
    (0, 'sound', 'loop', ('lu', -16 - MUSIC_UNDER), {}, 'the music loop, bar 1 at frame 0, no ducking'),
    (0, 'sound', 'splash', ('pk', -11), {}, '1: wave slaps the abutment foot, hit on f0'),
    (8, 'synth', 'steam', ('pk', -21), {}, '1: steam puff'),
    (34, 'synth', 'whistle', ('pk', -19), {}, '1: whistle jet'),
    (52, 'synth', 'swish', ('pk', -27), {}, '1: the dive passes the piles (soft)'),
    (75, 'sound', 'lap', ('pk', -21), {}, "1: the boat's bow wave laps the stone"),
    (146, 'synth', 'swish', ('pk', -25), {}, '1: crane rises past the piles (soft)'),
    (248, 'sound', 'lap', ('pk', -22), {}, '1: a wave laps the revetment under the road'),
    (293, 'synth', 'rub', ('pk', -27), {}, '2: shrug (low)'),
    (304, 'sound', 'woodknock', ('pk', -23), {}, "2: the boat's bow knocks the abutment behind (low)"),
    (318, 'synth', 'pop', ('pk', -18), {}, '3: ruler bubble pops in'),
    (342, 'synth', 'pop', ('pk', -18), {}, '4: coin bubble pops in'),
    (372, 'synth', 'pop', ('pk', -18), {}, '5: loco bubble pops in'),
    (398, 'synth', 'swish', ('pk', -27), {}, '5: tilt down past the chin (soft)'),
    (409, 'synth', 'click', ('pk', -23), {}, '6: shoreline legends snap in (low)'),
    (469, 'synth', 'impact', ('pk', -20), {'lowpass': 700}, '6: Satsuma parcel stamps in (soft, low-passed)'),
    (512, 'synth', 'impact', ('pk', -20), {'lowpass': 700}, '6: Ministry parcel stamps in (soft, low-passed)'),
    (570, 'sound', 'plink', ('pk', -27), {}, '7: sweat drop appears (tiny plink)'),
    (595, 'synth', 'click', ('pk', -22), {}, '8: source card snaps at the dissolve centre (low)'),
    (675, 'synth', 'clack', ('pk', -13), {}, '8: the inked gate slams (kept)'),
    (797, 'synth', 'pencil', ('pk', -21), {'sync': 0}, '10: the line starts drawing (kept, starting at 797)'),
    (817, 'synth', 'click', ('pk', -20), {}, '10: Shinagawa pin'),
    (915, 'synth', 'swish', ('pk', -24), {}, '11: crane passes the piles'),
    (940, 'sound', 'splash', ('pk', -14), {}, '11: a wave slaps the wall under the train'),
    (968, 'synth', 'steam', ('pk', -24), {}, '11: steam puff (low)'),
    (1040, 'synth', 'click', ('pk', -24), {}, '12: Okuma card snaps (low; replaces ping)'),
    (1092, 'sound', 'woodknock', ('pk', -21), {}, '13: a beached boat rocks on the wave'),
    (1092, 'sound', 'lap', ('pk', -23), {}, '13: the same wave laps'),
    (1129, 'sound', 'plunge', ('pk', -17), {}, '14: the sculling oar turns at the end of a stroke (sin(0.16 F) at its extreme)'),
    (1149, 'sound', 'woodknock', ('pk', -19), {}, '14: the oar knocks its pivot peg at the next turn'),
    (1176, 'sound', 'lap', ('pk', -20), {}, '14: water laps as the boat emerges'),
    (1199, 'synth', 'impact', ('pk', -15), {'lowpass': 400}, '15: the fill front starts, a "whump" (replaces strain)'),
    (1232, 'synth', 'clack', ('pk', -22), {}, '15: a track line appears'),
    (1236, 'synth', 'clack', ('pk', -22), {}, '15: a track line appears'),
    (1240, 'synth', 'clack', ('pk', -22), {}, '15: a track line appears'),
    (1282, 'synth', 'impact', ('pk', -13), {'lowpass': 500}, '15: the embankment sinks, heavy and low (replaces rub)'),
    (1309, 'synth', 'click', ('pk', -18), {}, '16: date card (kept)'),
    (1331, 'synth', 'rub', ('pk', -19), {}, '16: an excavator bucket scrapes behind the hoarding'),
    (1371, 'synth', 'clack', ('pk', -20), {}, '16: a stake tap in the trench'),
    (1434, 'sound', 'clink', ('pk', -15), {}, '16: a pebble hits the stone'),
    (1538, 'synth', 'swish', ('pk', -25), {}, '17: push down onto No. 7 (soft)'),
    (1590, 'synth', 'click', ('pk', -22), {}, '18: card (low)'),
    (1655, 'synth', 'step', ('pk', -21), {}, '18: steps back from the barrier'),
    (1690, 'sound', 'rumble-short', ('lu', -37), {}, '19: the JR train passes behind, 1690-1720 (low); its recession is the floor of the silent beat'),
    (1719, 'synth', 'click', ('pk', -24), {}, '19: scuffed pebble'),
    (1733, 'synth', 'click', ('pk', -32), {}, '19: the pebble settles in the near-silence (tiny)'),
    (1765, 'synth', 'rub', ('pk', -23), {}, '20: jacket rustle on the turn (low)'),
    (1800, 'synth', 'clack', ('pk', -26), {}, '20: a far tower-crane hook clanks (optional; keeps the gap <= 104 f)'),
    (1874, 'sound', 'rumble', ('lu', -37), {}, '21: a JR train passes behind the dry gap, 1874-1990'),
    (1880, 'sound', 'horn', ('lu', -38), {}, '21: short far train horn, low (replaces bell)'),
    (1930, 'synth', 'clack', ('pk', -27), {}, '21: wheel accent (low)'),
    (1960, 'synth', 'clack', ('pk', -27), {}, '21: wheel accent (low)'),
    (1985, 'synth', 'clack', ('pk', -27), {}, '21: wheel accent (low)'),
]

# Bogie clacks from the geometry as built: wheel offsets along the train (loco 2-4-0T axles, then two axles per
# four-wheel coach), deck joints at the No. 7 abutment faces (z = +-EMB.gap = 3.4), train z = 5 - 0.16 F in the
# hook and 16 - 0.2 (F - 899) in the crane. Only the joint crossings inside each close view are voiced.
WHEELS = [-1.61, 0.09, 2.224] + [8.21 + 8.2 * i + d for i in range(3) for d in (-1.6, 1.6)]
HOOK = sorted({round((5 + o - j) / 0.16) for o in WHEELS for j in (3.4, -3.4)})
CRANE = sorted({round(899 + (16 + o - j) / 0.2) for o in WHEELS for j in (3.4, -3.4)})
CUES += [(f, 'synth', 'clack', ('pk', -21), {}, '1: a wheel crosses a No. 7 deck joint (computed)') for f in HOOK if 66 <= f <= 126]
CUES += [(f, 'synth', 'clack', ('pk', -19), {}, '11: a wheel crosses a No. 7 deck joint (computed)') for f in CRANE if 940 <= f <= 989]
# Footfalls from the walk cycle (pose.walk = 0.34 F from 1673 to 1712; a heel strikes at every k*pi of the phase).
CUES += [(1673, 'synth', 'step', ('pk', -24), {}, '19: he steps off into the dry gap')]
CUES += [(round(k * np.pi / 0.34), 'synth', 'step', ('pk', -21), {}, '19: footfall (computed)')
         for k in range(182, 200) if 1673 < k * np.pi / 0.34 <= 1712]
# Cartoon accent on the eye-pop ('national', defence close).
CUES += [(734, 'synth', 'pop', ('pk', -24), {}, '9: eyes pop on "national"')]
# Ambience beds (tools/ambience.py), full length with their envelopes baked in: they set the floor in pauses.
CUES += [(0, 'sound', 'amb-sea', ('lu', AMB_SEA), {}, '1872 bay wash, out as the map fills the bay (1199-1304)'),
         (0, 'sound', 'amb-city', ('lu', AMB_CITY), {}, 'far city hum from the dig, out for the silent beat 1727-1740')]
CUES.sort(key=lambda c: (c[0], c[2]))

CHAIN = 'aresample=48000,aformat=sample_fmts=flt:channel_layouts=stereo'


def sha256(path):
    with open(path, 'rb') as f:
        return hashlib.sha256(f.read()).hexdigest()


def integrated(path):
    r = subprocess.run(['ffmpeg', '-nostdin', '-hide_banner', '-nostats', '-i', path, '-af',
                        CHAIN + ',ebur128=framelog=quiet', '-f', 'null', '-'], capture_output=True, text=True)
    s = r.stderr[r.stderr.rfind('Summary:'):]
    return float(re.search(r'I:\s+(-?[\d.]+) LUFS', s).group(1))


def synth_peaks(names):
    js = ("import('./mix.mjs').then(m=>{const o={};for(const n of %s){const x=m.synthSamples(n);"
          "let p=0;for(const v of x)p=Math.max(p,Math.abs(v));o[n]=20*Math.log10(p)}"
          "console.log(JSON.stringify(o))})") % json.dumps(sorted(names))
    r = subprocess.run(['node', '-e', js], capture_output=True, text=True, check=True)
    return json.loads(r.stdout)


def file_peak(path):
    _, x = read_wav(path)
    return 20 * np.log10(np.max(np.abs(x)))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default='mix.next.json')
    args = ap.parse_args()
    sounds, level = {}, {}
    used = sorted({c[2] for c in CUES if c[1] == 'sound'})
    for name in used:
        path = os.path.join(SOUND_DIR, name + '.wav')
        sounds[name] = {'file': path, 'sha256': sha256(path), 'licence': LICENCE, 'source': SOURCES[name], 'sync': 0}
    # the hit points: plink's bubble starts 2 ms in, lap's slosh peaks 65 ms in
    sounds['lap']['sync'] = 0.065
    sounds['plink']['sync'] = 0.002
    peaks = synth_peaks({c[2] for c in CUES if c[1] == 'synth'})
    cues = []
    for frame, kind, name, (spec, target), extra, why in CUES:
        if kind == 'synth':
            assert spec == 'pk'
            own = peaks[name]
        else:
            path = sounds[name]['file']
            key = (name, spec)
            if key not in level:
                level[key] = file_peak(path) if spec == 'pk' else integrated(path)
            own = level[key]
        gain = round(2 * (target - own)) / 2
        cue = {'frame': frame, kind: name, 'gain': gain}
        cue.update(extra)
        cues.append(cue)
        print('%5d  %-6s %-13s %s %6.1f  own %6.1f  gain %6.1f  %s' % (frame, kind, name, spec, target, own, gain, why))
    block = {
        'voice': VOICE,
        'bed': False,
        'seed': SEED,
        'sounds': sounds,
        'cues': cues,
        'target': -16,
        'tolerance': 1,
        'truePeak': -1,
        'limit': True,
    }
    with open(args.out, 'w') as f:
        json.dump(block, f, indent=2)
        f.write('\n')
    effects = [c for c in CUES if c[2] != 'loop']
    print('%s: %d cues (%d effects + the loop), %d sound records' % (args.out, len(cues), len(effects), len(sounds)))


if __name__ == '__main__':
    main()
