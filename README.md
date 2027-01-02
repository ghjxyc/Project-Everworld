# Project Everworld · 星岚驿

浏览器首发的原创 3D 开放世界游戏：**3D 开放世界动作 RPG + 生活模拟 + 沙盒冒险**。原创东西方融合幻想世界，第三人称越肩视角，TypeScript + Three.js + WebGL。

---

## 🎮 立即游玩（v2.0.0 正式版）

**在线游玩：<https://ghjxyc.github.io/Project-Everworld/>** — 免费、单人、无需注册，PC 桌面浏览器 + 键鼠打开即玩；手机/平板横屏触屏也可玩（虚拟摇杆 + 动作键，见下）。

- **内容**：三片区域（星岚驿 / 沉星渡湿地 / 霜垣盐原）、三幕主线 15 个任务《长夜有灯》与正式结局（结局后可继续自由探索）、9 种普通敌人 + 3 个精英 + 3 个两阶段 Boss、6 件唯一装备、采集/制作/强化/生活站、24 条见闻录、驿使委托、2 条可选支线；131 条中文角色语音 + 6 首原创循环配乐；三档画质、四轨音量、自动存档。主线约 35–60 分钟。
- **操作**：`WASD` 移动、鼠标视角、`Shift` 疾行、`Space` 跳跃、左键/`J` 轻击、右键/`K` 重击、`F` 翻滚、`E` 互动/采集/交谈、`B` 背包、`L` 札记、`V` 见闻录、`C` 熟练度详情、`T` 折叠札记、`Esc` 暂停；对话中 `X` 跳过当前语音。**触屏（手机/平板横屏）**：左下虚拟摇杆移动、双击摇杆疾行、拖动屏幕转视角、右下动作键（轻击/重击/翻滚/跳跃/互动/暂停），触屏默认画质「低」。
- **环境**：PC 桌面浏览器（Windows 11 + Edge 实测；Chrome / Firefox 桌面稳定版未逐一实测）；**触屏已在 Chromium 移动视口模拟（844×390、640×360）自动化验证，真实 Android / iOS 实机未测**；Safari/iOS 未实测。首次加载约 16 MB 静态资源。
- **存档**：保存在当前浏览器本地（IndexedDB `everworld-save` + localStorage 镜像 `everworld-save-slot-1`）；暂停面板可**导出 / 导入存档码**（`EWSAVE1:` 文本码）用于换浏览器或换设备迁移；清站点数据前请先导出，请勿在无痕窗口长时间游玩。
- **反馈**：<https://github.com/ghjxyc/Project-Everworld/issues>（有 Issue 模板；标题页页脚也有「问题反馈」链接）。
- **发布说明与已知问题**：[`RELEASE_NOTES_v2.0.0.md`](./RELEASE_NOTES_v2.0.0.md)｜**上线报告**：[`V2_0_0_RELEASE_REPORT.md`](./V2_0_0_RELEASE_REPORT.md)｜**问题清单修复报告**：[`V2_0_0_ISSUE_FIX_REPORT.md`](./V2_0_0_ISSUE_FIX_REPORT.md)｜**游戏总览**：[`GAME_OVERVIEW.md`](./GAME_OVERVIEW.md)｜**开发与验证记录**：[`CHANGELOG.md`](./CHANGELOG.md)、[`KNOWN_ISSUES.md`](./KNOWN_ISSUES.md)

### 许可、隐私与 AI 声明

- **代码**（`src/`、`scripts/`、`tools/` 与根部配置）：**MIT** — [`LICENSE`](./LICENSE)
- **游戏内容**（剧情/对白/角色/世界观/美术/模型/音频/名称）：**© 2027 ghjxyc，保留所有权利** — [`CONTENT-LICENSE.md`](./CONTENT-LICENSE.md)
- **第三方与 AI 生成**：Three.js（MIT）；中文语音 Kokoro-82M-v1.1-zh（Apache-2.0，离线生成）；配乐 ACE-Step 1.5（MIT，离线生成）— [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md)
- **隐私**：无账号、无遥测、无广告、无后端，运行时不向外部服务发起请求 — [`PRIVACY.md`](./PRIVACY.md)

---

### 版本与验证摘要（v2.0.0 维护更新 2027-01-02 / 问题清单 EW-01～EW-09）

- 版本：`2.0.0`（未升版）｜ 存档：`SAVE_VERSION = 6`（未升版，旧档兼容）｜ 原始清单：`ISSUE_LIST_v2.0.0_2027-01-02.md` ｜ 修复报告：`V2_0_0_ISSUE_FIX_REPORT.md`
- 已落地：EW-01 相机树冠遮挡（镜头臂被树冠挡住时收短到树冠外，76 棵树注册为仅相机使用的障碍）；EW-02 触屏最小集（虚拟摇杆、轻击/重击/翻滚/跳跃/互动/暂停 6 键、拖动转视角、双击疾行、触屏默认低画质）；EW-03 存档导出/导入码（`EWSAVE1:` + `migrateSaveGame/parseSaveGame` 校验链）；EW-05 战斗 HUD 降密度（战斗 toast ≤ 2、非紧急通知延后到脱战、熟练度默认折叠、札记可折叠、`C`/`T` 热键、战斗隐藏键位条、顶部提示条改到目标指南针下方不再重叠）；EW-06 霜垣盐原过曝（盐壳基色下调 + 霜垣区域曝光 0.9 / 泛光 0.6）；EW-07 生产构建默认不带 sourcemap；EW-08 文档口径与 `GAME_OVERVIEW.md` 入库
- 未落地：EW-04 `app.ts` 拆分（8,500 行，延后为后续迭代）；EW-09 名称评估（公开检索见海外同名游戏与小说，`星岚驿` 未见重名，未改名，待定夺）
- 本地 CI：ESLint 0、`tsc` 0、Vitest **45 文件 / 463 项**（新增 `tests/camera-canopy.test.ts` 5 项、`tests/save-transfer.test.ts` 6 项、`tests/touch-controls.test.ts` 7 项）、Vite build 成功（`dist` 161 文件 / 11.95 MiB，0 个 `.map`）
- 浏览器验收：`node scripts/v200-issue-fixes-verify.mjs` **51/51 PASS**、consoleErrors=0，证据 `docs/evidence/v200-issue-fixes-verify.json` 与 `v200fix-*.png` 共 7 张
- 重要边界：触屏只在无头 Chromium 移动视口模拟下验证（真实 Android / iOS 未测）；霜垣过曝只对高画质做了同机位前后量化；17 套历史回归本轮未重跑

> **上一版本：音频升级（v1.10.0，2027-01-01，存档 v6 未升版；旧档兼容）。** 不新增玩法/地图/剧情/数值，只升级声音：**① 循环配乐（新增）**——6 首离线生成的器乐 BGM（`title` 长夜有灯 / `xinglan` 星岚驿的黄昏 / `wetland` 沉星渡的雾 / `frostveil` 霜垣盐原 / `boss` 守夜之敌 / `ending` 长夜有灯·长夜尽头；共 **2,884,381 B / 360.0 s**，64 kbps 立体声 MP3）由 **ACE-Step 1.5**（`acestep-v15-turbo`，MIT，本地离线 8 步 DiT）按 `tools/music/music-plan.json` 生成、ffmpeg 两遍响度归一；`src/game/music.ts` 的 `MusicDirector` 单 `<audio loop>` 交叉淡切（1.1 s 淡出 / 1.8 s 淡入），按标题/区域/主线 Boss 战/结局选曲，语音播放时压低到 45%，「音乐」滑杆同时控制配乐与程序化环境底噪，缺失/失败静默退回环境音。**② 角色语音引擎替换（关闭 KI-51）**——131 条语音由无再分发授权的 `edge-tts` 全部改为 **Kokoro-82M-v1.1-zh**（Apache-2.0，本地离线 ONNX + `misaki-fork[zh]`）重渲染，条数与文件 key 不变（**4,946,214 B / 813.6 s**），6 个说话人重新定声线/语速（`voice-script.json → voices`），修掉 `×`/`·` 的音素问题（`❓` 判失败）。**不新增地图/主线/Boss/玩法；剧情、数值、Boss 机制、昼夜周期、存档 v6 不改。** 验证：CI（Vitest **42 文件 446 项**）、`music-e2e` 11/11、`phase16-e2e` 32/32、`phase14-e2e` 26/26、线上探针见报告 §A。**全部为自动化验证：语音听感与配乐听感均未经人工听校/复听（KI-54），配乐为整曲淡入淡出循环而非无缝（KI-55），KI-42 真人试玩仍 `WAITING_FOR_USER_PLAYTEST`，Safari/真实移动/低端设备 `NOT_TESTED`。**

### 版本与验证摘要（v1.10.0 / 音频升级）

- 版本：`1.10.0` ｜ 存档：`SAVE_VERSION = 6`（未升版）｜ 原创 GLB 仍 **8 个** ｜ 地图仍三片 ｜ 资源：131 条 Kokoro 语音 MP3 + 6 首 ACE-Step 配乐 MP3（两者均离线生成、运行时不联网、零费用）
- 本地 CI：ESLint 0、`tsc` 0、Vitest **42 文件 / 446 项**（新增 `tests/music.test.ts` 12 项）、Vite build 成功（`dist` 16.3 MiB，含语音 4.71 MiB + 配乐 2.75 MiB）
- 专项：`npm run e2e:music` **11/11 PASS**（标题曲自动起播淡入、真实 MP3 拉取、区域曲交叉切换、语音压低/恢复、暂停保持、回标题切回）；`node scripts/phase16-e2e.mjs` **32/32 PASS**；`node scripts/phase14-e2e.mjs` **26/26 PASS**；`scripts/pages-v110-live-probe.mjs` 线上探针结果见 `V1_10_0_AUDIO_UPGRADE_REPORT.md` §A
- 重要边界：KI-51 已关闭（`edge-tts` 产物不再入库）；KI-54 扩为「语音 + 配乐均无人工听校/复听」；新增 KI-55（循环非无缝 / 风格贴合未人审）、KI-56（标题曲自动播放 `blocked → retry()` 未在 Safari 实机测）；KI-42 / KI-43 / KI-52 / KI-53 不变；未重跑 17 套全量历史回归与有头 FPS（不宣称新 FPS）
- 文档：`V1_10_0_AUDIO_UPGRADE_REPORT.md`、`PHASE_16_VOICE_REPORT.md` §8、`tools/voice/README.md`、`tools/music/README.md`、`CHANGELOG.md`、`KNOWN_ISSUES.md`、`ASSET_MANIFEST.md` §3.1
- 线上发布：已发布并核对 —— develop CI `53096687852` success、main CI `53096788335` success、Deploy Pages `53096788337` success、线上探针 `passed=true` 19/19（`docs/evidence/v110-pages-live.json`）、annotated tag `v1.10.0`；详见 `V1_10_0_AUDIO_UPGRADE_REPORT.md` §A

> **上一版本（v1.9.0）：Phase 16 — 战斗表现与角色声音沉浸升级（v1.9.0，存档 v6 未升版；旧档兼容）。** 基于用户 v1.8.0 真人体验反馈（敌人击杀反馈平淡、全程只能看文字），按 **战斗 C 档 / 语音 B 档** 完成升级：**战斗表现**——轻击/重击/闪避反击各有主题色粒子 + 扩散环 + 斩击弧 + 短促 Hit Stop（≤90 ms，仅缩放模拟步长、不改世界时钟与 Boss 机制）+ 9 类镜头冲量 + 新合成音效；普通敌人按类型 4 种死亡表现（尘落/冰裂/雾散），3 精英各有专属死亡演出与 `elite-kill` 镜头/音效，三域 Boss（蚀潮沼主/霜镜司辰/守夜残影·无相）各有专属死亡 FX + 过场机位 + 过场字幕（如「蚀潮沼主 · 潮退」）+ 死亡语音，**奖励/任务先结算、过场 ≤2.2 s 自动结束、E/空格/左键等可跳过（0.12 s 保护窗）、刷新不重播**；全部接入高/中/低三档画质（低画质保留核心命中与少量粒子、无环无斩击无镜头冲量）。**角色语音**——`VoiceManager` 单实例（manifest 131 条静态普通话 MP3：岑岚 55 / 闻砚 28 / 云朔 33 / 三 Boss 各 5；合计 4,936,608 B / 822.8 s；`edge-tts` 离线生成，**运行时零外部 TTS 依赖、零费用**），对话面板新增头像/语音状态/跳过按钮，`KeyX` 跳过不推进；暂停菜单新增 **主音量/音乐/音效/角色语音** 四轨滑杆（独立 localStorage 持久化，不动存档 v6）；Boss 登场/开战/二阶段/提示/死亡 5 类语音带字幕；缺失/失败/拦截/静音一律自动退回文字。**不新增地图/主线/Boss/玩法；剧情、数值、Boss 机制、昼夜周期不改。** 验证：CI（Vitest 41 文件 434 项）、`phase16-e2e` 32/32、`phase16-perf` 10/10（有头 Edge 7 场景）、历史回归 17 套件（Phase 06–16）。**全部为自动化验证（无头/有头 Edge + 线上探针）；升级后的战斗手感与语音听感未经真人复验，KI-42 仍 `WAITING_FOR_USER_PLAYTEST`；`edge-tts` 语音的商用/再分发授权边界见 KI-51（需用户决策）；Safari/真实移动/低端设备 `NOT_TESTED`。**

### 版本与验证摘要（v1.9.0 / Phase 16）

- 版本：`1.9.0` ｜ 存档：`SAVE_VERSION = 6`（未升版；音量独立 localStorage `everworld.settings.volume.v1`）｜ 原创 GLB 仍 **8 个** ｜ 地图仍三片 ｜ 未增加联机/经济/账号/付费/社交系统 ｜ 剧情/任务/Boss 数值/昼夜周期未改
- 本地 CI：ESLint 0、`tsc` 0、Vitest **41 文件 / 434 项**（新增 `tests/phase16.test.ts` 31 项）、Vite build 成功（`dist` 13.51 MB，含 4.71 MiB 语音静态资产）
- Phase 16 专项：`node scripts/phase16-e2e.mjs` **32/32 PASS**、consoleErrors=0（5 分辨率标题/暂停+音量面板布局、音量滑杆/持久化/静音、岑岚对话真实起播、跳过/快速推进不叠音/关闭停音、Boss 登场语音+字幕、高/低画质命中 FX 与 hitStop、普通敌人死亡 FX、`boss-mire`/`boss-gate` 奖励先结算+过场+自动结束+可移动+E 跳过+刷新不重播、无原生 dialog）；`node scripts/phase16-perf.mjs` **10/10 PASS**（有头 Edge 1600×900，7 场景：xinglan 209.8 / combatHigh 194.2 / combatLow 165.1 / dialogueVoice 205.2 / bossCombat 141.4 / bossCinematic 183.6 FPS；粒子峰值 64/240、droppedFx 0、战后池归零、geo 599→620、tex 75→77、GPU/VRAM `null`）
- 全量历史回归：`node scripts/phase16-history-regression.mjs` **17/17 套件通过**（Phase 06–16，约 15.3 分钟；含 `phase13-full-run` 61/61、`phase15-e2e` 35/35、`phase14-e2e` 26/26、`phase13-special-e2e` 26/26、`browser-phase06-regression` 173/173；首轮 16/17 暴露的 Boss 击杀过场后交互被判 busy 缺陷已作为 KI-50 修复并回归）；明细见 `PHASE_16_REGRESSION_REPORT.md` 与 `docs/evidence/phase16-history-regression.json`
- 重要边界：自动化不等于真人体验（KI-42 `WAITING_FOR_USER_PLAYTEST`）；KI-51 语音授权边界（`edge-tts` 无商用 SLA/明确再分发授权，商用需替换）；KI-52 动态插值/多说话者台词无语音；KI-53 `hitsLanded` 恒 0；KI-54 语音无人工听校；KI-43 仍开放（Safari/真实移动/真实低端 `NOT_TESTED`，触屏未实现）
- 文档：`PHASE_16_AUDIT.md`、`PHASE_16_VOICE_ASSET_PLAN.md`、`PHASE_16_COMBAT_PRESENTATION_PLAN.md`、`PHASE_16_COMBAT_REPORT.md`、`PHASE_16_VOICE_REPORT.md`、`PHASE_16_PERFORMANCE_REPORT.md`、`PHASE_16_REGRESSION_REPORT.md`、`PHASE_16_FINAL_REPORT.md`
- 线上发布：**v1.9.0 已发布** — annotated tag `v1.9.0`（main `967b6a5` 部署：CI `52885079009` success、Deploy Pages `52885078961` success）；线上探针 **19/19 `passed=true`**（manifest 131 行、4 声线 MP3 200/`audio/mp3`/字节一致、对话语音起播与跳过、音量持久化 schema 6、真实命中 FX、8 GLB 200、无错误）；详情见 `PHASE_16_FINAL_REPORT.md` §A

> **上一版本（v1.8.0）：Phase 15 — 全面修复与代码质量审计（存档 v6 未升版）。** 基于 v1.7.0 真人体验反馈修复 A–G 七类问题（输入焦点/存档/采集/开局提示/矮屏布局/游戏内重开确认/昼夜时间），并完成全项目代码审计（21 项缺陷全部修复）；自动化验证 Vitest 40 文件 403 项、`phase15-e2e` 35/35、历史回归 15/15；详见 `PHASE_15_FINAL_REPORT.md`、`PHASE_15_REGRESSION_REPORT.md`、`KNOWN_ISSUES.md` Phase 15 段。

> **上一版本（v1.7.0）：Phase 14 — 三域体验深化与终局打磨（存档 v6 增量兼容）。** 在 v1.6.0 完整主线《长夜有灯》基础上，14-B 新增主线最近目标引导（含 `main-06` 渡口旧记录、`main-10` 北门盐碑→旧观星台两段式）、小地图主线优先箭头、HUD“最近目标：… · 约 N m”、NPC 当前任务进度提示与幕切换 toast（第二幕/第三幕/终章抢可见槽位）；14-C 新增三精英 + 三 Boss 的进场/二阶段/击败横幅（含潮怒、镜裂、无相与真实机制提示）、Boss 转阶段音效与真实输入验证，**Boss/装备数值经审计保持不变**；14-D 结局演出新增加章节“终章 · 长夜有灯”、`v1.7.0` 标识、分段入场与晨曦动效、黎明音效与结局后永久清晨（HUD“天明 · 长夜有灯”）、通关保存提示，不改结局核心文本与触发、防重、刷新恢复；性能基线与全量回归（含 Phase 13 61/61、special 26/26、Phase 06 173/173）全部通过。**14-A 真人试玩指南与反馈台账已就绪，但真人完整通关仍未发生，KI-42 保持 `WAITING_FOR_USER_PLAYTEST`；自动化浏览器测试不等同于真人体验或真实低端设备验证。**

### 版本与验证摘要（v1.7.0 / Phase 14）

- 版本：`1.7.0` ｜ 存档：`SAVE_VERSION = 6`（未升版）｜ 原创 GLB 仍 **8 个** ｜ 地图仍三片 ｜ 未增加联机/经济/账号/付费/社交系统
- 本地 CI：ESLint 0、`tsc` 0、Vitest **39 文件 / 389 项**（含 `tests/phase14.test.ts` 9 项）、Vite build 成功
- Phase 14 专项：`node scripts/phase14-e2e.mjs` **26/26 PASS**（主线引导/小地图/HUD 距离、渡口目标切换、对话 hint、幕切换 toast、真实 F 闪避、boss-gate 进场→二阶段→击败 banner、真实致死 1.9s 重生、结局章节/v1.7.0/晨曦/Continue/防重/刷新恢复）；`node scripts/phase14-perf.mjs` **10/10 PASS**（7 场景有头 1920×1080 Edge/RTX 5060：title 80.5 / xinglan 222 / wetlandExplore 198.5 / wetlandCombat 170 / frostveilExplore 237 / frostveilCombat 234.5 / ending 223.1 FPS；titleReady 1650ms、firstEnter 1899ms；GPU 帧时间/显存 `null`）
- 全量回归：Phase 13 全流程 **61/61**、special **26/26**、Phase 12 首小时 **18/18**、兼容 **20/20**、首屏 3 次冷启 errors=0、Phase 11 **28/28**、Phase 10 **12/12**、整合 **7/7**、Phase 09 **30/30**、Phase 08 **16/16** + fallback PASS、Phase 07-A **21/21**、07-B **14/14**、07-D **9/9**、Phase 06 **173/173**
- 重要边界：自动化/无头 Edge 不等于真人试玩（KI-42 `WAITING_FOR_USER_PLAYTEST`；台账 `PHASE_14_FEEDBACK_LOG.md` 当前 0 条真人反馈）；KI-43 仍开放（Safari/真实移动/真实低端 `NOT_TESTED`，触屏未实现）；KI-41/44/46 观察
- 文档入口（Phase 14）：`PHASE_14_AUDIT.md`、`PHASE_14_PLAYTEST_GUIDE.md`、`PHASE_14_FEEDBACK_LOG.md`、`PHASE_14_A_REPORT.md`、`PHASE_14_QUEST_PACING_AUDIT.md`、`PHASE_14_B_REPORT.md`、`PHASE_14_C_REPORT.md`、`PHASE_14_COMBAT_BALANCE.md`、`PHASE_14_D_REPORT.md`、`PHASE_14_FINAL_REPORT.md`、`PROJECT_PHASE15_ROADMAP.md`
- 线上发布：**v1.7.0 已发布** — annotated tag `v1.7.0`（指向发布记录提交，见 `PHASE_14_FINAL_REPORT.md` §A）；feature `af66aa9` → develop 合并 `7f95e33`（CI `52742440897` success）→ main 合并 `397bc19`（CI `52742756559` success、Deploy Pages `52742756579` success）→ 线上探针 **15/15** `passed=true`（HTTP 200、schema v6、新档空主线、`main-06` guidance/小地图/HUD 距离、真实点击“星岚的异象”进入 `main-05`、`elite-grove` 生成、刷新恢复、boss banner 与结局 v1.7.0 标记存在、8 GLB 全 200、`graybox.html` 404、无错误；证据 `docs/evidence/phase14-pages-live*.{json,png}`）

> **上一版本（v1.6.0）：Phase 13 — 核心玩法与完整剧情《长夜有灯》（v1.6.0，存档 v6 增量兼容）。** 三幕主线 15 个任务（`main-01..main-15`）贯通星岚驿 → 沉星渡湿地 → 霜垣盐原，旧三件委托自动映射主线起点；三域各 1 精英 + 1 两阶段 Boss（林径狩影/芦影哨卫/听风残卫、蚀潮沼主/霜镜司辰/守夜残影·无相），击败后奖励 6 件唯一装备；新增可选支线「岑岚的旧灯芯」「云朔的北行路签」与三位重要 NPC 的阶段/结局对白；星门触发正式结局《长夜有灯》（结局演出文本、NPC 归宿、统计、制作名单、通关标记），结局后继续探索、刷新保留通关状态、重复星门不重播/不重发奖励。存档保持 `SAVE_VERSION = 6`（`mainline` 增量切片，旧档/无 mainline 档/损坏档可恢复）。自动化全流程从正式开场打到正式结局 61/61、专项失败场景 26/26、性能 5/5；历史回归全部通过。**真人完整通关仍未发生，KI-42 保持 `WAITING_FOR_USER_PLAYTEST`；自动化浏览器测试不等同于真人体验或真实低端设备验证。**

### 版本与验证摘要（v1.6.0 / Phase 13）

- 版本：`1.6.0` ｜ 存档：`SAVE_VERSION = 6`（增量 `mainline`，未升版）｜ 原创 GLB 仍 **8 个** ｜ 地图仍三片（无第四地图）｜ 未增加联机/经济/账号/付费/社交系统
- 测试（本地）：ESLint 0 error、`tsc --noEmit` 0 error、Vitest **38 文件 / 380 项**、Vite build 成功；`scripts/phase13-full-run.mjs` **61/61**；`scripts/phase13-special-e2e.mjs` **26/26**；`scripts/phase13-perf.mjs` **5/5**
- 重要边界：自动化/无头 Edge 不等于真人试玩（KI-42 `WAITING_FOR_USER_PLAYTEST`）；KI-43 仍开放（Safari/真实移动/真实低端 `NOT_TESTED`，触屏未实现）；KI-44/46 观察；KI-41 观察
- 线上发布：**v1.6.0 已发布** — annotated tag `v1.6.0`（tag 对象 `5594252` → `main` 合并提交 `2f57982`）；线上探针 **13/13**（2026-12-30T10:22:41Z）；证据 `docs/evidence/phase13-pages-live*.{json,png}`，详见 `PHASE_13_FINAL_REPORT.md` §A

### 文档入口（Phase 13）
- `PHASE_13_AUDIT.md`、`PHASE_13A_MAIN_STORY_DESIGN.md`、`PHASE_13A_REPORT.md`、`PHASE_13B_REPORT.md`、`PHASE_13C_REPORT.md`、`PHASE_13D_REPORT.md`、`PHASE_13E_REPORT.md`、`PHASE_13_FINAL_REPORT.md`、`PROJECT_PHASE15_ROADMAP.md`

> **上一版本（v1.5.0）：Phase 12 — 首小时体验定型、兼容性补测与体验优化（v1.5.0，存档 v6）。** 围绕 Phase 15“真人可从开场到结局完整通关”的硬目标，本阶段不新增地图/系统：修复序章 Space/Enter 键盘推进；主线委托新增世界目标解析、HUD 距离行与小地图主委托目标（不覆盖湿地日常）；接取/交付 Toast 补充当前目标与下一步。浏览器补测 Edge / Chrome for Testing / Playwright Firefox 无头自动化各 20/20；移动视口模拟 20/20 但**无触屏控制，真机不可正常游玩**；Safari/真实移动/真实低端 `NOT_TESTED`。首屏建立统一规范 v1 冷启动基线（不宣称提速，保留标题空闲预热）；KI-46 残余冷帧 58.3 ms 观察；120 s 长跑平台期；全量回归通过。**用户尚未真人试玩，KI-42 保持 `WAITING_FOR_USER_PLAYTEST`。** 新建 `PROJECT_PHASE15_ROADMAP.md`。

### 版本与验证摘要（v1.5.0 / Phase 12）

- 版本：`1.5.0` ｜ 存档：`SAVE_VERSION = 6`（**未升版**，无新增字段；guidance 运行时派生）｜ 原创资产：GLB 仍为 **8 个** ｜ 快照 `version` 保持 `phase08-visual` ｜ 地图仍三片（无第四地图）
- 本地最终 CI（2026-12-30，bump 1.5.0 后）：`npm run ci` PASS（ESLint 0、tsc 0、Vitest **36 文件 / 366 项**、Vite build；main 487.41 kB / gzip 168.60）
- Phase 12 专项：首小时自动化审查 **18/18**；兼容 `phase12-compat-{edge,chrome,firefox,mobile}.json` 各 **20/20**；全量回归 Phase 11 **28/28**、Phase 10 **12/12**、整合 **7/7**、Phase 09 **30/30**、Phase 08 **16/16**、fallback PASS、Phase 07-D **9/9**、Phase 06 **173/173**（证据 `docs/evidence/phase12d-reg-*.json`）
- 性能：统一首屏规范 v1（无头 Edge 1280×720 本地 preview，3 次冷启动中位概算）：HTML 11.8 / JS load 109.1 / Three 初始化 836.4 / scene 1164.6 / firstRender 4896.9 / titleInteractive 2092.2 / GLB settled 11178.9 / playingFirstRaf 12134.2 ms（**与 Phase 11 口径不同，禁止直接比较**）；KI-46 复测首入 max 58.3/21.1/20.9 ms（LongTask 0，残余观察）；120 s 长跑 82 轮 / avg 160.3 FPS / Heap 29.86→31.52 MB 无单调增长 / scene live 差集 0 / 霜垣 scope 卸载 0；16 场景有头 1080p avg FPS 77.8–235.5、p95 ≤21.8 ms（`archiveCaseHigh` 单帧 175 ms 未归因）；GPU 帧时间/显存 `null`
- 重要边界：自动化≠真人（KI-42 `WAITING_FOR_USER_PLAYTEST`）；KI-43 仍开放（Chrome for Testing/Firefox 无头 PASS、Safari/真实移动/真实低端 `NOT_TESTED`、触屏未实现）；KI-44 口径统一但不宣称提速；KI-46/KI-41 观察
- 线上发布：**v1.5.0 已发布** — tag `v1.5.0`（annotated，tag 对象 `c32a395` → `main` 合并提交 `7ec0329`；develop `e7d79ad`）；develop 最终 CI `52712857903` success；main CI `52713085525` success、Deploy Pages `52713085644` success；线上探针 **17/17** `passed=true`（2026-12-30T08:37:07.604Z，HTTP 200、无错误、schema v6、序章 Space/Enter、新档 guidance / 接取/采集/制作指引 / 刷新恢复、8 GLB 全 200、graybox 404）；证据 `docs/evidence/phase12-pages-live.json` 与 3 张 `phase12-pages-live-*.png`，详见 `PHASE_12D_FINAL_REPORT.md` §6

- 公开仓库：<https://github.com/ghjxyc/Project-Everworld>
- 远程 CI：<https://github.com/ghjxyc/Project-Everworld/actions>
- 在线游玩（GitHub Pages）：<https://ghjxyc.github.io/Project-Everworld/>（随 `main` 更新自动部署；线上存档与本地存档互不影响）

### 文档入口

- Phase 12：`PHASE_12_AUDIT.md`、`PHASE_12A_PLAYTEST_ANALYSIS.md`、`PHASE_12A_FEEDBACK_REGISTER.md`、`PHASE_12A_EXPERIENCE_PRIORITIES.md`、`PHASE_12B_BROWSER_TEST_REPORT.md`、`PHASE_12B_DEVICE_COMPATIBILITY.md`、`PHASE_12B_QUALITY_PROFILE_REVIEW.md`、`PHASE_12C_FIRST_HOUR_FLOW.md`、`PHASE_12C_EXPERIENCE_CHANGES.md`、`PHASE_12C_IMPLEMENTATION_REPORT.md`、`PHASE_12D_PERFORMANCE_REPORT.md`、`PHASE_12D_REGRESSION_REPORT.md`、`PHASE_12D_FINAL_REPORT.md`、`PHASE_12_KI_STATUS.md`、`PROJECT_PHASE15_ROADMAP.md`
- Phase 11：`PHASE_11_AUDIT.md`、`PHASE_11A_PLAYTEST_PLAN.md`、`PHASE_11A_FEEDBACK_TEMPLATE.md`、`PHASE_11A_AUTOMATED_AUDIT.md`、`PHASE_11A_ISSUE_REGISTER.md`、`PHASE_11B_BROWSER_COMPATIBILITY.md`、`PHASE_11B_DEVICE_PROFILE.md`、`PHASE_11B_QUALITY_RECOMMENDATION.md`、`PHASE_11B_PERFORMANCE_REPORT.md`、`PHASE_11C_TUTORIAL_DESIGN.md`、`PHASE_11C_CROSS_REGION_QUESTS.md`、`PHASE_11C_TRAVELERS_JOURNAL.md`、`PHASE_11C_SAVE_MIGRATION.md`、`PHASE_11C_IMPLEMENTATION_REPORT.md`、`PHASE_11D_PERFORMANCE_REPORT.md`、`PHASE_11D_REGRESSION_REPORT.md`、`PHASE_11D_SAVE_COMPATIBILITY_REPORT.md`、`PHASE_11D_FINAL_REPORT.md`、`PHASE_11_KI_STATUS.md`
- Phase 10：`PHASE_10_FINAL_REPORT.md`、`PHASE_10_D_REPORT.md`、`PHASE_10_PERFORMANCE_REPORT.md`、`PHASE_10_PLAYTEST_STATUS.md`、`PHASE_10_COMPATIBILITY_REPORT.md`、`PHASE_10_RELEASE_CHECKLIST.md`、`PHASE_10A_REPORT.md`、`PHASE_10A_PLAYTEST_CHECKLIST.md`、`PHASE_10A_SCREENSHOT_INDEX.md`、`PHASE_10A_COMPATIBILITY_REPORT.md`、`PHASE_10B_REPORT.md`、`PHASE_10B_PERFORMANCE_COMPARISON.md`、`PHASE_10B_VISUAL_REVIEW.md`、`PHASE_10C_REPORT.md`、`PHASE_10C_WORLD_LIVELINESS.md`、`PHASE_10C_ASSET_AND_PERFORMANCE.md`
- 历史阶段报告：`PHASE_09_AUDIT.md`、`PHASE_09_A_REPORT.md`、`PHASE_09_B_REPORT.md`、`PHASE_09_C_REPORT.md`、`PHASE_09_D_REPORT.md`、`PHASE_09_FINAL_REPORT.md`、`FROSTVEIL_QUESTS.md`、`FROSTVEIL_PUZZLE_DESIGN.md`、`FROSTVEIL_ENVIRONMENT_EVENTS.md`、`PHASE_08_*`、`PHASE_07_*` 等保留
- 设计与资产：`GAME_DESIGN_DOCUMENT.md`（§21 Phase 08、§22 Phase 09、§23 Phase 10）、`ART_PIPELINE.md`（§15 Phase 08）、`public/assets/models/ASSET_SOURCES.md`
- 质量与运维：`docs/PERFORMANCE.md`（§0-H Phase 10）、`KNOWN_ISSUES.md`、`TEST_REPORT.md`、`docs/SAVE_SYSTEM.md`、`PROJECT_STATUS.md`、`TASK_BOARD.md`

## 快速开始

```powershell
npm install
npm run assets:build   # 重新生成全部 8 个原创 GLB + asset-manifest.generated.json（6 个常驻 + 2 个霜垣）
npm run assets:frostveil # 仅重新生成霜垣盐原 2 个原创 GLB 并合并登记到 manifest
npm run dev            # 本地开发（灰盒：/graybox.html，仅 dev/显式开关，不进入默认生产构建）
npm run verify         # lint + typecheck + test + build + Phase 05-A E2E + Phase 06 全量回归
npm run e2e:phase07a   # 闻砚生活圈 E2E（21 项，需先 npm run build）
npm run e2e:phase07b   # 湿地生态事件 E2E（14 项，需先 npm run build）
npm run e2e:phase07d   # 镜头遮挡/画质档/切换 E2E（9 项，需先 npm run build）
npm run e2e:phase08    # 霜垣盐原+画质+闭环 E2E（16 项，需先 npm run build）
npm run e2e:phase08:fallback # 霜垣 GLB 阻断 fallback E2E
npm run perf:phase08   # 有头 1080p 三档画质/新区域/湿地战斗/切换采样（约 60 s，会弹出浏览器窗口）
npm run memory:phase08 # 300 s 无头 + 3 个区域往返周期 + CDP Heap Snapshot
npm run graybox:phase07c # 隔离灰盒 12 s 采样（dev server，有头）
npm run pages:probe:phase08 # GitHub Pages 线上探针（Phase 08：版本/schema/8 GLB/霜垣资产/画质/灰盒未发布）
npm run firstHour:phase12   # 首小时自动化审查（18 项，需先 npm run build）
npm run compat:phase12 -- edge # 浏览器兼容补测（edge|chrome|firefox|mobile，需先 npm run build）
npm run firstScreen:phase12 # KI-44 首屏统一规范 v1（3 次冷启动，需先 npm run build）
npm run pages:probe:phase12 # GitHub Pages 线上探针（Phase 12 / v1.5.0）
npm run e2e:phase10          # Phase 10 专项 E2E（12 项：Toast 调度/手动存档抢占、KI-45、天气、10-C 生命感）
npm run experience:phase10a  # 三域有头自动走查（非真人）
npm run visual:phase10       # 天气/生态/主视觉截图（有头）
npm run liveliness:phase10c  # 10-C 世界生命感有头自动观察（非真人）
npm run integration:phase10d # 三域整合/画质/存档往返幂等（无头）
npm run resources:phase10d   # 315 s 资源长跑（无头 Edge，GC + 场景索引差集）
npm run boot:phase10d        # 3 次独立冷启动分段（有头 1080p）
npm run perf:phase10         # 15 阶段有头 1080p 性能采样（约 3 分钟，会弹出浏览器窗口）
npm run pages:probe:phase10  # GitHub Pages 线上探针（Phase 10：版本/Toast/生态/风/旧内容回归）
npm run e2e:phase11          # Phase 11 专项 E2E（设备推荐/教程/见闻录/跨区委托/持久化）
npm run ki46:phase11d        # KI-46 湿地首入 3 次 fresh-context 取证
npm run perf:phase11d        # 16 场景 1080p 性能 + 画质切换 + 往返（约 2 分钟，弹出浏览器窗口）
npm run soak:phase11d        # 300 s 持续运行 + 多轮区域往返长跑（约 5 分钟）
npm run pages:probe:phase11  # GitHub Pages 线上探针（Phase 11：教程/见闻录/委托/预热/存档）
```

### Phase 05（历史）
  - **05-A 战斗交互规则（KI-33）**：新增 `interactionRules.ts`。`instant`（信标/星门）与 `read`（环境叙事 lore）在未倒地/未处于动作中时可交互，即使 8.5 m 内有敌对威胁；`service`（NPC / 工坊 / 休憩 / 采集 / 宝箱 / 渡口灯柱）在战斗威胁内阻断，杜绝借交互绕过战斗；HUD 提示后缀（`（战斗中不可用）` 等）与 `E` 执行共用同一判定；交互优先级/距离/id 排序保持不变。
  - **05-A LOD 滞回（KI-32）**：`lod.ts` + `lodScene.ts` 提供 show/hide 双阈值、三级 LOD/阴影档位与缩放过渡；敌人 show 48 / hide 58 m、阴影 36/44 m；NPC show 50 / hide 60 m、阴影 32/46 m；湿地芦苇阴影 <26 m 开 / >34 m 关；逻辑/AI/碰撞不变。
  - **05-A 首屏分段（KI-30）**：`bootProfile.ts` 记录 title / renderer-init / world-create / environment / systems / save-load / first-frame 与资源计时；实测主耗时为标题后首帧渲染准备（约 1.5 s）与渲染器初始化（约 0.3–0.4 s）；GLTFLoader 拆为 44.90 kB 懒加载 chunk，GLB 首帧后加载（约 0.5 s），不阻塞可操作。
  - **05-A 内存归因（KI-27）**：`browser-memory-phase05.mjs` 300 s / 150 循环：Heap 23.17→25.82 MB（+2.65 MB），渲染器资源约 210 s 后平台期（geo 497 / programs 107 / DOM 892），两次 Heap Snapshot 总大小 +4.31 MB、detached delta 0；仍**不宣称零泄漏**。
  - **05-B 原创 GLB 资产**：`tools/assetgen/` 零依赖生成器 → `traveler-rigged.glb`（627,500 B / 2,960 tris / 23 骨骼 / 14 clip：Idle/Walk/Run/Jump/Dodge/Attack1–3/Heavy/Hurt/Dead/Gather/Craft/Rest）、`wetland-reed-cluster.glb`（12,972 B / 98 tris / vertexColors，替换 680 实例 InstancedMesh 几何）、`wetland-stone-lantern.glb`（48,360 B / 456 tris / 3 材质，5 实例 3 InstancedMesh：渡口两端 2 + 栈道两端 2 + 塔前 1）；全部原创 author-owned，记录于 `ASSET_SOURCES.md`、`ART_PIPELINE.md`。
  - **可回退接入**：`CharacterSkin` + `travelerAsset.ts` 外部皮肤挂到 `character.group`（保留灯笼 PointLight），加载失败自动回退程序化旅者；环境 GLB 失败保持程序化芦苇与 5 个程序化石灯；QA `getAssetState()` / `setCharacterAssetMode('auto'|'procedural')` 可验证双向切换；未改存档 schema、玩家物理/战斗时序/数值。
  - **05-C 整合与性能**：有头 Edge 1920×1080 DPR1 11 阶段 + 185 s 长跑 `passed=true`：默认视角 742 calls / 649,516 tris（较 04-C 836 / 673,486 下降）；湿地战斗 629 / 853,696（预算 933 / 878,000 内，余量 304 / 24,304）；长跑 673 / 858,730；185 s Heap 36.05→36.82 MB，仍不宣称无泄漏；GPU 帧时间/显存 `null`（本机不暴露扩展）。
  - **保持 04-A/B/C 全部**：星岚驿与沉星渡湿地、敌人/宝箱/强化/里程碑、统一 E 交互与 5 lore / 3 地标 / NPC 分支 / 2 日常、昼夜/舆图、v1–v6 存档迁移；Phase 05 未扩大地图、未新增天气/大型世界事件/联机/经济系统。
- 实测（本机真实执行，详见 `PHASE_05C_REPORT.md`、`PHASE_05_FINAL_REPORT.md`、`TEST_REPORT.md`、`docs/PERFORMANCE.md`）：
  - `npm run ci`：ESLint 0 错误 0 警告、`tsc --noEmit` 0、Vitest **23 文件 / 264 测试**通过（新增 `tests/phase05a.test.ts` 14 项、`tests/phase05b.test.ts` 6 项）、Vite 生产构建成功（v0.8.0：three-vendor 632.92 kB / gz 154.84；app 352.43 / gz 119.45；gltf-loader 44.90 / gz 13.03；CSS 35.82 / gz 8.55，Node zlib）
  - `npm run smoke`（Phase 05-A E2E，`scripts/browser-phase05a-e2e.mjs`）：无头 Edge **44/44** 通过（`phase05a-e2e.json`）
  - `npm run visual:phase05b`（`scripts/browser-phase05b-visual-e2e.mjs`）：**31/31** 通过（真实 GLB 角色 14 clip、芦苇/石灯实例、procedural↔external、GLB abort fallback、16 张截图）
  - `npm run regression`（`scripts/browser-phase05-regression.mjs`）：**173/173** 通过（Phase 02→04-C 历史功能 + v1–v6 迁移/损坏存档回退，`phase05-regression.json`）
  - `npm run perf`（有头 GUI Edge 1920×1080，11 阶段 + 185 s 长跑）：`passed=true` / `budgetPassed=true`，`docs/evidence/phase05-perf-after.json` + 11 张 `phase05-perf-after-*.png`
  - `npm run pages:probe`（线上探针）：见 `PHASE_05_FINAL_REPORT.md` / `docs/evidence/phase05-pages-live.json`；未实际打开线上页面验证时不会宣称线上通过
  - 重要声明：无头 E2E 只验证功能链路；性能只代表上述单台有头设备，**不外推到低端机/其他浏览器/移动端**；无真人完整试玩记录（见 `KNOWN_ISSUES.md`）

## 快速开始

```powershell
npm install
npm run assets:build # 重新生成 5 个原创 GLB（旅者/芦苇/石灯/岑岚/游荡者）+ asset-manifest.generated.json
npm run dev         # 本地开发预览
npm run verify      # lint + typecheck + test + build + Phase 05-A E2E + Phase 06 全量回归
npm run regression  # 全量回归（173 项，Phase 06 版本断言适配）
npm run perf        # 有头 GUI Edge 1080p 13 阶段性能采样（含湿地战斗/NPC 聚集 + 185 s 长跑，约 5.5 分钟，会弹出浏览器窗口）
npm run pages:probe # GitHub Pages 线上探针（Phase 06：版本/schema/5 GLB/资产状态/移动，需先部署）
```

单独使用：

```powershell
npm run lint
npm run typecheck
npm run test
npm run build
npm run preview
npm run e2e:phase06b # Phase 06-B 岑岚 NPC E2E（12 项）
npm run e2e:phase06c # Phase 06-C 湿地游荡者敌人 E2E（15 项，真实战斗 + fallback）
npm run regression  # 全量回归（173 项）
npm run perf        # 有头性能采样（label=after，13 阶段 + 185 s 长跑）
npm run pages:probe # 线上探针（scripts/pages-phase06-live-probe.mjs）
npm run smoke:phase05a     # Phase 05-A E2E（44 项，历史脚本，保留）
npm run visual:phase05b    # Phase 05-B 视觉 E2E（31 项，历史脚本，保留）
npm run memory:phase05     # 300 s 内存长跑 + CDP Heap Snapshot（Phase 05，保留）
npm run regression:phase05 # 旧 Phase 05 回归（历史脚本，保留不删）
npm run smoke:phase04c    # 旧 Phase 04-C E2E（历史脚本，保留不删）
npm run regression:phase04c # 旧 Phase 04-C 回归（历史脚本，保留不删）
npm run perf:phase04c     # 旧 Phase 04-C 性能脚本
npm run smoke:phase04b    # 旧 Phase 04-B E2E（历史脚本，保留不删）
npm run regression:phase04b # 旧 Phase 04-B 回归（历史脚本）
npm run perf:phase04b     # 旧 Phase 04-B 性能脚本
npm run smoke:phase04a    # 旧 Phase 04-A E2E（历史脚本，保留不删）
npm run regression:phase04a # 旧 Phase 04-A 回归（历史脚本，含 3 敌旧假设，不再作为门禁）
npm run perf:phase04a     # 旧 Phase 04-A 性能脚本
npm run smoke:phase03d    # 旧 Phase 03-D E2E（历史脚本，断言旧快照/存档 v5，保留不删）
npm run regression:phase03d # 旧 Phase 03-D 回归（历史脚本）
npm run perf:baseline   # 有头性能采样（label=baseline，旧构建基线对照用）
npm run perf:probe      # 快速 Draw Calls 探针（probe-phase03d.mjs）
```

## 玩法（当前 Phase 05 / v0.8.0）

- **移动**：WASD / 方向键；**Shift** 疾行；**Space** 跳跃；**鼠标** 转动越肩视角（点击画面锁定指针）；**滚轮** 缩放；**E** 交互/对话推进；**Esc / P** 暂停。
- **战斗**：**鼠标左键 / J** 轻击（横斩 → 回锋 → 星坠）；**鼠标右键 / K** 重击（断星重斩）；**F** 翻滚闪避（无敌帧，消耗体力）；**F3** 开关性能面板。
- **成长与熟练度**：HUD 左下显示探索 / 战斗 / 生活三条熟练度条与等级；发现地标与信标、完成营地和委托、采集与制作会获得对应熟练度经验；保留 03-D 逐级加成并叠加 04-B 九条里程碑（探索 Lv7 涉水 ×0.90、战斗 Lv7 暴击 +2%、生活 Lv10 采集总倍率 ×0.7708 并解锁渡灯坠配方等）；首次完成的事件只奖励一次；04-B 首次击败湿地游荡者 / 哨兵队长一次性 +25 / +60 战斗 XP 不计每日 48 上限，重复击杀共用每日 48 上限并按世界日重置；`beacon:wetland` 保持既有一次性 +50 探索 XP。
- **装备与词缀**：背包 **B** 打开，物品详情会显示装备类型、基础属性、确定性词缀、当前是否已装备以及与当前装备的差异；武器栏/护符栏可点击卸下；武器影响攻击伤害，护符影响防御/生命上限/体力上限。
- **NPC 与对话**：靠近岑岚/闻砚/云朔出现“交谈”提示，按 **E** 打开对话；**E / Space / Enter** 推进下一句；最后一句用**鼠标点击**选项（接取/交付/继续/告别）；**Esc** 退出。对话中不能打开背包/工作台。
- **任务与札记**：HUD 右上显示当前任务/步骤；按 **L** 打开“星岚札记”查看三条委托的锁定/进行中/已完成状态与奖励；**L** 或 **Esc** 关闭。打开任何面板时世界时钟冻结。
- **世界时间**：HUD 左上显示 `第 N 日 · HH:MM · 时段`；时间只在自由游玩时流动；在驿火休息推进 2 游戏小时；夜晚（19:30–05:00）灯火点亮、夜巡委托需提灯。
- **背包与装备**：**B** 开关背包；点击物品选中后使用 / 装备 / 丢弃 1 件；点击武器栏/护符栏卸下；背包 12 格，满包时采集/制作/任务交付会明确拒绝，满包时卸下装备也会被拒绝（换装仍可进行）。
- **采集**：靠近星辉草/星铁矿/沉霜木节点出现“采集 · 节点名”，按 **E** 进入计时通道；完成后获得 2 个对应材料，节点耗尽并在 14–20 秒后重生；通道中移动/跳跃/攻击/闪避/受击会取消且不消耗节点；生活熟练度越高读条越短（Lv.10 为 0.82×）。
- **制作与强化**：在星岚工坊（起始广场西北侧）按 **E** 打开工作台，切换「制作 / 强化」页签；制作共 7 张配方：灯油、药剂、基础护符、逐风长剑、星辉短剑、霜纹护符，以及生活 Lv.10 解锁的渡灯坠配方 `recipe-ferry-charm`；「强化」页签可将已拥有装备强化至 +3（+1/+2/+3 消耗 1/2/3 份星铁矿石+沉星砂，+3 另耗灯油×1，耗时 620/820/1100 ms）；制作/强化中不可重复启动、不可强行关闭，完成时才扣料并放入行囊；材料不足、满包或已达上限时按钮禁用并显示原因。
- **物品效果**：
  - 基础恢复药剂：恢复 45 点生命（满血时拒绝且不消耗）。
  - 灯油：90 秒提灯强化（真实 `PointLight` 0.9/4.6→13.5/12.5 + HUD 倒计时）；燃烧中拒绝重复使用；夜晚用于点亮夜巡。
  - 基础护符：防御 +3、生命上限 +10；霜纹护符：防御 +3 / 生命上限 +14 / 体力上限 +6。
  - 逐风长剑：攻击 +7、移动速度 +0.08；星辉短剑：攻击 +5。
  - 渡灯坠：唯一护符，未强化 防御 +1 / 体力上限 +14 / 移动速度 +0.08；强化 +3 后总计 防御 +4 / 生命上限 +4 / 体力上限 +20 / 移速 +0.08；丢失后可由生活 Lv.10 配方重制并继承原强化等级；背包、装备槽、制作、落星台灯匣与存档清洗均执行全局唯一校验。
- **休息**：在驿火（起始广场东南侧）按 **E** 进入 1.25 秒休憩，完成后生命/体力回满到**派生上限**、`restCount+1`、时间推进 2 游戏小时、反馈/自动存档。
- **目标与遭遇**：唤醒三座星辉信标（东林、镜池、高坡）后触碰北侧星门完成；西南高地营地有 2 名苔铠游荡者 + 1 名星辉哨兵，击败后触发“营地已肃清”（用于高地驱扰委托）。
- **沉星渡湿地（04-A / 04-B / 04-C）**：从旧区南坡入口石阶沿通道下行进入湿地；浅滩可涉水（移速随水深连续下降、0.35 m 以上禁冲刺），水深超过 0.88 m 的深水与地形自然阻挡；可走芦苇荡栈道与古渡口栈桥，探索古渡口、沉星营地、落星台空心残塔与第四座独立信标「落星台信标」；发现 3 处湿地地标（沉星渡湿地 / 古渡口 / 落星台，首次各 +25 探索 XP）；3 个采集节点（芦苇星辉草、两处沉星砂）；舆图范围覆盖湿地并标出古渡口/残塔/营地/入口，外圈目标箭头优先指向当前追踪日常委托的目标，无日常时指向最近未激活星门信标。湿地新增 6 个敌人布点与两只旧箱（详见 04-B 说明）。
  - **环境叙事（04-C）**：靠近古渡口石碑、半截航簿、落星台铭牌/观测塔日志页、渡口旧灯柱刻字按 `E` 阅读；首次阅读一次性 +15 探索 XP（`lore:<id>`），重读不重复；面板暖纸色显示标题/分类/正文，按 `E` / 空格 / 点击合上。
  - **NPC 分支与日常（04-C）**：岑岚、闻砚、云朔各有 1 个分支话题，选择会改变之后问候语但不影响任何选项与内容；Lv.7 解锁各自额外话题并一次性 +20 对应熟练度。岑岚「渡口换灯」（携带灯油在渡口红柱灯柱按 `E` 消耗 1 灯油点亮，再交付得基础恢复药剂×1 + 生活 +25）；闻砚「浅滩取样」（交付沉星砂×1 + 星辉草×3，得灯油×1 + 生活 +25）；两条日常均按世界日重置、真实扣料、缺料拒绝且奖励原子发放。
  - **统一交互（04-C）**：湿地所有可交互对象共用一套“最近目标”解析；多个对象相邻时只高亮一个，HUD 提示与实际按 `E` 执行的对象始终一致。
- **存档**：自动存档（信标/星门/营地清场/采集/制作/使用/装备/休息/任务/日常接取与交付/添灯/环境叙事阅读/选项选择/暂停/返回标题/每 20 秒等）+ 暂停面板手动存档；刷新页面后点击“继续旅程”恢复位置、镜头、信标/星门、战斗、背包、双槽装备、采集耗尽/重生、灯油、世界时钟、任务/巡查/奖励、NPC 对话计数、熟练度与湿地状态（含 `daily`/`npcChoices`/`wetland.loreRead`/灯柱点亮）；存档 v6（不升 v7），兼容迁移 v1/v2/v3/v4/v5 与 04-A/04-B v6 旧档（旧档已完成星门状态保留），损坏存档安全回退新开局。

## 正式设计约束（已确认）

| 决策项 | 值 | 释义 |
| --- | --- | --- |
| 开场体验 | E | 全面融合（角色选择、电影化序章、神秘身世与自由探索） |
| 核心体验 | E | 全面融合（所有系统相互支撑，玩家可以选择自己的生活方式） |
| 首发规模 | B | 完整区域（大型城市、多个生态区域、遗迹、地下城、完整任务线） |
| 操作方式 | A | 键盘鼠标优先，适合 PC 浏览器 |
| 质量目标 | D | 全面高品质（画面、玩法、剧情、世界模拟、音乐、音效、交互均保持高标准） |

其他定位：3D 开放世界动作 RPG + 生活模拟 + 沙盒冒险；原创东西方融合幻想世界；第三人称越肩；浏览器优先 PC；TypeScript + Three.js + WebGL；单人优先，预留未来联机扩展。完整定义见 [GAME_DESIGN_DOCUMENT.md](./GAME_DESIGN_DOCUMENT.md)。

## 技术基线

| 层 | 当前选择 | 状态 |
| --- | --- | --- |
| 语言 | TypeScript 6（strict） | 已验证 |
| 构建 | Vite 8 | 已验证 |
| 渲染 | Three.js r188 / WebGL2 + EffectComposer（ACES、Bloom、PCF 阴影）+ PMREM 暮色环境光 + 连续昼夜调色 | 已实机验证（无头与有头 Edge，ANGLE D3D11，RTX 5060 Laptop GPU） |
| 状态 / ECS / 战斗 | Store 单一状态源 + 共享轻量 ECS（15 实体）+ 纯逻辑属性/伤害公式 + 统一派生 `deriveAttributes()`（基础 + 装备词缀 + 熟练度） | 03-A 建立，03-B/03-C/03-D 扩展，单测与浏览器覆盖 |
| 世界时间 / NPC / 任务 | 纯时钟与昼夜调色 + 确定性日程 + 数据对话树 + 任务状态机 + 统一 overlay 栈 | 已验证；`worldTime/timeOfDay/npcData/dialogues/quests/overlay` 单测与 E2E |
| 成长 / 装备 | `proficiency.ts` 三线 Lv.1–10（既有逐级加成 + 9 条 04-B 里程碑、首次/每日战斗 XP、清洗）+ `items.ts` 确定性词缀、双槽装备与强化 0–3（`equipmentUpgrades[typeId]`）+ 唯一护符渡灯坠重制继承 + `PlayerController.maxStamina` 动态体力上限 | 已验证；`proficiency/equipment/player/save/phase04b` 单测与 04-B E2E |
| 物品 / 生活 / 存档 | 物品定义与实例分离 + 事务式背包/制作/强化/交付 + 采集/休息 + 存档 v6 迁移（v1–v5 连续补齐 + 04-A v6 增量兼容 + 清洗） | 已验证；v1–v6、清洗/损坏回退有单测与 E2E；详见 `docs/SAVE_SYSTEM.md` |
| 性能 | `core/perf.ts` + 静态刚体合批 `renderBatch.ts` + 敌人/NPC 距离剔除 + 低面数植被 + vendor/app 分包 + 有头 1080p 基准脚本（11 阶段 + 185 s 长跑） | 已实测；idle 836 calls / 673,486 tris，湿地战斗 776 calls / 737,892 tris，lore 面板 637 calls / 726,028 tris，185 s Heap 前后半 +0.57 MB（不宣称无泄漏）；GPU 帧时间/显存 `null`；详见 `docs/PERFORMANCE.md` |
| 交互 | `interactables.ts` 统一最近目标解析（priority → id 稳定序） | 已验证；单测 + 04-C E2E 相邻对象不误交互 |
| 故事与日常 | `wetlandStory.ts` 5 处环境叙事/3 地标/NPC 分支问候与 Lv.7 话题/2 条日常/舆图目标解析 + `wetlandLamp.ts` 灯柱 CanvasTexture Sprite 光点 | 已验证；`tests/phase04c.test.ts` 20 项 + 04-C E2E 64 项 |
| 测试 | Vitest（21 文件 / 244 项）+ Playwright Core（无头 64 项 04-C E2E + 173 项回归 + 有头 11 阶段 perf） | 已验证 |
| CI | GitHub Actions（lint / typecheck / test / build） | 已配置并远程运行 |
| 托管 | GitHub Pages（`main` 推送自动构建部署） | 已上线：<https://ghjxyc.github.io/Project-Everworld/> |

## 目录结构

```text
.
├─ .github/workflows/ci.yml       # 远程 CI 配置（npm run ci = lint + typecheck + test + build）
├─ docs/                          # 环境审计、图形管线研究、SAVE_SYSTEM.md、PERFORMANCE.md、各阶段证据
├─ docs/evidence/phase03d-*       # Phase 03-D 证据（e2e / regression / perf / probe）
├─ public/favicon.svg
├─ scripts/browser-phase03d-e2e.mjs        # Phase 03-D 无头端到端（88 项）
├─ scripts/browser-phase03d-regression.mjs # 历史回归适配版（173 项，输出 phase03d-reg-*）
├─ scripts/perf-phase03d.mjs               # 有头 GUI 1080p 7 阶段性能采样（含 62 s 长跑）
├─ scripts/probe-phase03d.mjs              # 有头快速 Draw Calls 探针
├─ scripts/browser-phase03c-*.mjs / perf-phase03c.mjs / browser-phase03b-*.mjs ... # 历史阶段脚本（保留）
├─ src/
│  ├─ core/
│  │  ├─ collision.ts             # 圆-AABB 碰撞求解
│  │  ├─ environment.ts           # 运行时能力检测
│  │  ├─ store.ts                 # 同步不可变状态 store
│  │  ├─ ecs.ts                   # 轻量实体/组件/系统
│  │  ├─ combat.ts                # 属性派生、伤害/减伤、弧判定、招式表
│  │  ├─ perf.ts                  # 性能监控（帧/CPU/渲染/统计/Heap/GPU 可选计时）
│  │  └─ math.ts                  # 数学、噪声、阻尼工具
│  ├─ game/
│  │  ├─ config.ts                # 世界/信标/星门/桥/路径配置
│  │  ├─ terrain.ts               # 高度场、可行走高度、建筑平台偏移
│  │  ├─ progression.ts           # 世界目标进度纯逻辑（信标/星门）
│  │  ├─ proficiency.ts           # 角色成长熟练度（三线、阈值、事件表、每日上限、清洗）
│  │  ├─ state.ts                 # GameState（含 inventory/life/worldTime/quests/npcs/proficiency）
│  │  ├─ items.ts                 # 11 物品（含沉星砂、渡灯坠）+ 7 配方 + 确定性词缀 + 强化规则 + 稳定装备类型键
│  │  ├─ inventory.ts             # 12 格背包、堆叠、双槽装备、唯一性、原子制作/强化、对比、清洗
│  │  ├─ lifeData.ts              # 7 资源节点、2 生活站点、重生/灯油常量
│  │  ├─ worldTime.ts             # 世界时钟纯函数、时段、推进/格式化/夹取
│  │  ├─ timeOfDay.ts             # 连续昼夜调色（17:30 精确保留旧暮色配方）
│  │  ├─ overlay.ts               # 统一 overlay 栈（互斥/嵌套/LIFO）
│  │  ├─ npcData.ts               # 3 NPC 日程锚点/巡逻路径与确定性插值
│  │  ├─ npcSystem.ts             # NPC 程序化人形（含静态刚体合批）、共享 ECS、动态碰撞、夜间提灯
│  │  ├─ dialogues.ts             # 数据驱动对话树/状态机/动态选项
│  │  ├─ quests.ts                # 3 条任务状态机、原子交付/奖励/清洗/追踪/札记
│  │  ├─ save.ts                  # 存档 v6 校验、v1–v5 连续迁移、04-A v6 增量兼容与清洗
│  │  ├─ wetlandDrops.ts          # 湿地两箱、每日掉落、原子开箱与领取记录
│  │  ├─ wetlandChests.ts         # 营地旧箱 / 落星台灯匣程序化低模与开合动画
│  │  ├─ renderBatch.ts           # 静态刚体合批工具 bakeStaticGroup
│  │  ├─ resourceNodes.ts         # 资源节点程序化模型、合批、耗尽/重生、ECS
│  │  ├─ lifeStations.ts          # 星岚工坊 + 驿火休憩处、火光动画、ECS
│  │  ├─ textures.ts              # Canvas 程序化贴图
│  │  ├─ sky.ts                   # 动态天空、日光、水面、星点/浮尘
│  │  ├─ environment.ts           # PMREM 程序化暮色环境光
│  │  ├─ assetPipeline.ts         # GLB/DRACO/AnimationMixer 适配器（架构就绪）
│  │  ├─ nature.ts                # 树、草、花、石、芦苇
│  │  ├─ structures.ts            # 广场、星门、三信标、亭、观测站、桥、夜间灯柱/石灯（接入合批）
│  │  ├─ world.ts                 # 场景组装
│  │  ├─ character.ts             # 程序化旅者（接入合批）、战斗/采集/制作/休憩姿态、提灯点光
│  │  ├─ playerCombat.ts          # 战斗阶段机、连击、闪避、受击/死亡、setMaxHp
│  │  ├─ enemySystem.ts           # ECS 敌人营地（接入合批）、AI、投射物、清场查询
│  │  ├─ input.ts                 # 键鼠输入、指针锁、快捷键
│  │  ├─ camera.ts                # 第三人称越肩弹簧相机
│  │  ├─ player.ts                # 角色控制器、重力、涉水、体力（动态 maxStamina）、强制位移
│  │  ├─ audio.ts                 # Web Audio 程序化环境/战斗/生活/升级反馈音
│  │  ├─ storage.ts               # IndexedDB + localStorage 回退
│  │  ├─ minimap.ts               # Canvas 舆图
│  │  ├─ ui.ts                    # 标题/序章/HUD/熟练度条/暂停/完成/背包/装备对比/工作台/对话/札记/时钟/追踪
│  │  └─ app.ts                   # 状态机、系统编排、主循环、成长/装备钩子、QA API
│  ├─ main.ts
│  └─ style.css
├─ tests/                         # 18 个测试文件、186 个测试
├─ docs/GRAPHICS_PIPELINE_RESEARCH.md # 浏览器高质量资产/渲染管线研究
├─ index.html
├─ package.json
├─ vite.config.ts                 # three-vendor + 应用代码分块（rolldown codeSplitting）
└─ 项目文档（见下）
```

## 项目文档

- [PROJECT_STATUS.md](./PROJECT_STATUS.md) — 当前真实进度、实测与 Git 状态
- [PHASE_03D_REPORT.md](./PHASE_03D_REPORT.md) — Phase 03-D 阶段报告（D1–D5）
- [PHASE_04_PLAN.md](./PHASE_04_PLAN.md) — Phase 04 方案（A/B/C 对比、推荐、阶段拆分与下一轮完整指令）
- [PROJECT_ROADMAP.md](./PROJECT_ROADMAP.md) — 分阶段路线图、Phase 03-D 交付与 Phase 04 规划
- [GAME_DESIGN_DOCUMENT.md](./GAME_DESIGN_DOCUMENT.md) — 正式设计约束与 Phase 02/03-A/03-B/03-C/03-D 内容
- [TECHNICAL_ARCHITECTURE.md](./TECHNICAL_ARCHITECTURE.md) — 技术路线、模块边界、派生属性与存档数据流
- [docs/SAVE_SYSTEM.md](./docs/SAVE_SYSTEM.md) — 存档 v5 结构、迁移链与清洗规则
- [docs/PERFORMANCE.md](./docs/PERFORMANCE.md) — 性能基准、优化项、前后对比与口径
- [DEVELOPMENT_RULES.md](./DEVELOPMENT_RULES.md) — 开发、验证、Git 与证据规则
- [TASK_BOARD.md](./TASK_BOARD.md) — 任务清单与状态
- [CHANGELOG.md](./CHANGELOG.md) — 版本记录
- [TEST_REPORT.md](./TEST_REPORT.md) — 实测结果、性能数据与未验证项
- [KNOWN_ISSUES.md](./KNOWN_ISSUES.md) — 已知问题与技术债务
- [ASSET_MANIFEST.md](./ASSET_MANIFEST.md) — 代码依赖与资源许可
- [docs/ENVIRONMENT_AUDIT.md](./docs/ENVIRONMENT_AUDIT.md) — 环境审计
- [docs/GRAPHICS_PIPELINE_RESEARCH.md](./docs/GRAPHICS_PIPELINE_RESEARCH.md) — 图形与资产管线研究（Phase 03 起长期基线）