# Test Report

## v2.0.0 — 正式版上线：合规包、玩家向文案、反馈入口、真人完整通关验收（2027-01-01）

- 证据来源：本地真实执行（Windows 11 / PowerShell 7 / Node v22.23.2；本地 Vitest；无头 Edge 自动化 E2E；`vite preview` 4173 服务 dist）+ GitHub Actions / Pages 线上探针（见 `V2_0_0_RELEASE_REPORT.md` §3）。**真人部分**：用户本人 2027-01-01 完成一次从标题页到正式结局《长夜有灯》的完整通关（PF14-001，反馈整体体验可以，无 A/B/C 类问题）；**未验证**：Chrome / Firefox 稳定版、Safari/iOS、真实移动设备、真实低端硬件、触屏（未实现）；v2.0.0 未重建有头 FPS 基线。
- 本地最终 CI（`npm run ci`，bump 2.0.0 后）：ESLint 0、`tsc --noEmit` 0、Vitest **42 文件 / 446 项全部通过**、Vite build 成功（`main-DgQjVL89.js` 586.33 kB / gzip 201.84；`three-vendor-Cl66O5D3.js` 632.93 / 156.63；`gltf-loader-DDq2jOy-.js` 44.90 / 13.16；`main-BzW-Rvtj.css` 58.10 / 13.17；`dist` 164 文件 / 17.26 MiB）；`build` 末尾 `node scripts/copy-release-docs.mjs` 将 `LICENSE`（1,658 B）、`CONTENT-LICENSE.md`（2,296 B）、`THIRD_PARTY_NOTICES.md`（4,900 B）、`PRIVACY.md`（2,856 B）、`RELEASE_NOTES_v2.0.0.md`（5,266 B）复制进 `dist/`；`public/og-cover.png`（987,193 B）随构建进入 `dist/`。
- 专项 E2E：`node scripts/phase14-e2e.mjs` **26/26 PASS**（含结局 `v2.0.0` 字幕/制作名单断言、结局后探索与刷新恢复）；`node scripts/phase16-e2e.mjs` **32/32 PASS**（含 640×400 / 800×500 标题页布局——新增页脚链接与 `v2.0.0 正式版` 文案未溢出、未遮挡、不重叠）；`node scripts/music-e2e.mjs` **11/11 PASS**。
- 全量历史回归（`node scripts/v2.0-history-regression.mjs`，`docs/evidence/v2.0-history-regression.json`，`ranAt 2027-01-01T10:53:21Z`，套件合计 982 s）：**17/17 套件通过**——phase16-e2e 32/32、phase15-e2e 35/35、phase14-e2e 26/26、phase13-full-run 61/61、phase13-special-e2e 26/26、first-hour-audit-phase12 exit 0、browser-compat-phase12 exit 0、first-screen-phase12 exit 0、phase11-e2e exit 0、ki46-phase11d exit 0、phase10-e2e exit 0、browser-phase09-e2e exit 0、browser-phase08-e2e exit 0、browser-phase07a/07b/07d exit 0、browser-phase06-regression 173/173。运行后已还原被 e2e 重写的 112 个历史证据文件；新证据使用 `v2.0-*` 独立命名。
- 线上探针（`scripts/pages-v200-live-probe.mjs`）：见 `V2_0_0_RELEASE_REPORT.md` §3（HTTP 200、bundle 含 `v2.0.0 正式版`、标题 meta/og/页脚/反馈链接、`LICENSE` / `CONTENT-LICENSE.md` / `THIRD_PARTY_NOTICES.md` / `PRIVACY.md` / `RELEASE_NOTES_v2.0.0.md` / `og-cover.png` 均可访问、语音 131 条与配乐 6 首、标题曲/区域曲/语音压低/跳过/刷新 schema 6、graybox 未发布、无错误）。
- 未验证：KI-43（Safari / 真实移动 / 低端硬件 / 触屏）；KI-56（Safari 自动播放）；KI-52（部分对白无语音）；KI-53；KI-41/44/46/47/48/49 观察；有头 FPS 基线停在 v1.9.0。

---
## v1.10.0 — 音频升级：Kokoro 语音替换 + ACE-Step 循环配乐（2027-01-01）

- 证据来源：本地真实执行（Windows 11 / PowerShell 7；本地 Vitest；无头 Edge 自动化 E2E：`music-e2e`、`phase16-e2e`、`phase14-e2e`；`vite preview` 4173 服务 dist）+ GitHub Actions / Pages 线上探针（发布后回填，见 `V1_10_0_AUDIO_UPGRADE_REPORT.md` §A）。**全部为自动化验证：非真人试听/试玩；非 Safari；非真实移动设备；非低端硬件；语音与配乐均无人工听校/复听。** KI-42 保持 `WAITING_FOR_USER_PLAYTEST`。
- 本地最终 CI（`npm run ci`，bump 1.10.0 后）：ESLint 0、`tsc --noEmit` 0、Vitest **42 文件 / 446 项全部通过**（原 41 文件 434 项 + 新增 `tests/music.test.ts` **12 项**）、Vite build 成功（`main-B-vyLgSn.js` 586.22 kB / gzip 201.75；`three-vendor-Cl66O5D3.js` 632.93 / 156.63；`gltf-loader-DDq2jOy-.js` 44.90 / 13.16；`main-CKax1HrJ.css` 57.95 / 13.13；`dist` 16.3 MiB：语音 131 个 MP3 共 4,946,214 B + 配乐 6 个 MP3 共 2,884,381 B + 两份 manifest）。
- 语音重渲（Kokoro-82M-v1.1-zh）：`--force` 全量第二轮 **131/131**，failures 0、无 G2P 告警，**813.6 s / 4,946,214 B**（v1.9.0：822.8 s / 4,936,608 B）；`npx vitest run tests/phase16.test.ts` **31/31**；旧 `edge-tts` 素材备份在仓库外 `%LOCALAPPDATA%\.everworld-tools\backup\voice-edge-tts-v1.9.0\`。
- 配乐渲染（ACE-Step 1.5 `acestep-v15-turbo`，DiT-only 8 步，固定 seed）：6/6 原始 FLAC（`title__s101` 38.6 s、`xinglan__s202` 25.6 s、`wetland__s303` 24.9 s、`frostveil__s404` 39.4 s、`boss__s505` 23.2 s（常驻显存模式首次试渲）、`ending__s606` 36.5 s；每次进程启动 + 加载约 2.5 min）。`build-music.py` 全量构建 6/6：**2,884,381 B / 360.0 s**，单曲 432,797–512,632 B / 54–64 s / 64 kbps 44.1 kHz 立体声，ID3v2.3；响度实测 `loudnessIn` -14.89 ~ -18.84 LUFS → 目标 -15 ~ -19 LUFS，`meanDb` -16.9 ~ -23.1 dB、`maxDb` -1.3 ~ -4.5 dB。渲染期间真实记录：常驻显存布局下 5 曲被引擎显存预检拒绝（`need ~0.8 GB, only 0.8 GB available`）；改 offload-to-CPU 后 4 曲同进程渲染到第 4 曲进程无报错退出（未复现）→ 改为每曲独立进程补齐 `frostveil`/`ending`，全部成功；`build-music.py` 初版两处 bug（loudnorm 量测滤镜少逗号、旧报告 `tracks` 列表当字典）已修。
- 配乐专项 E2E（`npm run e2e:music` → `scripts/music-e2e.mjs`，证据 `docs/evidence/v1.10-music-e2e.json` + 2 张 png）：**11/11 PASS**，consoleErrors 0 —— manifest 6 曲就绪、标题曲自动起播并淡入至 hold（level ≥ 0.99）、`title.mp3`/`xinglan.mp3` 真实网络拉取（`initiatorType=audio`）、进入世界交叉切到 `xinglan`、语音播放时 `ducked=true` 且关闭对话后恢复、暂停保持区域曲、回标题切回 `title`。首跑 8/11 暴露真实缺陷：`music.update(dt)` 只在 `stepPlaying()` 内调用，标题页/暂停时淡入淡出不推进 → 标题曲 level 恒 0（静音）且回标题不切曲 → 已移到 `frame()` 全模式推进；重跑中一次 10/11 为采样时序（`audio.play()` 异步，700 ms 时 `state` 仍 `idle`）→ 脚本等待 `playing/blocked` 后再断言，修正后连续两次 11/11。
- 回归：`node scripts/phase16-e2e.mjs` **32/32 PASS**（新 Kokoro 语音 manifest 131 条、语音起播/跳过/不叠音、四轨音量、战斗 FX/过场全部通过）；`node scripts/phase14-e2e.mjs` **26/26 PASS**（v1.10.0 版本字面量、结局 overlay 与后续探索）。**本版未重跑** 17 套全量历史回归与有头性能脚本（v1.10.0 不宣称新 FPS 基线，KI-48/KI-41 见 `KNOWN_ISSUES.md`）。
- 线上探针（`scripts/pages-v110-live-probe.mjs`）：本地预览干跑 `passed=true`（16/16 项，旧版脚本）。经代理对线上 GitHub Pages 正式运行 → **`passed=true`，19/19 项，failed=[]**，`startedAt 2027-01-01T06:02:16Z`，证据 `docs/evidence/v110-pages-live.json` + 2 张 png：HTTP 200、无 console/page/failed 请求、bundle 含 `v1.10.0 正式结局`、标题曲自动起播并淡入到 hold（`level=1, state=playing, errors=0`）、进入世界后 `active=xinglan, switches=2`、语音 manifest 131 条且 `backend=kokoro-82m-v1.1-zh`、4 条语音抽样 200/`audio/mp3`/ID3/字节一致、配乐 manifest 6 曲 + 6 个 MP3 全 200/`audio/mp3`/ID3/字节一致且合计 2,884,381 B ≤ 3.2 MB、岑岚语音 `playing` 时配乐 `ducked=true`、X 跳过（`idle/currentKey=null`、对话不推进）、关闭对话恢复配乐、刷新继续 `schema=6` 且区域曲恢复、`graybox.html` 404。线上探针须经本机代理：`PROBE_PROXY=http://127.0.0.1:10808`（浏览器与资源检查同走代理）。CI/Deploy 运行号见报告 §A。
- 未验证：KI-54 语音与配乐听感无人工听校/复听；KI-55 整曲淡出淡入循环非无缝、配乐风格贴合度未经人审；KI-56 无手势时标题曲自动播放被拦截的 `blocked → retry()` 在 Safari/iOS 实机未测；KI-42 真人复验与完整通关；KI-43 Safari/真实移动/低端/触屏。

---

## Phase 16 — 战斗表现与角色声音沉浸升级 / v1.9.0（2026-12-31）

- 证据来源：本地真实执行（Windows 11 / PowerShell 7；本地 Vitest；无头 Edge 自动化 E2E；有头 Edge 1600×900 性能采样；`vite preview` 4173 服务 dist；历史回归 17 套件）+ GitHub Actions / Pages 线上探针（发布后回填，见 `PHASE_16_FINAL_REPORT.md` §A）。**全部为自动化验证：非真人试玩；非 Safari；非真实移动设备；非低端硬件；语音无人工听校。** KI-42 保持 `WAITING_FOR_USER_PLAYTEST`。
- 本地最终 CI：ESLint 0、`tsc --noEmit` 0、Vitest **41 文件 / 434 项全部通过**（新增 `tests/phase16.test.ts` **31 项**：战斗表现/特效池/镜头冲量 29 项 + KI-50 修复新增 2 项）、Vite build 成功（`main-I8o5aWGl.js` 566.77 kB / gzip 194.35；`three-vendor-Cl66O5D3.js` 618.10 / 151.83；`main-CKax1HrJ.css` 56.59 / 12.73；`gltf-loader-DDq2jOy-.js` 43.85 / 12.75；`dist` 13.51 MB，含 `audio/voice` 131 个 MP3 共 4,936,608 B / 822.8 s）。
- Phase 16 专项 E2E（`node scripts/phase16-e2e.mjs`，`docs/evidence/phase16-e2e.json` + 5 张 `phase16-e2e-*.png`、5 张 `phase16-pause-*.png`、2 张 `phase16-title-*.png`）：**32/32 PASS**，consoleErrors=0——640×400 标题页底部文字不与画质卡重叠、800×500 同样通过；暂停+音量面板 5 分辨率布局；语音 manifest 131 行非阻塞加载、语音 DOM 就位；四轨音量写独立 localStorage 并跨刷新持久化（不动 SAVE_VERSION 6）；岑岚对话真实起播（`playing` 或优雅降级）；跳过按钮仅播放时出现、X 跳过不推进台词；快速连按 E 不叠音；关闭对话停音；主音量 0 → `muted` 文字仍可读；主音量恢复后各 bus 增益保持；高画质命中 burst+ring+slash 有界池、镜头冲量帧、hit-stop <90 ms；低画质去 ring/slash、镜头 kick 0、hit-stop 更短；boss-mire 登场语音+字幕；boss-mire/boss-gate 真实攻击击败→奖励先结算→专属死亡演出+字幕+死亡语音→≤2.2 s 自动结束→可移动→E 可跳过→刷新不重播不复活；普通敌人死亡 FX；无原生 dialog。
- 有头性能（`node scripts/phase16-perf.mjs`，`docs/evidence/phase16-perf.json` + 3 张 png）：**10/10 PASS**——`xinglan 209.8 FPS / combatHigh 194.2 / combatLow 165.1 / dialogueVoice 205.2 / bossCombat 141.4 / bossCinematic 183.6 / title 74.3`；粒子峰值 64/240、`droppedFxTotal 0`、`maxLiveFx 5`、`maxAliveParticles 64`、`hitStopPeak ≤ 0.03`；战后 `aliveParticles/aliveRings/aliveSlashes/pending/liveFx` 全 0；`geo 599→620`、`tex 75→77`、`jsHeap 42.73 MB`；`vramMb`/`gpuFrameMs` 采集 `null`（不可得，未伪造）。低画质 FPS 低于高画质为单次采样波动，未作性能结论（详见 `PHASE_16_PERFORMANCE_REPORT.md`）。
- 全量历史回归（`node scripts/phase16-history-regression.mjs`，`docs/evidence/phase16-history-regression.json`，`ranAt=2026-12-31T01:40:43Z`，套件合计 915.2 s）：**17/17 套件通过**——phase16-e2e **32/32**、phase15-e2e **35/35**、phase14-e2e **26/26**、phase13-full-run **61/61**、phase13-special-e2e **26/26**、first-hour-audit-phase12 exit 0、browser-compat-phase12 exit 0、first-screen-phase12 exit 0、phase11-e2e exit 0、ki46-phase11d exit 0、phase10-e2e exit 0、browser-phase09-e2e exit 0、browser-phase08-e2e exit 0、browser-phase07a exit 0、browser-phase07b exit 0（14/14）、browser-phase07d exit 0、browser-phase06-regression **173/173**。
- 回归真实记录的迭代修复：① 首轮 16/17，`phase13-full-run` 30/31 失败于 Boss 击杀后 NPC 对话超时 → 根因定位（过场冻结期间击杀刀后摇被冻结 + 缓冲的下一刀 `pendingLight` 保留到过场后首帧自动挥出 + `hitStopRemaining` 未消费，导致过场后 0.4–1.0 s E 被 `interactionRules` 判 busy）→ KI-50：`playerCombat.cancelAction()` + `app.ts` 过场始末调用并清零 hitStop + 过场时长按画质（2.2/1.6/0.9 s）+ 2 项单测 → 单跑 61/61，最终全量 61/61；② `scripts/pages-phase16-live-probe.mjs`、`scripts/phase16-perf.mjs` 的 `/* global */` 注释导致 eslint 4 错 → 修正后 0 错；③ 历史脚本适配仅 3 处 11 行（`phase13-full-run`/`phase13-special-e2e` 击杀 Boss 后等待演出结束、`phase14-e2e` 版本字面量 v1.9.0），`phase13-common.mjs` 无改动，无测试被删除。
- 未验证：KI-42 真人复验战斗手感与语音听感、真人完整通关；KI-51 `edge-tts` 商用/再分发授权边界（零费用，运行时不调用外部 TTS）；KI-52 语音覆盖缺口（动态插值台词、多说话者 Phase04C 台词、制作/交付/赠礼拼接对白、见闻录与结局旁白）；KI-53 `hitsLanded` 恒 0（QA 指标缺陷）；KI-54 语音无人工听校；KI-43 Safari/真实移动/低端/触屏。

---

## Phase 15 — 全面修复与代码质量审计 / v1.8.0（2026-12-30）

- 证据来源：本地真实执行（Windows 11 / PowerShell；本地 Vitest；无头 Edge 自动化 E2E；`vite preview` 4173；历史回归 15 套件）+ GitHub Actions / Pages 线上探针（发布后回填，见 `PHASE_15_FINAL_REPORT.md` §A）。**非真人试玩；非 Safari；非真实移动设备；非低端硬件；未重建有头性能基线。**
- 本地最终 CI（`npm run ci`，bump 1.8.0 后）：ESLint 0、`tsc --noEmit` 0、Vitest **40 文件 / 403 项**（含新增 `tests/phase15.test.ts` 14 项）、Vite build 成功（main 550.45 kB / gzip 190.14；three-vendor 632.93 / 156.63；gltf-loader 44.90 / 13.16；CSS 52.57 / 12.08）。
- Phase 15 专项 E2E（`node scripts/phase15-e2e.mjs`，证据 `docs/evidence/phase15-e2e.json` + 10 张 `phase15-{title,hud}-*.png`）：**35/35 PASS**，consoleErrors=0；覆盖 5 分辨率（640×400、800×500、1024×768、1280×720、1920×1080）标题/HUD 布局与可点击性；开局目标卡与追踪条一致、罗盘方向文字、NPC 名牌；采集专项教学提示优先/按住 W 按 E 进通道/单次 E 成功/后提示清除/采尽置灰再生提示/背包计数即时刷新；对话序号徽章、真实鼠标在武装窗口内点击被忽略、Digit1 选择、对话 Esc 关闭、对话后 Esc 可暂停、暂停→继续保持 playing 且焦点离开隐藏按钮、继续后 WASD 与时钟正常；走动 1.2 s 后立即刷新读档距离/时钟不回退、`SAVE_VERSION` 6；重开确认框（默认聚焦取消、Esc 取消保留存档、确认进入序章，原生 dialog 0 次）。
- 全量历史回归（`node scripts/phase15-history-regression.mjs`，`docs/evidence/phase15-history-regression.json` + `.log`）：**15/15 套件通过**（约 11 分钟）——phase14-e2e **26/26**、phase13-full-run **61/61**、phase13-special-e2e **26/26**、first-hour-audit-phase12 通过（无 error）、browser-compat-phase12 通过、first-screen-phase12 3 次冷启 errors=0（titleInteractive 1.58–1.90 s）、phase11-e2e 通过、ki46-phase11d 通过（首入 max ≤ 20.8 ms、>50 ms 0 次、LongTask 0）、phase10-e2e 通过、browser-phase09-e2e 通过、browser-phase08-e2e exit 0、browser-phase07a-e2e exit 0、browser-phase07b-e2e exit 0（passedCount 14）、browser-phase07d-e2e exit 0、browser-phase06-regression **173/173**。
- 回归真实记录的迭代修复：① 选项武装延迟初版误伤编程式 `.click()`（历史脚本点击被吞）→ 仅拦截 `isTrusted` 真实点击（`phase15-e2e` A2 改用真实鼠标）→ phase13/special/phase12 恢复通过；② 初版开局目标统一范围过宽使旧信标流程 HUD 目标被替代、`pagehide` 同步落盘覆盖“页面存活期外部注入原始旧档”场景 → 仅在尚无信标进度时用 tracker 目标 + `saveSync` 外部写入保护 → `browser-phase06-regression` 由 150/159 恢复到 **173/173**；③ `phase13-full-run` 精英“telegraphed a windup”检查对采样时序敏感（4 次运行 2 次 60/61、2 次 61/61，缺项分别为 elite-reed / elite-grove；同类前摇在 `phase13-special-e2e` 26/26 通过）→ 未改历史脚本，如实记录为 KI-49。
- 未验证：KI-42 真人复验与真人完整通关（`WAITING_FOR_USER_PLAYTEST`，本轮修复体感未经真人确认）；KI-43 Safari/真实移动/低端/触屏；KI-48 未重建 v1.8.0 有头性能基线（FPS 仍引用 v1.7.0 §0-I）；KI-47 矮屏观感；120 s 长跑与 detached DOM 专项未重跑。

---

## Phase 14 — 三域体验深化与终局打磨 / v1.7.0（2026-12-30）

- 证据来源：本地真实执行（Windows 11 / PowerShell；Node 实测；无头 Edge 自动化 E2E；有头 Edge 1920×1080 性能；Playwright + `vite preview` 4173）+ GitHub Actions / Pages 线上探针（发布后）。**非真人试玩；非 Safari；非真实移动设备；非低端硬件。**
- 本地最终 CI（`npm run ci`，bump 1.7.0 后）：ESLint 0、`tsc --noEmit` 0、Vitest **39 文件 / 389 项**（含 `tests/phase14.test.ts` 9 项）、Vite build 成功（仅 chunk 体积告警）。
- Phase 14 专项 E2E（`node scripts/phase14-e2e.mjs`，证据 `docs/evidence/phase14-e2e.json` + 3 张截图）：**26/26 PASS**，全程 console/page error 0；覆盖 `main-06` 起点 guidance/小地图/HUD“最近目标”距离、进湿地后目标切换渡口旧记录、岑岚 main-05 对话进度提示、真实击杀 `elite-grove` 进 main-06 并弹“第二幕 · 沉星渡湿地”toast、真实 F 闪避 `dodgeCount` 增加、`boss-gate` 首次警觉 intro banner、真实攻击至二阶段捕获“无相/十字”phase banner、击杀 defeat banner 并进 main-15、真实致死进 dead 与 1.9s 后重生且保留 main-15、结局 overlay 的 chapter“终章 · 长夜有灯”/v1.7.0/continueHint/ending-enter/dawn/15-15/endingCount=1、Continue 关闭后仍 dawn/HUD 天明/不重复发奖、再次触门不重开、保存刷新后 post-game dawn 恢复。
- Phase 14 性能（`node scripts/phase14-perf.mjs`，`docs/evidence/phase14-perf.json` + 4 张截图）：**10/10 PASS**；有头 Edge 1920×1080 DPR1、RTX 5060 Laptop、ANGLE/D3D11；7 场景 FPS：title 80.5（p99 929.2ms 含首载抖动、max 1000ms、4 帧 >16.67ms）、xinglan 222、wetlandExplore 198.5、wetlandCombat 170（7 帧 >16.67ms、p99 16.7ms）、frostveilExplore 237、frostveilCombat 234.5、ending 223.1；`titleReadyMs=1650`、`firstEnterMs=1899`、`wetlandEnterMs=926`、`frostveilActiveMs=52`、`frostveilReadyMs=392`；geo 596→峰值 666→ending 597、tex 76→峰值 79→78；`gpuFrameMs=null`、`vramMb=null`（平台不可得，不估算）；errors 0；`wetlandCombat` 实打 `boss-mire` 到 phase2、`frostveilCombat` 实打 `boss-frost` 到 phase2、ending credits 含 v1.7.0。
- 全量回归（当前代码）：Phase 13 全流程 **61/61**、special **26/26**；Phase 12 首小时 **18/18**、兼容 **20/20**（Edge 159.0.4402.78）、首屏 3 次冷启 errors=0（titleInteractive ~1.50–1.53s，prewarm done ~2.7–3.0s）；Phase 11 **28/28**、Phase 10 **12/12**、整合 **7/7**、Phase 09 **30/30**、Phase 08 **16/16** + fallback PASS（blockedRequests=2，程序化 fallback）、Phase 07-A **21/21**、07-B **14/14**、07-D **9/9**、Phase 06 **173/173**。
- 线上探针（`scripts/pages-phase14-live-probe.mjs`，`docs/evidence/phase14-pages-live.json` + 2 张截图）：**15/15 PASS**（`passed=true`，2026-12-30T11:44:52Z，https://ghjxyc.github.io/Project-Everworld/ HTTP 200、graybox 404、8 GLB 全 200、无 console/page/failed error；schema v6、新档主线默认空、`main-06` guidance 目标 `wetland-entry` (0,68) 且小地图 `main-quest`、HUD 含“最近目标：南坡缺口 · 沉星渡渡口 · 约 18 m”、真实点击岑岚“星岚的异象”进入 `main-05`、`elite-grove` 生成、刷新恢复 `main-05`、boss banner DOM 与结局 `#ending-chapter`/`#ending-continue-hint` 存在）。
- 未验证：KI-42 真人完整通关（`WAITING_FOR_USER_PLAYTEST`，0 条反馈）；各 Boss 真人难度评分；Safari/真实移动/真实低端；触屏未实现；GPU 帧时间/显存不可得。

---

## Phase 12-D — 首小时体验定型、兼容性补测与体验优化 / v1.5.0（2026-12-30）

- 证据来源：本地真实执行（Windows 11 / Node 22.23.2；无头 Edge 1280×720；Playwright Firefox 162.0.1、Chrome for Testing 161.0.8219.4；有头 Edge 1920×1080）+ 发布后 GitHub Actions / Pages 线上探针。**非真人试玩；非 Safari；非真实移动设备；非低端硬件。**
- 本地最终 CI（`npm run ci`，bump 1.5.0 后）：ESLint 0、tsc 0、Vitest **36 文件 / 366 项**（含新增 `tests/phase12.test.ts` 9 项）、Vite build 成功（main 487.41 kB / gzip 168.60；three-vendor 632.93 / 156.63；gltf-loader 44.90 / 13.16；CSS 43.44 / 10.09）。
- 首小时自动化审查（`scripts/first-hour-audit-phase12.mjs`，`docs/evidence/phase12-first-hour-audit.json` + 3 张截图）：**18/18 PASS**；序章 Space/Enter 推进与跳过、新档 guidance/小地图 keeper、真实 E 接取 ember Toast、采集 herb→wood→工坊制作→交付→下一步高地、接取 highland 后星风营地、湿地回退非 main-quest 且 guidance 隐藏、0 console/page error。
- 兼容性补测（`scripts/browser-compat-phase12.mjs`，各 20 项）：Edge / Chrome for Testing / Playwright Firefox 无头均 **20/20 PASS**；移动视口模拟（390×844、DPR2、isMobile+hasTouch，键鼠驱动）**20/20**，推荐并采用 `low`；Firefox 无头 8.8 fps 仅软件渲染 sanity，不作性能结论；**无触屏控制，真实移动端不可正常游玩**；Safari/真实移动/真实低端 `NOT_TESTED`。
- KI-44 首屏统一规范 v1（`scripts/first-screen-phase12.mjs`，`phase12d-first-screen.json`，3 次冷启动中位概算）：HTML 11.8 / JS load 109.1 / boot→uiInit 1.0 / Three 836.4 / scene 1164.6 / firstRender 4896.9 / titleInteractive 2092.2 / prewarm 4431.6 / GLB settled 11178.9 / playingFirstRaf 12134.2 ms；与 Phase 11 口径不同不直接比较。
- KI-46 复测（`phase12d-ki46.json`）：3 次冷缓存首入 max **58.3 / 21.1 / 20.9 ms**、>50 ms 1/0/0、>100 ms 0/0/0、LongTask 0、预热后 53.9/18.6/16.3 ms；较 Phase 11 137.3 ms 改善，残余观察。
- KI-41 长跑（`EVERWORLD_SOAK_MS=120000 node scripts/soak-phase11d.mjs`，`phase12d-soak.json`）：120.7 s / 82 轮 / 19,353 帧 / avg 160.3 FPS / p95 12.5 / max 529.1 ms / >100 ms 3 帧；Heap 29.86→31.52 MB；Renderer geo 383→432（平台期）tex 70→72 programs 46→48；scene live 差集 0；Frostveil scope 每轮卸载 0；errors []；detached DOM 未测。
- 全量性能（`scripts/perf-phase11d.mjs`，`phase12d-perf.json`）：16 场景有头 1080p avg FPS **77.8–235.5**、p95 ≤21.8 ms；`archiveCaseHigh` 单帧 175 ms 未归因；画质切换同步 7.2–9.9 ms、切换后最大帧 ≤12.7 ms、>100 ms 帧 0；console/page errors 0；GPU 帧时间/显存 `null`。
- 全量回归（全部重跑，`docs/evidence/phase12d-reg-*.json`）：Phase 11 **28/28**、Phase 10 **12/12**、整合 **7/7**、Phase 09 **30/30**、Phase 08 **16/16**、Phase 08-C fallback PASS、Phase 07-D **9/9**、Phase 06 **173/173**。
- 线上探针（`scripts/pages-phase12-live-probe.mjs`，`docs/evidence/phase12-pages-live.json` + 3 张截图）：**17/17 PASS**（`passed=true`，2026-12-30T08:37:07.604Z，https://ghjxyc.github.io/Project-Everworld/ HTTP 200、graybox 404、8 GLB 全 200、无错误；标题/schema v6/画质选择器/设备画像 high/预热 done 3136.1 ms/序章 Space+Enter/新档 guidance/接取 Toast/采草→沉木→工坊制作指引/刷新恢复 ember craft 在线验证）。
- 未验证：KI-42 真人试玩（`WAITING_FOR_USER_PLAYTEST`）；Safari/真实移动/真实低端；触屏操作未实现；GPU 指标不可得。

---

## Phase 11-D — 体验校准、兼容性扩展与留存闭环 / v1.4.0（2026-12-30）

- 证据来源：本地实际执行（Windows 11 / Node 22.23.2；无头 Edge 1280×720/1440×900；有头 Edge 1920×1080；i9-13900HX + RTX 5060 Laptop 8GB + 16GB RAM）+ 发布后 GitHub Actions / Pages 线上探针。**非真人试玩；非低端硬件；非 Firefox/Safari/移动端。**
- 本地 CI（`npm run ci`）：ESLint 0 error / 0 warning、`tsc --noEmit` 0、Vitest **35 文件 / 357 项全过**（含 `tests/phase11.test.ts` 28 项）、Vite build 成功（v1.4.0；main 483.73 kB / gzip 167.40；three-vendor 632.93 / 156.63；gltf-loader 44.90 / 13.16；CSS 43.27 / 10.06）。
- Phase 11 专项 E2E（`scripts/phase11-e2e.mjs`，`docs/evidence/phase11-e2e.json` + 4 张截图）：**28/28 PASS**，console/page errors 0；覆盖设备推荐/手动偏好、教程提示/Enter 收起/暂停关闭、见闻录 24 条 6 类/无剧透/未读、3 委托接取/交付/幂等/满包拒绝/持久化、旧任务保留、刷新恢复。
- 回归（最终代码）：`phase10-e2e` **12/12**、`integration-phase10d` **7/7**、`browser-phase09-e2e` **30/30**、`browser-phase08-e2e` **16/16**、`browser-phase08c-fallback` PASS、`browser-phase07d-e2e` **9/9**、`browser-phase06-regression` **173/173**；证据 `docs/evidence/phase11d-reg-*.json`。整合测试 Toast 可见上限断言 1→3（保留旧测试 Toast 清零/队列 0 断言，适配 Phase 11 合法新 Toast），重跑 7/7。
- KI-46（`scripts/ki46-phase11d.mjs`，3 次 fresh context 有头 1080p）：修复前 `phase11d-ki46-before.json` 首入 max 3641.5/158.3/166.6 ms、LongTask 2/1/1、programs +25~30；修复（敌方点光解耦至常驻零强度灯 + 标题空闲预热）后 `phase11d-ki46.json` 首入 max **137.3/20.8/16.8 ms**、LongTask **0/0/0**、programs **53→53**、+1 geo/+1 tex，预热后二次进入 13.7/14.1/17.5 ms。
- 有头 1080p 性能（`scripts/perf-phase11d.mjs`，`docs/evidence/phase11d-perf.json` + 16 张 `phase11d-perf-*.png`）：16 场景 avg FPS 179.2–239.0、p95 ≤12.5 ms、>50 ms 帧 0、最大单帧 25.1 ms；峰值 706 calls / 723,018 tris；画质切换同步 2.6–5.8 ms / max 7.5–9.4 ms / 0 帧 >100 ms；区域加载 583.5→95.5→67.8 ms；首屏 titleReady 1428 ms / firstFrame 3382.6 ms / wallToPlaying 7375 ms；console/page errors 0；GPU 帧时间/显存 `null`。
- 300 s 长跑（`scripts/soak-phase11d.mjs`，`docs/evidence/phase11d-soak.json`）：313.8 s / 190 轮 / 60,181 帧 / 191.8 FPS / p50 4.2 / p95 9.8 / p99 15.9 / max 404.2 ms / >16.67 472 / >50 43 / >100 2；Heap 30.37→31.99 MB；Renderer geo 358→416 / tex 70→72 / programs 44→48（前两轮后平台期）；场景 live 差集 0；霜垣 scope 每轮卸载 0；errors []。
- 线上探针（`scripts/pages-phase11-live-probe.mjs`，`docs/evidence/phase11-pages-live.json` + 3 张截图）：**18/18 PASS**（`passed=true`，2026-12-30T07:17:14Z，https://ghjxyc.github.io/Project-Everworld/ HTTP 200、graybox 404、8 GLB 200、无错误；版本/画质推荐/预热 done 2741.7 ms/教程/见闻录 24×6/委托接取/刷新恢复 v6 在线验证）。
- 未验证：KI-42 真人试玩（`WAITING_FOR_USER_PLAYTEST`）；KI-43 Chrome/Firefox/Safari/移动端/真实低端（`NOT_TESTED`）；触屏 `NOT_VERIFIED`；`north-road-ledger` 成功交付浏览器 E2E 未覆盖（单测覆盖）。

## Phase 10-D — 技术债治理、整合验收与 v1.3.0（2026-12-30）

- 证据来源：本地实际执行（Windows 11，Node 22.23.2；无头 Edge 1280×720；有头 Edge 1920×1080 冷启动/性能；无头 Edge 318.52 s 资源长跑）+ 发布后 GitHub Actions / Pages 线上探针。**非真人试玩**。
- 本地 CI（`npm run ci`，UI 修复后最终构建）：ESLint 0 错误 0 警告、`tsc --noEmit` 0、Vitest **34 文件 / 329 项全过**、Vite build 成功（v1.3.0；main 447.31 kB / gzip 152.61、three-vendor 632.92 / 156.63、gltf-loader 44.90、CSS 36.68）。证据 `docs/evidence/phase10d-ci-local.log`（gitignored）。
- Phase 10 专项 E2E（`scripts/phase10-e2e.mjs`，`docs/evidence/phase10-e2e.json`）：**12/12 PASS**（10-B/10-C 11 项 + 新增 10-D 手动存档确认 Toast 在 3 条 good 占满时抢占可见、优先级 3）；console/page errors 0。
- 三域整合/存档（`scripts/integration-phase10d.mjs`，`docs/evidence/phase10d-integration.json`）：**7/7 PASS**——星岚→湿地→霜垣→星岚连续切换与世界时钟一致；`cold-wind`/`salt-dust` 确定性天气与退出霜垣 `scope liveResources=0`；区域切换清除注入 Toast 且 NPC/keeper 交互与对话正常；`high/standard/low` 湿地活跃芦苇递减而 progress/quests/worldTime.day 完全一致；v6 存档“休息+采集→saveNow→reload→continue”恢复 restCount/gathered/背包总数/日期/位置；二次 reload 幂等；无 console/page error。
- 历史回归（最终构建）：`browser-phase09-e2e.mjs` **30/30**（calm-vs-salt-dust 雾断言由跨时刻绝对密度改为同帧归一化倍率：盐尘 1.302、风歇 1.050，覆盖保留且消除时间混杂）；`browser-phase08-e2e.mjs` **16/16**；`browser-phase08c-fallback.mjs` **passed=true**；`browser-phase07d-e2e.mjs` **9/9**；`browser-phase06-regression.mjs` **173/173**（发现真实问题：手动存档 Toast 被 3 条 good 挤压不可见 → `ui.ts` 显式存档优先级 3 修复；重生等待前加 2.3 s 避开长跑无头 rAF 轮询竞态，断言不变；含 v1–v6 迁移与损坏存档）。证据 `docs/evidence/phase10d-reg-*.log`；被回归重跑覆盖的 63 个历史证据文件已从 HEAD 还原（证据只增不改）。
- 资源长跑（`scripts/resources-phase10d.mjs`，`docs/evidence/phase10d-resources.json`，318.52 s / 112 检查点，`passed=true`）：强制 GC 后 Heap 33.458→33.523 MB（+0.065 MB，全程 32.5–35.3 MB）；Renderer g416/t72/p123→g432/t74/p127（+16 geo/+2 tex/+4 programs）约 30 s 达平台期后 90 轮往返不增；场景索引静止差集 0，瞬态仅 1 个在飞敌方投射物；霜垣 scope 固定 77 项、每轮卸载 liveResources=0；GLB 缓存 8 项/2,296,572 B/evictions 0；事件监听器 71→71；DOM 总节点 839→975（UI 懒创建稳定值，非 detached）；console/page errors 0。KI-41 归因为一次性 GPU 预热台阶，未逐一命名 16 几何/2 贴图，保留对象命名观察。
- 冷启动（`scripts/boot-phase10d.mjs`，有头 1920×1080 DPR1 新 profile 3 次中位，`docs/evidence/phase10d-boot.json` + `phase10d-boot-run1.json`）：最终构建 **titleShown 1749.9 ms / firstFrame 4246.2 ms**（第一组 1717.3 / 3992.2；Phase 09-B 1467.8 / 3379.7；renderer-init 387.8、world-create 583.4、首次渲染段 2378.4 ms）。未做代码级首屏优化（无可靠收益/损质量，保留原方案）；KI-44 观察。
- 有头 1080p 性能（`scripts/perf-phase10d.mjs`，`docs/evidence/phase10d-perf.json` + 16 张 `phase10d-perf-*.png`，15 阶段 17,599 帧，console/page errors 0）：全部阶段 avg FPS ≥125、p95 全部 <16.67 ms；p99 仅星岚 NPC 活跃 17.7 ms 与湿地首入 19.0 ms 略超，其余 ≤15.2 ms；>16.67 ms 合计 29 帧（0.16%），无 >100 ms 帧，全局 max 50.0 ms（听风脊单帧）；峰值 706 calls / 723,018 tris / Heap 61.98 MB；新增 10-C 场景：湿地夜间生态 high 174.3 fps/p99 12.5/0 帧超，low 172.5/13.6/0，low calls 669→579、tris 714,186→563,855；星岚 NPC 活跃 142.8 fps/677 calls/560,598 tris。画质切换 sync 4.7–6.4 ms、max 8.4–12.5 ms、0 帧 >100 ms。GPU 帧时间/显存 `null`。详见 `PHASE_10_PERFORMANCE_REPORT.md`。
- 线上探针（部署后实测，`scripts/pages-phase10-live-probe.mjs`，`docs/evidence/phase10-pages-live.json`）：见 `PHASE_10_RELEASE_CHECKLIST.md` 与 `PHASE_10_FINAL_REPORT.md`（发布后回填）。
- 未验证：真人完整试玩（KI-42，保持开放）；Chrome/Firefox/Safari/移动端/真实低端设备（KI-43，保持开放）；GPU 帧时间/显存 `null`；KI-46 湿地首入间歇停顿根因未定位。

## Phase 10-C — 世界生命感深化（v1.3.0 开发中，2026-12-30）

- 证据来源：本地实际执行（Windows 11，Node 22.23.2；无头 Edge 1280×720；有头 Edge 1280×720 high / low；非真人）。
- 静态与单元：改动文件 ESLint 0；`npx tsc --noEmit` 0 error；`npx vitest run` **34 文件 / 329 项全过**（新增 `tests/phase10c.test.ts` 3 项）；`npm run build` 成功。
- 无头 E2E（`scripts/phase10-e2e.mjs`，`docs/evidence/phase10-e2e.json` / `.log`）：**11/11 PASS**，console/page errors 0；10-B 6 项回归 + 10-C 4 项（NPC 离开重置/接近招呼、湿地夜间萤火/涟漪、霜垣盐尘风向/阵风/粒子、low 档粒子缩减）+ 无错误。
- 有头自动观察（`scripts/liveliness-phase10c.mjs`，`docs/evidence/phase10c-liveliness.json` / `.log`）：**10/10 PASS**，9 张 `phase10c-*.png`；rAF 快照（非标准性能）：星岚 190.15 fps/p95 8.4 ms、湿地夜间 199.64/p95 8.4、听风脊 cold-wind 237.24/p95 5.8（1280×720 high，高刷开发机，GPU 指标 null）。
- 未验证：真人试玩（KI-42）、Chrome/Firefox/Safari/移动端/真实低端（KI-43）；KI-46、KI-41、KI-44 在 10-D 继续处理/复核。
## Phase 09 — 三域体验验证与世界内容深化（v1.2.0 候选，2026-12-30）

- 证据来源：**本地实际执行**（Windows 11，Node 22.23.2；无头 Edge 1280×720 功能 E2E；有头 Edge 1600×900 自动体验与 1920×1080 性能采样）。GitHub Actions 与线上 Pages 结果见 `PHASE_09_FINAL_REPORT.md`。**真人试玩与真实低端设备未完成**。
- 静态与单元：`npm run lint` 0 error；`npx tsc --noEmit` 0 error；`npx vitest run` **32 文件 / 323 项全过**；`npm run build` 成功（v1.2.0；main 438.26 kB / gzip 149.06，three-vendor 632.92 kB / gzip 156.63，gltf-loader 44.90 kB，CSS 36.68 kB / gzip 8.87）。
- Phase 09 专项 E2E（`scripts/browser-phase09-e2e.mjs`，`docs/evidence/phase09-e2e.json`）：**30/30 PASS**，console/page errors 0；覆盖星岚 WASD/背包、湿地区域/HUD、风寒/盐尘/风歇、霜垣 GLB+38 交互对象、支线 A 四步+幂等、支线 B 三步+幂等、三镜拒绝提前领奖/重试循环/对齐/领奖/幂等、Phase 08 星晷回归、保存刷新恢复、工作台两个霜盐晶配方（UI 与扣料/产出入包）、霜垣卸载 `liveResources=0` 与重入计数一致、无 console/page error。
- 09-A 有头体验（`scripts/experience-phase09a.mjs`，`docs/evidence/phase09a-experience.json`）：**6/6 PASS**；`moveDist=2.683`、`yawDelta=-1.088`、`pitchDelta=-0.178`、pointerLocked true、NPC dialogueOpen true；14 张 `phase09a-headed-*.png` 由 AI 审阅定位并修复旧观星台山体遮挡/刻石遮挡/湿地 HUD 区域名（修复后重建复跑）；有头自动采样：湿地探索 391 帧 avg216.7/p50 4.2/p95 7.8/p99 14.7/over16.67=3，湿地战斗 358 帧 238.7/4.2/4.9/7.2/8.7/0，霜垣盆地 High 431 帧 239.4/4.2/4.3/5.4/7.1/0、Low 432 帧 240.1/4.2/4.3/5.0/6.2/0（**高刷开发机自动采样，非真人、非低端机**）。
- Phase 09-D 有头 1080p 最终性能（`scripts/perf-phase09d.mjs`，`docs/evidence/phase09d-perf.json`，12 阶段）：星岚 high 232.0 fps / 1 帧超 16.67 / 183 calls / 283,638 tris；湿地探索首次 129.7 fps / p50 8.3 / p95 12.6 / p99 16.7 / max 75.0 / 715 calls / 725,208 tris；湿地战斗 137.8 / 8.2 / 12.5 / 12.6 / 2 帧超 / 579 / 704,626；湿地探索预热后 142.3 / 8.2 / 12.6 / 16.7 / 9 帧超 / 660 / 713,090；霜垣盆地 high 237.3 / 4.2 / 4.4 / 5.7 / 0 / 128 / 231,776，standard 233.8 / 4.2 / 6.5 / 8.2 / 1 / 94 / 220,979，low 238.9 / 4.2 / 4.3 / 6.0 / 0 / 43 / 152,334；听风脊 cold-wind 235.8 / 4.2 / 4.3 / 5.7 / 1 / 103 / 231,492；盆地 salt-dust 234.2 / 4.2 / 4.6 / 8.3 / 0 / 155 / 240,256；盆地 calm 231.2 / 4.2 / 5.0 / 8.4 / 0 / 138 / 237,352；旧观星台 238.0 / 4.2 / 6.4 / 7.8 / 0 / 110 / 228,902；盐封旧匣 238.2 / 4.2 / 5.1 / 6.9 / 0 / 140 / 232,856；预算 933 calls / 878,000 tris 全部通过；画质切换 sync 3.5/3.2/7.0/3.1 ms、0 帧 >100 ms；区域加载首入 428.7 ms、重入 70.7/62.1 ms；GLB 缓存 8 项 / 2,296,572 B、hits 10 / misses 8 / evictions 0；GPU 帧时间/显存 `null`。
- KI-41（`scripts/memory-phase09b.mjs`，`docs/evidence/phase09b-resources.json`，无头 4 轮 182.83 s）：Heap 20.672→19.390 MB、Detached DOM 16→16、霜垣 scope live=0；Renderer 429/72→432/73→446/74→446/74（场记 601/15↔602/16 波动源自在飞敌弹）；轮次差集对象为敌人投射物共享几何 `SphereGeometry` v143 + 共享 128×128 贴图 + 每次新建且移除时 dispose 的 `SpriteMaterial`；一次 +14 geometry/+1 texture 台阶未逐一命名，KI-41 保留观察（不宣称关闭）。
- KI-44（`scripts/boot-phase09b.mjs`，`docs/evidence/phase09b-boot.json`，有头 3 次独立冷启动）：titleShown 中位 1467.8 ms、firstFrame 中位 3379.7 ms（Phase 08 3186.4，+6.1%）；增量位于 title 前 renderer-init 402.7 ms（Phase 08 热会话 15.9 ms）；首次渲染段 1951.3 ms 与 Phase 08 1974.6 ms 持平；JS 主包 148,156 B（+8.2 KB）。KI-44 明确归因、保留基线观察。
- 历史回归：`browser-phase06-regression.mjs` **173/173 PASS**（`docs/evidence/phase09d-regression.log`，工作台配方数 7→9 合法更新）；`browser-phase07d-e2e.mjs` **9/9 PASS**；`browser-phase08-e2e.mjs` **16/16 PASS**；`browser-phase08c-fallback.mjs` `passed=true`（`docs/evidence/phase08c-fallback.json`、`phase09d-legacy-*.log`）。
- 线上部署探针（部署后实测，`scripts/pages-phase09-live-probe.mjs`，`docs/evidence/phase09-pages-live.json`）：**20/20 PASS，`passed=true`**（无头 Edge 1440×900 访问 https://ghjxyc.github.io/Project-Everworld/ ，HTTP 200，8 GLB 全部 200，霜垣 GLB source=glb，`questObjects=38`/`saltSpires=72`/`windRocks=46`，天气 `cold-wind`/`salt-dust` 确定性，支线 A/B 完成，三镜与星晷闭环，9 个配方含 2 个霜盐晶配方且制作扣料正确，`saveNow→reload→continue` 恢复且 schema=6，卸载 `liveResources=0`，graybox 404，console/page errors 0）。
- 未验证：真人完整步行穿越三域（KI-42）；Chrome、Firefox、Safari、移动端（KI-43）；真实低端设备（Low 档仅软件模拟）；GPU 帧时间/显存不可得。

## Phase 08 — 霜垣盐原垂直切片与体验稳定化（v1.1.0 候选，2026-12-30）

- 证据来源：**本地实际执行**（Windows 11，Node 22.23.2；无头 Edge 1280×720 功能 E2E；有头 Edge 1920×1080 自动性能采样）。GitHub Actions 与线上 Pages 结果见 `PHASE_08_FINAL_REPORT.md`。真人视觉试玩未完成。
- `npm run lint`：通过（0 error）；`npm run typecheck`：通过；`npm test`（Vitest）：**31 个文件 / 307 项全部通过**（新增 `tests/phase08.test.ts`；`tests/inventory.test.ts`、`tests/save.test.ts`、`tests/wetland.test.ts` 按 Phase 08 合法变更更新期望）；`npm run build`：成功（v1.1.0）。
- Phase 08 E2E（`node scripts/browser-phase08-e2e.mjs`，`docs/evidence/phase08-e2e.json`）：**16/16 PASS**，`consoleErrors=[]`、`pageErrors=[]`。覆盖：开局前画质选择与持久化、刷新不创建进度、三档植被实例递减、low 阴影 pass 关闭、霜垣 GLB 流式加载、三线索→观星台闭环、奖励幂等、相机淡出状态、霜盐晶采集、保存/刷新恢复线索/位置/星环/镜片、离开区域 `liveResources=0`、再次进入计数一致、运行时切换无长同步卡顿。
- GLB fallback E2E（`node scripts/browser-phase08c-fallback.mjs`，`docs/evidence/phase08c-fallback.json`）：阻断两个 `frostveil-*.glb` 后 `saltSpireSource='procedural'`、`observatorySource='procedural'`、72 盐晶/46 风蚀岩、`pageErrors=[]`。
- 回归：Phase 07-D E2E **9/9**（副本 `docs/evidence/phase08d-legacy-phase07d-e2e.json`）；Phase 06 基线回归 **173/173**（副本 `docs/evidence/phase08d-legacy-phase06-regression.json`，已更新版本号 `phase08-visual` 与资源节点 10→12 两个合法期望）。
- 300 s 长跑（`node scripts/memory-phase08a.mjs`，`docs/evidence/phase08a-longrun.json`）：301.99 s；Heap 32.524→35.068 MB（三轮 +2.544 MB；第 2/3 轮 +0.227/−0.116）；Renderer geometries 429→446（+17，Phase 07 +104）、textures 72→74（+2，Phase 07 +121）、programs 98→128；Detached 16→16、监听 71→71；霜垣 `cycleScopeLive=[0,0,0]`；残余 +8 geometries/+1 texture 未完全归因（KI-41）。
- 有头 1080p 性能（`node scripts/perf-phase08d.mjs`，`docs/evidence/phase08d-perf.json`）：霜垣盆地 high 237.2 fps / p50 4.2 / p95 6.2 / p99 7.1 / 0 帧超 16.67 ms / 87 calls / 230,094 tris；standard 239.2 fps / 4.2 / 4.3 / 4.8 / 0 / 87 / 221,949；low 239.3 fps / 4.2 / 4.3 / 4.7 / 0 / 44 / 153,456；旧观星台 high 68 calls / 226,450；听风脊 high 76 calls / 228,842；原湿地战斗 high 75.4 fps / p50 4.2 / p95 12.5 / p99 20.7 / 8 帧超 16.67 ms / 594 calls / 704,686 tris（预算 933 / 878,000 内）。画质切换 sync 5.7/4.0/6.9/3.9 ms，切换后 1.1 s 最大帧间隔 16.7/16.8/12.4/16.7 ms，0 帧 >100 ms；首屏 apiReady 1252 ms / titleReady 1263 ms / firstFrame 3186.4 ms。GPU 帧时间/显存 `null`。
- 未验证：真人视觉/操作全流程；Chrome/Firefox（本机未安装）；Safari/移动端；真实低端硬件；线上部署（见 FINAL 报告）。

## Phase 07-D — 技术债清理、完整回归与 v1.0.0 候选（2026-12-30）

- 分支 `phase/07-d-quality-release`（基于 develop `79dfffa`）。本机实际执行：
  - `npm run ci`（ESLint + tsc + Vitest + Vite build）：**PASS**；**30 个测试文件 / 296 项**；ESLint 0 错误 0 警告；构建 v1.0.0（three-vendor 632.92 kB、主入口 389.80 / gzip 132.47、gltf-loader 44.90 / gzip 13.16、CSS 35.82 / gzip 8.69）；`dist/graybox.html` 不存在。
  - `node scripts/browser-phase07a-e2e.mjs`：**21/21 PASS**（2 条 console error 为主动 abort GLB 的预期 fallback 测试，无 pageErrors）。
  - `node scripts/browser-phase07b-e2e.mjs`：**14/14 PASS**，consoleErrors 0；`node scripts/browser-phase07d-e2e.mjs`：**9/9 PASS**，consoleErrors 0。
  - `node scripts/graybox-phase07c.mjs`（dev server，有头 Edge 1920×1080）：**10/10 PASS**，localStorage/sessionStorage 0，无 console/page error。
  - `node scripts/browser-phase06-regression.mjs`：**173/173 PASS**，consoleErrors 0；覆盖 Phase 02→06 基线（启动/两片地图/移动相机/战斗/背包/装备/采集/制作/生活模拟/任务/昼夜/星门/环境叙事/宝箱/存档及 v1–v6 迁移/损坏/刷新恢复）；跑后已还原历史 `phase06-reg-*` 证据文件。
  - `node scripts/perf-phase07d.mjs`（本地有头 Edge 1920×1080 DPR1，RTX 5060 Laptop）：**passed=true**；idleHigh 708 calls / 548,356 tris；wetlandCombatHigh **616 / 689,602**（预算 933 / 878,000，10% 目标 ≤790,200 通过）；standard 652 / 696,692；low（软件档）545 / 635,049 且 2 帧 1000 ms 停顿；npcGatheringHigh 375 / 300,860；assetSwitch max 933.3 ms；首屏 titleShown 1220.7 / firstFrame 2867.7 ms；GPU 帧时间/显存 `null`。证据 `docs/evidence/phase07d-perf.json` + 7 张截图。
  - `node scripts/memory-phase07d.mjs`（EVERWORLD_LONGRUN_SEC=300 正式、40 s 冒烟）：无头 Edge 1280×720 + CDP，实际 **300.99 s**；Heap 前半 24.253→后半 33.820 MB（+9.567），GC 后 Snapshot self size 31.964→33.391 MB（+1.427），Detached 16→16，listeners 69→69，Renderer geometries 435→539 / textures 73→194，GLB 缓存 6/6 不变，console/page errors 0；证据 `docs/evidence/phase07d-longrun.json`。
  - GitHub Actions / Pages 线上探针：见 `PHASE_07_FINAL_REPORT.md` 发布记录（未实际确认前不宣称通过）。
- 未覆盖/边界：无头 E2E 非真人试玩；性能仅单机有头 1080p；low/standard 为软件限制模拟；长跑对象级快照归因未验证；植被密度/LOD 档位尚未接入；运行时切换 low 档有重编译停顿。

## Phase 06-D — 系统整合、验收与 v0.9.0 发布（2026-12-30）

- 分支 `phase/06-d-integration`（基于 develop `9faeea3`）。本机实际执行：
  - `npm run ci`（ESLint + `tsc --noEmit` + Vitest + Vite build）：**PASS**；26 个测试文件 / 276 项；ESLint 0 错误 0 警告；构建 v0.9.0（three-vendor 632.92 kB / gz 154.84；index 365.22 / gz 123.41；gltf-loader 44.90 / gz 13.03；CSS 35.82 / gz 8.55）。日志 `docs/evidence/phase06-ci.log`。
  - `node scripts/browser-phase06-regression.mjs`（`npm run regression`）：**173/173 PASS**，`consoleErrors=[]`，覆盖启动/两片地图/移动相机/战斗/背包/装备/强化/采集/制作/休憩/成长熟练度/NPC 日常/对话/任务/昼夜/信标/星门/环境叙事/日常委托/宝箱/存档/读档/v1–v6 迁移/损坏存档/刷新恢复/新资产缺失读档。证据 `docs/evidence/phase06-regression.json`、`docs/evidence/phase06-reg-*.png`（53 张）、日志 `docs/evidence/phase06-regression-run.log`。
  - `node scripts/perf-phase06.mjs after`（有头 Edge 1920×1080 DPR1，13 阶段 + 185 s 长跑）：**`passed=true / budgetPassed=true`**，`consoleErrors=[]`；`wetlandCombat` **654 calls / 699,028 tris**（预算 933 / 878,000，余量 178,972；10% 目标 ≤790,200 通过，富余 91,172），p50 4.2 / p95 8.4 / p99 12.5 ms，2/1162 帧 >16.67 ms；`idleOverview` 735 / 542,764；`npcGathering` 364 / 295,304；`longRun` 662 / 700,768（p50 4.2 / p95 8.3 / p99 8.4 ms，0/42,767 帧 >16.67 ms）；长跑 Heap 51.90→39.98 MB（上半均值 44.92 → 下半均值 49.21，+4.30 MB，41 次疑似 GC 回落，不宣称零泄漏）；首屏 `titleShownMs 1367.4 / firstFrameMs 2925.9`；`assetPipelineStats` 5 预取 / 5 命中 / 1,616,888 B；`assetState` 5 GLB 全加载；GPU 帧时间/显存 `null`（无扩展）。证据 `docs/evidence/phase06-perf-after.json`、`phase06-perf-final-run.log`、13 张 `phase06-perf-after-*.png`。
  - `node scripts/browser-phase06d-visual.mjs`：`passed=true`，`consoleErrors=[]`；侧移+拖拽补拍 `phase06-visual-keeper.png`（岑岚与旅者/环境同框）与 `phase06-visual-mire.png`（湿地游荡者追击清晰可见，activeClip chase），证据 `phase06-visual.json`。
  - `node scripts/pages-phase06-live-probe.mjs`（`npm run pages:probe`，线上实际探针）：Deploy Pages #13 成功后执行，**16/16 PASS**，`passed=true`，`consoleErrors=[]`、`failedRequests=[]`；线上版本 `phase06-visual`、schema 6、5 个 GLB HTTP 200、旅者/环境/岑岚/游荡者 4 实例全部 loaded/glb、键盘移动有效、湿地已访问。证据 `docs/evidence/phase06-pages-live.json`、`phase06-pages-live-run.log` 与 4 张 `phase06-pages-live-*.png`；CI #52（develop）/ CI #53（main）/ Deploy Pages #13 均 success（详见 `PHASE_06_FINAL_REPORT.md` §9）。
- 未覆盖/边界：无头 Playwright 非真人试玩；性能仅代表本机有头 RTX 5060 Laptop / Edge 159 / 1080p，不外推；GPU 帧时间与显存 `null`；300 s CDP Heap Snapshot 本阶段未重跑（历史 Phase 05 证据）；视觉结论基于抽查截图；线上探针结果需以实际部署后记录为准。

## Phase 06-C — 敌人真实 3D 资产试点（湿地游荡者，2026-12-30）

- 分支 `phase/06-c-enemy-assets`。本机实际执行：
  - `npm run ci`（lint + tsc + Vitest + Vite build）：**PASS**；26 个测试文件 / 276 项（新增 `tests/phase06c.test.ts` 4 项；`phase05b.test.ts` 适配 5 GLB 清单与 mire 2,320 tris）。日志 `docs/evidence/phase06-ci.log`。
  - `node scripts/browser-phase06c-e2e.mjs`：**PASS 15/15**，`consoleErrors=0`，`fatal=null`。验证：`mire-marauder.glb` loaded / mode glb / 8 clips `Idle,Walk,Chase,Alert,Attack,Hit,Stagger,Death` / missingClips [] / 2,320 tris；4 个实例（mire-1..4）全部 glb；真实战斗按键 J 使 mire-1 HP 54→6、玩家被敌方近战击中 120→110，采集到状态动画映射 `alert/chase/attack/hit/stagger`；`setEnemyAssetMode('procedural')` → procedural、`auto` → glb；拦截 `**/mire-marauder.glb` 时 fallback/procedural，仍可被 J 击中（HP 54→22）且无页面错误。证据 `docs/evidence/phase06c-e2e.json`、4 张截图（`phase06c-mire-{portrait,approach,combat,fallback}.png`）。
- 未覆盖/边界：无头 Playwright 非真人试玩；Attack 动画命中帧与逻辑命中时刻由同一 `windupTime/recoverTime` 进度驱动（单元测试路由 + E2E 实测掉血/玩家受伤），未做逐帧动作捕捉级对齐；多敌人性能与 06-D 性能验收一起复测。

## Phase 06-B — NPC 真实 3D 资产试点（岑岚，2026-12-30）

- 分支 `phase/06-b-npc-assets`。本机实际执行：
  - `npm run ci`（lint + tsc + Vitest + Vite build）：**PASS**；25 个测试文件 / 272 项（新增 `tests/phase06b.test.ts` 3 项，`phase05b.test.ts` 适配 4 GLB 清单与 keeper 2,788 tris）。日志 `docs/evidence/phase06-ci.log`。
  - `node scripts/browser-phase06b-e2e.mjs`：**PASS 12/12**，`consoleErrors=0`，`fatal=null`。验证：`npc-keeper.glb` loaded / mode glb / 5 clips（Idle,Walk,Talk,Turn,Rest）/ missingClips [] / 2,788 tris；传送到岑岚附近可交互、按 E 打开 `#dialogue-screen` 且 activeClip 切到 `talk`；`setNpcAssetMode('procedural')` → procedural、`auto` → glb；拦截 `**/npc-keeper.glb`（route.abort）→ status fallback / mode procedural，仍可对话且无页面错误。证据 `docs/evidence/phase06b-e2e.json`、4 张截图（`phase06b-keeper-{idle,talk,procedural,fallback}.png`）。
- 未覆盖/边界：无头 Playwright 非真人试玩；Turn/Walk/Rest clip 的逐帧动作精度仅由单元测试路由与截图抽查覆盖，未做逐帧视频验收。

## Phase 06-A — 性能余量与加载优化（2026-12-30，开发中）

- 分支 `phase/06-a-performance`。本机实际执行（Windows 11 / Edge 159 有头 / RTX 5060 Laptop GPU / 1920×1080 dpr 1）：
  - `npx vitest run tests/phase06a.test.ts tests/phase05b.test.ts`：**PASS 2 文件 / 11 项**（`phase06a` 5 项：帧时间分布、GLB 单飞预取缓存/容量/清理、性能脚本预算不变与 10% 余量、自然减面与阴影代理源码断言、app/character dispose 选项；`phase05b` 6 项适配新增 `npc-keeper.glb` 清单与 2788 tris）。
  - `npx tsc --noEmit`：0 错误。
  - 有头性能 `node scripts/perf-phase06.mjs after`：**`passed=true / budgetPassed=true`、`consoleErrors=[]`、`margin10Target` 全通过**；证据 `docs/evidence/phase06-perf-after.json`、`phase06-perf-run.log`、13 张截图（13 阶段：idleOverview/exploration/wetlandTraversal/combat/wetlandCombat/workbenchEnhance/lifeSimulation/dayNightCycle/npcGathering/assetSwitch/npcDialogue/lorePanel/longRun 185 s）。
  - 关键值：`wetlandCombat` 627 calls / 680,848 tris（Phase 05 629 / 853,696）；`longRun` 687 / 688,924；`idleOverview` 742 / 532,636；`firstFrameMs 2881.4`；`assetPipelineStats` prefetches 3 / hits 3 / cachedBytes 688,832 / evictions 0；长跑 Heap 48.30 → 31.69 MB，前后半均值 −3.18 MB。
  - 失败尝试如实记录：首次性能采样暴露 `renderer.compileAsync` 首帧回归（firstFrame 6358.9 ms）与 `attachSkin(null)` 误释放共享 handle 导致 23 条 `_cacheIndex` 页面错误；均已修复（回退同步首帧 + `dispose:false`）并复跑通过。
- 完整 23+ 文件 Vitest、lint、build、CI、Phase 05 回归 E2E 待本阶段整合提交后执行，结果见后续 `PHASE_06_A_REPORT.md` 与 CI 记录。

## Phase 05 — 世界品质与视觉进化（v0.8.0，`SAVE_VERSION = 6`）

- 测试对象：Project Everworld Phase 05 — 05-A 战斗交互规则（KI-33）/ LOD 滞回与阴影分级（KI-32）/ 首屏分段（KI-30）/ 300 s 内存长跑 + Heap Snapshot（KI-27）；05-B 原创 GLB 旅者（14 clip）与湿地芦苇/石灯（5 实例）接入、程序化回退与切换；05-C 整合回归（星岚驿、沉星渡湿地、移动/跳跃/战斗/死亡复活、敌人 AI、背包/采集/制作/装备强化、熟练度、NPC 对话/主线与日常、昼夜、地图、宝箱、信标与星门、自动/手动存档、旧档迁移、损坏存档）；05-D v0.8.0 发布。
- 测试时间：2026-12-29（Asia/Shanghai）；证据时间（JSON 为 UTC）：`npm run ci` 本地日志 `docs/evidence/phase05-ci.log`；有头性能 `phase05-perf-after.json` startedAt 15:23:46Z / timestamp 15:28:17Z；最终门禁 `phase05a-e2e.json` 15:28:45Z 起、`phase05b-e2e.json` 15:29:12Z 起、`phase05-regression.json` 15:30:04Z→15:32:24Z；300 s 内存 `phase05-memory.json`；线上探针 `phase05-pages-live.json` 见 `PHASE_05_FINAL_REPORT.md`。
- 测试环境：Windows 11；PowerShell 7.6.4；Node v22.23.2；Microsoft Edge 159.0.4402.78；NVIDIA GeForce RTX 5060 Laptop GPU（ANGLE D3D11）；工作目录 `E:\开放世界`（当前环境 `client:582478:1061505493400883`）。
- 开发分支：`phase/05-a-quality`（`5639c53` 审计、`b0285a7` 05-A 实现）→ `phase/05-b-visual`（`338579b` 05-B 资产）→ `phase/05-c-integration`（文档/版本/发布），最终合并 `develop` → `main` 见 `PHASE_05_FINAL_REPORT.md`。
- 原则：以下均为本机实际执行输出；未执行/不可得项明确标注。历史 `phase02/03a/03b/03c/03d/04a/04b/04c-*` 脚本与证据未改动（回归重跑到的 `phase04c-reg-*` 已恢复）；当前门禁切换为 Phase 05 脚本（KI-31）。

### 1. 最终验证结果（Phase 05，本地 v0.8.0 构建）

| 步骤 | 命令 | 结果 | 实测证据 |
| --- | --- | --- | --- |
| Lint | `npm run lint` | **PASS**：0 错误 0 警告 | `docs/evidence/phase05-ci.log` |
| TypeScript | `npm run typecheck` | **PASS**：`tsc --noEmit` 0 错误 | 同上 |
| Vitest | `npm run test` | **PASS**：**23 文件 / 264 项**（新增 `tests/phase05a.test.ts` 14 项、`tests/phase05b.test.ts` 6 项） | 同上 |
| Vite build | `npm run build` | **PASS**（v0.8.0）：`index-DydQFTDU.js` 352.42 kB / gz 120.58；`three-vendor-8R4d_FIc.js` 632.92 / gz 156.63；`gltf-loader-BKrMjORl.js` 44.90 / gz 13.16；CSS 35.82 / gz 8.69（Vite 报告） | 同上 |
| Phase 05-A E2E | `node scripts/browser-phase05a-e2e.mjs` | **PASS 44/44**（consoleErrors 0）；战斗交互策略/HUD 同源、LOD 滞回与阴影分级、9 个启动阶段与分段指标 | `docs/evidence/phase05a-e2e.json`、`phase05a-e2e-run.log`、4 张截图 |
| Phase 05-B 视觉 E2E | `node scripts/browser-phase05b-visual-e2e.mjs` | **PASS 31/31**（主流程 0 console/page error）；旅者 14 clip、芦苇/石灯 GLB、真实按键动作、procedural↔external 切换（截图 MD5 不同）、GLB abort fallback | `docs/evidence/phase05b-e2e.json`、`phase05b-e2e-run.log`、16 张截图 |
| Phase 05 全量回归 | `node scripts/browser-phase05-regression.mjs` | **PASS 173/173**（failures 0，consoleErrors 0）；覆盖 Phase 02→04-C 全功能 + 存档 v1–v6 迁移/损坏存档拒绝/刷新恢复（仅改快照版本断言与证据前缀，业务断言与 04-C 脚本一致） | `docs/evidence/phase05-regression.json`、`phase05-regression-run.log`、43 张 `phase05-reg-*.png` |
| 300 s 内存长跑 | `node scripts/browser-memory-phase05.mjs --seconds=300` | 完成：Heap 23.17→25.82 MB（+2.65，范围 23.17–50.37）；renderer geo 356→497 / tex 29→31 / prog 61→107，约 210 s 后平台期；DOM 284→892；两次 Heap Snapshot 总大小 +4,306,285 B、detached delta 0 | `docs/evidence/phase05-memory.json` |
| 有头性能（正式） | `node scripts/perf-phase05.mjs after` | **PASS**（`passed=true` / `budgetPassed=true`，consoleErrors 0）：idle 742 calls / 649,516 tris；湿地遍历 205 / 387,192；湿地战斗 629 / 853,696；185 s 长跑 673 / 858,730；185 s Heap 36.05→36.82 MB（前半 40.48→后半 41.15，+0.67）；GPU 帧时间/显存 `null` | `docs/evidence/phase05-perf-after.json` + 11 张 `phase05-perf-after-*.png` |
| 存档兼容 | 回归脚本 + `tests/save.test.ts` 等 | **PASS**：`SAVE_VERSION=6` 未变；v1–v6 迁移链、损坏存档安全拒绝/新开局、刷新恢复全部通过（回归 173 项中 save/migration/corrupt 断言全绿） | `phase05-regression.json`、Vitest |
| 线上探针 | `npm run pages:probe` | 见 `PHASE_05_FINAL_REPORT.md` / `docs/evidence/phase05-pages-live.json`（未打开线上页面验证前不宣称通过） | 线上证据 |

**Phase 05 实测要点与限制**

- 战斗交互（KI-33）：`mire-1` 威胁内 service 交互阻断（HUD `（战斗中不可用）` 与执行一致、E 不触发采集），lore 仍可读，威胁解除后采集恢复；`tests/phase05a.test.ts` 锁定 `instant/read/service` 策略与 8.5 m 威胁半径。
- LOD（KI-32）：敌人 64/54/42/54 m 滞回与 36/44 m 阴影往返、NPC 远距隐藏/广场恢复、芦苇阴影 <26/>34 m 滞回全部通过；敌人/NPC 逻辑与碰撞不变。
- 原创 GLB（05-B）：角色 `loaded/external/14 clips/missing 0/2960 tris`；芦苇 `glb/98 tris per clump`；石灯 `glb/5 实例/3 InstancedMesh`；3 个 GLB HTTP 200；GLB abort 时角色回退程序化、环境保持程序化芦苇 + 5 个 fallback 石灯且游戏可移动/攻击。
- 性能对比：较 04-C 基线，Draw Calls 下降（idle 836→742、湿地战斗 776→629、长跑 799→673），Triangles 上升（湿地战斗 737,892→853,696，预算 878,000 内余量 24,304）；原因与预算余量提示见 `docs/PERFORMANCE.md` §0 与 `PHASE_05C_REPORT.md`。
- 不可得/限制：GPU 帧时间与显存 `null`（本机 Edge 不暴露 `EXT_disjoint_timer_query_webgl2` 与显存接口）；仅 Windows Edge + RTX 5060 Laptop 单硬件；内存仅单次 300 s + 单次 185 s 有头采样，不能宣称零泄漏；未做真人完整试玩；无头 E2E 不作性能结论。

---

## Phase 04-C — 沉星渡湿地故事与日常（v0.7.0，`SAVE_VERSION = 6`）

- 测试对象：Project Everworld Phase 04-C — 统一最近目标 E 交互、5 处环境叙事、3 处湿地地标、NPC 状态问候/分支话题/Lv.7 里程碑话题、2 条日常委托与跨日重置、舆图目标箭头、存档 v6 增量 `daily`/`npcChoices`/`wetland.loreRead`、版本 v0.7.0
- 测试时间：2026-12-29（Asia/Shanghai）；证据 JSON 时间（UTC）：全量回归 `phase04c-regression.json` startedAt 14:00:41Z（timestamp 14:03:00Z）、有头性能 `phase04c-perf-after.json` startedAt 14:03:36Z / timestamp 14:08:06Z、E2E `phase04c-e2e.json` 14:09:28Z→14:10:45Z、线上探针 `phase04c-pages-live.json` startedAt 14:15:04Z；最终 `npm run ci` 与 E2E 复跑见 §1（22:09–22:10 CST）
- 测试环境：Windows 11；PowerShell 7.6.4；Node v22.23.2；npm 10.9.8；Microsoft Edge 159.0.4402.78；NVIDIA GeForce RTX 5060 Laptop GPU（ANGLE D3D11）/ 13th Gen Intel Core i9-13900HX / 15.7 GB RAM；工作目录 `E:\开放世界`
- 开发分支：`feature/phase04c-wetland-stories`（基于 develop/main `ddd830d`；方案提交 `8844f3c`；实现+证据提交 `031f7d2`）
- 原则：以下结果均为本机实际执行输出；未执行、不可得或不可靠的数据明确标注。历史 `phase02/03a/03b/03c/03d/04a/04b-*` 证据文件未覆盖、未删除；04-C 新证据统一 `phase04c-*` 前缀。旧 04-A/04-B 脚本与证据未改；当前门禁切换为 04-C 脚本（KI-31）。

### 1. 最终验证结果（本地）

| 步骤 | 命令 | 结果 | 实测证据 |
| --- | --- | --- | --- |
| ESLint | `npm run lint`（`npm run ci` 内） | **PASS** | 0 错误、0 警告（修复 `scripts/browser-phase04c-e2e.mjs` 8 处脚本 lint：`preserve-caught-error` 与在浏览器上下文用 `globalThis.document` 替代未声明 `document`；不改断言语义） |
| TypeScript | `npm run typecheck` | **PASS** | `tsc --noEmit` 退出码 0 |
| Vitest | `npm run test` | **PASS** | **21 个测试文件、244 / 244 通过**（04-B 20/224；新增 `tests/phase04c.test.ts` 20 项） |
| Vite build | `npm run build` | **PASS** | 版本 `0.7.0`；`dist/index.html` 17.08 kB / Vite gzip 4.32 kB；应用 `index-CgDtwN0u.js` 334.13 kB / gzip 113.63 kB（Vite 报告）/ Node zlib 112.58 kB；`three-vendor-BgSYppFO.js` 594.90 kB / 146.43 kB（Vite）/ 144.84 kB（Node zlib）；CSS `index-e1GGJlkE.css` 35.82 kB / 8.69 kB（Vite）/ 8.55 kB（Node zlib）；JSON bundle 统计 JS 合计 929.03 kB / gzip 257.43 kB |
| Phase 04-C E2E | `npm run smoke`（`scripts/browser-phase04c-e2e.mjs`） | **PASS** | 无头 Edge 1600×900 **64 / 64** 通过，`consoleErrors=[]`；`docs/evidence/phase04c-e2e.json`；8 张 `phase04c-e2e-*.png`（`lore-ferry-stone` / `lore-tower-page` / `ferry-lamp-lit` / `ferry-turnin` / `daily-complete-greeting` / `cross-day-lamp-dark` / `legacy-v6-migrated` / `v5-migrated`）；最终 CI 修 lint 后于 14:09:28Z→14:10:45Z 对最终构建复跑通过 |
| 全量回归 | `npm run regression`（`scripts/browser-phase04c-regression.mjs`） | **PASS** | 无头 Edge 1440×900 **173 / 173** 通过，`consoleErrors=[]`；`docs/evidence/phase04c-regression.json`；43 张 `phase04c-reg-*.png`；旧 `phase02/03a/03b/03c/03d/04a/04b-*` 脚本与证据未修改 |
| 有头 1080p 性能采样 | `npm run perf`（`scripts/perf-phase04c.mjs after`） | **PASS** | 有头 GUI Edge 1920×1080、dpr 1、RTX 5060 Laptop；11 阶段（`idleOverview`/`exploration`/`wetlandTraversal`/`combat`/`wetlandCombat`/`workbenchEnhance`/`lifeSimulation`/`dayNightCycle`/`npcDialogue`/`lorePanel` 新增 5 s/`longRun` 185 s）；`passed=true`、`budgetPassed=true`；`docs/evidence/phase04c-perf-after.json` + 11 张 `phase04c-perf-after-*.png`；`consoleErrors=[]`；`gpuFrameMs=null`、`gpuMemoryMb=null` |
| 代码审查/静态检查 | 自审 diff、`git diff --cached --check`、密钥模式扫描 | **PASS** | `git diff --cached --check` 退出 0（修正回归脚本 EOF 空行）；密钥扫描无命中；自审确认未改 04-B 数值/渡灯坠唯一逻辑/主线任务状态机，未新增实时点光源，无 `TODO/FIXME` 新增 |
| 远程 CI / GitHub Pages | feature→develop→main 合并与推送 | **PASS** | feature `031f7d2`；develop 合并 `4972bcd` CI #39（run `52538511734`）success（14:12:21Z→14:13:22Z）；main 合并 `5a1aa1d` CI #40（run `52538532918`）success（14:12:28Z→14:13:31Z）、Deploy Pages #8（run `52538533006`）success（14:12:28Z→14:14:24Z）；线上探针 `passed=true`（`phase04c-pages-live.json` + 2 张截图）；详见 `PHASE_04C_REPORT.md` §8 与 `PHASE_04_REPORT.md` |

### 2. 单元测试（21 文件 / 244 项；新增 `tests/phase04c.test.ts` 20 项）

| 覆盖域 | 断言要点 |
| --- | --- |
| 统一交互 `interactables.ts` | 半径过滤；最近目标唯一；0.05 m 并列桶内按 `priority`（信标/星门 10 > NPC/工坊 20 > 叙事/灯柱 30 > 箱 40 > 采集 50）再按 `id` 码点稳定排序；同距离桶外更近者优先；空候选返回 null |
| 5 处环境叙事与幂等 | `WETLAND_LORE_ENTRIES` 5 条均白名单；首次 `readWetlandLore` 写入 `loreRead` 并 `lore:<id>` +15 探索 XP；重复阅读/重复事务不重复发放；`sanitizeLoreRead` 去重、丢弃未知/非字符串/原型键并限长；叙事文本字段完整且不包含直接真相揭示（测试约束） |
| 3 处湿地地标 | `LANDMARKS` 含 `wetland`/`ancient-ferry`/`lost-tower`；首次经 `landmark:<id>` +25 探索 XP，重复不重复 |
| NPC 分支/问候/Lv.7 | `npcChoices` 白名单值清洗（`keeper:ferry` guard/visit、`artisan:material` steady/enhance、`ranger:lamp` day/night）；`parseNpcChoiceAction` 解析与非法拒绝；`decorateWithPhase04C` 分支选项、问候前置且不删除任何玩法选项；Lv.7 未达不显示/达到显示；`npc:*` 里程碑一次性 +20 对应熟练度、已领取隐藏且重复不发放 |
| 2 条日常事务 | 渡口换灯状态机（locked/available/accepted/ready/completed）：缺油拒绝且不扣料不添灯；真实扣 1 灯油添灯且只一次；交付原子发放基础恢复药剂×1 + 生活 +25（`daily.life=0`，不占每日桶）；重复交付/重复 E 不重复扣料或领奖；浅滩取样缺料/部分料（1 砂 2 草）整笔失败不扣料不完成，备齐（1 砂 3 草）交付真实扣 1 砂 3 草得灯油×1 + 生活 +25；跨日 `day` 变化清空 accepted/lit/completed 并熄灯；`sanitizeDaily` 清洗非法结构/原型键/跨日字段 |
| 舆图目标 `resolveMinimapObjective` | 无日常→最近未激活星门信标；有日常→对应目标（灯柱/交付点/NPC）；两日常时按追踪优先级选择；无信标无日常→`source='none'` 且坐标 null |
| 熟练度/存档增量 | 新事件标签与类型；`beacon:wetland` 仍一次性 +50 且不在新事件表；存档 v6（`SAVE_VERSION=6`、raw `version:6`）；04-B v6 缺 `daily`/`npcChoices`/`loreRead` 读为默认；v5 完成星门旧档迁移 v6；未知/篡改字段清洗；快照版本 `phase04c-wetland` |
| 其余 20 文件 224 项 | 地形/碰撞/水深/玩家/战斗/装备/熟练度/任务/NPC/对话/存档迁移/湿地/04-B 全部继续通过，无回退 |

### 3. 浏览器 E2E（64 / 64，无头 Edge 1600×900，`docs/evidence/phase04c-e2e.json`）

覆盖真实键鼠/DOM 与存档链路：
- 新开局：5 条 lore 条目、空 `daily`、`npcChoices={}`、渡口灯柱未亮、舆图目标回退旧星门信标；进入湿地触发 `landmark:wetland` +25 且重复不重复；古渡口（`landmark:ancient-ferry`）与落星台（`landmark:lost-tower`）各首次 +25。
- 5 处环境叙事：通过统一 E 交互打开（石碑/半截航簿/残塔铭牌/日志页/旧灯柱刻字）；HUD 文本与实际 `E` 执行对象一致；面板 `panelKind='lore'`/`loreId`/`.is-lore`、标题/分类/正文/提示正确、选项隐藏；首次 +15 探索 XP，重读幂等；3 处地标重访不重复。
- 渡口换灯：向岑岚接取→无油在灯柱被拒绝→给予灯油×1→添灯真实扣 1 油、`lit=true`、灯柱光点可见→重复 E 不重复扣油→回岑岚交付得基础恢复药剂×1 + 生活 +25（`daily.life=0`）→同日重复无交付选项、灯柱不再命中。
- 浅滩取样：向闻砚接取（`dailyStatus='ready'`）→缺料交付失败不扣不完成→部分材料（1 砂 2 草）拒绝→备齐（1 砂 3 草 1 油）交付真实扣 1 砂 3 草，得灯油×1 + 生活 +25；双日常完成后舆图目标回退旧星门信标；双日常完成问候出现。
- 存档/刷新/跨日：raw 存档 `version:6` 写入 `daily`/`npcChoices`/`loreRead`，刷新后恢复；重读 lore/重对话不重复 XP；跨日重置 `daily` 并熄灭灯柱→新日可再次接取并真实消耗灯油添灯。
- NPC 分支/Lv.7：注入完成主线与 `craftedEquipment`、Lv.7 后，三 NPC 分支选择写入 `npcChoices`、ack 节点、问候优先级、Lv.7 里程碑各 +20 且选项隐藏、刷新恢复；确认玩法选项始终保留。
- 旧档兼容：04-B v6 缺 `daily`/`npcChoices`/`loreRead` 迁移为默认且保留三信标与 `gateCompleted:true`；v5 完成星门旧档迁移 v6 并保留星门/熟练度；全程 `consoleErrors=[]`。

### 4. 全量回归（173 / 173，无头 Edge 1440×900，`docs/evidence/phase04c-regression.json`）

- 由 `scripts/browser-phase04b-regression.mjs` 复制适配为新文件 `browser-phase04c-regression.mjs`（旧脚本与旧证据未改）：仅改证据前缀 `phase04c-reg-*`、版本断言 `phase04a-wetland → phase04c-wetland`、evidence 文件名 `phase04c-regression.json`；全部业务断言（主线三信标/星门、战斗、采集/制作/使用/装备/休息/满包、3 NPC 与委托、昼夜、性能面板、v1–v5 迁移与损坏拒绝、刷新恢复）不变。
- 结果 173/173 通过，`consoleErrors=[]`；43 张 `phase04c-reg-*.png`。

### 5. 有头性能采样与 185 s 长跑（`docs/evidence/phase04c-perf-after.json`）

- 环境：Windows 11、可见 GUI Edge 159.0.4402.78、1920×1080、dpr 1、RTX 5060 Laptop（ANGLE D3D11），Playwright 驱动；`sceneLoadMs=2366.8`、`wallTimeToPlayingMs=3192`（单次采样，未做 A/B 归因）。
- 阶段汇总（11 阶段）：`idleOverview` **836 calls / 673,486 tris**（fps 224，avg 4.17 ms，p95 4.3）；`exploration` 394 / 381,006（236.3 fps）；`wetlandTraversal` 282 / 299,134（179.4 fps）；`combat`（旧营）307 / 368,008（156.9 fps）；`wetlandCombat` **776 / 737,892**（190.5 fps，avg 4.81 ms）；`workbenchEnhance` 760 / 668,334（198.7 fps）；`lifeSimulation` 454 / 380,566（222 fps）；`dayNightCycle` 413 / 384,648（231.1 fps）；`npcDialogue` 250 / 362,978（230.3 fps）；`lorePanel` **637 / 726,028**（221.4 fps，avg 4.17 ms，p95 4.3）；`longRun`（185 s）**799 / 741,934**（237.6 fps，avg 4.17 ms，p95 4.3，43,953 帧样本）。`consoleErrors=[]`。
- 预算验收：上限 Draw Calls 933 / Triangles 878,000；idle 836 / 673,486（通过，余量 97 / 204,514）；湿地战斗 776 / 737,892（通过，余量 157 / 140,108；较 04-B 754 / 736,288 增 +22 calls / +1,604 tris）；湿地遍历 282 / 299,134（通过）；`passed=true` / `budgetPassed=true`。04-A 基线 idle 833 / 870,598、湿地遍历 216 / 338,266；04-B idle 836 / 673,486、湿地战斗 754 / 736,288。
- 185 s Heap 长跑：90 个 2 s 样本；初始 **35.10 MB**、结束 **36.02 MB**、范围 **26.74–53.04 MB**；前半均值 **40.17 → 后半 40.74 MB（+0.57 MB）**；分窗均值 0–30 s 40.09、30–90 s 40.51、90–150 s 40.15、最后 30 s 41.21 MB（较初始 +6.22 MB）；最后 30 s 战斗后均值 41.32 MB；记录 49 次相邻 ≥0.25 MB 回落（累计 332.73 MB、最大单次 18.40 MB）；阶段采样 2.1 s 35.10（第1日白昼/战斗中）→30.7 s 47.69（第1日夜晚）→59.5 s 43.08（第2日白昼）→90.3 s 45.10（第2日白昼/战斗中）→120.9 s 27.87（第2日黄昏/战斗中）→149.4 s 42.52（第3日夜晚）→180.2 s 40.36（第3日黎明/战斗中）→184.3 s 36.02（第3日黎明）。末值接近初始、未见持续单调抬升，但后半均值略高于前半、最后 30 s 均值高于初始；**不宣称无泄漏**，未执行 DevTools Heap Snapshot（KI-27）。
- `gpuFrameMs=null`（扩展不可得）、`gpuMemoryMb=null`（无可靠接口）；11 张截图 `phase04c-perf-after-{idle,explore,wetland,wetland-tower,combat,wetland-combat,workbench-enhance,life,daynight,dialogue,lore,panel}.png`（JSON `evidence` 列 11 项；工作区另见 `...-lore.png`）。
- 运行日志：`docs/evidence/phase04c-perf-after.log.txt`（仅记录终端汇总，原始数据以 JSON 为准）。

### 6. 未能测量的指标（如实记录）

| 项目 | 状态 | 原因 |
| --- | --- | --- |
| GPU 帧时间 / GPU 显存 | `null` | `EXT_disjoint_timer_query_webgl2` 不可得、WebGL 无可靠显存接口，未估算 |
| 对象级 Heap 归因 / 直接 GC 事件 | 未测 | 仅采样 `performance.memory` 与相邻回落；需 DevTools Heap Snapshot/Allocation Timeline |
| 低端 GPU/核显/Firefox/Safari/移动端 | 未测 | 仅本机 Windows 11 + Edge 159 + RTX 5060 Laptop 单硬件 |
| 真人完整试玩 / LOD 弹出观感 / 战斗中 E 门控手感 | 未进行 | 全为自动化单测/E2E/回归/有头采样；距离剔除阈值观感与战斗门控未人工确认（KI-32、KI-33） |
| 首屏加载分段耗时 | 未细分 | 仅记录单次 `sceneLoadMs 2366.8 ms`、`wallTimeToPlayingMs 3192 ms`；未做 A/B 归因（KI-30） |
| 线上 Pages 性能 | 未测 | 线上探针仅验证加载/快照/交互链路；性能结论只来自本机 1080p 有头采样 |

### 7. 遗留问题与注意

- 185 s 长跑后半均值较前半 +0.57 MB、最后 30 s 均值较初始 +6.22 MB；虽末值接近初始且记录 49 次 GC 式回落，未做对象级归因，保留 KI-27 观察项，不宣称无泄漏。
- 实时战斗中 `E` 受既有 `playerCombat.phase === 'idle'` 门控，落星台附近交战需离开战斗或再按 E（KI-33）；本阶段未改该门控以保持主线战斗状态机不变。
- 新开局出生点位于既有 `landmark:square` 半径内自动触发 +25（KI-34），E2E 按增量口径断言；不是 04-C 重复发放。
- 观测塔铭牌/日志页在实施中从塔基碰撞体内校准到可交互坐标（`PHASE_04C_PLAN.md` 第五节）；lore 面板复用对话 DOM（KI-35）。
- 历史旧脚本：`regression:phase04a` 含 3 敌/6 配方旧假设不再作为门禁（KI-31）；当前门禁为 04-C 脚本。
- 版本 `0.7.0` / 快照 `phase04c-wetland` / 存档 schema v6（不升 v7）；Phase 05 未启动。

---

## Phase 04-B — 沉星渡湿地循环（v0.6.0，`SAVE_VERSION = 6`）

- 测试对象：Project Everworld Phase 04-B — 湿地敌人变体与布点、确定性掉落与两只旧箱、每日战斗 XP/每日材料、工坊强化 0–3、渡灯坠唯一制作/装备与重制强化继承、熟练度里程碑与奖励、存档 v6 增量与兼容
- 测试时间：2026-12-29（Asia/Shanghai）；证据 JSON 时间（UTC）：性能 `phase04b-perf-after.json` 12:54:19Z→12:58:46Z、E2E `phase04b-e2e.json` startedAt 13:02:22Z、回归 `phase04b-regression.json` startedAt 13:03:42Z；最终门禁见 §1
- 测试环境：Windows 11；PowerShell 7.6.4；Node v22.23.2；npm 10.9.8；Microsoft Edge 159.0.4402.78；NVIDIA GeForce RTX 5060 Laptop GPU（ANGLE D3D11）/ 13th Gen Intel Core i9-13900HX / 15.7 GB RAM；工作目录 `E:\开放世界`
- 开发分支：`feature/phase04b-wetland-loops`（基于 develop `9c874bf`；方案提交 `bf104f6`）
- 原则：以下结果均为本机实际执行输出；未执行、不可得或不可靠的数据明确标注。历史 `phase02/03a/03b/03c/03d/04a-*` 证据文件未覆盖、未删除；04-B 新证据统一 `phase04b-*` 前缀。旧 `browser-phase04a-e2e.mjs`/`perf-phase04a.mjs` 脚本不改；旧 `browser-phase04a-regression.mjs` 因含 3 敌旧假设不再作为当前门禁（KI-31），由 04-B 回归替代。

### 1. 最终验证结果（本地）

| 步骤 | 命令 | 结果 | 实测证据 |
| --- | --- | --- | --- |
| ESLint | `npm run lint` | **PASS** | 0 错误、0 警告 |
| TypeScript | `npm run typecheck` | **PASS** | `tsc --noEmit` 退出码 0 |
| Vitest | `npm run test` | **PASS** | **20 个测试文件、224 / 224 通过**（04-A 19 / 205；新增 `tests/phase04b.test.ts` 19 项，更新 `tests/proficiency.test.ts` 旧 Lv10 期望） |
| Vite build | `npm run build` | **PASS** | 构建成功；Node zlib 统计 `three-vendor` 594.90 kB / gzip 144.84 kB、应用 `index-*.js` 309.41 kB / gzip 105.14 kB、CSS 35.45 kB / gzip 8.46 kB；JS 合计 904.32 kB / gzip 249.98 kB |
| Phase 04-B E2E | `npm run smoke`（`scripts/browser-phase04b-e2e.mjs`） | **PASS** | 无头 Edge 1600×900 **39 / 39** 通过，`consoleErrors=[]`；`docs/evidence/phase04b-e2e.json`；11 张 `phase04b-e2e-*.png` |
| 全量回归 | `npm run regression`（`scripts/browser-phase04b-regression.mjs`） | **PASS** | 无头 Edge 1440×900 **173 / 173** 通过，`consoleErrors=[]`；`docs/evidence/phase04b-regression.json`；43 张 `phase04b-reg-*.png`；旧 `phase03b/03c/03d/04a-*` 脚本与证据未修改 |
| 有头 1080p 性能采样 | `npm run perf`（`scripts/perf-phase04b.mjs after`） | **PASS** | 有头 GUI Edge 1920×1080、dpr 1、RTX 5060 Laptop；10 阶段（含 `wetlandCombat` 7 s、`workbenchEnhance` 4.5 s、`longRun` 185 s）；`budgetPassed=true`；`docs/evidence/phase04b-perf-after.json` + 11 张截图；`consoleErrors=[]`；`gpuFrameMs=null`、`gpuMemoryMb=null` |
| 远程 CI / GitHub Pages | **PASS** | feature `454fb45`；develop 合并 `a8858b8` CI #35（run `52528749472`）success 42 s；main 合并 `a896f53` CI #36（run `52528999939`）success 52 s、Deploy Pages #6（run `52528999745`）success 71 s；线上探针 `phase04b-pages-live.json` `passed=true`（`phase04a-wetland` / schema 6 / 9 敌 5 组 / `equipmentUpgrades={}` / `dailyDrops` / HUD 0/3 / 控制台 0 错），证据 2 张 `phase04b-pages-live-*.png`；详见 `PHASE_04B_REPORT.md` §8 |

### 2. 单元测试（20 文件 / 224 项）

| 文件 | 数量 | Phase 04-B 新增/变更覆盖 |
| --- | ---: | --- |
| `tests/phase04b.test.ts`（新增） | 19 | 渡灯坠基础+词缀合计与稳定类型键 `type:ferry-charm`；强化 0–3 累计加成/消耗/耗时；生活 Lv10 配方锁定；武器与护符强化原子扣料与单一属性链路；未拥有/缺料拒绝不扣料；背包/装备槽/制作/清洗五路径唯一；丢失后重制继承强化不依赖实例 ID；强化账本清洗（未知键丢弃、夹取 3、负数/缺字段处理）；湿地首次一次性 XP（不计每日 48）与重复 XP 受 48 上限；`beacon:wetland` 保留一次性 +50 且不在新里程碑事件表；三线 Lv1–Lv10 累计表精确锁定；里程碑规则解锁标记不影响 04-C；满级属性红线平衡；敌方数值/6 布点/分组/队长 120 s 重生；两箱确定性整包开箱/前置/满包原子拒绝；灯匣已持有渡灯坠跳过；每日材料掉落跨日/次数/满包重试；v6 `equipmentUpgrades` 持久化/04-A 缺字段补 `{}`/篡改清洗 |
| `tests/proficiency.test.ts` | 15（改） | 保留原逐级加成并更新 Lv10 期望为叠加里程碑后的攻击 +10、生命 +46、体力 +24、移速 +0.28、暴击 +2%、防御 +5、采集 ×0.7708、里程碑等级 [4,7,7,10]；`beacon:wetland` 既有规则保持 |
| 其余 18 文件 | 190 | 旧区地形/玩家/战斗/装备/任务/熟练度/NPC/渲染合批/湿地/存档迁移等全部通过，无行为回退 |

### 3. 浏览器 E2E（39 / 39，无头 Edge 1600×900，`docs/evidence/phase04b-e2e.json`）

覆盖真实键鼠/DOM 与存档链路：新开局 9 敌（旧营 3 + 湿地 6）；工坊「强化」页签真实点击将逐风长剑 +1（攻 25→26，扣星铁矿石×1+沉星砂×1，截图 `workbench-enhance-tab.png`）；营地旧箱前置锁→真实击杀 `mire-2/3 + sentinel-2` 清场→开箱（星铁矿石×2/沉霜木×2/沉星砂×1/药剂×1，`camp-chest-open.png`）；击杀 `captain-1` 首杀 +60 战斗 XP、独立 120 s 重生（E2E 通过 `setCaptainRespawnRemaining(0.8)` 加速并等待 `respawnRemaining===0` 后真实再击杀，同日重复 +12 XP 无砂，`captain-defeated.png`）；灯匣开箱得渡灯坠×1+沉星砂×2+灯油×1（`captain-cache-open.png`）；渡灯坠强化至 +3 累计消耗矿石6/沉星砂6/灯油1（`ferry-charm-plus3.png`）；装备 +3 渡灯坠后防御 6→10、生命上限 124→128、体力上限 100→120、移速 4.38→4.46（`ferry-charm-equipped.png`）；丢弃丢失后强化账本 `type:ferry-charm=3` 保留；生活 Lv9 配方锁定（`ferry-recipe-locked.png`）→ Lv10 解锁重制消耗沉星砂3 并继承 +3、已持有唯一拒绝且不耗材（`ferry-remade-unique-blocked.png`）→装备（`ferry-remade-equipped.png`）；保存/刷新恢复；跨日重置后队长再给 12 XP+沉星砂×1、`captainDay=day2`；04-A v6 无 `equipmentUpgrades` 旧档读取为 `{}` 且保留星门/信标/装备/熟练度（`old-v6-migrated.png`）；v5 旧档三信标 `gateCompleted:true` 迁移为 v6 且星门完成/装备/熟练度保留（`v5-migrated.png`，新战斗 Lv4 里程碑使攻击派生由 28→29，属预期设计）；`beacon:wetland` 仍一次性 +50；全程 `consoleErrors=[]`。

### 4. 全量回归（173 / 173，无头 Edge 1440×900，`docs/evidence/phase04b-regression.json`）

- 由 `scripts/browser-phase04a-regression.mjs` 复制适配为新文件 `browser-phase04b-regression.mjs`（旧脚本与旧证据未改）：证据前缀 `phase04b-reg-*`；旧敌存活/清场/读档/重生断言限定 `group === 'old-camp'`，并断言世界共 9 敌（3 旧营 + 6 湿地）；工坊配方卡 6→7（新增渡灯坠配方）；其余 Phase 02/03-A/B/C/D 主线断言保持不变。
- 结果 173/173 通过，`consoleErrors=[]`；43 张 `phase04b-reg-*.png`，覆盖移动/跳跃/视角、三信标/星门、战斗/营地/死亡重生、采集/制作/使用/装备/休息/满包、3 NPC 对话与委托、昼夜、性能面板、v1–v5 迁移与损坏拒绝、刷新恢复。

### 5. 有头性能采样与 185 s 长跑（`docs/evidence/phase04b-perf-after.json`）

- 环境：Windows 11、可见 GUI Edge 159.0.4402.78、1920×1080、dpr 1、RTX 5060 Laptop（ANGLE D3D11），Playwright 驱动；`sceneLoadMs=2445.8`、`wallTimeToPlayingMs=6403`（单次采样，未做 A/B 归因）。
- 阶段汇总（10 阶段）：`idleOverview` 836 calls / 673,486 tris；`exploration` 394 / 381,006；`wetlandTraversal` 282 / 299,134；`combat`（旧营）306 / 368,352；`wetlandCombat` **754 / 736,288**；`workbenchEnhance` 760 / 668,334；`lifeSimulation` 454 / 380,566；`dayNightCycle` 416 / 384,756；`npcDialogue` 250 / 362,978；`longRun` 185 s 794 / 741,404。全部阶段 fps 148.4–237.8（`frameMsAvg` 4.17–6.71；受 240 Hz vsync 量化与外部负载影响，不宣称提升）；`consoleErrors=[]`。
- 预算验收：上限 Draw Calls 933 / Triangles 878,000；idle 836 / 673,486（通过，余量 97 / 204,514）；湿地战斗 754 / 736,288（通过，余量 179 / 141,712）；湿地遍历 282 / 299,134（通过）；`budgetPassed=true`。04-A 基线 idle 833 / 870,598、湿地遍历 216 / 338,266。
- 首轮超预算与优化（如实）：初版首轮有头采样湿地战斗约 1,042 calls / 955,442 tris 超限（首轮 JSON 已被优化复跑覆盖，未保留）；随后实施敌人 >55 m 视觉剔除、NPC >58 m 视觉剔除、草叶 4→3、野花低面数、芦苇关闭投影 5 项优化并复测，结果为上表最终值。
- 185 s Heap 长跑：90 个 2 s 样本；初始 45.50 MB、结束 34.82 MB、范围 27.13–52.73 MB；前半均值 41.29 → 后半 40.19 MB（**−1.10 MB**）；分窗均值 0–30 s 40.52、30–90 s 42.52、90–150 s 40.19、150–185 s 38.84 MB；119 s 42.71 MB（第2日黄昏战斗中）→149.7 s 31.83 MB（第3日夜晚）→180.5 s 44.81 MB（第3日黎明战斗中）→184.6 s 34.82 MB；记录 45 次相邻 ≥0.25 MB 回落（累计 391.73 MB、最大单次 22.98 MB）。无单调增长，但**不宣称无泄漏**；未执行 DevTools Heap Snapshot，原因定位仅基于时间线/GC 节奏（KI-27）。
- `gpuFrameMs=null`（扩展不可得）、`gpuMemoryMb=null`（无可靠接口）；11 张截图 `phase04b-perf-after-{idle,explore,wetland,wetland-tower,combat,wetland-combat,workbench-enhance,life,daynight,dialogue,panel}.png`。

### 6. 未能测量的指标（如实记录）

| 项目 | 状态 | 原因 |
| --- | --- | --- |
| GPU 帧时间 / GPU 显存 | `null` | `EXT_disjoint_timer_query_webgl2` 不可得、WebGL 无可靠显存接口，未估算 |
| 对象级 Heap 归因 / 直接 GC 事件 | 未测 | 仅采样 `performance.memory` 与相邻回落；需 DevTools Heap Snapshot/Allocation Timeline |
| 低端 GPU/核显/Firefox/Safari/移动端 | 未测 | 仅本机 Windows 11 + Edge 159 + RTX 5060 Laptop 单硬件 |
| 真人完整试玩 / LOD 弹出观感 | 未进行 | 全为自动化单测/E2E/回归/有头采样；距离剔除阈值观感未人工确认（KI-32） |
| 首屏加载分段耗时 | 未细分 | 仅记录 `sceneLoadMs 2445.8 ms`、`wallTimeToPlayingMs 6403 ms` 单次值；未做 A/B 归因（KI-30） |
| 04-C 内容 | 未实现 | 严守边界：未做 NPC 分支对话、日常委托、`lore:<id>`、环境叙事交互与 `daily`/`npcChoices` 字段 |

### 7. 遗留问题与注意

- 185 s 长跑 30–90 s 窗口均值较首窗短暂 +2.00 MB，末段回落且后半低于前半；未做对象级归因，保留 KI-27 观察项，不宣称无泄漏。
- 性能优化副作用：敌人 >55 m / NPC >58 m 视觉硬切换、芦苇无阴影，理论可能有 LOD 弹出/阴影差异，未做真人评估（KI-32）。
- 04-A 旧回归脚本 `browser-phase04a-regression.mjs` 断言 3 敌/6 配方，在 04-B 世界中不再通过，已由 `browser-phase04b-regression.mjs` 替代作为门禁（KI-31）；历史脚本与证据未修改。
- v5 已完成星门旧档迁移后攻击派生由 28 变为 29，系战斗 Lv.4 里程碑 +1 攻叠加，已由 E2E 与单测锁定，非回退。
- 湿地环境叙事交互、NPC 里程碑对话分支（探索 Lv7 / 生活 Lv7 解锁标记已在规则中）、2 条日常委托留 04-C。
- 版本保持 `0.6.0` / 快照 `phase04a-wetland` / schema v6（Phase 04 全部完成后统一升 `0.7.0`）。

---

## Phase 04-A — 沉星渡湿地（v0.6.0，`SAVE_VERSION = 6`）

- 测试对象：Project Everworld Phase 04-A — 沉星渡湿地（地形/浅滩/水面、环境建筑、芦苇、古渡口、残塔、第四信标、3 个采集节点与沉星砂、舆图扩展、碰撞/统一水深/区域连通、存档 v6 基础切片）
- 测试时间：2026-12-29（Asia/Shanghai）；证据 JSON 时间（UTC）：E2E `phase04a-e2e.json` 11:14:54Z、有头性能 11:17:14Z、全量回归 11:22:37Z；最终 `npm run ci` 见下方"最终门禁"
- 测试环境：Windows 11；PowerShell 7.6.4；Node v22.23.2；npm 10.9.8；Microsoft Edge 159.0.4402.78；NVIDIA GeForce RTX 5060 Laptop GPU（ANGLE D3D11）/ 13th Gen Intel Core i9-13900HX / 15.7 GB RAM；工作目录 `E:\开放世界`
- 开发分支：`feature/phase04a-wetland`（基于 `develop`；大纲修订提交 `c799ae4` 已先行合并 `develop` `4751768` / `main` `3b9b49f`）
- 最终本地门禁（文档与 E2E 脚本注释修正后复跑，2026-12-29 19:30 CST）：`npm run ci` 退出码 0 —— ESLint 0 错误 0 警告、`tsc --noEmit` 0、Vitest **19 文件 / 205 项**通过、Vite build 成功（`dist/index.html` 16.59 kB / gzip 4.23；CSS 34.68 / 8.44；app 284.94 / 98.94；three-vendor 594.90 / 146.43，Vite 报告 gzip）。
- 远程核验（Asia/Shanghai，详见 `PHASE_04A_REPORT.md` §8）：feature `caa06de`；develop `14b35a4` CI #31（run `52511433084`）success 54 s；main `91f900a` CI #32（run `52511636765`）success 32 s；Deploy to GitHub Pages #4（run `52511636812`）success 49 s；线上构建实测无头 Edge 1440×900 `scripts/pages-phase04a-live-probe.mjs` `passed=true`（`phase04a-wetland`、schemaVersion 6、HUD「唤醒星辉信标（0 / 3）」、`consoleErrors=[]`、`failedRequests=[]`），证据 `docs/evidence/phase04a-pages-live.json` + 2 张截图 `phase04a-pages-live-*.png`。
- 原则：以下结果均为本机实际执行输出；未执行、不可得或不可靠的数据明确标注。历史 Phase 01/02/03-A/B/C/D 证据文件未覆盖、未删除；04-A 新证据统一 `phase04a-*` 前缀。

### 1. 最终验证结果（本地）

| 步骤 | 命令 | 结果 | 实测证据 |
| --- | --- | --- | --- |
| ESLint | `npm run lint` | **PASS** | 0 错误、0 警告 |
| TypeScript | `npm run typecheck` | **PASS** | `tsc --noEmit` 退出码 0 |
| Vitest | `npm run test` | **PASS** | **19 个测试文件、205 / 205 通过**（03-D 为 18 / 186；新增 `wetland.test.ts` 13、collision +1、progression +2、save +3） |
| Vite build | `npm run build` | **PASS** | 构建成功；`three-vendor` 594.90 kB / gzip 144.84 kB（Node zlib）+ 应用 284.94 kB / gzip 98.08 kB + CSS 34.69 kB / gzip 8.31 kB + index.html 16.59 kB；Vite 终端报告 gzip 146.43 / 98.94 / 8.44（压缩参数差异，不混用） |
| Phase 04-A E2E | `npm run smoke`（`scripts/browser-phase04a-e2e.mjs`） | **PASS** | 无头 Edge 1600×900 **26 / 26** 通过，`consoleErrors=[]`；`docs/evidence/phase04a-e2e.json`；13 张 `phase04a-e2e-*.png` |
| 全量回归 | `npm run regression`（`scripts/browser-phase04a-regression.mjs`） | **PASS** | 无头 Edge 1440×900 **173 / 173** 通过，`consoleErrors=[]`；`docs/evidence/phase04a-regression.json`；43 张 `phase04a-reg-*.png`；旧 `phase03b/03c/03d-*` 脚本与证据未修改 |
| 有头 1080p 性能采样 | `npm run perf`（`scripts/perf-phase04a.mjs after`） | **PASS** | GUI Edge 1920×1080、dpr 1、RTX 5060 Laptop；8 阶段（含 `wetlandTraversal` 9 s、`longRun` 62 s）；`docs/evidence/phase04a-perf-after.json` + 9 张截图；`consoleErrors=[]`；`gpuFrameMs=null`、`gpuMemoryMb=null` |
| 远程 CI / GitHub Pages | **PASS** | CI #31（develop `14b35a4`）success 54 s、CI #32（main `91f900a`）success 32 s、Deploy Pages #4 success 49 s；线上探针 `phase04a-pages-live.json` `passed=true`（见 `PHASE_04A_REPORT.md` §8） |

### 2. 单元测试（19 文件 / 205 项）

| 文件 | 数量 | Phase 04-A 新增/变更覆盖 |
| --- | ---: | --- |
| `tests/wetland.test.ts`（新增） | 13 | 第四信标与三座星门 ID 隔离；湿地 POI 干地/可玩区域/坡度；入口走廊连续（深度≤0.88、最大台阶≤0.46）；湿地水域占比（浅滩+深水 22–45%、深水 <16%）；6 条湿地路径无深水且台阶≤0.46；0.75 m 网格 BFS 全 POI/节点连通且可达率≥98%、深水点被阻挡；统一水深阈值顺序与连续减速公式单调/下限；两处甲板深度 0 与旁侧真实水深>0.05；舆图 revealed/water class 与 `waterDepthAt` 阈值全网格一致；旧圆/走廊/湿地矩形判定与最近点投影；塔内偏移 0.18 与入口石阶偏移；3 新节点与沉星砂物品定义；静态合批/InstancedMesh 源码不变量 |
| `tests/save.test.ts` | 24（+3） | v5→v6 迁移保留 `gateCompleted:true` 与三座旧信标、v5 旧档坐标位于湿地保持不变、v6 默认 `wetland`；v5 partial `gateCompleted:true` 兼容保留 vs v6 篡改清洗为 false；wetland 切片清洗（未知 lore/chest、非法布尔、跨日 dailyDrops 重置、同日计数夹取）；原 v1–v4 迁移/清洗/损坏拒绝全部保持 |
| `tests/progression.test.ts` | 6（原 4 改 2 增） | 第四信标激活不改变星门 0/3 计数、不满足 `completeGate`、不移动星门目标；三座星门全亮后目标「回到北侧星门」→完成→「星门已苏醒」；`getNearestUnactivatedBeacon` 在湿地信标旁仍只指向最近星门信标；未知信标忽略 |
| `tests/collision.test.ts` | 3（+1） | `resolveCircleMovementInBounds(..., projectBounds)` 自定义边界投影、障碍推出后再投影、旧 `resolveCircleMovement` 行为保持 |
| `tests/inventory.test.ts` | 24（断言更新） | 可采资源产出集合加入 `sunken-sand`，节点总数 7→10 |
| 其余 14 文件 | 135 | 旧区地形/玩家/战斗/装备/任务/熟练度/NPC/渲染合批等全部通过，无行为回退 |

### 3. 浏览器 E2E（26 / 26，无头 Edge 1600×900，`docs/evidence/phase04a-e2e.json`）

真实键盘鼠标与原生存档链路覆盖：
1. 快照版本 `phase04a-wetland`、新开局三信标 0/3、`wetland.visited=false`、HUD 目标「唤醒星辉信标（0 / 3）」。
2. 真实按住 `W` 从旧区南坡 `(0,54)` 走入湿地入口通道（实测到 `(0,69.22)`，`y=1.37`）；首次进入使 `wetland.visited=true`；截图 `phase04a-e2e-wetland-entry.png`。
3. 真实 `W` 走芦苇荡栈道：`(12.2,91,y0.42)` → `(17.88,94.07,y0.42)`，全程 `wading=false`；截图 `boardwalk.png`。
4. 走进浅滩：`wading=true`、实测速度 `3.8 m/s`（低于陆地行走），位置 `(2,91.99,y-0.34)`；截图 `shallow-wade.png`。
5. 走向深水坑（中心 10,80.5）：在 `(10,75.52,y-1.03)` 被阻挡停住（`y=-1.03` 即 `WATER_LEVEL - 0.88` 阈值边界，speed→0，未进入深水）；截图 `deep-blocked.png`。
6. `teleportToBeacon('wetland')` 出现「唤醒 · 落星台信标」；按 `E` 激活后 `activatedBeacons=['wetland']`、`gateCompleted=false`、湿地信标视觉 0.93、星门 `gateUnlock/gateComplete=0`、HUD 仍为「唤醒星辉信标（0 / 3）」；toast 同时出现既有探索熟练度升 Lv.2（沿用既有 `beacon:<id>` 机制，非 04-B 里程碑）。
7. 采集 `herb-4` → 星辉草×1、生活 XP +4；`ore-3` → 沉星砂×1、总采集 2；截图 `wetland-gather.png`。
8. `saveNow()` → `schemaVersion=6`；刷新→标题识别 v6→继续→`wetland.visited=true`、湿地信标仍激活、星辉草×1、沉星砂×1、`totalGathered=2`、玩家仍在湿地区域 `(26,100.9)`。
9. 注入 v5 已完成星门存档（三座旧信标 + `gateCompleted:true`）→ 标题→继续：`schemaVersion=6`、`gateCompleted` 保持 true、旧三信标保持、第四信标 `0`、星门视觉 `gateComplete=1`、HUD「星门已苏醒」、`wetland.visited=false`、背包/装备/熟练度/派生属性（`attack=28`）与出生点保持；旧 NPC 岑岚对话可正常打开；再点亮第四信标后 `activatedBeacons.length=4` 但 `gateCompleted` 仍 true、HUD 仍「星门已苏醒」。
10. 注入篡改 v6 存档：未知信标 `unknown` 丢弃、`wetland` 保留；`gateCompleted:true` 因星门仅激活 grove 被清洗为 false；非法 `visited/campCleared/captainDefeated/loreRead/chest` 被清洗（重复与未知 chest 丢弃）；`dailyDrops.day=2` 同日保留/夹取；正常进入 playing。
11. 全程控制台错误/页面错误 `[]`。

### 4. 全量回归（173 / 173，无头 Edge 1440×900，`docs/evidence/phase04a-regression.json`）

- 由 `scripts/browser-phase03d-regression.mjs` 复制适配而来（新文件 `browser-phase04a-regression.mjs`，历史脚本未改）：更新快照版本、`schemaVersion 6`、证据前缀 `phase04a-reg-*`、资源节点断言 7→10（唯一断言适配）。
- 覆盖 Phase 02 / 03-A / 03-B / 03-C / 03-D 全部原有主线：移动/跳跃/视角/碰撞、三座星门与星门完成/继续、战斗/营地/死亡重生、采集/制作/使用/装备/休息/满包边界、三位 NPC 对话、三条委托、昼夜循环、性能面板、v1/v2/v3/v4/v5 存档迁移与损坏拒绝、刷新恢复。
- 结果 173/173 通过，`failures=[]`，`consoleErrors=[]`；43 张 `phase04a-reg-*.png`。

### 5. 有头性能采样（`docs/evidence/phase04a-perf-after.json`）

- 环境：Windows 11、可见 GUI Edge 159.0.4402.78、1920×1080、dpr 1、RTX 5060 Laptop（ANGLE D3D11），Playwright 驱动；`sceneLoadMs=2296.8`、`wallTimeToPlayingMs=5076`。
- 默认视角 `idleOverview`：Draw Calls **833**（03-D after 811，上限 933，通过）、Triangles **870,598**（03-D after 763,728，上限 878,000，通过；首轮 938,598 超限后优化芦苇几何/数量回落到预算内）、可见拆解 `wetland-structures` 9 网格 4,240 tris、`wetland-reeds` 680 实例、`wetland-sedge` 3600 实例、`sunken-wetland-water` 2 tris。
- `wetlandTraversal`（9 s，真实键鼠穿过栈道/古渡口/浅滩/营地/残塔）：fps 229.6、frameMsAvg 4.17、cpuFrameMsAvg 1.07、renderMsAvg 0.87、Draw Calls 216、Triangles 338,266、Heap 29.61 MB。
- 其余阶段 fps 221–240（受 240 Hz vsync 量化与外部负载影响，不宣称提升）；62 s `longRun` Heap 前半均值 26.82 MB → 后半 32.46 MB，差 **+5.64 MB**（范围 22.85–46.06 MB，明显锯齿并多次回落，非单调增长，但高于 03-D 的 +0.23~+1.46 MB，列为遗留观察项）。
- `gpuFrameMs=null`（`EXT_disjoint_timer_query_webgl2` 不支持）、`gpuMemoryMb=null`（WebGL 无可靠显存接口）；无控制台错误。
- 9 张截图：`phase04a-perf-after-{idle,explore,wetland,wetland-tower,combat,life,daynight,dialogue,panel}.png`。

### 6. 未能测量的指标（如实记录）

| 项目 | 状态 | 原因 |
| --- | --- | --- |
| GPU 帧时间 / GPU 显存 | `null` | 浏览器接口不可得，未估算 |
| 低端 GPU/核显/Firefox/Safari/移动端 | 未测 | 仅本机 Windows 11 + Edge 159 + RTX 5060 Laptop |
| ≥3 分钟内存/泄漏曲线 | 未测 | 本阶段 62 s 采样出现 +5.64 MB 前后半均值差（锯齿），需后续加长复核 |
| 首屏加载分段耗时 | 未细分 | 仅记录总 `sceneLoadMs` 2296.8 ms / 到可玩 5076 ms；舆图背景逐像素烘焙为主要新增开销，未做分段/延迟优化 |
| 真人完整试玩 | 未进行 | 全为自动化单测/E2E/回归/有头采样；湿地美术与节奏需用户实际体验确认 |
| 04-B/04-C 内容 | 未实现 | 严守阶段边界，未提前开发敌人掉落/强化/成长奖励/NPC 分支/日常/环境叙事交互 |

### 7. 遗留问题与注意

- 62 s Heap 前后半均值差 +5.64 MB 大于 03-D 基线，虽为锯齿无持续单调增长，后续 04-B 需同脚本更长时长复核。
- 湿地环境叙事物件（石碑、旧灯柱、半截航簿、塔内铭牌与日志讲台）在 04-A 仅为静态场景，不响应 `E`，留 04-C 接线。
- 点亮点亮第四信标沿用既有 `beacon:<id>` +50 探索 XP 事件并会弹出升级提示；若 04-B 里程碑需要重新分配事件表，需在 04-B 明确是否保留该一次性 +50 并做迁移兼容。
- 舆图背景逐像素烘焙导致启动时间增加（约 +1.6 s 于 03-D 的 `wallTimeToPlayingMs` 5.2 s 内波动，未做独立 A/B 归因），后续可考虑缓存或降低分辨率。
- 版本保持 `0.6.0`（大纲约定 Phase 04 全部完成后升 `0.7.0`）。

---

# Phase 03-D 历史测试报告（v0.6.0）
- 测试对象：Project Everworld Phase 03-D — 成长系统、装备扩展、存档整合与性能优化（v0.6.0，`SAVE_VERSION = 5`）
- 测试时间：2026-12-29（Asia/Shanghai）；证据时间：perf baseline 16:43:23–16:45:27、perf after-run2 17:00:12–17:02:16、perf after 17:35:11–17:37:17、E2E 17:30:39–17:31:59、历史回归 17:32:07–17:34:39、最终 `npm run ci` 17:45:53 起（均为 `docs/evidence/*.json` 内 UTC 时间换算）
- 测试环境：Windows；PowerShell 7.6.4；Node v22.23.2；npm 10.9.8；Microsoft Edge 159.0.4402.78；NVIDIA GeForce RTX 5060 Laptop GPU（ANGLE D3D11）/ 13th Gen Intel Core i9-13900HX / 15.7 GB RAM；工作目录 `E:\开放世界`
- 开发分支：`feature/phase03d-growth-performance`（基于 `develop` `db3c4f9`）；提交链 `38afc84` → `dec917a` → `56f23c8` → `66ffee9` → `1d33101` → `2252cd7` → `f819517` →（D4 证据 / D5 脚本 / 文档，见 `git log`）；合并与 Actions 见 §7 与 `PHASE_03D_REPORT.md` §8
- 原则：以下结果均为本机实际执行输出；未执行、不可得或不可靠的数据明确标注。历史 Phase 01/02/03-A/03-B/03-C 证据文件未覆盖、未删除。

## 1. 最终验证结果

| 步骤 | 命令 | 结果 | 实测证据 |
| --- | --- | --- | --- |
| ESLint | `npm run lint`（`npm run ci` 内） | **PASS** | 0 错误、0 警告 |
| TypeScript | `npm run typecheck` | **PASS** | `tsc --noEmit` 退出码 0 |
| Vitest | `npm run test` | **PASS** | **18 个测试文件、186 / 186 通过**（03-C 为 14 / 142；新增 `proficiency` 15、`equipment` 16、`renderBatch` 4、`player` 4，`save` 16→21） |
| Vite build | `npm run build` | **PASS** | 构建成功（60 modules）；`three-vendor` 594.90 kB（Vite 报告 gzip 146.43 kB）+ 应用 263.25 kB（gzip 91.28 kB）+ CSS 34.68 kB（gzip 8.44 kB）+ index.html 16.59 kB；仅 >500 kB chunk 提示（非错误） |
| Phase 03-D E2E | `npm run smoke`（`scripts/browser-phase03d-e2e.mjs`） | **PASS** | **88 / 88** 检查通过；`consoleErrors=[]`；`docs/evidence/phase03d-e2e.json`；12 张 `phase03d-e2e-*.png` |
| 历史回归 | `npm run regression`（`scripts/browser-phase03d-regression.mjs`） | **PASS** | **173 / 173** 通过；`consoleErrors=[]`；`docs/evidence/phase03d-regression.json`；43 张 `phase03d-reg-*.png` |
| 有头 1080p 性能采样 | `npm run perf` / `node scripts/perf-phase03d.mjs <label>` | **PASS** | baseline / after / after-run2 三份 JSON 均 `passed=true`、`consoleErrors=[]`；各 7 张截图；GPU 帧时间/显存 `null` |
| 远程 CI | GitHub Actions | 见 §7 | 推送/合并后按实际核验记录 |

说明：`docs/evidence/phase03d-perf-*.json` 中 `bundle` 的 gzip 值（`three-vendor` 144.84 kB、应用 90.51 kB、CSS 8.31 kB）由性能脚本用 Node `zlib` 单独统计，与 Vite 终端汇报的 gzip 值（146.43 / 91.28 / 8.44）存在压缩参数差异，二者均为真实测量，不混用对比。

### 构建产物（最终构建，Vite 终端输出）

| 文件 | 大小 | Vite 报告 gzip |
| --- | ---: | ---: |
| `dist/index.html` | 16.59 kB | 4.22 kB |
| `dist/assets/index-*.css` | 34.68 kB | 8.44 kB |
| `dist/assets/index-*.js`（应用） | 263.25 kB | 91.28 kB |
| `dist/assets/three-vendor-*.js`（引擎） | 594.90 kB | 146.43 kB |

对比 03-C：单 JS chunk 838.12 kB / gzip 230.36 kB → 拆为 2 个 JS chunk（应用 + 引擎），应用 gzip 90.5–91.3 kB 可在玩法更新后保持缓存。

## 2. 单元测试（186 / 186，18 文件）

| 文件 | 数量 | 覆盖内容（Phase 03-D 相关重点） |
| --- | ---: | --- |
| `tests/proficiency.test.ts`（新增） | 15 | 三线初始与事件表、前缀事件、经验/升级/满级、每日上限、重复事件/重复任务幂等、非法经验/非法等级清洗、存档恢复、派生修正 |
| `tests/equipment.test.ts`（新增） | 16 | 双槽装备/卸下/槽位互斥、确定性词缀与 `statsLabel`、属性求和与派生、背包满边界、`sanitizeInventory` 槽位/未知物品清洗、`describeEquipmentComparison`、伤害公式验证 |
| `tests/renderBatch.test.ts`（新增） | 4 | 合批网格/几何体数量与变换烘焙、`noBake`/`exclude` 保留、透明/带子节点/非标准材质不合并、合并失败回退保留原 Mesh |
| `tests/player.test.ts`（新增） | 4 | `maxStamina` 跟随派生上限、`setMaxStamina` 增量补满、读档不赠量、非法值回退 100 |
| `tests/save.test.ts`（16→21） | 21 | v1/v2/v3/v4→v5 迁移补齐、v5 正常加载、非法 v5（熟练度/装备/物品/任务/时钟/NPC）清洗、损坏拒绝、`migrateSaveGame` 返回来源版本、未知版本拒绝 |
| `tests/inventory.test.ts` | 24 | 原有堆叠/制作/装备清洗 + 双槽装备适配 |
| `tests/quests.test.ts` | 20 | 三任务链状态机保持不变 |
| `tests/core.test.ts` / `dialogue.test.ts` / `worldTime.test.ts` / `playerCombat.test.ts` / `npcData.test.ts` / `timeOfDay.test.ts` / `overlay.test.ts` / `terrain.test.ts` / `collision.test.ts` / `progression.test.ts` / `environment.test.ts` | 12 / 12 / 10 / 9 / 9 / 9 / 5 / 5 / 4 / 4 / 3 | 基线既有覆盖保持通过 |
| **合计** | **186** | 18 文件；较 03-C（14 文件 / 142 项）+44 项 |

## 3. 真实浏览器端到端测试（无头 Edge）

### 3.0 Phase 03-D 专用 E2E（`npm run smoke`，88 / 88）

- 脚本：`scripts/browser-phase03d-e2e.mjs`；证据：`docs/evidence/phase03d-e2e.json`（`passed=true`、total 88、passedCount 88、failed 0、consoleErrors 空）；Playwright Core 启动本机无头 Edge 159.0.4402.78，1600×900、dpr 1；截图 12 张。
- 从全新存档开始，真实键鼠 + DOM 操作为主，QA 辅助仅用于传送/注入存档等布景（见 §3.2）。

| 模块 | 实测结论（来自 JSON 逐项 checks） |
| --- | --- |
| 初始 HUD 与 base 属性 | 快照版本 `phase03d-growth-equipment`、`schemaVersion=5`；HUD 三行探索/战斗/生活 Lv.1 与进度条可见；初始派生攻击/防御/生命/体力上限与 base 一致 |
| 探索线 + 升级反馈 | 真实走到广场触发地标 +25；依次激活东林/镜池/高脊三座信标；星门首次到访 `landmark:gate` +25 与 `gate:completed` +100 → 探索 375 XP **Lv.5**，`maxStamina 108`、`moveSpeed 4.38`；升级 toast 文本含「探索熟练度提升 · Lv.2 · 体力上限 +2 · 移动速度 +0.02」，HUD 行实时刷新；探索 Lv.2 后 `player.stamina` 实测 102（验证体力上限链路） |
| 幂等与上限 | 重复激活信标、重复进入地标不再给经验；重复 `quest:ember` / `camp:cleared` / `enemy:marauder-1` 无收益；未知事件 ID 被忽略；重复击杀 16 次只结算到每日常规上限 48 XP（215→263）；重复采集只结算到每日上限 60 XP（70→110） |
| 生活线 | 真实与岑岚对话接取「驿火重燃」→ 真实采集星辉草/沉霜木（+4/+4）→ 工坊双击只制作 1 份灯油（+12）→ 向岑岚交付（+50）→ 生活 70 XP **Lv.2**，`maxHp 122`，HUD 生活行 Lv.2 |
| 战斗线 | 真实击败高地营地 2 游荡者 + 1 哨兵（首次各 +25、营地肃清 +60，交任务 +80）→ 战斗 215 XP **Lv.4**，攻击 28 / 生命上限 142；清营地时曾到 Lv.3（攻击 27 / 生命上限 140），交付后叠加为 28 / 142 |
| 武器战斗伤害实伤 | 空手真实 `J` 轻击 6 次命中 HP 降幅 `[16,15,15,15,15,23]`（含 1 次暴击）；装备逐风长剑（攻击 +7）后 6 次命中的**非暴击下限 ≥17 且高于空手非暴击上限**（规避 ±8% 浮动与 14% 暴击的随机性） |
| 装备与对比 | 物品详情显示名称、攻击 +7、词缀 锋锐/轻灵、装备后对比；装备后物品移出背包、背包 `equipment.weapon='gale-blade'`、属性即时刷新、`#btn-weapon-slot` 显示名称/属性；星辉短剑替换逐风长剑（槽位互斥、逐风长剑回包）、再换回；霜纹护符详情（防御 +3 / 生命 +14 / 体力 +6，守御/生息/沉稳）与装备后防御 6→9、生命上限 122→136、体力上限 108→114；点击 `#btn-equip-slot` 卸下 → 属性回落、`charm:null`、按钮显示未佩戴；满包 12/12 时卸下被拒（反馈「行囊已满，无法完成这次调整。」、属性不变、护符不丢），满包换护符成功（基础护符上身、霜纹护符回包）；丢弃 1 格后卸下成功、再装回霜纹护符；成长与装备叠加后攻击 28 / 防御 9 / 生命上限 142 / 体力上限 114 |
| 存档 v5 刷新恢复 | 手动保存 → `schemaVersion=5`；整页刷新后标题显示继续与存档摘要；继续后熟练度（三线 XP/等级/`claimedEvents`/`daily`）、双槽装备、背包、派生属性（攻 28 / 防 9 / 血 142 / 耐 114）、世界时钟、任务状态、HUD（探索 Lv.5 / 战斗 Lv.4 / 生活 Lv.2）全部恢复 |
| v1 注入迁移 | 注入 v1 存档刷新 → 迁移为 v5；默认成长（三线 Lv.1、空 `claimedEvents`、daily 全 0）、空背包与空装备槽、基础属性；到场触发广场地标后探索 25 XP |
| v3 注入迁移 | 注入 v3 存档（含基础护符已装备、药剂、HP 96、生活计数）→ 迁移为 v5；护符保留（防御 9 / 生命上限 130 / HP 96），成长默认，生活计数保留 |
| v4 注入迁移 | 注入 v4 存档（第 3 日 10:15、任务 ember 完成/highland 进行中、NPC talked）→ 迁移为 v5；世界时钟、任务、NPC 计数、装备保留；`proficiency.daily.day = 3`（按存档世界日） |
| 篡改 v5 清洗 | 注入篡改 v5（探索 50000/等级 -3、战斗 `'lots'`、生活 300、重复/伪造 `claimedEvents`、越界 daily、错误槽位装备、未知物品）→ 探索 1170 **Lv.10**、战斗 0 **Lv.1**、生活 300 **Lv.4**、`claimedEvents === ['quest:ember']`、`daily = {30,0,60}`、非法装备/物品丢弃、派生属性（maxStamina 118 / moveSpeed 4.48 / maxHp 126 / defense 7 / attack 18）；HUD 显示 Lv.10/Lv.1/Lv.4；满级后再加经验不越界 |
| 损坏存档拒绝 | 结构损坏 v5（`player.x='NaN'`、`camera:null`）与非法 JSON 载荷（非对象）均被安全拒绝：`hasCachedSave=false`、标题可点开始、新开局正常；控制台 0 错误 |

### 3.1 历史回归（`npm run regression`，173 / 173）

- 脚本 `scripts/browser-phase03d-regression.mjs`（由 `browser-phase03c-regression.mjs` 派生，仅改快照版本为 `phase03d-growth-equipment`、`schemaVersion 5`、证据前缀 `phase03d-reg-*`、文件名 `phase03d-regression.json`）；无头 Edge，1440×900、dpr 1；证据 `docs/evidence/phase03d-regression.json`（`passed=true`、173 checks、`consoleErrors=[]`、43 张截图）。
- Phase 02 主线（标题→序章→探索/疾行/跳跃/视角→三信标与星门→暂停/存档/声音→刷新恢复）保持通过。
- Phase 03-A 战斗全流程（F3、警觉、真实近战/重击/翻滚无敌帧/连击清场、刷新恢复、致死重生）保持通过。
- Phase 03-B 生活循环（背包/工作台/采集/制作/药剂/灯油/护符/休息/满包/迁移等）保持通过；期望随 D1/D2 行为演进修改 7 处：营地 toast 扫描全部 `.toast.good`；continue/respawn/药剂回血上限按派生 `maxHp` 计算；工坊配方数 3→6（原配方 ID 仍在）；药水满血拒绝前先设 HP 到 `attributes.maxHp`；护符段先记录成长后的基础属性作相对增量；休息体力等于 `attributes.maxStamina`。
- 历史证据校验：`scripts/browser-phase03c-e2e.mjs`、`scripts/browser-phase03c-regression.mjs` 与 `docs/evidence/phase03b-*`、`phase03c-*` 保持原样未修改；新回归截图全部写入 `phase03d-reg-*.png`。

### 3.2 测试辅助披露（QA helper）

- Phase 03-D E2E 仅用 `window.__EVERWORLD__` 做布景/读快照/注入存档：`teleport`、`grantItem`、`setPlayerHp`、`saveNow`、`getSnapshot` 以及 `awardProficiency`（仅用于验证未知事件忽略与满级不越界）；v1/v3/v4/v5 迁移与篡改通过向 IndexedDB + localStorage 注入原始存档后整页刷新完成，走真实解析/迁移/清洗路径。
- 核心路径全部走真实键盘/鼠标 + DOM：真实 `W` 移动、真实 `E` 交互/采集/对话、真实工坊双击制作、真实 `J` 轻击命中敌人取 HP 降幅、真实 `B` 背包/装备/卸下/丢弃、真实 `L` 札记关闭、鼠标点击槽位按钮、真实整页刷新。
- perf 脚本使用 `teleport` / `setWorldTime` / `setTimeScale` / `grantItem` / `resetEnemies` / `setPlayerHp` 仅布置阶段；所有帧统计来自可见窗口真实 rAF 与 `renderer.info`。

### 3.3 截图与证据清单（`docs/evidence/phase03d-*`，87 个文件）

- **Phase 03-D E2E（1 JSON + 12 PNG）**：`phase03d-e2e.json`；`phase03d-e2e-initial-hud.png`、`exploration-level2`、`weapon-equipped`、`equipment-both-slots`、`combat-level3`、`title-v5-continue`、`reloaded`、`v1-migrated`、`v3-migrated`、`v4-migrated`、`v5-sanitized`、`corrupt-rejected-newgame`。
- **历史回归（1 JSON + 43 PNG）**：`phase03d-regression.json` + `phase03d-reg-*.png`（43 张）。
- **有头性能（3 JSON + 21 PNG）**：`phase03d-perf-baseline.json`、`phase03d-perf-after.json`、`phase03d-perf-after-run2.json`；每次 7 张（`idle / explore / combat / life / daynight / dialogue / panel`）。
- **探针（3 JSON + 3 PNG）**：`phase03d-probe-opt1-batch{,-idle}`、`opt1-batch2{,-idle}`、`opt2-vendor{,-idle}`。
- 历史证据：`phase03c-*`、`phase03b-*`、`phase03a-*`、`phase02-*`、`phase01-*` 均未修改。

## 4. 有头真实渲染性能采样（`scripts/perf-phase03d.mjs`）

- 时间：baseline 16:43:23–16:45:27、after-run2 17:00:12–17:02:16、after 17:35:11–17:37:17（CST）；三份证据均 `passed=true`、`headless=false`、`consoleErrors=[]`、`gpuTimerSupported=false`。
- 方式：Playwright Core 启动**可见** Edge 159.0.4402.78 窗口，1920×1080、dpr 1；GPU `ANGLE (NVIDIA, NVIDIA GeForce RTX 5060 Laptop GPU ... Direct3D11 vs_5_0 ps_5_0, D3D11)`，WebGL2。
- 阶段：`idleOverview` 5 s → `exploration` 6 s → `combat` 7 s → `lifeSimulation` 12 s → `dayNightCycle` 9 s → `npcDialogue` 10 s → `longRun` 62 s（31 s 处跳至第 2 日 04:40，覆盖黄昏→夜晚→黎明→白昼，期间开关背包/札记）。
- 口径：`fps = frameCount / elapsedSeconds`（累加 rAF 间隔）；`frameMsAvg = mean(min(raw, 1000))`；P95 为 `ceil(0.95n)` 分位；每阶段 `fpsConsistency` 记录 `1000 / frameMsAvg` 与 `ratio` 供核对。

### 4.1 结构指标（默认 idle 视角，`idleRenderBreakdown`）

| 指标 | baseline | after | after-run2 |
| --- | ---: | ---: | ---: |
| Draw Calls | 1166 | **811** | 811 |
| meshes / visibleMeshes | 551 / 527 | 387 / 363 | 387 / 363 |
| shadowCasters | 339 | 204 | 204 |
| geometries | 543 | 379 | 379 |
| materials / textures | 142 / 4 | 142 / 4 | 142 / 4 |
| visibleTriangles | 339,506 | 339,506 | 339,506 |
| `sceneLoadMs` | 4106 ms | 3912 ms | 3658 ms |
| `wallTimeToPlayingMs` | 5626 ms | 5213 ms | 4892 ms |
| JS 产物（chunk 数） | 855.36 kB / gz 233.78（1） | 858.15 / 235.35（2） | 857.83 / 235.26（2） |

### 4.2 分阶段帧指标

| 阶段 | fps（baseline / after / run2） | 帧均 ms（同） | P95 ms（同） | CPU 均 ms（同） | Draw Calls（同） | 三角面（同） |
| --- | --- | --- | --- | --- | --- | --- |
| idleOverview | 213.9 / 149.4 / 184.6 | 4.25 / 6.41 / 5.51 | 4.3 / 8.4 / 8.4 | 3.16 / 5.73 / 4.74 | 1166 / 811 / 811 | 762,932 / 763,728 / 763,728 |
| exploration | 232.8 / 221.2 / 233.2 | 4.17 / 4.33 / 4.17 | 4.3 / 4.4 / 4.3 | 1.92 / 3.47 / 3.00 | 598 / 371 / 371 | 418,010 / 421,516 / 421,516 |
| combat | 218.7 / 181.3 / 191.5 | 4.81 / 5.89 / 5.47 | 4.3 / 8.3 / 4.3 | 1.85 / 3.30 / 2.79 | 574 / 310 / 322 | 415,516 / 412,240 / 413,182 |
| lifeSimulation | 217.0 / 177.6 / 186.7 | 4.17 / 4.65 / 4.31 | 4.3 / 8.4 / 4.3 | 2.18 / 3.94 / 3.64 | 616 / 457 / 457 | 419,464 / 421,292 / 421,292 |
| dayNightCycle | 229.8 / 204.5 / 219.7 | 4.81 / 5.22 / 5.13 | 4.3 / 4.3 / 4.4 | 2.14 / 3.68 / 3.25 | 603 / 404 / 404 | 424,804 / 426,258 / 426,258 |
| npcDialogue | 232.0 / 217.5 / 226.4 | 4.17 / 4.17 / 4.19 | 4.3 / 4.3 / 4.3 | 1.56 / 2.71 / 2.72 | 400 / 272 / 272 | 404,228 / 406,194 / 406,194 |
| longRun（62 s 末帧） | 238.1 / 212.5 / 179.4 | 4.33 / 4.60 / 6.26 | 4.3 / 8.3 / 8.4 | 3.65 / 3.69 / 4.91 | 1117 / 404 / 421 | 760,440 / 419,958 / 423,860 |

- **解读（如实）**：Draw Calls、网格、阴影投射体、几何体与默认视角三角面的变化是确定性的；fps / CPU / render 帧时间在同一构建两次运行之间波动 15–30%（idle 149.4 vs 184.6、longRun 212.5 vs 179.4），且 after 轮 CPU 时间普遍高于基线，说明存在外部负载/频率波动，**不能宣称优化提升了帧率或 CPU 性能**；`longRun` 末帧视角/位置与其他运行不同，不作为同口径对比。240 Hz vsync 量化使帧间隔呈 4.17/4.3/4.5/5.x/6.x/8.3 ms 离散档，`fpsConsistency.ratio` 0.805–1.127。
- GPU 帧时间 `null`（接口不可得）、GPU 显存 `null`。

### 4.3 长时运行内存（62 s）

| 运行 | 采样 | 前半均值 MB | 后半均值 MB | 差值 MB | min / max MB |
| --- | ---: | ---: | ---: | ---: | --- |
| baseline | 30 | 25.84 | 27.30 | +1.46 | 19.92 / 36.16 |
| after | 30 | 25.66 | 26.34 | +0.67 | 19.72 / 33.05 |
| after-run2 | 29 | 26.21 | 26.43 | +0.23 | 20.12 / 32.76 |

采用分段均值差而非“首值→末值”是因为 Heap 在 20–36 MB 间 GC 锯齿波动，单点差值受 GC 相位影响大。三份时间线覆盖黄昏/夜晚/黎明/白昼、战斗、采集、制作、对话与 UI 开关，未见持续单向增长；该结果不构成“内存已优化”的结论，只表示 62 s 内无泄漏信号。

## 5. 首次失败、根因与修复记录（Phase 03-D）

| 现象 | 根因 | 修复与复验 |
| --- | --- | --- |
| 回归中休息后 `player.stamina === 100` 而 `attributes.maxStamina === 108` | `player.ts` 旧常量 `STAMINA_MAX = 100`、`app.ts` 5 处 `player.stamina = 100`，派生体力上限未进入控制器 | 新增 `PlayerController.maxStamina` / `setMaxStamina(value, grantDelta)`；`syncEquipmentStats()` 同步；休憩/重生/读档改用派生上限；新增 `tests/player.test.ts` 4 项；E2E 增加 `player.stamina === 102` 断言；提交 `f819517`；全套复跑通过 |
| `renderBatch` 单测断言失败 2 次 | 合并后几何体数量与合并顺序/分桶预期不符（`directOnly` 与排除项） | 修正断言后 4 项通过 |
| 回归脚本 7 处期望失败 | D1 成长提高 `maxHp`/`maxStamina`、新增升级 toast、工坊配方 3→6 | 按派生值动态断言、toast 扫描全部 `.toast.good`、配方数改 6；复跑 173/173 |
| 有头 perf 同构建两轮 fps 差异大 | 240 Hz vsync 量化 + 本机外部负载/频率波动 | 保留 after 与 after-run2 两份真实证据并如实分析，不将波动写成优化成效 |
| E2E 装备满包换装边界 | 满包 12/12 时卸下被拒、换装可进行 | 断言按真实规则编写并通过（卸下拒绝 + 满包换护符成功 + 丢弃腾格后卸下成功） |

## 6. 未验证 / 不可夸大项

| 项目 | 状态 | 说明 |
| --- | --- | --- |
| GPU 帧时间 / 显存 | 不可得（`null`） | `EXT_disjoint_timer_query_webgl2` 未暴露；WebGL 无可可靠显存接口；未估算 |
| 优化后的 FPS / CPU 帧时间提升 | **无可信结论** | 同构建两轮运行差异大于前后差异；需要固定电源/负载连续 ≥3 轮取中位数 |
| 低端硬件 / 核显 / Firefox / Safari / 移动端 | 未验证 | 仅 Windows Edge 159 + RTX 5060 Laptop（无头与有头） |
| 真人完整试玩（新开局→三任务→满级→装备循环） | 未进行 | 全部为单测、无头 E2E、有头采样脚本驱动；手感、节奏、成长曲线与装备强度需用户人工试玩确认 |
| 成长数值长期平衡 | 未验证 | 当前内容约可得 800+ XP，Lv.10 需 1170 XP；曲线未经多轮游玩验证 |
| 首屏加载优化（`sceneLoadMs` 3.7–4.1 s） | 未做 | 着色器编译/合成器首帧为主，未做延后初始化 |
| NPC 剩余网格进一步合批 | 未做 | 材质/阴影标志各异，无法同桶合并 |
| 60 s+ 内存泄漏结论 | 仅 62 s 观察无信号 | 更长时长（≥3 分钟）与更多阶段未测 |
| 天气/季节、掉落/强化、NPC 关系、第二区域、货币经济、GitHub Pages | 未实现 | 见 `PHASE_04_PLAN.md` |
| CI 远程结果 | 见 §7 | 按真实 run 填写 |

## 7. GitHub 与 Actions 核验

- 仓库：`ghjxyc/Project-Everworld`（Public）。
- 历史：Phase 02/03-A/03-B/03-C 的 Actions 均成功（详见 `PROJECT_STATUS.md` 历史与 `PHASE_03D_REPORT.md` 引用）。
- Phase 03-D（开发分支 `feature/phase03d-growth-performance`，基于 `develop` `db3c4f9`）：
  - 开发提交：`38afc84`（D1）→ `dec917a`（D2）→ `56f23c8`（D3）→ `66ffee9`（D4 工具与基线）→ `1d33101`（静态合批）→ `2252cd7`（vendor 分包）→ `f819517`（maxStamina 修复）→ `86a25ef`（D5 脚本/证据/文档/版本 0.6.0）；feature 已推送至 `origin`，远端 SHA `86a25efc127310aaa2cd96902cb5529e599a3ce5`（feature 推送不触发工作流，工作流仅监听 push/PR 到 main/develop）。
  - 合并 `feature/phase03d-growth-performance` → `develop`：`--no-ff` 合并提交 **`6118a63715fbbbe7b064add02a0b07d57377d5ba`** 并推送；Actions **CI #19**（run `52495320139`，event push，branch `develop`，sha `6118a63`）→ **completed / success**，42 s，verify job 36 s。
  - 合并 `develop` → `main`：`--no-ff` 合并提交 **`2850eb10da2b4531d1c73cd2cd5f4a42d7236904`** 并推送；Actions **CI #20**（run `52497031172`，event push，branch `main`，sha `2850eb1`）→ **completed / success**，45 s。推送期间直连 github.com:443 两次超时，改用系统代理后成功；未使用强制推送。
  - PR：未创建远程 PR 记录（GitHub 表单需人工提交；沿用 Phase 03-C 的本地 `--no-ff` 合并 + 推送流程），CI 与远程 SHA 均已核验。
  - 收尾：本文件、`PROJECT_STATUS.md`、`PHASE_03D_REPORT.md` §8、`CHANGELOG.md` 的纯文档远程记录提交推送 `main` 后触发新的 CI run，并将 `develop` 快进同步到 `main`；最终 run 结果以 GitHub Actions 页面与最终阶段回复为准（不改变代码/证据/脚本）。
- 敏感信息：提交前执行 `git diff --cached --check`（修正回归脚本末尾多余空行）与密钥模式扫描（`ghp_*`、`github_pat_*`、`sk-*`、`AKIA*`、`PRIVATE KEY`）；文档说明行外的代码/脚本/JSON 无匹配；未提交 `.env`、令牌、密码或本机凭证。
## Phase 10-A（v1.3.0 开发中，2026-12-30）

- `scripts/experience-phase10a.mjs`（有头 Edge 159，1600×900，high）：三域脚本走查 **18/19**；唯一失败为 KI-45（夜间余烬休息点被岑岚交互占用）。证据：`docs/evidence/phase10a-experience.json` / `.log`、24 张 `phase10a-*.png`。
- 兼容性：本机仅 Edge 可实测；Chrome/Firefox/Safari/移动端/真实低端设备均未安装/无设备，记为未验证（`PHASE_10A_COMPATIBILITY_REPORT.md`）。
- 存档：刷新继续恢复 `schemaVersion=6`；GLB 加载状态：environment `glb`（reeds `glb`, lantern `glb`）、traveler/keeper/artisan `loaded`；无 console error/pageerror/失败请求。
- 证据等级：有头自动化，不是真人试玩；KI-42/KI-43 保持开放。
## Phase 10-B（v1.3.0 开发中，2026-12-30）

- `tsc` 0、ESLint 改动文件 0、Vitest **33 文件 / 326 项**（新增 `tests/phase10.test.ts` 3 项）、Vite build 成功。
- `scripts/phase10-e2e.mjs`（无头 Edge）：**7/7**（Toast 队列/去重/抢占/区域清理、KI-45 夜间休息竞争、天气曝光/雾乘数、无错误）。证据：`docs/evidence/phase10-e2e.json`。
- 湿地首入：`scripts/perf-phase10b.mjs` 3 次有头 Edge 1920×1080：基线中位最大帧 216.8ms（8.3/424.6/216.8），离屏预热试验无可靠收益已回退（KI-46）。证据：`docs/evidence/phase10b-wetland-entry-before2.json`、`after4.json`。
- 视觉：`scripts/visual-phase10.mjs` 生成 `phase10b-*.png`；AI 目检不等同真人验收。