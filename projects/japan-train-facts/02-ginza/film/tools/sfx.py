#!/usr/bin/env python3
"""Story 2's physical sound effects, synthesised by code (NumPy only), for sounds the built-in mix.mjs
synths lack. Deterministic: every random value comes from a seeded counter hash (tools/sndlib.py).

Models: water sounds are built from Minnaert bubbles (damped sines whose pitch rises as they close) plus
filtered noise; knocks and clinks are modal (a few inharmonic damped modes struck by a short click); wings
are soft band-limited noise flaps; the train is low noise bands with a slow pass envelope and a slight
Doppler glide; the far horn is a steady reed dyad (no vibrato, no formants: not voice-like) heard through
distance (low-pass and a diffuse echo).

Writes assets/sound/<name>.wav (48 kHz, 16-bit mono, peak -3 dBFS) and prints name, length, sync point
(the hit, in seconds, for mix.sounds) and sha256.  Run from the project root: python3 tools/sfx.py [--dir D]
"""
import argparse
import json
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sndlib import RATE, TAU, band, fade_edges, fft_filter, noise, normalize_peak, rand, seed_of, write_wav  # noqa: E402


def silence(seconds):
    return np.zeros(int(round(seconds * RATE)))


def t_of(n):
    return np.arange(n) / RATE


def add(buf, at, x):
    i = int(round(at * RATE))
    j = min(len(buf), i + len(x))
    if j > i:
        buf[i:j] += x[:j - i]


def bubble(f0, length=None, rise=0.1, amp=1.0, damp=1.0):
    """A Minnaert bubble: damped sine, damping d = 0.043 f0 + 0.0014 f0^1.5 (1/s, times `damp`), pitch
    rising by f0 (1 + rise d t) as the bubble closes (van den Doel's model)."""
    d = (0.043 * f0 + 0.0014 * f0 ** 1.5) * damp
    if length is None:
        length = min(0.5, 7.0 / d)
    t = t_of(int(length * RATE))
    f = f0 * (1 + rise * d * t)
    ph = TAU * np.cumsum(f) / RATE
    a = int(0.0006 * RATE) + 1
    env = np.exp(-d * t)
    env[:a] *= np.linspace(0, 1, a)
    return amp * np.sin(ph) * env


def bubbles(buf, seed, count, t0, t1, f_lo, f_hi, amp, density_decay=None, rise=0.1):
    """Scatter `count` bubbles between t0 and t1 s, log-uniform in pitch; smaller ones are quieter."""
    for k in range(count):
        u = rand(seed, 3 * k)
        if density_decay:
            u = -np.log(1 - u * (1 - np.exp(-(t1 - t0) / density_decay))) * density_decay / (t1 - t0)
        at = t0 + u * (t1 - t0)
        f0 = f_lo * (f_hi / f_lo) ** rand(seed, 3 * k + 1)
        a = amp * (0.35 + 0.65 * rand(seed, 3 * k + 2)) * (f_lo / f0) ** 0.35
        add(buf, at, bubble(f0, rise=rise, amp=a))


def shaped_noise(n, seed, lo, hi, order=2):
    return fft_filter(noise(n, seed), band(lo, hi, order))


def env_ar(n, attack, decay, hold=0.0):
    t = t_of(n)
    a = np.clip(t / max(attack, 1e-5), 0, 1)
    return a * np.exp(-np.maximum(0, t - attack - hold) / decay)


def modal(modes, n, click_seed, click_amp=0.4, click_ms=1.5, hi=9000):
    """Struck object: sum of damped modes (Hz, decay s, amplitude) plus a short filtered click."""
    t = t_of(n)
    x = np.zeros(n)
    for f, dec, a in modes:
        x += a * np.sin(TAU * f * t) * np.exp(-t / dec)
    c = int(click_ms / 1000 * RATE)
    clk = noise(c, click_seed) * np.linspace(1, 0, c) ** 2
    x[:c] += click_amp * clk
    a = int(0.0004 * RATE) + 1
    x[:a] *= np.linspace(0, 1, a)
    return fft_filter(x, band(30, hi, 2))


# ------------------------------------------------------------------ the effects
def splash():
    """A wave slapping the foot of a stone abutment: the slap, a thump of water mass, the crash of the
    breaking crest, then spray, droplets and trapped-air bubbles draining off."""
    n = int(1.25 * RATE)
    s = seed_of('splash')
    x = np.zeros(n)
    t = t_of(n)
    # slap: broadband burst, 2 ms attack, fast decay
    x += 0.9 * shaped_noise(n, s, 250, 6500) * env_ar(n, 0.002, 0.035)
    # water mass on stone: a short low thump
    x += 0.55 * np.sin(TAU * (78 * t - 30 * t * t)) * env_ar(n, 0.003, 0.05)
    # crest crash: denser, darker, a little longer
    x += 0.5 * shaped_noise(n, s + 1, 350, 4200) * env_ar(n, 0.012, 0.13)
    # wash running back: low noise with a slow swell
    x += 0.22 * shaped_noise(n, s + 2, 150, 1300) * env_ar(n, 0.09, 0.35)
    # spray hiss
    x += 0.12 * shaped_noise(n, s + 3, 2500, 9000) * env_ar(n, 0.02, 0.22)
    # trapped air and droplets
    b = np.zeros(n)
    bubbles(b, s + 4, 14, 0.01, 0.3, 380, 1100, 0.32, rise=0.12)
    bubbles(b, s + 5, 46, 0.05, 1.0, 900, 3800, 0.16, density_decay=0.25, rise=0.1)
    x += b
    return x, 0.0


def lap():
    """A small water lap against stone: a soft slosh swelling in and a few medium bubbles."""
    n = int(0.75 * RATE)
    s = seed_of('lap')
    x = np.zeros(n)
    x += 0.5 * shaped_noise(n, s, 140, 1100) * env_ar(n, 0.07, 0.16)
    x += 0.12 * shaped_noise(n, s + 1, 1200, 4000) * env_ar(n, 0.06, 0.1)
    b = np.zeros(n)
    add(b, 0.065, bubble(300, rise=0.08, amp=0.3, damp=1.8))
    bubbles(b, s + 2, 7, 0.06, 0.32, 450, 1100, 0.3, rise=0.1)
    bubbles(b, s + 3, 9, 0.1, 0.55, 1000, 2400, 0.12, density_decay=0.15)
    x += b
    return x, 0.065


def woodknock():
    """A wooden hull or oar knocking stone or a gunwale: a dull, short, hollow 'tok'."""
    n = int(0.35 * RATE)
    s = seed_of('woodknock')
    x = modal([(132, 0.075, 1.0), (298, 0.05, 0.55), (517, 0.032, 0.42), (843, 0.02, 0.26),
               (1312, 0.012, 0.16), (2050, 0.007, 0.08)], n, s, click_amp=0.6, hi=6000)
    # the hull's low body
    t = t_of(n)
    x += 0.35 * np.sin(TAU * 74 * t) * env_ar(n, 0.002, 0.06)
    return x, 0.0


def hollowknock():
    """A boat pole striking a wooden pier under the deck: a hollow knock with a short under-deck echo."""
    n = int(0.6 * RATE)
    s = seed_of('hollowknock')
    d = modal([(188, 0.16, 1.0), (452, 0.085, 0.6), (771, 0.05, 0.38), (1236, 0.03, 0.22),
               (1890, 0.016, 0.1)], n, s, click_amp=0.5, hi=5000)
    x = d.copy()
    # reflections off the deck and the far pier, darker each time
    for delay, g, hi in [(0.021, 0.42, 2500), (0.038, 0.3, 1800), (0.061, 0.18, 1300), (0.09, 0.1, 1000)]:
        e = fft_filter(d, band(80, hi, 2)) * g
        add(x, delay, e)
    return x, 0.0


def plunge():
    """An oar blade entering water: a quick entry hiss, a deep 'bloop' as the cavity closes, then swirl."""
    n = int(0.85 * RATE)
    s = seed_of('plunge')
    x = np.zeros(n)
    x += 0.35 * shaped_noise(n, s, 1800, 7000) * env_ar(n, 0.003, 0.018)
    x += 0.45 * shaped_noise(n, s + 1, 200, 1600) * env_ar(n, 0.01, 0.09)
    add(x, 0.018, bubble(190, length=0.22, rise=0.12, amp=0.75, damp=1.6))
    b = np.zeros(n)
    bubbles(b, s + 2, 10, 0.05, 0.45, 320, 1200, 0.32, rise=0.1)
    bubbles(b, s + 3, 18, 0.08, 0.75, 1100, 3000, 0.1, density_decay=0.2)
    x += b
    x += 0.15 * shaped_noise(n, s + 4, 150, 900) * env_ar(n, 0.08, 0.25)
    return x, 0.0


def wings():
    """A gull taking off: five soft wing flaps about 0.26 s apart, fading as it climbs away."""
    n = int(1.4 * RATE)
    s = seed_of('wings')
    x = np.zeros(n)
    times = [0.0, 0.27, 0.53, 0.78, 1.03]
    for k, at in enumerate(times):
        m = int(0.16 * RATE)
        g = (1.0 if k < 2 else 0.86 ** (k - 1)) * (0.92 + 0.16 * rand(s, k))
        # a flap: the down-stroke 'whup' (low) and the feather rush (mid), 14 ms attack
        low = shaped_noise(m, s + 10 + k, 90, 450) * env_ar(m, 0.012, 0.045)
        mid = shaped_noise(m, s + 30 + k, 380, 1800, order=3) * env_ar(m, 0.016, 0.035)
        # feather flutter: a fast, irregular amplitude ripple
        tt = t_of(m)
        flutter = 1 + 0.35 * np.sin(TAU * (62 + 9 * rand(s, 50 + k)) * tt)
        add(x, at, g * (0.9 * low + 0.45 * mid * flutter))
    return x, 0.0


def rumble(seconds=4.5, rise=1.25, fall=1.5, accents=(), seed_label='rumble'):
    """A far electric train passing behind buildings: low rumble, rolling roar, faint rail hiss and motor
    hum with a slight Doppler glide; optional wheel accents ('ta-tan') at the given times (s)."""
    n = int(seconds * RATE)
    s = seed_of(seed_label)
    t = t_of(n)
    # pass envelope: smooth rise, a broad plateau, a longer fall
    up = np.clip(t / rise, 0, 1)
    down = np.clip((seconds - t) / fall, 0, 1)
    env = (up * up * (3 - 2 * up)) * (down * down * (3 - 2 * down))
    x = np.zeros(n)
    # low rumble (brownish: 1/f below 140 Hz)
    w = noise(n, s)
    low = fft_filter(w, lambda f: band(25, 140, 2)(f) * np.minimum(1.0, 40.0 / np.maximum(f, 1.0)))
    x += 1.0 * low / (np.std(low) + 1e-12) * 0.3
    roar = shaped_noise(n, s + 1, 180, 900)
    x += 0.5 * roar / (np.std(roar) + 1e-12) * 0.3 * (0.85 + 0.15 * np.sin(TAU * 1.7 * t))
    hiss = shaped_noise(n, s + 2, 2000, 4200)
    x += 0.07 * hiss / (np.std(hiss) + 1e-12) * 0.3
    # motor hum with a Doppler glide (about 3 % down across the pass)
    glide = 1 + 0.015 * np.tanh((seconds * 0.45 - t) / 0.6)
    ph = TAU * np.cumsum(92 * glide) / RATE
    hum = 0.05 * np.sin(ph) + 0.03 * np.sin(2 * ph) + 0.015 * np.sin(3 * ph)
    x += hum
    x *= env
    for at in accents:
        for k, off in enumerate((0.0, 0.072)):
            m = int(0.12 * RATE)
            th = modal([(96, 0.03, 1.0), (233, 0.02, 0.5), (610, 0.01, 0.2)], m, s + 100 + int(at * 1000) + k,
                       click_amp=0.25, hi=2500)
            i = int(round((at + off) * RATE))
            add(x, at + off, 0.22 * th * env[min(i, n - 1)] * (1.0 if k == 0 else 0.8))
    # distance: soft top
    x = fft_filter(x, band(30, 2600, 2))
    return x, 0.0


def rumble_short():
    """A short pass behind the dry gap (about 1 s at its loudest, frames 1690-1720), with soft wheel
    accents, then a long, faint recession that carries the floor through the music's silent beat."""
    return rumble(seconds=2.6, rise=0.35, fall=1.9, accents=(0.36, 0.62), seed_label='rumble-short')


def horn():
    """A short, low, far train horn: a steady reed dyad (major third, no vibrato, no formant shaping) with a
    quick pressure onset and release, heard far away: low-passed and with a diffuse echo off buildings."""
    dur = 0.62
    n = int(1.9 * RATE)
    s = seed_of('horn')
    t = t_of(n)
    x = np.zeros(n)
    on = np.clip(t / 0.045, 0, 1)
    off = np.clip((dur - t) / 0.09, 0, 1)
    env = (on * on * (3 - 2 * on)) * off
    for f0, a in [(220.0 * 2 ** (1 / 12 * 1.0), 1.0), (220.0 * 2 ** (5 / 12), 0.8)]:
        # a small pitch dip only as the air is released (air horns sag as pressure drops)
        sag = 1 - 0.012 * np.clip((t - (dur - 0.09)) / 0.09, 0, 1)
        ph = TAU * np.cumsum(f0 * sag) / RATE
        tone = np.zeros(n)
        for k in range(1, 16):
            tone += np.sin(k * ph) / k ** 1.15
        x += a * tone * env
    # a little air noise on the onset
    x += 0.06 * shaped_noise(n, s, 600, 3000) * env_ar(n, 0.01, 0.06)
    # distance: low-pass, then a diffuse echo tail (seeded noise impulse response, 1.1 s)
    x = fft_filter(x, band(120, 1500, 2))
    m = int(1.1 * RATE)
    ir = noise(m, s + 1) * np.exp(-6.9 * t_of(m) / 1.1)
    ir = fft_filter(ir, band(150, 1200, 1))
    ir /= np.sqrt(np.sum(ir ** 2))
    wet = np.convolve(x, ir)[:n]
    pre = int(0.035 * RATE)
    y = 0.75 * x
    y[pre:] += 0.55 * wet[:n - pre] / (np.max(np.abs(wet)) + 1e-12) * np.max(np.abs(x))
    return y, 0.0


def clink():
    """A pebble hitting dressed stone: a hard, bright click with two small bounces."""
    n = int(0.32 * RATE)
    s = seed_of('clink')
    x = np.zeros(n)
    for k, (at, g, sh) in enumerate([(0.0, 1.0, 1.0), (0.083, 0.42, 1.04), (0.138, 0.19, 0.97), (0.171, 0.08, 1.02)]):
        m = int(0.06 * RATE)
        hit = modal([(2380 * sh, 0.012, 1.0), (3910 * sh, 0.008, 0.7), (5260 * sh, 0.006, 0.5),
                     (7150 * sh, 0.004, 0.3)], m, s + k, click_amp=0.8, click_ms=0.6, hi=12000)
        add(x, at, g * hit)
    return x, 0.0


def plink():
    """A drip falling into a puddle: a tiny tick, then the classic rising 'plink' bubble."""
    n = int(0.32 * RATE)
    s = seed_of('plink')
    x = np.zeros(n)
    c = int(0.0006 * RATE)
    x[:c] += 0.25 * noise(c, s)
    add(x, 0.002, bubble(1350, length=0.1, rise=0.3, amp=1.0))
    add(x, 0.105, bubble(2100, length=0.05, rise=0.25, amp=0.22))
    x = fft_filter(x, band(250, 11000, 2))
    return x, 0.002


# ---------------------------------------------------------------- story 2 (Ginza third floor)
def rumble_near():
    """A 1938 subway car close by on ballast and girders: a rolling roar with motor whine and two wheel
    accents, nearer and brighter than the far pass (3.2 s)."""
    x, _ = rumble(seconds=3.2, rise=0.25, fall=1.6, accents=(0.42, 0.95, 1.48), seed_label='rumble-near')
    n = len(x)
    t = t_of(n)
    whine = 0.035 * np.sin(TAU * np.cumsum(410 + 160 * np.clip(t / 1.2, 0, 1)) / RATE)
    up = np.clip(t / 0.25, 0, 1)
    down = np.clip((3.2 - t) / 1.6, 0, 1)
    x = x + whine * up * down
    return fft_filter(x, band(30, 5200, 2)), 0.0


def girder():
    """A train crossing a steel plate girder overhead: a low hollow boom (inharmonic deck modes) that blooms
    and rings for about 1.4 s under a brief roar."""
    n = int(1.6 * RATE)
    s = seed_of('girder')
    x = modal([(48, 0.55, 1.0), (71, 0.45, 0.8), (113, 0.3, 0.5), (167, 0.2, 0.3), (241, 0.12, 0.2)], n, s,
              click_amp=0.15, click_ms=4, hi=1800)
    roar = shaped_noise(n, s + 1, 60, 420) * env_ar(n, 0.05, 0.6)
    x = x + 0.35 * roar / (np.std(roar) + 1e-12) * np.std(x)
    return x, 0.02


def zip_tape():
    """A tape measure paying out fast: a ratchet of tiny ticks that slows as it runs, 0.55 s."""
    n = int(0.6 * RATE)
    s = seed_of('zip')
    x = np.zeros(n)
    tt, k = 0.0, 0
    while tt < 0.55:
        m = int(0.012 * RATE)
        tick = modal([(3100, 0.004, 1.0), (4700, 0.003, 0.6)], m, s + k, click_amp=0.6, click_ms=0.4, hi=9000)
        add(x, tt, (0.6 + 0.4 * rand(s, k)) * tick)
        tt += 0.011 + 0.03 * (tt / 0.55) ** 2
        k += 1
    whirr = shaped_noise(n, s + 999, 1500, 5000) * env_ar(n, 0.01, 0.4)
    return x + 0.25 * whirr / (np.std(whirr) + 1e-12) * np.std(x), 0.0


def squeal():
    """A steel wheel brake squeal as a car stops: a narrow, wavering tone near 2.3 kHz with a little grind,
    rising then dying, 0.9 s (sync at the stop, near the end)."""
    n = int(0.95 * RATE)
    s = seed_of('squeal')
    t = t_of(n)
    f = 2280 + 60 * np.sin(TAU * 5.3 * t) - 120 * (t / 0.95)
    ph = TAU * np.cumsum(f) / RATE
    env = np.sin(np.pi * np.clip(t / 0.95, 0, 1)) ** 1.5 * np.clip((0.95 - t) / 0.12, 0, 1)
    tone = 0.6 * np.sin(ph) + 0.18 * np.sin(2 * ph + 0.4)
    grind = shaped_noise(n, s, 900, 3500)
    x = env * (tone + 0.12 * grind / (np.std(grind) + 1e-12))
    return fft_filter(x, band(500, 7000, 2)), 0.8


def trambell():
    """A city tram's two-stroke foot gong: two quick, bright bell strikes, heard down the street."""
    n = int(1.3 * RATE)
    s = seed_of('trambell')
    x = np.zeros(n)
    for k, at in enumerate((0.0, 0.16)):
        m = int(1.1 * RATE)
        hit = modal([(1180, 0.5, 1.0), (2830, 0.25, 0.55), (3410, 0.18, 0.4), (4950, 0.1, 0.25)], m, s + k,
                    click_amp=0.4, click_ms=0.8, hi=9000)
        add(x, at, (1.0 if k == 0 else 0.8) * hit)
    return fft_filter(x, band(300, 7000, 2)), 0.0


def doorslide():
    """A modern train door opening: a short pneumatic chirp, a smooth roller slide, then a soft stop thud
    (1.1 s, sync at the start)."""
    n = int(1.15 * RATE)
    s = seed_of('doorslide')
    t = t_of(n)
    chirp = shaped_noise(n, s, 1800, 6000) * env_ar(n, 0.005, 0.12)
    roll = shaped_noise(n, s + 1, 150, 900) * np.clip((t - 0.08) / 0.1, 0, 1) * np.clip((0.82 - t) / 0.1, 0, 1)
    thud = np.zeros(n)
    m = int(0.25 * RATE)
    add(thud, 0.82, modal([(92, 0.08, 1.0), (180, 0.05, 0.5), (420, 0.03, 0.2)], m, s + 2, click_amp=0.2, hi=2000))
    x = 0.35 * chirp / (np.std(chirp) + 1e-12) + 0.5 * roll / (np.std(roll) + 1e-12) + 3.0 * thud / (np.max(np.abs(thud)) + 1e-12)
    return x, 0.0


def hiss():
    """Air brakes releasing under a train: a bright hiss that swells and falls away, 0.9 s."""
    n = int(0.9 * RATE)
    s = seed_of('hiss')
    t = t_of(n)
    x = shaped_noise(n, s, 2500, 9000) * np.clip(t / 0.04, 0, 1) * np.exp(-t / 0.35)
    return x, 0.0


def trickle():
    """Water threading down a valley line on the map: a run of small bubbles over a soft wash, 1.4 s."""
    n = int(1.5 * RATE)
    s = seed_of('trickle')
    x = np.zeros(n)
    bubbles(x, s, 26, 0.0, 1.3, 700, 1700, 0.35)
    wash = shaped_noise(n, s + 5, 400, 2500) * env_ar(n, 0.2, 0.9, hold=0.4)
    return x + 0.25 * wash / (np.std(wash) + 1e-12) * (np.std(x) + 1e-9), 0.0


def scrape():
    """A heavy wall panel sliding aside: gritty friction noise with a stick-slip flutter, 0.8 s."""
    n = int(0.85 * RATE)
    s = seed_of('scrape')
    t = t_of(n)
    grit = shaped_noise(n, s, 250, 2400)
    flutter = 0.7 + 0.3 * np.sign(np.sin(TAU * (19 + 6 * t) * t))
    env = np.clip(t / 0.06, 0, 1) * np.clip((0.85 - t) / 0.2, 0, 1)
    return grit * flutter * env, 0.0


EFFECTS = {
    'rumble': rumble,
    'rumble-near': rumble_near,
    'girder': girder,
    'zip': zip_tape,
    'squeal': squeal,
    'trambell': trambell,
    'doorslide': doorslide,
    'hiss': hiss,
    'trickle': trickle,
    'scrape': scrape,
    'horn': horn,
    'clink': clink,
}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--dir', default='assets/sound')
    ap.add_argument('--json', help='also write name -> {file, sha256, sync, seconds} here')
    args = ap.parse_args()
    os.makedirs(args.dir, exist_ok=True)
    out = {}
    for name, make in EFFECTS.items():
        x, sync = make()
        x = fade_edges(x - np.mean(x), head=0.0005, tail=0.02)
        x = normalize_peak(x, -3.0)
        path = os.path.join(args.dir, name + '.wav')
        sha = write_wav(path, x, seed_of('dither:' + name))
        out[name] = {'file': path, 'sha256': sha, 'sync': round(sync, 4), 'seconds': round(len(x) / RATE, 4)}
        print('%-13s %.3f s  sync %.3f s  sha256 %s' % (name, len(x) / RATE, sync, sha))
    if args.json:
        with open(args.json, 'w') as f:
            json.dump(out, f, indent=2)
            f.write('\n')


if __name__ == '__main__':
    main()
