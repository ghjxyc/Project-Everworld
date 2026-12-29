# 存档系统说明（Save System）— SAVE_VERSION = 6

> 对应版本：v0.6.0（Phase 04-A 完成；Phase 04-B/04-C 未实施）｜实现文件：`src/game/save.ts`、`src/game/storage.ts`、`src/game/state.ts`，及各切片清洗函数：`inventory.ts`、`lifeData.ts`、`worldTime.ts`、`quests.ts`、`proficiency.ts`
> 本文档描述**已实现并已测试**的行为；04-B/04-C 的装备强化、日常委托、NPC 选择字段单独标注为计划中。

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
}
```

- `inventory.capacity = 12`；`equipment` 两槽（`weapon` / `charm`），槽位与物品类型必须匹配。
- 04-A 新增物品「沉星砂」(`sunken-sand`，材料，堆叠上限 20) 与 3 个采集节点（`herb-4` / `ore-3` / `ore-4`）；`life.depletedNodes` 按 `RESOURCE_NODE_IDS` 自动接纳新节点。
- `life` 时间戳为 epoch ms，刷新/关标签不重置采集节点重生与灯油时长。

## 3. 版本历史与迁移链

| 版本 | 引入阶段 | 新增切片 / 变化 |
|---|---|---|
| v1 | Phase 02 | 基础：player / camera / progress / stats / settings |
| v2 | Phase 03-A | combat、world.flags |
| v3 | Phase 03-B | inventory（含 equipment）、life |
| v4 | Phase 03-C | worldTime、npcs、quests |
| v5 | Phase 03-D | proficiency；`inventory.equipment` 双槽 `{weapon, charm}`；物品基础属性 + 确定性词缀 |
| **v6** | **Phase 04-A** | **wetland 基础切片；第 4 座信标 `wetland` 独立于 3 座星门信标；player 边界扩大到湿地并对联合可行走区域投影；gateCompleted 清洗口径调整** |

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
| inventory | `sanitizeInventory` | 容量固定 12；未知物品/非法数量丢弃；数量夹取到堆叠上限（含 `sunken-sand` 20）；重复堆叠合并；装备槽类型匹配校验 |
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

- `tests/save.test.ts`（24 项）：v1/v2/v3/v4 迁移默认补齐；v5→v6 迁移保留 `gateCompleted` 与三座旧信标、旧玩家坐标位于湿地时保持不变；v6 正常加载与往返；v6 篡改 partial gateCompleted 清洗；v5 历史 partial gateCompleted 兼容保留；wetland 切片清洗与跨日重置；损坏结构拒绝；未知版本拒绝；proficiency/wetland 清洗。
- 浏览器 E2E（`scripts/browser-phase04a-e2e.mjs`，26 项）：v6 保存→刷新→`wetland.visited`/第四信标/沉星砂/星辉草/采集计数恢复；注入 v5 三信标 `gateCompleted:true` 存档→标题与继续→`schemaVersion 6` 且 `gateCompleted` 保持 true、星门苏醒、湿地信标未点亮、旧支线 NPC 对话可用；注入篡改 v6 清洗。
- 回归（`scripts/browser-phase04a-regression.mjs`，173 项）：03-D 及更早全部玩法/迁移断言通过（节点数 7→10 为唯一适配项）。

## 7. 对未来 04-B / 04-C 存档扩展的约定

- `wetland` 切片已经落地，04-B 启用 `campCleared/captainDefeated/openedChests/dailyDrops`，04-C 启用 `loreRead` 并扩展到白名单与 NPC 分支/日常相关字段；新增字段仍走 `sanitizeWetland` 默认值补齐。
- 强化等级、装备唯一规则（渡灯坠全局唯一）与 04-B 新装备字段必须同步更新 `SaveGame`、`createSaveGame`、`parseCommon`、对应 `sanitize*`、单测迁移/清洗用例与 E2E。