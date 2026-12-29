# Phase 04-B 实施方案（含正式约束）

- 适用版本：v0.6.0 / 存档 schema v6（Phase 04-B 增量；`0.7.0` 在 Phase 04 全部完成时统一升级）
- 基线：`develop` / `main` @ `9c874bf`（Phase 04-A 交付态），证据前缀 `phase04a-*`
- 本阶段证据前缀：`phase04b-*`（旧证据只增不改）
- 范围红线：只实现 04-B 六模块；不提前实现 04-C 的 NPC 对话分支、日常委托、`lore:<id>`、`daily` / `npcChoices` 存档字段。

## 1. 目标与模块顺序

1. 湿地敌人变体与布点（`mire-marauder`、`sentinel-captain`）
2. 确定性掉落与两只旧箱（`chest:wetland-camp` 营地旧箱、`chest:captain-cache` 落星台灯匣）
3. 工坊强化 0–3（星岚工坊新增「强化」页签）
4. 渡灯坠唯一制作/装备与重制继承
5. 熟练度里程碑与奖励（保留现有逐级加成，叠加 9 条里程碑）
6. 存档 v6 增量与兼容（启用 `wetland` 既有字段，新增 `equipmentUpgrades`）

## 2. 用户正式决定（锁定）

1. 按本方案启动 Phase 04-B，不扩大开发范围，不提前实现 Phase 04-C。
2. `beacon:wetland` 保留现有一次性 +50 探索 XP，不并入新的熟练度里程碑事件表，不改变既有信标奖励规则（KI-29）。

## 3. 四项补充约束（正式开发前写入，作为硬性验收项）

### 3.1 每日战斗 XP

- 首次击败奖励为一次性奖励，写入 `proficiency.claimedEvents`，不受每日 48 战斗 XP 上限约束。
  - `enemy:mire-marauder:first` +25 战斗 XP（首次击败任意湿地游荡者，终身一次）。
  - `enemy:sentinel-captain:first` +60 战斗 XP（首次击败哨兵队长，终身一次）。
  - 既有 `enemy:<旧敌ID>` +25 与 `camp:cleared`、`camp:wetland:cleared` 一次性事件不变。
- 重复击杀奖励共用每日 48 战斗 XP 上限：游荡者 8 XP/次、队长 12 XP/次、旧敌 8 XP/次；均由 `awardProficiency` 的 `daily.combat` 记入并夹取至 48。
- 每日上限按 `worldTime.day` 重置：跨日时 `awardProficiency` 清零 exploration/combat/life 的 daily 计数；`wetland.dailyDrops` 同步按 `worldTime.day` 重置。
- 必须覆盖并测试：同日重复击杀（首次一次性只发一次，重复只走重复事件且受上限）、跨日重置、页面刷新、存档/读档恢复，以及玩家倒地重生后再次击杀同一敌人不会重领首次奖励。
- 每日材料掉落：队长每世界日首胜沉星砂 ×1；游荡者每世界日第 1、2 次各沉星砂 ×1，第 3 次起只给重复 XP；状态记 `wetland.dailyDrops{day,mireKills,captainDay}`，先校验行囊再记领取，满包不丢奖不重复。

### 3.2 渡灯坠重制与强化继承

- `ferry-charm` 为全局唯一装备：唯一性实时按「背包中该物品格数 + 装备槽是否为其」判定，不设独立布尔标记。
- 丢失后允许通过生活 Lv.10 解锁配方 `recipe-ferry-charm`（沉星砂 ×3、灯油 ×1、星铁矿石 ×2，780 ms）重新制作 1 件；已持有时检查、按钮和事务三重拒绝且不耗材。
- 重制后的渡灯坠必须继承此前强化等级：强化记录存于 `equipmentUpgrades`，键为稳定的装备类型标识 `getEquipmentTypeId(itemId)`（当前为 `type:ferry-charm`），不依赖每次重制生成相同装备实例 ID 的假设；类型标识由物品定义确定性派生并单测锁定。
- 唯一性检查覆盖五条路径：背包 `addItem`/`hasUniqueItem`、装备槽 `equipFromSlot`/`unequipSlot`、制作 `checkCraft`/`craftItem`、灯匣开启 `chest:captain-cache`、存档清洗 `sanitizeInventory`（多件时保留已装备或背包第一件并删除其余）。
- 灯匣开匣时若已持有渡灯坠则不再发渡灯坠，其余奖励（沉星砂 ×2、灯油 ×1）与开启记录正常。

### 3.3 性能预算

- 04-A 基线：1080p idle Draw Calls 833（上限 933）、Triangles 870,598（上限 878,000，余量约 7,402）。
- 新敌人优先复用已有模型资源、骨骼层级、几何与材质；造型差异用配色、缩放、少量共享几何挂件实现，禁止通过明显增加模型复杂度突破预算。
- 验收硬指标：idle 与湿地战斗场景的 Draw Calls、Triangles 均纳入结果；idle 不得超过 933 calls / 878,000 tris；湿地战斗场景记录实测值并与新增几何预算对照说明。
- 新箱体/灯匣复用基础几何与材质并静态合批，不新增每帧对象分配。

### 3.4 内存长跑

- Heap 长跑延长至至少 180 秒（连续采样），脚本记录初始值、分阶段采样（含长时间战斗阶段）、GC 回落（相邻采样明显下跌点）与战斗结束后的变化。
- 与 04-A 62 秒基线对照，报告前后半段均值与峰值；如出现异常增长必须如实报告并定位原因，不得直接宣称不存在内存泄漏。
- GPU 帧时间/显存仍不可得时如实记 `null`，不编造。

## 4. 数据与实现约定

- 敌人：6 个新布点（`mire-1`(17,90)、`mire-2`(-12.5,100.8)、`mire-3`(-8.2,104.6)、`sentinel-2`(-6,101.2)、`captain-1`(34,106)、`mire-4`(30,104)）。营地组（`mire-2/3`、`sentinel-2`）清场触发 `camp:wetland:cleared` 并写入 `wetland.campCleared`，按营地机制重生；队长 120 s 独立重生，不参与营地重置，与 `mire-4` 不联动仇恨；旧营地组数值/位置/行为不变。
- 强化：`equipmentUpgrades[typeId] ∈ {0,1,2,3}`；数值与消耗按 `PHASE_04_OUTLINE.md` §3 表；`getEquipmentModifiers(equipment, upgrades) → deriveAttributes()` 唯一链路；清洗丢弃未知键、夹取/清零非法等级、缺字段补 `{}`。
- 里程碑：保留 `proficiency.ts` 现有逐级加成与生活 Lv.4/7/10 防御各 +1；叠加探索 Lv.4/Lv.7/Lv.10、战斗 Lv.4/Lv.7/Lv.10、生活 Lv.7/Lv.10 规则与属性；生活 Lv.10 采集倍率 = 基础 ×0.82 × 0.94 = ×0.7708；探索 Lv.7 涉水减速 ×0.90 在连续涉水公式结果后乘，不改水深阈值；Lv1–Lv10 累计表单测锁定。
- 存档：保持 schema v6；04-A 无 `equipmentUpgrades` 的 v6 档补 `{}`；启用 `wetland.campCleared/captainDefeated/openedChests/dailyDrops`（白名单 `wetland-camp`、`captain-cache`）；v1–v5 链与 `gateCompleted` 不降级语义保持。

## 5. 验证计划

- 单元测试：敌人表/布点、每日与首次 XP、掉落幂等/满包/跨日/读档、强化 0–3 与清洗、渡灯坠唯一/重制/类型键继承/灯匣、里程碑与 Lv1–Lv10 表、v6 增量与旧档迁移。
- E2E / 回归：新建 `scripts/browser-phase04b-e2e.mjs` 与 `scripts/browser-phase04b-regression.mjs`（旧 04-A 脚本不改，仍可跑）；覆盖清营地→开旧箱→击败队长→开灯匣→强化→生活 Lv.10 重制/拒绝→刷新读档，以及旧区三信标/星门/旧档回归。
- 性能：新建 `scripts/perf-phase04b.mjs`（有头 1080p，idle、湿地场景、湿地战斗、强化阶段、≥180 s Heap 长跑）；新建 `scripts/pages-phase04b-live-probe.mjs`。
- 流程：从 `develop` 建 `feature/phase04b-*` → 本地验证与代码审查 → `--no-ff` 合并 develop → CI → `--no-ff` 合并 main → CI + Deploy Pages → 线上探针 → 收尾文档。
