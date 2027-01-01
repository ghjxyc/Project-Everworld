#!/usr/bin/env python3
"""
Everworld BGM builder (v1.10.0) — raw ACE-Step FLAC -> shipped looping MP3s.

This step needs ONLY python + ffmpeg/ffprobe (no torch, no ACE-Step install):
  1. reads tools/music/music-plan.json (+ raw renders from tools/music/generate-music.py)
  2. trims each track to `trimTo` seconds, fades in/out, normalises loudness (EBU R128
     two-pass loudnorm) and encodes a joint-stereo MP3 at the plan bitrate
  3. ffprobe/volumedetect verification of every file
  4. writes public/audio/music/<id>.mp3, public/audio/music/manifest.json and
     tools/music/music-build-report.json

Usage:
  python tools/music/build-music.py [--plan ...] [--raw C:\\Users\\24818\\.everworld-tools\\music\\raw]
                                    [--out public/audio/music] [--only id1,id2]
"""
import argparse
import hashlib
import json
import re
import shutil
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_RAW = Path(r"C:\Users\24818\.everworld-tools\music\raw")
BACKEND_ID = "ace-step-1.5-turbo+ffmpeg"


def run(cmd):
    return subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, encoding="utf-8", errors="replace")


def ffprobe_json(path: Path) -> dict:
    r = run(["ffprobe", "-v", "error", "-show_format", "-show_streams", "-of", "json", str(path)])
    if r.returncode != 0:
        raise RuntimeError(f"ffprobe failed for {path}: {r.stderr.strip()[:300]}")
    return json.loads(r.stdout)


def loudnorm_measure(src: Path, pre_filter: str, target: dict) -> dict:
    af = f"{pre_filter},loudnorm=I={target['I']}:TP={target['TP']}:LRA={target['LRA']}:print_format=json"
    r = run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(src), "-af", af, "-f", "null", "-"])
    if r.returncode != 0:
        raise RuntimeError(f"loudnorm measure failed for {src}: {r.stderr.strip()[-400:]}")
    blocks = re.findall(r"\{[^{}]*\"input_i\"[^{}]*\}", r.stderr)
    if not blocks:
        raise RuntimeError(f"loudnorm measure returned no JSON for {src}")
    return json.loads(blocks[-1])


def volumedetect(path: Path) -> dict:
    r = run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(path), "-af", "volumedetect", "-f", "null", "-"])
    txt = r.stderr
    mean = re.search(r"mean_volume:\s*(-?[0-9.]+) dB", txt)
    peak = re.search(r"max_volume:\s*(-?[0-9.]+) dB", txt)
    return {
        "meanDb": float(mean.group(1)) if mean else None,
        "maxDb": float(peak.group(1)) if peak else None,
    }


def pick_source(raw: Path, track: dict) -> Path:
    tid = track["id"]
    take = track.get("take")
    if take is not None:
        p = raw / f"{tid}__s{int(take)}.flac"
        if p.is_file():
            return p
    p = raw / f"{tid}.flac"
    if p.is_file():
        return p
    cands = sorted(raw.glob(f"{tid}__s*.flac"))
    if cands:
        return cands[0]
    raise FileNotFoundError(f"no raw render for '{tid}' in {raw} (run tools/music/generate-music.py first)")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--plan", default=str(Path(__file__).resolve().parent / "music-plan.json"))
    ap.add_argument("--raw", default=str(DEFAULT_RAW))
    ap.add_argument("--out", default=str(ROOT / "public" / "audio" / "music"))
    ap.add_argument("--report", default=str(Path(__file__).resolve().parent / "music-build-report.json"))
    ap.add_argument("--only", default="")
    args = ap.parse_args()

    if not shutil.which("ffmpeg") or not shutil.which("ffprobe"):
        print("[fatal] ffmpeg/ffprobe not found on PATH", file=sys.stderr)
        return 2

    plan_bytes = Path(args.plan).read_bytes()
    plan = json.loads(plan_bytes.decode("utf-8"))
    enc = plan.get("encode", {})
    bitrate = str(enc.get("bitrate", "64k"))
    sample_rate = int(enc.get("sampleRate", 44100))
    channels = int(enc.get("channels", 2))
    tp = float(enc.get("tp", -1.5))
    lra = float(enc.get("lra", 11))
    raw = Path(args.raw)
    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)
    wanted = {t.strip() for t in args.only.split(",") if t.strip()}

    manifest_path = out_dir / "manifest.json"
    old_manifest = {}
    if manifest_path.is_file():
        try:
            old_manifest = json.loads(manifest_path.read_text(encoding="utf-8")).get("tracks", {})
        except Exception:
            old_manifest = {}
    report_path = Path(args.report)
    old_report = {}
    if report_path.is_file():
        try:
            old_report = json.loads(report_path.read_text(encoding="utf-8"))
        except Exception:
            old_report = {}
    tracks_state = {
        t["id"]: t for t in old_report.get("tracks", []) if isinstance(t, dict) and t.get("id")
    }

    failures = []
    for track in plan["tracks"]:
        tid = track["id"]
        if wanted and tid not in wanted:
            continue
        try:
            src = pick_source(raw, track)
            trim = float(track.get("trimTo") or track["duration"])
            fade_in = float(track.get("fadeIn", 0.8))
            fade_out = float(track.get("fadeOut", 2.4))
            lufs = float(track.get("lufs", -18.0))
            pre = (
                f"atrim=0:{trim:.3f},asetpts=PTS-STARTPTS,"
                f"afade=t=in:st=0:d={fade_in:.3f},"
                f"afade=t=out:st={max(0.0, trim - fade_out):.3f}:d={fade_out:.3f}"
            )
            target = {"I": lufs, "TP": tp, "LRA": lra}
            m = loudnorm_measure(src, pre, target)
            af2 = (
                f"{pre},loudnorm=I={lufs}:TP={tp}:LRA={lra}:"
                f"measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}:"
                f"measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true:print_format=summary"
            )
            out_file = out_dir / f"{tid}.mp3"
            tmp_file = out_dir / f".{tid}.tmp.mp3"
            r = run([
                "ffmpeg", "-hide_banner", "-nostats", "-y", "-i", str(src), "-vn",
                "-af", af2, "-map_metadata", "-1",
                "-c:a", "libmp3lame", "-b:a", bitrate, "-ar", str(sample_rate), "-ac", str(channels),
                "-id3v2_version", "3",
                "-metadata", f"title={track['title']}",
                "-metadata", "artist=Project Everworld",
                "-metadata", f"album=Everworld OST ({tid})",
                "-metadata", "comment=AI-generated instrumental BGM, ACE-Step 1.5 (MIT), see tools/music",
                str(tmp_file),
            ])
            if r.returncode != 0:
                raise RuntimeError(f"ffmpeg encode failed: {r.stderr.strip()[-400:]}")
            tmp_file.replace(out_file)

            info = ffprobe_json(out_file)
            dur = float(info["format"]["duration"])
            size = out_file.stat().st_size
            vol = volumedetect(out_file)
            if size < 30_000:
                raise RuntimeError(f"encoded file suspiciously small: {size} bytes")
            if abs(dur - trim) > 0.6:
                raise RuntimeError(f"duration drift: expected {trim:.1f}s got {dur:.2f}s")
            digest = hashlib.sha256(out_file.read_bytes()).hexdigest()
            tracks_state[tid] = {
                "id": tid,
                "title": track["title"],
                "use": track.get("use", ""),
                "file": f"{tid}.mp3",
                "dur": round(dur, 2),
                "bytes": size,
                "bitrate": bitrate,
                "sampleRate": sample_rate,
                "channels": channels,
                "lufsTarget": lufs,
                "loudnessIn": float(m["input_i"]),
                "meanDb": vol["meanDb"],
                "maxDb": vol["maxDb"],
                "source": src.name,
                "sourceBytes": src.stat().st_size,
                "sha256": digest,
                "caption": track["caption"],
                "bpm": track["bpm"],
                "keyscale": track.get("keyscale", ""),
                "seed": track.get("seed"),
                "take": track.get("take", track.get("seed")),
            }
            print(f"[ok] {tid}: {dur:.2f}s {size} B mean={vol['meanDb']}dB max={vol['maxDb']}dB lufs_in={m['input_i']}", flush=True)
        except Exception as exc:
            failures.append({"id": tid, "error": str(exc)})
            print(f"[fail] {tid}: {exc}", file=sys.stderr, flush=True)

    # Manifest: ordered by plan; only tracks that exist on disk.
    manifest_tracks = {}
    ordered_ids = [t["id"] for t in plan["tracks"]]
    ids = ordered_ids + [k for k in old_manifest if k not in ordered_ids]
    for tid in ids:
        st = tracks_state.get(tid)
        if not st:
            continue
        fp = out_dir / st["file"]
        if not fp.is_file():
            continue
        manifest_tracks[tid] = {
            "file": st["file"],
            "title": st["title"],
            "dur": st["dur"],
            "bytes": st["bytes"],
        }
    manifest = {
        "schema": 1,
        "generatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "baseUrl": "./audio/music/",
        "backend": BACKEND_ID,
        "license": "AI-generated with ACE-Step 1.5 (MIT); see ASSET_MANIFEST.md",
        "tracks": manifest_tracks,
    }
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    ordered_state = [tracks_state[tid] for tid in ids if tid in tracks_state and (out_dir / tracks_state[tid]["file"]).is_file()]
    report = {
        "schema": 1,
        "backend": BACKEND_ID,
        "builtAt": manifest["generatedAt"],
        "generator": "ACE-Step 1.5 acestep-v15-turbo (DiT-only, 8 steps, MIT) + ffmpeg two-pass loudnorm + libmp3lame",
        "plan": {"file": "tools/music/music-plan.json", "sha256": hashlib.sha256(plan_bytes).hexdigest()},
        "model": plan.get("engine", {}),
        "encode": enc,
        "trackCount": len(ordered_state),
        "totalBytes": sum(t["bytes"] for t in ordered_state),
        "totalDurationSec": round(sum(t["dur"] for t in ordered_state), 2),
        "tracks": ordered_state,
        "lastRun": {
            "only": sorted(wanted),
            "failures": failures,
        },
    }
    report_path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"manifest: {len(manifest_tracks)} tracks, {report['totalBytes']} B, {report['totalDurationSec']}s", flush=True)
    if failures:
        for f in failures:
            print(f"[fail-detail] {f}", flush=True)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
