#!/usr/bin/env python3
"""Split a stereo mix into demucs stems (htdemucs, CPU). Analysis only: stems are
never build inputs (prompt rule 5).

Usage (run with a python that has demucs, torch, soundfile):
  stems.py IN44k_stereo.wav OUTDIR

Writes OUTDIR/stem_{drums,bass,other,vocals}.wav and stem_accomp.wav (= sum of the
non-vocal stems). Prints the sources, the sample rate and the seconds taken.
"""
import sys
import time

import soundfile as sf
import torch
from demucs.apply import apply_model
from demucs.pretrained import get_model


def main():
    src, outdir = sys.argv[1], sys.argv[2]
    t0 = time.time()
    m = get_model("htdemucs")
    m.eval()
    x, sr = sf.read(src, dtype="float32", always_2d=True)
    assert sr == m.samplerate, (sr, m.samplerate)
    wav = torch.from_numpy(x.T.copy())
    ref = wav.mean(0)
    mu, sd = ref.mean(), ref.std()
    torch.manual_seed(0)
    with torch.no_grad():
        out = apply_model(m, ((wav - mu) / sd)[None], device="cpu", shifts=1, split=True, overlap=0.25,
                          progress=False)[0]
    out = out * sd + mu
    for name, s in zip(m.sources, out):
        sf.write(f"{outdir}/stem_{name}.wav", s.numpy().T, sr)
    voc = out[m.sources.index("vocals")]
    sf.write(f"{outdir}/stem_accomp.wav", (out.sum(0) - voc).numpy().T, sr)
    print("sources", m.sources, "sr", sr, "sep_s", round(time.time() - t0, 1))


if __name__ == "__main__":
    main()
