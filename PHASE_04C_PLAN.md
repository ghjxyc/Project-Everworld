# Phase 04-C 实施方案（湿地故事层与日常委托）

> 状态：**已批准（APPROVED）**，可按本方案开工。用户已批准 Phase 04-C 按七个模块与原定顺序执行，并批准以下正式决定：
> 1. 完整实现五处环境叙事交互。
> 2. 完整实现三处湿地地标发现。
> 3. 实现岑岚、闻砚、云朔的状态化问候与分支话题。
> 4. 实现两条日常委托及跨日重置。
> 5. 舆图目标箭头优先指向当前追踪的日常委托目标，无委托时回退到最近未激活星门信标。
> 6. 存档继续使用 **v6，不升 v7**；Phase 04-C 完成后统一升级至 **v0.7.0**。
>
> 本方案把用户提出的五项补充约束（统一 E 键交互、日常事务安全、一次性奖励幂等、叙事质量、性能与测试）全部纳入验收口径。**不提前扩大范围：不新增区域、NPC、敌人、货币、随机掉落或恋爱桥段；不改三条主线任务流程/状态机；不提前开始 Phase 05。**

## 一、范围与阶段边界

- **只做** 04-C 模块：存档 v6 增量（`daily` / `npcChoices` / `wetland.loreRead` 启用）、5 处环境叙事、3 处湿地地标、3 位 NPC 状态化问候与分支话题、2 条日常委托（渡口换灯 / 浅滩取样）与旧灯柱交互、舆图目标箭头联动、统一 E 键最近目标选择、对应测试/性能/文档/发布。
- **不做**：新敌人/新装备/新配方/新区域/新 NPC；不修改 04-B 已验收的掉落表、强化数值、渡灯坠唯一性与强化继承；不把 `beacon:wetland` 并入新事件表（保持一次性 +50 探索 XP 原规则）；不改主线任务 `ember / highland / night` 的流程、奖励、状态机；不新增实时点光源（见性能约束）。

## 二、模块顺序与实现方案

### 1. 存档 v6 增量与兼容

保持 `SAVE_VERSION = 6`，沿用 `parseCommon` + 逐切片 `sanitize*` 单一管线，不升 v7。

```ts
wetland: {
  visited, loreRead: string[], // 5 个白名单 lore ID 启用
  campCleared, captainDefeated, openedChests, dailyDrops,
}
daily: {
  day: number,
  accepted: { ferryLamp: boolean, shallowSample: boolean },
  lit: { ferryLamp: boolean },
  completed: { ferryLamp: boolean, shallowSample: boolean },
}
npcChoices: {
  'keeper:ferry'?: 'guard' | 'visit',
  'artisan:material'?: 'enhance' | 'steady',
  'ranger:lamp'?: 'night' | 'day',
}
```

- 旧 04-A/04-B v6 存档缺 `daily` / `npcChoices` 时自动补默认值：`day = max(1, worldTime.day)`，全部 `false`，`npcChoices = {}`；`loreRead` 缺省 `[]`。v1–v5 旧档迁移继续保留星门完成/三座旧信标/装备/熟练度，不要求重亮旧信标。
- `sanitizeDaily(raw, currentDay)`：布尔只认 `true`；`day` 非负整数；与 `currentDay` 不一致时整日重置；状态机修复（`completed => accepted && lit`；`lit => accepted`；`accepted === false` 时强制清 `lit/completed`）。
- `sanitizeNpcChoices(raw)`：只接受白名单 key 与合法 option，非法键值丢弃。
- `wetland.loreRead`：只保留 5 个白名单 ID，去重，上限 32。
- `daily` / `npcChoices` 纳入 `SaveGame`、`GameState`、`createInitialGameState`、`createGameStateStore`、`applySaveToGame`、初始化 `hydrate-save`、`resetForNewGame`、`saveFromState` 全部拷贝路径；读档/刷新/退出后保留状态。
- 跨日重置：`worldTime.day` 变化时（含自然流逝、休憩推进、QA 时间设置/推进）调用统一 `normalizeDailyState` 重置当日委托状态并熄灭灯柱光点；`syncQuestWorld` / `tickPlayingTimers` 每 0.2 s 检查一次，读档时由 `sanitizeDaily` 兜底。

### 2. 统一 E 键交互目标（约束一）

新增纯模块 `src/game/interactables.ts`：

- `InteractionKind = 'beacon' | 'gate' | 'resource' | 'workbench' | 'rest' | 'npc' | 'chest' | 'lore' | 'ferry-lamp'`。
- 所有可交互对象（信标、星门、采集节点、工坊/休憩、NPC、两只旧箱、5 处叙事物件、渡口旧灯柱）都生成带 `id / kind / x / z / distance / radius / enabled / text / priority` 的候选，由**唯一** `resolveInteractionTarget(candidates)` 选出：
  1. 过滤 `enabled === false`、非有限距离、超出各自 radius 的候选；
  2. 求最小距离 `minD`；
  3. 仅保留 `distance <= minD + 0.05 m` 的候选（距离相同或接近视为并列）；
  4. 并列内按 `priority` 升序（数值小优先），再按 `id` 码点字典序升序，稳定选出**恰好一个**目标。
- 优先级表：信标/星门 `10`；NPC / 工坊 / 休憩 `20`；叙事 / 渡口旧灯柱 `30`；旧箱 `40`；采集节点 `50`。距离仍是第一判定；0.05 m 并列容差避免浮点抖动导致 HUD 闪烁或歧义。
- `updateInteractionPrompt()` 每帧先重算 `activeInteraction`，HUD 文案直接取该目标的 `text`；`handleInteract()` **只执行同一个 `activeInteraction`**（不重新选择），保证 HUD 显示对象与 E 键执行对象严格一致。交互面板打开（包括环境叙事单页）时隐藏提示并清空 `activeInteraction`。
- 各交互点半径：叙事物件 `1.45–1.70 m`、渡口旧灯柱 `1.50 m`、旧箱沿用 `2.15 m`、NPC/工坊/采集沿用原半径。相邻物件（古渡口石碑/航簿/灯柱、塔基铭牌/塔内残页、芦苇栈道灯柱与采集点、营地旧箱与周边物件）通过半径和锚点分离，E2E 逐个从专用接近点验证不会误触。
- 环境叙事单页复用现有对话浮层样式（`panelKind: 'lore'`），新增「合上」提示；`E / Space / Enter / 点击` 合上，`Esc` 离开，不新增全屏过场或渲染通道。
- 调试 API 与快照暴露 `interaction`（`kind/id/text/distance`）、`lore`（`open/id/title`）、`ferryLamp`（`lit/x/z`）供 E2E 断言。

### 3. 五处环境叙事交互（约束三、四）

新增纯模块 `src/game/wetlandStory.ts`，数据与事务集中管理：

| ID | 物件/标题 | 坐标 (x,z) | 事件 ID | 首次奖励 |
| --- | --- | --- | --- | --- |
| `lore-ferry-stone` | 渡口石碑《渡口石碑》 | (-23.4, 86.6) | `lore:lore-ferry-stone` | 探索 +15 |
| `lore-ferry-log` | 半截航簿《半截航簿》 | (-20.0, 87.5) | `lore:lore-ferry-log` | 探索 +15 |
| `lore-tower-plate` | 塔基铭牌《观测塔铭牌》 | (34.25, 106.38) | `lore:lore-tower-plate` | 探索 +15 |
| `lore-tower-page` | 塔内残页《观测日志残页》 | (34.5, 108.55) | `lore:lore-tower-page` | 探索 +15 |
| `lore-reed-post` | 栈道尽头旧柱《旧灯柱刻字》 | (20.75, 95.55) | `lore:lore-reed-post` | 探索 +15 |

- 正文沿用大纲 §1.5 的五段地方志/航行日志/观测记录/民间刻字风格，逐字保持克制记录腔，不解释星门、镜界或世界观终极真相。
- `readWetlandLore(wetland, proficiency, loreId, day)` 纯事务返回 `{ ok, wetland, proficiency, firstRead, awarded, levelUps }`：`loreRead` 去重追加与一次性事件 `lore:<id>` 在同一结果中返回、由 app 一次 `commitState` 原子写入并立刻存档；重读同一处只打开文本不重复加 XP；`claimedEvents` 已有该事件时不重复发放，跨日仍为一次性。
- 5 个事件显式写入 `PROFICIENCY_ONCE_EVENTS`（15 XP / 探索），`resolveProficiencyEvent` 只接受白名单 ID，杜绝任意输入造 XP。

### 4. 三处湿地地标发现（约束三）

- 在 `LANDMARKS` 增补：`landmark:wetland`（沉星渡湿地，x 2, z 90, 半径 26）、`landmark:ancient-ferry`（古渡口，x -22, z 86, 半径 8）、`landmark:lost-tower`（落星台，x 34, z 108, 半径 9）。
- 复用现有 `syncLandmarks()` + `awardProficiencyEvent('landmark:<id>')` 一次性 +25 探索 XP 规则，不新建地标系统；事件 ID 稳定。
- 首次踏入湿地（`wetland.visited`）仍按原逻辑触发；地标发现与首次进入不冲突。重读/刷新/读档/跨日均由 `claimedEvents` 幂等保证。

### 5. 三位 NPC 状态化问候与分支话题（约束三、四）

`dialogues.ts` 最小扩展：

- `DialogueAction` 新增：`accept-daily-ferry-lamp`、`turnin-daily-ferry-lamp`、`accept-daily-shallow-sample`、`turnin-daily-shallow-sample`、模板动作 `` `npc-choice:${NpcChoiceKey}:${NpcChoiceOption}` ``、`npc-milestone:keeper` / `npc-milestone:artisan` / `npc-milestone:ranger`。
- `DialogueContext` 以**可选字段**扩展（旧测试/旧调用缺省时行为与原树完全一致）：`wetlandVisited?`、`daily?`、`npcChoices?`、`levels?`、`wetlandProgress?`、`materials?`（灯油/沉星砂/星辉草数量）、`craftedEquipment?`、`claimedEvents?`。
- **问候优先级（每个 NPC 独立文本）**：① 已有对应分支选择 → 分支问候；② 当日两条日常都完成 → 当日收尾问候；③ 湿地营地已清 / 队长已击败 → 湿地短问候；④ 原根节点/时段问候（原文不改）。问候作为 `start` 节点前置行追加，原主线根节点文案与选项顺序保持不变（旧测试与旧主线流程不受影响）。
- **分支话题与选择（一次性写入 `npcChoices`）**：
  - 岑岚：完成「驿火重燃」后可问「南边的旧渡」；选项 `先守好驿火`（`keeper:ferry = guard`）/ `我去看看旧渡`（`visit`）；选择后对应问候。
  - 闻砚：制作过任意装备或完成过任意强化后可问「工坊的新料」；选项 `强化靠材料`（`artisan:material = enhance`）/ `先把旧手艺磨稳`（`steady`）。
  - 云朔：完成「夜巡星岚」后可问「湿地的灯」；选项 `我夜里去`（`ranger:lamp = night`）/ `天亮再去`（`day`）。
- **Lv.7 里程碑话题（一次性事件）**：
  - 探索 Lv.7 → 岑岚「让我去看看落星台。」→ 事件 `npc:keeper:ferry-lore` +20 探索 XP。
  - 生活 Lv.7 → 闻砚「沉星砂怎么磨」→ 事件 `npc:artisan:sand-lore` +20 生活 XP。
  - 战斗 Lv.7 → 云朔「落星台那个队长」→ 事件 `npc:ranger:captain-lore` +20 战斗 XP。
  - 事件已在 `claimedEvents` 时不再展示可领奖选项（或重复执行也零发放），保证重对话/刷新/读档/跨日均不重复。
- **不锁内容**：任何分支只改变问候/话题文本，不锁主线/日常/NPC/区域/装备/奖励；三条主线任务状态机与交付逻辑不变。
- 分支问候示例文案：
  - 岑岚 guard：「灯先亮着，路才有人走。南边雾重，别走太深。」；visit：「石阶湿，踩稳。渡口红柱上那盏灯，早没人添油了。」
  - 闻砚 enhance：「沉星砂吃火，别贪快。急了，刃口会裂。」；steady：「慢慢来。东西用顺了，比什么都要紧。」
  - 云朔 night：「夜里浅滩反光，看不清深浅。提灯，别信水面。」；day：「天亮好。苇荡里那东西，最爱人低头看路的时候。」
  - 当日两日常全完成：岑岚「今天的灯和砂都齐了，歇着吧。」；闻砚「砂备齐了，灯油也换过了，今天炉边清闲。」；云朔「灯添了，砂也取了，今天湿地的路安静。」
  - 湿地进度：岑岚「南边的旧渡近来安静了些。」；闻砚「沉星砂还够用？不够再去浅滩取。」；云朔「落星台那披旧甲的，起身时慢，别在浅滩跟它比远。」

### 6. 两条日常委托与旧灯柱（约束二）

- 解锁：`wetland.visited === true` 后两人开放委托；与 NPC 对话接取写入 `daily.accepted`。`daily.day` 随 `worldTime.day` 重置（含 `accepted / lit / completed`）。
- **渡口换灯（`ferry-lamp`，岑岚）状态机**：
  1. `available`：未接取 → 岑岚对话出现「委托 · 渡口换灯」→ 动作 `accept-daily-ferry-lamp` 置 `accepted.ferryLamp = true`。
  2. `accepted`：古渡口旧灯柱成为可交互目标，提示「添灯 · 渡口旧灯柱（灯油 ×1）」。
  3. 交互 `E`：纯事务 `lightFerryLamp` 校验 `wetland.visited && accepted && !completed && !lit` 且背包 `lamp-oil ≥ 1`；**扣除 1 灯油 + 置 `lit.ferryLamp = true`** 在同一结果中提交；缺灯油/未接取/已添灯/已完成一律拒绝且不扣料、不改变状态。
  4. `lit`：灯柱暖色光点亮起；再次交互只提示“今日已添灯”，不重复扣油。回星岚驿找岑岚出现「交付 · 渡口换灯」。
  5. 交付：纯事务 `turnInFerryLamp` 校验 `accepted && lit && !completed`；奖励基础恢复药剂 ×1 与 +25 生活 XP（直接奖励，不占每日 60 重复上限）与 `completed.ferryLamp = true` 一次原子提交；满包时整笔失败、不置完成、可清理后重试。
  6. 已完成：音/提示“今日已换过灯”，再次对话/重复动作返回 `already-completed`，不扣料不重复发奖。
  7. 跨日：`daily.day` 变化 → 全部状态重置、灯柱光点熄灭，可再次接取换灯。
- **浅滩取样（`shallow-sample`，闻砚）状态机**：
  1. `available`：未接取 → 闻砚对话「委托 · 浅滩取样」→ `accept-daily-shallow-sample` 置 `accepted.shallowSample = true`。
  2. 交付：纯事务 `turnInShallowSample` 校验 `accepted && !completed`、背包 `sunken-sand ≥ 1` 且 `starlight-grass ≥ 3`；**扣除 沉星砂 ×1 + 星辉草 ×3 → 加入 灯油 ×1 → 置 `completed.shallowSample = true` → +25 生活 XP** 在一次结果中返回并一次 `commitState` 提交。任一材料不足/行囊放不下灯油/已领取均整笔失败，不扣料、不改变状态。
  3. 同日重复交付拒绝；刷新/退出/读档由存档字段恢复；跨日重置后可再次完成。
- 日常 XP 不写入 `claimedEvents`、不占 `proficiency.daily` 的 48/60 上限（独立 `daily.completed` 幂等），每天每条最多 25，共最多 50；`turnin-*` 动作返回 false 时对话回滚到最新树，避免显示“谢谢”却未交付。
- 旧灯柱视觉：已放置的结构保持不变，新增 `src/game/wetlandLamp.ts` 程序化暖色光点（CanvasTexture + `THREE.Sprite`，加色混合、透明、不投影、`depthWrite=false`）；**不新增实时点光源**以控制实时光源与全材质光照开销；`lit` 时可见并轻微呼吸，未点亮/跨日重置后隐藏（隐藏时不产生 Draw Call）。复用现有几何/材质/渲染管线，不新增后处理。

### 7. 舆图目标箭头联动与收尾（约束四、五）

- 新增纯函数 `resolveMinimapObjective({ playerX, playerZ, activatedBeacons, gateCompleted, daily, wetlandVisited, npcPositions })`：
  1. 优先：当日 `ferryLamp` 已接取未完成 → 未添灯目标为旧灯柱坐标；已添灯未交付目标为岑岚当前坐标；否则 `shallowSample` 已接取未完成 → 闻砚当前坐标。两者均接取时按固定顺序 `ferry-lamp → shallow-sample`（确定性）。
  2. 无追踪日常：门未完成时在**未激活的三座星门信标**中取离玩家最近的一座（不再按固定数组顺序）；三座全激活但星门未完成 → 星门；星门已完成且无日常 → `null`（隐藏箭头）。
  3. 永不指向第四座 `wetland` 信标（其常驻小图标保留）。
- `minimap.ts` 现有外圈箭头/脉冲逻辑保留，仅由 app 传入目标；不新增绘制容器或 WebGL 管线。快照暴露 `minimapObjective { source, dailyId?, targetId?, x, z }` 供 E2E。
- 版本与文档收尾：Phase 04-C 全部完成后 `package.json` 升级 `0.7.0`；同步更新 `GAME_DESIGN_DOCUMENT.md`、`README.md`、`CHANGELOG.md`、`docs/SAVE_SYSTEM.md`、`docs/PERFORMANCE.md`、`TEST_REPORT.md`、`KNOWN_ISSUES.md`、`PROJECT_STATUS.md`、`TASK_BOARD.md`、`.github/workflows/pages.yml` 注释；新增 `PHASE_04C_REPORT.md`、`PHASE_04_REPORT.md`（Phase 04 全面验收与 v0.7.0 发布报告）及对应证据 JSON/截图，历史证据一律不覆盖。

## 三、五项补充约束的验收口径

1. **统一 E 键交互**：纯函数单测覆盖同距并列按 priority、同 kind 按 id 字典序、超半径过滤、只返回一个目标；E2E 在 5 处叙事物件、旧灯柱、营地旧箱、采集节点、NPC 邻近锚点逐一验证 `snapshot.interaction.id/text` 与按 E 后实际打开的 `lore.id` / 实际动作一致，并包含相邻目标切换的无误交互断言。
2. **日常事务安全**：单测覆盖未接取拒绝添灯/交付、缺灯油添灯失败不扣料、重复添灯不重复扣油、已添灯未交付不可重复领奖、同日重复交付拒绝、满包原子失败、跨日重置、读档/刷新恢复、篡改 `daily` 清洗；E2E 覆盖真实接取→添灯扣油→交付发奖→同日重复被拒→保存→刷新→读档仍拒绝→跨日重置→可再次接取/完成。
3. **一次性奖励幂等**：单测逐项断言 5 个 `lore:*`（各 15 探索）、3 个 `landmark:*`（各 25 探索）、3 个 `npc:*`（各 20 对应熟练度）首次发放一次，重复调用/重读/刷新/读档/跨日 0 增长；E2E 验证重复交互/对话后 `claimedEvents` 与 XP 不重复增长。`beacon:wetland` 保持原一次性 +50 规则不被改动。
4. **叙事质量**：5 段文本对照大纲风格审查（地方志/航行日志/观测记录/民间刻字），不揭示星门、镜界或终极真相；分支只改对话/问候，不影响任务、奖励、装备、区域；三条主线任务状态机回归测试全部通过。
5. **性能与测试**：新增静态/动态内容尽量复用现有几何、材质、UI 与资源；**新增实时点光源 = 0**；旧灯柱仅 1 个按需可见 Sprite（隐藏时 0 draw call）；交互解析为纯数据循环无每帧对象池分配热点。保持 04-B 预算（Draw Calls ≤ 933、Triangles ≤ 878,000），有头 1080p 性能采样必须输出 idle 与 wetlandCombat 的 calls/tris 与 `budgetPassed`；Heap 长跑 ≥ 180 s（计划 190 s）记录初始值、分阶段采样、GC 式回落和长时间战斗后的变化，异常增长如实报告并定位。单测、E2E、历史回归（04-B 回归适配后作为 04-C 门禁，旧 04-B 证据不覆盖）、存档兼容（04-B v6、04-A v6、v5 旧档）、浏览器实测、GitHub Pages 线上探针全部执行。

## 四、执行顺序与完成定义

1. 本方案提交到 feature 分支（当前步骤）。
2. 第 1、2 模块：存档 v6 增量 + 统一交互模块 + 测试；第 3、4 模块：环境叙事/地标 + 事件表；第 5 模块：对话分支与问候；第 6 模块：日常委托 + 旧灯柱光点；第 7 模块：舆图目标与版本/文档/CI。
3. 完成本地全量验证：`npm run ci`、新单测、04-C E2E、04-C 历史回归、有头性能与 ≥180 s Heap 长跑、存档兼容实测；证据写 `docs/evidence/phase04c-*`，不覆盖旧证据。
4. 代码审查后合并 develop / main，使用独立 feature 分支；等待并核验 CI、Deploy Pages，运行线上探针。
5. 执行 Phase 04 全面验收（04-A/04-B/04-C 功能衔接、存档兼容、奖励幂等、性能/内存），升级 `0.7.0`，提交 `PHASE_04C_REPORT.md` 与 `PHASE_04_REPORT.md`，给出下一阶段发展建议并等待用户确认 Phase 05/后续方向。

**完成定义（DoD）**：五处叙事、三处地标、三位 NPC 问候/分支与 Lv.7 话题、两条日常委托及跨日重置、舆图箭头优先级全部可用；旧 04-B/04-A/v5 存档可读且状态保留；统一 E 键与日常事务测试全绿；单测/E2E/回归/性能/长跑/线上探针均有真实证据；文档、CHANGELOG、版本 0.7.0 与 CI/Pages 同步完成；未提前实现 04-C 之外的阶段内容。
## 五、实施校准记录（2026-12-29，实施阶段实测后追加）

- **观测塔叙事落位校准**：按原坐标 `(34.25, 106.38)` 与 `(34.5, 108.55)` 实测时，落星台塔基碰撞体把玩家推到约 `(34.73, 104.08)`，原铭牌中心距可达位置 2.35 m（交互半径 1.42 m）导致不可达，并且塔前宝箱更近；为满足“五处环境叙事全部真实可交互”的验收标准，最终将「观测塔铭牌」移至塔基南侧 `(34.25, 104.25)`（半径 1.42）、「观测日志残页」移至塔基北侧 `(34.5, 112)`（半径 1.42），相应更新 `teleportToLore` QA 锚点。两处均经真实 E 键与 HUD 一致性 E2E 验证可达且不误触宝箱；正文、分类、事件 ID 与奖励不变。
- **旧石碑 QA 锚点校准**：`lore-ferry-stone` 锚点从 `(-22.2, 86.6)` 调整到 `(-22.6, 86.6)`，避免碰撞推离后恰好超出 1.5 m 交互半径；仅 QA 传送锚点变化，叙事坐标与半径不变。
- **长跑时长**：复用 04-B 已验证的 185 s 有头长跑（`LONG_RUN_MS = 185000`，满足 ≥180 s 约束），未另行延长到 190 s；采样与 GC 回落口径同 04-B。
- **新增测试阶段**：在 04-B 性能脚本基础上新增 `lorePanel` 阶段（5 s）记录环境叙事面板打开时的 Draw Calls / Triangles；`idleOverview`、`wetlandTraversal`、`wetlandCombat` 仍按 04-B 预算（Draw Calls ≤ 933、Triangles ≤ 878,000）验收。
- **未提前实现**：Phase 04-C 不涉及敌人掉落/强化（04-B 已验收值不变）、不涉及 Phase 05 内容；`beacon:wetland` 一次性 +50 探索 XP 保持原规则，不并入新事件表。
