# 配乐资源管线（`public/audio/music/`）

6 首循环 BGM 全部由 **ACE-Step 1.5**（`acestep-v15-turbo`，MIT）离线生成，再由 ffmpeg 裁剪/响度归一/转成静态 MP3 随仓库提交。游戏运行时不加载任何模型，npm 构建也不依赖 torch/CUDA；ACE-Step 只装在本机仓库外目录。

| 曲目 id | 标题 | 用途 | 生成时长 → 成品 | BPM / 调 | 响度目标 |
| --- | --- | --- | --- | --- | --- |
| `title` | 长夜有灯（主旋律） | 标题 / 序章（进入游戏后淡出到区域曲） | 62 s → 58 s | 72 / D Major | -17 LUFS |
| `xinglan` | 星岚驿的黄昏 | 星岚驿探索循环 | 66 s → 62 s | 66 / G Major | -18.5 LUFS |
| `wetland` | 沉星渡的雾 | 沉星渡湿地探索循环 | 68 s → 64 s | 58 / D Minor | -19 LUFS |
| `frostveil` | 霜垣盐原 | 霜垣盐原探索循环 | 66 s → 62 s | 62 / E Minor | -19 LUFS |
| `boss` | 守夜之敌 | 三域 Boss 交战循环 | 58 s → 54 s | 132 / D Minor | -15 LUFS |
| `ending` | 长夜有灯（长夜尽头） | 正式结局《长夜有灯》 | 64 s → 60 s | 70 / F Major | -17 LUFS |

提示词、seed、时长、响度等全部写在 `tools/music/music-plan.json`（唯一事实来源）。每个 seed 固定后重渲染结果确定。

## 运行时接入（`src/game/music.ts`）

- `MusicDirector` 同时只持有一个 `<audio loop>`；`app.ts` 的 `syncMusicTarget()` 每帧按 `mode / overlays('ending') / currentBiome / Boss 是否 aggro` 调 `music.setTrack(id)`（幂等）。
- 切歌：旧曲 `fadeOutSeconds`(1.1 s) 淡出 → 新曲 `fadeInSeconds`(1.8 s) 淡入；`music.update(dt)` 在主循环里推进。
- 音量 = `audio.isEnabled() ? master × music : 0`（与程序化环境底噪共用「音乐」滑杆）；角色语音播放时音乐压低到 45%（`setDucked`）。
- 标题页首次自动播放可能被浏览器拦截（state=`blocked`）；点「开始新的旅程 / 继续 / 声音开关」时 `music.retry()` 在用户手势内重试。清单或文件缺失时静默退回纯程序化环境音，不报错、不阻塞。
- 调试：`window.__EVERWORLD__.getMusicState()`。

## 生成环境（仓库外）

```powershell
$tools = "$env:LOCALAPPDATA\.everworld-tools"
git clone --depth 1 https://github.com/ACE-Step/ACE-Step-1.5.git "$tools\ACE-Step-1.5"
# 依赖：ACE-Step 自带 uv.lock，Windows + Python 3.12，torch 2.7.1+cu128（约 3 GB）。
# 注意：本机系统代理很慢，需在清除 HTTP(S)_PROXY / NO_PROXY=* 后运行，直连 download.pytorch.org。
Set-Location "$tools\ACE-Step-1.5"
uv sync --python C:\Users\24818\AppData\Local\Programs\Python\Python312\python.exe
# 模型（ModelScope 源 ~9 MB/s，共约 5.9 GB）：
#   checkpoints/acestep-v15-turbo/  (DiT 4,566 MB + config)
#   checkpoints/vae/                (VAE 322 MB)
#   checkpoints/Qwen3-Embedding-0.6B/ (文本编码器 1.12 GB)
# 不下载 5 Hz LM（3.5 GB/1.3 GB）——本管线 DiT-only，caption/bpm/key/duration 由 plan 给定。
```

- 显存：8 GB 级显卡（本机 RTX 5060 Laptop 8 GB，桌面程序已占约 0.7 GB）用默认的 **offload-to-CPU**（`offload_to_cpu + offload_dit_to_cpu`，文本编码器 / DiT / VAE 轮流进显存，即 ACE-Step 对 6–12 GB 档的默认策略）。`music-plan.json → engine.offloadToCpu: true` 控制，`--no-offload` 可强制常驻；常驻布局下只剩约 0.8 GB 空闲，62–68 s 的长曲会被引擎自带的显存预检拒绝（`Insufficient free VRAM: need ~0.8 GB`）。
- 实测：Boss 曲 54 s 在常驻布局下 23.2 s 渲完（8 步）；`generate-music.py` 固定 seed，同 seed 同参数重渲结果一致。

## 用法

```powershell
# 1) 渲染原始 FLAC 候选（在 ACE-Step 自带 venv 里跑；--candidates 2 会多渲 seed+1 供挑选）
& "$env:LOCALAPPDATA\.everworld-tools\ACE-Step-1.5\.venv\Scripts\python.exe" tools/music/generate-music.py `
    --plan tools/music/music-plan.json --raw "$env:LOCALAPPDATA\.everworld-tools\music\raw" --only title,boss --candidates 1

# 2) 裁剪 / 淡入淡出 / 两遍 loudnorm / MP3 编码 / 写 manifest 与报告（只需 python + ffmpeg）
python tools/music/build-music.py            # 或 npm run music:build
python tools/music/build-music.py --only boss
```

- 原始候选在仓库外 `%LOCALAPPDATA%\.everworld-tools\music\raw\<id>__s<seed>.flac`（不提交）。
- 选定候选：在 `music-plan.json` 里把该曲的 `"take"` 设为对应 seed；`build-music.py` 优先用它。
- 编码：`libmp3lame` 64 kbps 联合立体声 44.1 kHz（ID3v2.3），两遍 EBU R128 `loudnorm`（TP -1.5 dB，LRA 11），首尾淡入淡出。
- 产物：`public/audio/music/<id>.mp3`、`public/audio/music/manifest.json`（`schema / generatedAt / baseUrl / backend / license / tracks{id:{file,title,dur,bytes}}`）、`tools/music/music-build-report.json`（sha256、响度实测、源文件、seed、caption）。

## 许可与披露

- ACE-Step 1.5 代码与权重：MIT（<https://github.com/ACE-Step/ACE-Step-1.5>）。
- 6 首曲子是 **AI 生成的原创器乐**，无人声、无第三方采样；已在 `ASSET_MANIFEST.md` 登记生成参数（见 plan / report）以便复现。
- 自动校验只覆盖编码参数/时长/响度/非静音；**听感未经真人复听**（KI-54 口径）。
