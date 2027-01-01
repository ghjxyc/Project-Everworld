# -*- coding: utf-8 -*-
"""Probe Kokoro v1.1-zh voices: synthesise one sentence per candidate, report duration + mean F0."""
import json
import os
import sys
import time

import numpy as np
import soundfile as sf

from kokoro_onnx import Kokoro
from misaki import zh

ROOT = os.environ.get("KOKORO_TOOLS_DIR", os.path.join(os.environ.get("LOCALAPPDATA", ""), ".everworld-tools", "kokoro"))
MODELS = os.environ.get("KOKORO_MODEL_DIR", os.path.join(ROOT, "models"))
OUT = os.path.join(ROOT, "probe_voices")
os.makedirs(OUT, exist_ok=True)

voices = np.load(MODELS + r"\voices-v1.1-zh.bin")
names = sorted(voices.files)
zf = [n for n in names if n.startswith("zf_")]
zm = [n for n in names if n.startswith("zm_")]
print("zf", len(zf), "zm", len(zm))

ref_f = "灯还亮着，路就还在。你先歇一歇，再往前走。"
ref_m = "灯还亮着，路就还在。你先歇一歇，再往前走。"


def pick(lst, k):
    idx = np.linspace(0, len(lst) - 1, k).round().astype(int)
    return [lst[i] for i in sorted(set(idx))]


def mean_f0(x, sr):
    """Autocorrelation pitch on 40ms frames, 60-400 Hz, voiced frames only."""
    frame = int(0.04 * sr)
    hop = int(0.02 * sr)
    lo, hi = int(sr / 400), int(sr / 60)
    f0s = []
    for start in range(0, len(x) - frame, hop):
        seg = x[start:start + frame].astype(np.float64)
        seg = seg - seg.mean()
        rms = np.sqrt((seg ** 2).mean())
        if rms < 0.02:
            continue
        ac = np.correlate(seg, seg, mode="full")[frame - 1:]
        ac = ac / (ac[0] + 1e-9)
        lag = lo + int(np.argmax(ac[lo:hi]))
        if ac[lag] > 0.55:
            f0s.append(sr / lag)
    return float(np.median(f0s)) if f0s else 0.0


g2p = zh.ZHG2P(version="1.1")
kokoro = Kokoro(MODELS + r"\kokoro-v1.1-zh.fp16.onnx", MODELS + r"\voices-v1.1-zh.bin")

cands = pick(zf, 10) + pick(zm, 10)
out = []
for v in cands:
    text = ref_f if v.startswith("zf_") else ref_m
    ph, _ = g2p(text)
    t0 = time.time()
    samples, sr = kokoro.create(ph, voice=v, speed=1.0, is_phonemes=True)
    dt = time.time() - t0
    dur = len(samples) / sr
    f0 = mean_f0(samples, sr)
    sf.write(os.path.join(OUT, f"{v}.wav"), samples, sr)
    row = {"voice": v, "dur": round(dur, 2), "f0": round(f0, 1), "ratio": round(dt / dur, 2)}
    out.append(row)
    print(json.dumps(row), flush=True)

with open(os.path.join(OUT, "probe.json"), "w", encoding="utf-8") as f:
    json.dump(out, f, ensure_ascii=False, indent=2)
print("done")
