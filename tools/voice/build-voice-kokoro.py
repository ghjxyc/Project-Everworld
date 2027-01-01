#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Everworld voice build pipeline — Kokoro-82M-v1.1-zh backend (offline, Apache-2.0).

  python tools/voice/build-voice-kokoro.py [--force] [--only=keeper,artisan] [--limit=N] [--dry]
                                           [--model-dir=DIR] [--out=DIR]

- Reads tools/voice/voice-script.json (single source of truth for voiced text and voices).
- Synthesises every line locally with Kokoro-82M-v1.1-zh (ONNX, fp16) via kokoro-onnx and
  misaki-fork's Mandarin G2P (ZHG2P). Nothing at game runtime calls any TTS service.
- The model weights are Apache-2.0; clips are generated offline and committed as static MP3s
  (24 kHz mono 48 kbps, same contract as the earlier edge-tts build), replacing the
  unlicensed-for-commercial-use edge-tts output (KNOWN_ISSUES KI-51).
- Verifies every clip is a real, non-silent MP3 (size + ffprobe duration + ffmpeg
  volumedetect max_volume) before it can enter the manifest.
- Writes public/audio/voice/<speaker>/<key>.mp3 and public/audio/voice/manifest.json plus
  tools/voice/voice-build-report.json.

Environment:
  KOKORO_MODEL_DIR   directory holding kokoro-v1.1-zh.fp16.onnx and voices-v1.1-zh.bin
                     (default: ~/.everworld-tools/kokoro/models)
  FFMPEG_BIN / FFPROBE_BIN  optional overrides
  KOKORO_MODEL_SHA256 / KOKORO_VOICES_SHA256  optional expected checksums (recorded in report)

Setup (uv):
  uv venv -p 3.12 .venv-voice
  uv pip install --python .venv-voice/Scripts/python.exe -r tools/voice/requirements-kokoro.txt
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import unicodedata
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
SCRIPT_FILE = HERE / "voice-script.json"
REPORT_FILE = HERE / "voice-build-report.json"
DEFAULT_OUT_DIR = ROOT / "public" / "audio" / "voice"
DEFAULT_MODEL_DIR = Path.home() / ".everworld-tools" / "kokoro" / "models"
MODEL_FILE = "kokoro-v1.1-zh.fp16.onnx"
VOICES_FILE = "voices-v1.1-zh.bin"

FFMPEG_BIN = os.environ.get("FFMPEG_BIN", "ffmpeg")
FFPROBE_BIN = os.environ.get("FFPROBE_BIN", "ffprobe")

# Audio contract shared with the runtime/test suite: 24 kHz mono MP3, 48 kbps.
MP3_SAMPLE_RATE = 24000
MP3_BITRATE = "48k"
TARGET_PEAK = 0.707  # ≈ -3 dBFS, matching the loudness range of the previous build

# Tokens Kokoro's Mandarin G2P cannot read on its own. speak_text() only rewrites the
# TTS input; the displayed text (and therefore the clip key) is never touched.
SPEAK_REPLACEMENTS = (
    ("×", "乘"),  # "星辉草 ×2" → "星辉草乘二"
    ("·", ""),    # "守夜残影·无相" → "守夜残影无相"（间隔号不在 G2P 词典里，会变成未知符号）
)
EN_PHONEMES = {
    "boss": "bˈɔs",
    "e": "ˈi",
}

_VOICE_CACHE: dict[str, int] | None = None


def normalize_voice_text(text: str) -> str:
    """NFC + collapse whitespace, mirroring tools/voice/build-voice.mjs normalizeVoiceText."""
    return re.sub(r"\s+", " ", unicodedata.normalize("NFC", str(text))).strip()


def fnv1a32(text: str) -> int:
    """Mirrors src/game/voice.ts fnv1a32 (UTF-16 code units, two bytes per unit)."""
    h = 0x811C9DC5
    data = text.encode("utf-16-le")
    for i in range(0, len(data), 2):
        unit = data[i] | (data[i + 1] << 8)
        h ^= unit & 0xFF
        h = (h * 0x01000193) & 0xFFFFFFFF
        h ^= (unit >> 8) & 0xFF
        h = (h * 0x01000193) & 0xFFFFFFFF
    return h


def voice_key(speaker: str, text: str) -> str:
    return f"{speaker}-{fnv1a32(f'{speaker}:{normalize_voice_text(text)}'):08x}"


def speak_text(text: str) -> str:
    out = text
    for src, dst in SPEAK_REPLACEMENTS:
        out = out.replace(src, dst)
    return out


def en_callable(word: str) -> str:
    hit = EN_PHONEMES.get(word.strip().lower())
    if hit:
        return hit
    # Unknown Latin token: drop it rather than feeding the model an out-of-vocab symbol.
    return ""


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as fp:
        for chunk in iter(lambda: fp.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def run(cmd: list[str], timeout_s: float = 120.0) -> subprocess.CompletedProcess:
    return subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=timeout_s)


def probe_duration(file: Path) -> float:
    try:
        r = run([FFPROBE_BIN, "-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", str(file)], 30)
        value = float((r.stdout or "").strip())
        return value if value > 0 else 0.0
    except Exception:
        return 0.0


def probe_max_volume(file: Path) -> tuple[float | None, float | None]:
    r = run([FFMPEG_BIN, "-hide_banner", "-i", str(file), "-af", "volumedetect", "-f", "null", "-"], 60)
    max_m = re.search(r"max_volume:\s*(-?[\d.]+)\s*dB", r.stderr or "")
    mean_m = re.search(r"mean_volume:\s*(-?[\d.]+)\s*dB", r.stderr or "")
    return (float(max_m.group(1)) if max_m else None, float(mean_m.group(1)) if mean_m else None)


def verify_clip(file: Path) -> dict:
    if not file.exists():
        return {"ok": False, "reason": "missing file"}
    size = file.stat().st_size
    if size < 1200:
        return {"ok": False, "reason": f"too small ({size} B)"}
    dur = probe_duration(file)
    if dur < 0.35:
        return {"ok": False, "reason": f"bad duration ({dur})"}
    vmax, _ = probe_max_volume(file)
    if vmax is None or vmax < -40:
        return {"ok": False, "reason": f"silent audio (max {vmax} dB)"}
    return {"ok": True, "duration": round(dur, 2), "bytes": size, "peakDb": vmax}


def trim_and_normalize(samples, sr: int):
    """Trim edge silence and peak-normalise so every speaker sits in one loudness range."""
    import numpy as np

    x = np.asarray(samples, dtype=np.float32)
    if x.size == 0:
        return x
    threshold = 0.004
    voiced = np.flatnonzero(np.abs(x) > threshold)
    if voiced.size:
        pad = int(0.04 * sr)
        start = max(0, int(voiced[0]) - pad)
        end = min(x.size, int(voiced[-1]) + pad)
        x = x[start:end]
    peak = float(np.max(np.abs(x))) if x.size else 0.0
    if peak > 1e-4:
        x = x * (TARGET_PEAK / peak)
    return np.clip(x, -1.0, 1.0)


def load_engine(model_dir: Path):
    import warnings

    warnings.filterwarnings("ignore")
    os.environ.setdefault("TOKENIZERS_PARALLELISM", "false")
    from kokoro_onnx import Kokoro
    from misaki import zh

    model_path = model_dir / MODEL_FILE
    voices_path = model_dir / VOICES_FILE
    for p in (model_path, voices_path):
        if not p.exists():
            raise FileNotFoundError(f"missing Kokoro asset: {p}")
    g2p = zh.ZHG2P(version="1.1", en_callable=en_callable)
    kokoro = Kokoro(str(model_path), str(voices_path))
    return g2p, kokoro, model_path, voices_path


def synthesize(entry: dict, cfg: dict, g2p, kokoro, out_dir: Path) -> dict:
    import numpy as np
    import soundfile as sf

    speech = speak_text(entry["text"])
    phonemes, _ = g2p(speech)
    if not phonemes or not phonemes.strip():
        return {"ok": False, "reason": "empty phonemes"}
    if "\u2753" in phonemes:
        return {"ok": False, "reason": "G2P left an unknown symbol (❓) in the phoneme string"}
    speed = float(cfg.get("speed", 1.0))
    voice = str(cfg.get("voice", ""))
    if not voice:
        return {"ok": False, "reason": "missing voice in script"}
    samples, sr = kokoro.create(phonemes, voice=voice, speed=speed, is_phonemes=True)
    samples = trim_and_normalize(samples, sr)
    speaker_dir = out_dir / entry["speaker"]
    speaker_dir.mkdir(parents=True, exist_ok=True)
    tmp_wav = speaker_dir / f".tmp-{entry['key']}.wav"
    tmp_mp3 = speaker_dir / f".tmp-{entry['key']}.mp3"
    try:
        sf.write(str(tmp_wav), samples, sr, subtype="PCM_16")
        r = run([
            FFMPEG_BIN, "-y", "-hide_banner", "-loglevel", "error",
            "-i", str(tmp_wav),
            "-ar", str(MP3_SAMPLE_RATE), "-ac", "1",
            "-c:a", "libmp3lame", "-b:a", MP3_BITRATE,
            "-id3v2_version", "3", "-metadata", f"title={entry['key']}",
            str(tmp_mp3),
        ], 60)
        if r.returncode != 0:
            return {"ok": False, "reason": f"ffmpeg exit {r.returncode}: {(r.stderr or '').strip()[:160]}"}
        check = verify_clip(tmp_mp3)
        if not check["ok"]:
            return check
        target = out_dir / entry["file"]
        if target.exists():
            target.unlink()
        shutil.move(str(tmp_mp3), str(target))
        return {"ok": True, **check}
    finally:
        for tmp in (tmp_wav, tmp_mp3):
            try:
                tmp.unlink()
            except FileNotFoundError:
                pass


def collect_lines(script: dict) -> list[dict]:
    lines: list[dict] = []
    seen: set[str] = set()
    for raw in script["lines"]:
        text = normalize_voice_text(raw["text"])
        speaker = str(raw["speaker"])
        key = voice_key(speaker, text)
        if key in seen:
            continue
        seen.add(key)
        lines.append({
            "key": key,
            "speaker": speaker,
            "kind": str(raw.get("kind", "dialogue")),
            "text": text,
            "file": f"{speaker}/{key}.mp3",
        })
    return lines


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--force", action="store_true", help="re-synthesise even if a verified clip exists")
    ap.add_argument("--only", default="", help="comma separated speakers")
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--dry", action="store_true")
    ap.add_argument("--model-dir", default=os.environ.get("KOKORO_MODEL_DIR", str(DEFAULT_MODEL_DIR)))
    ap.add_argument("--out", default=str(DEFAULT_OUT_DIR))
    args = ap.parse_args()

    only = [s.strip() for s in args.only.split(",") if s.strip()]
    out_dir = Path(args.out)
    model_dir = Path(args.model_dir)
    script = json.loads(SCRIPT_FILE.read_text(encoding="utf-8"))
    lines = collect_lines(script)
    selected = [l for l in lines if not only or l["speaker"] in only]

    if args.dry:
        print(f"[dry] {len(lines)} lines ({len(selected)} selected), speakers: {', '.join(script['voices'].keys())}")
        return 0

    out_dir.mkdir(parents=True, exist_ok=True)
    manifest_file = out_dir / "manifest.json"
    model_path = model_dir / MODEL_FILE
    voices_path = model_dir / VOICES_FILE
    if not model_path.exists() or not voices_path.exists():
        print(f"missing Kokoro assets under {model_dir}", file=sys.stderr)
        return 2

    t_load = time.time()
    g2p, kokoro, model_path, voices_path = load_engine(model_dir)
    print(f"[load] kokoro ready in {time.time() - t_load:.1f}s ({MODEL_FILE})", flush=True)

    # Existing verified entries for non-selected speakers survive partial rebuilds, but only
    # when they belong to the same generator (manifest.backend).
    previous = {"lines": {}}
    if manifest_file.exists():
        try:
            previous = json.loads(manifest_file.read_text(encoding="utf-8"))
        except Exception:
            previous = {"lines": {}}
    same_backend = previous.get("backend") == BACKEND_ID
    manifest_lines = dict(previous.get("lines", {})) if same_backend and only else {}

    failures: list[dict] = []
    built = skipped = 0
    todo: list[dict] = []
    for entry in selected:
        existing = out_dir / entry["file"]
        prev = manifest_lines.get(entry["key"])
        if (
            not args.force
            and prev
            and prev.get("file") == entry["file"]
            and prev.get("voice") == script["voices"].get(entry["speaker"], {}).get("voice")
            and existing.exists()
            and existing.stat().st_size == prev.get("bytes")
        ):
            skipped += 1
            continue
        todo.append(entry)
    if args.limit > 0:
        todo = todo[: args.limit]

    t0 = time.time()
    for index, entry in enumerate(todo, start=1):
        cfg = script["voices"].get(entry["speaker"], {})
        result = synthesize(entry, cfg, g2p, kokoro, out_dir)
        if result["ok"]:
            built += 1
            manifest_lines[entry["key"]] = {
                "file": entry["file"],
                "speaker": entry["speaker"],
                "kind": entry["kind"],
                "dur": result["duration"],
                "bytes": result["bytes"],
            }
            print(f"[ok] {entry['key']} {result['duration']}s {result['bytes']}B ({index}/{len(todo)})", flush=True)
        else:
            failures.append({"key": entry["key"], "speaker": entry["speaker"], "reason": result["reason"], "text": entry["text"]})
            print(f"[fail] {entry['key']} {result['reason']}", file=sys.stderr, flush=True)

    # Prune manifest entries whose files no longer exist.
    for key in list(manifest_lines.keys()):
        if not (out_dir / manifest_lines[key]["file"]).exists():
            del manifest_lines[key]

    manifest = {
        "schema": 1,
        "backend": BACKEND_ID,
        "generatedAt": time.strftime("%Y-%m-%dT%H:%M:%S.000Z", time.gmtime()),
        "baseUrl": "./audio/voice/",
        "voices": script["voices"],
        "lines": dict(sorted(manifest_lines.items())),
    }
    if not failures and not args.limit:
        manifest_file.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    by_speaker: dict[str, int] = {}
    by_kind: dict[str, int] = {}
    total_bytes = 0
    total_dur = 0.0
    for entry in manifest_lines.values():
        by_speaker[entry["speaker"]] = by_speaker.get(entry["speaker"], 0) + 1
        by_kind[entry["kind"]] = by_kind.get(entry["kind"], 0) + 1
        total_bytes += entry["bytes"]
        total_dur += entry["dur"]

    report = {
        "schema": 1,
        "backend": BACKEND_ID,
        "builtAt": time.strftime("%Y-%m-%dT%H:%M:%S.000Z", time.gmtime()),
        "generator": "Kokoro-82M-v1.1-zh (Apache-2.0, kokoro-onnx fp16 ONNX, offline) + ffmpeg/ffprobe verification",
        "model": {
            "file": MODEL_FILE,
            "sha256": sha256_file(model_path),
            "voicesFile": VOICES_FILE,
            "voicesSha256": sha256_file(voices_path),
            "license": "Apache-2.0",
        },
        "scriptLines": len(lines),
        "manifestLines": len(manifest_lines),
        "coverageComplete": all(l["key"] in manifest_lines for l in lines),
        "missing": [{"key": l["key"], "speaker": l["speaker"], "text": l["text"]} for l in lines if l["key"] not in manifest_lines],
        "bySpeaker": by_speaker,
        "byKind": by_kind,
        "totalBytes": total_bytes,
        "totalDurationSec": round(total_dur, 1),
        "avgBytesPerLine": round(total_bytes / len(manifest_lines)) if manifest_lines else 0,
        "voices": script["voices"],
        "thisRun": {"built": built, "skipped": skipped, "failures": failures, "elapsedSec": round(time.time() - t0, 1)},
    }
    if not failures and not args.limit:
        REPORT_FILE.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    digest = hashlib.sha256(json.dumps(manifest_lines, sort_keys=True, ensure_ascii=False).encode("utf-8")).hexdigest()[:16]
    print(f"manifest: {len(manifest_lines)} lines, {total_bytes / 1024:.1f} KB, {round(total_dur, 1)}s, sha256(16)={digest}")
    print(f"this run: built={built} skipped={skipped} failures={len(failures)} elapsed={time.time() - t0:.1f}s")
    if failures:
        print("FAILURES: " + json.dumps([{"key": f["key"], "reason": f["reason"]} for f in failures], ensure_ascii=False))
        return 1
    return 0


BACKEND_ID = "kokoro-82m-v1.1-zh"

if __name__ == "__main__":
    sys.exit(main())
