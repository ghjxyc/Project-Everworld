#!/usr/bin/env python3
"""
Everworld BGM generator (v1.10.0) — runs inside the ACE-Step 1.5 environment.

ACE-Step 1.5 is NOT a dependency of the game build. It lives outside the repository
(default: C:\\Users\\24818\\.everworld-tools\\ACE-Step-1.5, see tools/music/README.md).
This script only *renders raw candidates* into a scratch directory; the conversion to
shipped MP3s (loudness, fades, bitrate, manifest) is done by tools/music/build-music.py
with plain ffmpeg, so the repository build never needs torch/CUDA.

Usage (from the repository root):
  <ace-venv-python> tools/music/generate-music.py \
      --plan tools/music/music-plan.json \
      --raw C:\\Users\\24818\\.everworld-tools\\music\\raw \
      [--engine C:\\Users\\24818\\.everworld-tools\\ACE-Step-1.5] [--only title,boss] [--candidates 2]

Output: <raw>/<trackId>__s<seed>.flac for every candidate (seed, seed+1, ...).
Model: acestep-v15-turbo (DiT-only; the 5 Hz LM is disabled, caption/BPM/key/duration
come from the plan). Deterministic for a fixed seed + plan.
"""
import argparse
import json
import os
import shutil
import sys
import time
from pathlib import Path

DEFAULT_ROOT = Path(os.environ.get("EVERWORLD_TOOLS", r"C:\Users\24818\.everworld-tools"))


def main() -> int:
    ap = argparse.ArgumentParser(description="Render Everworld BGM candidates with ACE-Step 1.5 (DiT-only).")
    ap.add_argument("--plan", default=str(Path(__file__).resolve().parent / "music-plan.json"))
    ap.add_argument("--raw", default=str(DEFAULT_ROOT / "music" / "raw"))
    ap.add_argument("--engine", default=os.environ.get("ACESTEP_ROOT", str(DEFAULT_ROOT / "ACE-Step-1.5")))
    ap.add_argument("--only", default="", help="comma separated track ids")
    ap.add_argument("--candidates", type=int, default=1, help="render N seeds per track: seed .. seed+N-1")
    ap.add_argument("--device", default="cuda")
    ap.add_argument("--steps", type=int, default=0, help="override plan.engine.inferenceSteps")
    ap.add_argument("--skip-existing", action="store_true")
    ap.add_argument("--no-offload", action="store_true",
                    help="keep text encoder / DiT / VAE resident on the GPU (needs several GB of free VRAM); "
                         "default is offload-to-CPU one-model-at-a-time, which is what 8 GB laptop GPUs need")
    args = ap.parse_args()

    plan = json.loads(Path(args.plan).read_text(encoding="utf-8"))
    engine_cfg = plan.get("engine", {})
    steps = args.steps or int(engine_cfg.get("inferenceSteps", 8))
    config_path = str(engine_cfg.get("config", "acestep-v15-turbo"))
    engine = Path(args.engine).resolve()
    if not (engine / "acestep").is_dir():
        print(f"[fatal] ACE-Step checkout not found at {engine}", file=sys.stderr)
        return 2
    raw_dir = Path(args.raw).resolve()
    raw_dir.mkdir(parents=True, exist_ok=True)
    save_dir = raw_dir / "_sessions"
    save_dir.mkdir(exist_ok=True)

    # Keep every network/hub call offline during rendering; models are already on disk.
    os.environ.setdefault("ACESTEP_CHECKPOINTS_DIR", str(engine / "checkpoints"))
    os.environ.setdefault("ACESTEP_INIT_LLM", "false")
    os.environ.setdefault("ACESTEP_DOWNLOAD_SOURCE", "modelscope")
    os.environ.setdefault("HF_HUB_OFFLINE", "1")
    os.environ.setdefault("TRANSFORMERS_OFFLINE", "1")
    for var in ("http_proxy", "https_proxy", "HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY"):
        os.environ.pop(var, None)
    sys.path.insert(0, str(engine))

    import torch  # noqa: F401  (imported early so CUDA errors surface before model init)
    from acestep.handler import AceStepHandler
    from acestep.inference import GenerationConfig, GenerationParams, generate_music

    print(f"[init] torch {torch.__version__} cuda={torch.cuda.is_available()} "
          f"device={torch.cuda.get_device_name(0) if torch.cuda.is_available() else 'cpu'}", flush=True)
    dit = AceStepHandler()
    t0 = time.time()
    # On an 8 GB RTX 5060 Laptop the resident layout leaves only ~0.8 GB free, which trips the
    # generator's own VRAM pre-flight for tracks longer than ~56 s; the official pipeline default for
    # this GPU tier is offload_to_cpu + offload_dit_to_cpu (one model on the GPU at a time).
    offload = (not args.no_offload) and bool(engine_cfg.get("offloadToCpu", True))
    print(f"[init] offload_to_cpu={offload} offload_dit_to_cpu={offload}", flush=True)
    msg, ok = dit.initialize_service(project_root=str(engine), config_path=config_path, device=args.device,
                                     offload_to_cpu=offload, offload_dit_to_cpu=offload)
    print(f"[init] initialize_service ok={ok} in {time.time() - t0:.1f}s: {msg}", flush=True)
    if not ok:
        return 3

    wanted = {t.strip() for t in args.only.split(",") if t.strip()}
    summary = []
    failures = []
    for track in plan["tracks"]:
        tid = track["id"]
        if wanted and tid not in wanted:
            continue
        base_seed = int(track.get("seed", 1000))
        for i in range(max(1, args.candidates)):
            seed = base_seed + i
            target = raw_dir / f"{tid}__s{seed}.flac"
            if args.skip_existing and target.exists() and target.stat().st_size > 100_000:
                print(f"[skip] {target.name}", flush=True)
                continue
            t1 = time.time()
            params = GenerationParams(
                caption=str(track["caption"]),
                lyrics="[Instrumental]",
                instrumental=True,
                bpm=int(track["bpm"]),
                keyscale=str(track.get("keyscale", "")),
                timesignature=str(track.get("timesignature", 4)),
                duration=float(track["duration"]),
                inference_steps=steps,
                seed=seed,
                thinking=False,
                use_cot_metas=False,
                use_cot_caption=False,
                use_cot_language=False,
                enable_normalization=False,
            )
            config = GenerationConfig(
                batch_size=1,
                use_random_seed=False,
                seeds=[seed],
                audio_format="flac",
                allow_lm_batch=False,
            )
            try:
                result = generate_music(dit, None, params, config, save_dir=str(save_dir))
            except Exception as exc:  # keep going with the other tracks
                failures.append({"id": tid, "seed": seed, "error": repr(exc)})
                print(f"[fail] {tid} seed={seed}: {exc!r}", flush=True)
                continue
            audio_path = ""
            if getattr(result, "audios", None):
                audio_path = str(result.audios[0].get("path") or "")
            ok_flag = bool(getattr(result, "success", False)) and audio_path and Path(audio_path).is_file()
            if not ok_flag:
                err = getattr(result, "error", "") or getattr(result, "status_message", "") or "no audio path"
                failures.append({"id": tid, "seed": seed, "error": str(err)})
                print(f"[fail] {tid} seed={seed}: {err}", flush=True)
                continue
            shutil.copyfile(audio_path, target)
            elapsed = round(time.time() - t1, 1)
            size = target.stat().st_size
            print(f"[ok] {tid} seed={seed} {elapsed}s -> {target.name} ({size / 1024:.0f} KB)", flush=True)
            summary.append({"id": tid, "seed": seed, "file": target.name, "bytes": size, "elapsedSec": elapsed})

    print(f"[done] rendered={len(summary)} failures={len(failures)}", flush=True)
    if failures:
        for f in failures:
            print(f"[fail-detail] {f}", flush=True)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
