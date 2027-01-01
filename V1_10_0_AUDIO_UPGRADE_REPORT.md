# v1.10.0 音频升级报告 — Kokoro 语音替换 + ACE-Step 循环配乐（2027-01-01）

> 状态标签：实现 `IMPLEMENTED`；本地验证 `VERIFIED`（自动化）；**听感质量 `TESTING`（无人工听校/复听，KI-54）**；发布 `VERIFIED`（develop CI / main CI / Deploy Pages 成功、线上探针 19/19、tag `v1.10.0`，见 §A）。
> 本报告只陈述本轮真实执行过的命令与结果；不写“全部通过”式笼统结论。

## 0. 摘要

在不改玩法、剧情、数值、存档版本（`SAVE_VERSION = 6`）的前提下，把两件“声音”补成可交付质量并清掉一个授权隐患：

1. **角色语音换引擎**：131 条普通话语音由 `edge-tts`（无明确商用/再分发授权，KI-51）全部改为 **Kokoro-82M-v1.1-zh**（Apache-2.0，本地离线 ONNX）重渲染。条数 131/131、clip key 不变，**4,946,214 B / 813.6 s**。KI-51 关闭。
2. **新增循环配乐**：从 0 到 1 补上 6 首离线生成的器乐 BGM（标题 / 星岚驿 / 沉星渡 / 霜垣 / 首领战 / 结局），**2,884,381 B / 360.0 s**；运行时 `MusicDirector` 按场景交叉淡切，语音播放时自动压低，缺失/被拦截时静默退回原有程序化环境音。
3. **体积控制**：入库新增音频净增约 **2.75 MiB**（配乐；语音体量与原版基本持平，4.94 MB → 4.95 MB）；全部模型、虚拟环境、原始 FLAC 与旧素材备份都留在仓库外 `%LOCALAPPDATA%\.everworld-tools\`（约 12.4 GB：Kokoro 0.43 GB、ACE-Step 1.5 含 torch 与权重 11.95 GB、原始 FLAC 0.06 GB），不进入 npm 依赖、仓库与 GitHub Pages。

## 1. 语音：Kokoro 替换（关闭 KI-51）

| 项 | v1.9.0（edge-tts） | v1.10.0（Kokoro） |
| --- | --- | --- |
| 引擎 / 许可 | `edge-tts` 调用 Edge 在线神经语音（无再分发授权） | `kokoro-onnx 0.7.0` + `misaki-fork[zh] 0.9.6`，Kokoro-82M-v1.1-zh ONNX fp16（Apache-2.0），本地离线 |
| 条数 | 131 | **131 / 131**（failures 0，无 G2P 告警） |
| 总字节 / 总时长 | 4,936,608 B / 822.8 s | **4,946,214 B / 813.6 s** |
| 声线 | 6 个通用神经音色 | 6 个不同 Kokoro 音色 + 语速：keeper `zf_099`×0.90、artisan `zm_014`×0.88、ranger `zm_100`×1.00、boss-mire `zm_029`×0.80、boss-frost `zf_087`×0.88、boss-gate `zm_056`×0.80 |
| 运行时 | `VoiceManager` 读 manifest 播放静态 MP3 | 同左，**运行时代码零改动**（只在类型上补 `backend?/speed?/engine?` 构建期字段） |

- 产物与契约：24 kHz 单声道 MP3 48 kbps（ID3v2.3）、峰值归一 0.707；`public/audio/voice/manifest.json` 增写 `backend: "kokoro-82m-v1.1-zh"`。
- G2P 修正（只改送进合成器的文本，显示文本与 key 不变）：`×`→「乘」（再由 cn2an 读中文数字）、`·`→去掉（「守夜残影·无相」→「守夜残影无相」）；音素串若仍含未知符号 `❓` 该条直接判失败。首轮全量 784.0 s 余量太小且 boss-frost 偏快、`boss-gate` 两条因 `·` 出现 `❓`，修正后第二轮 `--force` 全量通过（详见 `PHASE_16_VOICE_REPORT.md` §8）。
- 旧素材未删除，备份在仓库外 `%LOCALAPPDATA%\.everworld-tools\backup\voice-edge-tts-v1.9.0\`，不再随仓库/GitHub Pages 分发。

## 2. 配乐：ACE-Step 1.5 离线生成 6 首循环 BGM

| 曲目 id | 标题 | 用途 | 生成 → 成品 | BPM / 调 | 响度目标 | 成品字节 | seed |
| --- | --- | --- | --- | --- | --- | ---: | ---: |
| `title` | 长夜有灯（主旋律） | 标题 / 序章 | 62 → 58 s | 72 / D Major | -17 LUFS | 464,782 | 101 |
| `xinglan` | 星岚驿的黄昏 | 星岚驿探索 | 66 → 62 s | 66 / G Major | -18.5 LUFS | 496,752 | 202 |
| `wetland` | 沉星渡的雾 | 湿地探索 | 68 → 64 s | 58 / D Minor | -19 LUFS | 512,632 | 303 |
| `frostveil` | 霜垣盐原 | 霜原探索 | 66 → 62 s | 62 / E Minor | -19 LUFS | 496,750 | 404 |
| `boss` | 守夜之敌 | 三域 Boss 交战 | 58 → 54 s | 132 / D Minor | -15 LUFS | 432,797 | 505 |
| `ending` | 长夜有灯（长夜尽头） | 正式结局《长夜有灯》 | 64 → 60 s | 70 / F Major | -17 LUFS | 480,668 | 606 |
| **合计** | | | **360.0 s** | | | **2,884,381** | |

- 引擎：**ACE-Step 1.5**（MIT，`acestep-v15-turbo`，DiT-only 8 步；文本编码器 `Qwen3-Embedding-0.6B`、`vae`），固定 seed、caption/bpm/key/duration 全写在 `tools/music/music-plan.json`（唯一事实来源）。模型经 ModelScope 下载 16 文件 5.9 GB，不进仓库。
- 编码：ffmpeg 两遍 EBU R128 `loudnorm`（TP -1.5 dB、LRA 11）、`atrim` 到成品时长、首尾 `afade`、`libmp3lame` 64 kbps 联合立体声 44.1 kHz（ID3v2.3，标题/艺人/注释元数据）；`build-music.py` 逐曲校验 ffprobe 时长与 `volumedetect` 非静音，写 `manifest.json` 与 `music-build-report.json`（源文件、sha256、实测响度、seed、caption）。
- 运行时（`src/game/music.ts` + `app.ts`）：
  - `syncMusicTarget()`：ending overlay 或 `mode==='complete'` → `ending`；title/intro/loading → `title`；playing/paused → 主线 Boss `alive && role==='boss' && group==='mainline' && aggro` 时 `boss`，否则当前区域 `xinglan`/`wetland`/`frostveil`。
  - 切换：旧曲 1.1 s 淡出 → 新曲 1.8 s 淡入；单 `<audio loop>` 实例，不叠播。
  - 音量：`audio.isEnabled() ? clamp01(master × music) : 0` × 淡变 level ×（语音播放中 0.45）；与程序化环境底噪共用「音乐」滑杆；暂停菜单四轨音量、静音与 `localStorage` 持久化逻辑不变。
  - 自动播放被拦截：`state='blocked'`，在「开始新旅程 / 继续 / 声音开关」的用户手势内 `retry()`；manifest/文件缺失或解码失败静默退回程序化环境音。
  - 调试：`window.__EVERWORLD__.getMusicState()`（manifestState/trackCount/requested/active/phase/level/state/ducked/switches/blocked/errors/lastError）。

## 3. 体积

| 项 | 体积 | 位置 |
| --- | ---: | --- |
| 语音 MP3（131 条） | 4,946,214 B（4.72 MiB） | `public/audio/voice/`（入库） |
| 配乐 MP3（6 首） | 2,884,381 B（2.75 MiB） | `public/audio/music/`（入库） |
| `dist` 整包 | 16.30 MiB（v1.9.0：13.51 MiB） | 构建产物 |
| Kokoro venv + 模型 | 0.43 GB | 仓库外 `%LOCALAPPDATA%\.everworld-tools\kokoro\` |
| ACE-Step 1.5（venv + 权重 + 源码） | 11.95 GB | 仓库外 `%LOCALAPPDATA%\.everworld-tools\ACE-Step-1.5\` |
| 原始 FLAC（6 首 + 会话副本） | 0.06 GB | 仓库外 `%LOCALAPPDATA%\.everworld-tools\music\raw\` |

- 体积控制手段：模型/虚拟环境/原始 FLAC 一律放仓库外；语音沿用 48 kbps 单声道、配乐 64 kbps（8.01 KB/s，360 s 共 2.88 MB）；配乐用 54–64 s 短循环而非整首 3 分钟长曲；测试里写死总字节 ≤ 3.2 MB、总时长 ≥ 320 s 防回退。
- 可回收：若不再重渲染，可删除 `ACE-Step-1.5\` 省 11.95 GB（仅需保留 `tools/music/music-build-report.json` 与仓库内 MP3；重渲染需重新安装，步骤见 `tools/music/README.md`）。

## 4. 真实遇到的问题与修复

1. **显存预检拒绝长曲**：8 GB RTX 5060 Laptop 上常驻布局只剩 ~0.81 GB 空闲，引擎预检对 62–68 s 曲目要 ~0.82–0.86 GB，5 首直接被拒（`Insufficient free VRAM: need ~0.8 GB, only 0.8 GB available`）。→ 查 ACE-Step 源码后改用官方对该显存档位的默认策略 `offload_to_cpu=True + offload_dit_to_cpu=True`（文本编码器/DiT/VAE 轮流进显存），预检跳过且全部渲染成功；`generate-music.py` 默认启用、`--no-offload` 可关，`music-plan.json → engine.offloadToCpu: true` 记录。
2. **多曲同进程第 4 曲进程无报错退出**：offload 模式下 `title/xinglan/wetland` 连续成功，第 4 曲（frostveil）在 DiT 卸载回 CPU 时进程静默消失（无 traceback、无 Windows 错误事件、RAM 余量 3.9 GB）。未复现根因（推测与 offload 释放系统内存/堆收缩有关）→ 将 `frostveil`、`ending` 各自用独立进程渲染（`--only`）均成功；如实记录为已知现象，不改 ACE-Step 源码。
3. **`generate-music.py` 模型代码文件同步**：离线模式下引擎仍把 `configuration_acestep_v15.py` / `modeling_acestep_v15_turbo.py` 从本地 checkpoint 复制同步（无网络访问），正常。
4. **`build-music.py` 两处初版 bug**：loudnorm 量测滤镜串缺逗号（`afade ... d=1.600loudnorm=...`）；复用旧报告时把 `tracks` 列表当字典（`dict(list)` 报错）。均已修复。
5. **`MusicDirector.dispose()` 未清 `active`**：`tests/music.test.ts` 抓到，已修并补 `onTrackChange(null)`。
6. **标题曲静音（真实运行时缺陷）**：`music.update(dt)` 初版只放在 `stepPlaying()` 里，标题页/暂停/结局 overlay 时不推进淡变——标题曲 level 恒 0（无声）、回标题不切曲。由 `music-e2e` 首跑（8/11）抓到 → 移到主循环 `frame()` 在所有模式下推进。重跑一次 10/11 是测试采样时序（`audio.play()` 未 resolve 时 `state` 仍 `idle`），脚本改为等待 `playing/blocked` 后再断言，修正后连续两次 11/11。
7. **`voice.ts` 类型**：`VoiceManifest` 补 `backend?` 与 `voices[].speed?/engine?`，仅类型层，运行时代码未动。

## 5. 本地验证（全部真实执行）

| 验证 | 结果 |
| --- | --- |
| `npm run ci`（ESLint + tsc + Vitest + Vite build） | exit 0；ESLint 0、tsc 0、Vitest **42 文件 / 446 项**（含 `tests/music.test.ts` 12 项）、build 成功（`main-B-vyLgSn.js` 586.22 kB / gzip 201.75；`dist` 16.3 MiB） |
| `npx vitest run tests/phase16.test.ts` | **31/31**（131 条语音、key 规则、大小/时长/总字节/总时长、各说话人条数、Boss 各 5 条） |
| `npx vitest run tests/music.test.ts` | **12/12**（6 曲资产契约：ID3/大小/时长/总字节 <3.2 MB/总时长 ≥320 s/manifest 顺序；build report 与 manifest/plan/磁盘一致；`MusicDirector` 9 个状态机用例） |
| `npm run e2e:music`（无头 Edge，`vite preview`） | **11/11 PASS**，consoleErrors 0（连续两次 11/11）；证据 `docs/evidence/v1.10-music-e2e.json`、`v1.10-music-title.png`、`v1.10-music-ducked.png` |
| `node scripts/phase16-e2e.mjs` | **32/32 PASS**，consoleErrors 0（新语音 manifest、语音起播/跳过、四轨音量、战斗 FX/过场回归） |
| `node scripts/phase14-e2e.mjs` | **26/26 PASS**（`v1.10.0 正式结局` 版本字面量、结局 overlay 与后续探索） |
| `scripts/pages-v110-live-probe.mjs`（本地 preview 干跑） | `passed=true`，16/16 项（详见 `TEST_REPORT.md` v1.10.0 段） |

**未做 / 未验证**：未在本版重跑 17 套全量历史回归与有头性能（不宣称 v1.10.0 的 FPS 数值）；未做真人听校/复听（KI-54）；配乐循环接缝非无缝（KI-55）；Safari/iOS 的 `blocked → retry()` 未实机测（KI-56/KI-43）；真人完整通关仍未发生（KI-42）。

## 6. 文件清单（本轮改动）

- 新增（运行时/测试/脚本）：`src/game/music.ts`、`tests/music.test.ts`、`scripts/music-e2e.mjs`、`scripts/pages-v110-live-probe.mjs`、`public/audio/music/{title,xinglan,wetland,frostveil,boss,ending}.mp3`、`public/audio/music/manifest.json`。
- 新增（工具/资产元数据）：`tools/voice/build-voice-kokoro.py`、`tools/voice/run-kokoro.mjs`、`tools/voice/requirements-kokoro.txt`、`tools/voice/voice_probe.py`、`tools/voice/README.md`、`tools/music/music-plan.json`、`tools/music/generate-music.py`、`tools/music/build-music.py`、`tools/music/music-build-report.json`、`tools/music/README.md`。
- 修改：`src/game/app.ts`（配乐接线 + 版本标识 v1.10.0）、`src/game/music.ts`（本轮新建并修 dispose）、`src/game/voice.ts`（manifest 类型）、`tools/voice/voice-script.json`（声线/语速）、`tools/voice/build-voice-kokoro.py`（G2P 修正）、`package.json`（1.10.0、scripts）、`scripts/phase14-e2e.mjs`（版本字面量）、`public/audio/voice/**` 与 `manifest.json`（131 条重渲）、`tools/voice/voice-build-report.json`。
- 文档：`CHANGELOG.md`、`KNOWN_ISSUES.md`、`ASSET_MANIFEST.md`、`TEST_REPORT.md`、`README.md`、`PROJECT_STATUS.md`、`PHASE_16_VOICE_REPORT.md`（§8）、本报告。

## §A 发布记录（2027-01-01）

| 步骤 | 结果 |
| --- | --- |
| 功能分支 | `feature/v1.10-audio` @ `16b42ae`（`feat(audio): v1.10.0 Kokoro voice re-render + ACE-Step looping BGM (closes KI-51)`），已推送；`ci.yml` 仅在针对 `main`/`develop` 的 push 与 PR 触发，功能分支未开 PR |
| `develop` | merge commit `80008c6`；CI run **53096687852**（push, develop, `80008c6`）`completed / success`（2027-01-01T05:49:22Z → 05:50:36Z） |
| `main` | merge commit `9ee6ede`；CI run **53096788335**（push, main, `9ee6ede`）`completed / success`（05:50:23Z → 05:51:22Z）；Deploy to GitHub Pages run **53096788337** `completed / success`（05:50:23Z → 05:52:19Z） |
| 线上产物 | `https://ghjxyc.github.io/Project-Everworld/` 首页引用的主包由 `main-I8o5aWGl.js` 切换为 `main-B-vyLgSn.js`（与本地 `npm run ci` 构建产物同名，13:52:26 CST 观察到）；`graybox.html` 仍 404 |
| 线上探针 | `PROBE_PROXY=http://127.0.0.1:10808 node scripts/pages-v110-live-probe.mjs` → **`passed=true`，19/19 项，failed=[]**，`startedAt 2027-01-01T06:02:16Z`；证据 `docs/evidence/v110-pages-live.json`、`v110-pages-live-title.png`、`v110-pages-live-dialogue.png` |
| 探针关键事实 | `httpStatus=200`、`bundleHasV110=true`、`consoleErrors=[]`、`pageErrors=[]`、`failedRequests=[]`、`abortedAudioRequests=[]`；语音 manifest `131` 条 `backend=kokoro-82m-v1.1-zh`、4 条抽样 MP3 200/`audio/mp3`/ID3 头/字节与 manifest 一致；配乐 manifest 6 曲、6 个 MP3 全 200/`audio/mp3`/ID3/字节一致（title 464,782 / xinglan 496,752 / wetland 512,632 / frostveil 496,750 / boss 432,797 / ending 480,668，合计 **2,884,381**）；标题曲 `state=playing, phase=hold, level=1, errors=0`、进入世界后 `active=xinglan, switches=2`；岑岚语音 `state=playing`、`ducked=true`、头像「岑」；X 跳过 → `state=idle, currentKey=null`、对话不推进；关闭 → `ducked=false, active=xinglan`；刷新继续 → `mode=playing, schema=6, active=xinglan, manifestState=ready` |
| 标签 | annotated tag **`v1.10.0`** → `9ee6ede`（`v1.10.0 - audio upgrade: Kokoro-82M-v1.1-zh voice re-render (closes KI-51) + ACE-Step 1.5 looping BGM (6 tracks), SAVE_VERSION 6, zero gameplay changes`），已推送 |
| 探针适配说明 | 本机网络访问 GitHub/GitHub Pages 必须经本机代理 `127.0.0.1:10808`；Node 22 内置 `fetch` 不读 `HTTPS_PROXY`，因此探针把资源校验改为走 Chromium `context.request`（与页面共用 `PROBE_PROXY` 指定的浏览器代理）；未设代理时行为与旧探针一致（直连） |

**线上边界**：线上探针是无头 Edge + 代理的自动化验证，不是 Safari/移动真机，也不是真人听感（KI-54/KI-55/KI-56 口径不变）。发布记录文档本身在本表所列运行之后以独立 `docs:` 提交入库（与历史 `d210fa8` 做法一致）。
