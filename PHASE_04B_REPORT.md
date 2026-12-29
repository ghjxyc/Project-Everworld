# Phase 04-B 阶段报告 — 沉星渡湿地循环

- 报告时间：2026-12-29（Asia/Shanghai）
- 版本：v0.6.0（Phase 04 全部完成后统一升 0.7.0）｜存档：`SAVE_VERSION = 6`｜快照版本：`phase04a-wetland`
- 分支：`feature/phase04b-wetland-loops`（基于 develop `9c874bf`）
- 范围：湿地敌人变体与布点、确定性掉落与两只旧箱、工坊强化 0–3、渡灯坠唯一制作/装备与重制强化继承、熟练度里程碑与奖励、存档 v6 增量与兼容
- 未做（严格守边界）：04-C 的 NPC 分支对话/状态问候、2 条日常委托、环境叙事交互与 `lore:<id>`、`daily`/`npcChoices` 等字段

## 1. 结论摘要

Phase 04-B 六模块已全部实现并通过本地真实执行验证：`npm run ci` 全部通过（ESLint 0 错误 0 警告、`tsc --noEmit` 0、Vitest **20 文件 / 224 项**、Vite 构建成功），新 E2E **39/39**、全量回归 **173/173**、有头 1080p 性能采样 **`budgetPassed=true`**（idle 836 calls / 673,486 tris；湿地战斗 754 / 736,288；上限 933 / 878,000）、**185 s** Heap 长跑 90 个样本后半均值较前半 **−1.10 MB**（45 次回落，无单调增长；不宣称无泄漏，保留 KI-27 观察）。旧存档兼容（04-A v6 无 `equipmentUpgrades` 与 v5 已完成星门旧档）已由单测与真实浏览器迁移验证。远程 CI、GitHub Pages 部署与线上探针见 §8。

## 2. 用户决定与四项补充约束落实

| 项目 | 要求 | 实现/证据 |
| --- | --- | --- |
| 正式决定 1 | 按六模块顺序执行，不扩大范围、不提前 04-C | 仅实现 6 模块；未新增 NPC 分支/日常委托/环境叙事交互/`daily`/`npcChoices`/`loreRead` 白名单 |
| 正式决定 2 | `beacon:wetland` 保留一次性 +50 探索 XP，不并入里程碑事件表 | `proficiency.ts` 既有 `beacon:` 事件未改；单测 `keeps beacon:wetland as a one-time +50 exploration reward outside the new milestone event table`；E2E 锁定 |
| 约束一 每日战斗 XP | 首次一次性不计每日 48；重复共用每日 48；按 `worldTime.day` 重置；覆盖同日重复/跨日/刷新/读档防重复 | `enemy:mire-marauder:first`(+25)/`enemy:sentinel-captain:first`(+60) 走 `claimedEvents` 一次性；`combat:repeat-mire`(8)/`combat:repeat-captain`(12)/旧敌(8) 走 `daily.combat` 48 夹取；`awardProficiency` 跨日清零 daily；E2E 覆盖首杀、同日重复、刷新恢复、跨日重置、读档；单测 `pays wetland first-kill XP once...` |
| 约束二 渡灯坠唯一与继承 | 全局唯一；丢失可重制；重制继承强化等级；不依赖相同实例 ID；五路径唯一性 | 稳定键 `getEquipmentTypeId` → `type:ferry-charm`；`equipmentUpgrades[type:key]` 独立于实例；背包/装备槽/制作/灯匣/存档清洗全部校验；单测 5 路径 + 继承；E2E 丢失后生活 Lv10 重制继承 +3、已有唯一拒绝且不耗材 |
| 约束三 性能预算 | 新敌复用资源，不通过明显增加复杂度突破预算；idle 与湿地战斗 Draw Calls/Triangles 验收 | 新敌复用基础几何/材质 + 少量挂件；首轮湿地战斗约 1,042 calls / 955,442 tris 超限后，经敌人/NPC 距离剔除、草叶 4→3、野花低面数、芦苇关闭投影优化；最终 idle **836 / 673,486**、湿地战斗 **754 / 736,288**；脚本硬门禁 `budgetPassed=true` |
| 约束四 内存长跑 | Heap 至少 180 s；记录初始、阶段采样、GC 回落、长时间战斗后变化；异常如实报告并定位，不宣称无泄漏 | `LONG_RUN_MS = 185_000`；90 个 2 s 样本；`longRunHeapSummary` 含初始/结束/分窗均值/阶段表/45 次 ≥0.25 MB 回落；最终 34.82 MB、前半 41.29→后半 40.19（−1.10）；30–90 s 短暂 +2.00 MB 亦如实记录；不宣称无泄漏（KI-27） |

## 3. 模块交付明细

### 模块 1：湿地敌人变体与布点

- `enemySystem.ts`：`EnemyKind` 扩展 `mire-marauder`（湿地游荡者：54 HP / 12 攻 / 5 防 / 2.55 速 / 近战 / 首杀 25、重复 8）；`sentinel-captain`（哨兵队长：150 HP / 15 攻 / 8 防 / 远程 / 首杀 60、重复 12 / 独立 120 s 重生）。
- 6 个新布点：`mire-1`(17,90) `wetland-wild`、`mire-2`(约 -12.89,102.56，避让箱体) / `mire-3`(-8.2,104.6) / `sentinel-2`(-6,101.2) 为 `wetland-camp` 三敌组、`mire-4`(30,104) `tower-front`、`captain-1`(34,106) `captain`。旧营地 `old-camp` 3 敌位置/数值/行为不变。
- 湿地营地清场触发 `camp:wetland:cleared`（一次性 +60 战斗 XP）与 `wetland.campCleared`，并按既有营地规则重生；队长 `respawnSeconds=120` 独立计时，不随营地清场/重置复活；`restoreDefeated` 跳过队长（队长按独立倒计时）；新增 QA `setCaptainRespawnRemaining` 仅用于 E2E 加速倒计时。
- 视觉：`createMarauderVisual('mire')` 与 `createSentinelVisual('captain')` 复用原有骨骼/几何/材质并补充少量挂件（4 个羽饰、队长灯/冠），材质按敌人共享缓存；新增 >55 m 视觉距离剔除、死亡动画结束后隐藏视觉根节点（ECS/AI 照常）。
- 验证：`tests/phase04b.test.ts` 锁定数值/布点/分组/120 s 重生；E2E 真实击杀 mire/sentinel/captain、营地清场、队长重生后再击杀。

### 模块 2：确定性掉落与两只旧箱

- 新增 `wetlandDrops.ts`：`canOpenWetlandChest`、`openWetlandChest`（整包原子校验）、`applyWetlandDailyDrop`、`getWetlandEnemyEventIds`。
- `chest:wetland-camp`（营地旧箱，需 `camp:wetland:cleared`）：星铁矿石 ×2、沉霜木 ×2、沉星砂 ×1、基础恢复药剂 ×1；`chest:captain-cache`（落星台灯匣，需 `captainDefeated`）：渡灯坠 ×1、沉星砂 ×2、灯油 ×1；若已持有渡灯坠（例如先制作）则跳过渡灯坠、照发其余奖励并记录开启。
- 每日材料：`wetland.dailyDrops { day, mireKills, captainDay }`；游荡者每世界日第 1、2 次各沉星砂 ×1（第 3 次起只给重复 XP），队长每日首胜沉星砂 ×1；满包整包校验失败不推进计数；跨日按 `worldTime.day` 重置。
- 新增 `wetlandChests.ts`：营地旧箱/落星台灯匣程序化低模 + 开合动画 + 静态合批（箱盖单独动画），复用几何/材质，不新增每帧分配；E2E 通过真实 `E` 交互开箱。
- 验证：单测覆盖两箱前置、整包原子失败、未重复开启、灯匣跳过渡灯坠、每日掉落跨日/次数/满包重试；E2E 覆盖锁定→清场→开箱、队长→开匣、跨日重置。

### 模块 3：工坊强化 0–3

- `items.ts`：`EQUIPMENT_UPGRADE_BONUSES`（武器 +1/+2/+3 攻击 +1/+2/+3；护符 +1 防御 +1，+2 防御 +1/生命上限 +4，+3 防御 +3/生命上限 +4/体力上限 +6）；`EQUIPMENT_UPGRADE_RULES`（+1 星铁矿石×1+沉星砂×1/620 ms；+2 ×2+×2/820 ms；+3 ×3+×3+灯油×1/1100 ms）；`getEquipmentModifiers(equipment, upgrades)` 单一属性链路。
- `inventory.ts`：`checkEnhanceEquipment`/`enhanceEquipment` 原子事务，拒绝原因 `already-owned`/`max-upgrade`/`not-owned`/材料不足/满包等且不扣料。
- `ui.ts` / `index.html` / `style.css` / `app.ts`：工坊「制作 / 强化」双页签，强化卡片显示当前/下一级属性、材料持有/需求、消耗与耗时、已达上限禁用；背包和装备槽显示 +N 徽标；强化从工坊真实点击执行并立即刷新派生属性。
- 实测：E2E 强化逐风长剑 +1（攻 25→26、扣矿石×1+沉星砂×1）；渡灯坠强化至 +3 总消耗矿石 6 + 沉星砂 6 + 灯油 1；装备 +3 渡灯坠后防御 6→10、生命上限 124→128、体力上限 100→120、移速 4.38→4.46；性能脚本新增 `workbenchEnhance` 阶段（760 calls / 668,334 tris）。

### 模块 4：渡灯坠唯一制作/装备与重制继承

- `items.ts`：`ferry-charm`（唯一护符：未强化防御 +1/体力上限 +14/移速 +0.08；+3 总计防御 +4/生命上限 +4/体力上限 +20/移速 +0.08；描述「古渡口守灯人的铜坠，灯芯早熄，铜面仍温。」）；`recipe-ferry-charm` 生活 Lv.10 解锁（沉星砂 ×3、灯油 ×1、星铁矿石 ×2；780 ms）。
- `inventory.ts`：`hasUniqueItem`、背包 `addItem` 拒绝第二件、装备槽/制作 `checkCraft`/`craftItem` 唯一性拒绝且不耗材、`sanitizeInventory` 去重并保持装备槽一致。
- 关键机制：`getEquipmentTypeId(itemId)` 返回稳定键 `type:<itemId>`（单测锁定 `type:ferry-charm`），强化等级记录在 `equipmentUpgrades`，重制不依赖实例 ID，直接继承此前等级。
- 灯匣开匣在已持有渡灯坠时跳过渡灯坠但发其余奖励并记录开启；E2E 验证丢弃后 `type:ferry-charm=3` 仍保留，生活 Lv9 时配方锁定、Lv10 解锁后重制消耗并保持 +3，再次制作被唯一性拒绝且不扣材，重制后可装备。
- 存档清洗：`sanitizeEquipmentUpgrades` 丢弃未知键、把 `type:ferry-charm:99` 夹取为 3、负数/非法值清除、缺字段补 `{}`（单测 + E2E）。

### 模块 5：熟练度里程碑与奖励

- `proficiency.ts` 保留全部原有逐级加成（探索、战斗、生活）并叠加 9 条里程碑：
  - 探索：Lv4 体力上限 +6；Lv7「涉水者」涉水速度 ×0.90 并解锁岑岚「南边的旧渡」规则标记；Lv10 移动速度 +0.10。
  - 战斗：Lv4 攻击 +1；Lv7 暴击率 +2%；Lv10 防御 +2。
  - 生活：Lv4 防御 +1（不重复加值）；Lv7「惜物」生命上限 +10 并解锁闻砚规则标记；Lv10 采集额外 ×0.94（总倍率 0.82×0.94=**×0.7708**）并解锁渡灯坠配方。
- 事件表：`camp:wetland:cleared` +60 战斗、`enemy:mire-marauder:first` +25 战斗、`enemy:sentinel-captain:first` +60 战斗、`combat:repeat-mire` +8、`combat:repeat-captain` +12；`beacon:wetland` 保持一次性 +50 探索（不在新里程碑表）。
- 新函数 `getWadingSpeedMultiplier`、`getGatherDurationMultiplier` 并接入玩家涉水与采集；`tests/phase04b.test.ts` 锁定三线 Lv1–Lv10 累计表与满级属性平衡红线（不突破既定数值红线）。
- 实测：E2E 清营地后战斗 XP 126（首杀 mire 25 + 旧敌 25 + 重复 mire 16 + 营地 60），队长首杀后 186，跨日重复给 12 XP+每日砂；生活 Lv10 采集倍率与配方解锁验证。

### 模块 6：存档 v6 增量与兼容

- 保持 `SAVE_VERSION = 6` 与快照 `phase04a-wetland`（Phase 04 全部完成后统一升 0.7.0）；`state.ts` 增加 `equipmentUpgrades: {}`。
- `save.ts`：`parseCommon` 对 v6 缺 `equipmentUpgrades` 补 `{}`；`sanitizeEquipmentUpgrades` 清洗；`wetland` 启用 `campCleared/captainDefeated/openedChests/dailyDrops`（白名单两箱、去重、`captainDay` 夹取）；`parseSaveGame` 保持 v1–v6 单管线。
- 兼容实测：
  - 04-A v6 无 `equipmentUpgrades` 存档：读入为 `{}`，保留星门/三座旧信标/装备/熟练度，湿地状态正常。
  - v5 旧档三信标 `gateCompleted:true`：迁移为 v6，星门完成/三座旧信标/装备/熟练度保留；因新增战斗 Lv4 里程碑 +1 攻，派生攻击 28→29（预期设计，已由单测与 E2E 锁定）。
  - 篡改存档：非法 `equipmentUpgrades` 键/等级、`wetland.openedChests` 未知值/重复、`dailyDrops` 非法字段均清洗；损坏结构拒绝。
  - 旧档已解锁三座星门不要求重新点亮；第四信标 `wetland` 独立处理。

## 4. 修改文件清单

- 源码：`src/game/items.ts`、`inventory.ts`、`proficiency.ts`、`enemySystem.ts`、`save.ts`、`state.ts`、`player.ts`、`app.ts`、`ui.ts`、`nature.ts`、`npcSystem.ts`；新增 `src/game/wetlandDrops.ts`、`src/game/wetlandChests.ts`；`index.html`、`src/style.css`。
- 测试：新增 `tests/phase04b.test.ts`（19 项）；更新 `tests/proficiency.test.ts` 旧 Lv10 期望。
- 脚本：新增 `scripts/browser-phase04b-e2e.mjs`、`scripts/browser-phase04b-regression.mjs`、`scripts/perf-phase04b.mjs`、`scripts/pages-phase04b-live-probe.mjs`；`package.json` scripts 切换与保留历史入口。
- 文档：`PHASE_04B_PLAN.md`、`PHASE_04B_REPORT.md`、`GAME_DESIGN_DOCUMENT.md`（§13 + 版本适用说明）、`README.md`、`CHANGELOG.md`、`docs/SAVE_SYSTEM.md`、`docs/PERFORMANCE.md` §0、`TEST_REPORT.md`、`KNOWN_ISSUES.md`、`PROJECT_STATUS.md`、`TASK_BOARD.md`；`.github/workflows/pages.yml` 注释更新为 224 项单测（`ci.yml` 的 `npm run ci` 本身无需改动）。

## 5. 测试证据汇总

| 项目 | 结果 | 证据 |
| --- | --- | --- |
| ESLint / TypeScript / Vitest / Build | PASS：0 错误 0 警告 / 0 / **20 文件 224 项** / 构建成功 | 本地 `npm run ci`（见 `TEST_REPORT.md` §1） |
| Phase 04-B E2E（无头 Edge 1600×900） | **39/39**，`consoleErrors=[]` | `docs/evidence/phase04b-e2e.json` + 11 张 `phase04b-e2e-*.png`（startedAt 13:02:22Z UTC） |
| 全量回归（无头 Edge 1440×900） | **173/173**，`consoleErrors=[]` | `docs/evidence/phase04b-regression.json` + 43 张 `phase04b-reg-*.png`（startedAt 13:03:42Z UTC） |
| 有头性能（GUI Edge 1920×1080 dpr1 RTX 5060 Laptop ANGLE D3D11） | **PASS / budgetPassed=true** | `docs/evidence/phase04b-perf-after.json` + 11 张 `phase04b-perf-after-*.png`（12:54:19Z→12:58:46Z UTC） |
| 远程 CI / Pages | 见 §8 | 合并后回填 |

**真实测试环境**：Windows 11；PowerShell 7.6.4；Node v22.23.2；npm 10.9.8；Microsoft Edge 159.0.4402.78；NVIDIA GeForce RTX 5060 Laptop GPU（ANGLE D3D11）/ 13th Gen Intel Core i9-13900HX / 15.7 GB RAM；工作目录 `E:\开放世界`。

**E2E 39 项覆盖要点**：新开局 9 敌（3 旧营 + 6 湿地）；`workbenchEnhance` / 强化 +1；营地清场→旧箱；队长首杀/独立重生（E2E 以 `setCaptainRespawnRemaining(0.8)` 加速并等待 `respawnRemaining===0`）/同日重复无砂；灯匣渡灯坠+材料；渡灯坠 +3 消耗与属性；丢弃保留强化账本；生活 Lv9 锁定→Lv10 解锁重制继承 +3→唯一拒绝→装备；保存/刷新恢复；跨日重置；04-A v6 兼容；v5 迁移；`beacon:wetland` +50 保持；控制台 0 错误。初始首轮 E2E 唯一失败（debug `setProficiencyLevel` 未同步 `level` 字段）已修复，之后在性能优化后复跑 39/39；无头慢速场景曾出现队长重生等待不足，已改为 `waitForFunction` 条件等待后复跑通过。

**回归 173 项**：从 04-A 回归复制，仅做 3 处必要适配：证据前缀；旧敌断言限定 `old-camp` 组并增加总数 9 断言；配方卡 6→7 并断言渡灯坠配方卡存在。其余 03 系列/04-A 主线全部保持。

## 6. 性能与内存长跑

### 6.1 有头 1080p 阶段实测（`phase04b-perf-after.json`）

| 阶段 | fps | frameMsAvg | frameMsP95 | Draw Calls | Triangles |
| --- | ---: | ---: | ---: | ---: | ---: |
| idleOverview | 228.8 | 4.44 | 8.1 | **836** | **673,486** |
| exploration | 237.8 | 4.17 | 4.3 | 394 | 381,006 |
| wetlandTraversal | 180.0 | 4.18 | 4.3 | 282 | 299,134 |
| combat（旧营） | 148.4 | 6.71 | 4.3 | 306 | 368,352 |
| **wetlandCombat** | 185.9 | 5.07 | 8.3 | **754** | **736,288** |
| workbenchEnhance | 199.5 | 4.76 | 4.3 | 760 | 668,334 |
| lifeSimulation | 219.7 | 4.21 | 4.3 | 454 | 380,566 |
| dayNightCycle | 230.3 | 4.78 | 4.3 | 416 | 384,756 |
| npcDialogue | 228.9 | 4.19 | 4.3 | 250 | 362,978 |
| longRun（185 s） | 234.2 | 4.29 | 4.3 | 794 | 741,404 |

- 预算上限 933 calls / 878,000 tris；idle 与湿地战斗均通过（余量 97 / 204,514 与 179 / 141,712），湿地遍历也通过。
- 首轮超限与优化：初版 04-B 首轮有头采样湿地战斗约 1,042 calls / 955,442 tris（超限；首轮 JSON 被后续复跑覆盖，未保留为独立证据），idle 约 885 calls / 877,334 tris。优化后：敌人视觉 >55 m 剔除 + 死亡隐藏；NPC 视觉 >58 m 剔除；草叶 4→3（`meadow-grass` 58,000→43,500 tris、`wetland-sedge` 14,400→10,800）；野花球体 6×4→4×2 段与茎 3 边开口（两组野花约 85k→13.6k tris）；`wetland-reeds` 关闭投影（省约 29,920 shadow tris）。未增加新敌模型复杂度、未改玩法/设计方向。
- `sceneLoadMs=2445.8 ms`、`wallTimeToPlayingMs=6403 ms`（单次采样，未做 A/B 归因，见 KI-30）；`gpuFrameMs=null`、`gpuMemoryMb=null`；`consoleErrors=[]`。
- Bundle（Node zlib）：vendor 594.90 kB / gz 144.84 kB；应用 309.41 kB / gz 105.14 kB；CSS 35.45 kB / gz 8.46 kB；JS 合计 904.32 kB / gz 249.98 kB。

### 6.2 185 s Heap 长跑（90 个 2 s 采样点）

- 初始 **45.50 MB** → 结束 **34.82 MB**；范围 **27.13–52.73 MB**；前半均值 **41.29 MB** → 后半均值 **40.19 MB**（**−1.10 MB**）。
- 分窗均值：0–30 s **40.52**；30–90 s **42.52**（+2.00）；90–150 s **40.19**；150–185 s **38.84 MB**；末 30 s 较初始 **−6.26 MB**。阶段采样：2.1 s 45.50 → 30.7 s 32.16 → 59.7 s 45.49 → 90.5 s 29.76 → 119 s 42.71 → 149.7 s 31.83 → 180.5 s 44.81 → 184.6 s 34.82 MB。
- 回落：45 次相邻 ≥0.25 MB 下降，累计 391.73 MB，最大单次 22.98 MB；无单调持续增长，但 30–90 s 窗口曾短暂抬高 2 MB，**不宣称不存在内存泄漏**。页面无直接 GC 事件钩子，未做 DevTools Heap Snapshot 对象级归因；从锯齿回落模式判断主要与战斗/昼夜循环中的短时分配及 V8 GC 节奏相关（KI-27）。

### 6.3 未能测量的指标

- `gpuFrameMs`、`gpuMemoryMb`：接口不可得，记 `null`，不估算。
- 低端 GPU/核显/Firefox/Safari/移动端、真人完整试玩、DevTools Heap Snapshot、首屏加载分段耗时：未测，原因见 `TEST_REPORT.md` §6 与 `KNOWN_ISSUES.md`。
- 距离剔除/LOD 边界的观感（KI-32）：自动化截图未见异常，未做真人长时间体验确认。

## 7. 代码审查、遗留问题与风险

### 7.1 代码审查要点（提交前人工复核）

- 事务与幂等：制作/强化/开箱/每日领取/首次 XP 均先校验后落库；满包或唯一拒绝不扣材料、不推进计数；`claimedEvents`/`daily`/`dailyDrops` 幂等键与跨日重置一致。
- 唯一性：渡灯坠唯一性不靠独立布尔而由背包/装备槽状态实时判定；存档清洗优先保留已装备或第一件，保持装备槽一致性；稳定类型键避免重制实例 ID 变化导致强化丢失。
- 数值链路：强化/里程碑/涉水/采集统一经 `deriveAttributes` 与 `player.update` 的单一乘区/加区；`tests/phase04b.test.ts` 锁定 Lv1–Lv10 累计表与满级红线；`beacon:wetland` 未被新表误收。
- 性能：首轮预算超限未降低标准，采用剔除/低面数植被/减阴影修复；脚本把预算写入 `passed` 硬门禁；`git diff --check`、密钥扫描在提交前执行（见 §8）。
- 测试稳健性：修复 debug `setProficiencyLevel` 同步 `level` 字段；E2E 队长重生由固定等待改为 `waitForFunction` 条件等待，避免无头负载下抖动。
- 旧证据保护：未修改任何 `phase02/03a/03b/03c/03d/04a-*` 证据文件；旧 04-A 脚本不改，KI-31 记录其因 3 敌/6 配方假设不再作为门禁，由 04-B 回归替代。

### 7.2 遗留问题

1. **Heap 对象级归因未做**（KI-27）：185 s 无单调增长，但 30–90 s 均值短暂 +2 MB；不宣称无泄漏，后续需要 DevTools Heap Snapshot/Allocation Timeline。
2. **性能优化副作用未真人评估**（KI-32）：敌人 >55 m / NPC >58 m 硬剔除可能出现轻微 pop-in；`wetland-reeds` 关闭阴影可能改变近景阴影观感。
3. **首屏加载**（KI-30）：`sceneLoadMs 2445.8 ms` / `wallTimeToPlayingMs 6403 ms`（单次，较 04-A 5.1 s 上升但未做 A/B 归因）；舆图 320×320 逐像素烘焙仍是候选优化点。
4. **单硬件/单浏览器**：性能结论仅代表 Edge 159 + RTX 5060 Laptop；低端 GPU/核显/Firefox/Safari/移动端未测；无头 E2E 不作性能结论；无真人完整试玩。
5. **04-A 旧回归脚本不可直接用**（KI-31）：`regression:phase04a` 含旧 3 敌/6 配方断言；历史入口保留但当前门禁为 04-B 脚本。
6. **v5 旧档迁移后攻击派生 28→29**：由战斗 Lv4 里程碑 +1 攻造成，已锁定为预期；若后续调整里程碑需同步迁移说明。
7. **04-C 范围未动**：湿地环境叙事实体仍是静态场景；探索 Lv7「南边的旧渡」/生活 Lv7「沉星砂怎么磨」仅暴露规则标记，尚未接入岑岚/闻砚对话。

## 8. 远程 CI、GitHub Pages 与线上探针

- 远程仓库：`ghjxyc/Project-Everworld`；线上地址：`https://ghjxyc.github.io/Project-Everworld/`；本机直连 GitHub 超时，git push/ls-remote 与 REST API 均经本地代理 `http://127.0.0.1:10808`（未使用强制推送）。
- 敏感信息：提交前已执行 `git diff --cached --check`（仅有 CRLF 提示、退出 0）与密钥模式扫描（`sk-`/`ghp_`/`AIza`/`XING_VIDEO_API_KEY=`，`secret_scan=clean`）；`.env` 未提交；新增代码/脚本/证据/文档不含 API Key、密码、令牌或个人凭证。

| 步骤 | 提交 / 运行 | 结果 |
| --- | --- | --- |
| feature 推送 | `feature/phase04b-wetland-loops` → `454fb45d11772256b574ee425203c56216f09945` | `ls-remote` 一致；含方案 `bf104f6` 与完整实现/文档 `454fb45` |
| 合并 feature → develop | `--no-ff` 合并提交 `a8858b8c258877dd8563465a02fdfff4cd7ef946` | 已推送，`ls-remote` 一致 |
| develop 远程 CI | **CI #35**，run `52528749472` | **success**，run_started_at 13:16:36Z → updated 13:17:18Z（约 42 s） |
| 合并 develop → main | `--no-ff` 合并提交 `a896f534c71e7c3c5cc8482148c9d40ec04ae2cc` | 已推送，`ls-remote` 一致 |
| main 远程 CI | **CI #36**，run `52528999939` | **success**，13:18:03Z → 13:18:55Z（约 52 s） |
| GitHub Pages 部署 | **Deploy to GitHub Pages #6**，run `52528999745` | **success**，13:18:03Z → 13:19:14Z（约 71 s） |
| 线上探针 | `scripts/pages-phase04b-live-probe.mjs`（无头 Edge 1440×900），startedAt `2026-12-29T13:19:37.783Z` | **passed=true**；证据 `docs/evidence/phase04b-pages-live.json` + 2 张截图 `phase04b-pages-live-title.png`、`phase04b-pages-live-playing.png`（旧 `phase04-pages-live-*` 未覆盖） |

**线上探针实测要点**：httpStatus 200；标题 `Project Everworld · 星岚驿`；进入 `playing`；`version=phase04a-wetland`（Phase 04 快照名按约定在全部完成时升级）、`schemaVersion=6`；HUD 目标「唤醒星辉信标（0 / 3）」；湿地切片存在且 `dailyDrops` 默认结构正确；`equipmentUpgrades={}`；9 个敌人全部在列（`marauder-1/2`、`sentinel-1`、`mire-1/2/3/4`、`sentinel-2`、`captain-1`）与 5 个分组；`checks` 全部 true（含 `wetlandEnemiesSpawned`/`upgradeLedgerPresent`/`wetlandDailyDropsPresent`）；`consoleErrors=[]`、`failedRequests=[]`。证明线上部署的构建已包含 04-B 代码（非仅 04-A 构建）。

## 9. Phase 04-C 具体实施建议、风险与请求确认

> 说明：§8 远程 CI/Pages 完成后，随后以收尾文档提交 main 并 `develop --ff-only main` 同步；本报告 §9 仍仅作方案建议，未启动任何 04-C 开发。

> 以下仅为方案建议，**未启动任何 04-C 开发**；等待用户确认后进入。

### 9.1 建议模块顺序（依据 `PHASE_04_OUTLINE.md` §5）

1. **存档 v6 增量基础**：`daily: { day, completed: { ferryLamp, shallowSample } }`、`npcChoices: {}`、启用 `wetland.loreRead` 白名单（5 个 lore ID）；全部缺省补齐、白名单清洗、按 `worldTime.day` 重置；不升 schema v7。
2. **5 处环境叙事交互**：`lore-ferry-stone`（渡口石碑）、`lore-ferry-log`（半截航簿）、`lore-tower-plate`（观测塔铭牌）、`lore-tower-page`（观测日志残页）、`lore-reed-post`（旧灯柱刻字）；近距 `E` 打开单页文本 +「合上」，首次记入 `wetland.loreRead` 并给 `lore:<id>` 一次性 +15 探索 XP，重读不给 XP；复用 overlay 栈与既有提示 UI，不新增全屏过场/配音。
3. **3 处湿地新地标接入**（若按大纲在 04-C 生效）：`landmark:ancient-ferry` / `landmark:lost-tower` / `landmark:wetland` 各一次性 +25 探索 XP（`proficiency.ts` 既有 `landmark:` 前缀机制已支持，只需接入地标定义/触发与防重复）。
4. **NPC 状态化问候与分支**：`DialogueChoice` 增加 `condition` / `setChoice`；岑岚（驿火重燃后「南边的旧渡」分支）、闻砚（制作/强化过装备后「工坊的新料」分支）、云朔（夜巡星岚后「湿地的灯」分支）；一次性选择存 `npcChoices`；问候优先级：分支标记 → 当日两日常均完成 → 湿地营地清场/队长击败短问候 → 原根节点；里程碑选项（探索 Lv.7「让我去看看落星台。」、生活 Lv.7「沉星砂怎么磨」、战斗 Lv.7「落星台那个队长」）给一次性 `npc:*` +20 对应熟练度；**分支不锁内容**，三条主线流程/奖励/状态机不变。
5. **2 条日常委托**（按 `worldTime.day` 重置）：`ferry-lamp`「渡口换灯」/岑岚——古渡口旧灯柱消耗灯油 ×1 添灯（灯柱暖色光点，跨日熄灭）→ 回岑岚交付，奖基础恢复药剂 ×1 + 25 生活 XP；`shallow-sample`「浅滩取样」/闻砚——交付沉星砂 ×1 + 星辉草 ×3，奖灯油 ×1 + 25 生活 XP；首次踏入湿地后解锁，同日重复拒绝且不扣料、不发奖；不占 60 制作或采集每日上限。
6. **舆图目标箭头联动**：外圈目标箭头优先指向当前追踪中的日常委托目标，无委托时回退最近未激活星门信标（大纲 §1.2/§6 约定），不改第四信标独立于星门的规则。
7. **测试、性能与文档**：新增 `tests/phase04c.test.ts`、`scripts/browser-phase04c-e2e.mjs`、`browser-phase04c-regression.mjs`（旧 `old-camp` 适配沿用）、`perf-phase04c.mjs`（复用 04-B 10 阶段 + 185 s 长跑口径，新增阅读/日常对话/换灯阶段）、`pages-phase04c-live-probe.mjs`；版本统一升 `0.7.0`（Phase 04 全部完成）、更新 GDD/README/SAVE_SYSTEM/PERFORMANCE/KNOWN_ISSUES/CHANGELOG/PROJECT_STATUS/TASK_BOARD/PHASE_04C_REPORT。

### 9.2 风险与注意

- **交互重叠**：5 处叙事物件、旧灯柱日常交互、箱体/采集/设备交互距离较近；需统一优先级（E 键最近可交互目标、避免与原有采集/对话/开箱冲突），E2E 要验证站位与提示切换。
- **分支条件与回归**：改动 `dialogues.ts` 根节点/选项生成必须保持原有三条主线对话流、任务接取/交付顺序与历史回归 173 项通过；优先纯数据条件表 + 单测锁定优先级（分支 > 当日两日常完成 > 湿地状态 > 原根节点）。
- **回退/重复领取**：日常任务完成标记与 XP 必须原子；同日刷新/读档不重复发奖；跨日重置清灯柱光点；`npcChoices` 与 `loreRead` 只接受白名单；旧 04-B 存档（无 `daily`/`npcChoices`，`loreRead:[]`）必须无缝读入。
- **性能预算**：04-B 终值 idle 836 / 673,486、湿地战斗 754 / 736,288，三角面余量充足但 Draw Calls 余量 97–179；新增 5 处交互高亮/灯柱暖光点（程序化 Sprite + 极小范围无阴影点光）需继续走合批/低面数，并保留 10 阶段 + ≥180 s 长跑门禁；`perf-phase04b.mjs` 的 `longRunStages` 末项 `worldPhase` 字段小瑕疵可在 04-C 脚本整理（不影响 04-B 数据）。
- **角色口吻与设计边界**：文本需克制、地方志口吻，不揭开星门/世界终极真相，不新增恋爱/煽情、不新增货币/声望/签到、不新增 NPC；日常奖励为轻量材料与熟练度；`beacon:wetland` 仍保留既有一次性 +50 不改。

### 9.3 请求确认

请审核本报告并确认：**是否批准按 §9.1 顺序启动 Phase 04-C**（存档增量 → 5 处环境叙事 → 3 处湿地地标 → NPC 状态问候与分支 → 2 条日常委托 → 舆图箭头联动 → 验证与 0.7.0 收尾），或需要调整范围/模块顺序/文本口径。在收到确认前不会开始 04-C 开发。