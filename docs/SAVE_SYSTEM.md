# 存档系统说明（Save System）— SAVE_VERSION = 5

> 对应版本：v0.6.0（Phase 03-D 完成）｜实现文件：`src/game/save.ts`、`src/game/storage.ts`、`src/game/state.ts`，及各自的 `sanitize*`：`inventory.ts`、`lifeData.ts`、`worldTime.ts`、`quests.ts`、`proficiency.ts`
> 本文档描述**已实现并已测试**的行为；"计划中"的内容单独标注。

---

## 1. 存储层（`src/game/storage.ts`）

| 项目 | 实现 |
|---|---|
| 主后端 | IndexedDB：数据库 `everworld-save`（v1），对象仓库 `saves`，固定槽位键 `slot-1`（`SAVE_KEY`） |
| 回退后端 | `localStorage` 键 `everworld-save-slot-1`；IndexedDB 不可用、打开超时（1800 ms）、blocked、读写异常时自动使用 |
| 写入策略 | 写入 IndexedDB 成功后**同时**写一份 `localStorage` 镜像；IndexedDB 失败时仅写 `localStorage` 并返回 `localstorage` 后端 |
| 读取策略 | 先读 IndexedDB；为空或失败再读 `localStorage`（JSON 解析失败视为无存档） |
| 清除 | 同时删除 IndexedDB `slot-1` 与 `localStorage` 镜像 |
| 单一存档槽 | 当前仅 `slot-1`；多槽位为**计划中**（Phase 04+ 视需要） |

## 2. `SaveGame` 结构（v5）

```ts
interface SaveGame {
  version: number;               // SAVE_VERSION = 5
  savedAt: string;               // ISO 字符串
  player:   { x: number; y: number; z: number; yaw: number };     // 位置夹取 x/z∈[-70,70]、y∈[-10,30]
  camera:   { yaw: number; pitch: number };                       // pitch∈[-0.2, 0.92]
  progress: { activatedBeacons: string[]; gateCompleted: boolean }; // 仅合法信标 ID；星门需集齐全部信标
  stats:    { playTime: number; distanceTraveled: number };
  settings: { soundEnabled: boolean };
  combat:   { playerHp: number; maxHp: number; defeatedEnemies: string[]; enemiesDefeated: number }; // maxHp∈[40,999]，playerHp∈[1,maxHp]
  world:    { flags: Record<string, boolean> };                    // 最多 64 条，key 正则 ^[a-zA-Z0-9_.-]{1,48}$
  inventory: { capacity: number; slots: (ItemStack|null)[]; equipment: { weapon: string|null; charm: string|null } };
  life:     { depletedNodes: Record<string, epochMs>; lanternOilUntil: epochMs; restCount: number; crafts: number; totalGathered: number };
  worldTime:{ day: number; minuteOfDay: number; timeScale: number }; // day∈[1,999999]，minute 归一化，timeScale 夹取到允许范围
  npcs:     { talked: Record<npcId, number> };                    // 仅已知 NPC，计数∈[0,1e6]
  quests:   { ember: QuestEntry; highland: QuestEntry; night: QuestEntry; flags: {...} };
  proficiency: {
    tracks: { exploration: { xp: number; level: number }; combat: {...}; life: {...} }; // xp∈[0,1170]，level 由 xp 重算（1..10）
    claimedEvents: string[];       // 一次性事件 ID，去重、仅合法 ID、上限 256
    daily: { day: number; exploration: number; combat: number; life: number };          // 计数夹取到每日上限 30/48/60
  };
}
```

- `inventory.capacity = 12`；`equipment` 两槽（`weapon` / `charm`），槽位与物品类型必须匹配。
- `life` 的时间戳为 epoch ms，刷新/关标签不重置采集节点重生与灯油时长。

## 3. 版本历史与迁移链

| 版本 | 引入阶段 | 新增切片 |
|---|---|---|
| v1 | Phase 02 | 基础：player / camera / progress / stats / settings |
| v2 | Phase 03-A | combat、world.flags |
| v3 | Phase 03-B | inventory（含 equipment）、life |
| v4 | Phase 03-C | worldTime、npcs、quests |
| **v5** | **Phase 03-D** | **proficiency（熟练度）；inventory.equipment 由单护符字符串扩展为 `{weapon, charm}`；物品基础属性 + 确定性词缀** |

**迁移实现**（`parseSaveGame` / `migrateSaveGame`，`src/game/save.ts`）：
- 接受 `version ∈ {1, 2, 3, 4, 5}`；其他版本返回 `null`（拒绝加载）。
- 所有版本走**同一条管线** `parseCommon(raw, now)`：先校验必需的基础字段（`player / camera / progress / stats / settings` 存在，且 `player.x / player.z / player.yaw / camera.yaw / camera.pitch` 为有限数；否则返回 `null` 拒绝），再对每个切片调用各自的 `sanitize*`；旧版缺失的切片自动补默认值（等价于 v1→v2→v3→v4→v5 逐级补齐），**不存在互相矛盾的独立迁移分支**。
- `migrateSaveGame` 额外返回 `fromVersion` 以便 UI/测试观察迁移来源；`createSaveGame` 始终写出 `SAVE_VERSION = 5`。
- `worldTime` 在补齐其它切片**之前**先清洗，因为 `sanitizeProficiency(raw.proficiency, worldTime.day)` 与日常计数重置需要当天 `day`。

## 4. 清洗规则（每切片）

| 切片 | 清洗函数 | 规则（已实现） |
|---|---|---|
| player / camera | `parseCommon` | 位置坐标夹取到地图边界；`camera.pitch` 夹取；非法 `yaw` 回退出生朝向 |
| progress | `parseCommon` | `activatedBeacons` 仅保留合法信标 ID 并去重；`gateCompleted` 仅在全部信标已激活时为 true |
| stats / settings | `parseCommon` | 非负有限数；`soundEnabled` 仅严格 `false` 视为关闭 |
| combat | `parseCombat` | `maxHp` 夹取 `[40,999]`；`playerHp` 夹取 `[1,maxHp]`；`defeatedEnemies` 合法 ID 去重、最多 64；`enemiesDefeated ≥ 已记录击败数` |
| world.flags | `sanitizeFlags` | 仅保留合法 key + 布尔值，最多 64 条 |
| inventory | `sanitizeInventory` | 容量固定 12；未知物品/非法数量丢弃；数量夹取到堆叠上限（整数）；重复堆叠合并；`equipment` 仅保留类型匹配的已知装备（`weapon`/`charm` 分别校验） |
| life | `sanitizeLife` | 已过期节点清除；未知节点丢弃；`readyAt` 夹取到 `now + MAX_RESOURCE_RESPAWN_MS`；`lanternOilUntil` 夹取到 `now + MAX_LANTERN_OIL_MS`；计数夹取 `[0,1e9]` |
| worldTime | `sanitizeWorldTime` | `day` 夹取 `[1,999999]`；`minuteOfDay` 归一化到 `[0,1440)`；`timeScale` 夹取到 `[MIN_TIME_SCALE, MAX_TIME_SCALE]` |
| npcs | `sanitizeNpcs` | 仅已知 NPC ID，`talked` 计数夹取 `[0,1e6]` |
| quests | `sanitizeQuests` | 状态仅 `not-started/active/completed`；进行中步骤必须在合法步骤表中；跨任务依赖修复（未完成前置时后续任务回退 `not-started` 并清除对应奖励标记） |
| proficiency | `sanitizeProficiency(raw, day)` | 未知路线丢弃；`xp` 非有限数按 0，负数按 0，向下取整并夹取 `[0, PROFICIENCY_MAX_XP=1170]`；`level` **永远由 xp 重算**（忽略存档中自报等级）；`claimedEvents` 仅保留合法一次性事件 ID（精确表项、`beacon:`/`landmark:`/`enemy:` 已知 id 前缀）并去重，最多 256；`daily.day` 非有限数按当天，`daily` 三项非有限数按 0、夹取到每日上限（30/48/60）；防原型链污染（不读取 `Object.prototype` 键） |

**损坏存档拒绝（返回 `null`）**：
- 非对象（`null`、字符串、数组等在类型检查中被拒）；结构损坏时返回 `null`：拒绝并以"无存档"处理；`app.ts` 的读档入口在拿到 `null` 后清除不可用存档镜像并显示「开始」按钮，可正常新开局；
- 非法 JSON（`localStorage` 解析失败）视为无存档；
- 版本号不是 1–5 的整数（含未知未来版本）。

## 5. 运行时集成（已实现）

- 自动保存、手动保存、休息/完成关键事件触发保存，均走 `createSaveGame({...}) → storage.save()`；`applySaveToGame` 的顺序为：先 `syncEquipmentStats()`（派生 `maxHp`/`maxStamina`），再把 `player.stamina = player.maxStamina` 与 `playerCombat.hp = clamp(save.combat.playerHp, 1, maxHp)`，保证读档后体力/生命不越界。
- 读档顺序：`worldTime → inventory → equipment → proficiency → syncEquipmentStats → HUD 刷新（等级/属性/装备栏/熟练度条/任务/时钟/NPC）`。
- 快照接口（QA/E2E）：`window` 上的调试 API 返回 `version: 'phase03d-growth-equipment'`、`schemaVersion: 5`，包含 `proficiency`、`equipment`、`attributes`、`stats`、`player.stamina/maxStamina` 等。

## 6. 测试覆盖（已测试）

- `tests/save.test.ts`（21 项）：v1/v2/v3/v4 迁移到 v5 的默认补齐；v5 正常加载；非法 v5 各切片清洗；损坏结构拒绝；`migrateSaveGame` 返回来源版本；未知版本拒绝；proficiency 等级由 XP 重算与上限。
- `tests/proficiency.test.ts`（15 项）、`tests/equipment.test.ts`（16 项）、`tests/inventory.test.ts` 等覆盖清洗与 idempotent 行为。
- 浏览器 E2E（`scripts/browser-phase03d-e2e.mjs`，88 项）：真实保存 → 刷新 → 全部状态恢复；v1/v3/v4 注入迁移；篡改 v5 清洗（含非法 `claimedEvents`、越界 `daily`、错误槽位与未知物品、非法熟练度）；结构损坏 v5 与非对象载荷拒绝；损坏后新开局。证据：`docs/evidence/phase03d-e2e.json` + 截图。
- 历史回归（`scripts/browser-phase03d-regression.mjs`，173 项）：包含 03-C 的存档/继续/迁移相关回归。

## 7. 对未来存档版本（v6，计划中）的约定

- 继续沿用 `parseCommon + sanitize*` 单一管线：新增切片写 `sanitizeX(raw)`，旧版本缺失时补默认值；只在必要时把 `SAVE_VERSION` 提升到 6，并保证 `parseSaveGame` 接受 `1..6`。
- 任何新增可变全局状态（如新区域进度、装备强化等级、日常委托、NPC 关系标记）必须同步更新：`SaveGame` 接口、`createSaveGame`、`parseCommon`、`createInitialX`、对应 `sanitizeX`、`tests/save.test.ts` 迁移/清洗用例、E2E 注入迁移用例。
- 若地图边界扩大（如 Phase 04-A 新区域），`parseCommon` 中 `player.x/z` 的 `[-70, 70]` 夹取范围必须随新地图边界调整，并新增对应越界清洗测试。
