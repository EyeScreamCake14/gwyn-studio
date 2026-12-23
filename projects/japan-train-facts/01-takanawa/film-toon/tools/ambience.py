#!/usr/bin/env python3
"""Two original ambience beds for the cartoon remake, each the full film length with its envelope baked in.

amb-sea.wav   1872: a calm bay washing against stone (band-limited noise with slow, overlapping swells and a
              faint hiss of small waves). Full from frame 0, it thins out while the map fills the bay with land
              (map-reclaim, 'reclaimed' 1199 to 'buried' 1282) and is gone by the dig (1304).
amb-city.wav  today: a far city hum (low traffic rumble, a faint mid-band wash). In with the dig's dissolve
              (1300-1314), out for the silent beat in the dry gap (down from 1716, silent 1727-1740, the plan's
              near-silence), back on 'Japan's' (1740) to the end.

Their job is the floor between phrases (the reference sits about 12.5 dB under the voice mean; plan 12-14 dB);
the music stays 18 LU under the voice. Deterministic: seeded counter-based noise, so reruns write the same bytes.
Run from the project root: python3 tools/ambience.py
"""
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sndlib import RATE, PER_FRAME, TAU, noise, fft_filter, band, seed_of, write_wav, normalize_peak  # noqa: E402

FRAMES = 2020
N = FRAMES * PER_FRAME
OUT = 'assets/sound'


def frames_env(points):
    """Piecewise smooth (smootherstep) envelope through (frame, gain) points, one value per sample."""
    f = np.arange(N) / PER_FRAME
    env = np.zeros(N)
    pts = sorted(points)
    env[f < pts[0][0]] = pts[0][1]
    for (f0, g0), (f1, g1) in zip(pts[:-1], pts[1:]):
        m = (f >= f0) & (f < f1)
        u = (f[m] - f0) / max(f1 - f0, 1e-9)
        u = u * u * u * (u * (6 * u - 15) + 10)
        env[m] = g0 + (g1 - g0) * u
    env[f >= pts[-1][0]] = pts[-1][1]
    return env


def swell(n, seed, period, depth, phase=0.0):
    """Slow amplitude swell in [1 - depth, 1]: two incommensurate sines, so it never repeats audibly."""
    t = np.arange(n) / RATE
    a = 0.5 + 0.5 * np.sin(TAU * t / period + phase)
    b = 0.5 + 0.5 * np.sin(TAU * t / (period * 1.618) + phase * 2.3 + 1.1)
    return 1 - depth * (0.6 * a + 0.4 * b)


def stereo(left, right):
    return np.stack([left, right], axis=1)


def sea():
    s = seed_of('amb-sea')
    ch = []
    for k in range(2):
        wash = fft_filter(noise(N, s + k), band(120, 1400, 2)) * swell(N, s, 5.3, 0.25, phase=1.7 * k)
        hiss = fft_filter(noise(N, s + 10 + k), band(2500, 7000, 2)) * swell(N, s + 3, 3.1, 0.4, phase=0.9 + k)
        low = fft_filter(noise(N, s + 20 + k), band(50, 220, 2)) * swell(N, s + 5, 7.7, 0.2, phase=2.2 * k)
        ch.append(0.8 * wash + 0.12 * hiss + 0.5 * low)
    x = stereo(*ch)
    env = frames_env([(0, 1.0), (1199, 1.0), (1282, 0.4), (1306, 0.0)])
    return x * env[:, None]


def city():
    s = seed_of('amb-city')
    ch = []
    for k in range(2):
        rumble = fft_filter(noise(N, s + k), band(35, 260, 2)) * swell(N, s, 9.1, 0.2, phase=1.3 * k)
        wash = fft_filter(noise(N, s + 10 + k), band(300, 2200, 2)) * swell(N, s + 4, 6.2, 0.2, phase=0.7 + k)
        ch.append(0.9 * rumble + 0.35 * wash)
    x = stereo(*ch)
    env = frames_env([(0, 0.0), (1300, 0.0), (1314, 1.0), (1716, 1.0), (1727, 0.0), (1740, 0.0), (1746, 1.0)])
    return x * env[:, None]


def main():
    os.makedirs(OUT, exist_ok=True)
    for name, fn in (('amb-sea', sea), ('amb-city', city)):
        x = normalize_peak(fn(), -6.0)
        h = write_wav(os.path.join(OUT, name + '.wav'), x, seed_of(name + ':dither'))
        print(name, len(x), 'samples', h)


if __name__ == '__main__':
    main()
