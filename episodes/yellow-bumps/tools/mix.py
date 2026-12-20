"""Original score and effects for "The Yellow Bumps Under Your Feet", mixed under the take.

Everything except the narration is synthesized here from sine partials and filtered noise
with fixed seeds. The narration is decoded once and summed at unity gain at its natural
speed; the whole mix is then normalized by one linear gain (tools/master.sh), so the take is
never edited, stretched or compressed. Writes assets/mix-raw.wav.

Score: D major, 76 BPM, Dmaj9 - Bm7 - Gmaj7 - Asus4/A. The theme opens with three repeated
notes and a step up: a cane tapping, then finding the way. Events are in frames (30 fps)
from story/shots.json and src/shots.js.
"""
import json, subprocess, wave
import numpy as np
from scipy.signal import butter, sosfilt

SR = 48000
FPS = 30
DUR = 4453 / FPS
N = int(round(DUR * SR))
rng = np.random.default_rng(1967)

def decode(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
                         check=True, capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)

voice = np.zeros(N)
v = decode('input/narration.mp3')
voice[:min(N, len(v))] = v[:N]

def bp(x, lo, hi, order=2): return sosfilt(butter(order, [lo, hi], btype='band', fs=SR, output='sos'), x)
def lp(x, hi, order=2): return sosfilt(butter(order, hi, btype='low', fs=SR, output='sos'), x)
def hp(x, lo, order=2): return sosfilt(butter(order, lo, btype='high', fs=SR, output='sos'), x)
def add(buf, at, sig, gain=1.0):
    i = int(round(at * SR))
    if i >= N or i + len(sig) <= 0: return
    if i < 0: sig, i = sig[-i:], 0
    sig = sig[:N - i]
    buf[i:i + len(sig)] += sig * gain
def tt(d): return np.arange(int(d * SR)) / SR
def hz(m): return 440 * 2 ** ((m - 69) / 12)
def noise(d): return rng.standard_normal(int(d * SR))
def at(f): return f / FPS

# ---------- instruments ----------
def piano(m, d=2.4, vel=1.0):
    t = tt(d); f = hz(m)
    s = (np.sin(2 * np.pi * f * t) * np.exp(-t * 1.6)
         + 0.5 * np.sin(2 * np.pi * f * 2.002 * t) * np.exp(-t * 2.6)
         + 0.22 * np.sin(2 * np.pi * f * 3.006 * t) * np.exp(-t * 4.2)
         + 0.1 * np.sin(2 * np.pi * f * 4.01 * t) * np.exp(-t * 6))
    return s * np.minimum(1, t / 0.004) * vel
def marimba(m, d=0.9):
    t = tt(d); f = hz(m)
    return (np.sin(2 * np.pi * f * t) * np.exp(-t * 5) + 0.35 * np.sin(2 * np.pi * f * 3.93 * t) * np.exp(-t * 18)) * np.minimum(1, t / 0.002)
def bell(m, d=1.6, bright=1.0):
    t = tt(d); f = hz(m)
    s = (np.sin(2 * np.pi * f * t) * np.exp(-t * 3.2)
         + 0.45 * bright * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 6)
         + 0.25 * bright * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t * 11)
         + 0.2 * np.sin(2 * np.pi * f * 2 * t) * np.exp(-t * 4.5))
    return s * np.minimum(1, t / 0.004)
def musicbox(m, d=1.2):
    t = tt(d); f = hz(m)
    return (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * f * 3 * t) * np.exp(-t * 8)) * np.exp(-t * 4) * np.minimum(1, t / 0.002)
def pad(ms, d, att=0.6, rel=0.8):
    t = tt(d)
    s = sum(np.sin(2 * np.pi * hz(m) * t + k) + 0.3 * np.sin(2 * np.pi * hz(m) * 2.003 * t) for k, m in enumerate(ms))
    env = np.minimum(1, t / att) * np.clip((d - t) / rel, 0, 1)
    return lp(s * env, 1600) / len(ms)
def bass(m, d):
    t = tt(d); f = hz(m)
    return (np.sin(2 * np.pi * f * t) + 0.25 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 1.6) * np.minimum(1, t / 0.015)
def drone(m, d):
    t = tt(d)
    s = np.sin(2 * np.pi * hz(m) * t) + 0.5 * np.sin(2 * np.pi * hz(m + 7) * t * 1.001) + 0.3 * np.sin(2 * np.pi * hz(m - 12) * t)
    return s * np.minimum(1, t / 1.5) * np.clip((d - t) / 1.5, 0, 1)

# ---------- score ----------
BPM = 76; beat = 60 / BPM; bar = beat * 4
CH = [[50, 57, 61, 64, 66], [47, 54, 57, 62, 66], [43, 50, 54, 59, 62], [45, 52, 57, 62, 64]]
ROOT = [38, 35, 31, 33]
MOTIF = [
    [69, 69, 69, 71, 74, None, 73, None],
    [71, 71, 71, 73, 74, None, 78, None],
    [74, None, 73, 71, 69, None, 66, None],
    [64, 66, 69, None, 71, None, None, None],
]
music = np.zeros(N)
sfx = np.zeros(N)

def section(start, end, mode, k0=0, gain=1.0):
    """Lay bars of the progression from `start` to `end` seconds in one of several textures."""
    b, tb = 0, start
    while tb < end - 0.05:
        k = (k0 + b) % 4
        d = min(bar, end - tb)
        if mode != 'tap':
            add(music, tb, pad(CH[k], d + 0.6), 0.1 * gain)
        if mode in ('full', 'warm', 'return'):
            add(music, tb, bass(ROOT[k], beat * 2), 0.2 * gain)
            add(music, tb + beat * 2, bass(ROOT[k] + 7, beat * 2), 0.14 * gain)
        for i, m in enumerate(MOTIF[k]):
            t0 = tb + i * beat / 2
            if m is None or t0 >= end: continue
            if mode == 'tap': add(music, t0, marimba(m), 0.08 * gain)
            elif mode == 'past': add(music, t0, piano(m - 12 if i % 4 else m, 2.0, 0.8), 0.06 * gain)
            elif mode == 'sepia': add(music, t0, musicbox(m), 0.09 * gain)
            elif mode == 'full': add(music, t0, piano(m, 2.4), 0.085 * gain); add(music, t0, bell(m + 12, 1.2, 0.5), 0.025 * gain)
            elif mode in ('warm', 'return'): add(music, t0, piano(m, 2.4, 0.9), 0.07 * gain)
            elif mode == 'sparse' and i % 4 == 0: add(music, t0, piano(m - 12, 3.0, 0.8), 0.07 * gain)
        tb += bar
        b += 1

# opening: a short original departure melody on the platform, then quiet until he stops
for i, m in enumerate([76, 81, 78, 74, 76, 83, 81]): add(music, 0.8 + i * 0.28, bell(m, 1.1, 0.8), 0.05)
add(music, at(343), pad(CH[0], at(505 - 343) + 0.6, 1.2), 0.08)
section(at(505), at(838), 'tap')                       # dots and lines, the name
add(music, at(842), pad(CH[1], 2.0, 0.4), 0.1); add(music, at(842) + 1.6, pad(CH[2], 1.4, 0.3), 0.08)
for i, m in enumerate([69, 71, 74, 76]): add(music, at(846) + i * 0.32, piano(m, 2.2), 0.07)   # the question, unresolved
section(at(924), at(1180), 'past')                     # the 1960s road, Miyake
add(music, at(1300), pad(CH[1], at(1435 - 1300), 1.0), 0.08)
for i, m in enumerate([74, 73, 71, 69, 66, 69]): add(music, at(1305) + i * 0.75, piano(m, 2.6, 0.8), 0.07)  # his friend
section(at(1435), at(1793), 'past', 2)                 # the workshop, the map
section(at(1793), at(2032), 'warm', 0)                 # the first crossing
add(music, at(1922), pad([62, 66, 69, 73, 78], 2.6, 1.2), 0.08)       # the pupils cross: a warm swell
# "silence." at frame 2032: all music stops (the last bars are faded quickly)
fadeA = np.ones(N); a0, a1 = int(at(2026) * SR), int(at(2036) * SR)
fadeA[a0:a1] = np.linspace(1, 0, a1 - a0); fadeA[a1:] = 0
music *= fadeA
section(at(2174), at(2456), 'sepia', 0)                # Osaka, 1970 (archival)
for i, m in enumerate([74, 78, 81, 86]): add(music, at(2498) + i * 0.06, bell(m, 2.2, 0.9), 0.07)    # colour bloom on "yellow"
add(music, at(2498), pad([62, 66, 69, 74], 2.2, 0.1), 0.1)
add(music, at(2520), lp(pad(CH[2], 1.7, 0.2), 500), 0.08)            # muffled, during the blur
for j in range(28):                                                   # the path spreads: a building arpeggio
    m = [62, 66, 69, 74, 78, 81, 74, 69][j % 8] + (5 if j >= 16 else 0)
    add(music, at(2575) + j * beat / 2.2, marimba(m), 0.06 + 0.002 * j)
add(music, at(2575), pad(CH[0], at(2743 - 2575), 1.5), 0.09)
section(at(2743), at(2946), 'sparse', 1)               # Miyake dies; the standard he did not see
add(music, at(2905), pad([47, 54, 62], 2.6, 0.6, 2.0), 0.1)           # a long held note
add(music, at(2946), drone(38, at(3155 - 2946) + 0.5), 0.05)          # falls: low drone
add(music, at(3155), pad(CH[3], at(3289 - 3155), 1.0), 0.07)
section(at(3289), at(3425), 'tap', 0)                  # stations
section(at(3425), at(3618), 'warm', 2)                 # the world
for i, m in enumerate([50, 57, 62, 66, 69, 74, 78]): add(music, at(3590) + i * 0.09, piano(m, 3.0), 0.05)   # widening chord
section(at(3618), at(3824), 'full', 0)                 # the stone: full statement
section(at(3824), at(4433), 'return', 0, 0.8)           # back at rush hour
for i, m in enumerate([38, 50, 57, 61, 64, 66, 69, 74]): add(music, at(4433) + i * 0.05, piano(m, 4.0), 0.07)   # final chord
add(music, at(4433), pad([50, 57, 61, 64, 69], 1.0, 0.05, 0.6), 0.12)

# ---------- effects ----------
def step(gain=1.0):
    d = 0.08; t = tt(d)
    return (lp(noise(d), 900) * np.exp(-t * 60) + 0.6 * np.sin(2 * np.pi * 70 * t) * np.exp(-t * 40)) * gain
def tap(bright=1.0):
    d = 0.06; t = tt(d)
    return (bp(noise(d), 1800, 6000) * np.exp(-t * 120) + 0.5 * bright * np.sin(2 * np.pi * 2300 * t) * np.exp(-t * 90))
def murmur(d):
    t = tt(d)
    s = bp(noise(d), 250, 1200, 2)
    mod = 0.65 + 0.35 * np.sin(2 * np.pi * 2.7 * t) * np.sin(2 * np.pi * 0.6 * t)
    return s * mod * np.minimum(1, t / 0.8) * np.clip((d - t) / 0.8, 0, 1)
def rumble(d, lo=30, hi=260):
    return lp(hp(noise(d), lo), hi)
def thump(d=0.3, f0=110, f1=50):
    t = tt(d); f = np.linspace(f0, f1, len(t))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 14) + 0.2 * lp(noise(d), 600) * np.exp(-t * 30)
def swish(d=0.5, lo=400, hi=4000):
    t = tt(d)
    return bp(noise(d), lo, hi) * np.sin(np.pi * t / d) ** 2
def tick(): return hp(noise(0.02), 2500) * np.exp(-tt(0.02) * 300)
def blip(f0, f1, d=0.12):
    t = tt(d); f = np.linspace(f0, f1, len(t))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 30)
def block():
    s = thump(0.18, 180, 90) * 0.7
    s[:int(0.05 * SR)] += bp(noise(0.05), 800, 3000) * np.exp(-tt(0.05) * 80) * 0.4
    return s
def env(d, a, r):
    t = tt(d)
    return np.minimum(1, t / a) * np.clip((d - t) / r, 0, 1)

# platform ambience: opening, cane-stop, language; back again from 3824
for a0, a1 in ((0, 505), (2946, 3289), (3824, 4453)):
    d = at(a1 - a0)
    add(sfx, at(a0), murmur(d), 0.1)
    add(sfx, at(a0), rumble(d, 40, 160) * env(d, 0.5, 0.5), 0.05)
    for k in range(int(d * 3.2)):
        add(sfx, at(a0) + k / 3.2 + rng.random() * 0.2, step(0.5 + 0.5 * rng.random()), 0.05)
for k in range(10): add(sfx, at(100) + k * 0.36, step(), 0.12)                 # crossers near the lens
# the cane: swept taps while walking, contact at 268, his foot lands on the dots at 343
for f in (253, 268, 283, 298, 313, 328): add(sfx, at(f), tap(), 0.13)
add(sfx, at(343), step(1.3), 0.22)
# the train arrives (400-500): rumble, decelerating wheel clacks, brake squeal
d = at(505 - 395); t = tt(d)
add(sfx, at(395), rumble(d) * np.minimum(1, t / 1.2) * np.clip((d - t) / 0.6, 0, 1) ** 0.5, 0.4)
x, v0 = 0.0, 26.0
for i in range(40):
    tt0 = i * 0.12 * (1 + i * 0.04)
    if tt0 > at(500 - 405): break
    add(sfx, at(405) + tt0, thump(0.1, 160, 80), 0.08)
sq = tt(1.2); add(sfx, at(468), (np.sin(2 * np.pi * (2900 + 60 * np.sin(2 * np.pi * 7 * sq)) * sq) * 0.5 + bp(noise(1.2), 2500, 4000)) * env(1.2, 0.15, 0.4), 0.025)
for f in (520, 540, 559, 579): add(sfx, at(f), tap(), 0.12)                    # macro: cane taps the dots
add(sfx, at(586), step(), 0.12)
add(sfx, at(581), marimba(74), 0.09); add(sfx, at(592), marimba(74), 0.09)    # dots
for i, m in enumerate([69, 74, 78]): add(sfx, at(648) + i * 0.2, marimba(m), 0.09)  # lines
for f in (796, 802, 808, 814): add(sfx, at(f), tick(), 0.14)                   # braille cells
add(sfx, at(826), thump(0.25, 90, 60), 0.2)
add(sfx, at(880), blip(500, 900), 0.12)                                         # the question mark
# the 1960s road: street air, an engine passing at 969
d = at(1262 - 924)
add(sfx, at(924), lp(noise(d), 700) * env(d, 0.6, 0.4), 0.04)
def engine(d, fpass, k=1.0):
    t = tt(d); amp = 1 / (1 + ((t - fpass) * 2.2) ** 2)
    f = 70 * np.where(t < fpass, 1.06, 0.92)
    return (np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.6 + lp(noise(d), 500)) * amp * k
add(sfx, at(940), engine(2.4, 0.95), 0.3)
for k in range(6): add(sfx, at(1004) + k * 0.5, step(), 0.1)                    # Miyake walks
# near-miss: engine swell, horn at 1196, whoosh past at 1205, then silence
add(sfx, at(1165), engine(2.2, 1.35, 1.4), 0.4)
ht = tt(0.45); horn = (np.sign(np.sin(2 * np.pi * 330 * ht)) + np.sign(np.sin(2 * np.pi * 415 * ht))) * env(0.45, 0.01, 0.05)
add(sfx, at(1196), lp(horn, 2200), 0.05)
add(sfx, at(1203), swish(0.6, 200, 3000), 0.25)
for f in (1264, 1272, 1284, 1292): add(sfx, at(f), thump(0.22, 60, 40), 0.3)   # heartbeat
add(sfx, at(1294), lp(noise(at(1435 - 1294)), 400) * env(at(1435 - 1294), 0.5, 0.5), 0.02)   # room tone
add(sfx, at(1350), swish(0.3, 1500, 7000), 0.1)                                 # page turn
# the workshop: trowel scrape, 49 ticks, a shoe on concrete, coins
add(sfx, at(1450), bp(noise(0.9), 1500, 5000) * (0.5 + 0.5 * np.sin(2 * np.pi * 6 * tt(0.9))) ** 2 * env(0.9, 0.05, 0.1), 0.05)
for i in range(49): add(sfx, at(1556 + i * 44 / 49), tick(), 0.09)
add(sfx, at(1632), step(1.4), 0.2)
for i in range(5): add(sfx, at(1678) + i * 0.05 + rng.random() * 0.02, bell(100 + i % 3, 0.3, 1.5), 0.03)
add(sfx, at(1704), swish(0.5, 300, 3000), 0.1); add(sfx, at(1714), blip(700, 1200, 0.1), 0.15)   # map, pin
# first crossing: traffic, blocks set down one after another
d = at(2008 - 1793)
add(sfx, at(1793), lp(noise(d), 600) * env(d, 0.4, 0.5), 0.05)
for f in range(1795, 1905, 7): add(sfx, at(f), block(), 0.12)
for k in range(8): add(sfx, at(1926) + k * 0.42, step(0.7), 0.08)              # pupils
# silence: a clock, calendar pages, an empty tin
for f in range(2040, 2168, 30): add(sfx, at(f), tick(), 0.1)
for f in (2063, 2085, 2108): add(sfx, at(f), swish(0.18, 1500, 6000), 0.12)   # 1968, 1969, 1970 (FW-05)
for i in range(10): add(sfx, at(2140) + i * 0.08, bp(noise(0.05), 2000, 6000) * np.exp(-tt(0.05) * 70), 0.1)
# Osaka 1970: map slide, a stamp on "petitioned", blocks laid, an old horn far off
add(sfx, at(2170), swish(0.5, 300, 3000), 0.1)
add(sfx, at(2270), thump(0.2, 140, 70), 0.3)
for f in range(2316, 2420, 18): add(sfx, at(f), block(), 0.1)
ht = tt(1.4); add(sfx, at(2350), lp(np.sin(2 * np.pi * 220 * ht) + 0.6 * np.sin(2 * np.pi * 277 * ht), 900) * env(1.4, 0.2, 0.6), 0.025)
add(sfx, at(2478), blip(400, 800, 0.15), 0.08)                                  # the yellow block rises
for f in (2642, 2700, 2712, 2724): add(sfx, at(f), blip(800, 1400, 0.1), 0.1)  # pins: Tokyo, the country
add(sfx, at(2815), swish(0.5, 500, 4000), 0.12)                                 # the standard's papers
# falls: distant train hum
add(sfx, at(2946), rumble(at(3155 - 2946), 30, 120) * env(at(3155 - 2946), 1.0, 1.0), 0.08)
add(sfx, at(3220), bell(86, 2.2, 0.9), 0.1)                                     # the ridge
# stations: an original two-tone chime, murmur; the dot blocks glow at 3346
add(sfx, at(3292), bell(79, 1.4), 0.07); add(sfx, at(3292) + 0.45, bell(74, 1.8), 0.07)
add(sfx, at(3289), murmur(at(3425 - 3289)), 0.08)
add(sfx, at(3346), bell(90, 1.2, 0.8), 0.06)
# the world: Japan glows, three samples pop
add(sfx, at(3431), bell(81, 2.0), 0.08)
for f, m in ((3510, 74), (3550, 78), (3590, 81)): add(sfx, at(f), blip(hz(m) * 0.8, hz(m), 0.12), 0.12)
# today: traffic and the crossing signal's chirp while it shows the walking figure
d = at(3824 - 3618)
add(sfx, at(3618), lp(noise(d), 800) * env(d, 0.4, 0.6), 0.05)
def chirp():
    t = tt(0.09); f = 2400 + 1200 * np.sin(np.pi * t / 0.09)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / 0.09)
for f in range(3622, 3760, 20): add(sfx, at(f), chirp(), 0.03)
# return-ridge: cane taps, a chime for each glow
for f in (3958, 3986, 4000): add(sfx, at(f), tap(), 0.14)
add(sfx, at(3956), bell(86, 1.5, 0.7), 0.07); add(sfx, at(4000), bell(90, 1.8, 0.7), 0.08)
add(sfx, at(4084), step(0.6), 0.1)                                                # one step back behind the ridge
for f in (4172, 4240, 4266): add(sfx, at(f), blip(600, 1000, 0.14), 0.08)      # memories
add(sfx, at(4055), rumble(at(4453 - 4055), 40, 140) * 0.6, 0.05)                # the train idling
# the doors: a two-tone chime and a pneumatic hiss
add(sfx, at(4412), bell(83, 1.2), 0.08); add(sfx, at(4412) + 0.35, bell(79, 1.6), 0.08)
add(sfx, at(4418), hp(noise(0.6), 2500) * env(0.6, 0.02, 0.35), 0.06)

# ---------- duck under the voice ----------
words = json.load(open('story/word-times.json'))
speech = np.zeros(N)
for w in words:
    a, b = int((w['start'] - 0.08) * SR), int((w['end'] + 0.1) * SR)
    speech[max(0, a):min(N, b)] = 1
k = int(0.25 * SR)
speech = np.convolve(speech, np.ones(k) / k, mode='same')
duck = 0.55 * (1 - 0.6 * np.clip(speech, 0, 1))
fade = np.ones(N); L = int(0.3 * SR); fade[-L:] = np.linspace(1, 0, L) ** 2
mix = voice + (music * duck + sfx * (1 - 0.2 * np.clip(speech, 0, 1))) * fade
peak = np.max(np.abs(mix))
print('pre-normalization peak', round(20 * np.log10(peak), 2), 'dBFS; samples', N, 'duration', N / SR)
pcm = np.clip(mix / max(1.0, peak / 0.97), -1, 1)
with wave.open('assets/mix-raw.wav', 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((pcm * 32767).astype('<i2').tobytes())
def db(x): return round(10 * np.log10(np.mean(x ** 2) + 1e-12), 1)
sp = speech > 0.5
print('voice rms (speech)', db(voice[sp]), '| score under speech', db((music * duck)[sp]), '| score in gaps', db((music * duck)[~sp]), '| sfx overall', db(sfx))
