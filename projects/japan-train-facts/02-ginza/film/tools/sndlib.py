"""Shared helpers for the remake's code-generated sound (tools/loop.py, tools/sfx.py).

NumPy only. Every random value comes from a counter-based hash (splitmix64) of a seed and a sample index,
so the output does not depend on NumPy's generator versions: the same code writes the same bytes.
Files are 48 kHz 16-bit PCM WAV (the rate mix.mjs mixes at), with seeded TPDF dither.
"""
import hashlib
import struct

import numpy as np

RATE = 48000
FPS = 30
PER_FRAME = RATE // FPS  # 1600 samples per film frame
TAU = 2 * np.pi

_M64 = np.uint64(0xFFFFFFFFFFFFFFFF)


def _splitmix(x):
    """splitmix64 finaliser on a uint64 array (wrapping arithmetic)."""
    with np.errstate(over='ignore'):
        z = x + np.uint64(0x9E3779B97F4A7C15)
        z = (z ^ (z >> np.uint64(30))) * np.uint64(0xBF58476D1CE4E5B9)
        z = (z ^ (z >> np.uint64(27))) * np.uint64(0x94D049BB133111EB)
        return z ^ (z >> np.uint64(31))


def seed_of(text):
    """FNV-1a 64 of a label, so each sound gets its own stable stream."""
    h = 0xCBF29CE484222325
    for b in str(text).encode():
        h = ((h ^ b) * 0x100000001B3) & 0xFFFFFFFFFFFFFFFF
    return h


def uniform(n, seed, offset=0):
    """n floats in [0, 1) for stream `seed`, from sample index `offset` on."""
    idx = np.arange(offset, offset + n, dtype=np.uint64)
    with np.errstate(over='ignore'):
        z = _splitmix(idx ^ (np.uint64(seed & 0xFFFFFFFFFFFFFFFF) * np.uint64(0xD1B54A32D192ED03)))
    return (z >> np.uint64(11)).astype(np.float64) / float(1 << 53)


def noise(n, seed, offset=0):
    """White noise in [-1, 1)."""
    return uniform(n, seed, offset) * 2.0 - 1.0


def rand(seed, k):
    """The k-th scalar in [0, 1) of stream `seed` (for per-event choices)."""
    return float(uniform(1, seed, k)[0])


def one_pole_lp(x, hz, rate=RATE):
    """Causal one-pole low-pass, y += a (x - y). Pure Python loop: use on short sounds only."""
    a = 1.0 - np.exp(-TAU * hz / rate)
    y = np.empty_like(x)
    s = 0.0
    for i, v in enumerate(x.tolist()):
        s += a * (v - s)
        y[i] = s
    return y


def biquad(x, kind, hz, q=0.707, rate=RATE):
    """RBJ biquad (lowpass, highpass, bandpass) as a causal Python loop. Short sounds only."""
    w = TAU * hz / rate
    cw, sw = np.cos(w), np.sin(w)
    alpha = sw / (2 * q)
    if kind == 'lowpass':
        b = [(1 - cw) / 2, 1 - cw, (1 - cw) / 2]
    elif kind == 'highpass':
        b = [(1 + cw) / 2, -(1 + cw), (1 + cw) / 2]
    elif kind == 'bandpass':
        b = [alpha, 0.0, -alpha]
    else:
        raise ValueError(kind)
    a0, a1, a2 = 1 + alpha, -2 * cw, 1 - alpha
    b0, b1, b2 = b[0] / a0, b[1] / a0, b[2] / a0
    a1, a2 = a1 / a0, a2 / a0
    y = np.empty_like(x)
    x1 = x2 = y1 = y2 = 0.0
    for i, v in enumerate(x.tolist()):
        o = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2
        x2, x1, y2, y1 = x1, v, y1, o
        y[i] = o
    return y


def fft_filter(x, gain_of_hz, rate=RATE):
    """Zero-phase filter by a real gain curve in the frequency domain (vectorised; any length)."""
    n = len(x)
    m = 1 << int(np.ceil(np.log2(n + 1)))
    X = np.fft.rfft(x, m)
    f = np.fft.rfftfreq(m, 1 / rate)
    return np.fft.irfft(X * gain_of_hz(f), m)[:n]


def band(lo, hi, order=2):
    """Gain curve: smooth band-pass between lo and hi Hz (Butterworth-like magnitude)."""
    def g(f):
        f = np.maximum(f, 1e-6)
        hp = 1 / np.sqrt(1 + (lo / f) ** (2 * order)) if lo else 1.0
        lp = 1 / np.sqrt(1 + (f / hi) ** (2 * order)) if hi else 1.0
        return hp * lp
    return g


def env_ad(n, attack, decay, rate=RATE):
    """Linear attack (s) then exponential decay with time constant `decay` (s)."""
    t = np.arange(n) / rate
    a = np.minimum(1.0, t / max(attack, 1e-6))
    return a * np.exp(-np.maximum(0.0, t - attack) / decay)


def fade_edges(x, head=0.002, tail=0.01, rate=RATE):
    h, t = int(head * rate), int(tail * rate)
    y = x.copy()
    if h:
        y[:h] *= np.linspace(0, 1, h, endpoint=False) if y.ndim == 1 else np.linspace(0, 1, h, endpoint=False)[:, None]
    if t:
        r = np.linspace(1, 0, t)
        y[-t:] *= r if y.ndim == 1 else r[:, None]
    return y


def normalize_peak(x, dbfs):
    p = np.max(np.abs(x))
    return x * (10 ** (dbfs / 20) / p) if p > 0 else x


def to_pcm16(x, seed):
    """Float (n,) or (n, ch) in [-1, 1] to int16 with seeded TPDF dither (±1 LSB)."""
    x = np.asarray(x, dtype=np.float64)
    flat = x.reshape(-1)
    d = uniform(flat.size, seed, 0) - uniform(flat.size, seed ^ 0x5A5A5A5A, 0)
    q = np.round(flat * 32767.0 + d)
    return np.clip(q, -32768, 32767).astype('<i2').reshape(x.shape)


def write_wav(path, x, seed, rate=RATE):
    """16-bit PCM WAV, mono (n,) or interleaved (n, ch). Returns the file's sha256."""
    pcm = to_pcm16(x, seed)
    ch = 1 if pcm.ndim == 1 else pcm.shape[1]
    data = pcm.tobytes()
    head = b'RIFF' + struct.pack('<I', 36 + len(data)) + b'WAVE'
    head += b'fmt ' + struct.pack('<IHHIIHH', 16, 1, ch, rate, rate * ch * 2, ch * 2, 16)
    head += b'data' + struct.pack('<I', len(data))
    blob = head + data
    with open(path, 'wb') as f:
        f.write(blob)
    return hashlib.sha256(blob).hexdigest()


def read_wav(path):
    """Read a 16-bit PCM WAV written by write_wav: (rate, float array (n,) or (n, ch))."""
    with open(path, 'rb') as f:
        blob = f.read()
    ch, rate = struct.unpack('<HI', blob[22:28])
    i = 12
    while blob[i:i + 4] != b'data':
        i += 8 + struct.unpack('<I', blob[i + 4:i + 8])[0]
    n = struct.unpack('<I', blob[i + 4:i + 8])[0]
    x = np.frombuffer(blob[i + 8:i + 8 + n], dtype='<i2').astype(np.float64) / 32768.0
    return rate, (x if ch == 1 else x.reshape(-1, ch))
