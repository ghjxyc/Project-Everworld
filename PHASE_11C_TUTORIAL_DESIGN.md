# Phase 11-C 轻量新手引导设计（旅途小笺）

> 实现：`src/game/tutorial.ts`、`src/game/app.ts`、`src/game/ui.ts`、`index.html`、`src/style.css`；测试 `tests/phase11.test.ts`（教程 5 条）+ `scripts/phase11-e2e.mjs`（6 条教程断言）。

## 1. 设计目标

- **不打断自由探索**：无强制教学任务、无连续弹窗、无长文字。
- **行为/状态驱动**：只有玩家正在做/刚接触某机制时才出一条短提示；已看过的不再出现。
- **可跳过、可关闭**：单条可按 `Enter` / `X` 或“知道了”收起（9 秒自动收起）；暂停菜单“旅途提示：开启/关闭”可全局关闭；提示卡“不再提示”可立即关闭。
- **老存档不重播**：v6 旧存档没有 `tutorial` 字段时，迁移默认把所有提示标为已看且 `enabled=true`，不会给老玩家弹新手提示。
- **不阻断**：提示只占 HUD 底部中央一张小卡，不锁输入、不暂停模拟、不阻挡战斗/采集/移动。

## 2. 提示目录（9 条）

| ID | 触发条件（首次满足） | 键位提示 | 标题/正文要点 |
| --- | --- | --- | --- |
| `move` | 进入游玩态后 `elapsed ≥ 1.2s` | `W A S D · 鼠标` | 基础移动与视角；轻量提示可自由走动 |
| `interact` | 出现任意交互提示（`anyPrompt`） | `E` | 靠近可交互物按 E；说明长按/读条只用于采集/休息 |
| `gather` | 交互目标为资源点，或 `gatheredCount > 0` | `E` | 采集资源；采集会进入行囊，可用于制作/委托 |
| `combat` | 玩家首次攻击（`hasAttacked`） | `J / K · F` | 轻击/重击与闪避；提示看耐力与敌人起手 |
| `inventory` | 打开过背包，或 `gatheredCount > 0` | `B` | 背包使用/装备/关闭 |
| `craft` | 出现工作台交互提示，或打开过工作台 | `E · 工作台` | 制作需要配方材料，缺料会说明 |
| `npc` | 出现 NPC 交互提示，或打开过对话 | `E` | 与驿使/工匠交谈；多听几句可能有新话题 |
| `map` | 进入游玩态后 `elapsed ≥ 12s` | `M · L` | 地图与札记（L 翻札记）；目标会随进度更新 |
| `journal` | `elapsed ≥ 14s` 且见闻录已解锁 ≥1 条 | `V` | 按 V 翻开旅者见闻录；驿使委托在同面板第二页签 |

## 3. 选择逻辑（`pickTutorialHint`）

- 输入：`SaveTutorial { seen, enabled }`、`TutorialContext`、当前激活提示、冷却秒数。
- 返回 null 的情况：`enabled=false`；已有激活提示；冷却 > 0；候选已 `seen`；没有满足条件的提示。
- 否则按目录顺序只返回**一条**未看过且条件满足的提示。
- 触发后写入 `seen` 并持久化（`markTutorialSeen` 幂等去重，未知 ID 忽略）；单条收起后冷却 2.4 秒，避免连续弹出。
- 玩家打开面板/对话/工作台/见闻录/暂停时，`hideTutorialHintForOverlay()` 立即收起当前提示并进入短冷却，不把覆盖层当教学时机。

## 4. 交互与可访问性

- **真实键盘**：`Enter` 或 `X` 收起当前提示。原因：浏览器指针锁定时鼠标事件交给 canvas，提示卡按钮点不到（11-A 自动化审查发现的真实交互缺陷 11A-01）。
- **暂停菜单**：`旅途提示：开启/关闭` 按钮（`#btn-pause-tutorial`）随时可点，状态持久化到存档 `tutorial.enabled`，刷新保留。
- **卡片按钮**：`知道了`（`#btn-tutorial-dismiss`）、`不再提示`（`#btn-tutorial-disable`）。在未锁定鼠标/触屏环境可直接点；指针锁定时使用 Enter/X 或暂停菜单。
- **自动收起**：9 秒后自动隐藏并进入短冷却，不打断操作。
- **视觉**：沿用 Project Everworld 的深青玻璃 + 暗金/青绿描边；底部中央、`z-index` 高于画布；`prefers-reduced-motion` 下禁用进入动画与过渡。
- **无障碍**：`role="status" aria-live="polite"`，不抢焦点。

## 5. 存档兼容

- 字段：`SaveTutorial { seen: TutorialHintId[]; enabled: boolean }`，加在 v6 存档上（不升 `SAVE_VERSION`）。
- 新档：`seen=[]`, `enabled=true`，从第一条行为提示开始。
- 旧 v6 档（无 `tutorial` 键）：`sanitizeTutorial(undefined, legacy=true)` → `seen=全部 9 个 ID`, `enabled=true`。不重播完整教程。
- 损坏数据：非数组/未知 ID/重复项/非布尔 `enabled` 均清洗；`enabled` 非布尔按 true。
- 不改变旧任务、战斗、采集、制作、NPC、存档其他字段。

## 6. 验证

- 单元：目录唯一、文案非空；老档全部已看/新档为空；`markTutorialSeen` 幂等与未知 ID 忽略；9 条触发条件各自命中；冷却/禁用/激活态只返回 null 或一条。
- 浏览器（Edge，真实构建）：首次 `move` 出现并标 seen；真实 `Enter` 收起；收起后 W 仍能移动（distanceTraveled 1.2798 > 0.2）；Esc 暂停→关闭按钮文案“旅途提示：关闭”且后续不再出现；卡片“不再提示”立即隐藏并禁用；刷新后 seen 与 enabled=false 保留。
- 真人是否觉得提示“清楚/不烦”仍需用户试玩确认（KI-42）。