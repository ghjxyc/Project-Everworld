# Phase 12-C — 首小时体验实施报告

- 阶段目标：首小时体验定型（v1.5.0 最重要开发部分）
- 实施日期：2026-12-30
- 前置：12-A 自动化审查（18/18，KI-42 等待真人）、12-B 兼容补测（Edge/Chrome/Firefox 无头 20/20）

## 1. 完成情况

| 项 | 结果 |
| --- | --- |
| 首小时流程图 | `PHASE_12C_FIRST_HOUR_FLOW.md` |
| 改动清单 | `PHASE_12C_EXPERIENCE_CHANGES.md` |
| 新增模块 | `src/game/firstHour.ts`（主委托目标解析 + 下一步文案） |
| 修改文件 | `src/game/app.ts`、`src/game/ui.ts`、`src/game/wetlandStory.ts`、`index.html`、`src/style.css`、`package.json`（脚本/版本 1.5.0） |
| 自动化审查脚本 | `scripts/first-hour-audit-phase12.mjs`，真实构建 + 无头 Edge 1280×720，**18/18 通过** |
| 单测 | `tests/phase12.test.ts` 9 项；全量 Vitest **36 文件 / 366 项通过** |
| 端到端验证 | 修复前自动化暴露序章 Space/Enter 无效（12-A-01）→ 修复后通过；接取/采集/制作/交付/下一步全链路通过 |
| 真人反馈 | 未收到（KI-42 保持 `WAITING_FOR_USER_PLAYTEST`） |
| 新增地图/系统 | 无（无第四地图、无联机/经济/付费/账号/社交） |
| 存档兼容 | `SAVE_VERSION=6` 不变；旧档/损坏档/往返测试保持通过（见 `PHASE_12D_REGRESSION_REPORT.md`） |

## 2. 关键验收证据

- `docs/evidence/phase12-first-hour-audit.json`：18/18；含 `fresh`（tracker/guidance/minimap）、accept、collect、craft、turn-in、highland、wetland 回退、console errors 0。
- 截图：
  - `docs/evidence/phase12-first-hour-guidance.png`（新档 HUD 指引）
  - `docs/evidence/phase12-first-hour-ember-accepted.png`（接取 Toast 当前目标）
  - `docs/evidence/phase12-first-hour-deliver-guidance.png`（交付前指引回岑岚）
- 实机检查要点：
  - 序章 `Space`→下一句，`Enter`→再下一句，跳过按钮→进入 playing；
  - 新档 `#quest-tracker-guidance` 可见，文本包含“岑岚”和距离；
  - `snapshot.minimapObjective = { source: 'main-quest', targetId: 'keeper' }`；
  - 接取 ember Toast 包含“当前目标”；采集指引按背包自动从星辉草切到沉霜木→工坊→岑岚；
  - 交付后 Toast 包含“下一步：高地驱扰”；接取高地后小地图目标 `highland-camp`；
  - 传送湿地后 `guidance` 为空且 HUD 距离行 hidden，小地图不再 `main-quest`。

## 3. 设计权衡

- **不缩短序章自动时长**：保留叙事停顿，靠 Space/Enter/点击/跳过解决等待；避免为“快”破坏序章氛围。
- **不改存档 schema**：guidance 是运行时派生数据，不持久化；刷新/读档后根据任务/背包/位置重算，旧档零迁移成本。
- **不覆盖湿地日常**：小地图 `daily` 优先，主委托目标只填补星岚空白；湿地/霜原保持自己的区域目标。
- **不加箭头 HUD/大改 UI**：仅一行 11px 距离文本 + 现有小地图目标脉冲/边缘箭头，降低 UI 遮挡风险。
- **保持标题预热**：为 KI-46 保留 `scheduleScenePrewarm`，未为了首屏数字牺牲湿地首入平滑度。

## 4. 验证等级

- 功能链路：**B 级（自动化浏览器 E2E + 单测，真实构建）**
- 视觉/主观体验：**D 级（仅截图+代码审查；未真人试玩）**
- 兼容性：Edge/Chrome for Testing/Firefox 无头自动化 B 级；移动端/低端/Safari 未验证。

## 5. 遗留与下一步

- 等待用户按 `PHASE_11A_PLAYTEST_PLAN.md` 试玩，重点确认：距离行是否帮助/遮挡、提示是否打扰、序章节奏、首小时目标清晰度；回传后更新 `PHASE_12A_FEEDBACK_REGISTER.md`。
- 移动端触屏控制未实现（KI-43）；是否纳入 Phase 15 前范围需用户决策。
- Phase 13 建议先补完整主线任务/结局/Boss/成长平衡，再决定是否做触屏或额外内容，详见 `PHASE_12D_FINAL_REPORT.md` §9。
