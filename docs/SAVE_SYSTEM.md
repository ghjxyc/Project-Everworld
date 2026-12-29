# 存档系统说明（Save System）— SAVE_VERSION = 6

> 对应版本：v0.6.0（Phase 04-B 完成，存档 schema v6 增量；Phase 04-C 未实施）｜实现文件：`src/game/save.ts`、`src/game/storage.ts`、`src/game/state.ts`，及各切片清洗函数：`inventory.ts`、`lifeData.ts`、`worldTime.ts`、`quests.ts`、`proficiency.ts`、`wetlandDrops.ts`
> 本文档描述**已实现并已测试**的行为；04-C 的 `loreRead` 白名单、日常委托与 NPC 选择字段仍为计划中。

---

## 1. 存储层（`src/game/storage.ts`）

| 项目 | 实现 |
|---|---|
| 主后端 | IndexedDB：数据库 `everworld-save`（v1），对象仓库 `saves`，固定槽位键 `slot-1`（`SAVE_KEY`） |
| 回退后端 | `localStorage` 键 `everworld-save-slot-1`；IndexedDB 不可用、打开超时（1800 ms）、blocked、读写异常时自动使用 |
| 写入策略 | 写入 IndexedDB 成功后**同时**写一份 `localStorage` 镜像；IndexedDB 失败时仅写 `localStorage` 并返回 `localstorage` 后端 |
| 读取策略 | 先读 IndexedDB；为空或失败再读 `localStorage`（JSON 解析失败视为无存档） |
| 清除 | 同时删除 IndexedDB `slot-1` 与 `localStorage` 镜像 |
| 单一存档槽 | 当前仅 `slot-1`；多槽位为**计划中** |

## 2. `SaveGame` 结构（v6）

```ts
interface SaveWetland {
  visited: boolean;
  loreRead: string[];                   // 04-C 启用：白名单 lore id，去重，上限 32
  campCleared: boolean;                 // 04-B 启用
  captainDefeated: boolean;             // 04-B 启用
  openedChests: string[];               // 白名单 'wetland-camp' | 'captain-cache'，去重，上限 16
  dailyDrops: { day: number; mireKills: number; captainDay: number }; // 跨世界日重置
}

interface SaveGame {
  version: number;                      // SAVE_VERSION = 6
  savedAt: string;                      // ISO 字符串
  player:   { x: number; y: number; z: number; yaw: number };
  // 先夹取到 x∈[-74,74]、z∈[-70,122]，再投影到统一可行走区域（旧圆 r=64 ∪ 入口走廊 ∪ 湿地矩形，含 PLAYER_RADIUS 边际）
  camera:   { yaw: number; pitch: number };                       // pitch∈[-0.2, 0.92]
  progress: { activatedBeacons: string[]; gateCompleted: boolean }; // 合法信标 ID（含第 4 座 wetland）；星门只按 GATE_BEACON_IDS 三座判定
  stats:    { playTime: number; distanceTraveled: number };
  settings: { soundEnabled: boolean };
  combat:   { playerHp: number; maxHp: number; defeatedEnemies: string[]; enemiesDefeated: number };
  world:    { flags: Record<string, boolean> };                    // 最多 64 条
  inventory: { capacity: number; slots: (ItemStack|null)[]; equipment: { weapon: string|null; charm: string|null } };
  life:     { depletedNodes: Record<string, epochMs>; lanternOilUntil: epochMs; restCount: number; crafts: number; totalGathered: number };
  worldTime:{ day: number; minuteOfDay: number; timeScale: number };
  npcs:     { talked: Record<npcId, number> };
  quests:   { ember: QuestEntry; highland: QuestEntry; night: QuestEntry; flags: {...} };
  proficiency: {
    exploration: { xp: number; level: number };
    combat: { xp: number; level: number };
    life: { xp: number; level: number };
    claimedEvents: string[];
    daily: { day: number; exploration: number; combat: number; life: number };
  };
  wetland: SaveWetland;
  equipmentUpgrades: Record<string, number>; // 04-B：稳定装备类型键 type:<itemId> → 强化等级 0–3（缺省 {}）
}
```

- `inventory.capacity = 12`；`equipment` 两槽（`weapon` / `charm`），槽位与物品类型必须匹配。
- 04-A 新增物品「沉星砂」(`sunken-sand`，材料，堆叠上限 20) 与 3 个采集节点（`herb-4` / `ore-3` / `ore-4`）；`life.depletedNodes` 按 `RESOURCE_NODE_IDS` 自动接纳新节点。
- 04-B 新增唯一护符「渡灯坠」(`ferry-charm`) 与配方 `recipe-ferry-charm`；`equipmentUpgrades` 以稳定类型键（如 `type:ferry-charm`）记录强化等级，重制渡灯坠后继承而不依赖实例 ID；04-A v6 无此字段读取为 `{}`。
- `life` 时间戳为 epoch ms，刷新/关标签不重置采集节点重生与灯油时长。

## 3. 版本历史与迁移链

| 版本 | 引入阶段 | 新增切片 / 变化 |
|---|---|---|
| v1 | Phase 02 | 基础：player / camera / progress / stats / settings |
| v2 | Phase 03-A | combat、world.flags |
| v3 | Phase 03-B | inventory（含 equipment）、life |
| v4 | Phase 03-C | worldTime、npcs、quests |
| v5 | Phase 03-D | proficiency；`inventory.equipment` 双槽 `{weapon, charm}`；物品基础属性 + 确定性词缀 |
| **v6** | **Phase 04-A / 04-B（不升 schema）** | **04-A：wetland 基础切片；第 4 座信标 `wetland` 独立于 3 座星门信标；player 边界扩大到湿地并对联合可行走区域投影；gateCompleted 清洗口径调整。04-B 增量：`equipmentUpgrades`（稳定类型键 → 0–3）；启用 wetland `campCleared/captainDefeated/openedChests/dailyDrops`；04-A v6 档缺字段兼容** |

**迁移实现**（`parseSaveGame` / `migrateSaveGame`，`src/game/save.ts`）：
- 接受 `version ∈ {1, 2, 3, 4, 5, 6}`；其他版本返回 `null`（拒绝加载）。
- 所有版本走**同一条管线** `parseCommon(raw, now)`：校验基础字段后逐个切片 `sanitize*`；旧版缺失切片自动补默认值（等价连续 v1→…→v6 补齐）。
- `migrateSaveGame` 额外返回 `fromVersion`；`createSaveGame` 始终写出 `SAVE_VERSION = 6`。
- `worldTime` 先清洗，以当天 `day` 驱动 `sanitizeProficiency` 与 `sanitizeWetland` 的每日重置。

## 4. 清洗规则（每切片）

| 切片 | 清洗函数 | 规则（已实现） |
|---|---|---|
| player / camera | `parseCommon` | 坐标先夹取 x∈[-74,74]、z∈[-70,122]，再经 `clampToPlayableRegion(x,z,PLAYER_RADIUS)` 投影到合法区域；`camera.pitch` 夹取；非法 `yaw` 回退出生朝向 |
| progress | `parseCommon` | `activatedBeacons` 仅保留 `BEACON_IDS`（4 座）并去重；`gateCompleted` **只按三座星门信标**（`GATE_BEACON_IDS`）判定且要求原档为 true：v1–v5 旧档若原档为 true 则保留不降级（含历史上不应出现的部分信标旧档），v6 当前档须三座星门信标全部激活才保留 true；第四座 `wetland` 不参与星门判定 |
| stats / settings | `parseCommon` | 非负有限数；`soundEnabled` 仅严格 `false` 视为关闭 |
| combat | `parseCombat` | `maxHp` 夹取 `[40,999]`；`playerHp` 夹取 `[1,maxHp]`；`defeatedEnemies` 合法 ID 去重、最多 64；`enemiesDefeated ≥ 已记录击败数` |
| world.flags | `sanitizeFlags` | 仅合法 key + 布尔值，最多 64 条 |
| inventory | `sanitizeInventory` | 容量固定 12；未知物品/非法数量丢弃；数量夹取到堆叠上限（含 `sunken-sand` 20）；重复堆叠合并；装备槽类型匹配校验；**04-B 唯一性清洗**：唯一物品多件时保留已装备或背包第一件，删除其余；被清洗掉的唯一物品不保留悬空装备槽 |
| equipmentUpgrades | `sanitizeEquipmentUpgrades` | 仅接受 `getEquipmentTypeId` 可派生的稳定键（`type:<itemId>`）；等级非整数/舍入后夹取 `[0,3]`，非法或 0 丢弃；缺字段/非对象补 `{}`；防原型链污染 |
| wetland 04-B | `sanitizeWetland` / `wetlandDrops` | `campCleared/captainDefeated` 仅严格 true；`openedChests` 白名单 `'wetland-camp' \| 'captain-cache'` 去重上限 16；`dailyDrops.day` 夹取且仅在等于 `worldTime.day` 时保留计数，否则按跨日重置；每日掉落与首次 XP 由 `claimedEvents`/`daily`/`wetland.dailyDrops` 幂等防重复 |
| life | `sanitizeLife` | 过期节点清除；未知节点（按 10 节点白名单）丢弃；`readyAt` 夹取到 `now + MAX_RESOURCE_RESPAWN_MS`；`lanternOilUntil` 夹取到 `now + MAX_LANTERN_OIL_MS`；计数夹取 `[0,1e9]` |
| worldTime | `sanitizeWorldTime` | `day` 夹取 `[1,999999]`；`minuteOfDay` 归一化到 `[0,1440)`；`timeScale` 夹取到允许范围 |
| npcs | `sanitizeNpcs` | 仅已知 NPC ID，`talked` 计数夹取 `[0,1e6]` |
| quests | `sanitizeQuests` | 状态仅 `not-started/active/completed`；步骤合法性与任务依赖修复 |
| proficiency | `sanitizeProficiency(raw, day)` | 未知路线丢弃；`xp` 夹取 `[0,1170]` 并向下取整；`level` 永远由 xp 重算；`claimedEvents` 合法 ID 去重上限 256（`beacon:wetland` 已合法）；`daily` 计数夹取每日上限 30/48/60 并按 `day` 重置；防原型链污染 |
| wetland | `sanitizeWetland(raw, day)` | 无对象/缺省 → 默认值；`visited/campCleared/captainDefeated` 仅 `=== true`；`loreRead` 仅白名单（04-A 白名单为空，04-C 启用）去重上限 32；`openedChests` 仅 `'wetland-camp' | 'captain-cache'` 去重上限 16；`dailyDrops` 当 `day === worldTime.day`（且 day>0）时保留并夹取计数，否则重置为 `{day:0, mireKills:0, captainDay:0}` |

**损坏存档拒绝（返回 `null`）**：
- 非对象、缺少基础字段、`player/camera` 必需数值非有限数 → 拒绝并回到新开局；
- 非法 JSON（`localStorage` 解析失败）视为无存档；
- 版本号不是 1–6 的整数（含未知未来版本）。

## 5. 运行时集成（已实现）

- 自动保存、手动保存、休息/完成关键事件触发保存，均走 `createSaveGame({...}) → storage.save()`；`applySaveToGame` 先 `syncEquipmentStats()` 再同步玩家体力/生命与 wetland 状态。
- 读档顺序：`worldTime → inventory → equipment → proficiency → syncEquipmentStats → HUD`；`wetland.visited` 在 04-A 中由主循环首次进入湿地范围时置 true 并随下次保存落盘。
- 快照接口：`version: 'phase04a-wetland'`、`schemaVersion: 6`，包含 `state.wetland`、`progress.activatedBeacons`（可含 `wetland`）等。

## 6. 测试覆盖（已测试）

- `tests/save.test.ts`（24 项）与 `tests/phase04b.test.ts`（19 项）：v1–v5 迁移、04-A v6 无 `equipmentUpgrades` 读取补 `{}` 并保留星门/信标/装备/熟练度；v6 正常加载与往返；`equipmentUpgrades` 未知键丢弃、`type:ferry-charm:99` 夹取为 3、负数/非法清除；唯一物品去重与装备槽一致性；湿地震荡切片与跨日重置；损坏结构拒绝；未知版本拒绝。
- 浏览器 E2E（`scripts/browser-phase04b-e2e.mjs`，39 项）：强化与渡灯坠 +3 存档→刷新恢复；丢失后重制继承 +3；跨日重置；04-A v6 无 `equipmentUpgrades` 旧档兼容；v5 已完成星门旧档迁移并保留星门/装备/熟练度（新战斗 Lv4 里程碑使攻击派生 +1，属预期设计）；注入篡改存档清洗；`beacon:wetland` 一次性 +50 保持。
- 回归（`scripts/browser-phase04b-regression.mjs`，173 项）：Phase 02/03-A/B/C/D/04-A 全部玩法/迁移断言通过（旧敌断言按 `old-camp` 组限定、工坊配方卡 6→7；旧 04-A 脚本不改）。

## 7. 对 04-C 存档扩展的约定

- `wetland.loreRead` 已在 v6 清洗中预留（当前白名单为空），04-C 启用白名单、NPC 分支/日常委托与 `lore:<id>` 一次性经验时沿用 v6 增量方式，新字段走默认值补齐与清洗，不升 schema v7，直至有破坏性结构变更再统一评估。