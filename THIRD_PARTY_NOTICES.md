# Third-Party Notices — Project Everworld

This file lists third-party software, open-source models and license terms relevant to the
shipped build of Project Everworld (v2.0.0). The game source code is MIT-licensed (`LICENSE`);
the game content (story, characters, world, art, audio, names) is separately licensed
(`CONTENT-LICENSE.md`).

Last updated: 2027-01-01

---

## 1. Redistributed in the production bundle

### Three.js (including `examples/jsm/loaders/GLTFLoader.js`)

- Project: <https://github.com/mrdoob/three.js>
- Version: `three@0.188.x`
- License: **MIT**

```
The MIT License

Copyright © 2010-2026 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```

---

## 2. Offline asset production (models / tools are NOT shipped)

The following open-source models and tools were used **offline on the developer's machine**
to generate audio assets that ship with the game. No model weights, Python packages or
inference code are included in the repository or the deployed build; the game makes **no
network requests to any AI service at runtime**. The generated audio (voice lines and music)
is part of the game content and is covered by `CONTENT-LICENSE.md`.

### Kokoro-82M (v1.1-zh) — character voice lines

- Project: <https://huggingface.co/hexgrad/Kokoro-82M> / <https://github.com/thewh1teagle/kokoro-onnx>
- Model: `kokoro-v1.1-zh.fp16.onnx` + `voices-v1.1-zh.bin` (not redistributed in this repo)
- License: **Apache License 2.0** — <https://www.apache.org/licenses/LICENSE-2.0>
- Inference helper libraries used offline: `kokoro-onnx` (MIT), `misaki-fork[zh]` (Apache-2.0)
- Output: 131 Chinese voice clips under `public/audio/voice/` (4,946,214 B total),
  generated from the script `tools/voice/voice-script.json` by `tools/voice/build-voice-kokoro.py`.
- Disclosure: the voice audio is **AI-generated synthetic speech**; no human voice actor
  recording is included.

### ACE-Step 1.5 (`acestep-v15-turbo`) — looping background music

- Project: <https://github.com/ACE-Step/ACE-Step-1.5>
- Model: `acestep-v15-turbo` checkpoint + `vae` + `Qwen3-Embedding-0.6B` text encoder
  (checkpoints are not redistributed in this repo)
- License: **MIT** (code and weights)
- Output: 6 instrumental tracks under `public/audio/music/` (2,884,381 B / 360.0 s total),
  generated from `tools/music/music-plan.json` by `tools/music/generate-music.py`, then
  trimmed and loudness-normalized with `ffmpeg` (`tools/music/build-music.py`).
- Disclosure: the music is **AI-generated instrumental audio**; no third-party samples
  or human-performed recordings are included.

> Provenance details and SHA-256 checksums of the model files used offline are recorded in
> `ASSET_MANIFEST.md` §3.1 and `tools/voice/voice-build-report.json` /
> `tools/music/music-build-report.json`.

---

## 3. Original assets created for this project

- 8 GLB 3D models under `public/assets/models/` — authored by the project with the
  procedural generator in `tools/assetgen/` (author-owned; no external models or textures).
- All terrain, vegetation, sky, weather, VFX, UI icons and WebAudio-synthesized sound
  effects are generated procedurally by the game's own code at runtime.
- No external fonts, textures, image assets, sound samples or third-party art are shipped.

---

## 4. Development toolchain (NOT redistributed in the build)

Used at build / test time only; not part of `dist/`:

| Package | License |
| --- | --- |
| Vite / Rolldown | MIT |
| TypeScript | Apache-2.0 |
| Vitest | MIT |
| ESLint, typescript-eslint, @eslint/js, globals | MIT / Apache-2.0 |
| playwright-core | Apache-2.0 |
| @types/three, @types/node | MIT |

## 5. Reporting a licensing concern

If you believe any material in this repository infringes your rights, please open an issue at
<https://github.com/ghjxyc/Project-Everworld/issues> or contact the repository owner via GitHub;
we will review and respond promptly.
