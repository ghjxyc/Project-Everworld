# Project Everworld — Phase 13-B 主线任务状态机与正式结局

- 版本：v1.6.0（开发中）
- 依据：`PHASE_13A_MAIN_STORY_DESIGN.md`《长夜有灯》
- 范围：主线状态机、三幕 15 任务接线、正式结局覆盖层、存档 v6 增量兼容。未新增第四地图、未改旧委托结构。

## 1. 交付内容

### 1.1 主线状态机 `src/game/mainline.ts`
- `MAINLINE_TASK_ORDER`：`main-01..main-15` 唯一 ID、线性前置依赖；`MAINLINE_TASKS` 定义名称、章节、类型（legacy/talk/auto/combat/interact）、目标、奖励与熟练度事件。
- 旧委托映射：`ember` → `main-01`、`highland` → `main-02`、`night` → `main-03`，自动同步为单调前缀；三件旧委托完成后，HUD 目标提示“主线 · 长夜将至 / 回星岚驿找岑岚”，岑岚对话出现 `main-04`。
- 推进入口：`syncMainline`（旧委托/区域/谜题自动条件，如 `main-06` 需进入湿地并读 1 条记录、`main-10` 需三镜解谜完成）、`completeMainlineTalk`（岑岚 `main-04`/`main-13`、云朔 `main-09`）、`defeatMainlineEnemy`（精英/Boss）、`completeMainlineInteract`（星门 `main-15`）、`commitMainlineEnding`（结局一次性写入）。
- 单调与幂等：`completed` 仅接受规范前缀，重复对话/击杀/交互/结局不重复完成、不重复发奖；`claimedRewards`/`pendingRewards` 保证唯一奖励只结算一次；`endingCount` 在 `endingSeen=false` 时归零，`endingSeen=true` 时补齐完整主线。
- `sanitizeMainline` 对损坏存档做单调前缀修复、未知 ID 过滤、阶段 clamp（支线 0–2），`main-10` 条件放宽为三镜解谜完成（避免玩家跳过北门盐碑后卡关）。
- QA 夹具 `createMainlinePrefix(taskId)` 仅供专项 E2E；`phase13-full-run.mjs` 不直接写主线状态。

### 1.2 对话与 HUD（`src/game/dialogues.ts` / `app.ts`）
- 旧对话树通过 `decorateWithMainline` 增量追加主线/支线选项：`主线 · <任务名>`、`支线 · ...`；不删除旧委托、旧选项与旧对白。
- 完成关键任务后 NPC 对白随主线阶段变化（终局后见 13-E）。
- HUD 任务追踪/小地图目标接入主线；星门交互提示按 `main-14`（守夜残影挡在门前）、`main-15`（完成守夜仪式）、结局后（长夜有灯 · 可继续探索）区分；旧星门已完成时仍保留主线所需星门交互。
- 行为修复：`showEndingOverlay` 先关闭生活面板再打开 `ending` overlay，修复“结局可见但继续探索按钮无效”的 overlay 栈清空问题。

### 1.3 正式结局
- 触发：完成 `main-14` 后在星门按 E（`main-15`），一次性写入 `endingSeen=true`、`endingCount=1`、`completed` 15/15、清空 `activeTaskId`、结算最终奖励与熟练度。
- 展示：`src/game/overlay.ts` / `ui.ts` / `index.html` 的 `ending-screen`：结局标题《长夜有灯》、结局文本、岑岚/闻砚/云朔结局状态、通关统计、制作名单（Project Everworld）、`#btn-ending-continue` 继续探索按钮。
- 结局后：关闭覆盖层回到 `playing`，星门与三域继续可探索；存档保留通关标记；刷新后标题“继续”恢复通关状态；重复触碰星门不会重播结局或重复发奖（仅提示）。
- 防重复奖励：`claimedRewards` 15 项；`commitMainlineEnding` 幂等。

### 1.4 存档兼容（`save.ts` / `state.ts`）
- 保持 `SAVE_VERSION = 6`，`mainline` 为增量可选切片：旧 v1–v5 / 无 `mainline` 的 v6 存档读取时初始化为空主线，不破坏旧字段。
- 读写路径：`prepareSaveData`/`restoreSaveData`/`cloneState` 均包含主线状态；`main-05/07/08/11/12/14` 等激活态读档后按 `freshActive` 全量重建对应精英/Boss（满血、无残留仇恨）。
- 损坏 `mainline` 切片清洗后仍可进入游戏（见专项 E2E）。

## 2. 验证

| 检查 | 结果 | 证据/等级 |
| --- | --- | --- |
| `tests/phase13.test.ts` | 通过（含旧委托映射、15 任务完整行走、幂等/单调/乱序击杀、损坏档修复、v6 无 mainline 兼容、结局恢复、奖励唯一、支线状态机） | B |
| `scripts/phase13-full-run.mjs` | 61/61 PASS：正式开场→旧委托→主线 15 任务→结局→继续探索→刷新恢复→结局后对话/重复星门/自由探索 | C |
| `scripts/phase13-special-e2e.mjs` | 26/26 PASS：旧档缺 mainline、损坏 mainline 修复、任务中刷新、重复对话不重发、区域往返保持状态、结局后检查（详见 13-F） | C |
| `tsc --noEmit` / ESLint / Vite build | 0 error / 初始通过（发布前最终复跑见 13-F） | A/B |

## 3. 遗留与边界
- 自动化浏览器（无头 Edge）不等于真人试玩；KI-42 保持 `WAITING_FOR_USER_PLAYTEST`。
- 主线奖励经济与 Boss 数值平衡见 `PHASE_13D_REPORT.md`。