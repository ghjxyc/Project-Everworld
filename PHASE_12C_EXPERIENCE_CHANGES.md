# Phase 12-C — 首小时体验改动清单

本阶段实际改动的代码/界面仅围绕首小时指引与反馈，不含新地图、新经济、联机、付费、账号或新 GLB/贴图/音频。存档 schema 保持 v6 不变。

## 1. 序章键盘推进（修复 12-A-01）

- 文件：`src/game/app.ts`（window keydown 在 `mode === 'intro'` 时处理 `Space` / `Enter` → `event.preventDefault(); ui.advanceIntro()`）、`index.html`（提示文案补 `Enter`）。
- 行为：点击 / Space / Enter 推进；自动播放计时器保留；`跳过序章` 按钮保留；不绑定 Esc（避免与指针锁定/暂停冲突）。
- 验证：`first-hour-audit-phase12.mjs` 真实键盘 Space/Enter 改变 `#intro-text` 且保持 intro；`phase11-e2e` 原跳过流程仍通过。

## 2. 主委托世界目标解析（修复 12-A-02，新增 `src/game/firstHour.ts`）

新增纯函数模块 `resolveQuestGuidance(input)`：
- 仅在星岚驿区域（不在霜原、不在湿地矩形/走廊）工作；离开星岚返回 `null`，不覆盖湿地日常/信标目标；
- 按当前主线状态解析目标：
  - 新档/可接取：岑岚或云朔的实时 NPC 位置（由 `npcSystem.getNpcs()` 取当前调度位置）；
  - `ember` 采集：按缺少的材料（星辉草 <2 / 沉霜木 <1）在星岚资源节点中选**最近可用**节点；全枯竭时仍选最近节点并标注“（等待再生）”；
  - `ember` 制作：星岚工坊 `(-5.2, 33.4)`；
  - `ember` 交付 / `highland` 可接取或复命：岑岚；
  - `highland` 清营地：星风营地 `(-16, 14)`；
  - `night` 准备：无灯油→工坊；有灯油→驿火休憩处 `(6.8, 30.0)`；
  - `night` 巡查：最近未巡查点位（广场 0,30 / 东林 40,4 / 镜池 -41,-18）；全巡查→云朔；
  - 三件全完成：返回 `null`，小地图回退信标/星门。
- 输出 `{ targetId, label, x, z, distance, text }`，文本格式：`最近目标：{label} · 约 {n} m`（<3 m 显示“就在附近：…”；枯竭“{label}（等待再生）”）。

## 3. HUD 追踪新增距离行

- 文件：`index.html`（`#quest-tracker-guidance` 空 div，位于步骤与“按 L”之间）、`src/game/ui.ts`（`QuestTrackerView.guidanceText?`、元素引用、`updateHUD`/`updateQuestTracker` 同步文本与 hidden 状态）、`src/style.css`（11px、顶部细分隔线、金色 `#f0d49a`）。
- `src/game/app.ts`：`getHudData()` 在星岚内计算 guidance 写入 `questTracker.guidanceText`；调试快照 `getSnapshot().quests.guidance` 同步暴露便于自动化取证（不进入存档）。
- 离开星岚/全部完成后 guidance 为空，`#quest-tracker-guidance` 隐藏。

## 4. 小地图主委托目标

- 文件：`src/game/app.ts` `computeMinimapObjective()`：先调用原 `resolveMinimapObjective`，若为 `daily` 则保留；否则星岚内若有主线 guidance，返回 `{ source: 'main-quest', targetId, x, z }`；否则回退原信标/星门。
- 文件：`src/game/wetlandStory.ts` `MinimapObjective['source']` 联合类型新增 `'main-quest'`。
- `src/game/minimap.ts` 无需改绘制：任何 `objectiveX/Z` 已经支持脉冲圈与边缘方向箭头。

## 5. 接取/交付闭环 Toast

- 文件：`src/game/app.ts`
  - `handleAcceptQuest`：接取成功后取 `getQuestTracker(result.quests, state.inventory)`，Toast 变为 `已接取「X」。当前目标：{step}。按 L 可翻阅任务札记。`；
  - `handleTurnInQuest`：交付成功后用 `getQuestTracker` + `describeNextStep`，Toast 变为 `「X」已完成。奖励：…。下一步/当前目标：下一委托 · 步骤。`；若三件全完成则 `三件委托均已完成，可北行探索沉星渡湿地。`；
  - 新增 `getFirstHourGuidance(state)` 供 HUD、小地图、调试快照共用。

## 6. 兼容与保护项

- 存档 `SAVE_VERSION=6` 不变，不新增/修改存档字段；旧 v6/v1–v5 迁移逻辑未动；`docs/evidence/phase12d-reg-*` 全量回归通过。
- 既有任务 tracker / 对话树 / 教程 / 见闻录 / 跨区委托 / 战斗 / 存档系统未重写。
- 未新增地图、敌人、NPC、经济/联机/账号/付费/社交。
- 未新增 GLB/贴图/音频；快照 `version` 保持 `phase08-visual`。
