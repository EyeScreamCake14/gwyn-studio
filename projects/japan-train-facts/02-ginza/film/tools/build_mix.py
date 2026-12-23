#!/usr/bin/env python3
"""Write story 2's mix block (mix.next.json) from the cue sheet below (plan section 6).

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

VOICE = {'file': 'input/narration.mp3', 'at': 0}
SEED = 1988077497  # seedOf('The Subway on the Third Floor'), pinned so a title edit cannot change the synth noise
LICENCE = 'original (this project)'
SOUND_DIR = 'assets/sound'
MUSIC_UNDER = 18  # LU under the voice (the voice is brought to the target, -16 LUFS)
AMB = {'amb-street': -27.0, 'amb-platform': -28.0, 'amb-city': -27.0}  # each bed's own integrated level

SOURCES = {
    'loop': 'tools/loop.py: Karplus-Strong pluck over a soft pad, G major, 105.753 BPM, 6 cycles of 4 bars, '
            'melody rests 1263-1405, thinning 1552-1599 baked in',
    'rumble': 'tools/sfx.py rumble(): a far electric train passing (4.5 s)',
    'rumble-near': 'tools/sfx.py rumble_near(): a 1938 subway car close by on ballast and girders (3.2 s)',
    'girder': 'tools/sfx.py girder(): a train crossing a steel plate girder overhead (hollow boom)',
    'zip': 'tools/sfx.py zip_tape(): a tape measure paying out',
    'squeal': 'tools/sfx.py squeal(): a wheel brake squeal as a car stops (sync at the stop)',
    'trambell': 'tools/sfx.py trambell(): a tram foot gong, two strokes',
    'doorslide': 'tools/sfx.py doorslide(): a modern train door opening',
    'hiss': 'tools/sfx.py hiss(): air brakes releasing',
    'trickle': 'tools/sfx.py trickle(): water threading down a valley line',
    'scrape': 'tools/sfx.py scrape(): a heavy wall panel sliding aside',
    'horn': 'tools/sfx.py horn(): a short, low, far train horn',
    'clink': 'tools/sfx.py clink(): a small hard click',
    'amb-street': 'tools/ambience.py street(): a 1938 street wash, envelope baked in',
    'amb-platform': 'tools/ambience.py platform(): a covered station deck room tone, envelope baked in',
    'amb-city': 'tools/ambience.py city(): a present-day city hum, envelope baked in',
}

# (frame, kind, name, (spec, level), extra, visible cause) -- plan section 6, word frames from the take.
# Provisional until the shots are animated: every cue is re-checked against its visible contact frame.
CUES = [
    (0, 'sound', 'loop', ('lu', -16 - MUSIC_UNDER), {}, 'the music loop, bar 1 at frame 0, no ducking'),
    # 1 hook-portal
    (0, 'sound', 'rumble-near', ('pk', -12), {}, '1: the car bursts out of the portal on frame 0'),
    (1, 'synth', 'impact', ('pk', -17), {'lowpass': 380}, '1: portal boom as the car clears the mouth'),
    (30, 'sound', 'girder', ('pk', -14), {}, '1: the car crosses the girder over the onlooker'),
    (54, 'synth', 'click', ('pk', -24), {}, '1: count, floor 1'),
    (60, 'synth', 'click', ('pk', -23), {}, '1: count, floor 2'),
    (66, 'synth', 'click', ('pk', -21), {}, '1: count, floor 3'),
    # 2 hook-locator
    (92, 'sound', 'girder', ('pk', -19), {}, '2: girder boom, the car overhead'),
    (91, 'synth', 'impact', ('pk', -20), {'lowpass': 700}, '2: date card stamps in on "Shibuya"'),
    # 3 stairs-hint
    (186, 'synth', 'pop', ('pk', -19), {}, '3: thought bubble pops in on "stairs"'),
    (193, 'synth', 'clack', ('pk', -27), {}, '3: the little car hops a step'),
    (199, 'synth', 'clack', ('pk', -27), {}, '3: hop'),
    (205, 'synth', 'clack', ('pk', -27), {}, '3: hop'),
    (211, 'synth', 'clack', ('pk', -26), {}, '3: hop, top step'),
    (215, 'synth', 'pop', ('pk', -18), {}, '3: bubble bursts on "Hint"'),
    (244, 'synth', 'rub', ('pk', -22), {}, '3: shoe skids on the slope on "ground"'),
    (252, 'synth', 'swish', ('pk', -25), {}, '3: fast crane up'),
    # 4 map
    (297, 'synth', 'impact', ('pk', -20), {'lowpass': 700}, '4: Omotesando pin'),
    (353, 'synth', 'impact', ('pk', -20), {'lowpass': 700}, '4: Shibuya pin'),
    (358, 'synth', 'pencil', ('pk', -22), {'sync': 0}, '4: the line draws'),
    (425, 'sound', 'trickle', ('pk', -22), {}, '4: rivers trickle in on "rivers"'),
    (440, 'synth', 'swish', ('pk', -26), {}, '4: he slides down to the Shibuya pin'),
    (452, 'synth', 'step', ('pk', -22), {}, '4: lands at the pin'),
    (458, 'synth', 'rub', ('pk', -24), {}, '4: paper creak as he pushes on "tip"'),
    (496, 'synth', 'impact', ('pk', -19), {'lowpass': 450}, '4: the map thumps edge-on'),
    # 5 section-wide
    (544, 'sound', 'zip', ('pk', -19), {}, '5: tape drops on "32.3"'),
    (562, 'synth', 'clack', ('pk', -19), {}, '5: tape weight hits the datum'),
    (639, 'sound', 'zip', ('pk', -20), {}, '5: second tape on "14.7"'),
    (652, 'synth', 'clack', ('pk', -19), {}, '5: second tape home'),
    # 6 section-run
    (766, 'synth', 'impact', ('pk', -17), {'lowpass': 500}, '6: he stamps on "down"'),
    (850, 'sound', 'scrape', ('pk', -24), {}, '6: heels skid down the slope'),
    # 7 section-portal
    (895, 'synth', 'steam', ('pk', -21), {}, '7: puff of air as the car pops out'),
    (899, 'synth', 'clack', ('pk', -22), {}, '7: rail clack'),
    # 8 viaduct-cross
    (950, 'sound', 'rumble-near', ('pk', -13), {}, '8: the car rumbles along the girders'),
    (966, 'sound', 'girder', ('pk', -15), {}, '8: girder boom overhead'),
    (983, 'sound', 'trambell', ('pk', -21), {}, '8: tram below on "Meiji-dori"'),
    (1010, 'sound', 'horn', ('pk', -24), {}, '8: period train passes under on "Yamanote"'),
    # 9 third-floor
    (1065, 'sound', 'squeal', ('pk', -19), {}, '9: brake squeal as the car stops on "floor."'),
    (1058, 'synth', 'click', ('pk', -25), {}, '9: count 1'),
    (1062, 'synth', 'click', ('pk', -24), {}, '9: count 2'),
    (1066, 'synth', 'click', ('pk', -22), {}, '9: count 3'),
    # 10 building
    (1097, 'sound', 'scrape', ('pk', -20), {}, '10: the front wall slides off'),
    (1150, 'sound', 'trambell', ('pk', -21), {}, '10: 1F tram slides in on "trams"'),
    (1180, 'sound', 'rumble', ('pk', -24), {}, '10: 2F line on "another line"'),
    (1227, 'sound', 'rumble-near', ('pk', -20), {}, '10: 3F subway car on "subway"'),
    # 11 platform-years
    (1279, 'sound', 'squeal', ('pk', -21), {}, '11: the car pulls in and stops'),
    # 13 platform-last
    (1343, 'synth', 'impact', ('pk', -19), {'lowpass': 600}, '13: counter lands with a clunk on "December"'),
    (1362, 'sound', 'rumble', ('pk', -22), {}, '13: the last train pulls out'),
    (1386, 'synth', 'click', ('pk', -21), {}, '13: lights off, bank 1'),
    (1394, 'synth', 'click', ('pk', -21), {}, '13: lights off, bank 2'),
    (1402, 'synth', 'click', ('pk', -21), {}, '13: lights off, bank 3'),
    # 14 station-map
    (1465, 'synth', 'swish', ('pk', -25), {}, '14: the dot slides east on "east"'),
    (1498, 'synth', 'impact', ('pk', -21), {'lowpass': 700}, '14: the dot lands over Meiji-dori'),
    # 16 platform-air
    (1534, 'sound', 'rumble', ('pk', -24), {}, '16: the 1000 series glides in'),
    (1544, 'sound', 'hiss', ('pk', -24), {}, '16: air brakes on "air"'),
    (1550, 'sound', 'doorslide', ('pk', -23), {}, '16: doors open'),
    # 17 moved
    (1572, 'synth', 'ping', ('pk', -27), {}, '17: the old station outline flickers in'),
    (1584, 'synth', 'rub', ('pk', -24), {}, '17: shrug'),
]
# Flip-counter ticks while the years roll (1938 -> 2019 between 1285 and 1340).
CUES += [(f, 'synth', 'click', ('pk', -31), {}, '11-12: flip tick') for f in range(1287, 1340, 4)]
# Joint clicks while the section car rolls (787-880).
CUES += [(f, 'synth', 'clack', ('pk', -28), {}, '6: joint click as the car rolls') for f in range(790, 881, 13)]
# Ribs pop up one by one on the new station roof (1502-1520).
CUES += [(f, 'synth', 'pop', ('pk', -29), {}, '15: a rib pops up') for f in range(1502, 1521, 3)]
# Ambience beds (tools/ambience.py), full length with their envelopes baked in: they set the floor in pauses.
CUES += [(0, 'sound', k, ('lu', v), {}, 'ambience bed: ' + SOURCES[k].split(': ', 1)[1]) for k, v in AMB.items()]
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
    # the hit points: the girder boom blooms 20 ms in, the squeal is synced to the stop
    if 'girder' in sounds:
        sounds['girder']['sync'] = 0.02
    if 'squeal' in sounds:
        sounds['squeal']['sync'] = 0.8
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
