# Changelog

## [2.0.0] — 2027-01-02（维护更新：问题清单 EW-01～EW-09 修复；版本号与存档 v6 不变）

### Added
- **EW-02 触屏操作（最小集）**：`src/game/touchControls.ts`（`isTouchUiPreferred`、`computeStickAxes`（死区 0.14 / 半径 52px / 上推为前进）、`TOUCH_DOUBLE_TAP_MS = 320` 双击摇杆疾行、虚拟摇杆与 6 键：轻击 light / 重击 heavy / 翻滚 dodge / 跳跃 jump / 互动 interact / 暂停 pause）；`src/game/input.ts` 新增虚拟输入通道（`setVirtualAxes / setVirtualSprint / queueVirtualAction / addLookDelta / onEnabledChange`），触屏指针不走 pointer lock 而走拖动视角（`dragPointerId`，松手/失能/reset/blur/失锁时清零）；`app.ts` 挂载并暴露 `getTouchState()`；`index.html` 元描述改为 PC 键鼠或手机横屏触屏。触屏设备首次默认画质「low」。
- **EW-03 存档导出 / 导入**：`src/game/save.ts` 新增 `SAVE_CODE_PREFIX = 'EWSAVE1:'`、`encodeSaveCode / decodeSaveCode / saveCodeErrorMessage`（错误分类：空 / 格式错 / 损坏 / 不支持的版本 / 内容非法），解码结果直接走既有 `migrateSaveGame → parseSaveGame`；暂停面板新增 `#save-transfer` 区块（文本框 + 导出/导入按钮 + 状态行），`ui.ts` hooks `onExportSave / onImportSave` 与 `setSaveTransferStatus`；`app.ts` 的 `exportSaveCode() / importSaveCode()`（导出自动选中文本码并尝试写剪贴板；导入重盖 `savedAt` → `applySaveToGame` → 写回存储 → toast；失败不改动现有存档）。
- **EW-01 相机树冠障碍**：`src/game/camera.ts` 新增 `CanopyObstacle { x, z, baseY, stepY, radii }`、`canopyRadiusAt()`、`hitsCanopy()`；`sampleBoomOcclusion(pivot, desired, colliders, radius, steps, canopies)` 在每个采样点检测树冠（包围 pivot 的树冠跳过），`CameraController.setObstacles()`；`src/game/nature.ts` 新增 `measureCanopyProfile(geometry)`（`CANOPY_MIN_LOCAL_Y = 1.9`、`CANOPY_SLICE_COUNT = 6`，轮廓由顶点量取而非手填），`createNature(scene, colliders, cameraObstacles?)` 为 76 棵树注册障碍；`world.ts` 暴露 `WorldSystem.cameraObstacles` 并由 `app.ts` 交给相机；调试 API 新增 `getCameraObstacles()`。
- **EW-05 折叠控件**：`ui.ts` `toggleProficiencyExpanded() / toggleQuestCollapsed() / getPanelCollapseState()`；`index.html` `#btn-proficiency-toggle` 内加 `C` 角标、`#btn-quest-collapse` 加 `T` 角标（`title` 写明热键）；`.controls-hint` 增加 `C 熟练度详情`、`T 折叠札记`。
- **调试接口**：`window.__EVERWORLD__` 新增 `getToastState()`（含 `limit / combat`）、`debugClearToasts()`、`debugToast(title, msg, tone, hold?)`（`hold = true` 时跳过自动消失计时，仅用于慢速软件渲染下的截图取证）、`getCameraObstacles()`、`getTouchState()`、`teleportToFrostveil('basin')` 等验收所需入口。
- **测试**：`tests/camera-canopy.test.ts`（5 项）、`tests/save-transfer.test.ts`（6 项）、`tests/touch-controls.test.ts`（7 项）；`scripts/v200-issue-fixes-verify.mjs`（真实浏览器验收 51 项：树冠遮挡、触屏 12 项 + 640×360 布局、存档导出/导入、HUD 密度 1080p/720p、霜垣过曝前后亮度统计、截图像素复核）。

### Changed
- **EW-05 战斗 HUD 降密度**：`#hud[data-combat="true"]` 时顶部 toast 上限 3 → **2**，优先级 < 2 的非紧急通知（见闻录、拾取、自动存档等）延后到脱战后放出，脱战恢复上限 3；战斗时隐藏 `.objective-detail` 与底部键位提示条；`#proficiency-hud` 默认 `data-collapsed="true"`（摘要「探索 Lv.x · 战斗 Lv.x · 生活 Lv.x」），星岚札记可折叠。因探索中指针锁定使鼠标点击落到画布（与 11A-01 同因），新增键盘热键 `C` / `T` 操作折叠。
- **EW-06 霜垣盐原过曝**：`terrain.ts` 下调 `SALT_CRUST / SALT_CRUST_SHADE / SALT_MIRROR / FROST_ROCK / FROST_PATH` 基色；`app.ts` 新增 `FROSTVEIL_REGION_EXPOSURE_TRIM = 0.9`、`FROSTVEIL_REGION_BLOOM_TRIM = 0.6` 叠加到 `weatherExposureMult / weatherBloomMult`。
- **EW-07 构建**：`vite.config.ts` `sourcemap: process.env.EVERWORLD_SOURCEMAP === '1'`（默认不产 `.map`；`dist` 由 164 文件 / 含约 5.5 MB map 变为 161 文件 / 12,538,460 B / 0 map）。
- **EW-02 样式**：`style.css` 新增触屏层（`body.touch-ui`、`.touch-controls`、`.touch-stick`、`.touch-actions` 3×2 网格，暂停键 `grid-column: 1; grid-row: 1`）、`touch-action: none`、`(pointer: coarse) and (max-height: 560px)` 下 `hud-left` 缩放、触屏紧凑样式，并把 `.tutorial-hint` 改泊中上（避免压住触屏按钮簇）。
- **EW-08 文档**：`GAME_OVERVIEW.md`（约 4.5 万行 / 45,428 行、84 文件、Vitest 45 文件 463 项、`dist` 161 文件 11.95 MiB、脚本 93 个）入库并列入 README 文档索引；`README.md`、`RELEASE_NOTES_v2.0.0.md`、`KNOWN_ISSUES.md` 同步触屏、存档码、`C`/`T` 热键与验证边界；新增 `V2_0_0_ISSUE_FIX_REPORT.md`。

### Not done / Known limitations
- **EW-04 延后**：`src/game/app.ts` 未拆分（8,500 行，较基线 8,382 行 +118）。
- **EW-09 未改名**：公开检索见 Steam 游戏 `EverWorld`（Light Up Game Studios，2022）与 K.A. Applegate 小说系列 `Everworld`；中文名「星岚驿」未见重名；未做官方商标检索，待用户定夺。
- **触屏验证边界**：只在无头 Chromium 移动视口模拟（844×390、640×360）下验证；真实 Android Chrome / iOS Safari、真实手机性能未测（KI-43 仍开放）。
- **EW-06 验证边界**：只对高画质做同机位前后量化；中/低画质未做前后对照，未经真人观感复评。
- 本轮未重跑 17 套历史回归，未重采样有头 FPS / 内存。

## [2.0.0] — 2027-01-01（正式版上线：合规包、玩家向说明、反馈入口、真人完整通关验收）

### Added
- **合规与许可**：根目录 `LICENSE`（**代码 MIT**，明确范围不含游戏内容）、`CONTENT-LICENSE.md`（游戏内容 © 2027 ghjxyc 保留所有权利）、`THIRD_PARTY_NOTICES.md`（Three.js MIT 全文；Kokoro-82M Apache-2.0 / ACE-Step 1.5 MIT 离线生成声明与来源；开发工具链许可；无外部素材入库）、`PRIVACY.md`（无账号/无遥测/无后端，仅浏览器本地存储：IndexedDB `everworld-save` + localStorage 镜像 `everworld-save-slot-1`、画质 `everworld.settings.quality.v1`、音量 `everworld.settings.volume.v1`）。
- **玩家向文档**：`RELEASE_NOTES_v2.0.0.md`（内容清单、操作表、运行环境、已知限制、反馈方式、致谢与 AI 声明）、`V2_0_0_RELEASE_REPORT.md`（上线决策、验证、发布记录）、README 顶部新增「立即游玩 / 许可 / 隐私」入口。
- **反馈入口**：`.github/ISSUE_TEMPLATE/bug_report.yml`（含 A/B/C/建议分级与浏览器/画质字段）+ `config.yml`；标题页页脚新增「问题反馈」链接（指向 GitHub Issues）。
- **发布页元信息**：`index.html` 新增 `description`、`theme-color`、`og:*` / `twitter:*` 分享卡片（`public/og-cover.png` 987,193 B 标题页截图封面）、`author`；`scripts/pages-v200-live-probe.mjs` 线上探针（新增元信息/页脚/合规文档 served 检查）。
- **构建**：`build` 脚本追加 `node scripts/copy-release-docs.mjs`，将 `LICENSE` / `CONTENT-LICENSE.md` / `THIRD_PARTY_NOTICES.md` / `PRIVACY.md` / `RELEASE_NOTES_v2.0.0.md` 复制进 `dist/` 随 GitHub Pages 发布；`package.json` 增加 `"license": "MIT"` 与 `pages:probe:v200`。
- **真人试玩记录**：`docs/evidence/v2.0-playtest-user.md`、`PHASE_14_FEEDBACK_LOG.md` PF14-001 —— 用户本人 2027-01-01 完成一次从标题页到正式结局《长夜有灯》的真人完整通关，反馈「我玩了一遍感觉已经很可以了」，无 A/B/C 类问题报告；**Phase 15 门禁 #14（KI-42）满足并关闭**。

### Changed
- 版本 `1.10.0 → 2.0.0`（`package.json` / `package-lock.json`）；结局字幕与制作名单改为 `v2.0.0 正式版结局` / `v2.0.0 正式版《长夜有灯》`，制作名单新增语音/配乐/引擎许可行；`scripts/phase14-e2e.mjs` 版本字面量同步为 `v2.0.0`。
- 标题页页脚由开发阶段文案 `Phase 16 · 战斗表现升级与角色中文语音` 改为 `v2.0.0 正式版 · 三幕主线《长夜有灯》` 并追加「问题反馈」链接；`src/style.css` 新增 `.title-footer a` 样式。
- **上线定位（用户 2027-01-01 拍板）**：以现有三区域 + 15 主线内容作为正式版（1.0 内容规模）；**代码 MIT、内容保留**；**先 PC 键鼠上线，移动端触屏后续更新**。相对 v1.10.0 **无玩法/剧情/数值/存档改动**，`SAVE_VERSION = 6` 不变。

### Known limitations（正式版发布说明已写明）
- 仅 PC 键鼠；移动端触屏未实现；Safari/iOS、低端硬件的部分行为未实测（KI-43 / KI-56）。
- 动态插值台词、多说话者对白、拼接对白、见闻录/结局旁白无语音（KI-52）；配乐为 54–64 s 整曲淡入淡出循环而非无缝（KI-55）；`hitsLanded` 恒 0 仅 QA 指标（KI-53）；首屏长帧/资源观察项见 `KNOWN_ISSUES.md`。
## [1.10.0] — 2027-01-01（音频升级：Kokoro 语音替换 + ACE-Step 循环配乐）

### Added
- **循环配乐运行时**：`src/game/music.ts`（`MusicDirector`：单 `<audio loop>`、`loadManifest()` 非阻塞加载 `./audio/music/manifest.json`、`setTrack(id|null)` 幂等请求、`update(dt)` 推进 1.1 s 淡出 → 1.8 s 淡入交叉切换、`setDucked(on)` 语音播放时压低到 45%、`retry()` 在用户手势内重试被拦截的自动播放、`dispose()`、`getDebugState()`；manifest/文件缺失或播放失败静默退回程序化环境音）。`app.ts` 接线：`syncMusicTarget()` 按 `mode / ending overlay / currentBiome / 主线 Boss aggro` 选曲（title/intro/loading→`title`；playing/paused→Boss 战 `boss` 否则区域曲 `xinglan`/`wetland`/`frostveil`；结局→`ending`）；主循环 `frame()` **在所有模式下**调用 `music.update(dt)`；语音 `onStatus` 驱动 `setDucked`；`onToggleSound`/`applyVolumeSettings` 调 `music.sync()`；三处 `audio.unlock()` 后 `music.retry()`；`pagehide` 调 `music.dispose()`；debug API 新增 `getMusicState()`。
- **6 首循环 BGM**：`public/audio/music/{title,xinglan,wetland,frostveil,boss,ending}.mp3` + `manifest.json`（schema 1、`backend "ace-step-1.5-turbo+ffmpeg"`、`baseUrl "./audio/music/"`），合计 **2,884,381 B / 360.0 s**（64 kbps 联合立体声 44.1 kHz，两遍 EBU R128 loudnorm，首尾淡入淡出；各曲 54–64 s）。`tools/music/`：`music-plan.json`（caption/BPM/调/seed/take/响度）、`generate-music.py`（ACE-Step 1.5 `acestep-v15-turbo` DiT-only 8 步，固定 seed，默认 offload-to-CPU 以适配 8 GB 显卡）、`build-music.py`（仅需 python+ffmpeg：atrim/afade/loudnorm/libmp3lame + ffprobe/volumedetect 校验 + manifest/报告）、`music-build-report.json`、`README.md`。npm scripts 新增 `music:build`、`e2e:music`。
- **语音引擎替换（关闭 KI-51）**：131 条语音由 `edge-tts` 全部改为 **Kokoro-82M-v1.1-zh**（Apache-2.0，本地离线 ONNX）重渲染，条数/文件 key 不变，**4,936,608 B / 822.8 s → 4,946,214 B / 813.6 s**；`public/audio/voice/manifest.json` 增写 `backend: "kokoro-82m-v1.1-zh"` 与每说话人 `engine/voice/speed/label`。新增 `tools/voice/build-voice-kokoro.py`、`run-kokoro.mjs`（`npm run voice:build`）、`requirements-kokoro.txt`、`voice_probe.py`、`README.md`；旧 `build-voice.mjs` 降级为 `npm run voice:build:legacy`（仅追溯，不用于入库素材）。G2P：`×`→「乘」、`·`→去掉，音素含未知符号 `❓` 判失败不写半成品。
- **测试**：`tests/music.test.ts`（12 项：6 曲资产契约 + 报告/manifest/plan/磁盘一致 + `MusicDirector` 9 个状态机用例）；`scripts/music-e2e.mjs`（11 项无头 Edge：标题曲自动起播并淡入至 hold、真实网络拉取、进入世界交叉切到区域曲、语音播放压低/关闭恢复、暂停保持、回标题切回）；`scripts/pages-v110-live-probe.mjs`（v1.10.0 线上探针）。

### Changed
- 版本 `1.9.0 → 1.10.0`；结局屏幕版本标识 `v1.10.0 正式结局`，`scripts/phase14-e2e.mjs` 版本字面量同步；`package.json` 的 `voice:build` 改指 `run-kokoro.mjs`。
- `src/game/voice.ts` 的 `VoiceManifest` 类型补 `backend?` 与 `voices[].speed?/engine?`（仅构建期元数据）；`VoiceManager` 运行时代码未改。
- 存档保持 `SAVE_VERSION = 6`；未改剧情/任务/地图/敌人数值/Boss 机制/昼夜周期/结局文本；语音「音乐」滑杆同时控制配乐与程序化环境底噪。

### Fixed
- **KI-51（`edge-tts` 授权边界，已解决并关闭）**：语音改由 Apache-2.0 的 Kokoro 离线生成，仓库不再分发无明确再分发授权的 `edge-tts` 产物（旧素材备份在仓库外）。
- `MusicDirector.dispose()` 未清空 `active`（单测发现）；`music.update(dt)` 原先只在 `stepPlaying()` 内调用导致标题页配乐淡入不推进、标题曲静音（E2E 发现）——已移到 `frame()` 全模式推进。
- `tools/music/build-music.py` 初版 loudnorm 量测滤镜缺分隔符、复用旧报告时把 `tracks` 列表当字典；`generate-music.py` 在 8 GB 显存上常驻布局导致 62–68 s 曲目被显存预检拒绝（改默认 offload-to-CPU）。

### Known limitations
- **听感未经人工听校/复听**：Kokoro 语音（多音字/断句/声线辨识度）与 ACE-Step 配乐（风格贴合、旋律质量、循环接缝）只有自动校验（文件头/大小/时长/响度/非静音）与浏览器运行验证（KI-54 扩展）。
- 配乐为整曲淡入淡出后 `loop` 循环，**不是音乐级无缝循环**；6 首为通用器乐生成，未按场景逐段编排（观察项 KI-55）。
- KI-42 真人试玩 `WAITING_FOR_USER_PLAYTEST` 仍开放；KI-43（Safari/真实移动/低端/触屏）、KI-52、KI-53 不变。
- 以上均为自动化验证（Vitest + 无头 Edge E2E + 线上探针），不等同于真人试听或真人游玩。

## [1.9.0] — 2026-12-31（Phase 16：战斗表现与角色声音沉浸升级）

### Added
- **16-B 战斗表现规划层**：`src/game/combatPresentation.ts`（`CombatRank`/`CombatFxTheme`/`FX_PALETTES`；`themeForEnemy/rankForEnemy`；`fxScaleForQuality` 三档；`hitStopSeconds`（轻 0.03 / 闪避反击 0.05 / 重击 0.055，+暴击 0.012、+击杀 0.018，Boss 目标 ≤0.07、全局 ≤0.09，再乘品质系数）；`hitImpactSpec`；`cameraKickSpec` 9 类事件；`deathFxSpec` 11 种 `DeathFxStyle`；`bossDefeatCinematicSpec/stepBossCinematic/computeBossCinematicCamera`；`BOSS_VOICE_KINDS/BOSS_VOICE_LINES/BOSS_SPEAKER_NAMES/BOSS_HINT_DELAY_SECONDS`）。
- **16-B 执行层**：`src/game/combatFx.ts`（`createCombatFx`：`THREE.Points` 240 粒子池 + 10 扩散环 + 6 斩击弧 + 延迟队列；`playHitImpact/playEnemyDeathFx/playBossPhasePulse/playDodgeFx/playPlayerHurtFx/update/reset/dispose/getDebugState`）；`src/game/cameraImpulse.ts`（6 槽冲量 `createCameraImpulse/applyCameraImpulse/applyBossCinematicPose/restoreCameraFov`）。
- **16-B 接线**：`audio.ts` 新增 `playHitHeavy/playDodgeCounter/playEliteDeath/playBossDeath/playVictorySting` 与 `setBusVolume/getBusVolume`；`app.ts` 命中/击杀/转阶段/受击/闪避/顿帧/镜头/过场接线；`ui.ts` 字幕 `showSubtitle/hideSubtitle` 与过场跳过提示 `setCinematicSkip`；`index.html`/`style.css` Phase 16 区块（字幕条、过场跳过、对话头像/语音状态/跳过、音量面板、紧凑暂停布局与 `@media (max-height:560px)` 极简档）。三域 Boss（蚀潮沼主/霜镜司辰/守夜残影·无相）各自拥有专属死亡 FX、过场字幕（如「蚀潮沼主 · 潮退」）与死亡语音；精英 3 种专属死亡表现；普通敌人按 kind 4 种死亡表现（尘落/冰裂/雾散）。
- **16-C 统一语音系统**：`src/game/voice.ts`（`voiceKey/voiceKeyForDialogue`、`normalizeVoiceText/fnv1a32`；`VoiceSettings` 独立 `localStorage` key `everworld.settings.volume.v1`，默认 master 0.8 / music 0.65 / sfx 0.85 / voice 0.95；`VoiceManager` 单实例播放/跳过/停止/释放/状态 `idle|playing|missing|muted|error|blocked`，manifest 非阻塞加载，任何失败自动退回文字）；Boss 5 类语音（登场/开战/二阶段/攻击提示/死亡）带字幕。
- **16-C 语音资源**：`tools/voice/voice-script.json`（131 行，6 speaker：keeper 55 / artisan 28 / ranger 33 / boss-mire 5 / boss-frost 5 / boss-gate 5）、`tools/voice/build-voice.mjs`（`--force/--only/--limit/--dry`；`EDGE_TTS_BIN`/`VOICE_PROXY`）、`tools/voice/voice-build-report.json`、`public/audio/voice/manifest.json` + 6 个 speaker 子目录 **131 个静态 MP3（4,936,608 B / 822.8 s）**、样本 `docs/evidence/phase16-voice-samples/`。
- **16-D 对话与音量整合**：暂停菜单四条独立音量滑杆（主/音乐/音效/角色语音）；对话面板头像（名字首字）、`语音播放中 · 按 X 跳过` 状态、跳过按钮、`KeyX` 跳过当前语音不推进台词；关闭对话/见闻录/暂停/结局/回标题/失焦/切后台即停音；`openLore()` 不触发语音。
- **测试与证据**：`tests/phase16.test.ts`（**31 项**：语音 key 向量/音量/131 条资产校验/VoiceManager 播放降级/战斗规划/镜头冲量/过场步进/三档画质/cancelAction）；`scripts/phase16-e2e.mjs`（**32 项**，含 5 分辨率标题+暂停/音量面板布局、音量持久化与静音、语音起播/跳过/快速推进不叠音/关闭停音/Boss 登场语音字幕、高低画质命中 FX 与 hitStop、Boss 死亡奖励先结算+过场+跳过+刷新不重播）；`scripts/phase16-history-regression.mjs`（17 套件 Phase06–16）；`scripts/phase16-perf.mjs`（有头 Edge 1600×900，7 场景，**10/10**）；`scripts/pages-phase16-live-probe.mjs`（v1.9.0 线上探针）；证据 `docs/evidence/phase16-*.{json,png}`。
- **16 文档**：`PHASE_16_AUDIT.md`、`PHASE_16_VOICE_ASSET_PLAN.md`、`PHASE_16_COMBAT_PRESENTATION_PLAN.md`、`PHASE_16_COMBAT_REPORT.md`、`PHASE_16_VOICE_REPORT.md`、`PHASE_16_PERFORMANCE_REPORT.md`、`PHASE_16_REGRESSION_REPORT.md`、`PHASE_16_FINAL_REPORT.md`。

### Changed
- 版本 `1.8.0 → 1.9.0`；`package.json` 新增 `voice:build`、`e2e:phase16`、`regression:phase16:history`、`perf:phase16`、`pages:probe:phase16`。
- 结局屏幕版本标识 `v1.8.0 → v1.9.0 正式结局`；`scripts/phase14-e2e.mjs` 版本字面量同步。
- `playerCombat.ts` 新增 `cancelAction()`（仅把 attack/dodge/hurt 复位为 idle，不改 HP、不复活死者）；`app.ts` 的 `beginBossDefeatCinematic/endBossDefeatCinematic` 各调用一次，并按画质档取过场时长（高 2.2 / 中 1.6 / 低 0.9 s）。
- 存档保持 `SAVE_VERSION = 6`（无新增字段；音量存独立 localStorage）；未改剧情/任务/地图/敌人数值/Boss 机制/昼夜周期/结局文本。
- 历史脚本适配（未删测试、未放宽断言）：`scripts/phase14-e2e.mjs`（版本字面量）、`scripts/phase13-full-run.mjs` 与 `scripts/phase13-special-e2e.mjs`（Boss 击杀后等待新建过场结束 `bossCinematic === null`，≤6 s）、`scripts/pages-phase15-live-probe.mjs` 保留 v1.8.0 断言不动。

### Fixed
- **KI-50（P1，历史回归发现）**：Boss 击杀过场结束后的输入缓冲/后摇/hit-stop 余量 —— 过场冻结模拟期间击杀一刀的后摇与连按缓冲的下一刀被保留，过场结束第一帧自动挥出，令 E 交互在约 0.4–1.0 s 内被判 `busy`；修复后 `phase13-full-run` 61/61。
- 战斗反馈平淡：命中/重击/闪避反击/暴击/击杀现在有主题色粒子+扩散环+斩击弧+短促 Hit Stop（≤90 ms，仅缩放模拟步长）+镜头冲量+新合成音效；普通/精英/Boss 死亡各有专属演出。
- 全程无角色语音：131 条静态普通话语音 + 四轨音量 + 字幕 + 跳过 + 失败退回文字；Boss 5 类语音。
- 暂停菜单在 640×400 / 800×500 下音量面板与画质卡重叠（重写 Phase 16 暂停/音量布局与矮屏媒体查询）。

### Known limitations
- `edge-tts` 生成语音的非正式商用接口/再分发授权边界（KI-51，需用户决策）。
- 动态插值台词与 5 条多说话者 Phase04C 台词无语音（KI-52）；语音无人工听校（KI-54）。
- 以上均为自动化验证（Vitest + 无头 Edge E2E + 有头 Edge 性能 + 线上探针），**升级后的战斗手感与语音听感无真人复验**；KI-42 仍 `WAITING_FOR_USER_PLAYTEST`。
- Safari / 真实移动设备 / 低端硬件 / 触屏仍未验证/未实现（KI-43）。

## [1.8.0] — 2026-12-30（Phase 15：全面修复与代码质量审计）

### Added
- **15-A 输入与对话**：`src/game/dialogueKeys.ts`（数字键 1–9 / 小键盘映射、选项武装延迟判定）；`InputManager.resetState()/isEnabled()/clearTransientQueue()`；统一输入恢复入口 `restoreGameplayInput()` 与 `recoverInputFocus()`；对话选项序号徽章与“按 1–9 或点击选择 · Esc 离开”提示；260 ms 可信点击武装延迟（防双击误选，编程式点击豁免）。
- **15-A 存档与恢复**：`SaveStorage.saveSync()/loadFallback()`（`localStorage` 同步镜像）、`saveStamp()`（同时识别 number 与 ISO 字符串 `savedAt`）、`pickNewerSave()`、外部写入保护；`buildSaveGame()` 姿态/相机/时间净化与 `saveAnchor` 安全落点；`pagehide`/`visibilitychange(hidden)` 同步落盘；`resetForNewGame()` 重置 `saveAnchor`。
- **15-A 采集与教学提示**：`interactionRules.ts` 新增 `updateGatherArming()/shouldCancelGatherForMove()`（按住移动键也能开始采集）；`tutorial.ts` `pickTutorialHint` 按 `promptKind` 优先专项提示；采集完成清提示 + 4 s 冷却；已采尽节点置灰再生提示（`.interaction-prompt.disabled`）；教学小笺自动隐藏后 16 s 冷却、6.5 s 展示、通道/死亡/治疗中不弹，桌面移左侧、矮屏移右下。
- **15-A 开局导航与 HUD**：HUD 目标卡与任务追踪条统一（开局仅一个目标；信标开始推进后恢复旧信标目标与 pips）；`#objective-compass` 罗盘方向箭头（唯一最近目标，<2.5 m 隐藏）；`#npc-nameplates` 三位 NPC 头顶名牌；小地图对比度/箭头/外圈加强；`@media (max-height:560px)` 矮屏紧凑布局（640×400 / 800×500 无重叠）。
- **15-A 重开确认**：游戏内确认框 `#confirm-dialog`（`ui.showConfirm()`，默认聚焦“保留存档”，Esc/遮罩取消，说明后果），移除 `window.confirm`。
- **测试与证据**：`tests/phase15.test.ts`（14 项：数字键映射/武装延迟、采集 arming、存档镜像选择/ISO 时间、教学提示优先级、10–144 FPS 时钟一致性）；`scripts/phase15-e2e.mjs`（35 项，含 5 分辨率布局、A–G 专项、真实鼠标点击武装、刷新不回档、重开确认框）；`scripts/phase15-history-regression.mjs`（15 套历史回归汇总）；`scripts/pages-phase15-live-probe.mjs`（v1.8.0 线上探针）；证据 `docs/evidence/phase15-*.{json,png}`。
- **15 文档**：`PHASE_15_A_REPAIR_REPORT.md`、`PHASE_15_FULL_CODE_AUDIT.md`、`PHASE_15_BUG_TRACKER.md`、`PHASE_15_REGRESSION_REPORT.md`、`PHASE_15_FINAL_REPORT.md`。

### Changed
- 版本 `1.7.0 → 1.8.0`；`package.json` 新增 `e2e:phase15`、`regression:phase15:history`、`pages:probe:phase15`。
- 结局副标题/制作名单版本标识 `v1.7.0 → v1.8.0`；`scripts/phase14-e2e.mjs` 对应版本字面量断言同步更新（其余历史测试未删除、未放宽）。
- 存档保持 `SAVE_VERSION = 6`（无新增字段，旧档/无 mainline 档/损坏 mainline 档兼容）。
- 未改：剧情/任务/地图/敌人与 Boss 数值/经济数值/昼夜周期（`DEFAULT_TIME_SCALE = 0.8` 分钟/秒，30 分钟游戏日）/结局文本/核心系统。

### Fixed
- 对话结束后键盘输入偶发失效、Esc 不可用、暂停继续后焦点异常、继续后被再次暂停（时间冻结）。
- 对话选项数字键 1–9 无法选择；鼠标快速点击误选其他选项。
- 自动存档滞后、行程 50 m→43 m 回退、时间回退、异常相机/姿态被保存恢复。
- 靠近沉霜木按 E 只弹教程提示 / 需连续按键才采集成功 / 采集后提示残留 / HUD 计数滞后 / 采尽无反馈。
- 开局双目标冲突、旅途小笺连弹遮挡中央视野、最近目标无方向箭头、小地图可读性差、NPC 名牌不醒目。
- 640×400 HUD 面板遮挡、800×500 标题页文字与画质卡重叠。
- 重开依赖 `window.confirm`。
- 低于 20 FPS 时昼夜推进变慢（世界时钟不再复用 0.05 s 模拟钳制）。
- 审计新发现：`resetForNewGame()` 未重置 `saveAnchor`。
- 全项目审计共登记 21 项缺陷（P1×6、P2×13、P3×2），全部修复；6 项残留风险（P15-R01..R06：KI-42/43/41/44/46、未重建性能基线、矮屏观感、历史脚本采样波动）保持开放/观察。

### Known limitations
- 以上均为自动化验证（Vitest + 无头 Edge E2E + 历史回归），**无真人复验**；KI-42 仍 `WAITING_FOR_USER_PLAYTEST`。
- 未重建性能基线（未改渲染逻辑/资源数量）；FPS 仍引用 Phase 14-D 基线。
- Safari、真实移动设备、低端硬件、触屏仍未验证/未实现（KI-43）。

## [1.7.0] — 2026-12-30（Phase 14：三域体验深化与终局打磨）

### Added
- **14-A 真人试玩闭环准备**：`PHASE_14_AUDIT.md`（基于 v1.6.0 源码的 15 任务衔接/三域节奏/三 Boss/成长装备/卡关点/结局/已知问题/最优先问题审计）、`PHASE_14_PLAYTEST_GUIDE.md`（17 步真人试玩操作、预期、观察点与截图清单）、`PHASE_14_FEEDBACK_LOG.md`（A/B/C/D/E 分类台账，状态 `WAITING_FOR_USER_PLAYTEST`，0 条真实反馈）、`PHASE_14_A_REPORT.md`。
- **14-B 主线引导与节奏**：`src/game/mainline.ts` 新增 `getMainlineGuidance`（15 任务目标/坐标/距离/文案；`main-06` 湿地入口→渡口旧记录、`main-10` 北门盐碑→旧观星台两段式）、`getActTransitionCopy`（仅 main-06/10/15 幕/终章切换）、`getMainlineProgressHint`（NPC 当前任务提示，与 offer 互斥）；`app.ts` 接入 HUD“最近目标：… · 约 N m”、小地图主线优先、对话 hint 注入与幕切换 toast；`dialogues.ts` 追加 `progressHint`；`ui.ts` 幕切换 toast 提权到 3；报告 `PHASE_14_QUEST_PACING_AUDIT.md`、`PHASE_14_B_REPORT.md`。
- **14-C Boss 战斗反馈**：新增 `src/game/combatFeedback.ts`（六遭遇 intro/phase2/defeat 三态横幅与真实机制提示）；`ui.ts` 新增 `showBossBanner/hideBossBanner/getBossBannerState`，`index.html`/`style.css` 新增 `#boss-banner` 与 elite/boss/phase 三套样式；`audio.ts` 新增 `playBossPhase()`；`app.ts` 接入首次警觉 intro、Boss 转阶段 phase banner + 音效、首次击杀 defeat banner 与 snapshot `bossBanner`。**Boss/装备/熟练度数值未改**；报告 `PHASE_14_C_REPORT.md`、`PHASE_14_COMBAT_BALANCE.md`。
- **14-D 结局演出与结局后世界**：`buildEndingView` 新增章节“终章 · 长夜有灯”、副标题/credits `v1.7.0`、`continueHint`；`ui.showEnding` 分段入场动画与 `ending-enter` 类，`style.css` 晨曦 wash/上浮/逐行显现；`worldTime.ts` 新增 `ENDING_DAWN_MINUTE=5*60+40`，`refreshDayNightEnvironment` 在 `endingSeen` 时采样黎明，HUD 世界时钟“天明 · 长夜有灯”，不改原始存档 `worldTime`；`audio.playEndingDawn()`；`getSnapshot` 新增 `mainlineGuidance`、`bossBanner`、`ending` 诊断字段。核心结局文本/触发/单次奖励/Continue 后自由探索/重复触门防重不变。
- **验证脚本与测试**：`tests/phase14.test.ts`（9 项）；`scripts/phase14-e2e.mjs`（26/26 PASS，含真实 F 闪避、boss-gate 真实攻击到二阶段并采集 phase banner、击杀、致死 1.9s 重生、结局章节/继续/刷新恢复）；`scripts/phase14-perf.mjs`（10/10 PASS，7 场景有头 1920×1080，证据 `docs/evidence/phase14-perf.json` 与 4 张截图）；`scripts/pages-phase14-live-probe.mjs`（线上探针）；证据 `docs/evidence/phase14-e2e.json` 与 3 张截图。
- **文档回写**：`README.md`、`CHANGELOG.md`、`GAME_DESIGN_DOCUMENT.md`、`docs/PERFORMANCE.md`、`KNOWN_ISSUES.md`、`TEST_REPORT.md`、`PROJECT_PHASE15_ROADMAP.md`、`PHASE_14_FINAL_REPORT.md`。

### Changed
- 版本 `1.6.0 → 1.7.0`；`package.json` 新增 `e2e:phase14`、`perf:phase14`、`pages:probe:phase14`。
- 存档仍为 v6（未升版，无新增字段）。
- 性能基线更新至 Phase 14（`docs/PERFORMANCE.md` §0-I）：title 80.5 / xinglan 222 / wetlandExplore 198.5 / wetlandCombat 170 / frostveilExplore 237 / frostveilCombat 234.5 / ending 223.1 FPS；titleReady 1650ms、firstEnter 1899ms；GPU 帧时间/显存 `null`。

### Fixed
- 主线中后期 HUD 缺少最近目标/距离、小地图未跟随当前主线 → 接入 `getMainlineGuidance` 并覆盖 `main-06`/`main-10` 两段式目标。
- 幕切换提示可能被见闻录/熟练度 toast 挤掉 → 幕/终章 toast 优先级提至 3。
- 结局副标题/制作名单仍硬编码 `v1.6.0`/`Phase 13`、结局缺少章节与保存提示、结局后世界无变化 → 全部修正为 v1.7.0 并新增章节/入场/晨曦/音效/持久化黎明。
- Boss 二阶段只有通用 toast、机制不可读 → 补专属 phase banner 与机制关键词提示。

### Known limitations
- **KI-42 保持 `WAITING_FOR_USER_PLAYTEST`**：尚无真人完整通关；`phase14-e2e`/`phase14-perf` 为自动化浏览器测量，不等同真人体验或真实低端设备。KI-43 仍开放（Safari/真实移动/真实低端 `NOT_TESTED`，触屏未实现）；KI-41/44/46 观察；GPU 帧时间/显存 `null`。
- 真人试玩后可能发现的新卡点/难度/演出意见尚未知；`PHASE_14_FEEDBACK_LOG.md` 当前 0 条反馈。

## [1.6.0] — 2026-12-30（Phase 13：核心玩法与完整剧情《长夜有灯》）

### Added
- **13-A 主线顶层设计**：`PHASE_13A_MAIN_STORY_DESIGN.md`（三幕《长夜有灯》、15 个主线任务、连续性检查、正式结局设计）；`PHASE_13A_REPORT.md`、`PHASE_13_AUDIT.md`。
- **13-B 主线状态机与正式结局**：新增 `src/game/mainline.ts`（`main-01..main-15`、线性前置、旧委托映射、唯一奖励、损坏档修复、支线状态、QA 前缀夹具）；`dialogues.ts` 增量追加主线/支线选项；`app.ts` 接入主线运行、奖励结算、HUD 目标、星门提示、结局流程；`overlay.ts`/`ui.ts`/`index.html`/`style.css` 新增《长夜有灯》结局覆盖层（结局文本、NPC 归宿、统计、制作名单、继续探索）；存档保持 **`SAVE_VERSION = 6`**，`mainline` 为向后兼容增量切片；旧档/损坏档可正常进入游戏。报告 `PHASE_13B_REPORT.md`。
- **13-C 三域精英与 Boss**：新增 3 精英（林径狩影、芦影哨卫、听风残卫）与 3 两阶段 Boss（蚀潮沼主、霜镜司辰、守夜残影·无相）；独立前摇/预警圈/弹幕/扇形/十字/星环 pattern、阶段阈值与行为切换、动态生成与击败卸载、玩家死亡/读档满血重置；奖励 6 件唯一装备。报告 `PHASE_13C_REPORT.md`。
- **13-D 成长与装备平衡**：主线/支线一次性熟练度事件；Boss 数值调整（`boss-frost` 250→300 HP、防御 9→10；`boss-gate` 300→360 HP、防御 10→11）；`tests/phase13d.test.ts` 确定性平衡模拟（4 套 loadout / Boss TTK / 承伤 / 强化收益 / 奖励定位）。报告 `PHASE_13D_REPORT.md`。
- **13-E NPC 弧线与关键支线**：岑岚/云朔/闻砚结局状态与阶段对白；可选支线「岑岚的旧灯芯」「云朔的北行路签」（采集交付、原子扣物、唯一奖励、完成对白与熟练度事件）。报告 `PHASE_13E_REPORT.md`。
- **13-F 自动化与性能**：`scripts/phase13-common.mjs`、`scripts/phase13-full-run.mjs`（61/61，从正式开场经旧委托/主线 15 任务/3 精英+3 Boss/结局/继续探索/刷新恢复全程真实流程，不直接写主线状态）、`scripts/phase13-special-e2e.mjs`（26/26，旧档/损坏档兼容、任务中刷新、支线、区域往返、Boss 死亡重置、无重复奖励）、`scripts/phase13-perf.mjs`（5/5，含 QA 压力夹具同时生成 3 Boss+3 精英、战后卸载、Boss 击败卸载、霜垣冷加载时间）；`scripts/pages-phase13-live-probe.mjs`（线上探针）；`tests/phase13.test.ts`、`tests/phase13d.test.ts`。报告 `PHASE_13_FINAL_REPORT.md`。

### Changed
- 版本 `1.5.0 → 1.6.0`；`package.json` 新增 `e2e:phase13`、`e2e:phase13:special`、`perf:phase13`、`pages:probe:phase13`。
- 保存版本保持 v6：`mainline` 增量字段（started/activeTaskId/completed/claimedRewards/pendingRewards/defeatedElites/defeatedBosses/endingSeen/endingCount/sideKeeperStage/sideRangerStage）。
- 主线敌人不挂 PointLight（保持 KI-46 活动点光恒定约束）；主线状态只由 `mainline.ts` 与 `app.ts` 运行时集中管理。

### Fixed
- `showEndingOverlay()` 中 `closeLifePanels()` 清空 overlay 栈导致结局“继续探索”按钮无效 → 先关闭生活面板再打开 `ending`。
- 星门交互提示在 `main-14`/`main-15`/结局后仍显示旧星标数量 → 按主线状态显示对应文案；旧星门已完成时仍保留主线所需交互。
- 损坏 `mainline` 存档可出现乱序 `completed` / 非零 `endingCount` → `sanitizeMainline` 仅接受单调前缀并修正结局计数；`main-10` 卡关风险（跳过北门盐碑）→ 条件改为三镜解谜完成。
- `phase13-common` 远程精英观察距离过近导致不出手 → 按敌人类型设置观察站位。

### Known limitations
- KI-42 真人试玩 `WAITING_FOR_USER_PLAYTEST`：未发生真人从开场到结局的完整通关；自动化浏览器/无头测试不等同真人体验。KI-43 仍开放（Safari/真实移动端/真实低端 `NOT_TESTED`，触屏未实现）；KI-44/46 观察；KI-41 观察（详见 `KNOWN_ISSUES.md`）；GPU 帧时间/显存 `null`。

## [1.5.0] — 2026-12-30（Phase 12：首小时体验定型、兼容性补测与体验优化）

### Added
- **12-A 真人试玩与反馈分析**：复用 `PHASE_11A_PLAYTEST_PLAN.md` / `PHASE_11A_FEEDBACK_TEMPLATE.md`；新增 `scripts/first-hour-audit-phase12.mjs`（无头 Edge 1280×720，18/18 通过，含 `phase12-first-hour-*.png` 3 张截图）；报告 `PHASE_12_AUDIT.md`、`PHASE_12A_PLAYTEST_ANALYSIS.md`、`PHASE_12A_FEEDBACK_REGISTER.md`（12-A-01~06）、`PHASE_12A_EXPERIENCE_PRIORITIES.md`。**用户尚未真人试玩，KI-42 保持 `WAITING_FOR_USER_PLAYTEST`**。
- **12-B 兼容性补测**：新增 `scripts/browser-compat-phase12.mjs`（edge|chrome|firefox|mobile）；Edge 159.0.4402.78、Chrome for Testing 161.0.8219.4、Playwright Firefox 162.0.1 无头自动化各 **20/20 PASS**（加载/WebGL2/Three/设备画像/序章/角色 GLB+14 动画/环境 GLB/移动/面板/暂停/鼠标镜头/三域传送/IndexedDB v6 存档刷新恢复/帧循环/0 错误）；移动视口模拟 20/20（键鼠驱动，推荐 low）；**触屏控制未实现，Safari/真实移动端/真实低端 `NOT_TESTED`**。报告 `PHASE_12B_BROWSER_TEST_REPORT.md`、`PHASE_12B_DEVICE_COMPATIBILITY.md`、`PHASE_12B_QUALITY_PROFILE_REVIEW.md`。
- **12-C 首小时体验优化**：新增 `src/game/firstHour.ts`（`resolveQuestGuidance` / `describeNextStep`）；`app.ts` 接入 `getFirstHourGuidance`、HUD `questTracker.guidanceText`、`computeMinimapObjective` 主委托目标（不覆盖湿地日常）、接取/交付 Toast 当前目标/下一步、序章 Space/Enter 推进；`ui.ts`、`wetlandStory.ts`、`index.html`、`style.css` 配套；新增 `tests/phase12.test.ts`（9 项）；报告 `PHASE_12C_FIRST_HOUR_FLOW.md`、`PHASE_12C_EXPERIENCE_CHANGES.md`、`PHASE_12C_IMPLEMENTATION_REPORT.md`。
- **12-D 首屏/资源/回归/发布**：新增 `scripts/first-screen-phase12.mjs`（KI-44 统一测量规范 v1，3 次冷启动：HTML 11.8 / JS load 109.1 / uiInit 1.0 / Three 836.4 / scene 1164.6 / firstRender 4896.9 / titleInteractive 2092.2 / GLB settled 11178.9 / playingFirstRaf 12134.2 ms 中位概算，无头 1280×720 本地 preview）；KI-46 复测 3 次冷缓存首入 max 58.3/21.1/20.9 ms（LongTask 0，残余单帧观察）；KI-41 120 s 长跑 82 轮 Heap 29.86→31.52 MB、scene live 差集 0、霜垣 scope 每轮卸载 0；16 场景有头 1080p avg FPS 77.8–235.5、p95 ≤21.8 ms；全量回归重跑全通过并留档 `phase12d-reg-*.json` ×8；新增 `scripts/pages-phase12-live-probe.mjs`；报告 `PHASE_12D_PERFORMANCE_REPORT.md`、`PHASE_12D_REGRESSION_REPORT.md`、`PHASE_12D_FINAL_REPORT.md`、`PHASE_12_KI_STATUS.md`、`PROJECT_PHASE15_ROADMAP.md`。

### Changed
- 版本 `1.4.0 → 1.5.0`；`package.json` 新增 `firstHour:phase12`、`compat:phase12`、`firstScreen:phase12`、`pages:probe:phase12`。
- 存档保持 `SAVE_VERSION = 6`（无新增字段；guidance 运行时派生不持久化）；快照 `phase08-visual`；GLB 仍 8 个；三域地图/任务结构/敌人种类/经济/联机/账号/付费/社交未变。
- 标题空闲预热保留（未为追求首屏数字取消）。

### Fixed
- **12-A-01**：序章提示 Space 但键盘无法推进 → `Space`/`Enter` 推进（`ui.advanceIntro()`），跳过按钮保留。
- **12-A-02**：主线追踪缺少“去哪里” → 星岚驿主委托世界目标解析 + HUD 距离行 + 小地图 `main-quest` 目标（湿地每日优先不被覆盖）。
- **12-A-03**：接取/交付 Toast 无当前目标/下一步 → 接入 `getQuestTracker`/`describeNextStep`。

### Known limitations
- KI-42 真人试玩 `WAITING_FOR_USER_PLAYTEST`；KI-43 仍开放（Safari/真实移动/真实低端 `NOT_TESTED`，触屏未实现）；KI-44 规范已统一但不宣称提速；KI-46 残余 58.3 ms 冷帧观察；KI-41 观察（detached DOM 未测、3 帧 >100 ms 未归因）；`archiveCaseHigh` 单帧 175 ms 未归因；GPU 帧时间/显存 `null`。

## [1.4.0] — 2026-12-30（Phase 11：体验校准、兼容性扩展与留存闭环）

### Added
- **11-A 试玩方案与自动化审查**：重建 15–25 分钟三域真人试玩路线 `PHASE_11A_PLAYTEST_PLAN.md`、轻量反馈模板 `PHASE_11A_FEEDBACK_TEMPLATE.md`（30 秒简版 + 完整版）、`PHASE_11A_AUTOMATED_AUDIT.md`、`PHASE_11A_ISSUE_REGISTER.md`；KI-42 保持 `WAITING_FOR_USER_PLAYTEST`（未冒充真人）。
- **11-B 设备画像与画质推荐**：`src/game/deviceProfile.ts`（WebGL2/GPU renderer/DPR/内存/视口/粗指针/减少动效；vram 等不可得标记 `unavailable`）；标题与暂停页推荐画质行，首次启动采用建议、手动画质偏好独立持久化且不被覆盖；`PHASE_11B_BROWSER_COMPATIBILITY.md`、`PHASE_11B_DEVICE_PROFILE.md`、`PHASE_11B_QUALITY_RECOMMENDATION.md`、`PHASE_11B_PERFORMANCE_REPORT.md`。
- **11-C 留存闭环**：
  - 轻量新手引导 `tutorial.ts`：9 条行为驱动提示（move/interact/gather/combat/inventory/craft/npc/map/journal），可跳过/关闭、暂停菜单总开关、Enter/X 收起提示卡、老档不重播。
  - 跨区域委托 `crossRegion.ts`：`twin-winds`（云朔，两域到访）、`ferry-salt`（闻砚，沉星砂+霜盐）、`north-road-ledger`（岑岚，观星台/盐镜谜题/旧匣任一完成），原子扣料发奖、幂等防重复、满包拒绝、奖励克制（XP once 20 + 常规物品 + 羁绊见闻录）。
  - 旅者见闻录 `journal.ts`：24 条 / 6 类（区域、地标与遗迹、环境叙事、人物、天气与事件、重要经历），真实事件触发、唯一 ID 幂等、未解锁不剧透，独立界面（V 键/HUD 按钮）/分类/已读未读/驿使委托页签。
  - 存档 v6 增量：`journal`/`crossRegion`/`tutorial` 默认、白名单清洗、旧档兼容；`SAVE_VERSION` 保持 6；`tests/phase11.test.ts` 28 项；`scripts/phase11-e2e.mjs` 28 项 Edge 自动化；`PHASE_11C_*` 五份文档。
- **11-D 性能专项与发布**：
  - **KI-46 根因定位并修复**：敌方 LOD 隐藏时其子节点 `PointLight` 退出活动灯统计，点光数 15↔16 变化使 Three.js 全材质 shader 重编译 25–27 个程序；`enemySystem.ts` 将哨兵/首领点光解耦到常驻 `enemy-lights` 组（隐藏/死亡/重生时强度 0，灯保持 active），`app.ts` 新增标题页空闲离屏预热（`scheduleScenePrewarm`/`getScenePrewarmState`）。修复后 3 次 fresh context 首入 max 137.3 / 20.8 / 16.8 ms、LongTask 0/0/0、programs 53→53（修复前 3641.5/158.3/166.6 ms、LongTask 2/1/1、programs +25~30）。
  - 新增 `scripts/ki46-phase11d.mjs`、`scripts/perf-phase11d.mjs`（16 场景 1080p + 画质切换 + 往返）、`scripts/soak-phase11d.mjs`（300 s / 190 轮长跑）、`scripts/pages-phase11-live-probe.mjs`。
  - 报告：`PHASE_11_AUDIT.md`、`PHASE_11D_PERFORMANCE_REPORT.md`、`PHASE_11D_REGRESSION_REPORT.md`、`PHASE_11D_SAVE_COMPATIBILITY_REPORT.md`、`PHASE_11D_FINAL_REPORT.md`、`PHASE_11_KI_STATUS.md`。

### Changed
- 版本 `1.3.0 → 1.4.0`；`package.json` 新增脚本 `e2e:phase11`、`ki46:phase11d`、`perf:phase11d`、`soak:phase11d`、`pages:probe:phase11`；存档仍 `SAVE_VERSION = 6`；快照 `version` 保持 `phase08-visual`；无新增 GLB/贴图/音频。
- `scripts/integration-phase10d.mjs` 区域切换 Toast 断言 `visible ≤ 1 → visible ≤ 3`（保留旧测试 Toast 清零与队列 0 断言，适配 Phase 11 合法新 Toast）。

### Fixed
- **KI-46 湿地首入停顿**：见上（残余冷缓存 run1 单帧 137.3 ms，无 LongTask，保留观察注记）。
- **11A-01**：指针锁定下教程提示卡按钮鼠标不可点 → Enter/X 收起 + 暂停菜单开关。
- **11A-02**：踏入霜原未读石碑时区域见闻录/委托不推进 → 运行时 `frostveilArrived` 观察并持久化。
- **11A-03**：`state.ts` 克隆漏 `wetland.eventDay/eventClaims` → 补齐并测试。

### Known limitations
- **KI-42 真人试玩**：`WAITING_FOR_USER_PLAYTEST`（只能用户本人；计划与模板已交付）。
- **KI-43**：Chrome/Firefox/Safari/移动端/真实低端设备 `NOT_TESTED`；Edge 仅自动化 PASS；触屏 `NOT_VERIFIED`；`low` 档为软件画质档而非低端硬件验证。
- **KI-41**：300 s 长跑 Heap +1.62 MB、Renderer +58 geo/+2 tex/+4 programs 首两轮后平台期、场景 live 差集 0、霜垣 scope 卸载 0；残余对象未逐一命名，不宣称零泄漏。
- **KI-44**：首屏 titleReady 1428 ms / firstFrame 3382.6 ms（与 Phase 10 脚本口径不同，未宣称优化提速）；未做代码级首屏拆分。
- GPU 帧时间/显存全程 `null`；长跑 313.8 s 中 2 帧 >100 ms（最大 404.2 ms）未归因。

## [1.3.0] — 2026-12-30（Phase 10：三域沉浸体验与世界生命感）

### Added
- **10-A 体验与兼容验证**：`scripts/experience-phase10a.mjs`（有头 Edge 1600×900 三域自动走查 18/19，唯一失败暴露 KI-45）、24 张 `phase10a-*.png`；`PHASE_10A_REPORT.md`、`PHASE_10A_PLAYTEST_CHECKLIST.md`（15–25 分钟真人低负担清单）、`PHASE_10A_SCREENSHOT_INDEX.md`、`PHASE_10A_COMPATIBILITY_REPORT.md`。
- **10-B 沉浸体验打磨**：
  - `ui.ts` 统一 Toast 调度：上限 3 可见 / 队列 12 / 1.6 s 同类去重 / 优先级（warn 与手动存档=3 > good·任务奖励=2 > 普通=1 > 自动存档=0）/ 高优抢占 / 分级时长 2.3–4.7 s / 区域切换与重置清理；新增 `clearToasts()/getToastState()`、调试接口 `debugToast/getToastState/debugClearToasts`。
  - 天气视觉：`frostveilWeather.ts` 新增 `exposureMultiplier`/`bloomMultiplier`（cold-wind fog 1.18→1.08、曝光 0.90、bloom 0.82；salt-dust fog 1.42→1.24、曝光 0.87、bloom 0.74；calm 1/1/1）；`frostveil.ts` 下调星晷/刻石/指针/观星镜/claim 发光与盐镜、晶盐簇 roughness/基色，缓解盐晶/盐镜过曝。
  - `scripts/perf-phase10b.mjs` 湿地首入调查（3 次 8.3/424.6/216.8 ms；离屏预热无收益已回退，KI-46 开放）；`scripts/visual-phase10.mjs` 生成 `phase10b-*.png`；`PHASE_10B_REPORT.md`、`PHASE_10B_PERFORMANCE_COMPARISON.md`、`PHASE_10B_VISUAL_REVIEW.md`。
- **10-C 世界生命感**：
  - `npcSystem.ts`：工作/休息手势、4.6 m 接近招呼（1.5 s 举手、冷却 11 s、离开重置）、静止时缓慢转向玩家、cold-wind/salt-dust 天气前倾 0.035 rad、`getLivelinessState()`；`app.ts` 星岚低频闲谈（首次约 34 s、之后约 78 s，四条轮换短句，仅岑岚/闻砚相邻且玩家可听时触发）、`getLivelinessDebug()`。
  - `nature.ts`：湿地芦苇材质与 GLB 芦苇顶点风摆（`uWindTime` 双 sin、按高度平方、零新增 draw call）；`wetlandEcologyBudget()` 分档；`wetland-fireflies` 单 Points 64 粒（Additive、无贴图）与 4 个共享 RingGeometry/材质的涟漪，仅夜间/玩家在湿地附近显示与更新；`getDebugState().wetlandEcology`。
  - `frostveil.ts`：确定性 `frostveilWindAt(time)`（风向摆动 0.18±0.46 rad、阵风 0.46–1.10）；盐尘/寒流按风向与阵风 x+z 漂移回绕；`setParticleScale()` 按 `vegetationScale` 以 `setDrawRange` 降采样（high 150/90、standard≈98/59、low≈68/41）；debug 新增 `windAngle/windGust/particleScale/activeDust/activeWind`。
  - `audio.ts`：环境音按生境（湿地芦苇/夜间微光、霜垣风底噪）与听风脊距离偏置，复用既有节点；`app.ts` 按画质档调用 `setParticleScale` 并传天气给 NPC。
  - `tests/phase10c.test.ts`（3 项）、`scripts/liveliness-phase10c.mjs`（有头 1280×720 自动观察 10/10、9 张 `phase10c-*.png`）；`PHASE_10C_REPORT.md`、`PHASE_10C_WORLD_LIVELINESS.md`、`PHASE_10C_ASSET_AND_PERFORMANCE.md`。
- **10-D 技术债与发布**：`scripts/resources-phase10d.mjs`（无头 Edge 318.52 s / 112 检查点，GC + 场景索引差集）、`scripts/boot-phase10d.mjs`（3 次冷启动分段）、`scripts/perf-phase10d.mjs`（有头 1080p 15 阶段 + 16 图）、`scripts/integration-phase10d.mjs`（三域/天气/Toast/NPC/画质/存档幂等 7/7）、`scripts/pages-phase10-live-probe.mjs`；`PHASE_10_D_REPORT.md`、`PHASE_10_FINAL_REPORT.md`、`PHASE_10_PERFORMANCE_REPORT.md`、`PHASE_10_PLAYTEST_STATUS.md`、`PHASE_10_COMPATIBILITY_REPORT.md`、`PHASE_10_RELEASE_CHECKLIST.md`。

### Changed
- 版本 `1.2.0 → 1.3.0`；`package.json` 新增/更新脚本 `e2e:phase10`、`experience:phase10a`、`perf:phase10b`、`visual:phase10`、`liveliness:phase10c`、`resources:phase10d`、`boot:phase10d`、`perf:phase10`、`integration:phase10d`、`pages:probe:phase10`；存档仍 `SAVE_VERSION = 6`、未新增字段；快照 `version` 保持 `phase08-visual`。
- **手动存档确认 Toast 优先级修复**：`ui.ts` 对 `存档已写入|手动存档` 返回优先级 3，3 条 good Toast 占满可见槽位时仍立即可见（Phase 06 回归发现的真实问题）。
- **历史测试修正（未静默删除）**：`browser-phase09-e2e.mjs` 的 calm-vs-salt-dust 雾断言改为同帧归一化倍率（消除 10:00 vs 16:40 时间混杂，覆盖保留且更严格）；`browser-phase06-regression.mjs` 重生等待前加 2.3 s 避开长跑无头 rAF 轮询竞态（断言不变）。
- Phase 08-D 期间 `develop@8fcfe36` 的 CI lint 失败已由 `b39a229` 修复（3 个脚本 ESLint）。

### Fixed
- **KI-45**：夜间余烬休息点被岑岚 NPC 交互抢占 → `findInteractionTarget()` 对休息点距离权重 0.68、工作台 0.9，夜间按 E 正确触发休息并推进 `restCount`。
- **手动存档提示被挤压**（10-D 新发现）：见上。
- **cold-wind 泛白 / 盐尘雾偏浓 / 盐晶盐镜高光偏高**：通过曝光/泛光/雾倍率与材质高光调整缓解（AI 目检无整体泛白，真人观感仍待 KI-42）。
- **湿地首入停顿调查**：保留 KI-46 观察项，未虚构修复；10-D 1080p 采样首次进入 max 45.9 ms 未复现 200–430 ms 级停顿。

### Known limitations
- KI-42 真人试玩未完成（`PHASE_10_PLAYTEST_STATUS.md`，保持开放）；KI-43 Chrome/Firefox/Safari/移动端/真实低端设备未验证（仅 Edge 159 + RTX 5060 Laptop）；KI-46 湿地首入间歇停顿根因未定位；GPU 帧时间/显存 `null`。
- KI-41 归因为一次性 GPU 预热（318.52 s 长跑 Renderer +16 geo/+2 tex 后平台期、场景静止差集 0、霜垣 scope 卸载 0、Heap +0.065 MB），剩余 16 几何/2 贴图未逐一命名，对象级命名观察。
- KI-44 最终构建冷启动中位 titleShown 1749.9 ms / firstFrame 4246.2 ms（较 Phase 09-B 1467.8/3379.7 慢，原因未完全隔离；未实施代码级首屏优化）。
- low 档霜垣 Draw Calls 43→77 因 10-C 粒子降采样保留部分粒子（仍远低于 high 128，tris/textures 下降）；性能数据仅单机有头 Edge，不外推。

## [1.2.0] — 2026-12-30（Phase 09：三域体验验证与世界内容深化）

### Added
- **09-A 体验与兼容验证**：`scripts/experience-phase09a.mjs`（有头 Edge 1600×900 6/6：WASD 移动、鼠标/pointerLock 转向、NPC 对话、三域与画质档截图）、`scripts/browser-phase09-e2e.mjs`（无头 30/30 覆盖三域、天气、支线、谜题、配方、存档刷新、资源释放）；`PHASE_09_AUDIT.md`、`PHASE_09_A_REPORT.md`（严格证据等级表 + 人工检查清单）。
- **09-B 归因与首屏分段**：`scripts/memory-phase09b.mjs`（4 轮 182.83 s、强制 GC + CDP Heap Snapshot + 场景索引差集）、`scripts/boot-phase09b.mjs`（3 次独立冷启动分段）；`PHASE_09_B_REPORT.md`。KI-41 差集归因为敌人在飞投射物共享几何/贴图 + 每次新建且命中即 dispose 的 SpriteMaterial；KI-44 归因为冷启动 renderer-init + 首次渲染 ~1.95 s。
- **09-C 霜垣盐原内容深化**：
  - 支线 A「盐镜中的旧影」：盐封旧匣 → 盐镜 → 手记台 → 旧匣回交；奖励 `frost-salt×3 + healing-potion×1`。
  - 支线 B「听风者的遗愿」：风幡 → 听风脊远眺 → 听风石；奖励 `lamp-oil×2 + frost-salt×2`。
  - 三镜遗迹谜题：星图刻石（可读线索）→ 三面观星镜循环旋转（可无限重试）→ 对齐 `[北, 东, 北]` → 星环点亮 → 领奖座；奖励 `frost-salt×2 + frost-salt-tonic×1`；不改变原星晷闭环与唯一 `stargazer-lens`。
  - 霜盐晶配方：`recipe-frost-salt-tonic`（frost-salt×1 + starlight-grass×2 → `frost-salt-tonic`：使用恢复 HP+14 / 体力+32），`recipe-frost-salt-charm`（frost-salt×2 + star-ore×1 + lamp-oil×1 → `frost-salt-charm`：防御+3 / 体力上限+12）；沿用工作台 UI 与原子制作/满包拒绝。
  - 确定性轻量环境事件：`src/game/frostveilWeather.ts` 每 480 游戏分钟按 `(day+slot)%4` 轮换 `salt-dust`（雾×1.42、盐尘粒子）/ `cold-wind`（雾×1.18、冰晶微粒、风声增强）/ `calm`（风歇）；不扣血、随昼夜时钟自动恢复、存档无需持久化。
  - 纯程序化新交互构件（盐封旧匣、盐镜台、手记台、风幡、崖口眺台、听风石碑、三面观星镜、星图刻石、领奖座、两套 Points 粒子）纳入 `ResourceScope('frostveil-region')`；霜垣 `questObjects=38`、交互点 4→15。
  - 设计/验收文档：`FROSTVEIL_QUESTS.md`、`FROSTVEIL_PUZZLE_DESIGN.md`、`FROSTVEIL_ENVIRONMENT_EVENTS.md`、`PHASE_09_C_REPORT.md`。
- **09-D 整合/性能/发布**：`scripts/perf-phase09d.mjs`（有头 1080p 12 阶段：三域、天气、画质档、切换、两轮多区域往返、区域加载与缓存命中）、`scripts/pages-phase09-live-probe.mjs`；`tests/phase09.test.ts`；`PHASE_09_D_REPORT.md`、`PHASE_09_FINAL_REPORT.md`。

### Changed
- 版本 `1.1.0 → 1.2.0`；`package.json` 新增 `e2e:phase09`、`experience:phase09a`、`memory:phase09b`、`boot:phase09b`、`perf:phase09`、`pages:probe:phase09`；存档仍 `SAVE_VERSION = 6`（`SaveFrostveil` additive 字段）；快照版本保持 `phase08-visual`（历史回归断言不破坏）。
- `scripts/browser-phase06-regression.mjs` 工作台配方数期望 7→9（纳入 2 个 Phase 09 霜盐晶配方，属合法内容增长）。
- `src/game/world.ts` 第一层山体 `northStretch 0.62 → 1.35`，为旧观星台让出南向视野。

### Fixed
- 09-A 发现：旧观星台画面被山体内壁填满（空白）→ 调整山体北伸并重建后观星台石拱/三镜/刻石/领奖座完整可见。
- 09-A 发现：`puzzle-clue` 锚点越肩肩位落入刻石碰撞圆导致石碑遮挡半屏 → 锚点 `(-14.4,-172.0)` 移至 `(-15.4,-172.4)`。
- 09-A 发现：湿地 HUD 区域名误显示“星岚驿” → 正确显示「沉星渡湿地 / SINKFALL WETLAND」。
- 防止相机钻入实例化物件：盐晶柱/风蚀岩在路径与观星台附近排除半径加大（计数仍 72 盐晶柱 / 46 风蚀岩）。

### Known limitations
- KI-41：Renderer 一次 +14 geometry / +1 texture 台阶未能逐一命名，保留观察；不宣称彻底关闭。
- KI-44：首次渲染约 1.95 s 的 shader 编译/上传成本未降；相对 Phase 08 的 +193 ms 已归因于冷启动 WebGL 初始化（renderer-init）。
- KI-42 真人试玩未完成；KI-43 Chrome/Firefox/Safari/移动端/真实低端设备未验证；湿地首次进入存在 75 ms 单帧上传/编译卡顿；GPU 帧时间/显存 `null`。

## [1.1.0] — 2026-12-30（Phase 08：霜垣盐原垂直切片与体验稳定化）

### Added
- **08-A 资源生命周期**：新增 `src/game/resourceLifecycle.ts`（`ResourceScope` 独占/共享租约/父子级联/幂等释放，`PinnedLruCache` pin 保护与 LRU 淘汰）；新增 `scripts/memory-phase08a.mjs`（300 s、3 个区域往返周期 + CDP Heap Snapshot + Renderer.info + 区域作用域统计）。
- **08-B 画质与相机**：`qualityProfiles.ts` 三档真正接入渲染成本（像素比 1/0.85/0.7、far 460/400/320、阴影 high/standard 开、low 关、shadowExtent 44/38/30、bloom high/standard 开、low 关、fog 0.0058/0.00609/0.006496、vegetationScale 1/0.85/0.65、lodBias 1/1.15/1.35）；独立设置键 `everworld.settings.quality.v1`；标题页与暂停菜单画质选择；`nature.ts` 真实按档位缩减芦苇/莎草/草地实例并缩放 LOD 距离；`app.ts` low 档采用 `shadowMap.autoUpdate=false` + `sun.shadow.intensity=0` 避免 shader 重编译；`camera.ts` 新增 26 步 swept-sphere `sampleBoomOcclusion`、不对称平滑（收缩 24/s、恢复 4.5/s）与玩家遮挡局部透明化（opacity 0.62→最低 0.38，初始化透明材质避免重编译）。
- **08-C 霜垣盐原垂直切片**：`config.ts` 新增 `FROSTVEIL_BOUNDS/SPOTS/PATH`；`terrain.ts`/`world.ts` 扩为 176×356 m 地形（180×256 段，92,160 tris）、北侧 `northGap`/`northStretch`、盐镜/听风脊/观星台高度与顶点色；`frostveilData.ts`（`SaveFrostveil`、三线索→观星台奖励闭环、4 个交互点、奖励幂等/背包满可重试）；`frostveil.ts` 按需流式区域系统（`ResourceScope('frostveil-region')`、盐晶 GLB 72 实例、观星台 GLB 单实例、程序化盐镜/46 风蚀岩/北门/石环/听风石/星环，GLB 失败自动 fallback）；`minimap.ts` 扩展地图与地标；`items.ts` 新增 `frost-salt` 与 unique 护符 `stargazer-lens`（+3 防御 / +14 体力上限）及 `crystal` 图标；`lifeData.ts` 两处霜盐晶采集点；`ui.ts` 动态 HUD 区域标题；`app.ts` 区域启停、交互、线索提示、存档同步与 `teleportToFrostveil` QA 接口；`save.ts` 保持 `SAVE_VERSION=6`，additive `frostveil` 字段（旧档补默认值），位置夹取 z 范围扩至 [-196,122]。
- **原创资产**：`tools/assetgen/build-frostveil.mjs` 生成 `frostveil-salt-spire.glb`（128 tris / 1 材质 / 16,576 B）与 `frostveil-observatory-arch.glb`（1,148 tris / 2 材质 / 133,904 B），登记于 `ASSET_SOURCES.md` 与 `asset-manifest.generated.json`（共 8 个 GLB）。
- **文档/脚本**：`PHASE_08_AUDIT.md`、`PHASE_08_A_REPORT.md`、`PHASE_08_B_REPORT.md`、`PHASE_08_C_REPORT.md`、`PHASE_08_D_REPORT.md`、`PHASE_08_FINAL_REPORT.md`、`FROSTVEIL_REGION_DESIGN.md`、`FROSTVEIL_ASSET_REPORT.md`；`scripts/browser-phase08-e2e.mjs`、`browser-phase08c-fallback.mjs`、`perf-phase08d.mjs`、`pages-phase08-live-probe.mjs`；`package.json` 新增 `assets:frostveil`、`e2e:phase08`、`e2e:phase08:fallback`、`memory:phase08`、`perf:phase08`、`pages:probe:phase08`。

### Changed
- 版本 `1.0.0 → 1.1.0`；快照版本 `phase07-visual → phase08-visual`；缓存保持 16 项 / 24 MiB 并新增 pin 保护。
- 自动化测试期望随合法变更更新：`tests/inventory.test.ts`（新增霜盐晶）、`tests/save.test.ts`（新投影范围与 `frostveil` 默认）、`tests/wetland.test.ts`（地图范围扩大）；`tests/phase08.test.ts` 新增 Phase 08 单元测试。
- `scripts/browser-phase06-regression.mjs` 更新版本断言与资源节点数（10→12）。

### Fixed
- KI-27：区域独占资源退出即释放、共享资源引用计数、异步加载竞态保护；300 s 长跑 Renderer geometries +17（Phase 07 +104）、textures +2（Phase 07 +121），第 2 轮平台；残余 +8 geometry / +1 texture 保留为 KI-41。
- KI-40：新增相机 swept-sphere 避障、动态臂长平滑恢复与玩家遮挡淡出（自动验证通过；真人观感验收待人工）。
- KI-38/低画质：运行时切换同步耗时 3.9–6.9 ms，1.1 s 内最大帧间隔 ≤16.8 ms、0 帧 >100 ms（有头 1080p 自动采样），三档植被实例数严格递减。
- 低画质真实生效：`vegetationScale` / `lodBias` / 阴影 pass / 像素比 / 视距 / Bloom / 雾。

### Known limitations
- 第 3 轮 +8 geometries / +1 texture 尚未完全归因（KI-41）；不宣称零泄漏。
- 相机穿墙/遮挡淡出、盐晶过曝、LOD 跳变等真人视觉验收未完成（KI-42/KI-43）。
- 仅本地 Edge 验证；Chrome/Firefox 本机未安装未测试；low 档是软件限制模拟档，非真实低端硬件验证；GPU 帧时间/显存 `null`。

## [1.0.0] — 2026-12-30（Phase 07：星岚生活圈扩展与第三片探索区预研）

### Added

- **07-A 星岚生活圈扩展**：第二位原创 GLB 常驻 NPC 闻砚 `public/assets/models/npc-artisan.glb`（3,044 tris / 10 材质 / 23 骨骼 / 6 clip：Idle,Walk,Talk,Turn,Rest,Work / 529,204 B / sha256 `e4d1b936…ff81f0`），生成器 `tools/assetgen/build-artisan.mjs`；`src/game/artisanStory.ts`（支线「旧模的余温」、6 种日常物品赠礼每日 1 次/累计 6 点/原子拒绝、3 日轮换每日委托原子交付）；`npcData.ts` 闻砚四时段独立日程（西井台打水→工坊炉前 Work→东廊收工具→夜休 8.6,28.6）；`npcAsset.ts` `loadArtisanAsset/createArtisanAssetSkin`、`dialogues.ts` 支线/委托/赠礼节点、`app.ts` 预取/交互/存档/`artisanAction` QA；`SAVE_VERSION = 6` 内 additive `artisan` 字段。证据：`tests/phase07a.test.ts`、`scripts/browser-phase07a-e2e.mjs` 21/21、`docs/evidence/phase07a-*`、`PHASE_07_AUDIT.md`、`PHASE_07_A_REPORT.md`。
- **07-B 湿地生态丰富化**：`enemyAsset.ts` `createMireMarauderSkin(source, variant)` 新增 `default/elite/alpha` 视觉变体（elite 1.14× 板岩紫、alpha 1.24× 锈红、头部 3 棘冠；共用原 2,320 tris / 8 clip / 23 骨骼 GLB 与 AI）；`enemySystem.ts` `mireVariantFor`（mire-1 default、mire-2/3 elite、mire-4 alpha）与 captain 三晶冠/双肩甲轮廓；`wetlandEvents.ts` 按 `(day-1)%3` 轮换 `still-mist / lantern-tide / reed-bloom`（每日一次原子领取、`SaveWetland.eventDay/eventClaims` v6 additive）；`wetlandEventMarker.ts` 2 draw-call 事件标记；`interactables/interactionRules` 新增 `tide` 交互；证据 `tests/phase07b.test.ts`（5 项）、`scripts/browser-phase07b-e2e.mjs` 14/14、`docs/evidence/phase07b-e2e.json`、`PHASE_07_B_REPORT.md`。
- **07-C 第三片区域预研（不进入正式发布）**：`PHASE_07_C_REGION_CONCEPT.md` 对比三候选（A 霜垣盐原 / B 栖星梯田 / C 暮炉熔谷）并推荐 A（候选未批准）；隔离灰盒 `graybox.html` + `src/graybox/terrain.ts` + `src/graybox/main.ts`（180×150 m、13,500 tris、4 区、可行走/坡度/碰撞、第三人称相机、120 岩石/260 盐苇/27 拱构件实例化、2 draw-call 标记式风门/玩家占位）；Vite 多入口仅用于 dev-only 灰盒页面，`index.html` 不链接、不读写存档；`tests/phase07c.test.ts` 4 项、`scripts/graybox-phase07c.mjs` 10/10（有头 Edge 1920×1080 12 s：6 calls / 20,508 tris / p50 4.2 / p95 4.3 / p99 4.4 ms / >16.67 ms 0 帧 / 加载 674.1 ms / Heap 6.73 MB / localStorage 0），证据 `docs/evidence/phase07c-graybox.*`、`PHASE_07_C_GRAYBOX_REPORT.md`。

### Added — 07-D
- **KI-40 镜头遮挡**：`camera.ts` 新增 `setFocusPoint` / `shoulderOffset` / 纯函数 `computeOcclusionShoulder`（0.56–0.90 m 平滑肩位）；`app.ts` 主循环前扫描前方 12 m 敌人 / 9 m NPC 走廊并驱动肩位阻尼；`DebugSnapshot.cameraOcclusion`。
- **质量档（软件限制模拟，非真实低端硬件）**：`qualityProfiles.ts` high/standard/low（pixelRatioScale 1.0/0.85/0.70、far 460/400/320、shadows on/on/off、bloom on/on/off、fogScale 1.0/1.05/1.12）；`app.ts` `applyQualityProfile` + DebugApi `setQualityProfile` + `DebugSnapshot.quality`；vegetationScale/lodBias 仅记录尚未接入植被/LOD。
- **测试与证据**：`tests/phase07d.test.ts` 3 项；`scripts/browser-phase07d-e2e.mjs` 9/9；`scripts/perf-phase07d.mjs`（有头 1080p 三档 + NPC 聚集 + 切换 + 首屏）；`scripts/memory-phase07d.mjs`（300.99 s 无头 + CDP Heap Snapshot 前后对比 + DOM/Renderer/缓存采样）；`scripts/pages-phase07-live-probe.mjs`（19 项，含 graybox 404 检查）；证据 `docs/evidence/phase07d-*.json/png`。
- **发布卫生**：`vite.config.ts` 默认生产构建排除 `graybox.html`（仅 `EVERWORLD_BUILD_GRAYBOX=1` 或 dev 可用）；`graybox-phase07c.mjs` 改走 dev server；默认构建 `dist/graybox.html` 不存在。

### Changed — 07-D
- **版本**：`package.json` / `package-lock.json` `0.9.0 → 1.0.0`；快照版本 `phase06-visual → phase07-visual`；`SAVE_VERSION` 保持 `6`（artisan / wetland.eventDay/eventClaims 均 additive 兼容）。脚本新增 `e2e:phase07a/b/d`、`perf:phase07`、`memory:phase07`、`graybox:phase07c`、`pages:probe:phase07`，默认 `perf`/`pages:probe` 切 Phase 07，保留全部历史入口；`browser-phase06-regression.mjs` 版本断言适配 `phase07-visual`。
- **文档**：新增 `PHASE_07_D_REPORT.md`、`PHASE_07_FINAL_REPORT.md`；更新 README、CHANGELOG、GDD §20、ART_PIPELINE §14、docs/PERFORMANCE.md §0-E、KNOWN_ISSUES、TEST_REPORT、PROJECT_STATUS、TASK_BOARD、docs/SAVE_SYSTEM.md。

### Fixed — 07-D
- 修复 07-A/B/C 脚本与 graybox 的 15 处 ESLint 错误；`computeOcclusionShoulder` 浮点上界钳制（0.9000000000000001 → 0.9）。
- 默认生产包不再携带未批准的灰盒页面（`dist/graybox.html` = 不存在，线上探针要求 404）。

### Known limitations — 07-D
- 运行时切换 low 档会触发一次 shader/render-target 重编译卡顿（settle 后仍有 2 帧 1000 ms / 189 帧，FPS 27，p50 4.2 / p95 4.3 ms）；植被密度/LOD 参数未接入；KI-38 QA 角色皮肤切换仍有 1 帧 ~933 ms；300 s 长跑强制 GC 后 Heap Snapshot +1.427 MB、Renderer geometries +104 / textures +121，对象级归因未验证，不宣称零泄漏。

## [0.9.0] — 2026-12-30（Phase 06：资产管线扩展与性能稳定化）

### Added

- **06-B 原创 NPC GLB（岑岚）**：`public/assets/models/npc-keeper.glb`（2,788 tris / 10 primitives / 10 材质 / 23 骨骼 / 5 clip：Idle,Walk,Talk,Turn,Rest / 479,976 B / sha256 `3ed1a088…c03a43`），生成器 `tools/assetgen/build-keeper.mjs`；`src/game/npcAsset.ts`（`loadKeeperAsset`、`createKeeperAssetSkin`，状态路由 Talk/Walk/Rest/Turn synced/Idle，夜间提灯增强，缺 clip 回退）；`npcSystem.ts` 新增 `attachSkin/detachSkin/getSkinStates`；`app.ts` 接入 `getAssetState().npcs.keeper`、`setNpcAssetMode('auto'|'procedural')` 与预取。
- **06-C 原创敌人 GLB（湿地游荡者）**：`public/assets/models/mire-marauder.glb`（2,320 tris / 10 primitives / 10 材质 / 23 骨骼 / 8 clip：Idle,Walk,Chase,Alert,Attack,Hit,Stagger,Death / 448,080 B / sha256 `cbcbbe18…99c601`），生成器 `tools/assetgen/build-mire-marauder.mjs`；`src/game/enemyAsset.ts`（SkeletonUtils 克隆 4 实例、独立 mixer/材质、Attack 与 windup+recover 1.67 s 同进度、Stagger 前 0.28 s 用 Hit 尾段、死亡 synced、>22 m/>36 m 降频、缺 clip 回退）；`enemySystem.ts` 新增 `attachMireMarauderSource/getAssetStates`；`app.ts` 接入 `getAssetState().enemies.mireMarauder`、`setEnemyAssetMode`。
- **06-A 性能与加载**：GLB 单飞预取缓存（16 项 / 24 MiB，LRU，`prefetchGltf/preloadGltfLoader/clearGltfBufferCache/parseGlbBuffer/getAssetPipelineStats`）；湿地芦苇 6 tris/clump 交叉卡片阴影代理 `wetland-reeds-shadow`（680 实例，`colorWrite:false`，随滞回显隐，`castShadow=false` 本体）；帧时间新增 p50/p99/max 与 >16.67ms/>33.33ms 统计；`scripts/perf-phase06.mjs`（13 阶段 + 185 s 长跑）。
- **测试与证据**：`tests/phase06a.test.ts` 5 项、`tests/phase06b.test.ts` 3 项、`tests/phase06c.test.ts` 4 项；`scripts/browser-phase06b-e2e.mjs`（12 项）、`browser-phase06c-e2e.mjs`（15 项）、`browser-phase06-regression.mjs`（173 项）、`browser-phase06d-visual.mjs`（视觉补拍）、`pages-phase06-live-probe.mjs`；证据 `phase06-perf-after.json` + 13 截图、`phase06-regression.json` + `phase06-reg-*.png`、`phase06b-e2e.json`、`phase06c-e2e.json`、`phase06-visual.json`、`phase06-pages-live.json`。
- **文档**：`PHASE_06_AUDIT.md`、`PHASE_06_A_REPORT.md`、`PHASE_06_B_REPORT.md`、`PHASE_06_C_REPORT.md`、`PHASE_06_FINAL_REPORT.md`。

### Changed

- **版本**：`package.json` / `package-lock.json` `0.8.0 → 0.9.0`；快照版本 `phase05-visual → phase06-visual`；`SAVE_VERSION` 保持 `6`（无新增持久化字段）；`package.json` 门禁脚本切 Phase 06（`regression`→`browser-phase06-regression.mjs`、`e2e:phase06b`、`e2e:phase06c`、`perf`→`perf-phase06.mjs after`、`pages:probe`→`pages-phase06-live-probe.mjs`，保留全部历史入口）。
- **06-A 优化**：乔木/花树/松树/野花几何减面（树合计约 35.1k tris，较 05 约 −50%；野花 54→42 tris）；湿地近景阴影 pass 66,640→4,080 tris；`attachSkin(null)` 使用 `dispose:false` 修复共享缓存 handle `_cacheIndex` 误释放。
- **文档同步**：`README.md`、`CHANGELOG.md`、`GAME_DESIGN_DOCUMENT.md` §16、`ART_PIPELINE.md`、`docs/PERFORMANCE.md` §0/§0-D、`KNOWN_ISSUES.md`、`TEST_REPORT.md`、`PROJECT_STATUS.md`、`TASK_BOARD.md`、`public/assets/models/ASSET_SOURCES.md`。

### Fixed

- KI-36 湿地战斗三角面余量不足（Phase 05 853,696）：06-D 全资产终测 **699,028 tris / 654 calls**（预算 933 / 878,000，余量 178,972，10% 目标 ≤790,200 通过）。
- KI-38 QA 主动切换皮肤时一次 ~908 ms 长帧：如实记录为 QA 测试路径现象（`assetSwitch` 阶段），未隐藏。

## [0.8.0] — 2026-12-29（Phase 05：世界品质与视觉进化）

### Added

- **原创 GLB 资产与生成器（Phase 05-B）**：新增零依赖 `tools/assetgen/`（`glb.mjs`、`geometry.mjs`、`build-traveler.mjs`、`build-assets.mjs`）与 `npm run assets:build`，生成 3 个原创 GLB：`public/assets/models/traveler-rigged.glb`（627,500 B / 2,960 tris / 11 primitives / 23 骨骼 / 14 clip）、`wetland-stone-lantern.glb`（48,360 B / 456 tris / 3 材质）、`wetland-reed-cluster.glb`（12,972 B / 98 tris / vertexColors），以及 `asset-manifest.generated.json` 与 `ASSET_SOURCES.md`（原创 author-owned 授权记录）。
- **角色皮肤适配与回退（05-B）**：`character.ts` 新增 `CharacterSkin` 接口与 `attachSkin` / `getSkinMode`（外部皮肤挂到 `character.group`，隐藏程序化 rig 子节点但保留灯笼 PointLight）；新增 `travelerAsset.ts`（+Z→-Z 朝向修正、14 clip 映射、循环按速度调 timeScale、单次动作 progress 同步与回跳重播、缺失 clip 记录）；`assetPipeline.ts` 增 `loadRiggedGltf`（fetch + AbortController 15 s 超时 + `GLTFLoader.parseAsync`、统计、去重 dispose）与 `ASSET_MANIFEST` 3 条 gltf 条目；`app.ts` 首帧后异步加载、失败自动回退、QA `getAssetState()` / `setCharacterAssetMode('auto'|'procedural')`。
- **环境 GLB 接入（05-B）**：`nature.ts` 新增 `applyReedAsset` 替换 `wetland-reeds` 680 实例 InstancedMesh 的 geometry/material（保留实例矩阵与阴影滞回、dispose 旧资源）；新增 `environmentAssets.ts` 并行加载芦苇与石灯，石灯按 3 个 primitive 建 3 个 InstancedMesh × 5 实例（渡口栈桥两端 2、芦苇栈道两端 2、残塔前地面 1，塔前碰撞半径 0.28），失败回退 5 个程序化石灯。
- **美术规范**：新增 `ART_PIPELINE.md`（格式/目录/材质/骨骼动画/LOD/碰撞/加载缓存释放/性能预算/授权/验收清单/Phase 06 建议）。
- **战斗交互规则（05-A，KI-33）**：新增 `src/game/interactionRules.ts`（策略 `instant`/`read`/`service`、威胁半径 8.5 m、HUD 阻塞后缀、拒绝文案）；`app.ts` HUD 与 E 执行同源；非 `idle` / 倒地仍禁止全部交互，`service` 在战斗威胁内阻断，`instant`/`read` 在非动作中允许。
- **LOD 滞回与阴影分级（05-A，KI-32）**：新增 `lod.ts`（`nextHysteresisVisibility`、`nextLodTier`、`createLodEnvelope`）与 `lodScene.ts`；敌人 show 48 / hide 58 m、阴影 36/44 m；NPC show 50 / hide 60 m、阴影 32/46 m；芦苇阴影 <26 m 开 / >34 m 关；`enemySystem.ts` / `npcSystem.ts` / `nature.ts` / `world.ts` 接入并暴露 QA `getLodStates()`。
- **首屏分段剖析（05-A，KI-30）**：新增 `bootProfile.ts`（`entry`→`ui-init`→`renderer-init`→世界/系统/存档→`title-shown`→`first-frame` 阶段、Resource Timing、QA `getBootProfile()`）。
- **内存归因（05-A，KI-27）**：新增 `scripts/browser-memory-phase05.mjs`（300 s / 150 循环 + 2 次 CDP Heap Snapshot）；证据 `docs/evidence/phase05-memory.json`。
- **测试、脚本与证据**：`tests/phase05a.test.ts`（14 项）、`tests/phase05b.test.ts`（6 项）；`scripts/browser-phase05a-e2e.mjs`（44 项）、`browser-phase05b-visual-e2e.mjs`（31 项）、`browser-phase05-regression.mjs`（173 项）、`perf-phase05.mjs`（有头 11 阶段 + 185 s 长跑 + `assetState`/`bootProfile`）、`pages-phase05-live-probe.mjs`；证据 `phase05a-*`、`phase05b-*`、`phase05-memory.json`、`phase05-perf-after.json` + 11 张截图、`phase05-regression.json` + `phase05-reg-*.png`、`phase05-pages-live.json`。

### Changed

- **Vite 分包**：`gltf-loader` 拆为独立懒加载 chunk（44.90 kB / gzip 13.16，Vite 报告）；`three-vendor` 632.92 kB / gzip 154.84（Node zlib，因 GLTFLoader 引入更多 three 导出）；应用 `352.43 kB / gzip 119.45`；CSS 35.82 / gzip 8.55。
- **版本**：`package.json` / `package-lock.json` `0.7.0 → 0.8.0`；快照版本 `phase04c-wetland → phase05-visual`；`package.json` scripts 门禁切到 Phase 05（`smoke`→phase05a、`visual:phase05b`、`memory:phase05`、`regression`→phase05、`perf`→phase05、`pages:probe`→phase05），新增 `assets:build`，保留全部历史入口。
- **文档同步**：`README.md`、`GAME_DESIGN_DOCUMENT.md` §15 与版本适用说明、`ART_PIPELINE.md`、`docs/PERFORMANCE.md` §0、`KNOWN_ISSUES.md`、`TEST_REPORT.md`、`PROJECT_STATUS.md`、`TASK_BOARD.md`、`PHASE_05_AUDIT_REPORT.md`、`PHASE_05A_REPORT.md`、`PHASE_05B_REPORT.md`、`PHASE_05C_REPORT.md`、`PHASE_05_FINAL_REPORT.md`。

### Fixed

- KI-33 战斗中 E 交互被 `playerCombat.phase === 'idle'` 全局硬门控（HUD 提示与执行不一致）。
- KI-32 敌人/NPC 距离硬剔除与芦苇无阴影导致的 pop-in 观感（改为滞回 + 阴影分级 + 缩放过渡）。
- KI-15 `assetPipeline` GLB 管线未接线、`RiggedCharacterSystem.play()` 同名 once 动作不重播、缺 `gather/craft/rest` 动作。
- GLB 生成器 `COLOR_0` 曾将 VEC3 颜色写入声明为 VEC4 accessor（导致芦苇黑紫、石灯发白失真）：新增 `_addColorAccessor` 扩 RGBA。

### Verified

- 本机 `npm run ci`：ESLint 0 错误 0 警告；`tsc --noEmit` 0；Vitest **23 文件 / 264 项**通过；Vite build 成功（v0.8.0）。
- Phase 05-A E2E **44/44**、Phase 05-B 视觉 E2E **31/31**（含 GLB abort fallback）、Phase 05 全量回归 **173/173**（含 v1–v6 迁移与损坏存档拒绝）、300 s 内存长跑完成（Heap 23.17→25.82 MB，detached delta 0）。
- 有头 Edge 1920×1080 DPR1 性能（`phase05-perf-after.json`）：`passed=true` / `budgetPassed=true`；idle 742 calls / 649,516 tris；湿地遍历 205 / 387,192；湿地战斗 629 / 853,696（预算 933 / 878,000）；185 s 长跑 673 / 858,730；185 s Heap 36.05→36.82 MB（范围 28.12–56.57，前半 40.48→后半 41.15，+0.67 MB），不宣称无内存泄漏；GPU 帧时间/显存 `null`。
- 存档 schema 保持 v6，未修改迁移代码；v1–v6 旧档迁移、损坏存档拒绝和刷新恢复由回归脚本复验。
- 分支与提交：`phase/05-a-quality` → `phase/05-b-visual` → `phase/05-c-integration` → `develop` → `main`；CI 与 GitHub Pages 部署、线上探针结果记录于 `PHASE_05_FINAL_REPORT.md`。

## [0.7.0-phase04c] — 2026-12-29（Phase 04 收尾）

### Added

- **统一最近目标 E 键交互（Phase 04-C 模块 1）**：新增 `src/game/interactables.ts`（`resolveInteractionTarget`/`compareInteractionCandidates`）：按交互半径过滤 → 最近距离 → 0.05 m 并列桶内按 `priority` → `id` 码点稳定排序；优先级：信标/星门 10、NPC/工坊/休憩 20、叙事物件/旧灯柱 30、宝箱 40、采集点 50。`app.ts` 中所有湿地交互候选、HUD 提示与 `E` 执行共用同一解析结果，同一时刻只允许一个当前目标；相邻的叙事物件、灯柱、宝箱、采集点、NPC 不会误交互。
- **5 处环境叙事阅读（模块 2）**：新增 `src/game/wetlandStory.ts` 的 `WETLAND_LORE_ENTRIES`/`readWetlandLore`/`sanitizeLoreRead` 与 `proficiency.ts` 的 `lore:<id>` 一次性 +15 探索 XP（`lore-ferry-stone` 古渡口石碑、`lore-ferry-log` 半截航簿、`lore-tower-plate` 残塔铭牌、`lore-tower-page` 观测塔日志页、`lore-reed-post` 旧灯柱刻字）；`ui.ts`/`overlay.ts` 新增 `panelKind='lore'`/`loreId` 与 `.is-lore` 暖纸色面板（标题、分类·沉星渡湿地、正文、`E / 空格 / 点击 合上`），首次阅读写入 `wetland.loreRead` 并发放 +15 探索 XP，重读、刷新、读档、跨日均幂等；文本采地方志/航行日志/观测记录/民间刻字口吻，不揭示星门/镜界/终极真相；经实施校准把残塔铭牌/日志页调整到塔基碰撞体外可交互坐标（记录于 `PHASE_04C_PLAN.md` 第五节）。
- **3 处湿地地标发现（模块 3）**：`LANDMARKS` 新增 `wetland`（2,90,r26）、`ancient-ferry`（-22,86,r8）、`lost-tower`（34,108,r9）；首次发现各经既有 `landmark:<id>` 事件一次性 +25 探索 XP，与 04-A/B 地标共用 `claimedEvents` 幂等账本。
- **NPC 状态化问候与分支话题（模块 4）**：`dialogues.ts` 新增 `decorateWithPhase04C`/可选对话上下文：岑岚 `keeper:ferry`（guard / visit）、闻砚 `artisan:material`（steady / enhance）、云朔 `ranger:lamp`（day / night）各 1 个分支话题，选项存 `npcChoices`，再次交谈状态化问候前置显示但不移除任何玩法选项（主线/委托/强化/日常仍可见）、不锁定任何内容、不改既有主线任务流程与状态机；探索/生活/战斗 Lv.7 分别解锁岑岚「让我去看看落星台。」、闻砚「沉星砂怎么磨」、云朔「落星台那个队长」一次性 +20 对应熟练度（`npc:keeper:ferry-lore` / `npc:artisan:sand-lore` / `npc:ranger:captain-lore`），领奖后选项隐藏、重复对话不重复发放。
- **2 条日常委托与跨日重置（模块 5）**：`wetlandStory.ts` 新增 `daily` 状态机与原子事务；岑岚「渡口换灯」接取后在古渡口红柱灯柱按 `E` 真实消耗灯油×1 并点亮（`wetlandLamp.ts` 128px CanvasTexture + Sprite 加色光点，不新增实时点光源），回岑岚交付得基础恢复药剂×1 + 生活熟练度 +25（`DAILY_XP_REWARD=25`，直发不占每日桶）；闻砚「浅滩取样」交付真实消耗沉星砂×1 + 星辉草×3，得灯油×1 + 生活 +25；材料不足/部分材料整笔失败不扣料不完成；完成标记与奖励原子发放；同日重复交付无选项，按 `worldTime.day` 重置接取/添灯/完成并熄灭旧灯，覆盖刷新、退出、读档与跨日。
- **舆图目标箭头联动（模块 6）**：`resolveMinimapObjective` 优先指向当前追踪日常委托的目标（渡口换灯→灯柱/交付点，浅滩取样→交付点），无日常时回退最近未激活星门信标，皆无时 `source='none'`；`app.ts`/`minimap.ts` 接入并写入快照 `minimapObjective`。
- **存档 v6 增量（模块 7）**：保持 `SAVE_VERSION = 6`（不升 v7），新增 `daily`（`day/accepted/lit/completed`）、`npcChoices`、`wetland.loreRead` 及白名单清洗；04-A/04-B v6 缺字段读取为默认值，v1–v5 迁移链与旧档 `gateCompleted` 不降级，第四信标独立；快照版本 `phase04c-wetland`、应用版本 `0.7.0`。
- **测试、脚本与证据**：新增 `tests/phase04c.test.ts`（20 项，合计 21 文件 / 244 项）；新增 `scripts/browser-phase04c-e2e.mjs`（64 项，`phase04c-e2e.json` + 8 张截图）、`scripts/browser-phase04c-regression.mjs`（173 项，`phase04c-regression.json` + 43 张截图）、`scripts/perf-phase04c.mjs`（11 阶段含 `lorePanel` 与 185 s 长跑，`phase04c-perf-after.json` + 11 张截图）、`scripts/pages-phase04c-live-probe.mjs`；旧 `phase02/03a/03b/03c/03d/04a/04b-*` 脚本与证据未改。

### Changed

- `package.json` scripts：`smoke`/`regression`/`perf`/`pages:probe` 切到 04-C 脚本并新增 `:phase04c` 别名，保留 04-B/04-A/03-D 历史入口；版本 `0.6.0 → 0.7.0`（`package-lock.json` 同步）。
- `app.ts`/`ui.ts`/`overlay.ts`/`style.css`：统一交互候选、lore 面板、日常 handlers 与对话 action、灯柱光点、0.2 s 周期 `daily` 同步、舆图目标、快照新字段与 `phase04c-wetland`、QA API（`teleportToLore`/`teleportToFerryLamp`）、加载/reset/刷新同步。
- 文档同步：`GAME_DESIGN_DOCUMENT.md` 版本适用说明与 §14、`docs/SAVE_SYSTEM.md`、`PHASE_04C_PLAN.md`（实施校准记录）、`README.md`、`docs/PERFORMANCE.md` §0、`TEST_REPORT.md`、`KNOWN_ISSUES.md`、`PROJECT_STATUS.md`、`TASK_BOARD.md`、`PHASE_04C_REPORT.md`、`PHASE_04_REPORT.md`；`.github/workflows/pages.yml` 注释更新为 244 单测（`npm run ci` 本身无需变更）。

### Verified

- 本机：`npm run ci` 退出 0 —— ESLint 0 错误 0 警告、`tsc --noEmit` 0、Vitest **21 文件 / 244 项**通过、Vite 构建成功（Node zlib：vendor 594.90 kB / gz 144.84 + app 334.13 / gz 112.58 + CSS 35.82 / gz 8.55；JS 合计 929.03 kB / gz 257.43）。
- Phase 04-C E2E（无头 Edge 1600×900，14:09:28Z→14:10:45Z）：**64/64** 通过，`consoleErrors=[]`；覆盖 5 lore、3 地标、双日常事务与拒绝、统一交互 HUD 一致性、NPC 分支/问候/Lv.7 +20、刷新恢复、跨日、04-B v6 与 v5 旧档迁移。
- 全量回归（无头 Edge 1440×900，startedAt 14:00:41Z）：**173/173** 通过，`consoleErrors=[]`。
- 有头性能（GUI Edge 159.0.4402.78、1920×1080、dpr 1、RTX 5060 Laptop ANGLE D3D11，14:03:36Z→14:08:06Z）：`passed=true`/`budgetPassed=true`；idleOverview **836 calls / 673,486 tris**、wetlandCombat **776 / 737,892**、wetlandTraversal **282 / 299,134**（上限 933 / 878,000）；`lorePanel` 637 / 726,028；185 s 长跑 90 样本初始 35.10 → 结束 36.02 MB，范围 26.74–53.04 MB，前半 40.17 → 后半 **40.74 MB（+0.57）**，最后 30 s 均值 41.21 MB，49 次 ≥0.25 MB 回落（累计 332.73 MB、最大 18.40 MB）；未见持续单调累积但**不宣称无内存泄漏**；`gpuFrameMs/gpuMemoryMb=null`。
- 远程 CI / GitHub Pages：feature `031f7d2`；develop 合并 `4972bcd` CI #39 run `52538511734` success（14:12:21Z→14:13:22Z）；main 合并 `5a1aa1d`（见 `PHASE_04C_REPORT.md` §8 与 `PHASE_04_REPORT.md` 最终回填）；线上探针见对应章节。

### Not Included

- Phase 05 及之后内容；未改 04-B 数值、渡灯坠唯一性/强化继承、主线任务流程/状态机；`beacon:wetland` 保持一次性 +50 不入新事件表。
- 低端 GPU/核显/Firefox/Safari/移动端实机验证；真实 GPU 帧时间/显存；DevTools Heap 对象级归因；真人完整试玩。

## [Unreleased · 0.6.0-phase04b] — 2026-12-29

### Added

- **湿地敌人变体与布点（Phase 04-B 模块 1）**：`enemySystem.ts` 扩展 `EnemyKind` 为 `marauder / sentinel / mire-marauder / sentinel-captain` 与 `EnemyGroup` 5 组；新布点 `mire-1`(17,90)、`mire-2`(营地，避让箱体约 -12.89,102.56)、`mire-3`(-8.2,104.6)、`sentinel-2`(-6,101.2)、`mire-4`(30,104)、`captain-1`(34,106)；游荡者 54 HP/12 攻/5 防/近战（首杀 25 XP、重复 8 XP），哨兵队长 150 HP/15 攻/8 防/远程/120 s 独立重生（首杀 60 XP、重复 12 XP）；湿地营地三敌组清场触发 `camp:wetland:cleared` 与 `wetland.campCleared`；旧营地 `old-camp` 3 敌数值/位置/行为不变；新增 `captainDay` 每日首胜记录；新敌人视觉复用既有骨骼/几何/材质（配色、缩放、少量共享几何挂件），并加入 >55 m 距离视觉剔除与死亡后隐藏（AI/ECS 照常模拟）。
- **确定性掉落与两只旧箱（模块 2）**：新增 `wetlandDrops.ts`（`canOpenWetlandChest`/`openWetlandChest`/`applyWetlandDailyDrop`/`getWetlandEnemyEventIds`）与 `wetlandChests.ts`（营地旧箱、落星台灯匣程序化低模、开合动画、静态合批 exclude lid）；`chest:wetland-camp` 需先清场（星铁矿石×2、沉霜木×2、沉星砂×1、基础恢复药剂×1），`chest:captain-cache` 需先击败队长（渡灯坠×1（已持有则跳过并发其余奖励）、沉星砂×2、灯油×1）；整包原子校验，满包不丢不重复；游荡者每世界日前 2 次、队长每日首胜各沉星砂×1，按 `worldTime.day` 重置，满包不推进计数。
- **工坊强化 0–3（模块 3）**：`items.ts` 新增 `EQUIPMENT_UPGRADE_BONUSES`（武器 +1/+2/+3 攻击；护符累计防御/生命上限/体力上限）、`EQUIPMENT_UPGRADE_RULES`（+1/+2/+3 消耗 1/2/3 星铁矿石+沉星砂，+3 另耗灯油×1；620/820/1100 ms）、`getEquipmentTypeId`（稳定键 `type:<itemId>`）与 `getEquipmentModifiers(equipment, upgrades)`；`inventory.ts` 新增 `checkEnhanceEquipment`/`enhanceEquipment` 原子强化与 `already-owned`/`max-upgrade`/`not-owned` 原因；星岚工坊新增「强化」页签与强化卡片，背包/装备槽显示强化徽标。
- **渡灯坠唯一制作/装备与重制（模块 4）**：`items.ts` 新增 `ferry-charm`（唯一护符：未强化 防御+1/体力上限+14/移速+0.08，+3 总计 防御+4/生命上限+4/体力上限+20/移速+0.08；描述「古渡口守灯人的铜坠，灯芯早熄，铜面仍温。」）与 `recipe-ferry-charm`（生活 Lv.10 解锁；沉星砂×3、灯油×1、星铁矿石×2；780 ms）；`inventory.ts` 新增 `hasUniqueItem`、背包/装备槽/制作唯一性校验、`sanitizeInventory` 唯一去重（保留已装备或第一件）与 `sanitizeEquipmentUpgrades`；重制后继承 `type:ferry-charm` 强化等级，不依赖实例 ID；制作、灯匣均防重复且不耗材。
- **熟练度里程碑与奖励（模块 5）**：`proficiency.ts` 保留既有逐级加成，叠加 9 条里程碑（探索 Lv4 体力+6、Lv7 涉水×0.90+解锁「南边的旧渡」标记、Lv10 移速+0.10；战斗 Lv4 攻+1、Lv7 暴击+2%、Lv10 防+2；生活 Lv4 防+1、Lv7 生命+10+解锁闻砚话题标记、Lv10 采集额外×0.94 即总 ×0.7708+解锁渡灯坠配方）；新增 `camp:wetland:cleared` +60、`enemy:mire-marauder:first` +25、`enemy:sentinel-captain:first` +60、`combat:repeat-mire` +8、`combat:repeat-captain` +12；首次一次性奖励不计每日 48 战斗上限，重复奖励共用上限并按 `worldTime.day` 重置；新增 `getWadingSpeedMultiplier`/`getGatherDurationMultiplier`；**`beacon:wetland` 保留既有一次性 +50 探索 XP，未并入新里程碑事件表**。
- **存档 v6 增量与兼容（模块 6）**：保持 `SAVE_VERSION = 6` 与快照 `phase04a-wetland`；`state.ts`/`save.ts` 新增 `equipmentUpgrades`（04-A v6 缺字段读取为 `{}`，未知键丢弃、等级夹取 0–3）；启用 `wetland.campCleared/captainDefeated/openedChests/dailyDrops` 清洗；v1–v5 迁移链与星门完成旧档不降级语义保持；第四信标独立处理。
- **测试、脚本与证据**：新增 `tests/phase04b.test.ts`（19 项）；新增 `scripts/browser-phase04b-e2e.mjs`（39 项，`phase04b-e2e.json` + 11 张截图）、`scripts/browser-phase04b-regression.mjs`（173 项，`phase04b-regression.json` + 43 张截图）、`scripts/perf-phase04b.mjs`（有头 1080p 10 阶段 + 185 s 长跑，`phase04b-perf-after.json` + 11 张截图）、`scripts/pages-phase04b-live-probe.mjs`；旧脚本与证据未改。

### Changed

- `package.json` scripts：`smoke`/`regression`/`perf` 切到 04-B 脚本，新增 `smoke:phase04b`/`regression:phase04b`/`perf:phase04b`/`pages:probe:phase04b`，保留 04-A 及更早历史入口；版本保持 `0.6.0`（Phase 04 全部完成时统一升 `0.7.0`）。
- `app.ts`/`ui.ts`/`index.html`/`style.css`：工坊制作/强化双页签、强化卡片与徽标、箱体交互、首次/重复 XP 与每日掉落结算、湿地营地清场、生活 Lv10 配方锁定/唯一提示、涉水倍率传入玩家控制器、debug API（`teleportToChest`/`setProficiencyLevel`/`setCaptainRespawnRemaining`）与快照扩展（`equipmentUpgrades`/`wetlandChests`/`stationTab`/`enhancing`）。
- 性能优化（为守住 04-A 预算）：`enemySystem.ts` >55 m 视觉剔除+死亡隐藏；`npcSystem.ts` >58 m 视觉剔除；`nature.ts` 草叶 4→3、野花低面数化、`wetland-reeds.castShadow=false`（不改玩法与设计方向）。
- 文档同步：`GAME_DESIGN_DOCUMENT.md` 头部版本适用说明更新为 Phase 04-B 并新增 §13 Phase 04-B 已实现内容；`README.md`、`docs/SAVE_SYSTEM.md`、`docs/PERFORMANCE.md` §0、`KNOWN_ISSUES.md`、`TEST_REPORT.md`、`PROJECT_STATUS.md`、`TASK_BOARD.md`、`CHANGELOG.md`、`PHASE_04B_REPORT.md` 同步；`.github/workflows/pages.yml` 注释更新为 224 项单测（CI 命令 `npm run ci` 本身无需变更）。

### Verified

- 本机：`npm run lint` 0 错误 0 警告；`npm run typecheck` 0；Vitest **20 文件 / 224 项**通过；Vite 构建成功（Node zlib：vendor 594.90 kB / gz 144.84 + 应用 309.41 / gz 105.14 + CSS 35.45 / gz 8.46；JS 合计 904.32 / gz 249.98）。
- Phase 04-B E2E（无头 Edge 1600×900）：**39/39** 通过，`consoleErrors=[]`；覆盖新敌/强化/营地清场/两箱/队长重生/每日与跨日/渡灯坠 +3/丢失重制继承/唯一拒绝/04-A v6 旧档/v5 旧档迁移/刷新恢复/`beacon:wetland` +50 保持。
- 全量回归（无头 Edge 1440×900）：**173/173** 通过，`consoleErrors=[]`。
- 有头性能（GUI Edge 159.0.4402.78、1920×1080、dpr 1、RTX 5060 Laptop ANGLE D3D11）：`budgetPassed=true`；idleOverview **836 calls / 673,486 tris**、wetlandCombat **754 / 736,288**、wetlandTraversal 282 / 299,134（上限 933 / 878,000）；185 s 长跑 90 样本 Heap 初始 45.50→结束 34.82 MB，前半 41.29→后半 40.19 MB（−1.10 MB），45 次 ≥0.25 MB 回落（最大 22.98 MB），无单调增长但不宣称无泄漏；`gpuFrameMs/gpuMemoryMb=null`。
- 远程 CI / GitHub Pages：feature `454fb45` → develop 合并 `a8858b8`（CI #35 run `52528749472` success）→ main 合并 `a896f53`（CI #36 run `52528999939` success；Deploy Pages #6 run `52528999745` success）；线上探针 `scripts/pages-phase04b-live-probe.mjs` `passed=true`（`docs/evidence/phase04b-pages-live.json` + 2 张截图，9 敌 5 组、`equipmentUpgrades={}`、`dailyDrops`、HUD 0/3、控制台 0 错）；详见 `PHASE_04B_REPORT.md` §8。

### Not Included

- 04-C：NPC 分支对话与状态问候（含 Lv7 里程碑话题接入）、2 条日常委托、5 处环境叙事 `E` 阅读交互与 `lore:<id>` 经验、`daily`/`npcChoices` 等存档字段。
- 低端 GPU/核显/Firefox/Safari/移动端实机验证；真实 GPU 帧时间/显存；DevTools Heap 对象级归因；真人完整试玩。

## [Unreleased · 0.6.0-phase04a] — 2026-12-29

### Added

- **沉星渡湿地（Phase 04-A）**：`config.ts` 新增 `WETLAND_BOUNDS` / `WETLAND_SPOTS` / `WETLAND_DECKS`、6 条湿地路径、第 4 座信标 `wetland`（落星台信标，order 4，独立于星门）以及 `GATE_BEACON_IDS = ['grove','pool','ridge']` / `GATE_BEACON_COUNT = 3` / `isGateBeaconId()`。
- **地形与统一水深**：`terrain.ts` 新增湿地高度场（中心浅水潭、浅滩、7 个深水坑、POI 台地）、`wetlandMaskAt/wetlandHeightAt`、`walkableHeightAt/waterDepthAt/isDeepWater`、`waterSpeedMultiplier`、`deckHeightAt`（增量合并两处湿地甲板）、`structureOffsetAt`（入口石阶与残塔地面）、联合可行走区域 `isInPlayableRegion`/`clampToPlayableRegion`（旧圆 ∪ 入口走廊 ∪ 湿地矩形）；`core/collision.ts` 新增 `resolveCircleMovementInBounds(..., projectBounds)` 并保留旧 `resolveCircleMovement`；`player.ts` 接入联合区域、统一水深与连续减速/禁冲刺/深水阻挡。
- **世界与水面**：`world.ts` 地形网格扩为 176×216（184×226 段）并南移远山环留出湿地；`sky.ts` 抽出水面片元 shader 并新增独立湿地水面 `sunken-wetland-water`（复用波光与共享时间/颜色/太阳 uniform）。
- **湿地建筑与植被**：`structures.ts` 新增 `createWetlandStructures`（入口石阶/矮墙/半塌牌坊、古渡口石铺/栈桥/断板/搁浅沉船/石碑/旧灯柱/半截航簿、芦苇荡栈道、沉星营地棚屋/火塘/箱桶/晾架/残旗杆、落星台空心残塔及外部落石、西侧苇塘木桩与碰撞体）并一次 `bakeStaticGroup` 合批为 9 个网格；`nature.ts` 新增 `wetland-reeds` 680 簇与 `wetland-sedge` 3600 簇 InstancedMesh（芦苇合并几何优化至约 44 三角形/簇）。
- **采集与素材**：`lifeData.ts` 新增 `herb-4` 芦苇星辉草（18,91，星辉草 ×1，16 s）、`ore-3` 浅滩沉星砂（26,99）、`ore-4` 西塘沉星砂（-38,98，沉星砂 ×1，24 s）；`items.ts` 新增材料 `sunken-sand` 沉星砂（堆叠 20）。
- **舆图扩展**：`minimap.ts` 范围改为世界中心 (0,26)/半径 122；水域着色复用 `waterDepthAt` 与 `MAX_WADE_DEPTH`（浅滩/深水连续渐变，甲板/干地不染水色）；新增古渡口/残塔/营地/入口地标；N 指北保持，外圈新增目标方向小箭头（只指向星门目标）；导出 `isMinimapRevealed/classifyMinimapWater/sampleMinimapColor` 供测试。
- **星门语义拆分与存档 v6**：`progression.ts` 目标/计数/最近未激活信标只按三座星门信标，第四信标仅激活自身；`save.ts` `SAVE_VERSION = 6`，新增 `wetland` 基础切片与 `sanitizeWetland`（`visited/loreRead/campCleared/captainDefeated/openedChests/dailyDrops`），`parseSaveGame` 接受 v1–v6；旧档 `gateCompleted` 不降级（v1–v5 原 true 保留，v6 当前档要求三座星门信标全激活）；player 坐标夹取扩展为 x∈[-74,74]、z∈[-70,122] 后投影到联合可行走区域；`state.ts`/`app.ts` 接入 wetland 切片、首次进入湿地写 `visited`、快照版本 `phase04a-wetland`（schemaVersion 6）。
- **测试与证据**：新增 `tests/wetland.test.ts`（13 项）、`tests/collision.test.ts` 自定义边界投影 1 项、`tests/progression.test.ts` 扩为 6 项、`tests/save.test.ts` 扩为 24 项（v5→v6 兼容/partial 旧档/篡改清洗/wetland 清洗）；新增 `scripts/browser-phase04a-e2e.mjs`（26 项）、`scripts/browser-phase04a-regression.mjs`（173 项，唯一适配节点数 7→10）、`scripts/perf-phase04a.mjs`（8 阶段含湿地 9 s 与 62 s 长跑）；证据 `docs/evidence/phase04a-e2e.json` + 13 张、`phase04a-regression.json` + 43 张、`phase04a-perf-after.json` + 9 张截图。

### Changed

- `package.json` scripts：`smoke` / `regression` / `perf` 指向 Phase 04-A 脚本，新增 `smoke:phase04a` / `regression:phase04a` / `perf:phase04a`，保留 `smoke:phase03d` / `regression:phase03d` / `perf:phase03d` 等历史入口；版本保持 `0.6.0`（按大纲在 Phase 04 全部完成时升 `0.7.0`）。
- `GAME_DESIGN_DOCUMENT.md` 头部适用版本与 §12 Phase 04-A 已实现内容、`README.md`、`docs/SAVE_SYSTEM.md`（v6）、`docs/PERFORMANCE.md`（§8）、`TEST_REPORT.md`、`KNOWN_ISSUES.md`、`PHASE_04A_REPORT.md`、`PHASE_04_REPORT.md` 同步；`.github/workflows/pages.yml` 注释更新为 205 项单测；CI 继续执行 `npm run ci`。

### Verified

- 本机：`npm run lint` 0 错误 0 警告；`npm run typecheck` 0；Vitest **19 文件 / 205 测试**通过；Vite 构建成功（three-vendor 594.90 kB / gzip 144.84 Node zlib；应用 284.94 kB / gzip 98.08；CSS 34.69 kB / 8.31；Vite 报告 gzip 146.43/98.94/8.44）。
- Phase 04-A E2E（无头 Edge 1600×900）：**26/26** 通过，控制台错误 0；覆盖真实 W 键从旧区南坡走入湿地入口、芦苇栈道干地行走、浅滩涉水减速、深水 0.88 m 阻挡、第四信标独立激活、湿地采集与存档恢复、v5 完成星门旧档迁移、v6 篡改清洗。
- Phase 04-A 全量回归（无头 Edge 1440×900）：**173/173** 通过，控制台错误 0。
- 有头性能（GUI Edge 159.0.4402.78、1920×1080、RTX 5060 Laptop ANGLE D3D11）：idleOverview Draw Calls 833（上限 933）、Triangles 870,598（上限 878,000，首轮 938,598 经芦苇几何优化后回到预算内）；wetlandTraversal 216 calls / 338,266 tris；longRun 62 s Heap 前后半均值差 +5.64 MB（范围 22.85–46.06 MB 锯齿，列为遗留观察项）；`gpuFrameMs`/`gpuMemoryMb = null`。
- 远程 CI / GitHub Pages 核验记录见 `PHASE_04A_REPORT.md` §8。

### Not Included

- 04-B：湿地敌人变体（污泥潜行者、守塔哨兵队长）、确定性掉落、沉星砂强化 0–3、护符「渡灯坠」唯一制作/装备、熟练度里程碑与奖励（大纲 §4 的 Lv1–Lv10 累计表仅为设计基线）。
- 04-C：NPC 分支对话与状态问候、2 条日常委托、5 处环境叙事阅读交互与 `lore:<id>` 经验。
- 低端 GPU/核显/Firefox/Safari/移动端实机验证；≥3 分钟内存长跑；真人完整试玩。

## [Unreleased · 0.6.0-phase04-0] — 2026-12-29

### Added

- **GitHub Pages 在线试玩（Phase 04-0）**：`.github/workflows/pages.yml`——推送 `main` 或手动触发时运行 `npm run ci`（lint + tsc + 186 单测 + 生产构建）后上传 `dist` 并部署到 GitHub Pages（`build_type = workflow`，仓库 Pages 已启用）；`vite.config.ts` 沿用 `base: './'` 相对路径，无需改动任务资源即可在 `/Project-Everworld/` 子路径运行。
- **线上实测脚本**：`scripts/pages-live-probe.mjs` 用无头 Edge 打开线上地址、等待标题画面、点击开始进入 `playing`，采集控制台错误与截图；证据 `docs/evidence/phase04-pages-live.json`、`phase04-pages-live-title.png`、`phase04-pages-live-playing.png`（`consoleErrors: []`、`failedRequests: []`）。
- **Phase 04 大纲**：`PHASE_04_OUTLINE.md`（沉星渡湿地布局、2 种敌人变体、确定性掉落、新护符渡灯坠、工坊强化 0–3、9 条熟练度里程碑、NPC 分支与状态问候、2 条每日委托、存档 v6 设计、验收标准；待用户确认后进入 04-A 代码开发）。

## [0.6.0-phase03d] — 2026-12-29

### Added

- **成长系统与熟练度闭环（D1）**：新增 `src/game/proficiency.ts`（与既有世界目标 `progression.ts` 并列、不改名）：探索 / 战斗 / 生活三线熟练度，等级 Lv.1–Lv.10，阈值 `[0, 50, 120, 210, 320, 450, 600, 770, 960, 1170]`（`PROFICIENCY_MAX_XP = 1170`）；加成配置表：探索每级 体力上限 +2 / 移速 +0.02，战斗每级 攻击 +1 / 生命上限 +2，生活每级 生命上限 +2、Lv.4/7/10 各 防御 +1，采集读条倍率 `1 − 0.02×(level−1)`（下限 0.7）；一次性事件表 `PROFICIENCY_ONCE_EVENTS`（`gate:completed` +100 探索、`camp:cleared` +60 战斗、`quest:ember` +50 生活、`quest:highland` +80 战斗、`quest:night` +70 探索）与前缀事件 `beacon:<id>`（+50 探索）、`landmark:<id>`（7 地标，+25 探索）、`enemy:<id>`（首次击败 +25 战斗）；可重复事件 `gather` +4 / `craft` +12 / `combat:repeat-kill` +8，每日上限 `{exploration 30, combat 48, life 60}` 按 `worldTime.day` 重置；`awardProficiency(state, eventId, day)` 纯函数幂等，`claimedEvents` 去重上限 256；`sanitizeProficiency(raw, day)` 清洗非法 XP/等级/事件/每日计数并防原型链污染；`tests/proficiency.test.ts` 15 项。
- **属性派生接入与体力上限修复**：`app.ts` 的 `getDerivedAttributes()` = `deriveAttributes(PLAYER_BASE_ATTRIBUTES, [...装备, ...熟练度])`，升级 / 装备变化 / 读档统一走 `syncEquipmentStats()`；`player.ts` 新增 `maxStamina` 与 `setMaxStamina(value, grantDelta)`（增长时补差值、否则夹取、非法值回 100），休憩 / 重生 / 读档 / 装备回满改为派生上限，`tests/player.test.ts` 4 项。
- **HUD 与反馈**：`index.html` `#proficiency-hud` 三条 `.proficiency-row[data-track]`（名称 / Lv. / 进度条）；升级 toast「探索熟练度提升 · Lv.N」+ `describeProficiencyBonuses()` + 提示音；地标 / 信标 / 任务 / 敌人成长提示。
- **装备扩展（D2）**：`EquipmentSlot = 'weapon' | 'charm'`，`inventory.equipment = { weapon, charm }`；确定性词缀表 `AFFIX_DEFINITIONS`（`keen` 锋锐 攻 +2、`vital` 生息 生命 +6、`warding` 守御 防御 +1、`steadfast` 沉稳 体力 +6、`swift` 轻灵 移速 +0.08）；物品定义改为 `baseModifiers + affixIds`，`statsLabel` 由 `describeModifiers()` 生成并校验；新增 `gale-blade` 逐风长剑（攻 +7、锋锐 + 轻灵）、`starlight-blade` 星辉短剑（攻 +5、锋锐）、`frost-charm` 霜纹护符（防御 +3 / 生命 +14 / 体力 +6；守御 + 生息 + 沉稳）及配方 `recipe-gale-blade` / `recipe-starlight-blade` / `recipe-frost-charm`（工坊 6 配方）；`ward-charm` 基础护符保持 防御 +3 / 生命 +10；`equipFromSlot` / `unequipSlot('weapon'|'charm')`；`getEquipmentModifiers` / `describeEquipmentComparison`（已装备 / 装备后 / 替换当前装备 / 属性相同）；`sanitizeInventory` 拒绝物品与槽位不匹配；武器真实进入 `handlePlayerAttackHit` 伤害，护符进入防御/生命/体力上限；`tests/equipment.test.ts` 16 项。
- **装备 UI**：`#btn-weapon-slot` 武器栏（图标 / 名称 / 属性 / 未装备提示，点击卸下）；护符栏改双槽逻辑；物品详情展示类型、描述、属性、词缀、已装备状态与对比文本；`#inventory-stats` 实时显示生命 / 攻击 / 防御 / 暴击 / 体力上限；满包时卸下被拒（反馈「行囊已满，无法完成这次调整。」）但换装可进行。
- **存档 v5 与全量整合（D3）**：`SAVE_VERSION = 5`；`SaveGame` / `GameState` / `GameStore` 新增 `proficiency`；`parseSaveGame` 接受 v1–v5 并走同一 `parseCommon + sanitize*` 管线连续补齐（先清洗 `worldTime` 取得当天 `day` 再 `sanitizeProficiency`）；`createSaveGame` 写出 v5；跨系统成长钩子：信标激活 / 星门完成 / 5 Hz `syncLandmarks()` 地标发现 / 任务交付 / 营地肃清 / 敌人首次击败 / 重复击败 / 采集完成 / 制作完成；采集时长乘 `getGatherDurationMultiplier()`；`tests/save.test.ts` 扩至 21 项（v1–v4 迁移、v5 加载、非法 v5 清洗、损坏拒绝）。
- **D4 性能工具与证据**：`scripts/probe-phase03d.mjs`（有头快速 Draw Calls 拆解 + idle 截图）；`scripts/perf-phase03d.mjs`（有头 Edge 1080p 7 阶段：idleOverview 5 s / exploration 6 s / combat 7 s / lifeSimulation 12 s / dayNightCycle 9 s / npcDialogue 10 s / longRun 62 s，含 31 s 处跳第 2 日 04:40 覆盖夜晚→黎明→白昼与 UI 开关；每阶段 fps / frameMsAvg / P95 / cpuFrameMs / renderMs / drawCalls / triangles / jsHeapMb / fpsConsistency，`gpuFrameMs` / `gpuMemoryMb` 不可得记 `null`；输出 `docs/evidence/phase03d-perf-<label>.json` + 7 张截图）；基线 `phase03d-perf-baseline.json`（旧构建，单 chunk 855.36 kB / gzip 233.78 kB）。
- **静态刚体合批**：`src/game/renderBatch.ts` `bakeStaticGroup(root, { directOnly, exclude, minBucket })`（按 `material.uuid + castShadow + receiveShadow + 属性布局` 分桶，合并相对 root 变换，跳过透明 / `depthWrite=false` / 非 NormalBlending / 非 Standard|Basic / `renderOrder≠0` / 负行列式 / `userData.noBake` / 带子节点 Mesh / InstancedMesh / SkinnedMesh / morph，合并失败回退保留原 Mesh）；接入 `structures.ts`（亭 / 桥 / 观星台塔身 / 5 石灯 / 3 信标底座散石 / 星门石构金饰，动态水晶 / 轨道环 / 浑天仪 / 门环节点 / 符文盘 / 光柱标 `noBake`）、`npcSystem.ts`（各 NPC 头 / 臂 / 腿枢轴内 + 静态躯干件）、`enemySystem.ts`（躯干件 + 头 / 肩 / 腿）、`character.ts`（躯干件、头、帽子、上臂、前臂、大腿、小腿、收鞘剑柄、手持剑、提灯）；`tests/renderBatch.test.ts` 4 项。
- **Bundle 拆分**：`vite.config.ts` `build.rolldownOptions.output.codeSplitting.groups = [{ name: 'three-vendor', test: /node_modules[\\/]three/ }]`（Vite 8 / Rolldown，`manualChunks` 不适用）；产物 `three-vendor` 594.90 kB / gzip 144.84 kB + 应用 263.25 kB / gzip 90.51 kB（CSS 34.69 / 8.31）。
- **D5 验收脚本与文档**：`scripts/browser-phase03d-e2e.mjs`（88 项）；`scripts/browser-phase03d-regression.mjs`（173 项历史回归适配版，快照版本 `phase03d-growth-equipment`、`schemaVersion 5`、证据前缀 `phase03d-reg-*`，旧 03-C 脚本与证据保留不动）；`package.json` 版本 `0.6.0`，scripts：`smoke`→03-D E2E、`regression`→03-D 回归、`perf`→`perf-phase03d.mjs after`，新增 `perf:baseline` / `perf:probe`，保留 `smoke:phase03c` / `regression:phase03c` / `perf:phase03c` / `perf:phase03b` / `smoke:phase03b`；新建 `PHASE_03D_REPORT.md`、`PHASE_04_PLAN.md`、`docs/SAVE_SYSTEM.md`、`docs/PERFORMANCE.md`；更新 README、GDD（§10 Phase 03-D）、TECHNICAL_ARCHITECTURE（§9 成长/装备/存档 v5/合批）、KNOWN_ISSUES、PROJECT_STATUS、TEST_REPORT、PROJECT_ROADMAP、TASK_BOARD。
- **证据归档（旧证据零修改）**：`docs/evidence/phase03d-e2e.json` + 12 张 `phase03d-e2e-*.png`；`phase03d-regression.json` + `phase03d-reg-*.png`；`phase03d-perf-baseline/after/after-run2.json` + 各 7 张 `phase03d-perf-*-*.png`；`phase03d-probe-opt1-batch*.json/.png`、`opt2-vendor.*`。

### Verified

- 本机（D4/D5 期间多次真实执行）：`npx eslint .` 0 错误；`npx tsc --noEmit` 0；Vitest **18 文件 / 186 测试**通过（03-C 为 14 文件 / 142 项；新增 `proficiency` 15 + `equipment` 16 + `renderBatch` 4 + `player` 4，`save` 16→21）；`npx vite build` 成功（2 JS chunk + CSS）。
- `npm run smoke`（Phase 03-D E2E，无头 Edge、1600×900）：**88/88** 通过，控制台错误 0；`docs/evidence/phase03d-e2e.json`。
- `npm run regression`（Phase 03-D 历史回归，无头 Edge）：**173/173** 通过，控制台错误 0；`docs/evidence/phase03d-regression.json`。
- `npm run perf`（有头 Edge 159.0.4402.78、1920×1080、dpr 1、RTX 5060 Laptop ANGLE D3D11）：baseline / after / after-run2 三份 JSON 均 `passed=true`、控制台错误 0；默认视角 Draw Calls 1166→811（−30.4%）、阴影投射体 339→204（−39.8%）、网格 551→387、几何体 543→379、可见三角面 339,506 不变；`sceneLoadMs` 4106→3912（run2 3658）ms；长跑 62 s Heap 前后半均值差 +1.46 / +0.67 / +0.23 MB（锯齿波动，无持续增长）；同构建两轮 fps 差异 15–30%（240 Hz vsync 量化 + 外部负载），**不宣称帧率提升**；GPU 帧时间 / 显存 `null`。
- 远程 CI 结果（见 `PHASE_03D_REPORT.md` §8）：feature 远端 `86a25ef`；合并 `develop` `6118a63` → CI #19（run `52495320139`）success 42 s；合并 `main` `2850eb1` → CI #20（run `52497031172`）success 45 s（远程 CI 仅跑 lint/typecheck/test/build；浏览器 E2E、回归与有头性能在本机执行）。

### Fixed

- 回归暴露：升级/装备提升 `maxStamina` 后 `player.stamina` 仍被硬编码 100 夹取（`player.ts` 旧 `STAMINA_MAX` 与 `app.ts` 5 处 `player.stamina = 100`）→ 增加 `PlayerController.maxStamina` / `setMaxStamina`，`syncEquipmentStats()` 同步，所有回满处改用 `player.maxStamina`，`applySaveToGame` / `resetForNewGame` 调整为先 `sync` 再回满（提交 `f819517`）。
- `DebugSnapshot.equipment` 类型由单护符修正为 `{ weapon, charm }`。
- 回归脚本期望随 D1/D2 行为演进更新 7 处：营地 toast 扫描所有 `.toast.good`；continue / respawn / 药剂回血上限按派生 `maxHp` 计算；工坊配方数 3→6；休息体力改为 `attributes.maxStamina`；护符段先记录成长后的基础值再作相对增量断言。

### Not Included

- 天气 / 季节、以物易物 / 经济系统、NPC 关系与分支对话、第二区域 / 扩图（见 `PHASE_04_PLAN.md`）。
- 敌人掉落 / 装备强化 / 随机词缀（本轮明确只做确定性词缀）。
- GPU 帧时间与显存采集（接口不可得，保持 `null`）；首屏加载的进一步分段优化；低端设备 / Firefox / Safari / 移动端验证；真人完整试玩记录；GitHub Pages 部署与触控适配。
- 远程 CI 的最终结果请以 `PHASE_03D_REPORT.md` §8 与 GitHub Actions 页面为准。

## [0.5.0-phase03c] — 2026-12-29

### Added

- **世界时间核心与存档 v4（C1）**：`src/game/worldTime.ts` 纯时钟（`day/minuteOfDay/timeScale`，默认 0.8 游戏分/现实秒、范围 0.05–10，1 游戏日=30 现实分；起始第 1 日 17:30 黄昏；时段 dawn 05:00–07:00 / day 07:00–17:00 / dusk 17:00–19:30 / night 19:30–05:00）；`advanceWorldClockTick` 仅在 `mode==='playing' && overlays.size()===0` 推进；休息完成固定推进 120 游戏分钟；HUD `#world-clock`；QA `setWorldTime/setTimeScale/advanceGameMinutes`；`SAVE_VERSION=4`，新增 `worldTime/quests/npcs` 切片与 v1/v2/v3→v4 迁移清洗；`tests/worldTime.test.ts` 10 项。
- **昼夜环境与夜间表现（C2）**：`src/game/timeOfDay.ts` 连续调色纯函数（17:30 精确等于 03-B 既有暮色配方）；`sky.ts` 动态太阳/天空/云/雾/水色/星点/浮尘；`structures.ts` 按 `nightFactor` 点亮灯柱、石灯 PointLight 与亭灯，消除每帧 `new Color` 分配；`audio.ts` 夜间环境音层；`app.ts` 约 7 Hz 采样驱动曝光/Bloom/环境；`tests/timeOfDay.test.ts` 9 项。
- **统一 Overlay 栈、NPC 与对话（C3）**：`src/game/overlay.ts` 互斥栈（open/嵌套 push/LIFO/top/size/close）；`npcData.ts` 3 位 NPC（岑岚 keeper 守望者、闻砚 artisan 工坊匠人、云朔 ranger 夜巡旅人）四时段锚点/往返巡逻日程与确定性插值；`npcSystem.ts` 程序化人形、共享 ECS（`transform/npc/schedule`）、动态圆形碰撞、夜间提灯；`dialogues.ts` 数据驱动对话树/状态机/动态条件选项与接取/交付动作；`npcs.talked` 持久化；HUD `#quest-tracker`、`#btn-hud-quest-log`、`#dialogue-screen`、`#quest-log-screen` 及墨绿—石青—旧金样式；`tests/overlay.test.ts` 5 项、`tests/npcData.test.ts` 9 项、`tests/dialogue.test.ts` 12 项。
- **任务链与世界模拟（C4）**：`src/game/quests.ts` 纯任务状态机：`ember` 驿火重燃（采集 2 草 + 沉霜木 1 的合成链→交付 1 瓶灯油并扣除→基础恢复药剂 ×2）、`highland` 高地驱扰（真实肃清星风营地→复命→灯油 ×1 + 药剂 ×1）、`night` 夜巡星岚（入夜+使用灯油点灯→巡查星道中段/东林口/镜池岔口→复命→药剂 ×1 + 灯油 ×1）；前置解锁 ember→highland→night；HUD 追踪、`L` 任务札记；5 Hz `syncQuestWorld()` 投影背包/阶段/提灯/位置/营地并在 `persistGame` 前强制同步；`enemySystem.isCampCleared()`；接取/交付/奖励原子幂等、满包交付整单拒绝并回滚对话；`tests/quests.test.ts` 20 项；`tests/save.test.ts` 扩至 16 项。
- **系统修复与整合**：`handlePlayerAttackHit` 改用 `getDerivedAttributes()`（关闭 KI-18）；共享 ECS 扩至 15 实体（3 敌 + 7 节点 + 2 站点 + 3 NPC）；完成夜巡后 `sanitizeQuests` 强制 `patrolSites` 全 true；`executeDialogueAction` 返回成功/失败并重建对话树，失败不显示虚假感谢节点。
- **QA API 与测试证据**：快照版本 `phase03c-world-simulation`，新增 `worldTime/environment/npcs/dialogue/quests/overlayTop` 等切片与 `teleportToNpc/setWorldTime/setTimeScale/advanceGameMinutes`；新增 `scripts/browser-phase03c-e2e.mjs`（73 项）、`scripts/browser-phase03c-regression.mjs`（173 项，输出 `phase03c-reg-*`/`phase03c-reg-legacy-*` 不覆盖旧证据）、`scripts/perf-phase03c.mjs`（6 阶段有头 1080p）；`package.json` 版本 `0.5.0`，`npm run smoke` 指向 03-C E2E、`npm run regression` 历史回归、`npm run perf` 指向 03-C 采样（保留 `smoke:phase03b`/`perf:phase03b`）。
- **证据归档**：`docs/evidence/phase03c-smoke.json`、`phase03c-regression.json`、`phase03c-perf-headed.json`；`phase03c-*.png`（E2E 18 张 + 回归 43 张 + 有头 6 张 = 67 张）。旧 `phase03b-*`/`phase03a-*`/`phase02-*`/`phase01-*` 零修改。

### Verified

- `npm run ci`：ESLint 0 错误；`tsc --noEmit` 0；Vitest **14 文件 / 142 测试**通过（较 03-B +71）；Vite build 成功（58 modules，JS 838.12 kB / gzip 230.36 kB，CSS 33.49 kB，仅 >500 kB 提示）。
- `npm run smoke`（Phase 03-C E2E，无头 Edge 159、1440×900）：**73/73** 通过，控制台错误 0；真实键鼠/DOM 覆盖完整任务链、对话互斥、采集/制作/战斗/休息/夜巡联动、满包交付拒绝与回滚、双击防重、刷新恢复、v3→v4 迁移、篡改清洗、损坏存档拒绝。
- `npm run regression`：**173/173** 通过，控制台错误 0；Phase 02/03-A/03-B 全量回归保持；历史证据未覆盖。
- `npm run perf`（有头 Edge 159、1920×1080、dpr 1，约 81 s）：6 阶段 idle/exploration/combat/lifeSimulation/worldSimulation/longRun(30 s 跨夜→黎明→白昼)；帧率 226.6 / 235.3 / 220.9 / 224.3 / 229.7 / 240.0 fps；帧间隔均值 4.17–5.06 ms、p95 4.3 ms（idle 首测 8.3 ms）；CPU JS 均值 1.44–3.74 ms；calls 1180（idle）/400–657；三角面 404,228–763,140；`sceneLoadMs=2144.5 ms`；longRun Heap 20.1–33.13 MB 锯齿、无单调增长；GPU 帧时间 `null`（`gpuTimerSupported=false`）、GPU 显存 `null`（WebGL 不可靠）并注明。

### Fixed

- 完成夜巡后 `sanitizeQuests` 会把 `patrolSites` 洗回 false → 已完成 `night` 强制三处为 true，补单测与 E2E 断言。
- 满包交付失败仍显示感谢节点 → `executeDialogueAction` 返回 boolean，失败时以新状态重建对话树回到起点；E2E 验证任务未推进、材料未扣、奖励未发且无虚假感谢。
- E2E 持久化前满包采集超时 → 脚本真实打开背包丢弃 1 个护符腾格再采集；刷新耗尽节点断言改为“新鲜节点时间戳精确恢复、其余为存档子集、过期节点正常重生”。
- 回归脚本 20 张生活截图仍写 `phase03b-*.png` 有覆盖旧证据风险 → 改名 `phase03c-reg-legacy-*.png` 并重跑 173/173；git 校验 `phase03b-*` 无差异。
- 修复 C3 碰撞导入路径 `../core/collision`、残留 `closeCurrentOverlay`/重复函数、对话测试最后一行选项。

### Not Included

- 天气/季节、关系/声望/经济/商店、任务失败分支、随机事件（Phase 03-D 或后续）。
- 成长曲线/熟练度、完整装备词缀、最终性能优化（默认视角 Draw Calls 压降、单 chunk 拆分、sceneLoad 进一步降低）——Phase 03-D。
- 真实 GLB/PBR 高模与骨骼动画资产替换（管线与调研就绪）；扩图/城市/地下城（Phase 04）；移动端/触控、联机、GitHub Pages 部署。

## [0.4.0-phase03b] — 2026-12-29

### Added

- **物品与背包（模块 A）**：`src/game/items.ts`（6 件物品：星辉草、星铁矿石、沉霜木、基础恢复药剂、灯油、基础护符，含 ID/名称/描述/图标/分类/堆叠上限/基础数量/可使用/可装备/用途；3 张统一配方定义）；`src/game/inventory.ts`（12 格背包、堆叠合并/截断、增删/丢弃/消耗、护符栏装备/卸下、`checkCraft`/`craftItem` 原子制作、`sanitizeInventory` 清洗）；可操作背包 UI（`B` 开关、`Esc` 关闭、12 格网格、SVG 图标、选中详情、使用/装备/丢弃按钮、属性统计条、装备栏与操作反馈）。
- **采集系统（模块 B）**：`src/game/lifeData.ts`（3 类 7 节点：星辉草 ×3 / 星铁矿 ×2 / 沉霜木 ×2，产量 2、采集 1.05–1.55 s、重生 14–20 s；工坊与休憩处站点配置）；`src/game/resourceNodes.ts`（节点程序化模型、光环、耗尽/重生过渡、摇动、交互提示、采集通道、完成浮字/音效/自动存档、共享 ECS 实体与碰撞）；防连点/中断/刷新绕过/复制。
- **星岚工坊与制作（模块 C）**：`src/game/lifeStations.ts` 工作台场景（棚架/工具/炭炉/玻璃瓶/光源动画）；三张配方 `recipe-healing-potion`（2 草 + 1 矿 → 1，0.52 s）、`recipe-lamp-oil`（2 草 + 1 木 → 1，0.48 s）、`recipe-ward-charm`（2 矿 + 2 木 + 1 灯油 → 1，0.70 s）；配方面板展示材料/缺少提示/满包提示/进度条，制作中单例锁定、完成时原子扣料并生成。
- **物品使用与战斗联动（模块 D）**：恢复药剂 +45 生命（满血拒绝不消耗）；灯油 90 s 提灯强化（随身 `PointLight` 0.9/4.6 → 13.5/12.5、HUD 倒计时、燃烧中拒绝再用）；基础护符防御 +3/生命上限 +10，经 `deriveAttributes` 派生并 `playerCombat.setMaxHp` 同步，敌方伤害 `mitigateDamage` 实际减伤（单次近战 9→8）。
- **休息与生活循环（模块 E）**：`lifeStations.ts` 驿火休憩处（营火/三脚架/长凳/柴堆/灯笼/动态火光）；`E` 进入 1.25 s 休憩通道，完成恢复全部生命与体力、`restCount+1`、闪光/音效/toast 与自动存档；为 03-C 世界时间保留 `life.restCount` 与 `save.life` 挂点。
- **存档 v3 与迁移（模块 F）**：`SaveGame.version=3`，新增 `inventory` 与 `life{depletedNodes,lanternOilUntil,restCount,crafts,totalGathered}`；v1/v2→v3 自动迁移、背包/生活字段清洗与夹取、损坏存档安全回退；`tests/save.test.ts` 扩至 10 项。
- **场景与表现**：节点/站点静态子网格 `bakeStaticGroup` 按材质+阴影分桶合并；角色新增 `gather/craft/rest` 姿态与提灯 `PointLight`；工坊/驿火动态火光与暖光；背包/工作台 UI 新增约 600 行墨绿—石青—旧金样式（未使用科技蓝模板）；新增采集/制作/使用/装备/休憩/拒绝 7 组 Web Audio 音效。
- **QA API 与测试**：快照版本 `phase03b-inventory-life`，新增 `attributes/inventory/life/ui/world` 切片与 `teleportToNode/teleportToStation/resetResources/grantItem`；新增 `tests/inventory.test.ts`（24）、`tests/save.test.ts`（+4）、`tests/playerCombat.test.ts`（+2）。
- **测试与证据**：`scripts/browser-smoke.mjs` 扩展至 **173 项**（历史回归 + 45 项 03-B），输出 `docs/evidence/phase03b-smoke.json` 与 43 张截图（23 张回归重命名 `phase03b-reg-*`，不覆盖旧证据）；`scripts/perf-sample.mjs` 扩展至 5 阶段并输出 `docs/evidence/phase03b-perf-headed.json` + 5 张有头 1080p 截图。

### Verified

- `npm run ci`：ESLint 0 错误；`tsc --noEmit` 0；Vitest **8 文件 / 71 测试**通过；Vite build 成功（51 modules，JS 789.23 kB / gzip 214.36 kB，CSS 28.95 kB，仅 >500 kB 提示）。
- `npm run smoke`：无头 Edge 159、1440×900，**173/173** 通过，控制台错误 0；覆盖背包开关/选择/使用/装备/卸下/丢弃、三类 7 节点采集与重生、中断与连点防护、缺料/满包/重复制作、药剂/灯油/护符效果、休息点恢复与自动保存、v3 刷新恢复、v2→v3 迁移、损坏存档回退、满包装备往返、攻击/死亡冲突、战斗减伤对比。
- `npm run perf`：有头 Edge 159、1920×1080、dpr 1，约 65 s；场景加载 2645.7 ms（较 03-A 1825 ms 增加约 821 ms，已列优化）；idle/exploration/combat/lifeSimulation/longRun 帧率 233.0 / 239.8 / 221.9 / 217.3 / 240.0 fps，帧间隔 p95 4.3 ms，CPU JS p95 2.2–3.7 ms，calls 394–632，三角面 40.3–42.3 万；24 s 长跑 Heap 首 30.62 → 末 19.12 MB（Δ −11.5 MB，无单调增长）；GPU 帧时间 `null`（扩展未暴露）、GPU 显存 `null`（WebGL 不可靠）并注明。
- 证据人工复核：`phase03b-inventory-equipped.png`、`phase03b-headed-life.png`、`phase03b-perf-1080p.png` 等界面布局、文字可读性与风格统一；48 张 `phase03b-*.png` 均已生成。

### Fixed

- 新增节点/站点导致起始场景 Draw Calls 1318 → `bakeStaticGroup` 静态合并后同视角 1046，有头保持 217–240 fps。
- 冒烟脚本配方 id 误用（`healing-potion` → `recipe-healing-potion`）修正；03-A 敌人首击采样改按首次 HP 下降取单次伤害快照（9 vs 8）。
- 收尾类型问题：移除未使用 `ITEM_DEFINITIONS`/`missing`，`spawnDamageAt` 支持 `'gain'`，通道进度空值收窄。

### Not Included

- 完整昼夜/天气、NPC 对话、任务链、经济/商店、装备词缀/随机属性、种植/烹饪（Phase 03-C/D 或以后）。
- 真实 GLB/PBR 高模与骨骼动画资产替换（仍为统一风格程序化样板 + 烘焙合并；管线与调研就绪）。
- 大型城市、多生态区域、地下城、完整任务线（Phase 04）；联机、移动端、GitHub Pages 部署（后续）。

## [0.3.0-phase03a] — 2026-12-29

### Added

- **长期开发规范**（用户确认写入 `GAME_DESIGN_DOCUMENT.md` §6、`DEVELOPMENT_RULES.md` §5.1–5.2、README）：Phase 03 拆分为 03-A 角色/动画/战斗基础、03-B 背包/采集/制作与生活模拟、03-C NPC/任务/昼夜与世界模拟、03-D 系统整合/成长/存档与性能优化；统一状态/ECS/属性战斗/物品/任务/时间/版本存档架构；程序化到高品质资产过渡；持续真实性能监控（1080p 60 FPS 目标，禁止无头 rAF 估算冒充实机）。
- **核心架构模块**：`src/core/store.ts`（同步不可变 store）、`src/core/ecs.ts`（轻量 EcsWorld）、`src/core/combat.ts`（属性/修正/减伤/暴击/攻击弧纯函数与玩家招式表）、`src/core/perf.ts`（PerformanceMonitor：帧/CPU/render 均值与 P95、draw calls/三角面/点/几何/纹理、JS Heap 趋势、可选 GPU timer、GPU 显存显式 null、场景加载耗时、resetSamples 分阶段隔离）、`src/game/state.ts`（GameState 与 store 工厂）。
- **玩家战斗与动画**：`src/game/playerCombat.ts`（三连轻击 `light-1/2/3`、重击 `heavy`、翻滚无敌帧与位移、软锁定、受击硬直与保护、死亡/复活）；`src/game/character.ts` 重写为分段骨架 + PBR 材质 + 斗笠/肩甲/膝甲/围巾/灯笼/挎包/剑鞘/右手绘制剑/挥砍残影 `bladeTrail`，新增 attack0–2/heavy/dodge/hurt/dead 动作与披风风摆；`player.ts` 强制位移/速度覆盖/体力消耗。
- **敌人营地（星风营地）**：`src/game/enemySystem.ts` — ECS 驱动的 2 名苔铠游荡者（近战）+ 1 名星辉哨兵（远程蓄力投射物），AI 状态 idle/patrol/alert/chase/windup/recover/stagger/return/dead；弧形命中结算（轻击最多 2、重击最多 3 目标）；营地道具符文石/立石/破旗/篝火/木箱加入碰撞（碰撞体 127 → 136）；全灭触发营地肃清状态并写入 `world.flags.campCleared`。
- **战斗输入与反馈**：J/鼠标左键轻击、K/鼠标右键重击、F 翻滚、F3 性能面板；血条与低血警示、敌人血条/名称/状态、浮动伤害数字（普通/暴击/受击/闪避/击破）、体力不足节流提示、8 组新增 Web Audio 战斗音效。
- **存档 v2 与迁移**：`save.ts` 增加 `combat{playerHp,maxHp,defeatedEnemies,enemiesDefeated}`、`world{flags}`，`settings.soundEnabled`；新增 `migrateSaveGame(raw)` 支持 v1→v2 并清洗字段；`tests/save.test.ts` 扩展至 6 项。
- **环境与资产管线预备**：`src/game/environment.ts` 用 `PMREMGenerator` 烘焙程序化暮色环境贴图（`scene.environment`，强度 0.42）；`src/game/assetPipeline.ts`（`ASSET_MANIFEST`、`loadRiggedGltf`、`createRiggedCharacterSystem`、`validateAssetManifest`）；新增 `docs/GRAPHICS_PIPELINE_RESEARCH.md`（模型/骨骼动画/PBR/光照/植被/后处理与资产量化预算研究）。
- **真实性能采样**：`scripts/perf-sample.mjs`（`npm run perf`）以有头 Edge 1920×1080 分段采样 idleOverview/exploration/combat/longRun（24 s）并输出 `docs/evidence/phase03a-perf-headed.json` 与截图。
- **QA API 扩展**：`teleportToCamp`、`teleportNearEnemy`、`resetEnemies`、`setPlayerHp`、`damagePlayer`、`getPerf`、`resetPerf`；快照版本 `phase03a-character-combat`，新增 `combat/state/perf/save.schemaVersion`。
- **测试与证据**：新增 `tests/core.test.ts`（12）、`tests/playerCombat.test.ts`（7）；`scripts/browser-smoke.mjs` 扩展至 90 项（Phase 02 回归 62 + Phase 03-A 28），新增 14 张 `phase03a-*.png`、`phase03a-smoke.json`、`phase03a-perf-headed.json`。

### Verified

- `npm run ci`：ESLint 0 错误；`tsc --noEmit` 0；Vitest 7 文件 / 41 测试全部通过；Vite build 成功（JS 730.91 kB / gzip 195.44 kB，Vite >500 kB 提示仍在，非错误）。
- `npm run smoke`：无头 Edge 159、1440×900，90/90 通过，控制台错误 0。
- `npm run perf`：有头 Edge 159、1920×1080、dpr 1，约 50 s；场景加载 1825 ms；各阶段帧间隔 p95 4.3 ms、CPU JS p95 1.3–1.7 ms；长时 Heap 首 25.61 → 末 23.85 MB（Δ −1.76 MB，24 采样无单调增长）；GPU timer 不可用 `null`、显存 `null` 并注明原因。详见 `TEST_REPORT.md`。

### Fixed

- `enemySystem.resetAll()` 补齐 attackCooldown/attackTimer/staggerDuration/alertFired/hasFiredStrike/stride/moveBlend/waitTimer/patrolIndex 重置，修复重置后敌人 AI 时序漂移与冒烟不稳定。
- 性能面板文字在窄宽度下换行 → 宽度 308px + `white-space: pre`；`PerformanceMonitor.resetSamples()` 支持阶段隔离。
- 冒烟脚本因 hurt/无敌/近战残留状态造成 K/J 偶发被忽略 → 新增 `prepareFreshFight`/`approachAliveEnemy` 与真实状态等待。

### Not Included

- 物品/背包/装备、采集、制作、生活模拟（Phase 03-B）。
- NPC 对话与任务系统、昼夜循环与世界模拟（Phase 03-C）。
- 成长曲线、Phase 03 最终系统整合与性能优化（Phase 03-D）。
- 真实 GLB 高模/骨骼动画资产接入（仅架构与调研）；当前角色/敌人/植被仍为程序化样板。
- 大型城市、多生态区域、地下城、完整任务线（Phase 04）；联机、移动端、GitHub Pages 部署（后续）。

## [0.2.0-phase02] — 2026-12-29

### Added

- **正式设计基线**：用户确认五项设计（E/E/B/A/D）及项目定位写入 `GAME_DESIGN_DOCUMENT.md`，作为后续约束。
- **星岚驿 Xinglan Crossing** 3D 场景：184 段起伏地形（顶点色 + 细节贴图）、三层程序化环形山脊、暮色动态天空 shader、太阳/半球光/轮廓光/2048 PCF 阴影、镜池水面 shader、260 漂浮光尘。
- **程序化建筑与设施**：圆形星盘石板广场、北侧观星星门（外/内环、12 齿、符文盘、portal shader、3 节点晶体、拒绝/完成状态）、三座可唤醒信标（东林/镜池/高坡）、东亭、西境观测站、镜池木桥、灯柱、围栏、石阶；127 个碰撞体。
- **程序化自然**：银杏/松/花树（76 棵，带圆碰撞）、14,500 草丛（风摆 shader）、360 花、46 岩石、190 池边芦苇。
- **程序化旅者**：斗笠、披风动态网格、围巾、左肩铜甲、腰间提灯与光晕、挎包、长刀鞘；待机/步行/疾行/跳跃/落地/披风风动分层动画。
- **第三人称越肩弹簧相机**：肩部偏移、2.8–6.4 距离、pitch -0.2..0.92、Pointer Lock + 拖拽回退、障碍步进射线与地形最低高度约束。
- **角色控制**：相机相对移动、Shift 疾行与体力、Space 跳跃与落地、台阶/吸附、涉水减速与深水阻挡、圆-AABB 碰撞滑移与边界夹紧。
- **完整交互闭环**：标题 → 5 段电影化序章（可推进/跳过）→ 自由探索 → 唤醒三信标 → 未集齐星门拒绝（抖动/变红/提示）→ 集齐触碰星门 → 完成界面 → 继续漫步/返回标题；HUD、Toast、进度条、距离、体力、交互提示同步变化。
- **UI**：标题/加载/序章/HUD/暂停/完成界面；深墨绿—石青—旧金视觉；Canvas2D 舆图小地图（烘焙地形/水体/路径/桥/地标，动态玩家箭头、视角扇形、目标脉冲）。
- **存档**：IndexedDB（`everworld-save`/`saves`/`slot-1`）+ localStorage 回退；自动存档与手动存档；刷新后“继续旅程”恢复位置/朝向/镜头/进度/信标与星门视觉；损坏或旧版本数据经 `parseSaveGame` 校验。
- **程序化音频**（Web Audio）：风声、树叶、和声 drone、高频 shimmer、脚步/涉水/落地、星门拒绝、信标五声琶音、星门完成和弦与 feedback delay；暂停面板静音开关。
- **QA API**：`window.__EVERWORLD__`（`getSnapshot`、`teleport`、`teleportToBeacon`、`teleportToGate`、`skipIntro`、`saveNow`、`clearSave`）。
- **测试与证据**：5 个 Vitest 文件 20 个测试；重写 `scripts/browser-smoke.mjs` 为 62 项无头 Edge 端到端断言；新增 13 张 `docs/evidence/phase02-*.png` 与 `phase02-smoke.json`。

### Verified

- `npm run lint`：0 错误。
- `npm run typecheck`：0 错误。
- `npm run test`：5 files / 20 tests passed。
- `npm run build`：38 modules；`dist/index.html` 7.81 kB，CSS 17.72 kB（gzip 4.81 kB），JS 674.23 kB（gzip 176.15 kB）；仅 Vite >500 kB 分包提示（非错误）。
- `npm run smoke`：无头 Edge 159、1440×900、ANGLE D3D11（RTX 5060 Laptop GPU），62/62 检查通过，控制台错误 0；首帧 466 draw calls / 394,886 三角面 / 293 geometries / 22 textures。
- 截图人工复核：标题、实机探索、三座信标、星门拒绝、完成界面、星门唤醒、继续旅程恢复画面正常。

### Fixed

- 星门 portal shader uniform `active` 是 GLSL 保留字导致程序无效 → 重命名 `gatePower`。
- `THREE.PCFSoftShadowMap` 在 three r188 已移除 → 改为 `THREE.PCFShadowMap`；移除弃用的 `THREE.Clock`。
- `renderer.info.autoReset = false` + 每帧手动 `reset()`，修复 composer 多 pass 统计失真。
- 起始广场散落悬空石板、圆锥远山、平面法线树冠/岩石 → 圆形星盘贴图广场、三层山脊、平滑法线几何、加密草丛。
- 星门完成时 Bloom/点光/光晕过曝 → 下调 Bloom（0.34/0.55/0.68）及星门/信标发光与点光强度，符纹与角色轮廓恢复可读。
- `save.ts` camera.pitch 夹取范围与新相机方向相反 → 改为 `[-0.2, 0.92]` 并更新测试。

### Not Included

- 战斗、敌人、NPC、背包/装备、制作、任务系统、昼夜循环（Phase 03）。
- 大型城市、多生态区域、地下城、完整任务线（Phase 04）。
- 联机、移动端触控、手柄、GitHub Pages 部署（Phase 03+ / Phase 07）。
- 外部美术/音频/模型资源；当前全部为程序化生成，角色与植被仍属风格化样板。

## [0.1.0-phase01] — 2026-12-29

### Added

- Project Everworld 本地工程初始化（`E:\开放世界`）。
- Vite 8 + TypeScript 6（strict）+ Three.js r188 最小依赖基线。
- Phase 01 启动检查页：展示 WebGL2、WebGPU API 暴露、Three.js 版本与下一阶段状态；明确标记为占位页面。
- 运行时能力检测模块 `src/core/environment.ts` 与单元测试。
- 无头 Edge 浏览器冒烟脚本 `scripts/browser-smoke.mjs`，输出 `docs/evidence/phase01-smoke.json` 与 `docs/evidence/phase01-smoke.png`。
- `npm run verify` 质量门：ESLint、类型检查、Vitest、生产构建、浏览器冒烟。
- GitHub Actions CI 工作流 `.github/workflows/ci.yml`（尚未远程运行）。
- 项目文档体系：README、PROJECT_STATUS、PROJECT_ROADMAP、GDD、技术架构、开发规则、任务板、测试报告、已知问题、资源清单、环境审计。
- 自绘 SVG favicon，无外部图片/字体/音频/模型资源。

### Verified

- `npm run lint` 通过。
- `npm run typecheck` 通过。
- `npm run test`：1 个测试文件、3 个测试通过。
- `npm run build` 通过：`dist/index.html`、CSS 4.14 KB、JS 3.60 KB。
- 无头 Edge 159 加载构建产物成功：标题正确、`BOOT OK`、控制台错误 0、WebGL2 可用、截图已保存。

### Not Included

- 没有 3D 场景、角色、玩法、敌人、任务、NPC、音效、存档或任何可玩内容。
- 没有创建 GitHub 远程仓库、推送代码、运行远程 Actions 或部署 GitHub Pages。

### Fixed

- 首次浏览器冒烟出现 1 条 404 控制台错误；定位为缺少 favicon，补充 `public/favicon.svg` 并在 `index.html` 声明后复跑通过。
- 将 WebGPU 检测口径由“存在 API”修正为 `webgpuApi`，避免把 API 暴露误写成实际适配器/渲染支持。