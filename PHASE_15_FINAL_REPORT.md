# Phase 15 最终报告 — 全面修复与代码质量审计（v1.8.0）

> 日期：2026-12-30 ~ 2026-12-31（Asia/Shanghai）　基线：**v1.7.0**　目标/发布：**v1.8.0**　存档：`SAVE_VERSION = 6`（未升版，旧档兼容）　原创 GLB：仍 8 个　地图：仍三片
>
> **边界声明**：本报告里的全部测试、截图与线上探针均来自**自动化脚本**（Vitest 单测 + 无头 Edge 浏览器脚本 + GitHub Actions/Pages + 线上探针），**不是真人试玩，也没有真人复验**。真人试玩反馈的问题根因已从代码层定位并修复，但“体感是否消失”仍需真人复验；`KI-42`（真人完整通关）保持 **`WAITING_FOR_USER_PLAYTEST`**，Phase 15 第一门禁仍未满足。
>
> 本报告是五份 Phase 15 报告的总入口，细节分别见：`PHASE_15_A_REPAIR_REPORT.md`（A–G 修复）、`PHASE_15_FULL_CODE_AUDIT.md`（全项目审计）、`PHASE_15_BUG_TRACKER.md`（21 项缺陷 + 6 项残留风险）、`PHASE_15_REGRESSION_REPORT.md`（测试与回归）。

## A. 发布记录（Git / CI / Pages / 线上探针 / Tag）

**实际发布记录（2026-12-30 16:10Z ~ 16:17Z，即北京时间 2026-12-31 00:10 ~ 00:17）**

- 分支工作流：自本地 `develop`（`0ac6b83`）新建 `feature/phase15-quality-repair` → push → 合并 develop → 合并 main；未强制推送、未覆盖历史 tag、未改动已有提交。
- 提交链：
  - feature 功能提交 `7a32286`（"fix(phase15): repair A-G feedback, full code audit and v1.8.0 docs"，37 files：18 M + 19 A，含 `PHASE_15_A_REPAIR_REPORT.md` / `PHASE_15_FULL_CODE_AUDIT.md` / `PHASE_15_BUG_TRACKER.md` / `PHASE_15_REGRESSION_REPORT.md`、`src/game/dialogueKeys.ts`、`tests/phase15.test.ts`、`scripts/phase15-e2e.mjs`、`scripts/phase15-history-regression.mjs`、`scripts/pages-phase15-live-probe.mjs`、`docs/evidence/phase15-e2e.json`、`phase15-history-regression.json`、10 张 `phase15-{title,hud}-*.png`）。
  - develop 合并提交 `9e8cec1`（"merge(phase15): feature/phase15-quality-repair into develop"）→ develop CI run `52788959980` **success**（created 2026-12-30T16:12:55Z，updated 16:14:03Z）。
  - main 合并提交 `5600abc`（"merge(phase15): develop into main for v1.8.0"）→ main CI run `52789290689` **success**（created 16:14:41Z，updated 16:15:52Z）；Deploy Pages run `52789290701` **success**（created 16:14:41Z，updated 16:16:16Z），对应 GitHub Pages 环境部署。
  - main 发布记录提交 `76baeae`（"docs(phase15): add final report and record v1.8.0 release CI, Pages and live probe results"：本报告 + `docs/evidence/phase15-pages-live.json` 与 3 张探针截图），其上打 annotated tag `v1.8.0`（tag 对象 `dba64d5`）；随后 main 上提交 `f56e1c4`（"docs(phase15): record annotated tag object for v1.8.0"，仅回填 tag 对象 id，不改代码/证据）→ main CI run `52790029340` **success**、Deploy Pages run `52790029405` **success**（均对应 `f56e1c4`）。
  - develop 同步提交 `c7039ac`（"merge(phase15): sync main release record into develop"）→ develop CI run `52790430783` **success**；发布后 `git ls-remote` 复核：`main=f56e1c4`、`develop=c7039ac`、`feature/phase15-quality-repair=7a32286`、annotated tag `v1.8.0` 对象 `dba64d5` 指向 `76baeae`（`v1.8.0^{}`），历史 tag `v1.6.0`/`v1.7.0` 未变；线上 bundle 仍为 `main-Bnqplxna.js` 且含 `v1.8.0 正式结局`。
- 版本：`package.json` `1.8.0`；新增 scripts `e2e:phase15`、`regression:phase15:history`、`pages:probe:phase15`；结局版本副标题与制作名单版本 `v1.7.0 → v1.8.0`；`SAVE_VERSION` 保持 `6`。
- 线上探针：`node scripts/pages-phase15-live-probe.mjs` 对 `https://ghjxyc.github.io/Project-Everworld/` 运行 → **23/23 checks 全部 true，`passed: true`**（`startedAt: 2026-12-30T16:16:38.955Z`；证据 `docs/evidence/phase15-pages-live.json` + 截图 `phase15-pages-live-title.png`、`phase15-pages-live-mainline.png`、`phase15-pages-live-confirm.png`；控制台日志 `docs/evidence/phase15-pages-live.log` 未入库，因 `.gitignore` 忽略 `*.log`）。23 项检查：`httpOk`（HTTP 200；`graybox.html` 404 → `grayboxNotPublished`）、`noConsoleErrors` / `noPageErrors` / `noFailedRequests` / `noNativeDialogs`（均为 0 次/0 条）、`titleMode`（title “Project Everworld · 星岚驿”）、`schemaV6`、`bundleV180`（线上 main bundle 含 `v1.8.0 正式结局`）、`freshMainlineDefaults`、`compassVisibleWithLabel`（`#objective-compass` 可见并带目标文字，如“岑岚 · 约 5 m”）、`nameplatesDomPresent`、`keeperNameplateVisible`、`guidanceMain06`（`wetland-entry` (0,68) + 小地图 `main-quest` + HUD“最近目标：南坡缺口 · 沉星渡渡口 · 约 18 m”）、`mainlineDialogueStart`（真实点击岑岚“星岚的异象”进入 `main-05`，clicked=2）、`dialogueKeyBadges`（`.dialogue-choice-key` 序号徽章）、`eliteGroveSpawned`、`restartConfirmInGame`（`#confirm-dialog` 游戏内确认框，非原生弹窗）、`restartCancelPreservesSave`（Esc 取消保留存档，`#btn-continue` 存在）、`reloadRestoresMainline`（刷新后恢复 `main-05` playing）、`bossBannerDomPresent`、`endingV180MarkupPresent`（结局章节标题《长夜有灯》/ 继续提示存在）、`glbHttp200AllEight`（8 个 GLB 名全部 HTTP 200，共记录 16 条 200 响应）。
- Tag：annotated tag `v1.8.0`（tag 对象 `dba64d5`，指向发布记录提交 `76baeae`；合并提交 `5600abc`；历史 tag `v1.2.0` … `v1.7.0` 未覆盖）。
- develop 同步：main 的发布记录提交已合并回 develop（见上 `c7039ac`）。

## B. 指令执行对照

| 任务书要求 | 实际完成 | 证据 |
| --- | --- | --- |
| A 输入焦点与游戏状态 | 统一 `restoreGameplayInput()` + `resetState()/clearTransientQueue()/isEnabled()`；覆盖对话结束/暂停恢复/继续探索/进入游玩/关闭结局/窗口失焦/可见性切换/Pointer Lock 变化；对话数字键 1–9（含小键盘）；260 ms 选项武装延迟仅拦可信鼠标点击 | `PHASE_15_A_REPAIR_REPORT.md` A、`phase15-e2e` A1–A9、`tests/phase15.test.ts` |
| B 存档与恢复 | 重写 `storage.ts`（ISO 时间戳比较、主备取新、同步镜像 `saveSync` + 外部写入保护、`loadFallback`）；`pagehide/visibilitychange(hidden)` 先同步落盘；自动存档用真实 dt 且 20 s 节流；`buildSaveGame()` 净化异常姿态/相机/时间；`SAVE_VERSION` 仍 6 | `PHASE_15_A_REPAIR_REPORT.md` B、`phase15-e2e` B1–B3、`tests/phase15` 存档镜像 4 项、`phase06-regression` 旧档/损坏档 173/173 |
| C 采集交互 | `moveArmed`/`shouldCancelGatherForMove` 修复“按住 W 被当新移动取消”；专项教学提示优先；完成即清提示+冷却；已采尽节点显示置灰再生提示；HUD 即时刷新 | `interactionRules.ts`、`tutorial.ts`、`ui.ts`、`app.ts`；`phase15-e2e` C1–C6；`tests/phase15` 5 项 |
| D 开局提示与导航 | 开局目标卡与追踪条统一（仅“主线未开始且尚无信标进度”时以 tracker 为唯一目标，开始信标路线后恢复旧目标与 pips）；旅途小笺冷却 16 s/展示 6.5 s/避让中央视野/采集休息死亡治疗中不弹；`#objective-compass` 单箭头方向（<2.5 m 隐藏）；小地图对比与箭头加强；NPC 头顶名牌（24 m 内可见） | `phase15-e2e` D1–D3 + 5 分辨率布局；`browser-phase06-regression` 173/173 |
| E HUD 与分辨率适配 | `@media (max-height:560px)` 紧凑布局（非单分辨率坐标补丁）；640×400 / 800×500 / 1024×768 / 1280×720 / 1920×1080 标题页与 HUD 均无重叠、按钮 `elementFromPoint` 可点；次要面板折叠隐藏 | `phase15-e2e` 10 项布局；`docs/evidence/phase15-title-*.png`、`phase15-hud-*.png` |
| F 重开流程 | 游戏内 `#confirm-dialog`（标题/后果说明/确认“覆盖并重新开始”/取消“保留存档”）；默认聚焦取消、Esc/点遮罩取消、Enter 仅确认键聚焦时生效；`window.confirm` 不再使用 | `phase15-e2e` F1–F4；线上探针 `restartConfirmInGame`/`restartCancelPreservesSave` |
| G 昼夜时间 | 先测后改：`tests/phase15` 10–144 FPS 一致性 + 文档化旧 0.05 s 钳制在 10 FPS 减半；只修低 FPS 时钟变慢（独立 `rawClockDt = clamp(rawDt,0,0.25)`，仅 playing 且无覆盖层推进）与暂停残留；**30 分钟昼夜基线与 `DEFAULT_TIME_SCALE=0.8` 不改** | `tests/phase15` 2 项、`phase15-e2e` A9、`app.ts`/`worldTime.ts` |
| 全项目代码审计（3.1–3.3） | 扫描全部 77 个运行期源文件（约 3.5 万行，20+ 系统）；登记 **21 项缺陷**（P0×0、P1×6、P2×13、P3×2）全部修复并回归；6 项残留风险 P15-R01..R06；非缺陷项与判定理由单列 | `PHASE_15_FULL_CODE_AUDIT.md`、`PHASE_15_BUG_TRACKER.md` |
| 测试（4.1–4.4） | CI（ESLint 0 / tsc 0 / Vitest 40 文件 403 项 / build 成功）；`phase15-e2e` 35/35；历史回归 15 套件 15/15；线上探针 23/23 | `PHASE_15_REGRESSION_REPORT.md`、`docs/evidence/phase15-*.json` |
| 发布（五） | feature → develop → main 合并推送；CI/Pages 成功；线上探针通过；annotated tag `v1.8.0`；main 记录同步回 develop | 本报告 §A |
| 文档（六） | 新建 5 份 `PHASE_15_*`；更新 README、CHANGELOG、GAME_DESIGN_DOCUMENT、docs/PERFORMANCE.md、KNOWN_ISSUES、TEST_REPORT、PROJECT_PHASE15_ROADMAP | 仓库文档、§A 提交链 |

## C. 真人反馈问题：修了哪些、哪些未能稳定复现

**已修复（20 项反馈问题，全部有专项测试）**

| 反馈组 | 修复的问题（对应 Bug ID） |
| --- | --- |
| A 输入焦点与状态 | 对话后键盘输入失效 / Esc 无法用 / 游戏时间冻结 / 暂停→继续焦点异常（P15-01）；继续后被残留暂停队列立刻再暂停（P15-02）；数字键 1–9 选对话（P15-03）；鼠标双击误选对话选项（P15-04） |
| B 存档与恢复 | 镜像新旧比较永远判旧（ISO 字符串 vs number）（P15-05）；退出页面仅异步落盘 + 乱序异步写覆盖较新镜像 → 行程 50m→43m 回退 / 时间回退（P15-06）；自动存档计时用被钳制的模拟 dt 导致滞后（P15-07）；死亡/半空/越界/覆盖层打开时异常玩家与相机姿态被保存（P15-08） |
| C 采集交互 | 按住 W 开始采集被立刻取消（“需要连续按键才成功”）（P15-10）；通用 interact 教学抢占采集专项提示（“按 E 只弹教程”）（P15-11）；采集后教学提示残留 + HUD 计数滞后（P15-12）；站在已采尽节点旁无反馈（P15-21） |
| D 开局提示与导航 | 旅途小笺自动隐藏无冷却、居中、在通道中也弹（P15-13）；开局双目标冲突 + 旧信标 pip 残留（P15-14）；最近目标缺方向箭头（P15-15）；小地图可读性差（P15-16）；NPC 名牌不醒目（P15-17） |
| E HUD/分辨率 | 640×400 HUD 面板相互遮挡；800×500 标题页底部文字与画质卡重叠（P15-18） |
| F 重开流程 | 重开依赖 `window.confirm`（P15-19） |
| G 昼夜时间 | 世界时钟复用 0.05 s 模拟钳制 → 低于 20 FPS 时昼夜推进变慢（P15-09）；30 分钟基线未改 |

**未能逐次稳定复现的（如实说明）**

- A 组中“**偶尔**失效 / **偶尔**冻结”这类偶发体感：自动化环境无法逐次复现“偶发”本身，本轮通过代码审计定位到可解释的根因（恢复路径不统一、`pauseQueued` 残留、焦点留在隐藏按钮、Pointer Lock 未重捕获、低 FPS 时钟变慢），并用专项 e2e A4–A9 覆盖修复后的确定性行为。**这些属于“根因已修、体感待真人复验”，不宣称“真人已不再遇到”。**
- “鼠标点击可能误选其他对话选项”：自动化只能复现“选项刚渲染 260 ms 内的真实鼠标点击被忽略”（A2），真人快速双击的场景未由真人复测。
- 其余问题（数字键 1、双目标、小笺连弹、矮屏重叠、重开确认框、采集取消、存档回退、相机异常保存）均有稳定可复现路径，已修并有自动化覆盖。

> 详细根因与代码位置见 `PHASE_15_A_REPAIR_REPORT.md` §0 总表与 `PHASE_15_BUG_TRACKER.md` P15-01..P15-19、P15-21。

## D. 全项目代码审计：新发现了哪些 Bug、修了哪些

- 审计对象：`src/` 下全部运行期代码（主循环、渲染/场景、玩家控制、输入、相机、交互、战斗、Boss AI、NPC、任务、背包、采集、制作、成长、装备、存档、时间、UI、HUD、地图、资源加载、GLB、音效、特效、区域切换、结局、性能、初始化/销毁），共 77 个源文件约 3.5 万行；不依赖 Lint/TS 作为结论，逐系统做逻辑审读。
- 结论：**登记 21 项缺陷，无一为 P0**；其中 20 项是真人反馈问题的代码级确认（P15-01..P15-19、P15-21），**审计独立新发现 1 项：P15-20 [P3] `resetForNewGame()` 未重置 `saveAnchor`**（新档首个存档若玩家尚未落地会继承上一局锚点）→ 已修（`saveAnchor` 复位为出生点）。
- 已修复：21 / 21。每项含编号、等级、文件、模块、触发条件、根因、影响、修复方案、是否已修、回归测试，字段完整见 `PHASE_15_BUG_TRACKER.md`。
- 审计明确**未发现**：新的主线无法继续、Boss 阶段/奖励错误、支线重复奖励、结局重复触发、刷新后结局丢失、结局后无法探索、重复事件监听、未处理 Promise 崩溃等问题；并单列了“检查过但判定非缺陷”的清单（一次性 `addEventListener`、15 处短时 `setTimeout`、单处 `JSON.parse` 已 `try/catch`、`localStorage`/`IndexedDB` 均有保护等），不把代码风格当 Bug、不凑数。
- 未修复但已登记的风险：见 §E。

## E. 仍然存在的风险（P15-R01..R06）

| 编号 | 等级 | 风险 | 现状 / 后续 |
| --- | --- | --- | --- |
| P15-R01 | P2 | 真人完整通关仍未发生（KI-42） | `WAITING_FOR_USER_PLAYTEST`；本轮只有自动化证据；见 §H |
| P15-R02 | P2 | 浏览器/设备覆盖（KI-43）：Safari、真实移动、低端设备、触屏未测 | 仅在本地 Windows 11 + Edge 验证；属后续专项 |
| P15-R03 | P3 | 本轮未重建性能基线（KI-48） | 未改渲染逻辑与资源数量，新增仅为 DOM/CSS；FPS 数据仍引用 v1.7.0 基线，未跑 `phase14-perf`/有头采样 |
| P15-R04 | P3 | 资源小幅残留（KI-41/44/46 观察） | Phase 14 基线 geo 596→597、tex 76→78；首屏/霜垣首次进入耗时为观察项，不宣称零泄漏 |
| P15-R05 | P3 | 矮屏（640×400/800×500）观感未经真人目视（KI-47） | 仅自动化布局命中检查 + 截图 |
| P15-R06 | P3 | 历史脚本 `phase13-full-run` 精英前摇采样时序波动（KI-49，仅测试脚本，非游戏缺陷） | 4 次运行 2 次 61/61、2 次 60/61（缺 1 项前摇采样）；同类检查在 `phase13-special-e2e` 26/26 通过；未改历史脚本 |

## F. 自动化测试与浏览器测试结果

**基础检查（`npm run ci`，最终代码）：** ESLint 0 error / 0 warning；`tsc --noEmit` 0 error；Vitest **40 文件 / 403 项全部通过**（新增 `tests/phase15.test.ts` 14 项，原 389 项不变）；Vite build 成功（main 550.45 kB / gzip 190.14；three-vendor 632.93 / 156.63；gltf-loader 44.90 / 13.16；CSS 52.57 / 12.08）。

**Phase 15 专项 e2e（`scripts/phase15-e2e.mjs`，无头 Edge + `vite preview` 127.0.0.1:4173）：35/35 PASS，consoleErrors=0**，证据 `docs/evidence/phase15-e2e.json` + 10 张截图。分组：分辨率布局 10（E）、开局提示与导航 3（D1–D3）、采集 6（C1–C6）、输入焦点与状态 9（A1–A9）、存档与恢复 3（B1–B3）、重开确认框 4（F1–F4）。

**全量历史回归（`scripts/phase15-history-regression.mjs`，最终一次运行 15/15 套件 exit 0，约 11 分钟）：**

| 套件 | 耗时 | 结果 |
| --- | ---: | --- |
| phase14-e2e（Phase 14 专项） | 43.3 s | ✅ 26/26 |
| phase13-full-run（开场→正式结局全流程） | 100.5 s | ✅ 61/61 |
| phase13-special-e2e（迁移/支线/精英/Boss/死亡/刷新） | 102.1 s | ✅ 26/26 |
| first-hour-audit-phase12 | 27.0 s | ✅ 通过 |
| browser-compat-phase12 | 24.9 s | ✅ 通过 |
| first-screen-phase12（3 次冷启动） | 44.5 s | ✅ 通过（titleInteractive 1.58–1.90 s，errors=0） |
| phase11-e2e | 35.6 s | ✅ 通过 |
| ki46-phase11d | 50.9 s | ✅ 通过（首入 max ≤ 20.8 ms，>50 ms 0 次，LongTask 0） |
| phase10-e2e | 29.3 s | ✅ 通过 |
| browser-phase09-e2e | 39.3 s | ✅ 通过 |
| browser-phase08-e2e | 25.5 s | ✅ exit 0 |
| browser-phase07a-e2e | 25.2 s | ✅ exit 0 |
| browser-phase07b-e2e | 19.0 s | ✅ exit 0（passedCount 14） |
| browser-phase07d-e2e | 15.8 s | ✅ exit 0 |
| browser-phase06-regression（Phase 03/06 回归） | 145.1 s | ✅ 173/173 |

- 历史测试适配（未删除任何历史测试）：仅 `scripts/phase14-e2e.mjs` 第 173 行版本字面量断言 `v1.7.0 → v1.8.0`；`phase14-perf` 未改未重跑；其余历史脚本未改动。`phase13-full-run` 的精英前摇采样波动（R06）如实登记、未放宽断言。
- 迭代期间回归真实抓到的两处回归：① 260 ms 选项武装延迟初版误拦编程式 `.click()` → 改为仅拦 `event.isTrusted`（真人双击仍被拦，A2 改用真实 `page.mouse.click` 验证）；② 初版开局目标统一范围过宽吞掉旧信标流程 HUD、且 `pagehide` 同步镜像覆盖外部注入测试档 → 收窄为“尚无信标进度”条件 + `saveSync` 外部写入保护，最终 173/173。证据 `docs/evidence/phase15-history-regression.json`（逐套件 exitCode/耗时/输出尾部）。

**浏览器测试与真人的区别**：以上均为无头 Edge 自动化（键盘/鼠标为注入事件、视口为模拟、布局为命中检测 + 截图），不含真人手感、真实观感、真实设备差异与长时游玩；结局覆盖来自 `phase13-full-run`/`phase14-e2e` 自动化脚本，**不是真人通关**。历史证据目录下的旧 `docs/evidence/*` 未被本轮覆盖（回归中被覆写的旧文件已全部还原）。

## G. 线上部署结果

- GitHub Pages 部署：Deploy run `52789290701` **success**（2026-12-30T16:16:16Z 完成）；线上 `https://ghjxyc.github.io/Project-Everworld/` HTTP 200，线上 bundle 已含 `v1.8.0 正式结局`（`bundleV180: true`）。
- 线上探针 `scripts/pages-phase15-live-probe.mjs`：**23/23 PASS，`passed: true`**，2026-12-30T16:16:38.955Z 运行；证据 `docs/evidence/phase15-pages-live.json` 与 `phase15-pages-live-title.png` / `phase15-pages-live-mainline.png` / `phase15-pages-live-confirm.png`（随 main 发布记录提交入库）；详见 §A 探针条目。
- `graybox.html` 返回 404（未发布）。

## H. 仍需要真人验证的事项（KI-42）

1. **A–G 修复后的体感复验**：对话结束/暂停继续后键盘、Esc、WASD、Pointer Lock 是否始终正常；游戏时间不再冻结；暂停继续无异常；数字键 1–9 可选、双击/快速点击不误选；按住 W 按 E 一次成功采集、提示及时消失、HUD 立即 +1；开局只看得到一个主目标、旅途小笺不再连续遮挡中央、罗盘箭头方向正确且不堆标记、小地图与 NPC 名牌清晰；640×400 与 800×500 观感可接受（截图已在 `docs/evidence/phase15-*.png`，可先看图再审）；重开走游戏内确认框且误触不丢档；走动后刷新行程/时间不回退、异常相机位置（死亡/半空）刷新后不保留。
2. **完整通关一次（第一门禁）**：从标题页到正式结局《长夜有灯》；建议 1 次全新档 + 1 次旧 v6 档（v1.7.0 存档）兼容验证。
3. **不支持/未测环境确认**：Safari/移动端/触屏不在本轮验证范围（KI-43）。
4. 回传 `PHASE_14_FEEDBACK_LOG.md`；若发现新问题按 P0–P3 入 `PHASE_15_BUG_TRACKER.md`，P0/P1 修复后发 v1.8.x。

## I. Phase 15 完整通关验收的剩余工作（后续）

1. 真人按 `PHASE_14_PLAYTEST_GUIDE.md` 完成 §H 的复验（短程 A–G + 完整通关），回填反馈日志。
2. 依据真人复验结果关闭/保留 P15-R01、P15-R05；填写 Phase 15 验收表 #14。
3. 若复验发现新问题：P0/P1 立即修并补专项测试，发 v1.8.1 等补丁版本（不在此版本中塞新内容）。
4. Phase 15-C 仅在真人反馈明确指出停留/迷路/困惑点时做文案/摆放/提示级补强，不新增地图或堆量。
5. 可选技术债：KI-48 补跑一次 v1.8.x 有头性能基线；KI-49 单独评审 `phase13-common.mjs fightEnemy` 的精英预观察窗口；KI-43 / KI-47 视需要投入。详细见 `PROJECT_PHASE15_ROADMAP.md` §8。

## J. 红线与边界检查

- 未新增地图 / 主线 / Boss / 联机 / 大型玩法 / 经济系统 / 付费资源；未改写剧情（仅结局版本标识 `v1.7.0 → v1.8.0`）；未改敌人与 Boss 数值、任务结构、制作/经济数值、30 分钟昼夜周期（`DEFAULT_TIME_SCALE=0.8` 未动）；正常工作的模块保持现状。
- 存档 `SAVE_VERSION` 保持 6，不每帧写盘（自动存档 20 s 节流 + 真实 dt 上限 2 s），不清旧档，外部写入保护防止旧数据覆盖新数据；异常相机/姿态/时间有回退。
- 未强制推送、未覆盖历史 tag（至 `v1.7.0`）、未破坏 main；CI 与 Pages 均 success；历史测试未删除。
- 未夸大为 Bug 的项、未凑数的审计项：见 `PHASE_15_FULL_CODE_AUDIT.md` §3。

## K. 关键决策复盘

1. **260 ms 选项武装只拦 `isTrusted`**：既保留真人防误选，又避免误伤自动化/辅助技术的程序化点击，是历史回归能全绿的关键修正。
2. **开局目标统一收窄为“尚无信标进度”**：既消除开局双目标，又完整保留 Phase 03 信标流程 HUD 与 pips（173/173 验证）。
3. **`saveSync` 外部写入保护**：解决“页面退出同步落盘”与“外部注入/旧档迁移测试”的冲突，同时防止乱序异步写覆盖新镜像。
4. **昼夜周期不改基线**：先用 Vitest 量化 10–144 FPS 一致性并文档化旧钳制缺陷，再只修时钟推进的 dt 来源与暂停残留，避免凭主观感受改昼夜速度。
