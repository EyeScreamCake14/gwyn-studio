#!/usr/bin/env python3
"""Word-timed transcript with faster-whisper, fed a numpy array.

faster-whisper's PyAV loader crashes in this container ("unexpected keyword
argument 'metadata_errors'"), so the WAV is read with the standard library and
passed as float32 samples.

Usage:
  asr.py IN16K.wav OUT.json [--model medium.en] [--beam 5] [--no-vad]

IN16K.wav must be 16 kHz mono 16-bit PCM (ffmpeg -ac 1 -ar 16000).
OUT.json has the shape captions.mjs reads:
  {"model":…, "segments":[{"start","end","words":[{"word","start","end","probability"}]}], …}
Segment text is not written; words carry the text. Prints counts and timings only.
"""
import argparse
import json
import time
import wave

import numpy as np


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("wav")
    ap.add_argument("out")
    ap.add_argument("--model", default="medium.en")
    ap.add_argument("--beam", type=int, default=5)
    ap.add_argument("--no-vad", action="store_true")
    a = ap.parse_args()
    from faster_whisper import WhisperModel

    w = wave.open(a.wav, "rb")
    assert w.getframerate() == 16000 and w.getnchannels() == 1 and w.getsampwidth() == 2, "need 16 kHz mono s16"
    x = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
    t0 = time.time()
    m = WhisperModel(a.model, device="cpu", compute_type="int8")
    t1 = time.time()
    segs, info = m.transcribe(x, word_timestamps=True, vad_filter=not a.no_vad, beam_size=a.beam, language="en")
    res = {"model": a.model, "compute_type": "int8", "vad_filter": not a.no_vad, "beam_size": a.beam,
           "duration": info.duration, "segments": []}
    for s in segs:
        res["segments"].append({"start": round(s.start, 3), "end": round(s.end, 3),
                                "words": [{"word": q.word, "start": round(q.start, 3), "end": round(q.end, 3),
                                           "probability": round(q.probability, 4)} for q in (s.words or [])]})
    t2 = time.time()
    res["load_s"] = round(t1 - t0, 1)
    res["transcribe_s"] = round(t2 - t1, 1)
    json.dump(res, open(a.out, "w"), indent=1)
    ws = [q for s in res["segments"] for q in s["words"]]
    low = sum(1 for q in ws if q["probability"] < 0.6)
    print(f"model {a.model} load_s {res['load_s']} transcribe_s {res['transcribe_s']} segments {len(res['segments'])} "
          f"words {len(ws)} low_prob_lt0.6 {low} first {ws[0]['start'] if ws else None} last_end {ws[-1]['end'] if ws else None}")


if __name__ == "__main__":
    main()
