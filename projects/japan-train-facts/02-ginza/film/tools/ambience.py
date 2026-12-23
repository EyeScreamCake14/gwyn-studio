#!/usr/bin/env python3
"""Three original ambience beds for story 2, each the full film length with its envelope baked in.

amb-street.wav    1938 street wash: hook to the stairs gag (0-264) and the viaduct to the building (950-1263).
amb-platform.wav  station deck room tone: the old platform (1263-1301, 1341-1410) and the new one (1526-1566).
amb-city.wav      today: in with the new station (1499), under the platform, out for the silent beat (1586-1599),
                  back on 'valley' (1599) to the end.

Their job is the floor between phrases (the reference sits about 12.5 dB under the voice mean; plan 12-14 dB);
the music stays 18 LU under the voice. Deterministic: seeded counter-based noise, so reruns write the same bytes.
Run from the project root: python3 tools/ambience.py
"""
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sndlib import RATE, PER_FRAME, TAU, noise, fft_filter, band, seed_of, write_wav, normalize_peak  # noqa: E402

FRAMES = 1634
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


def street():
    """1938 street: a soft mid-band wash of a busy town (no voices), a faint low rumble and a light hiss."""
    s = seed_of('amb-street')
    ch = []
    for k in range(2):
        wash = fft_filter(noise(N, s + k), band(250, 1800, 2)) * swell(N, s, 4.7, 0.25, phase=1.1 * k)
        low = fft_filter(noise(N, s + 10 + k), band(40, 200, 2)) * swell(N, s + 3, 8.3, 0.2, phase=0.6 + k)
        air = fft_filter(noise(N, s + 20 + k), band(2500, 6000, 2)) * swell(N, s + 5, 3.3, 0.3, phase=2.0 * k)
        ch.append(0.8 * wash + 0.45 * low + 0.08 * air)
    x = stereo(*ch)
    # 1938 exteriors: hook to the stairs gag (0-264), the viaduct to the building cutaway (950-1263)
    env = frames_env([(0, 1.0), (258, 1.0), (268, 0.0), (944, 0.0), (954, 1.0), (1258, 1.0), (1268, 0.0)])
    return x * env[:, None]


def platform():
    """A covered station deck: a roomy low tone with a faint hum and a reflective mid wash."""
    s = seed_of('amb-platform')
    ch = []
    for k in range(2):
        room = fft_filter(noise(N, s + k), band(80, 700, 2)) * swell(N, s, 6.1, 0.15, phase=0.8 * k)
        hum = 0.02 * np.sin(TAU * 100 * np.arange(N) / RATE + k)
        mid = fft_filter(noise(N, s + 10 + k), band(900, 3000, 2)) * swell(N, s + 4, 3.9, 0.3, phase=1.4 + k)
        ch.append(0.9 * room + hum + 0.15 * mid)
    x = stereo(*ch)
    # old platform (1263-1301, 1341-1410) and the new platform (1526-1566)
    env = frames_env([(0, 0.0), (1258, 0.0), (1268, 1.0), (1296, 1.0), (1306, 0.0), (1336, 0.0), (1346, 1.0),
                      (1404, 1.0), (1414, 0.0), (1520, 0.0), (1530, 0.8), (1562, 0.8), (1570, 0.0)])
    return x * env[:, None]


def city():
    """Today: a city hum (low traffic rumble, a mid-band wash), in with the new station; out for the silent
    beat under the music's thinning (1586-1599), back on 'valley'."""
    s = seed_of('amb-city')
    ch = []
    for k in range(2):
        rumble = fft_filter(noise(N, s + k), band(35, 260, 2)) * swell(N, s, 9.1, 0.2, phase=1.3 * k)
        wash = fft_filter(noise(N, s + 10 + k), band(300, 2200, 2)) * swell(N, s + 4, 6.2, 0.2, phase=0.7 + k)
        ch.append(0.9 * rumble + 0.35 * wash)
    x = stereo(*ch)
    env = frames_env([(0, 0.0), (1494, 0.0), (1504, 1.0), (1522, 1.0), (1530, 0.5), (1580, 0.5), (1586, 0.0),
                      (1597, 0.0), (1601, 1.0)])
    return x * env[:, None]


def main():
    os.makedirs(OUT, exist_ok=True)
    for name, fn in (('amb-street', street), ('amb-platform', platform), ('amb-city', city)):
        x = normalize_peak(fn(), -6.0)
        h = write_wav(os.path.join(OUT, name + '.wav'), x, seed_of(name + ':dither'))
        print(name, len(x), 'samples', h)


if __name__ == '__main__':
    main()
