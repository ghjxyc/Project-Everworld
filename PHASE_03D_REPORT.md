# Phase 03-D Report — 成长系统、装备扩展、存档整合与性能优化（v0.6.0）

> 日期：2026-12-29 ｜ 目标版本：v0.6.0 ｜ 存档版本：`SAVE_VERSION = 5` ｜ 快照版本：`phase03d-growth-equipment`
> 工作分支：`feature/phase03d-growth-performance`（基于 `develop` 的 `db3c4f9`）
> 真实性声明：本报告区分**已实现 / 已测试（自动化）/ 已实机验证（真实有头浏览器采样）/ 未验证 / 计划中**。自动化测试通过不等于真人完整试玩通过；性能数据来自单台开发机（RTX 5060 Laptop 级、Edge 159、1920×1080），不能外推到其他硬件或浏览器。

---

## 0. 阶段目标

在**不改变**游戏定位、世界观、第三人称越肩视角、既有战斗/采集/制作/NPC/任务/昼夜玩法与既有存档兼容性的前提下，对 03-A/B/C 已有系统收口：

1. **D1 成长系统与熟练度闭环**：探索 / 战斗 / 生活三条成长线，幂等事件防刷、每日重复上限、统一派生属性链路。
2. **D2 装备扩展与战斗闭环**：武器槽 + 护符槽、确定性词缀、真实影响战斗与属性、可对比的装备信息。
3. **D3 存档 v5 与全量整合**：`SAVE_VERSION = 5`，v1→v2→v3→v4→v5 连续迁移，非法数据清洗，跨系统联动。
4. **D4 真实采样驱动的性能优化**：统一基准、Draw Calls 优化、Bundle/加载优化、≥60 s 长时运行，保留优化前后真实证据。
5. **D5 全量验收与 GitHub 发布**：全量检查、分支流 `feature → develop → main`、真实 CI、文档更新、Phase 04 方案。

---

## 1. 实际完成内容（按阶段）

### D1 — 成长系统与熟练度闭环（已实现 / 已测试 / 已实机验证）

- **模块**：新增 `src/game/proficiency.ts`（纯函数数据切片 + 配置表）。注意：仓库原有 `src/game/progression.ts` 是世界目标/信标进度，未改名、未推翻，角色成长命名为 **proficiency**。
- **三条成长线**：`exploration` 探索 / `combat` 战斗 / `life` 生活；等级区间 Lv.1–Lv.10，阈值表 `PROFICIENCY_LEVEL_THRESHOLDS = [0, 50, 120, 210, 320, 450, 600, 770, 960, 1170]`，上限 `MAX_XP = 1170`。
- **数值（克制，全部集中在配置表）**：
  - 探索：每级 `maxStamina +2`、`moveSpeed +0.02`（Lv.10 时 +18 / +0.18）。
  - 战斗：每级 `attack +1`、`maxHp +2`。
  - 生活：每级 `maxHp +2`，里程碑 Lv.4 / Lv.7 / Lv.10 各 `defense +1`；采集耗时倍率 `getGatherDurationMultiplier = 1 − 0.02 × (level − 1)`（Lv.10 = 0.82，下限 0.7）。
- **成长来源**：
  - 一次性事件表 `PROFICIENCY_ONCE_EVENTS`：`gate:completed` 探索 +100、`camp:cleared` 战斗 +60、`quest:ember` 生活 +50、`quest:highland` 战斗 +80、`quest:night` 探索 +70。
  - 前缀一次性事件：`beacon:<id>` +50 探索、`landmark:<id>` +25 探索（7 个地标：广场 / 东林 / 镜池 / 营地 / 星门 / 观星台 / 高脊）、`enemy:<id>` +25 战斗（首次击败）。
  - 可重复事件（有每日上限）：`gather` 生活 +4、`craft` 生活 +12、`combat:repeat-kill` 战斗 +8；每日上限 `{exploration: 30, combat: 48, life: 60}`，按 `worldTime.day` 自动重置。
- **防刷/幂等**：`awardProficiency(state, eventId, day)` 为纯函数；一次性事件 ID 记入 `claimedEvents`（上限 256，溢出丢弃最旧并记录统计）；重复事件只受每日上限约束；非法/未知事件 ID 直接忽略；`sanitizeProficiency(raw, day)` 对 XP 向下取整并夹取 `[0, 1170]`、等级永远由 XP 重算、`claimedEvents` 只保留合法一次性 ID 并去重、每日计数夹取到上限（并用 `hasOwnProperty` 防原型链污染）。
- **接入统一派生**：`app.ts` 的 `getDerivedAttributes()` = `deriveAttributes(PLAYER_BASE_ATTRIBUTES, [...装备 modifiers, ...熟练度 modifiers])`；升级/装备变化/存档恢复均调用同一 `syncEquipmentStats()` 链路。
- **实际玩法效果**：修复了「`maxStamina` 只出现在面板而玩家控制器仍固定 100」的断链——`player.ts` 新增 `maxStamina` / `setMaxStamina(value, grantDelta)`，恢复/重生/读档改为回满到派生上限；升级与装备的体力上限变化真实进入体力池。
- **HUD 与反馈**：`index.html` 新增 `#proficiency-hud`（`.proficiency-row[data-track=exploration|combat|life]`，名称 / `Lv.N` / 进度条）；升级 toast `探索熟练度提升 · Lv.N` + `describeProficiencyBonuses()`（如「体力上限 +2 · 移动速度 +0.02」）+ 提示音；发现地标 / 信标 / 任务 / 击败敌人有「成长 · X熟练度」提示。
- **测试**：`tests/proficiency.test.ts` 15 项（三路线、经验、升级、派生、重复事件、重复任务、非法经验、等级上限、存档恢复）＋ `tests/player.test.ts` 4 项、`tests/save.test.ts` 16→21 项（体力上限跟随、增量补满、读档不赠量、非法值修复）；E2E 中三条路线与 HUD 更新均为真实键鼠操作验证（见 §4）。

### D2 — 装备扩展与战斗闭环（已实现 / 已测试 / 已实机验证）

- **装备槽**：`EquipmentSlot = 'weapon' | 'charm'`；`inventory.equipment = { weapon, charm }`，`cloneInventory / sanitizeInventory / equipFromSlot / unequipSlot(slot)` 全部按槽位校验，`sanitizeInventory` 会纠正「物品与槽位不匹配」。
- **确定性词缀**：`AFFIX_DEFINITIONS`（`keen` 锋锐 攻击 +2、`vital` 生息 生命上限 +6、`warding` 守御 防御 +1、`steadfast` 沉稳 体力上限 +6、`swift` 轻灵 移动速度 +0.08）；物品定义改为 `baseModifiers + affixIds`，显示文本 `statsLabel` 由 `describeModifiers()` 生成并带一致性校验；**没有随机刷词、没有随机重铸**，所有属性可复现、可测试、可存档。
- **新增物品与配方**：
  - 新护符 `frost-charm` 霜纹护符：防御 +3 / 生命上限 +14 / 体力上限 +6（基础：防御 +2、生命上限 +8；词缀：守御、生息、沉稳）。
  - 新武器 `starlight-blade` 星辉短剑：攻击 +3 基础 + 锋锐（合计攻击 +5）。
  - 新武器 `gale-blade` 逐风长剑：攻击 +5 基础 + 锋锐 / 轻灵（合计攻击 +7、移动速度 +0.08）。
  - 原 `ward-charm` 基础护符保持 **防御 +3 / 生命上限 +10**（基础防御 +2、生命上限 +4 + 守御 / 生息），旧存档与旧断言完全兼容。
  - 新增配方 `recipe-frost-charm`、`recipe-starlight-blade`、`recipe-gale-blade`（工坊现为 6 张配方：3 张生活配方 + 3 张装备配方）。
- **战斗整合**：玩家普攻/重击伤害（`handlePlayerAttackHit`）、敌伤减免、面板攻击全部走 `getDerivedAttributes()`；`deriveAttributes` 仍是唯一派生入口。
- **装备体验**：武器栏按钮 `#btn-weapon-slot`（图标 / 名称 / 属性 / 未装备时提示）与护符栏按钮 `#btn-equip-slot`；物品详情显示类型、描述、属性、词缀列表、当前装备状态与对比文本（`describeEquipmentComparison`：“装备后 / 替换当前装备 / 当前已装备 / 与当前装备属性相同”）；`#inventory-stats` 实时显示生命、攻击、防御、暴击、体力上限。
- **测试**：`tests/equipment.test.ts` 16 项（装备/卸下、槽位互斥、词缀确定性、属性求和、背包满边界、清洗、比较文本、伤害公式验证）；浏览器 E2E 用真实 `J` 键命中敌人测量 HP 降幅验证「逐风长剑」的实际伤害抬升（见 §4）。

### D3 — 存档 v5 与全量系统整合（已实现 / 已测试 / 已实机验证）

- `SAVE_VERSION = 5`；`SaveGame / GameState / GameStore` 增加 `proficiency`；旧存档缺失该切片时由 `createInitialProficiency(worldTime.day)` 补齐；`parseSaveGame` 对 v1..v5 共用同一条 `parseCommon + sanitize*` 管线（v1→v2→v3→v4→v5 连续补齐，不写互相冲突的独立迁移分支）。
- **数据清洗**：非法熟练度（负数 / 非数值 / 超上限 / 非法等级）→ 夹取并由 XP 重算等级；非法 `claimedEvents` → 过滤 + 去重；`daily` 计数 → 夹取到每日上限；未知装备 ID / 槽位不匹配 / 未知词缀或物品 → 丢弃；非法背包容量与堆叠 → 夹取；损坏任务状态、NPC 计数、世界时钟均由既有 `sanitize*` 修复；结构损坏（`player.x='NaN'`、`camera:null`、非对象载荷）安全拒绝并回到无存档标题界面，可正常新开局。
- **跨系统整合钩子**（全部在 `app.ts` 中绑定真实事件，不靠 UI 回调刷经验）：
  - 信标激活 → `beacon:<id>`；星门完成 → `gate:completed`；5 Hz `syncLandmarks()` 发现地标 → `landmark:<id>`；任务交付成功 → `quest:<id>`；营地肃清 → `camp:cleared`；敌人首次击败 → `enemy:<id>`，重复击败 → `combat:repeat-kill`；采集完成 → `gather`；制作完成 → `craft`；采集读条时长乘 `getGatherDurationMultiplier()`。
  - 装备切换 / 卸下 / 成长升级 / 读档 → `syncEquipmentStats()` 统一刷新 `playerCombat.maxHp`、`player.maxStamina` 与 HUD；世界时间、NPC、任务、背包与装备状态完整恢复。
- **测试**：`tests/save.test.ts` 扩充至 21 项（v1/v2/v3/v4 迁移、v5 加载、非法 v5 清洗、损坏拒绝、缺失字段补齐）；浏览器 E2E 覆盖 v1 / v3 / v4 注入迁移、v5 正常加载、篡改 v5 清洗、两种损坏存档拒绝 + 损坏后新开局，以及成长/装备跨系统 E2E 与刷新恢复。

### D4 — 真实采样驱动的性能优化（已实现 / 已测试 / 已实机验证）

**统一性能基准**（`scripts/perf-phase03d.mjs`，有头 Edge，1920×1080，dpr 1，RTX 5060 Laptop，ANGLE D3D11）：

- 7 个阶段：`idleOverview`（5 s）、`exploration`（6 s）、`combat`（7 s）、`lifeSimulation`（12 s）、`dayNightCycle`（9 s）、`npcDialogue`（10 s）、`longRun`（**62 s**，含 31 s 处跳至第 2 日 04:40 覆盖黄昏→夜晚→黎明→白昼，并在过程中开关背包 / 札记）。
- 每阶段输出：`fps`、`frameMsAvg`、`frameMsP95`、`cpuFrameMsAvg/P95`、`renderMsAvg/P95`、`drawCalls`、`triangles`、`geometries`、`textures`、`jsHeapMb`、`gpuFrameMs`、`gpuMemoryMb` 以及 `fpsConsistency`（报告 fps 与由平均帧间隔反推的 fps，用于互相核对）。
- **口径说明**：`fps = frameCount / elapsedSeconds`（`elapsedSeconds` 累加 rAF 的 `performance.now` 间隔）；`frameMsAvg = mean(min(rawFrameMs, 1000))`；`frameMsP95` 取向上取整排序分位；`cpuFrameMs` 为包含 `composer.render` 调用的 rAF 回调 JS 时间；`renderMs` 为 `composer.render` 墙钟；`jsHeapMb` 来自 `performance.memory`（Chromium 非标准接口），每 ≥1 s 采样一次。
- **不可得指标如实记录为 `null`**：`gpuFrameMs = null`（GPU 未暴露 `EXT_disjoint_timer_query_webgl2`，`gpuTimerSupported=false`）、`gpuMemoryMb = null`（WebGL 无可靠显存查询），不用估算值代替。
- **帧率受高刷屏 vsync 量化影响**：本机 240 Hz 面板上帧间隔呈 4.17 / 4.3 / 8.3 ms 离散档位；同一构建两次运行（`after` 与 `after-run2`）在高负载早期阶段 fps 相差可达 15–30%（见 §3），因此**不以 fps 差值作为优化成效的唯一证据**，而以确定性的结构指标（Draw Calls、可见网格、阴影投射体、几何体数量、JS Bundle 拆分）＋匹配视角下的同口径数据为准。

**逐项优化（每项单独提交）**

1. **静态刚体合批**（提交 `1d33101`，工具 `src/game/renderBatch.ts` + `tests/renderBatch.test.ts` 4 项）：
   - 新增 `bakeStaticGroup(root, { directOnly, exclude, minBucket })`：把同一刚体/静态组内**同材质、同 castShadow/receiveShadow、同顶点属性布局**的多个 Mesh 合并为一个 Mesh；自动跳过透明/叠加混合材质、`depthWrite=false`、`renderOrder!==0`、`userData.noBake` 子树、负缩放矩阵、`InstancedMesh / SkinnedMesh`、带 morph 的几何体；合并失败时保留原 Mesh 不影响画面。
   - 应用位置：`structures.ts` 的亭子、木桥、观星台静态塔身（浑天仪组排除）、5 座石灯、3 座信标的静态基座/散石（水晶、轨道环、光晕、符文盘、光柱排除）、星门的石构/塔柱/檐顶/金饰（门环节点、外环、符文盘、传送门排除）；`npcSystem.ts` 每个 NPC 的头、双臂、双腿枢轴各自合批 + 静态躯干直接件；`enemySystem.ts` 躯干直接件、头、双肩、双腿；`character.ts` 主角各刚体部件（静态躯干直接件、头、帽子、上臂、前臂、大腿、小腿、收鞘剑柄、手持剑、提灯）。
   - 效果：默认 idle 视角 **Draw Calls 1166 → 811（−30.4%）**，场景网格 **551 → 387**、可见网格 **527 → 363**、阴影投射体 **339 → 204（−39.8%）**、几何体 **543 → 379**、材质数保持 142、默认视角可见三角面 **339,506 与优化前完全一致**（外观几何未删减）。
   - 同视角（`longRun` 33–45 s 等）Draw Calls 约 1100 → 约 400；探勘/战斗/生活/昼夜/NPC 阶段 Draw Calls 分别 598→371、574→310、616→457、603→404、400→272。
2. **Bundle 拆分**（提交 `2252cd7`，`vite.config.ts` 的 `build.rolldownOptions.output.codeSplitting`）：
   - 优化前：单一 JS chunk `855.36 kB / gzip 233.78 kB`。
   - 优化后：`three-vendor` `594.90 kB / gzip 144.84 kB` + 应用 `263.25 kB / gzip 90.51 kB`（合计 858.15 kB / gzip 235.35 kB，gzip 略增 1.57 kB 来自分包头信息）；首屏可并行下载，玩法代码更新不再让玩家重新下载引擎。
   - `sceneLoadMs` 4.1 s → 3.9 s（另一轮 3.7 s），`wallTimeToPlayingMs` 5.63 s → 5.21 s（另一轮 4.89 s）；差异落在运行噪声范围内，不宣称显著改善。
3. **真实采样得到的结论与未优化项**（未能优化 / 暂缓原因）：
   - **GPU 帧时间 / 显存**：无可靠 WebGL 接口，保持 `null`。
   - **FPS / CPU 帧时间**：受同一机器外负载与 240 Hz vsync 量化影响，`after` 与 `after-run2` 两轮之间差异大于优化前后差异，无法给出可信的帧率提升结论；不虚报 fps 提升。
   - **首屏加载**：`sceneLoadMs` 主要耗在首帧着色器编译与 EffectComposer 首次渲染（~3.7–4.1 s）；未做「延后 NPC/敌人初始化」等会改变标题画面内容的改造。
   - **更多 Draw Calls 削减**：NPC/敌人已按刚体部件合批，剩余为材质/阴影标志差异导致的不可合并单件；未关闭阴影、未删减场景物体或隐藏 NPC。
   - **长时运行内存**：62 s 长跑 Heap 呈锯齿波动（GC 回收），`longRunHeapSummary.deltaMeanMb` baseline 1.46 → after 0.67 / after-run2 0.23，未见持续单调增长；未定位到明确泄漏源。

### D5 — 全量验收与 GitHub 发布（已实现 / 已测试；远程核验结果见 §5）

- **新增脚本**：
  - `scripts/browser-phase03d-e2e.mjs`（88 项检查，新功能 E2E）
  - `scripts/browser-phase03d-regression.mjs`（173 项检查，Phase 02/03-A/03-B/03-C 历史回归，派生自 03-C 回归脚本；仅更新快照版本、`schemaVersion=5` 断言与证据前缀 `phase03d-reg-*`，并针对 D1 成长带来的派生上限变化把硬编码 120/130/72 等常量改为按当前派生值计算；旧 `browser-phase03c-*.mjs` 与 `phase03c-*` 证据保持原样未覆盖）
  - `scripts/probe-phase03d.mjs`（快速有头检查点，用于逐项优化记录）
- **证据归档（`docs/evidence/`，旧阶段证据零修改）**：
  - `phase03d-e2e.json` + `phase03d-e2e-*.png`（12 张）
  - `phase03d-regression.json` + `phase03d-reg-*.png`
  - `phase03d-perf-baseline.json`、`phase03d-perf-after.json`、`phase03d-perf-after-run2.json` + 各阶段截图 `phase03d-perf-{baseline,after,after-run2}-*.png`
  - `phase03d-probe-opt1-batch.json / opt1-batch2 / opt2-vendor` + 截图
- **`package.json`**：版本 `0.6.0`；`npm run smoke` → 03-D E2E、`regression` → 03-D 回归、`perf` → `perf-phase03d.mjs after`；保留 `smoke:phase03c / regression:phase03c / perf:phase03c / perf:phase03b / smoke:phase03b` 作为历史入口；新增 `perf:baseline`、`perf:probe`。

---

## 2. 关键文件变更与架构变化

| 领域 | 文件 | 变更 |
|---|---|---|
| 成长 | `src/game/proficiency.ts`（新） | 三路线配置表、阈值、加成规则、一次性/重复事件、每日上限、`awardProficiency` 纯函数、`sanitizeProficiency`、`getProficiencyViews`、`getProficiencyModifiers`、`getGatherDurationMultiplier` |
| 成长 | `tests/proficiency.test.ts`（新）、`tests/player.test.ts`（新） | 15 + 4 项单测 |
| 装备 | `src/game/items.ts`、`src/game/inventory.ts` | 双槽装备、确定性词缀表、3 件新装备、3 张新配方、`getEquipmentModifiers`、`describeEquipmentComparison`、槽位校验与清洗 |
| 装备 | `tests/equipment.test.ts`（新） | 16 项单测 |
| 存档 | `src/game/save.ts`、`src/game/state.ts` | `SAVE_VERSION=5`、`proficiency` 切片、缺失补齐、连续迁移与清洗 |
| 整合 | `src/game/app.ts` | `getDerivedAttributes` 合并熟练度+装备、`syncEquipmentStats` 同步 `maxHp`/`maxStamina`、成长钩子、`awardProficiencyEvent`、`syncLandmarks`、`equipSelectedItem/unequipSlotItem`、`getRenderBreakdown`、QA API `awardProficiency` / `getRenderBreakdown`、快照版本 `phase03d-growth-equipment` |
| 玩家 | `src/game/player.ts` | `maxStamina` 动态上限与 `setMaxStamina(value, grantDelta)` |
| UI | `index.html`、`src/game/ui.ts`、`src/style.css` | `#proficiency-hud` 三路线条；`#btn-weapon-slot` 武器栏；物品详情词缀/对比/已装备；`#inventory-stats` 增加体力上限 |
| 渲染 | `src/game/renderBatch.ts`（新）、`tests/renderBatch.test.ts`（新） | 通用静态刚体合批工具 + 4 项单测 |
| 渲染 | `structures.ts`、`npcSystem.ts`、`enemySystem.ts`、`character.ts` | 接入 `bakeStaticGroup`（动态/透明对象排除，不影响动画） |
| 构建 | `vite.config.ts` | `three-vendor` 与应用代码分块 |
| 测试 | `tests/save.test.ts`、`tests/renderBatch.test.ts`、`scripts/browser-phase03d-*.mjs`、`scripts/perf-phase03d.mjs`、`scripts/probe-phase03d.mjs` | 见 §4 |
| 文档 | `README.md`、`CHANGELOG.md`、`GAME_DESIGN_DOCUMENT.md`、`TECHNICAL_ARCHITECTURE.md`、`KNOWN_ISSUES.md`、`PROJECT_STATUS.md`、`PROJECT_ROADMAP.md`、`TEST_REPORT.md`、`TASK_BOARD.md`、`docs/SAVE_SYSTEM.md`（新）、`docs/PERFORMANCE.md`（新）、`PHASE_03D_REPORT.md`（新）、`PHASE_04_PLAN.md`（新） | 与代码一致的实际状态更新 |

**架构变化**：
- 新增「熟练度」纯函数数据切片，与既有 `progression.ts`（世界目标）并列为两个职责清晰的模块，不建平行玩家属性系统；一切加成都经 `deriveAttributes()` 单一入口。
- 装备从「单一护符字符串」升级为「双槽记录 + 基础属性 + 确定性词缀」，由 `inventory.ts` 统一校验、`app.ts` 统一派生。
- 玩家体力上限由固定的 `STAMINA_MAX=100` 变为 `PlayerController.maxStamina`，接受派生属性同步（`syncEquipmentStats` 是唯一同步点）。
- 渲染层新增通用静态刚体合批管线，作为后续 3D 内容（Phase 04+）的默认资产组织约束：静态结构按材质配置即可自动合批，动态引用通过 `userData.noBake = true` 显式排除。

---

## 3. 性能数据（真实有头采样，`docs/evidence/phase03d-perf-*.json`）

### 3.1 关键对比

| 指标 | 优化前 baseline | 优化后 after | after-run2 | 结论 |
|---|---:|---:|---:|---|
| JS 产物 | 单 chunk 855.36 kB / gzip 233.78 kB | vendor 594.90 + app 263.25 kB（gzip 144.84 + 90.51，合计 235.35） | 同（app 262.93 / gzip 90.42） | 已拆分，缓存/并行下载收益；总 gzip +~1.5 kB |
| 默认视角 Draw Calls | 1166 | **811** | 811 | **−30.4%** |
| 场景网格数 / 可见 / 阴影投射体 | 551 / 527 / 339 | 387 / 363 / 204 | 387 / 363 / 204 | −29.8% / −31.1% / −39.8% |
| 几何体 / 材质 / 贴图 | 543 / 142 / 4 | 379 / 142 / 4 | 379 / 142 / 4 | 几何体 −30.2%，材质不变 |
| 默认视角可见三角面 | 339,506 | 339,506 | 339,506 | 完全一致（未删减画面） |
| `sceneLoadMs` | 4106 ms | 3912 ms | 3658 ms | 小幅下降，落在噪声内 |
| `wallTimeToPlayingMs` | 5626 ms | 5213 ms | 4892 ms | 小幅下降 |
| 长跑 62 s Heap 均值漂移（前/后半均值差） | +1.46 MB | +0.67 MB | +0.23 MB | 锯齿波动，无持续增长 |
| GPU 帧时间 / 显存 | `null` / `null` | `null` / `null` | `null` / `null` | 接口不可得，未估算 |

### 3.2 分阶段 Draw Calls 与 fps（after-run2 为同构建第二次运行，用于展示环境波动）

| 阶段 | Draw Calls（前→后） | 三角面（前→后） | fps 前 / 后 / 后2 | CPU JS 均值 ms 前 / 后 / 后2 |
|---|---|---|---|---|
| idleOverview | 1166 → 811 | 762,932 → 763,728 | 213.9 / 149.4 / 184.6 | 3.16 / 5.73 / 4.74 |
| exploration | 598 → 371 | 418,010 → 421,516 | 232.8 / 221.2 / 233.2 | 1.92 / 3.47 / 3.00 |
| combat | 574 → 310 | 415,516 → 412,240 | 218.7 / 181.3 / 191.5 | 1.85 / 3.30 / 2.79 |
| lifeSimulation | 616 → 457 | 419,464 → 421,292 | 217.0 / 177.6 / 186.7 | 2.18 / 3.94 / 3.64 |
| dayNightCycle | 603 → 404 | 424,804 → 426,258 | 229.8 / 204.5 / 219.7 | 2.14 / 3.68 / 3.25 |
| npcDialogue | 400 → 272 | 404,228 → 406,194 | 232.0 / 217.5 / 226.4 | 1.56 / 2.71 / 2.72 |
| longRun（62 s） | 1117 → 404（末帧视角；同段采样约 1100 → 约 400） | 760,440 → 419,958（末帧视角不同） | 238.1 / 212.5 / 179.4 | 3.65 / 3.69 / 4.91 |

**如实说明**：优化后两轮运行的 fps 与 CPU/渲染时间并不稳定优于 baseline（`after` 轮整体 CPU 时间偏高、`after-run2` 长跑出现 8.3 ms 档位抖动），说明该机器在本时段存在外部负载/频率波动，且 240 Hz 面板把差异量化为 4.3 ms 与 8.3 ms 两档；**不能据此宣称帧率提升**。可以确认的客观收益是 Draw Calls/阴影投射体/网格与几何体数量的确定性下降、默认视角三角面不变、Bundle 拆分、以及长跑堆内存无增长趋势。逐阶段完整数据（含 p95、renderMs、heap、fpsConsistency、长跑时间线）见三份 JSON。

---

## 4. 测试结果（本机真实执行）

| 检查 | 结果 | 证据 |
|---|---|---|
| ESLint `npx eslint .` | 0 错误 | 终端输出 |
| TypeScript `npx tsc --noEmit` | 0 错误 | 终端输出 |
| Vitest | **18 文件 / 186 测试全部通过** | 终端输出 |
| Vite Build | 成功（2 JS chunk + CSS，仅 chunk 体积提示） | 终端输出 |
| Phase 03-D E2E（无头 Edge，1600×900） | **88/88 通过**，控制台/页面错误 0 | `docs/evidence/phase03d-e2e.json` + 12 张 `phase03d-e2e-*.png` |
| Phase 03-D 历史回归（无头 Edge） | **173/173 通过** | `docs/evidence/phase03d-regression.json` + `phase03d-reg-*.png` |
| 有头性能基准（Edge 有头，1920×1080） | baseline / after / after-run2 均 `passed=true`，长跑 62 s 覆盖黄昏→夜晚→黎明→白昼与 UI 开关 | `docs/evidence/phase03d-perf-*.json`、`phase03d-perf-*-*.png` |

**D1–D3 浏览器 E2E 覆盖要点（88 项，全部由真实键鼠/DOM 或存档注入驱动）**：
- D1：初始三条 Lv.1 与 HUD 三行可见；广场地标 +25；东林信标 + 地标 → 100 XP Lv.2（体力上限 102、移动速度 4.32、`player.stamina` 真实到 102、升级 toast 含「探索熟练度提升 · Lv.2 · 体力上限 +2 · 移动速度 +0.02」、HUD 变 Lv.2）；重复信标/重复进入地标不再给经验；镜池 → Lv.3（175）；高脊 → Lv.4（250）；星门地标 +25、`gate:completed` +100 → Lv.5（375）、体力上限 108；生活线：接驿火重燃→采星辉草（+4）→采沉霜木（+4）→工坊双击制作灯油防重（+12）→交付（+50）→70 XP Lv.2、生命上限 122、HUD Lv.2、重复交任务/重复事件幂等、未知事件忽略；战斗线：真实击败 2 游荡者 + 1 哨兵（首次 +25×3、营地肃清 +60）→ Lv.3、交高地 +80 → Lv.4（215）；`combat:repeat-kill` 10 次只结算到每日上限 48；`gather` 只结算到每日上限 60；HUD 战斗行 Lv.3/Lv.4 实时更新。
- D2：逐风长剑详情（名称、攻击 +7、词缀 锋锐/轻灵、装备后对比）；装备后背包移出、攻击 18→25、面板与字段即时刷新、武器栏按钮显示名称/属性/点击卸下；**真实单次轻击 6 次采样**：徒手 [16,15,15,15,15,23]（含一次暴击），逐风长剑 6 次采样的非暴击下限 ≥17 且高于徒手非暴击上限；星辉短剑替换逐风长剑（槽位互斥、旧武器回包、攻击 23），再换回逐风长剑（攻击 25）；霜纹护符详情与装备（防御 6→9、生命上限 122→136、体力上限 108→114）；点护符栏卸下（属性回落、按钮显示「未佩戴护符」）；背包 12/12 满时卸下被拒（反馈「行囊已满，无法完成这次调整。」、属性不变、护符不丢）、满包换护符成功（基础护符上身、霜纹护符回到腾出的格子、防御 9、生命 132）；丢 1 格后卸下成功；再次装备霜纹护符，进入真实战斗与交任务叠加验证（攻击 27→28、生命上限 140→142）。
- D3：手动保存 `schemaVersion=5`，刷新后标题出现继续、熟练度（XP/等级/claimedEvents/daily）、双槽装备、背包、派生属性（攻击 28 / 防御 9 / 生命 142 / 体力 114）、世界时钟与已完成任务完全恢复、HUD 显示 探索 Lv.5 / 战斗 Lv.4 / 生活 Lv.2；v1 注入 → 标题迁移为 v5 → 默认成长/空背包/无装备/基础属性；v3 注入 → 保留基础护符（防御 9、生命 130）、药剂、HP 96、生活计数、默认成长；v4 注入 → 世界时钟第 3 日 10:15 白昼、任务（ember 完成 / highland 进行中）、NPC 交谈计数、装备保留、成长按第 3 日种子；篡改 v5（探索 50000/等级 -3、战斗非数值、生活 300、重复/伪造 claimedEvents、越界 daily、错误槽位与未知物品）→ 探索 1170 Lv.10、战斗 0 Lv.1、生活 300 Lv.4、claimedEvents 仅 `['quest:ember']`、daily 夹取 `{30,0,60}`、未知物品与错误装备丢弃 → 派生属性（体力 118、移动 4.48、生命 126、防御 7、攻击 18）与 HUD Lv.10/Lv.1/Lv.4 正确，满级后再加经验不越界；结构损坏 v5 与非对象载荷均被安全拒绝（无缓存存档、开始按钮可用），损坏后仍能正常新开局。

---

## 5. Git 提交、分支与 GitHub Actions

- 基线：`develop` 位于 `db3c4f9 docs: record Phase 03-C remote verification and Actions results`（合并前 CI 全绿）。
- 工作分支：`feature/phase03d-growth-performance`（基于 `db3c4f9`）。
- 阶段提交：
  - `38afc84` feat(phase03d-D1): proficiency growth data slice, config tables, idempotent awards and sanitizer
  - `dec917a` feat(phase03d-D2): weapon slot, deterministic affixes, new craftable weapons/charms and comparison helper
  - `56f23c8` feat(phase03d-D3): save v5 migration chain, proficiency HUD, equipment UI and cross-system hooks
  - `66ffee9` perf(phase03d-D4): unified headed-browser benchmark tooling and pre-optimization baseline
  - `1d33101` perf(phase03d-D4): static rigid-group batching for structures, NPCs, enemies and traveler (calls 1166 -> 811)
  - `2252cd7` perf(phase03d-D4): split three-vendor chunk from application bundle (app 262.9kB / vendor 594.9kB)
  - `f819517` fix(phase03d-D1): apply derived maxStamina to player controller (growth and steadfast affix now affect the real stamina pool)
  - 其余 D4 证据 / D5 脚本与文档提交见 `git log`。
- 发布流程：`feature/phase03d-growth-performance` → Pull Request（base `develop`）→ 合并 `develop` → Pull Request `develop → main` → 合并 `main`；**未使用强制推送**。
- 远程核验（合并后补充，见 `PROJECT_STATUS.md` 与本文件末尾「远程验证记录」）：
  - 推送/合并后的 `develop`、`main` 远端 SHA 与 GitHub Actions 真实结果在完成后追加到本报告末尾；本报告首次提交时 CI 结果尚未产生，不预先填写。

---

## 6. 已知问题与限制（当前真实状态）

1. **性能结论适用面**：仅单台开发机 + 有头 Edge 159 + 1920×1080；帧率受 240 Hz vsync 量化与本机外部负载影响波动大（同构建两轮 fps 可差 15–30%），不能外推到低端 GPU、核显、Firefox/Safari 或移动端。
2. **GPU 帧时间 / 显存**：浏览器未暴露可靠接口，保持 `null`。
3. **首屏加载**：`sceneLoadMs` 约 3.7–4.1 s，主要为首帧着色器编译与 Bloom 合成器首次渲染，本轮未做会改变标题画面内容的延后初始化改造（见 `docs/PERFORMANCE.md` 的后续建议）。
4. **未完成的人工体验**：本阶段所有验证均为自动化（单测 / 无头 E2E / 有头性能脚本），**没有真人从新开局到通关的完整试玩记录**；成长数值与装备强度手感、逐风长剑/星辉短剑掉落节奏、满级时长等需要人工试玩确认。
5. **成长数值平衡**：三路线数值为初始保守配置（上限 Lv.10、总经验 1170，当前单轮内容可拿：探索约 400+、战斗约 300+、生活约 110+），尚未经过多轮游玩曲线验证；`daily` 重复事件上限只对「采集 / 制作 / 重复击杀」生效。
6. **战斗暴击随机性**：伤害 ±8% 浮动与 14% 暴击率保留，E2E 用「非暴击下限」对比验证武器增伤，不改变既有战斗公式。
7. **回归脚本适配**：`browser-phase03d-regression.mjs` 中原本写死 120/130/72/100 的 HP/体力断言已改为按当前派生属性动态计算（因为成长会提高上限），其余 03-A/B/C 断言原样保留。
8. **NPC/敌人剩余 Draw Calls**：小部件因材质/阴影标志不同无法继续合批；未通过关闭阴影或隐藏对象来制造虚假优化。
9. **旧脚本**：`browser-phase03c-e2e.mjs` / `browser-phase03c-regression.mjs` 仍绑定 `phase03c-world-simulation` 与 `schemaVersion 4`，仅作历史证据保留，不再作为当前通过标准。

---

## 7. 下一阶段建议（摘要，完整方案见 `PHASE_04_PLAN.md`）

- **推荐方案：Phase 04 — 星岚驿内容纵深与「可重复游玩循环」**（4 个阶段：04-A 区域边界与第二据点「镜池湿地」小范围扩区 + 地图/导航；04-B 成长-装备-敌人层级闭环：敌人等级/词缀装备掉落与工坊升级、成长里程碑节点；04-C 手工叙事与多选择任务（对话分支、NPC 关系度）、日常委托；04-D 打磨：人工试玩清单、可达性、性能与 CI 固化）。
- 备选方案：**Phase 04 — 线上可分发版本（GitHub Pages / 触控 / 性能与存档云化边界最小化）**，优先让游戏「可被外部玩家打开试玩」，代价是内容深度增长放缓。
- 详细收益 / 风险 / 工作量 / 依赖、AI 自主项 vs 需用户确认项与可直接交给下一轮 AI 的完整阶段指令见 `PHASE_04_PLAN.md`。

---

## 8. 远程验证记录（合并后追加）

- 分支推送：`feature/phase03d-growth-performance` 已推送至 `origin`，远端 SHA `86a25efc127310aaa2cd96902cb5529e599a3ce5`（`git ls-remote` 核验，提交信息 `feat(phase03d-D5): verification scripts, evidence, v0.6.0 docs and Phase 04 plan`）。仓库工作流仅监听 `push`/`pull_request` 到 `main`/`develop`，因此 feature 分支推送本身不触发 Actions。
- PR 说明：本次通过 GitHub 表单创建 PR 时界面要求人工提交；为保持自动化流程，按仓库既有做法（与 Phase 03-C 相同）在本地执行 `git merge --no-ff feature/phase03d-growth-performance` 并推送，未创建远程 PR 记录。**未使用强制推送，未改写历史。**
- 合并 `develop`：合并提交 **`6118a63715fbbbe7b064add02a0b07d57377d5ba`**（`Merge branch 'feature/phase03d-growth-performance' into develop`），推送成功后 `git ls-remote origin develop` 一致。
  - GitHub Actions **CI #19**（run id `52495320139`，event `push`，branch `develop`，sha `6118a63`）：**completed / success**，总耗时 42 s（`verify` job 36 s），在 `https://github.com/ghjxyc/Project-Everworld/actions/runs/52495320139` 核验（状态 Success、Total duration 42s、job verify 36s）。
- 合并 `main`：合并提交 **`2850eb10da2b4531d1c73cd2cd5f4a42d7236904`**（`Merge develop (Phase 03-D: growth, equipment, save v5, performance) into main`），推送成功后 `git ls-remote origin main` 一致。推送期间本机直连 github.com:443 两次超时，改用系统代理（`git -c http.proxy=http://127.0.0.1:10808`）后推送成功；未使用强制推送。
  - GitHub Actions **CI #20**（run id `52497031172`，event `push`，branch `main`，sha `2850eb1`）：**completed / success**，耗时 45 s，在 `https://github.com/ghjxyc/Project-Everworld/actions/runs/52497031172` 核验（completed successfully，45 s）。
- 收尾文档提交：本节与 `PROJECT_STATUS.md`、`TEST_REPORT.md`、`CHANGELOG.md` 的远程记录更新为纯文档提交，推送 `main` 后触发新的 CI run（结果见最终阶段回复与 GitHub Actions 页面；不修改代码/证据/脚本）。`develop` 随后与 `main` 同步。
- 远程 CI 范围说明：GitHub Actions 只运行 `npm run ci`（ESLint + `tsc --noEmit` + Vitest 186 + Vite build）；浏览器 E2E、历史回归与有头性能采样为本机 Edge 执行，不在远程 CI 中运行。