"""Builds assets/sound.m4a: the approved ElevenLabs take (original speed, unedited) over an original
synthesised music bed and effects. Everything here is generated locally; no samples are reused."""
import json, subprocess, sys
import numpy as np

SR = 44100
FPS = 30
plan = json.load(open('assets/timing.json'))
N = int(round(plan['durationInFrames'] / FPS * SR))
rng = np.random.default_rng(7)

raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', 'private/take.mp3', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
                     check=True, capture_output=True).stdout
voice = np.frombuffer(raw, np.float32).astype(np.float64)
v = np.zeros(N)
v[:len(voice)] = voice[:N]
t = np.arange(N) / SR

def env_follow(x, ms):
    k = int(SR * ms / 1000)
    e = np.sqrt(np.convolve(x * x, np.ones(k) / k, 'same'))
    return e

def smooth(x, ms):
    k = max(1, int(SR * ms / 1000))
    return np.convolve(x, np.ones(k) / k, 'same')

def at(frame):
    return int(frame / FPS * SR)

# ---------- Music: original D-major bed, 84 bpm, I-vi-IV-V with a pluck arpeggio ----------
bpm = 84
beat = 60 / bpm
chords = [[62, 66, 69], [59, 62, 66], [55, 59, 62], [57, 61, 64]]  # D, Bm, G, A (MIDI)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
pad = np.zeros(N)
pluck = np.zeros(N)
bar = 4 * beat
nbar = int(np.ceil(N / SR / bar)) + 1
for b in range(nbar):
    ch = chords[b % 4]
    a0 = int(b * bar * SR)
    a1 = min(N, int((b + 1) * bar * SR) + int(0.4 * SR))
    if a0 >= N:
        break
    seg = np.arange(a1 - a0) / SR
    fade = np.minimum(1, seg / 0.35) * np.minimum(1, (seg[-1] - seg + 1e-9) / 0.4)
    for m in ch:
        f = hz(m - 12)
        pad[a0:a1] += fade * (np.sin(2 * np.pi * f * seg) + 0.3 * np.sin(2 * np.pi * 2 * f * seg + 0.4)
                              + 0.12 * np.sin(2 * np.pi * 3.01 * f * seg)) / 3
    # Bass root
    f = hz(ch[0] - 24)
    pad[a0:a1] += 0.5 * fade * np.sin(2 * np.pi * f * seg)
    # Arpeggio: eighth notes over the chord, an octave up
    pattern = [0, 1, 2, 1, 2, 0, 1, 2]
    for i, p in enumerate(pattern):
        s0 = a0 + int(i * beat / 2 * SR)
        if s0 >= N:
            break
        L = min(int(0.9 * SR), N - s0)
        q = np.arange(L) / SR
        f = hz(ch[p] + 12)
        pluck[s0:s0 + L] += (np.sin(2 * np.pi * f * q) + 0.35 * np.sin(4 * np.pi * f * q)) * np.exp(-q * 5.5) * (0.8 if i % 2 else 1)
pad = smooth(pad, 3)  # soften

# Section shaping: quieter, darker "old film" bed for 1930-1947.
sec = np.ones(N)
old = (t >= 1384 / FPS) & (t < 2168 / FPS)
music = 0.55 * pad + 0.45 * pluck
dark = smooth(music, 2.5)
music = np.where(old, dark * 0.9, music)
music /= np.max(np.abs(music)) + 1e-9

# Duck under speech: target bed ~ -30 dBFS under voice, ~ -20 dBFS in the gaps.
speech = env_follow(v, 60) > 0.02
duck = smooth(speech.astype(float), 180)
bed_gain = 10 ** (-20 / 20) * (1 - duck) + 10 ** (-31 / 20) * duck
intro = np.minimum(1, t / 1.2)
tail_start = 3150 / FPS
outro = np.where(t > plan['durationInFrames'] / FPS - 1.5, np.maximum(0, (plan['durationInFrames'] / FPS - t) / 1.5), 1)
lift = np.where(t > tail_start, 1.6, 1)
music = music * bed_gain * intro * outro * lift

# ---------- Effects ----------
fx = np.zeros(N)
def add(sig, frame, gain=1.0):
    s0 = at(frame)
    L = min(len(sig), N - s0)
    if L > 0:
        fx[s0:s0 + L] += gain * sig[:L]

def tone(f, dur, decay, harm=0.3):
    q = np.arange(int(dur * SR)) / SR
    return (np.sin(2 * np.pi * f * q) + harm * np.sin(4 * np.pi * f * q)) * np.exp(-q * decay)

def noise(dur, decay, lp_ms=0.2):
    q = np.arange(int(dur * SR)) / SR
    return smooth(rng.standard_normal(len(q)), lp_ms) * np.exp(-q * decay)

def mixs(*parts):
    L = max(len(p) for p in parts)
    out = np.zeros(L)
    for p in parts:
        out[:len(p)] += p
    return out

click = mixs(noise(0.05, 90, 0.05) * 0.6, tone(2200, 0.04, 120, 0) * 0.4)
chime = mixs(tone(1318.5, 1.6, 2.6), 0.6 * tone(1975.5, 1.4, 3.2))
pop = mixs(tone(880, 0.18, 22) * 0.7, noise(0.03, 120, 0.1) * 0.2)
swish = noise(0.35, 7, 0.6) * np.sin(np.linspace(0, np.pi, int(0.35 * SR)))
thud = mixs(tone(70, 0.35, 14, 0), noise(0.08, 60, 1.5) * 0.8)
clunk = mixs(tone(110, 0.3, 16, 0.5), noise(0.1, 40, 0.8) * 0.7)
whoosh = noise(0.45, 4, 1.2) * np.sin(np.linspace(0, np.pi, int(0.45 * SR))) ** 2
tick = tone(1500, 0.06, 70, 0) * 0.6
horn = np.concatenate([tone(392, 0.16, 3, 0.6), np.zeros(int(0.07 * SR)), tone(370, 0.28, 3, 0.6)])

add(pop, 76, 0.18)                       # Tokyo locator
for f in (203, 229):
    add(tick, f, 0.10)                   # gaze on red, yellow
add(click, 291, 0.45); add(chime, 292, 0.09)   # go lamp switches on
add(swish, 430, 0.22); add(pop, 497, 0.12); add(pop, 530, 0.12)
add(swish, 600, 0.12)                    # crane
for f in (882, 921, 958):
    add(tone(1046.5 * (1 + 0.125 * ((f // 40) % 3)), 0.7, 5), f, 0.12)   # tags on sky, sea, leaves
for f in (1013, 1238, 1296, 1360):
    add(pop, f, 0.13)
add(clunk, 1494, 0.4)                    # 1930 switch-on
for f in (1514,):
    add(pop, f, 0.14)
for f in (1585, 1614, 1627, 1645):
    add(tick, f, 0.14)
add(thud, 1772, 0.45)                    # stamp
add(whoosh, 1808, 0.3)                   # newspaper
for f in (1893, 1915, 1940):
    add(tick, f, 0.14)
# Cheer: band-limited crowd noise swell with scattered claps
L = int(2.2 * SR)
q = np.arange(L) / SR
crowd = smooth(rng.standard_normal(L), 0.35) * np.sin(np.pi * q / q[-1]) ** 0.7
for _ in range(60):
    p = rng.integers(0, L - 2000)
    crowd[p:p + 1500] += noise(1500 / SR, 80, 0.08)[:1500] * 0.8
add(crowd, 1966, 0.08)
add(swish, 2092, 0.15)                   # strike-through
add(thud, 2112, 0.45)                    # 青 stamp
add(horn, 2408, 0.12)                    # confused driver
for f in range(2612, 2652, 5):
    add(tick, f, 0.08)
add(chime, 2650, 0.07)
add(pop, 2676, 0.1); add(pop, 2719, 0.1)
add(click, 2924, 0.45); add(chime, 2925, 0.09)
add(chime, 3110, 0.1)
# r4: soft whooshes as cars pass the crossing (centre passes at 80, 127 and 2900).
def whoosh(dur=1.6):
    q = np.arange(int(dur * SR)) / SR
    return smooth(smooth(rng.standard_normal(len(q)), 1.2), 0.6) * np.sin(np.pi * q / dur) ** 2
for c, g in ((80, 0.05), (127, 0.035), (2900, 0.045)):
    add(whoosh(), c - 24, g)
# 1930 film crackle
crack = np.zeros(N)
a, b = at(1384), at(1672)
for p in rng.integers(a, b, 260):
    crack[p:p + 60] += rng.standard_normal(60) * np.exp(-np.arange(60) / 12) * 0.03
fx += crack

mix = v + music + fx
# Gain toward about -17 LUFS, then a gentle look-ahead peak limiter at -1.5 dBFS.
mix *= 10 ** (2.2 / 20)
ceiling = 10 ** (-1.5 / 20)
win = int(0.004 * SR)
absx = np.abs(mix)
from numpy.lib.stride_tricks import sliding_window_view
pad_abs = np.concatenate([absx, np.zeros(win)])
look = sliding_window_view(pad_abs, win + 1).max(axis=1)[:N]
g = np.minimum(1, ceiling / np.maximum(look, 1e-9))
# release smoothing: hold the minimum gain and recover slowly
rel = np.exp(-1 / (0.08 * SR))
gs = np.empty(N)
cur = 1.0
for i in range(N):
    gi = g[i]
    cur = gi if gi < cur else min(gi, 1 - (1 - cur) * rel)
    gs[i] = cur
mix *= gs
stereo = np.stack([mix, mix], 1).astype(np.float32)
open('private/mix.f32', 'wb').write(stereo.tobytes())
print('samples', N, 'limited samples', int((gs < 0.999).sum()), 'min gain dB', round(20 * np.log10(gs.min()), 2))
