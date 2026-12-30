# Project Everworld — Phase 13 仓库审计（基线 v1.5.0）

- 审计日期：2026-12-30
- 审计对象：`https://github.com/ghjxyc/Project-Everworld`，本地仓库 `E:\开放世界`
- 基线提交：`7aa90c0`（`develop` 与 `main` 同步），最新 annotated tag `v1.5.0`（对象 `c32a395` → `7ec0329`）
- 工作分支：`feature/phase13-core-gameplay-story`
- 审计方式：A 级（代码与文档审计）+ 基线必要命令复核；不将审计等同于真人体验。

## 1. 基线确认

| 项目 | 事实 |
| --- | --- |
| 当前版本 | `package.json` version `1.5.0`；`SAVE_VERSION = 6` |
| 技术栈 | TypeScript + Vite + Three.js r188 + WebGL2 + Vitest + Playwright |
| 发布链 | GitHub Actions CI；Pages 线上地址 `https://ghjxyc.github.io/Project-Everworld/` |
| 设计基线 | `GAME_DESIGN_DOCUMENT.md`（§1–§25）、`PROJECT_PHASE15_ROADMAP.md` |
| 三域 | 星岚驿、沉星渡湿地（`WETLAND_BOUNDS`）、霜垣盐原（`FROSTVEIL_BOUNDS`） |
| 既有主线委托 | `quests.ts` 的 `ember` / `highland` / `night` 三委托 |
| 既有跨区内容 | `crossRegion.ts` 3 条驿使委托；`journal.ts` 24 条见闻录 |
| 既有 Boss 原型 | `enemySystem.ts` 的 `sentinel-captain`（湿地哨兵队长，120 s 重生） |
| 既有存档 | IndexedDB + localStorage 回退；v1–v6 兼容解析；`parseSaveGame` 只接受 1–6 |

## 2. 现有系统逐项审查

### 2.1 任务与对话
- `quests.ts`：三委托状态机（`not-started/active/completed`），`handleAcceptQuest` / `handleTurnInQuest` 在 `app.ts`。
- `dialogues.ts`：`buildDialogueTree(npcId, ctx)` 基于 `DialogueContext` 构建对话；`decorateWithPhase04C` 追加每日、据点与里程碑选项。
- `wetlandStory.ts`：`getNpcGreeting` 按湿地进度与日常状态插入招呼语。
- `firstHour.ts`：`resolveQuestGuidance` 只解析旧三委托，HUD/小地图主线指引当前仅覆盖星岚驿旧委托。
- 结论：可新增 `mainline` 切片与独立模块；对话在 `buildDialogueTree` 末尾追加主线选项，不破坏旧树结构与测试。

### 2.2 敌人与战斗
- `enemySystem.ts`：`EnemyKind` 4 种；`ENEMY_SPAWN_PLAN` 固定 9 个敌人；历史测试/脚本断言初始数量 9。
- `EnemySystem` 已具备 LOD 滞回、阴影分级、`enemy-lights` 常驻点光组（KI-46 修复）、投射物对象池式生命周期。
- `applyPlayerHit` 为轻/重击最多 2/3 目标、含击退/失衡/死亡事件；`handleEnemyDefeated` 在 `app.ts` 区分旧 3 类与湿地两类。
- 结论：新增精英/Boss 使用**主线阶段驱动的动态生成**，不改 `ENEMY_SPAWN_PLAN` 与初始 9 人数量；新增单位**不挂 PointLight**，避免运行中灯数变化触发 shader 重编译（KI-46 约束）。

### 2.3 成长与装备
- `proficiency.ts`：探索/战斗/生活三轨 1–10 级；一次性/可重复事件表；当前无主线/Boss 事件。
- `items.ts`：装备槽 weapon/charm；确定性词缀；现有武器 2 把、护符 6 个；强化上限 +3。
- `inventory.ts`：容量 12，原子增删、满包拒绝、唯一装备约束。
- `balance`：`PLAYER_BASE_ATTRIBUTES` 攻击 18/生命 120/防御 6；普通敌人 40–150 HP。
- 结论：新增 3 件精英掉落与 3 件 Boss/结局奖励装备（唯一，非制作），覆盖攻击/防御/生存/探索取向；补事件与数值模拟测试，不引入经济系统。

### 2.4 存档与结局入口
- `state.ts` 的 `GameState` 聚合所有切片；`save.ts` 的 `SaveGame` 在 v6 内采用增量字段（`tutorial` 为最近范例）。
- `overlay.ts` 统一覆盖层栈；`complete-screen` 仅用于旧星门完成。
- 结论：新增 `SaveMainline` 增量切片，保持 `SAVE_VERSION = 6`；旧档缺少 `mainline` 时清洗为默认值。新增 `ending` 覆盖层，不改旧 `complete-screen` 行为。

### 2.5 性能与既有风险
- ResourceScope / PinnedLruCache / 霜垣流式资源卸载已有；KI-41/44/46 为观察项；KI-42 `WAITING_FOR_USER_PLAYTEST`；KI-43 开放。
- 结论：Boss 视觉复用程序化视觉工厂并做色调/轮廓/尺寸变体，共享几何与程序化生成；预警圈为少量常驻 MeshBasic 网格；Boss 击败后仅隐藏/淡出，不新建每个投射物材质以外的高频对象（沿用既有投射物 dispose 逻辑）。

## 3. Phase 13 执行边界

- 不增加第四地图、不开发联机/经济/账号/付费/社交、不做大型架构重写。
- 13-A 先行；13-B 实现主线与结局；13-C 实现 3 精英 + 3 Boss；13-D 平衡与模拟；13-E NPC 弧线与 2 条支线；13-F 自动化全流程、全量回归与发布 v1.6.0。
- 所有验证结论按 A/B/C/D/E 等级区分；自动化与无头浏览器不冒充真人体验。