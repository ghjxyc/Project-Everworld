# Phase 12 — 遗留问题（KI）状态

- 更新：2026-12-30（Asia/Shanghai）
- 适用版本：v1.5.0（Phase 12 — 首小时体验定型、兼容性补测与体验优化）
- 原则：证据不足不关闭；非阻断项保留并说明；不把自动化等同于真人。

## 1. 总表

| 编号 | 问题 | 状态 | 关键证据 | 是否关闭 |
| --- | --- | --- | --- | --- |
| KI-41 | Renderer / 场景资源残余 | **观察** | `phase12d-soak.json`：120.7 s / 82 轮，Heap 29.86→31.52 MB 无单调增长，Renderer geo 383→432（首次湿地后平台期）tex 70→72 programs 46→48；scene live 差集 0；Frostveil scope 每轮卸载 live=0；detached DOM 未测；3 帧 >100 ms 未归因 | 否 |
| KI-42 | 真人试玩 | **WAITING_FOR_USER_PLAYTEST** | 用户尚未提供试玩反馈/截图；12-A 仅做自动化审查（18/18），未冒充真人 | 否 |
| KI-43 | 浏览器 / 设备覆盖 | **部分缓解，开放** | Edge/Chrome for Testing/Firefox 无头自动化 20/20 PASS；移动视口模拟 20/20（键鼠驱动）推荐 low；**触屏控制未实现**；Safari、真实移动设备、真实低端设备 NOT_TESTED | 否 |
| KI-44 | 首屏指标口径 | **已统一规范 v1 并建基线，观察** | `phase12d-first-screen.json` 3 次冷启动：HTML 11.8 / JS load 109.1 / uiInit 1.0 / Three 836.4 / scene 1164.6 / firstRender 4896.9 / titleInteractive 2092.2 / glbAt 11178.9 / playingRaf 12134.2 ms（无头 1280×720 本地 preview）；与 Phase 11 口径不同不直接比较 | 否（口径统一≠性能问题关闭） |
| KI-46 | 湿地冷缓存首次进入单帧异常 | **观察（趋势改善）** | `phase12d-ki46.json` 3 次：run1 max 58.3 ms（>50 1 帧、>100 0、LongTask 0）、run2 21.1、run3 20.9；预热后 53.9/18.6/16.3；较 Phase 11 137.3 ms 下降，但 >50 ms 冷帧仍可复现 | 否 |

## 2. 逐项说明（状态 / 证据 / 复现 / 影响 / 处理 / 是否关闭）

### KI-41 — Renderer 资源残余
- **当前状态**：观察。
- **证据**：`docs/evidence/phase12d-soak.json`（`EVERWORLD_SOAK_MS=120000 node scripts/soak-phase11d.mjs`，结果另存，旧 `phase11d-soak.json` 已还原）；`PHASE_12D_PERFORMANCE_REPORT.md` §3。
- **复现方式**：`EVERWORLD_SOAK_MS=120000 node scripts/soak-phase11d.mjs`。
- **影响程度**：低。无错误、无持续增长；3 帧 >100 ms（max 529.1 ms）出现在区域切换/资源上传瞬时，未阻断。
- **处理方案**：保持现有共享/缓存策略与霜垣 ResourceScope 卸载；后续如有浏览器可靠接口再补 detached DOM 计数；不为清零释放仍在使用的资源。
- **是否真正关闭**：**否**（detached DOM 未测、异常帧未完全归因）。

### KI-42 — 真人试玩
- **当前状态**：`WAITING_FOR_USER_PLAYTEST`。
- **证据**：本阶段未收到用户试玩反馈或截图；`PHASE_12A_PLAYTEST_ANALYSIS.md`、`PHASE_12A_FEEDBACK_REGISTER.md`、`PHASE_12A_EXPERIENCE_PRIORITIES.md` 仅基于自动化审查与代码审查。
- **复现方式**：用户本人按 `PHASE_11A_PLAYTEST_PLAN.md` 游玩 15–25 分钟，按 `PHASE_11A_FEEDBACK_TEMPLATE.md` 反馈。
- **影响程度**：**高**（无法确认真实手感、镜头舒适度、提示是否打扰、首小时是否有无聊/迷路感）。
- **处理方案**：等待用户反馈 → 按维度整理并分级（P0–P3）→ 转开发任务；本阶段已修复自动化可发现的确定问题（序章键盘、指引、目标、反馈）。
- **是否真正关闭**：**否**。

### KI-43 — 浏览器与设备覆盖
- **当前状态**：部分缓解，开放。
- **证据**：`phase12-compat-{edge,chrome,firefox,mobile}.json`；`PHASE_12B_BROWSER_TEST_REPORT.md`、`PHASE_12B_DEVICE_COMPATIBILITY.md`、`PHASE_12B_QUALITY_PROFILE_REVIEW.md`。
- **复现方式**：`node scripts/browser-compat-phase12.mjs edge|chrome|firefox|mobile`（需先 `npm run build`）。
- **影响程度**：中。桌面 Chromium/Firefox 主流程已可运行；真实移动端因无触屏控制**不可正常游玩**；Safari/真实低端未知。
- **处理方案**：桌面浏览器继续按自动化 PASS 记录；触屏适配作为独立范围项待用户决策；Safari/真实设备需要真实环境后再测；不将任何缺环境项标 PASS。
- **是否真正关闭**：**否**。

### KI-44 — 首屏指标口径
- **当前状态**：统一规范 v1 基线已建立；观察。
- **证据**：`scripts/first-screen-phase12.mjs`、`docs/evidence/phase12d-first-screen.json`、`PHASE_12D_PERFORMANCE_REPORT.md` §1。
- **复现方式**：`npm run build && node scripts/first-screen-phase12.mjs`。
- **影响程度**：低（指标治理）。当前无证据表明首屏存在阻断；标题空闲预热保留用于湿地首入平滑。
- **处理方案**：后续阶段沿用同一脚本/定义对比；若做优化，需有头真机对比并证明不影响湿地预热收益。
- **是否真正关闭**：**否**（口径统一，但尚未做有头真机对照与优化验证）。

### KI-46 — 湿地冷缓存首次进入单帧异常
- **当前状态**：观察（趋势改善，未彻底解决）。
- **证据**：`docs/evidence/phase12d-ki46.json`、`PHASE_12D_PERFORMANCE_REPORT.md` §2。
- **复现方式**：`node scripts/ki46-phase11d.mjs`（3 次冷缓存）。
- **影响程度**：低–中。冷缓存 1/3 轮出现 58.3 ms 单帧，无 LongTask；其余轮次正常。
- **处理方案**：保留常驻点光解耦与标题空闲预热；继续在每阶段回归中用同一脚本监测；如真人反馈仍能感知卡顿，再采集 GPU trace 定位。
- **是否真正关闭**：**否**。

## 3. 本阶段新发现 / 新观察（非 KI 编号，记录）

| 编号 | 内容 | 级别 | 状态 |
| --- | --- | --- | --- |
| 12-A-01 | 序章提示写 Space 但键盘不能推进 | P2 | 已修（Space/Enter，E2E 验证） |
| 12-A-02 | 主线追踪缺少“去哪里” | P1（自动化判定） | 已修（world guidance + 距离行 + 小地图目标） |
| 12-A-03 | 接取/交付 Toast 无当前目标/下一步 | P2 | 已修 |
| 12-A-04 | 手机无触屏控制，移动端模拟仅键鼠 | P1（若以手机为目标） | 未实现，待用户决策范围 |
| 12-A-05 | 标题页加载到 3D 标题场景首次有效渲染约 4.9 s（无头） | P2（待真人确认） | 观察，保留预热 |
| 12-A-06 | `archiveCaseHigh` 单帧 175 ms；soak 3 帧 >100 ms | P3 | 观察，未归因 |
| 12-B-01 | 移动端低档推荐生效且内容保留；Safari/低端未测 | P3 | 观察，KI-43 跟踪 |
| 12-C-01 | 距离行（11px）是否遮挡或打扰 | 待真人 | 观察（KI-42） |
