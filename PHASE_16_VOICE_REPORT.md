# PHASE_16_VOICE_REPORT — 统一角色中文语音系统实现报告（v1.9.0）

- 对应清单与管线：`PHASE_16_VOICE_ASSET_PLAN.md`；审计：`PHASE_16_AUDIT.md`
- 实现范围：`src/game/voice.ts`（新增，约 388 行）、`src/game/audio.ts`（总线音量）、`src/game/ui.ts` + `index.html` + `src/style.css`（头像、语音状态、跳过按钮、字幕、音量面板）、`src/game/app.ts`（对话/Boss/暂停/生命周期接线）、`tools/voice/voice-script.json`、`tools/voice/build-voice.mjs`、`tools/voice/voice-build-report.json`、`public/audio/voice/**`。

## 1. 玩家实际能感受到的变化

- **角色开口说话**：与岑岚、云朔、闻砚对话时，每一句有语音的台词会自动播放对应角色的普通话 MP3（与文字字幕逐字对应）；对话面板新增：说话人首字头像（岑/闻/云）、`语音播放中 · 按 X 跳过` 状态提示、可点击的「跳过语音」按钮。
- **语音不拖累阅读**：语音播放中仍可正常推进/选择/关闭对话；按 `X` 或点「跳过语音」只停当前语音、不推进台词；关闭对话、打开见闻录、暂停、进入结局、回标题、切后台时当前语音立即停止；快速连点推进只会保留最新一句（单实例，绝不叠加）。
- **音量四轨独立**：暂停菜单新增 4 条滑杆（主音量 / 音乐 / 音效 / 角色语音），实时生效、自动保存到独立 localStorage、刷新后保持；主音量拉到 0 即静音（语音进入 `muted` 状态，不再请求音频文件），恢复后各轨还原；静音/调零不影响文字对话与剧情推进。
- **Boss 有声音**：三域 Boss 各自拥有登场、开战、二阶段、攻击提示（进战 5.5 s 后播一次，不刷屏）、死亡 5 类语音；Boss 语音带屏幕底部字幕（说话人名 + 台词），与过场横幅并存。
- **永不卡任务**：语音缺失、加载失败、浏览器拦截自动播放、静音时都自动退回纯文字，状态栏显示「纯文字 · 暂无语音」或静默，任务/对话/奖励照常。
- **零联网运行**：所有语音是仓库内静态 MP3，游戏运行时不调用任何外部 TTS 服务、不需要 API Key、不产生费用。

## 2. 系统架构（`src/game/voice.ts`）

| 组成 | 职责 |
| --- | --- |
| 角色/文本工具 | `VoiceSpeakerId`（6 个 speaker）；`normalizeVoiceText`（去首尾空白、压缩连续空白）；`fnv1a32`（UTF-16 码元逐位 FNV-1a 32 位）；`voiceKey(speaker, text)`；`voiceKeyForDialogue(npcId, text)`（`keeper/artisan/ranger → 同名 speaker`，其他返回 null） |
| 设置（`VoiceSettings`） | `VOLUME_STORAGE_KEY = 'everworld.settings.volume.v1'`（独立于存档，不触碰 `SAVE_VERSION = 6`）；`DEFAULT_VOLUME_SETTINGS = { master: 0.8, music: 0.65, sfx: 0.85, voice: 0.95 }`；`clampVolume / sanitizeVolumeSettings`（脏数据、缺字段、超界值全部收敛为默认）；`loadVolumeSettings / saveVolumeSettings`；`effectiveGain(settings, bus)` |
| 播放控制器（`VoiceManager`） | 单实例 `HTMLAudioElement`；构造时非阻塞拉取 `./audio/voice/manifest.json`；`playKey(key)`、`playForText(speaker, text)`、`skip()`、`stop()`、`dispose()`、`getDebugState()`（`manifestState, lineCount, currentKey, state, lastError, played, errors, blocked`） |
| 状态机 | `VoicePlaybackState = 'idle'｜'playing'｜'missing'｜'muted'｜'error'｜'blocked'`；`missing`：manifest 无此 key 或 manifest 未就绪（不播放、不抛错）；`muted`：`voice × master === 0` 或全局静音（不发起请求）；`error`：`audio.play()`/加载失败；`blocked`：`NotAllowedError` 等自动播放拦截。后四者均静默退回文字，对话照常 |
| 切换规则 | 每次 `playForText/playKey` 先停止并重置旧语音；相同 key 不重复起播；`skip()` 仅暂停并清空当前 key（不计为 error）；`stop()` 归还 `src` 与监听，归 `idle` |
| 降级与清理 | manifest 拉取失败：`manifestState = 'error'`，所有台词按 `missing` 处理；`pagehide → dispose()`；`visibilitychange(hidden)`、暂停、回标题、结局、关闭对话、打开见闻录 → `stop()`；`resume` 不自动续播旧台词（避免暂停期间错播） |
| 语音增益 | `audio.volume = clamp(effectiveGain(settings, 'voice'))`；不依赖 WebAudio 解锁状态 |

## 3. 对话与 UI 整合（Phase 16-D）

- **对话界面**：`ui.ts#updateVoiceStatus`（`playing → 「语音播放中 · 按 X 跳过」`；`missing → 「纯文字 · 暂无语音」`；`muted/idle/error/blocked → 隐藏`）、`getVoiceSkipVisible` 驱动 `#btn-voice-skip`（仅 `playing` 时可见可点）、`#dialogue-avatar` 显示说话人名字首字；`openLore()` 隐藏头像/语音状态/跳过按钮（见闻录非角色对话，不触发语音）。
- **字幕层**：`#subtitle-line`（`#subtitle-speaker` + `#subtitle-text`）用于 Boss 语音与过场字幕；`showSubtitle(speaker, text) / hideSubtitle()`；`getSubtitleState()` 暴露给 QA；对话树本身以对话框为字幕，不重复弹字幕条。
- **过场跳过提示**：`#cinematic-skip` 由 `setCinematicSkip(visible, hint)` 控制；`getVoiceSkipVisible` 与过场跳过分离（Boss 死亡语音播放时对话跳过可见属正常）。
- **Boss 语音调度（`app.ts`）**：`BOSS_VOICE_KINDS = ['boss-intro','boss-battle','boss-phase2','boss-hint','boss-death']`；`playBossVoice(enemyId, text)` → `voice.playForText(speakerId, text)` + `ui.showSubtitle(说话人名, 台词)`；`startBossVoiceCue/updateBossVoiceCue`：`onAlert` 播登场 + 开战（错峰，不叠播），`onBossPhase` 播二阶段，进战 `BOSS_HINT_DELAY_SECONDS = 5.5 s` 后播一次提示（每场一次、不刷屏），`onDefeated` 播死亡（在过场字幕中呈现），非 Boss 战斗或离开战斗时清除；每次播放前 `stop()` 旧语音。
- **音量面板（`#volume-panel`）**：4 条 `<input type=range>` + `<output>`；`UIHooks.onVolumeChange` → `app.changeVolumeBus` → `saveVolumeSettings` + `voice` 增益 + `audio.setBusVolume`；`onDialogueVoiceSkip` → `voice.skip()`；暂停菜单里与画质选择器共存，不破坏三档画质与存档。

## 4. 音频总线（`src/game/audio.ts`）

- 新增 `setBusVolume({ master, music, sfx })` / `getBusVolume()`：`master` 作用于总输出，`music` 作用于 BGM 合成链，`sfx` 作用于音效链；语音由 `HTMLAudioElement.volume` 独立控制（`voice × master`）。
- 新增合成音效：`playHitHeavy`（重击）、`playDodgeCounter`（闪避反击）、`playEliteDeath`（精英死亡）、`playBossDeath`（Boss 死亡）、`playVictorySting`（Boss 胜利乐句）；全部由既有合成器生成，不引入外部音效文件。
- 既有 `setEnabled(false)` 静音继续生效（同时让语音走 `muted` 语义，不发起请求）。

## 5. 语音资源（实测，与 `tools/voice/voice-build-report.json` / `public/audio/voice/manifest.json` 一致）

| 指标 | 数值 |
| --- | --- |
| 清单行数 | **131**（`coverageComplete: true`，`missing: []`） |
| 总字节 | **4,936,608 B**（约 4.71 MiB；平均 37.7 kB/条） |
| 总时长 | **822.8 s**（约 13.7 分钟；平均 6.3 s/条） |
| 格式 | MP3（24 kHz、48 kbps、单声道，ID3v2） |
| 目录 | `public/audio/voice/manifest.json` + `public/audio/voice/{keeper,artisan,ranger,boss-mire,boss-frost,boss-gate}/*.mp3` |
| 生成器 | `tools/voice/build-voice.mjs` + `edge-tts`（离线批量；`EDGE_TTS_BIN` / `VOICE_PROXY`） |
| 最近一次构建 | 首轮 81 条 → e2e 暴露 dialogue 树缺 50 条 → 追加后 `built=50 skipped=81 failures=0`，合计 131 条 |

### 5.1 覆盖率（玩家可感知口径）

| 范围 | 覆盖 |
| --- | --- |
| **三域 Boss**（蚀潮沼主 / 霜镜司辰 / 守夜残影·无相）×（登场 / 开战 / 二阶段 / 攻击提示 / 死亡） | **15/15 = 100%** |
| **主要角色**（岑岚 55 / 闻砚 28 / 云朔 33） | **116 条**；`dialogues.ts` 中所有静态单句台词（主线 12、主线提示 20、支线 12、问候 15、结局 3、环境 4、基础对话树 50）全部入清单 |
| **主线关键对白** | 主线节点对白 12 条 + 主线提示 20 条 + 结局 3 条 = 35 条全部有语音（按 `dialogues.ts` 静态单句口径 100%） |
| **普通 NPC 短语音** | 本作正式 NPC 仅 3 位（均主要角色）；「简短问候/交互」体现为问候 15 + 环境 4 + 基础树 50 条，其余动态长文本仍为文字 |
| **缺失（如实披露）** | ① `decorateWithPhase04C` 的 5 条多说话者动态台词；② 含 `${}` 插值的运行时文案（计数、地点、目标数、赠礼限额等）；③ 制作/交付/赠礼/委托进度等拼接对白；④ 见闻录与结局旁白。占比：全部对白中静态单句 100%，动态拼接句 0% |

### 5.2 外部服务与费用

- **使用外部服务生成**：是——Microsoft Edge 在线神经语音（通过开源 `edge-tts` 客户端，经本机代理访问），仅用于**离线批量生成**样本与静态 MP3。
- **运行时是否依赖**：否——游戏内零外部 TTS 请求，断网可玩，所有语音文件随仓库分发（GitHub Pages 静态托管）。
- **是否产生费用**：否（0 元，无需 API Key）。
- **授权风险**：`edge-tts` 非微软正式商用接口，无商用 SLA / 无明确再分发授权；当前个人/免费发布场景下使用，商用或需明确授权时应以自有录音或持牌 TTS 按同一 `voice-script.json` 重渲染替换（无需改代码）。已记 `KNOWN_ISSUES.md` KI-51。

## 6. 验证结果

| 验证 | 结果 |
| --- | --- |
| `tests/phase16.test.ts`（语音相关断言） | manifest 131 行、entries=131、lineCount=131、`totalBytes > 4_500_000`、`totalDur > 780`、`keeper ≥ 55 / artisan ≥ 28 / ranger ≥ 33`；key 向量 `keeper-5275d1b4`；音量默认值/夹取/脏数据收敛/持久化 key 独立；6 声音设定档完整、无重复音色；Boss 语音 15 条与 `BOSS_VOICE_LINES` 一一对应 |
| `scripts/phase16-e2e.mjs`（32/32 PASS） | C1 manifest 非阻塞加载 131 行；C2 语音 UI DOM（头像/状态/跳过/字幕/4 滑杆）就绪且静止时隐藏；6.1a 四滑杆更新设置、输出与独立 localStorage key；6.1b 刷新后持久且不影响 `SAVE_VERSION 6` 存档槽；C3 岑岚对话真实起播（`state=playing`，或 `blocked/error` 优雅降级）；C4 跳过按钮仅播放时可见；C5 `X` 跳过语音但不推进台词；C6 快速连按 `E` 不叠加语音（单一 active key、历史有界）；C7 关闭对话停音且隐藏跳过；6.1c 主音量 0 → 语音 `muted` 且文字对话正常；6.1d 恢复主音量后各轨增益保持；5.6 `boss-mire` 警觉触发登场语音 + 字幕；4.4 Boss 死亡字幕/语音随过场出现 |
| `scripts/phase16-perf.mjs` | 语音 MP3 被真实拉取且播放时帧率 > 20；详见 `PHASE_16_PERFORMANCE_REPORT.md` |
| `scripts/pages-phase16-live-probe.mjs`（线上） | 静态 fetch manifest 131 行 + `content-type`（`application/json; charset=utf-8`）；抽检 keeper/artisan/ranger/boss-mire 的 MP3：`200`、`content-type: audio/mp3`（GitHub Pages 对 .mp3 返回的别名 MIME，浏览器可解码，探针接受 `audio/mpeg` 或 `audio/mp3` 且必须 `audio/*`）、字节数等于 manifest 且 > 12 kB、magic 为 ID3；线上暂停设语音 55% 写 localStorage 且存档 schema 6；岑岚对话 `state=playing`/状态条 `playing`/头像「岑」/跳过可见；`X` 跳过不推进；关闭停音；刷新后 schema 6 且语音音量 0.55。**最终运行 19/19 全 true，`passed: true`**，结果见 `PHASE_16_FINAL_REPORT.md` §A |

## 7. 已知限制

1. 语音为通用神经音色 + 语速/音高调整，并非角色专属定制声线；三位主要 NPC 靠音色族 + 调整参数区分，情绪变化只体现在文本与语速上（B 档边界）。
2. 尚未做逐句人工听校的发音/多音字校对；构建脚本只校验文件头、大小、时长，不校验语义发音。
3. Safari / iOS 的自动播放限制在实机上可能让首句进入 `blocked`（需再点一次才出声）；桌面 Edge/Chromium 实测正常。此环境 `NOT_TESTED`（KI-43 延续）。
4. 动态插值台词无语音（见 §5.1），如需补齐需引入动态文本预渲染，超出本阶段范围。

---

## 8. v1.10.0 补记 — 语音引擎替换为 Kokoro-82M-v1.1-zh（2027-01-01）

v1.9.0 登记的 **KI-51（`edge-tts` 授权边界）** 在 v1.10.0 关闭：131 条语音全部改用 **Kokoro-82M-v1.1-zh**（Apache-2.0，本地离线 ONNX 推理）重渲染替换，游戏代码、台词清单与 clip key 不变。

### 8.1 变更

- **生成器**：新增 `tools/voice/build-voice-kokoro.py`（`kokoro-onnx==0.7.0` + `misaki-fork[zh]==0.9.6` 普通话音素）；`npm run voice:build` 改为 `tools/voice/run-kokoro.mjs`（调用仓库外 venv 的 Python），旧 `tools/voice/build-voice.mjs`（`edge-tts`）保留为 `npm run voice:build:legacy` 仅供追溯，不再用于生成入库素材。
- **工具位置**：仓库外 `%LOCALAPPDATA%\.everworld-tools\kokoro\`（`venv`、`models`、`probe_voices`、历史日志），不进入 npm 依赖与仓库体积；模型 `kokoro-v1.1-zh.fp16.onnx`（163,528,759 B）与 `voices-v1.1-zh.bin`（53,815,880 B）见 `tools/voice/README.md` 的 sha256。
- **G2P 修正**：普通话音素读不了 `×` 与 `·`——`speak_text()` 把 `×` 改写为「乘」（再由 cn2an 读成中文数字）、`·` 去掉（「守夜残影·无相」→「守夜残影无相」），显示文本与 key 不变；若音素串仍含未知符号 `❓` 该条判失败并计入 `failures`，不写半成品。首轮 `boss-gate` 两条含 `·` 的台词出现 `❓` 即由此拦截后修复。
- **声线重定**（`voice-script.json → voices`，6 说话人 / 6 个不同音色，候选由 `tools/voice/voice_probe.py` 试读筛选）：keeper `zf_099` ×0.90、artisan `zm_014` ×0.88、ranger `zm_100` ×1.00、boss-mire `zm_029` ×0.80、boss-frost `zf_087` ×0.88（第二轮由 `zf_097` 换入，原声线偏快）、boss-gate `zm_056` ×0.80。
- **编码与契约不变**：24 kHz 单声道 MP3 48 kbps（ID3v2.3）、trim 后峰值归一到 0.707、写入前 ffprobe 时长（≥0.35 s）与 `volumedetect` 最大电平校验；`public/audio/voice/manifest.json` 增写 `backend: "kokoro-82m-v1.1-zh"`，`voices` 写 `engine/voice/speed/label`（`src/game/voice.ts` 的 `VoiceManifest` 类型同步补 `backend?/speed?/engine?`，仅构建期元数据，运行时不读）。
- **运行时代码零改动**：`src/game/voice.ts` 的 `VoiceManager`、对话/Boss 语音接线、四轨音量与 `SAVE_VERSION = 6` 均未动。

### 8.2 重新渲染结果（第二轮全量 `--force`）

| 指标 | v1.9.0（edge-tts） | v1.10.0（Kokoro） |
| --- | ---: | ---: |
| 条数 | 131 / 131 | **131 / 131**（failures 0，无 G2P 告警） |
| 总字节 | 4,936,608 B | **4,946,214 B** |
| 总时长 | 822.8 s | **813.6 s** |
| keeper / artisan / ranger | 55 / 28 / 33 | 55 条 362.8 s · 2,204,040 B / 28 条 164.0 s · 997,852 B / 33 条 215.2 s · 1,307,592 B |
| boss-mire / boss-frost / boss-gate | 5 / 5 / 5 | 22.4 s · 136,983 B / 21.3 s · 130,652 B / 27.7 s · 169,095 B |
| 旧素材 | — | 备份在仓库外 `%LOCALAPPDATA%\.everworld-tools\backup\voice-edge-tts-v1.9.0\` |

首轮全量 784.0 s 略低于 `tests/phase16.test.ts` 的 `totalDur > 780` 余量要求且 boss-frost 偏快，遂调慢语速并换声线后以 `--force` 重渲，第二轮 813.6 s / 4,946,214 B 通过 `tests/phase16.test.ts` 31/31。

### 8.3 验证与边界

- `npx vitest run tests/phase16.test.ts` **31/31**（131 条清单、key 规则、大小/时长下限、总字节 >4.5 MB、总时长 >780 s、各说话人条数、Boss 各 5 条）。
- **听感未经人工听校**（KI-54 扩展为语音 + 配乐）：自动校验只覆盖文件头、大小、时长、电平；多音字、断句、情绪与声线辨识度需真人复听。Kokoro 为通用神经音色 + 语速调整，非角色定制声线（B 档边界不变）。
- `edge-tts` 旧生成器与运行时代码的其它边界（KI-52 覆盖缺口、KI-43 自动播放策略）不变。