# 语音资源管线（`public/audio/voice/`）

131 条普通话语音（6 个说话人：keeper 55 / artisan 28 / ranger 33 / boss-mire 5 / boss-frost 5 / boss-gate 5）全部是**离线生成的静态 MP3**，随仓库提交、随 GitHub Pages 发布；游戏运行时不调用任何 TTS 服务，npm 构建也不依赖这里的工具。

| 项 | 当前管线（v1.10.0 起） | 旧管线（v1.9.0，已停用） |
| --- | --- | --- |
| 生成器 | `tools/voice/build-voice-kokoro.py` | `tools/voice/build-voice.mjs` |
| 引擎 | Kokoro-82M-v1.1-zh（ONNX fp16，`kokoro-onnx` + `misaki-fork[zh]` 普通话音素） | `edge-tts` 调用 Microsoft Edge 在线神经语音 |
| 授权 | Apache-2.0（模型权重与推理库） | 非商用正式接口，无再分发授权（KI-51，已解决） |
| 入口 | `npm run voice:build` → `tools/voice/run-kokoro.mjs` → venv Python | `npm run voice:build:legacy` |

## 产物与契约

- `tools/voice/voice-script.json` 是唯一事实来源：每行 `{ speaker, kind, text, key, file }`；`voices` 块给出每个说话人的 `{ engine, voice, speed, label }`。
- clip key = `<speaker>-<fnv1a32("{speaker}:{NFC文本}")>`（UTF-16 码元、两字节/单元，与 `src/game/voice.ts` 一致）；文件 `public/audio/voice/<speaker>/<key>.mp3`。
- 编码：24 kHz 单声道 MP3 48 kbps（ID3v2.3，`-metadata title=<key>`），trim 后峰值归一到 0.707（≈ -3 dBFS），写入前经 ffprobe 时长（≥0.35 s）与 `volumedetect` 最大电平（≥ -40 dB）校验。
- `public/audio/voice/manifest.json`（`schema/backend/baseUrl/voices/lines`）与 `tools/voice/voice-build-report.json` 由脚本写出；`tests/phase16.test.ts` 校验 131 条、大小、时长、总字节（>4.5 MB）与总时长（>780 s）。

## 生成环境（仓库外，不进入 npm 依赖）

```powershell
$tools = "$env:LOCALAPPDATA\.everworld-tools\kokoro"
uv venv -p 3.12 "$tools\venv"
uv pip install --python "$tools\venv\Scripts\python.exe" -r tools/voice/requirements-kokoro.txt
New-Item -ItemType Directory -Force "$tools\models" | Out-Null
# 模型（GitHub release thewh1teagle/kokoro-onnx 的 model-files-v1.1）：
#   kokoro-v1.1-zh.fp16.onnx  (163,528,759 B, sha256 a628ea5d6fbde96d1a85f691a6a00847829937f9e488021ba2c5359bc6ea08b5)
#   voices-v1.1-zh.bin        (53,815,880 B, sha256 14cb6186c99e4f6016871405f62046c5df863ae27465cbdc4ee08be7dd703acd)
# 另需系统 ffmpeg / ffprobe。
```

## 用法

```powershell
npm run voice:build                 # 增量：已有文件且大小变动的才重渲染
npm run voice:build -- --force      # 全量重渲染 131 条（CPU 约 5–6 分钟，0.2–0.35× 实时）
npm run voice:build -- --only=keeper,boss-gate --force
npm run voice:build -- --dry        # 只列计划
```

环境变量：`KOKORO_PYTHON`（覆盖 venv 路径）、`KOKORO_MODEL_DIR`（覆盖模型目录）、`FFMPEG_BIN` / `FFPROBE_BIN`。

## G2P 注意点

Kokoro 的普通话 G2P 读不了 `×` 与间隔号 `·`，英文/字母需要音素表。`build-voice-kokoro.py` 的 `speak_text()` 只改写送进 TTS 的文本，**显示文本与 key 不变**：

- `×` → `乘`（随后由 cn2an 读成中文数字，如「星辉草 ×2」→「星辉草乘二」）
- `·` → 去掉（「守夜残影·无相」→「守夜残影无相」）
- `EN_PHONEMES`：`boss → bˈɔs`、`e → ˈi`
- 若音素串里仍出现 G2P 未知符号 `❓`，该条直接判失败并计入 `failures`，不会静默写入半成品。

## 声线表（`voice-script.json` → `voices`）

| speaker | voice | speed | 说明 |
| --- | --- | --- | --- |
| keeper | `zf_099` | 0.90 | 岑岚 · 星岚守望者（沉稳温和的女声） |
| artisan | `zm_014` | 0.88 | 闻砚 · 星岚匠人（年轻沉稳的男声） |
| ranger | `zm_100` | 1.00 | 云朔 · 巡林人（爽朗风尘的男声） |
| boss-mire | `zm_029` | 0.80 | 蚀潮沼主（低沉厚重的男声） |
| boss-frost | `zf_087` | 0.88 | 霜镜司辰（清冷空灵的女声） |
| boss-gate | `zm_056` | 0.80 | 守夜残影·无相（幽远空无的少年声） |

声线由 `tools/voice/voice_probe.py`（用 Kokoro venv 的 Python 运行：对候选声线逐条试读同一句参考台词并报告时长与自相关 F0）对 20 个候选（时长 + 自相关 F0）筛选后人工定档；详见 `PHASE_16_VOICE_REPORT.md` 的 1.10.0 补记。
自动校验只覆盖文件头/大小/时长/电平，**逐句听感未经人工听校**（KI-54 仍开放）。
