# Phase 14-D 报告：结局演出打磨、性能基线重建与全量回归

> 日期：2026-12-30　版本：v1.7.0　证据目录：`docs/evidence/phase14-*`。
> 边界声明：下文所有测试与性能数字均来自自动化浏览器/脚本（headless 或 headed Edge 由脚本驱动），**不是真人试玩**；KI-42 保持 OPEN / `WAITING_FOR_USER_PLAYTEST`。

## 1. 结局演出打磨清单

| 项目 | 改动 | 文件 |
| --- | --- | --- |
| 章节标识 | `buildEndingView()` 新增 `chapter: '终章 · 长夜有灯'`；结局卡片 `#ending-chapter` 显示 | `src/game/app.ts`、`index.html`、`ui.ts` |
| 版本标识 | 副标题改为 `Project Everworld · v1.7.0 正式结局`；credits 改为 v1.7.0 | `app.ts` |
| 通关保存提示 | 新增 `continueHint: '通关标记已保存 · 世界已转入清晨，仍可自由探索三域'`（`#ending-continue-hint`） | `app.ts`、`index.html`、`ui.ts` |
| 分段演出 | `ui.showEnding()` 为段落/命运/统计设置 `--ending-delay` 分阶段延迟，重播 `ending-enter` 类；`hideEnding()` 移除类；`style.css` 新增金色晨曦 wash、卡片上浮、逐行显现 keyframes 与 `.ending-chapter`/`.ending-continue-hint` 样式 | `ui.ts`、`style.css` |
| 结局后世界 | `worldTime.ts` 新增 `ENDING_DAWN_MINUTE = 5*60+40`（属于 `dawn`）；`refreshDayNightEnvironment()` 在 `endingSeen` 时改按该分钟采样 dayNight；`getHudData()` 在 `endingSeen` 时把 `worldClockLabel` 设为“天明 · 长夜有灯”、`worldPhase` 设为 `dawn`；**不改原始存档 `worldTime` 时钟** | `worldTime.ts`、`app.ts` |
| 音效 | `triggerMainlineEnding()` 在 `playGateComplete()` 后追加 `playEndingDawn()`（黎明持续声层）；`audio.ts` 新增接口与实现 | `audio.ts`、`app.ts` |
| 诊断字段 | `getSnapshot()` 新增 `mainlineGuidance`、`bossBanner`、`ending{visible,chapter,subtitle,title,continueLabel,continueHint,credits}` | `app.ts` |
| 不变量 | 结局核心故事/正文/fates/stats 文案未改；触发条件仍为 `main-15` + 星门按 E；单次奖励；Continue 后自由探索；再次触门只 toast，不重开、不重复计数 | `app.ts`、`mainline.ts` |
| 自动化验证 | `phase14-e2e` 验证 overlay 的 chapter/v1.7.0/continueHint/ending-enter/dawn/15-15/endingCount=1；Continue 关闭后仍 dawn/HUD 天明/不重复发奖；再次触门不重开；保存刷新后 post-game dawn 状态恢复（26/26） | `scripts/phase14-e2e.mjs`、`docs/evidence/phase14-e2e.json` |

结局截图：`docs/evidence/phase14-e2e-ending.png`、`docs/evidence/phase14-perf-ending.png`。

## 2. 性能基线重建（v1.7.0）

- 脚本：`scripts/phase14-perf.mjs`（`npm run perf:phase14`），headed Edge、1920×1080、DPR 1、`--use-angle=d3d11` 等，`vite preview` 4173。
- 运行时间：2026-12-30T11:21:42Z（19:21 CST）；GPU：NVIDIA GeForce RTX 5060 Laptop GPU（ANGLE/D3D11，开发机）；浏览器 Edge 159.0.4402.78。
- 结果：**10/10 checks PASS**；`docs/evidence/phase14-perf.json`；截图 `phase14-perf-wetland.png`、`phase14-perf-wetland-combat.png`、`phase14-perf-boss-fight.png`、`phase14-perf-ending.png`。

| 场景 | FPS | p50 ms | p95 ms | p99 ms | max ms | >16.67ms 帧 | Draw Calls | Triangles | Geo | Tex | JS Heap MB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| title | 80.5 | 4.2 | 4.4 | 929.2 | 1000 | 4 | 357 | 325,198 | 596 | 75 | 33.54 |
| xinglan | 222.0 | 4.2 | 8.3 | 12.1 | 12.6 | 0 | 718 | 568,960 | 596 | 76 | 38.75 |
| wetlandExplore | 198.5 | 4.2 | 8.4 | 13.4 | 50.0 | 1 | 766 | 734,886 | 596 | 76 | 51.02 |
| wetlandCombat | 170.0 | 4.2 | 12.5 | 16.7 | 29.1 | 7 | 759 | 730,882 | 617 | 76 | 54.25 |
| frostveilExplore | 237.0 | 4.2 | 6.1 | 7.7 | 9.8 | 0 | 228 | 307,988 | 664 | 78 | 59.98 |
| frostveilCombat | 234.5 | 4.2 | 4.5 | 7.4 | 8.5 | 0 | 143 | 235,176 | 666 | 79 | 46.04 |
| ending | 223.1 | 4.2 | 4.4 | 8.5 | 79.2 | 2 | 149 | 276,326 | 597 | 78 | 44.20 |

**关键耗时**：
- `titleReadyMs = 1650`；`firstEnterMs = 1899`。
- `wetlandEnterMs = 926`（进入湿地场景切换耗时，scenario 记录）。
- `frostveilActiveMs = 52`、`frostveilReadyMs = 392`（霜垣冷加载到 active/ready）。

**资源差分**：基线 geo 596 / tex 76；战斗与结局后 geo 597 / tex 78（`baseGeo=596, baseTex=76, geo=597, tex=78`），处于 Phase 13 观察的 KI-41 小幅残留范围，无无界增长证据；本轮未新增资源泄漏点（Boss banner 为 DOM/CSS，结局动画为 CSS）。

**指标限制（如实记录，不估算）**：
- GPU 帧时间：当前浏览器/驱动未暴露 `EXT_disjoint_timer_query_webgl2` → `gpuFrameMs=null`。
- 显存：WebGL 不提供可靠查询；`vramMb=null`、`gpuMemoryMb=null`，不以估算代替。
- `title` 的 p99 929.2ms / max 1000ms 包含首载页面/世界加载抖动；其余场景 p99 ≤16.7ms，wetlandCombat 有 7 帧 >16.67ms（p99 16.7ms，170 FPS，均帧 5.88ms 级别仍流畅）。
- 证据仅适用本开发机/本浏览器/1920×1080，**不外推到低端 GPU、核显、Firefox/Safari、移动端或真实玩家设备**。
- 所有场景 `pageErrors/consoleErrors` 为 0。

**场景真实性**：`wetlandCombat` 实际进入 `boss-mire` 战斗并打到二阶段（JSON 记录 `phase2=true`，Boss hp 26/260 stagger）；`frostveilCombat` 实际进入 `boss-frost` 并到二阶段（hp 115/300）。`ending` 场景显示 dawn、credits 含 v1.7.0。

## 3. 全量回归结果（2026-12-30，当前代码/最新 dist）

| 套件 | 命令 | 结果 | 备注 |
| --- | --- | --- | --- |
| 统一 CI | `npm run ci` | PASS | ESLint 0、tsc 0、Vitest **39 文件 389 项全过**（含 `tests/phase14.test.ts` 9 项）、Vite build 成功（chunk >500kB 仅警告） |
| Phase 14 专项 E2E | `node scripts/phase14-e2e.mjs` | **26/26 PASS** | 引导/小地图/HUD 距离、渡口目标切换、对话 hint、幕切换 toast、真实 F 闪避、boss-gate intro/phase2/defeat banner、真实致死与 1.9s 重生保留 main-15、结局章节/v1.7.0/continueHint/dawn/15-15/endingCount=1、Continue 后不重开/不重复发奖、刷新恢复 dawn、无 console/page error |
| Phase 14 性能 | `node scripts/phase14-perf.mjs` | **10/10 PASS** | 见 §2 |
| Phase 13 全流程 | `npm run e2e:phase13` | **61/61 PASS** | 含结局/刷新/Continue/重复触门防重 |
| Phase 13 特殊 | `npm run e2e:phase13:special` | **26/26 PASS** | 存档兼容、支线、死亡重生、三 Boss 二阶段 |
| Phase 12 首小时 | `npm run firstHour:phase12` | **18/18 PASS** | — |
| Phase 12 兼容 | `npm run compat:phase12` | **20/20 PASS** | Edge 159.0.4402.78 |
| Phase 12 首屏 | `npm run firstScreen:phase12` | PASS | 3 次冷启 errors=0；titleInteractive ~1.50–1.53s；prewarm done ~2.7–3.0s |
| Phase 11 | `npm run e2e:phase11` | **28/28 PASS** | — |
| Phase 10 | `npm run e2e:phase10` | **12/12 PASS** | — |
| Phase 10-D 整合 | `npm run integration:phase10d` | **7/7 PASS** | — |
| Phase 09 | `npm run e2e:phase09` | **30/30 PASS** | — |
| Phase 08 | `npm run e2e:phase08` | **16/16 PASS** | — |
| Phase 08 fallback | `npm run e2e:phase08:fallback` | PASS | blockedRequests=2，status ready，程序化 fallback；consoleErrors 2 为被阻断资源请求（预期） |
| Phase 07-A | `npm run e2e:phase07a` | **21/21 PASS** | consoleErrors 2 为预期的被阻断资源请求 |
| Phase 07-B | `npm run e2e:phase07b` | **14/14 PASS** | — |
| Phase 07-D | `npm run e2e:phase07d` | **9/9 PASS** | — |
| Phase 06 回归 | `npm run regression:phase06` | **173/173 PASS** | 含采集/制作/装备/存档迁移/满包/死亡/重载等 |

## 4. 已知问题与观察口径

- **KI-42（OPEN，`WAITING_FOR_USER_PLAYTEST`）**：真人完整通关验收仍缺；本文件与 `phase14-e2e`/`phase14-perf` 均不得表述为真人体验结论；`phase14-perf.json` 的 `humanPlaytest=false`。
- **KI-41（观察）**：资源差分仍为小幅残留（geo 596→597、tex 76→78），与前几阶段同一量级；本轮无新增资源且无界增长证据，继续保持观察。
- **KI-46（观察）**：霜垣冷加载耗时 `frostveilActiveMs=52` / `frostveilReadyMs=392`；主线 Boss 不挂 PointLight 约束未破坏（本轮只新增 DOM banner/CSS 动效与 WebAudio 合成音）。
- **GPU 帧时间/显存不可得**：记录为 `null`，报告不估算。
- **性能脚本非真人**：有头 Edge 由脚本驱动；`title` 首载 p99 抖动与首屏预热相关，非持续帧率问题。

## 5. 结论

14-D 在不改结局核心文本与触发逻辑的前提下完成结局演出升级与结局后世界晨曦持久化；v1.7.0 性能基线与全量回归均已实际运行通过。下一步为文档回填、`package.json` 版本与脚本更新、Git 提交/合并/Pages 部署、线上探针与 annotated tag `v1.7.0`（见 `PHASE_14_FINAL_REPORT.md`）。
