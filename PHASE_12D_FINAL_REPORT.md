# Phase 12-D — 最终报告（v1.5.0：首小时体验定型、兼容性补测与体验优化）

- 阶段：Phase 12（12-A → 12-B → 12-C → 12-D 顺序执行）
- 日期：2026-12-30（Asia/Shanghai）
- 分支：`feature/phase12-first-hour-experience`（自 `develop@205bb26` 创建）
- 目标版本：`v1.5.0`（不覆盖 `v1.4.0` 及历史 Tag）
- 性质边界：全部为真实执行的自动化/本地/线上探针结果；**无真人试玩反馈、无 Safari/真实移动端/真实低端设备验证、无 GPU 时间/显存数据**。

## 1. 完成情况

| 子阶段 | 目标 | 结果 |
| --- | --- | --- |
| 启动审计 | 审计仓库、v1.4.0、Phase 11 交付与实现 | 已完成：`PHASE_12_AUDIT.md` |
| 12-A 真人试玩与反馈分析 | 解决 KI-42 | 自动化体验审查完成（`scripts/first-hour-audit-phase12.mjs`，18/18，含 3 张截图）；反馈/优先级/分析三份文档完成；**用户尚未真人试玩，KI-42 保持 `WAITING_FOR_USER_PLAYTEST`**；复用 Phase 11 试玩方案与模板 |
| 12-B 兼容性补测与设备适配 | 解决 KI-43 | Edge 159、Chrome for Testing 161、Playwright Firefox 162 无头自动化各 **20/20 PASS**；移动视口模拟 20/20（键鼠驱动，推荐 low）；Safari/真实移动端/真实低端设备 `NOT_TESTED`；触屏未实现；三份 12-B 报告完成 |
| 12-C 首小时体验优化 | 首小时自然进入核心玩法 | 修复 3 项：序章 Space/Enter 键盘推进；主委托世界目标指引 + HUD 距离行 + 小地图目标；接取/交付 Toast 当前目标/下一步。新增 `firstHour.ts`、9 项单测、18 项 E2E；三份 12-C 文档完成 |
| 12-D 首屏、整合与发布 | KI-44/KI-46/KI-41、全量回归、正式发布 | 统一首屏规范 v1（3 cold runs 基线）；KI-46 复测 3 runs；KI-41 120 s 长跑；16 场景性能；全量回归全通过；本地 CI PASS；`v1.5.0` 已发布：`main@7ec0329`、tag `v1.5.0`、CI `52713085525` / Pages `52713085644` success、线上探针 17/17（见 §6）；`PROJECT_PHASE15_ROADMAP.md` 建立 |

## 2. 代码变更

- 新增 `src/game/firstHour.ts`：`resolveQuestGuidance`（星岚驿主委托目标解析：NPC 实时位置 / 最近可用资源节点 / 工坊 / 营地 / 未巡查点位，含距离与枯竭标注）、`describeNextStep`（下一步文案）。
- `src/game/app.ts`：`getFirstHourGuidance`、HUD `questTracker.guidanceText`、`computeMinimapObjective` 主委托目标（不覆盖湿地日常）、接取/交付 Toast 增强、序章 `Space`/`Enter` 推进、调试快照 `quests.guidance`。
- `src/game/ui.ts`：`QuestTrackerView.guidanceText?`、`#quest-tracker-guidance` 更新与显隐。
- `src/game/wetlandStory.ts`：`MinimapObjective['source']` 增加 `'main-quest'`。
- `index.html`、`src/style.css`：追踪距离行元素/样式、序章提示文案补 Enter。
- 新增测试与脚本：`tests/phase12.test.ts`（9 项）、`scripts/first-hour-audit-phase12.mjs`、`scripts/browser-compat-phase12.mjs`、`scripts/first-screen-phase12.mjs`、`scripts/pages-phase12-live-probe.mjs`。
- `package.json`：版本 `1.4.0 → 1.5.0`；新增脚本 `firstHour:phase12`、`compat:phase12`、`firstScreen:phase12`、`pages:probe:phase12`。
- **未改**：存档 schema（`SAVE_VERSION=6` 不变）、快照版本（`phase08-visual`）、GLB/贴图/音频资产（仍 8 个 GLB）、三域地图边界/任务结构/敌人种类/经济/联机/账号/付费/社交；未新增第四地图。
- 文档：新增 `PHASE_12_AUDIT.md`、`PHASE_12A_*`×3、`PHASE_12B_*`×3、`PHASE_12C_*`×3、`PHASE_12D_*`（性能/回归/最终）、`PHASE_12_KI_STATUS.md`、`PROJECT_PHASE15_ROADMAP.md`；更新 `CHANGELOG.md`、`README.md`、`GAME_DESIGN_DOCUMENT.md`（§25）、`KNOWN_ISSUES.md`、`TEST_REPORT.md`、`PROJECT_STATUS.md`、`TASK_BOARD.md`。
- 证据：`docs/evidence/phase12-first-hour-audit.json` + 3 PNG；`phase12-compat-{edge,chrome,firefox,mobile}.json`；`phase12d-first-screen.json`、`phase12d-ki46.json`、`phase12d-soak.json`、`phase12d-perf.json`、`phase12d-reg-*.json` ×8；发布后 `phase12-pages-live.json` + 3 PNG（见 §6）。

## 3. 测试结果

- **本地最终 CI（版本 bump 1.5.0 后）**：ESLint 0、`tsc --noEmit` 0、Vitest **36 文件 / 366 项通过**、Vite build 成功（main 487.41 kB / gzip 168.60；three-vendor 632.93 / 156.63；gltf-loader 44.90 / 13.16；CSS 43.44 / 10.09）。
- **首小时自动化审查**：18/18 PASS（序章 Space/Enter→跳过；新档 guidance/小地图 keeper；真实 E 接取 ember、采草→沉霜木→工坊制作→交付→下一步高地；接取 highland→星风营地；湿地回退非 main-quest 且 guidance 隐藏；errors 0）。
- **兼容性**：Edge / Chrome for Testing / Firefox 无头各 20/20 PASS；移动视口模拟 20/20（仅键鼠驱动，不能证明触摸可玩）；errors 0。
- **全量回归（全部重跑）**：Phase 11 28/28、Phase 10 12/12、整合 7/7、Phase 09 30/30、Phase 08 16/16、Phase 08-C fallback PASS、Phase 07-D 9/9、Phase 06 173/173；证据 `docs/evidence/phase12d-reg-*.json`。
- 详见 `PHASE_12D_REGRESSION_REPORT.md`。

## 4. 性能数据

- **KI-44 统一首屏规范 v1（无头 Edge 1280×720 本地 preview，3 次冷启动中位概算，ms）**：HTML 11.8 / JS load 109.1 / boot→uiInit 1.0 / Three.js 初始化 836.4 / 场景初始化 1164.6 / 首次有效渲染 4896.9 / 标题可交互 2092.2 / 标题预热完成 4431.6 / GLB settled 11178.9 / 进入游戏首帧 12134.2；errors 0。**口径与 Phase 11 不同，不直接比较、不宣称提速/回归**；标题空闲预热保留。
- **KI-46**：3 次冷缓存首入 max 58.3 / 21.1 / 20.9 ms，>50 ms 帧 1/0/0，>100 ms 0/0/0，LongTask 0/0/0，预热后 max 53.9 / 18.6 / 16.3 ms；较 Phase 11 的 137.3 ms 明显下降，但冷缓存单帧 >50 ms 仍可复现，**保持观察**。
- **KI-41（120 s 长跑）**：82 轮 / 19,353 帧 / avg 160.3 FPS / p95 12.5 ms / max 529.1 ms；Heap 29.86→31.52 MB（无单调增长）；Renderer geo 383→432（首次湿地后平台期）tex 70→72 programs 46→48；scene live 差集 0；Frostveil scope 每轮卸载 live=0；3 帧 >100 ms 未归因；detached DOM 未测；**保持观察**。
- **16 场景有头 1080p**：avg FPS 77.8–235.5；p95 最高 21.8 ms；`archiveCaseHigh` 单帧 175 ms 未归因；画质切换同步 7.2–9.9 ms、切换后最大帧 12.5–12.7 ms、>100 ms 帧 0；console/page errors 0。
- **GPU 帧时间/显存**：全部 `null`（平台不可得）。
- 详见 `PHASE_12D_PERFORMANCE_REPORT.md`。

## 5. 存档兼容

- `SAVE_VERSION = 6` **未升版**；guidance 是运行时派生数据不持久化，不新增字段。
- 旧档 v1–v5 迁移、v6 默认/清洗逻辑未动；刷新/读档后按任务/背包/位置重算指引。
- 回归中 `phase11-e2e`（28/28）、`phase09-e2e`（30/30）、兼容脚本（IndexedDB v6 写/刷新恢复）与 Phase 06 回归（173/173）均通过。
- 12-B 兼容脚本在 Edge/Chrome/Firefox/移动模拟上均验证 IndexedDB v6 刷新恢复。

## 6. GitHub 发布状态（v1.5.0）

- **功能分支**：`feature/phase12-first-hour-experience` → `d736916`（feat(phase12) 主提交）+ `7ea8cc7`（线上探针脚本修正：显式拉取按需加载的霜垣 GLB）。
- **develop**：合并 `acc25d1`（merge: Phase 12 into develop），随后探针修正合并 `e7d79ad`；develop CI：`52712156244` success（`acc25d1`）、最终 `52712857903` success（`e7d79ad`）。
- **main**：合并 `02e3834`（merge: Phase 12 (v1.5.0) into main），探针修正合并 `7ec0329`（v1.5.0 发布提交）；main CI 最终 `52713085525` success、Deploy to GitHub Pages 最终 `52713085644` success（首次 `52712422105` success / `52712422159` success）。
- **Tag**：annotated `v1.5.0`，tag 对象 `c32a395` → `main` 合并提交 `7ec0329`（`7ec0329b96234415c7a0c7867d2891e0843530dd`）；未覆盖 `v1.4.0` 或任何历史 Tag。
- **线上探针**（`scripts/pages-phase12-live-probe.mjs`，目标 `https://ghjxyc.github.io/Project-Everworld/`，`startedAt 2026-12-30T08:37:07.604Z`）：**`passed=true`，17/17 项全部通过**（HTTP 200、graybox 404、无 console/page error、无失败请求、标题模式、schema v6、画质选择器 3 档+推荐行、设备画像 high、标题预热 `done` 3136.1 ms、序章 Space/Enter 推进并跳过、新档 guidance 含岑岚 + `main-quest`/keeper、接取 ember Toast 含当前目标、采草后转沉霜木、工坊制作指引、刷新后继续游戏恢复 ember craft + 星辉草 ≥2 + tutorial move、8 个 GLB 全 HTTP 200（6 个在首小时流程中实际请求，霜垣 2 个由探针显式 HTTP 拉取核验）、灰色盒未发布 404）。
- **探针证据**：`docs/evidence/phase12-pages-live.json`、`phase12-pages-live-title.png`、`phase12-pages-live-guidance.png`、`phase12-pages-live-ember.png`（本回填提交）。
- **诚实注记**：第一次线上探针因只统计浏览器网络请求、未包含按需加载的霜垣 2 个 GLB 而返回 `glbHttp200AllEight=false`（其余 16 项均通过）；随后修改探针对按需 GLB 做显式 HTTP 200 核验，按 feature→develop→main 流程重新合并并通过 CI/Pages 后复跑，最终 17/17。
- 本地最终 CI（bump 1.5.0 后）与线上 CI 一致：ESLint 0 / tsc 0 / Vitest 36 文件 366 项 / Vite build 成功。

## 7. 遗留问题与风险

- **KI-42 真人试玩：`WAITING_FOR_USER_PLAYTEST`**。12-A 只完成自动化审查；用户未提供真人反馈/截图，未关闭。
- **KI-43 仍开放**：Edge/Chrome for Testing/Firefox 无头自动化 PASS；触屏控制未实现（`input.ts` 仅键鼠/指针），真实移动端**不可正常游玩**；Safari、真实移动端、真实低端设备 `NOT_TESTED`。
- **KI-44 口径已统一并建基线，观察**：无有头真机对照；未做首屏优化（保留预热）。
- **KI-46 观察**：冷缓存 run1 单帧 58.3 ms（无 LongTask）；较 Phase 11 改善但未彻底关闭。
- **KI-41 观察**：120 s 长跑平台期、卸载 0、场景差集 0；detached DOM 未测、3 帧 >100 ms 未归因。
- **未归因异常**：`archiveCaseHigh` 单帧 175 ms；soak max 529.1 ms（3 帧 >100 ms）。
- **范围缺口（面向 Phase 15）**：无完整跨三域主线推进到结局的剧情/正式结局；Boss/精英/成长平衡未完成；重要 NPC 结局后内容未齐。见 `PROJECT_PHASE15_ROADMAP.md`。
- **触屏/移动端范围**：是否在 Phase 15 前做触屏适配需用户决定；默认建议不挤占主线/结局资源。

## 8. 验证等级

| 维度 | 等级 | 说明 |
| --- | --- | --- |
| 功能正确性（首小时指引/接取交付/序章键盘） | **B** | 真实构建 + 单测 9 项 + 浏览器 E2E 18/18 + 全量回归通过 |
| 兼容性 | **B（Edge/Chrome for Testing/Firefox 无头自动化）**；C（移动视口模拟，仅键鼠）；Safari/真实移动/低端 **未验证** | 20/20 各浏览器；不代表真实设备可玩 |
| 性能 | **B（本机有头 Edge 1080p + 无头首屏冷启动自动化）** | GPU 帧时/显存不可得；无低端硬件 |
| 资源治理 | **B-** | 120 s 长跑平台期；detached DOM 未测 |
| 视觉/主观体验/首小时手感 | **D（未真人）** | 仅截图与代码审查；等待 KI-42 |
| 发布与线上 | **A（线上探针 17/17 通过 + CI/Pages success）** | 真实 GitHub Actions/Pages 部署与线上探针；桌面 Chromium 系线上验证 |

## 9. 下一步建议（Phase 13 方案：v1.6.0 — 核心玩法与完整剧情）

**核心目标**：让“开场 → 三域主线 → 正式结局”第一次成为一条可自动化验证的完整流程，同时补强战斗/成长/Boss。不新增第四地图，不做联机/经济/账号/付费/社交，不重写底层架构。

1. **主线剧情顶层设计（13-A）**：定义三幕主线——星岚驿开场（驿火/守望）→ 沉星渡湿地（调查沉星渡异常/旅者失踪线索）→ 霜垣盐原（盐镜/旧匣/观测台真相）→ 结局（星门/归途抉择），串联现有 3 主委托、湿地/霜垣区域链与 3 条跨区委托为一条 `mainline` 任务状态机；输出 `PHASE_13A_MAIN_STORY_DESIGN.md`、主线任务图、关键节点/奖励/存档字段设计与结局脚本。
2. **完整主线任务闭环（13-B）**：新增 `mainline.ts` 状态机（阶段/前置/触发/完成/终局），任务追踪/见闻录/小地图/NPC 对话/奖励统一接入；新增 2–4 个关键主线节点任务、1 个终局章节与正式结局流程（结局画面/制作名单/通关存档标记/可继续探索）。
3. **Boss 与精英战斗（13-C）**：每个区域至少 1 个精英变体 + 1 个分阶段 Boss（共 3 个 Boss：湿地、霜垣、终局守关），复用现有敌人/技能/动画框架与常驻点光约束，禁止破坏湿地 shader 预热/KI-46 修复；平衡数值与掉落，确保非联机可击败。
4. **成长与装备平衡（13-D）**：整理等级/技能点/装备/消耗品曲线，补齐装备获取与升级循环；主线奖励与成长关联；确保不用刷也能通关，避免数值墙。
5. **重要 NPC 弧线与支线结局（13-E）**：给岑岚/云朔/闻砚等关键 NPC 补主线相关对话分支与结局后状态；1–2 条关键支线；见闻录新增对应条目（增量字段，存档 v6 或 v7 带迁移，默认/清洗/旧档测试）。
6. **自动化全流程通关脚本 + 回归（13-F）**：新增 `scripts/phase13-full-run.mjs` 从新档开场自动推进到结局（允许传送/辅助但不跳过主线逻辑），验证任务状态机、Boss、结局、通关存档与刷新恢复；全量历史回归；发布 v1.6.0 并更新 `PROJECT_PHASE15_ROADMAP.md`。
7. **并行可做（低成本高价值）**：若用户提供真人试玩反馈，优先把反馈转成修复并纳入 13-A 前的体验修补；触屏适配/真实低端/Safari 作为独立范围，除非用户明确列入 Phase 15 硬目标，否则延期到 Phase 16。

**Phase 13 完成判据**：在真实构建上用自动化从新档沿主线走到正式结局并回到可继续探索/通关存档；3 个 Boss 可在正常难度击败；成长曲线完成一次合理通关；无阻断 Bug；本地 CI + 全量回归 + 线上探针通过；真人完整通关仍按计划在 Phase 15 验收（可提前在 Phase 13 后安排一次真人试玩）。

**延期（不进入 Phase 13）**：第四地图、联机/社交/账号/复杂经济/付费、渲染管线重写/ECS 重构、动态分包首屏优化、移动端触屏与低端专项（除非用户改变范围）。
