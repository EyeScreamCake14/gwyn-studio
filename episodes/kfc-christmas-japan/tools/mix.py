"""Original score and effects for "Kentucky for Christmas", mixed under the approved take.

Everything except the narration is synthesized here from sine partials and filtered noise
with fixed seeds. The narration is decoded once and summed at unity gain at its natural
speed. Gain normalization is applied to the whole mix afterwards (no time-stretching).
Writes assets/mix-raw.wav. The encode step is in tools/master.sh.
"""
import json, subprocess
import numpy as np
from scipy.signal import butter, sosfilt

SR = 48000
FPS = 30
DUR = 2971 / FPS  # the take rounded up to a whole frame
N = int(round(DUR * SR))
rng = np.random.default_rng(1974)

def decode(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
                         check=True, capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)

voice = np.zeros(N)
v = decode('input/narration.mp3')
voice[:min(N, len(v))] = v[:N]

def bp(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, hi], btype='band', fs=SR, output='sos'), x)
def lp(x, hi, order=2):
    return sosfilt(butter(order, hi, btype='low', fs=SR, output='sos'), x)
def hp(x, lo, order=2):
    return sosfilt(butter(order, lo, btype='high', fs=SR, output='sos'), x)

def add(buf, at, sig, gain=1.0):
    i = int(round(at * SR))
    if i >= N: return
    sig = sig[:N - i]
    buf[i:i + len(sig)] += sig * gain

def tt(d): return np.arange(int(d * SR)) / SR
def hz(m): return 440 * 2 ** ((m - 69) / 12)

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
def pad(ms, d, att=0.4):
    t = tt(d)
    s = sum(np.sin(2 * np.pi * hz(m) * t + k) + 0.3 * np.sin(2 * np.pi * hz(m) * 2.003 * t) for k, m in enumerate(ms))
    env = np.minimum(1, t / att) * np.minimum(1, (d - t) / 0.5)
    return lp(s * env, 1800) / len(ms)
def soft_bass(m, d):
    t = tt(d); f = hz(m)
    return np.sin(2 * np.pi * f * t) * np.exp(-t * 2.2) * np.minimum(1, t / 0.01)
def noise(d): return rng.standard_normal(int(d * SR))
def shaker(d=0.09):
    t = tt(d)
    return hp(noise(d), 5000) * np.exp(-t * 60)
def env_burst(d, a=0.005, r=None):
    t = tt(d)
    r = r or d
    return np.minimum(1, t / a) * np.exp(-t * 4 / r)

music = np.zeros(N)
sfx = np.zeros(N)

# ---------- score: F major, 96 BPM, I-vi-IV-V ----------
BPM = 96; beat = 60 / BPM; bar = beat * 4
chords = [[53, 57, 60, 65], [50, 57, 62, 65], [46, 53, 58, 62], [48, 55, 60, 64]]  # F, Dm, Bb, C
roots = [41, 38, 46, 36]
# original melody fragments (scale degrees as MIDI), one per bar, eighth-note grid
motifs = [
    [72, None, 69, 72, 77, None, 76, 72],
    [74, None, 72, 69, 72, None, None, None],
    [70, None, 72, 74, 77, None, 74, 72],
    [72, 74, 72, 70, 67, None, None, None],
]
def section(start, end, mode):
    b = 0
    tb = start
    while tb < end - 0.05:
        k = b % 4
        d = min(bar, end - tb)
        if mode in ('full', 'warm', 'past', 'stage'):
            add(music, tb, pad(chords[k], d + 0.4), 0.11 if mode != 'past' else 0.07)
        if mode in ('full', 'warm', 'stage'):
            add(music, tb, soft_bass(roots[k], beat * 2), 0.22)
            add(music, tb + beat * 2, soft_bass(roots[k] + (7 if k != 2 else 4), beat * 2), 0.16)
        if mode in ('full', 'stage'):
            for i in range(8):
                if tb + i * beat / 2 < end: add(music, tb + i * beat / 2, shaker(), 0.05 if i % 2 else 0.08)
        notes = motifs[k]
        for i, m in enumerate(notes):
            at = tb + i * beat / 2
            if m is None or at >= end: continue
            if mode == 'past': add(music, at, musicbox(m), 0.11)
            elif mode == 'stage': add(music, at, bell(m + 12 if i % 4 == 0 else m, 1.2), 0.08)
            elif mode in ('full', 'warm'): add(music, at, bell(m, 1.4, 0.7), 0.09 if mode == 'full' else 0.07)
        tb += bar
        b += 1
section(0.0, 18.6, 'full')          # Christmas Eve queue and the question
section(18.6, 59.2, 'past')          # 1970: map, the slow store, the split stories
section(59.2, 67.4, 'stage')         # 1974 campaign build-up
section(70.8, 98.1, 'warm')          # why it worked, today
# slogan sting on "Kurisumasu ni wa Kentakkii!" (frame 2029)
for i, m in enumerate([65, 69, 72, 77, 81]):
    add(music, 2029 / FPS + i * 0.035, bell(m, 2.6, 1.1), 0.12)
add(music, 2029 / FPS, pad([53, 57, 60, 65, 69], 3.0, 0.05), 0.16)
# final resolve on "Christmas." (98.14 s), ringing out under the last frames
for i, m in enumerate([53, 60, 65, 69, 72, 77]):
    add(music, 98.14 + i * 0.04, bell(m, 3.4, 0.8), 0.1)
add(music, 98.14, pad([41, 53, 57, 60, 65], 3.4, 0.08), 0.16)

# ---------- effects, timed to the plan (frames) ----------
def at(f): return f / FPS
add(sfx, at(70), bell(84, 1.2), 0.18); add(sfx, at(70) + 0.32, bell(80, 1.4), 0.18)            # door chime
def rustle(d=0.45):
    return bp(noise(d), 1500, 7000) * env_burst(d, 0.01, d) * (0.6 + 0.4 * np.sign(np.sin(np.arange(int(d * SR)) / SR * 2 * np.pi * 23)))
add(sfx, at(128), rustle(), 0.16)
def blip(f0, f1, d=0.12):
    t = tt(d); f = np.linspace(f0, f1, len(t))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 30)
add(sfx, at(186), blip(500, 900), 0.18); add(sfx, at(224), blip(900, 300), 0.18)              # bubble in/out
def swish(d=0.5, lo=400, hi=4000):
    s = noise(d); t = tt(d)
    return bp(s, lo, hi) * np.sin(np.pi * t / d) ** 2
add(sfx, at(236), swish(0.4), 0.12)
def sizzle(d):
    t = tt(d); s = hp(noise(d), 3000) * (rng.random(len(t)) < 0.02) * 3 + hp(noise(d), 4000) * 0.3
    return s * np.minimum(1, t / 0.2) * np.minimum(1, (d - t) / 0.3)
add(sfx, at(244), sizzle(1.2), 0.07)
def scratch(d):
    t = tt(d)
    return bp(noise(d), 2000, 6000) * (0.5 + 0.5 * np.sin(2 * np.pi * 9 * t)) ** 2 * np.minimum(1, (d - t) / 0.05)
add(sfx, at(318), scratch(0.8), 0.07)
add(sfx, at(374), bell(91, 1.5), 0.14)                                                        # one in a hundred
def thump(d=0.35):
    t = tt(d); f = np.linspace(110, 50, len(t))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 14) + 0.2 * lp(noise(d), 600) * np.exp(-t * 30)
add(sfx, at(518), thump(), 0.4)
add(sfx, at(657), blip(700, 1200, 0.1), 0.2); add(sfx, at(753), blip(800, 1400, 0.1), 0.2)    # map pins
def tick(): return hp(noise(0.02), 2500) * np.exp(-tt(0.02) * 300)
for f in range(786, 820, 15): add(sfx, at(f), tick(), 0.12)
add(sfx, at(866), hp(noise(0.03), 1500) * np.exp(-tt(0.03) * 200), 0.18)                     # light switch
add(sfx, at(881), bell(88, 1.0), 0.12)
add(sfx, at(994), swish(0.55, 200, 2500), 0.18)                                               # fork whoosh
add(sfx, at(1140), scratch(0.85), 0.08)
for i, m in enumerate([86, 91, 95]): add(sfx, at(1266) + i * 0.05, bell(m, 0.9), 0.1)         # idea sparkle
for k in range(26):                                                                            # sleigh bells as Santa walks in
    add(sfx, at(1292) + k * beat / 2, shaker(0.12), 0.09 if k % 2 else 0.12)
for i, m in enumerate([77, 81, 84, 89]): add(sfx, at(1440) + i * 0.07, bell(m, 1.2), 0.1)      # cheer flourish
add(sfx, at(1440), bp(noise(1.2), 2000, 8000) * env_burst(1.2, 0.02, 1.2), 0.05)
def static(d):
    t = tt(d)
    return bp(noise(d), 800, 8000) * np.minimum(1, t / 0.03) * np.minimum(1, (d - t) / 0.2)
add(sfx, at(1702), static(2.4), 0.06)
add(sfx, at(1913), thump(), 0.4)
for m in (96, 103): add(sfx, at(1949), bell(m, 0.8, 1.4), 0.1)                                # glass clink
add(sfx, at(1985), swish(0.75, 300, 3000), 0.14)                                              # banner unfurl
def crunch():
    d = 0.11; t = tt(d)
    return bp(noise(d), 600, 5000) * np.exp(-t * 35) * (rng.random(len(t)) < 0.3)
for f in np.arange(2128, 2235, 6.6): add(sfx, at(f), crunch(), 0.18)                           # footsteps in snow
add(sfx, at(2330), swish(0.4, 300, 3000), 0.14); add(sfx, at(2336), bell(84, 1.5), 0.14)     # costume change
for f in (2416, 2452):
    for i, m in enumerate([77, 81, 84]): add(sfx, at(f) + i * 0.06, musicbox(m), 0.1)          # era swells
add(sfx, at(2495), swish(0.25, 800, 5000), 0.14)                                              # page flip
add(sfx, at(2514), scratch(1.9), 0.06)
def murmur(d):
    t = tt(d)
    s = bp(noise(d), 250, 1200, 2)
    mod = 0.6 + 0.4 * np.sin(2 * np.pi * 3.1 * t) * np.sin(2 * np.pi * 0.7 * t)
    return s * mod * np.minimum(1, t / 0.5) * np.minimum(1, (d - t) / 0.4)
add(sfx, at(2650), murmur(2.4), 0.12)
add(sfx, at(2762), rustle(0.35), 0.15)
add(sfx, at(2792), bell(81, 1.2), 0.1); add(sfx, at(2800), bell(84, 1.2), 0.1)

# ---------- duck the score under the voice ----------
words = json.load(open('story/word-times.json'))
speech = np.zeros(N)
for w in words:
    a, b = int((w['start'] - 0.08) * SR), int((w['end'] + 0.1) * SR)
    speech[max(0, a):min(N, b)] = 1
k = int(0.25 * SR)
speech = np.convolve(speech, np.ones(k) / k, mode='same')
duck = 0.5 * (1 - 0.6 * np.clip(speech, 0, 1))
mix = voice + (music * duck + sfx * (1 - 0.2 * np.clip(speech, 0, 1)))
# fade only score and effects after the last word; the take itself is never altered
fade = np.ones(N); L = int(0.55 * SR); fade[-L:] = np.linspace(1, 0, L) ** 2
mix = voice + (music * duck + sfx * (1 - 0.2 * np.clip(speech, 0, 1))) * fade
peak = np.max(np.abs(mix))
print('pre-normalization peak', round(20 * np.log10(peak), 2), 'dBFS; samples', N, 'duration', N / SR)
import wave
pcm = np.clip(mix / max(1.0, peak / 0.97), -1, 1)
with wave.open('assets/mix-raw.wav', 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((pcm * 32767).astype('<i2').tobytes())
def db(x): return round(10 * np.log10(np.mean(x ** 2) + 1e-12), 1)
sp = speech > 0.5
print('voice rms (speech)', db(voice[sp]), '| score under speech', db((music * duck)[sp]), '| score in gaps', db((music * duck)[~sp]), '| sfx overall', db(sfx))
