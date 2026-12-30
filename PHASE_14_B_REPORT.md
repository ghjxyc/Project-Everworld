# Phase 14-B 报告：三域任务 / 探索节奏与引导优化

> 日期：2026-12-30　版本：v1.7.0（未发布前为工作版本）　范围：仅增强引导与可读性，不改主线任务数量、顺序、奖励与旧流程。

## 1. 落地改动

| 文件 | 改动 |
| --- | --- |
| `src/game/mainline.ts` | 新增 `MainlineGuidanceView`、`getMainlineGuidance(save, ctx, playerX, playerZ, npcPositions)`：按当前 `activeTaskId` 返回目标 `id/name/x/z/distance/copy`；支持 `main-06` 两阶段（未进湿地→湿地入口 (0,68)；已进湿地未读记录→渡口旧记录 (-20,87.5)）与 `main-10` 两阶段（未访霜垣/未看盐碑→北门盐碑 (0,-60)；已访问霜垣→旧观星台 (-10,-174)）；NPC 任务用实际 NPC 坐标（附 fallback）；`unstarted`/`ending` 返回 `null`。新增 `getActTransitionCopy(taskId)`（仅 `main-06`/`main-10`/`main-15` 给幕/终章切换文案）。新增 `getMainlineProgressHint(save, npcId)`（岑岚/云朔/闻砚按当前任务给战斗/探索提示，非对话任务才显示，对话 offer 时不覆盖）。 |
| `src/game/app.ts` | `getMainlineGuidanceNow()` 汇集 NPC 实际位置；`getHudData()` 在主线任务详情后追加 `最近目标：<目标名> · 约 N m`；主线已开启且非 daily 时 `computeMinimapObjective()` 优先使用主线 guidance；`getDialogueMainlineContext` 传递 `progressHint`；`commitMainlineProposal` 在 `activeTaskId` 改变并进入 `main-06/10/15` 时发出幕切换 toast；结局态 HUD 世界时间显示“天明 · 长夜有灯”、`worldPhase='dawn'`。 |
| `src/game/dialogues.ts` | `DialogueContext.mainline` 新增 `progressHint?: string | null`；`decorateWithMainline` 在无 `offerTaskId` 时把提示追加到起始节点 lines 末尾，不删除原对话。 |
| `src/game/ui.ts` | toast 优先级函数新增 `/第二幕|第三幕|终章 ·/` 返回 3，使幕切换 toast 抢占可见槽位，不被见闻录/熟练度等 toast 压后。 |
| `tests/phase14.test.ts` | 新增 9 项单测：15 任务均有 guidance；`main-06`/`main-10` 两阶段目标切换；`unstarted`/`ending` 无箭头；仅 `main-06/10/15` 有幕切换文案；NPC hint 与 offer 互斥；六遭遇三事件 banner（与 14-C 共用）；Boss 机制提示关键词正确；Boss 定义 260/300/360 与阈值 0.5/0.55/0.5；`ENDING_DAWN_MINUTE` 属于 `dawn`。 |
| `scripts/phase14-e2e.mjs` | 真实浏览器验证：`main-06` 起点指引/小地图/HUD 距离；进入湿地后目标切换渡口旧记录；岑岚 `main-05` 对话进度提示；真实击杀 `elite-grove` 进 `main-06` 并出现“第二幕 · 沉星渡湿地”toast（26/26 PASS）。 |

## 2. 设计取舍

- **Why NPC 对话 hint**：14-A 审计指出玩家在主线推进中与岑岚/云朔再对话时只有旧台词，不知道自己当前该做什么。改为在无接取/交付选项时追加一行当前任务提示，既不重写人物台词，也不在 NPC 给出新 offer 时干扰。
- **Why two-stage guidance**：`main-06` 与 `main-10` 的卡点不是“不知道打谁”，而是“进了区域不知道先找什么”。入口/盐碑→具体记录/观星台的两段式目标可把首次移动成本降下来。
- **Why toast priority 3**：幕切换是节奏锚点，若被见闻录/熟练度 toast 挤掉，玩家会感知不到“换幕”。只对幕/终章文案提权，不影响普通提示排序。
- **Why 不改旧流程**：`main-01..03` 映射旧三委托，改动会破坏存档兼容和旧测试；本轮只在其后增加可读性。

## 3. 支线不阻断与幂等

- 两条可选支线（岑岚「旧灯芯」、云朔「北行路签」）保持独立状态机字段 `sideKeeperStage`/`sideRangerStage`（0/1/2），不参与主线前置判断。
- `repeat` 提交由 `commitSideStory` 幂等拒绝；`npm run e2e:phase13:special` 的 26/26 项包含支线接取/完成/重复交付与主线不阻塞验证，本轮回归仍全部通过。
- 接取支线的对话节点不会被 `progressHint` 覆盖（offer 优先），`tests/phase14.test.ts` 有专门断言。

## 4. 验证记录

- `npm run ci`：ESLint 0、tsc 0、Vitest 39 文件 389 项全过、Vite build 成功。
- `node scripts/phase14-e2e.mjs`：26/26 PASS（headless Edge，自动化）。
- `npm run e2e:phase13`：61/61 PASS；`npm run e2e:phase13:special`：26/26 PASS。
- 相关截图：`docs/evidence/phase14-e2e-boss-intro.png`、`phase14-e2e-boss-phase2.png`、`phase14-e2e-ending.png`；JSON：`docs/evidence/phase14-e2e.json`。

## 5. 边界

- 新增引导为 HUD 文本 + 小地图目标 + 对话提示 + toast，没有新增 3D 引导光柱/自动寻路；这是为了不增加渲染负担与不改变探索玩法。
- 真人是否感知到提示、距离数字是否有用，仍待 KI-42 试玩（当前 `WAITING_FOR_USER_PLAYTEST`）。
- 未改动主线任务数量、顺序、奖励、敌人位置、旧委托条件和存档结构。
