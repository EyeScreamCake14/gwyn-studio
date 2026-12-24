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
    # Every frame below is the frame where the cause shows in the final picture (the shot groups' measured events).
    # 1 hook-portal
    (0, 'sound', 'rumble-near', ('pk', -12), {}, '1: the car is already coming out of the portal on frame 0'),
    (23, 'synth', 'impact', ('pk', -18), {'lowpass': 380}, '1: portal boom as the car tail clears the mouth'),
    (45, 'synth', 'swish', ('pk', -22), {}, '1: the swing past the car peaks (44-52)'),
    (51, 'synth', 'click', ('pk', -24), {}, '1: count, one finger on "third"'),
    (58, 'synth', 'click', ('pk', -23), {}, '1: count, two on "floor?"'),
    (65, 'synth', 'click', ('pk', -21), {}, '1: count, three'),
    (89, 'synth', 'impact', ('pk', -20), {'lowpass': 700}, '1-2: date card lands'),
    # 2 hook-locator
    (94, 'synth', 'pop', ('pk', -27), {}, '2: locator inset pops in'),
    (110, 'sound', 'girder', ('pk', -15), {}, '2: the next car rolls onto the long span overhead'),
    # 3 stairs-hint
    (185, 'synth', 'pop', ('pk', -19), {}, '3: thought bubble pops in on "stairs"'),
    (193, 'synth', 'clack', ('pk', -27), {}, '3: the little car lands on step 1'),
    (199, 'synth', 'clack', ('pk', -27), {}, '3: step 2'),
    (205, 'synth', 'clack', ('pk', -27), {}, '3: step 3'),
    (211, 'synth', 'clack', ('pk', -26), {}, '3: top step'),
    (214, 'synth', 'pop', ('pk', -18), {}, '3: bubble bursts on "Hint"'),
    (243, 'synth', 'rub', ('pk', -22), {}, '3: downhill shoe skids on "ground"'),
    (251, 'synth', 'swish', ('pk', -24), {}, '3: fast crane up out of the street'),
    # 4 map
    (296, 'synth', 'impact', ('pk', -20), {'lowpass': 700}, '4: Omotesando pin lands'),
    (351, 'synth', 'impact', ('pk', -20), {'lowpass': 700}, '4: Shibuya pin lands'),
    (354, 'synth', 'pencil', ('pk', -22), {}, '4: the line draws'),
    (424, 'sound', 'trickle', ('pk', -22), {}, '4: the rivers draw in at the frame edges on "rivers"'),
    (438, 'synth', 'swish', ('pk', -25), {}, '4: he slides down the line'),
    (448, 'synth', 'bounce', ('pk', -22), {}, '4: he stops dead against the Shibuya pin, which squashes'),
    (457, 'synth', 'clap', ('pk', -25), {}, '4: both palms land on "Now"'),
    (470, 'synth', 'strain', ('pk', -26), {}, '4: the board creaks as it tips'),
    (481, 'synth', 'pop', ('pk', -23), {}, '4: thrown back by the tipping board, he vanishes in a puff on "side."'),
    (498, 'synth', 'impact', ('pk', -21), {'lowpass': 450}, '4: the board settles edge-on'),
    # 5 section-wide
    (505, 'synth', 'wind', ('pk', -28), {}, '5: the ground rises out of the datum'),
    (530, 'synth', 'pop', ('pk', -22), {}, '5: the onlooker pops onto the plateau'),
    (545, 'sound', 'zip', ('pk', -19), {}, '5: tape A leaves the dot (hand lifts 544, tape shows 546)'),
    (556, 'synth', 'clack', ('pk', -19), {}, '5: tape A bob hits the datum'),
    (579, 'synth', 'swish', ('pk', -25), {}, '5: he dashes west'),
    (632, 'sound', 'zip', ('pk', -20), {}, '5: tape B released (first tip 633)'),
    (634, 'synth', 'step', ('pk', -24), {}, '5: he stops dead at the plateau edge'),
    (639, 'synth', 'clack', ('pk', -19), {}, '5: tape B home on "14.7"'),
    (684, 'synth', 'pop', ('pk', -23), {}, '5: he vanishes in a puff'),
    # 6 section-run
    (698, 'synth', 'pop', ('pk', -22), {}, '6: he pops in near Omotesando'),
    (723, 'synth', 'pencil', ('pk', -26), {}, '6: the schematic track draws'),
    (727, 'synth', 'swish', ('pk', -26), {}, '6: the ground cuts away to the tunnel'),
    (748, 'synth', 'click', ('pk', -26), {}, '6: the 8 m bracket snaps on'),
    (766, 'synth', 'impact', ('pk', -17), {'lowpass': 500}, '6: he stamps on "down"'),
    (768, 'sound', 'clink', ('pk', -26), {}, '6: the car rocks'),
    (787, 'sound', 'rumble', ('pk', -24), {}, '6: the car starts rolling west on "Head"'),
    (868, 'synth', 'swish', ('pk', -25), {}, '6: he hops off the portal road deck'),
    (878, 'synth', 'step', ('pk', -22), {}, '6: lands on the slope'),
    (879, 'sound', 'scrape', ('pk', -24), {}, '6-7: heel skid down the slope (to 903)'),
    # 7 section-portal
    (895, 'synth', 'steam', ('pk', -21), {}, '7: puff as the car pops out on "pops"'),
    (900, 'synth', 'clack', ('pk', -22), {}, '7: rail clack in the open air'),
    (908, 'sound', 'rumble', ('pk', -25), {}, '7: the car passes over the onlooker'),
    (918, 'synth', 'bounce', ('pk', -24), {}, '7: double take, hop and hat lift'),
    # 8 viaduct-cross
    (950, 'sound', 'rumble-near', ('pk', -14), {}, '8: the car approaches overhead on the girders'),
    (965, 'sound', 'girder', ('pk', -15), {}, '8: girder boom as the car front passes over the ducking onlooker'),
    (981, 'sound', 'trambell', ('pk', -21), {}, '8: tram turns into Meiji-dori below'),
    (1010, 'sound', 'horn', ('pk', -24), {}, '8: period train runs out from under the JR deck on "Yamanote"'),
    # 9 third-floor
    (1054, 'synth', 'click', ('pk', -25), {}, '9: count, one'),
    (1059, 'synth', 'click', ('pk', -24), {}, '9: count, two'),
    (1063, 'synth', 'click', ('pk', -22), {}, '9: count, three'),
    (1064, 'sound', 'squeal', ('pk', -19), {}, '9: the car stops with its front inside on "floor."'),
    # 10 building
    (1096, 'sound', 'scrape', ('pk', -20), {}, '10: the south wall slides off'),
    (1150, 'sound', 'trambell', ('pk', -21), {}, '10: 1F tram slides out on "trams"'),
    (1186, 'sound', 'rumble', ('pk', -24), {}, '10: Tamagawa car enters frame on 2F'),
    (1225, 'sound', 'rumble-near', ('pk', -21), {}, '10: the subway car enters 3F'),
    (1256, 'sound', 'squeal', ('pk', -23), {}, '10: the subway car halts on 3F'),
    # 11 platform-years
    (1278, 'sound', 'squeal', ('pk', -21), {}, '11: the car halts at the old platform'),
    # 12 west-building
    (1302, 'synth', 'wind', ('pk', -27), {}, '12: the West Building starts to grow'),
    # 13 platform-last
    (1341, 'sound', 'rumble', ('pk', -22), {}, '13: the 1000 series pulls out east'),
    (1342, 'synth', 'impact', ('pk', -19), {'lowpass': 600}, '13: the counter lands on 2019'),
    (1381, 'synth', 'click', ('pk', -21), {}, '13: lights off, far west bank'),
    (1385, 'synth', 'click', ('pk', -21), {}, '13: bank 2 off'),
    (1389, 'synth', 'click', ('pk', -21), {}, '13: bank 3 off'),
    (1393, 'synth', 'impact', ('pk', -23), {'lowpass': 300}, '13: the last banks off together'),
    # 14 station-map
    (1433, 'synth', 'pencil', ('pk', -24), {}, '14: the 130 m bracket draws'),
    (1463, 'synth', 'pop', ('pk', -26), {}, '14: corner tag on, the old-station dot lifts'),
    (1466, 'synth', 'swish', ('pk', -25), {}, '14: the dot slides east'),
    (1496, 'synth', 'impact', ('pk', -21), {'lowpass': 700}, '14: the dot lands on Meiji-dori'),
    # 16 platform-air
    (1528, 'sound', 'rumble', ('pk', -24), {}, '16: the 1000 series tail glides in at the left'),
    (1540, 'sound', 'hiss', ('pk', -24), {}, '16: air brakes as the train comes to rest'),
    (1540, 'sound', 'doorslide', ('pk', -23), {}, '16: doors open'),
    (1542, 'synth', 'swish', ('pk', -25), {}, '16: the camera turns and cranes up over the end railing'),
    # 17 moved
    (1567, 'synth', 'ping', ('pk', -27), {}, '17: the old station outline flickers in at the cut'),
    (1584, 'synth', 'rub', ('pk', -26), {}, '17: shrug'),
    # 18 valley-end
    (1606, 'synth', 'pencil', ('pk', -27), {}, '18: the chalk line climbs the hillside (first dot 1606)'),
]
# Flip-counter ticks while the years roll (from 1271, the counter's first flap, to the clunk at 1342).
CUES += [(f, 'synth', 'click', ('pk', -31), {}, '11-13: flip tick') for f in range(1271, 1340, 4)]
# Rail-joint clacks while the section car rolls (787-891).
CUES += [(f, 'synth', 'clack', ('pk', -28), {}, '6: joint clack as the car rolls') for f in range(793, 885, 13)]
# Ribs pop up west to east on the new station roof (1503-1521), one sound per pair.
CUES += [(f, 'synth', 'pop', ('pk', -30), {}, '15: ribs pop up') for f in range(1503, 1522, 2)]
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
