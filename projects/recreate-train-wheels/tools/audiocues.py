#!/usr/bin/env python3
"""Music, SFX and loudness measures of a narrated mix, from the mix and its demucs stems.

Run with a python that has numpy, scipy, soundfile, librosa and pyloudnorm.
  audiocues.py --mix MIX.wav --stems STEMDIR --words WORDS.json --json OUT.json --csv CUES.csv
               [--fps 30] [--top 40] [--pad 0.03]

MIX.wav     the decoded mix (any rate, stereo or mono). WAV time t sits on frame round(t * fps):
            check the A/V offset of the source first (see evidence).
STEMDIR     stem_vocals.wav and stem_accomp.wav (tools/stems.py); stem_drums.wav and
            stem_other.wav are used when present.
WORDS.json  word timings ({"segments":[{"words":[{"start","end"}]}]}); words are never printed.

Writes OUT.json (levels in LUFS / LU / dBFS, onset counts, tempo, ducking) and CUES.csv (one line
per SFX cue candidate: frame, time, strength, band shares, whether the mix spectral-flux onset
detector of fidelity.py also fires within 2 frames, and whether it falls under speech).
"""
import argparse
import csv
import json

import librosa
import numpy as np
import pyloudnorm as pyln
import soundfile as sf
from scipy import ndimage
from scipy.signal import find_peaks, stft


def load(p, sr=None, mono=True):
    x, s = sf.read(p, dtype="float32", always_2d=True)
    if mono:
        x = x.mean(1)
    if sr and s != sr:
        x = librosa.resample(x.T if x.ndim > 1 else x, orig_sr=s, target_sr=sr).T
        s = sr
    return x, s


def lufs(x, sr):
    """BS.1770 gated integrated loudness of (n,) or (n, ch); None if under 0.4 s."""
    if len(x) < int(0.4 * sr):
        return None
    m = pyln.Meter(sr)
    v = m.integrated_loudness(x)
    return None if not np.isfinite(v) else round(float(v), 2)


def masked(x, sr, mask_t, keep):
    """Concatenate samples where the per-sample speech mask == keep."""
    idx = np.clip((np.arange(len(x)) / sr / mask_t[1]).astype(int), 0, len(mask_t[0]) - 1)
    return x[mask_t[0][idx] == keep]


def flux_onsets(x, sr, hop=512):
    """Same detector as fidelity.audio_onsets (mono, 22.05 kHz expected)."""
    _, _, Z = stft(x, fs=sr, nperseg=2048, noverlap=2048 - hop)
    S = np.log1p(10 * np.abs(Z))
    flux = np.concatenate([[0], np.maximum(0, np.diff(S, axis=1)).sum(0)])
    thr = ndimage.median_filter(flux, size=31) + 0.5 * flux.std()
    pk, _ = find_peaks(flux, height=thr, distance=max(1, int(0.05 * sr / hop)))
    return pk * hop / sr


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--mix", required=True)
    ap.add_argument("--stems", required=True)
    ap.add_argument("--words", required=True)
    ap.add_argument("--json", required=True)
    ap.add_argument("--csv", required=True)
    ap.add_argument("--fps", type=float, default=30.0)
    ap.add_argument("--top", type=int, default=40)
    ap.add_argument("--pad", type=float, default=0.03)
    a = ap.parse_args()
    fps = a.fps
    W = [w for s in json.load(open(a.words))["segments"] for w in s["words"]]

    mixs, sr = load(a.mix, mono=False)
    dur = len(mixs) / sr
    stems = {}
    for k in ("vocals", "accomp", "drums", "other", "bass"):
        try:
            stems[k] = load(f"{a.stems}/stem_{k}.wav", mono=False)[0]
        except Exception:
            pass
    # speech mask on a 10 ms grid
    dt = 0.01
    grid = np.zeros(int(dur / dt) + 1, bool)
    for w in W:
        grid[int(max(0, w["start"] - a.pad) / dt): int((w["end"] + a.pad) / dt) + 1] = True
    mk = (grid, dt)
    out = {"duration_s": round(dur, 3), "sr": sr, "speech_s": round(float(grid.sum() * dt), 2),
           "gap_s": round(float((~grid).sum() * dt), 2)}
    out["lufs"] = {"mix": lufs(mixs, sr)}
    for k in ("vocals", "accomp"):
        if k in stems:
            out["lufs"][k] = lufs(stems[k], sr)
            out["lufs"][k + "_under_speech"] = lufs(masked(stems[k], sr, mk, True), sr)
            out["lufs"][k + "_in_gaps"] = lufs(masked(stems[k], sr, mk, False), sr)
    L = out["lufs"]
    if L.get("accomp_under_speech") is not None and L.get("vocals_under_speech") is not None:
        out["bed_minus_voice_lu"] = round(L["accomp_under_speech"] - L["vocals_under_speech"], 2)
    if L.get("accomp_in_gaps") is not None and L.get("accomp_under_speech") is not None:
        out["bed_gap_minus_speech_lu"] = round(L["accomp_in_gaps"] - L["accomp_under_speech"], 2)

    # local ducking: accomp RMS in each gap >= 0.25 s vs the 0.5 s of speech either side
    acc = stems["accomp"].mean(1) if "accomp" in stems else None
    if acc is not None:
        hop = 441 if sr == 44100 else int(sr * 0.01)
        r = librosa.feature.rms(y=acc, frame_length=hop * 4, hop_length=hop)[0]
        rdb = 20 * np.log10(r + 1e-9)
        tt = np.arange(len(rdb)) * hop / sr
        sp = grid[np.clip((tt / dt).astype(int), 0, len(grid) - 1)]
        gaps, i = [], 0
        while i < len(sp):
            if not sp[i]:
                j = i
                while j < len(sp) and not sp[j]:
                    j += 1
                if (j - i) * hop / sr >= 0.25 and i > 0 and j < len(sp):
                    g = np.median(rdb[i:j])
                    side = np.concatenate([rdb[max(0, i - 50):i][sp[max(0, i - 50):i]], rdb[j:j + 50][sp[j:j + 50]]])
                    if len(side):
                        gaps.append((round(tt[i], 2), round(tt[j - 1], 2), round(float(g - np.median(side)), 2)))
                i = j
            else:
                i += 1
        out["gaps_ge_250ms"] = len(gaps)
        out["gap_minus_adjacent_speech_db"] = {"median": round(float(np.median([g[2] for g in gaps])), 2) if gaps else None,
                                               "p10": round(float(np.percentile([g[2] for g in gaps], 10)), 2) if gaps else None,
                                               "p90": round(float(np.percentile([g[2] for g in gaps], 90)), 2) if gaps else None}
        out["gaps"] = [{"start_f": int(round(g[0] * fps)), "end_f": int(round(g[1] * fps)), "delta_db": g[2]} for g in gaps]
        out["accomp_rms_dbfs_per_5s"] = [round(float(np.median(rdb[(tt >= t0) & (tt < t0 + 5)])), 1)
                                         for t0 in np.arange(0, dur, 5)]
        k = int(0.3 / (hop / sr))
        ker = np.ones(k) / k
        vr = librosa.feature.rms(y=stems["vocals"].mean(1), frame_length=hop * 4, hop_length=hop)[0]
        n = min(len(vr), len(r))
        sv = np.convolve(20 * np.log10(vr[:n] + 1e-9), ker, "same")
        sa = np.convolve(rdb[:n], ker, "same")
        out["corr_voice_env_bed_env_300ms"] = round(float(np.corrcoef(sv, sa)[0, 1]), 3)

    # tempo, onsets
    sr2 = 22050
    mix_m = librosa.resample(mixs.mean(1), orig_sr=sr, target_sr=sr2)
    out["onsets"] = {}
    envs = {}
    for name, y in (("mix", mix_m),) + tuple((k, librosa.resample(stems[k].mean(1), orig_sr=sr, target_sr=sr2))
                                            for k in ("accomp", "drums", "other", "vocals") if k in stems):
        oenv = librosa.onset.onset_strength(y=y, sr=sr2, hop_length=512)
        envs[name] = (y, oenv)
        tempo, beats = librosa.beat.beat_track(onset_envelope=oenv, sr=sr2, hop_length=512)
        on = librosa.onset.onset_detect(onset_envelope=oenv, sr=sr2, hop_length=512, units="time")
        o = oenv - oenv.mean()
        ac = np.correlate(o, o, "full")[len(o) - 1:]
        ac /= ac[0]
        lags = np.arange(len(ac)) * 512 / sr2
        sel = (lags > 0.3) & (lags < 1.5)
        j = int(np.argmax(ac[sel]))
        out["onsets"][name] = {"count": int(len(on)), "per_s": round(len(on) / dur, 2),
                               "beat_track_bpm": round(float(np.atleast_1d(tempo)[0]), 1),
                               "pulse_clarity": round(float(ac[sel][j]), 3), "pulse_lag_s": round(float(lags[sel][j]), 3)}
    mix_on = flux_onsets(mix_m, sr2)
    out["onsets"]["mix_fidelity_flux"] = {"count": int(len(mix_on))}

    # SFX cue candidates: strong accomp-stem onsets
    y, oenv = envs["accomp"]
    t = librosa.frames_to_time(np.arange(len(oenv)), sr=sr2, hop_length=512)
    pk = librosa.util.peak_pick(oenv, pre_max=6, post_max=6, pre_avg=20, post_avg=20,
                                delta=float(np.percentile(oenv, 75)), wait=6)
    pk = pk[np.argsort(oenv[pk])[::-1][: a.top]]
    S = np.abs(librosa.stft(y, n_fft=2048, hop_length=512))
    fr = librosa.fft_frequencies(sr=sr2, n_fft=2048)
    bands = [(0, 250), (250, 4000), (4000, sr2 / 2)]
    rows = []
    for i in sorted(pk):
        seg = S[:, i: i + 4].sum(1)
        tot = seg.sum() + 1e-9
        sh = [float(seg[(fr >= lo) & (fr < hi)].sum() / tot) for lo, hi in bands]
        f = int(round(t[i] * fps))
        rows.append({"cue": "", "frame": f, "t_s": round(float(t[i]), 3), "stem": "accomp",
                     "strength": round(float(oenv[i]), 2), "low": round(sh[0], 3), "mid": round(sh[1], 3), "high": round(sh[2], 3),
                     "mix_onset_within2": int(bool(np.any(np.abs(np.round(mix_on * fps) - f) <= 2))),
                     "in_speech": int(grid[min(len(grid) - 1, int(t[i] / dt))])})
    for k, r in enumerate(rows):
        r["cue"] = "S%02d" % (k + 1)
    with open(a.csv, "w", newline="") as f:
        w = csv.DictWriter(f, list(rows[0].keys()))
        w.writeheader()
        w.writerows(rows)
    out["cues"] = {"n": len(rows), "mix_onset_within2_share": round(float(np.mean([r["mix_onset_within2"] for r in rows])), 3)}
    json.dump(out, open(a.json, "w"), indent=1)
    print(json.dumps({k: v for k, v in out.items() if k not in ("gaps",)}, indent=None))


if __name__ == "__main__":
    main()
