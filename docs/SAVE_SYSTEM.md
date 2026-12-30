# 存档系统说明（Save System）— SAVE_VERSION = 6

> 对应版本：v0.7.0（Phase 04-C 完成，Phase 04 全部完成；存档 schema 仍为 v6 增量）｜实现文件：`src/game/save.ts`、`src/game/storage.ts`、`src/game/state.ts`，及各切片清洗函数：`inventory.ts`、`lifeData.ts`、`worldTime.ts`、`quests.ts`、`proficiency.ts`、`wetlandDrops.ts`、`wetlandStory.ts`
> 本文档描述**已实现并已测试**的行为：04-C 的 `daily`、`npcChoices` 与 `wetland.loreRead` 已启用，继续沿用 v6，不升 v7。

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
  daily: {                                  // 04-C 新增：两条日常委托事务状态（跨 worldTime.day 整日重置）
    day: number;
    accepted: { ferryLamp: boolean; shallowSample: boolean };
    lit: { ferryLamp: boolean };
    completed: { ferryLamp: boolean; shallowSample: boolean };
  };
  npcChoices: Record<string, string>;       // 04-C 新增：白名单键 keeper:ferry / artisan:material / ranger:lamp → guard|visit|enhance|steady|night|day
}
```

- `inventory.capacity = 12`；`equipment` 两槽（`weapon` / `charm`），槽位与物品类型必须匹配。
- 04-A 新增物品「沉星砂」(`sunken-sand`，材料，堆叠上限 20) 与 3 个采集节点（`herb-4` / `ore-3` / `ore-4`）；`life.depletedNodes` 按 `RESOURCE_NODE_IDS` 自动接纳新节点。
- 04-B 新增唯一护符「渡灯坠」(`ferry-charm`) 与配方 `recipe-ferry-charm`；`equipmentUpgrades` 以稳定类型键（如 `type:ferry-charm`）记录强化等级，重制渡灯坠后继承而不依赖实例 ID；04-A v6 无此字段读取为 `{}`。
- `life` 时间戳为 epoch ms，刷新/关标签不重置采集节点重生与灯油时长。
- 04-C 新增 `daily` 与 `npcChoices`；`wetland.loreRead` 白名单启用为 5 个 `lore-*` ID；`lore:<id>`、`landmark:wetland/ancient-ferry/lost-tower`、`npc:*` 一次性事件写入既有 `proficiency.claimedEvents`（合法事件 ID 校验放行）。

## 3. 版本历史与迁移链

| 版本 | 引入阶段 | 新增切片 / 变化 |
|---|---|---|
| v1 | Phase 02 | 基础：player / camera / progress / stats / settings |
| v2 | Phase 03-A | combat、world.flags |
| v3 | Phase 03-B | inventory（含 equipment）、life |
| v4 | Phase 03-C | worldTime、npcs、quests |
| v5 | Phase 03-D | proficiency；`inventory.equipment` 双槽 `{weapon, charm}`；物品基础属性 + 确定性词缀 |
| **v6** | **Phase 04-A / 04-B / 04-C（不升 schema）** | **04-A：wetland 基础切片；第 4 座信标 `wetland` 独立于 3 座星门信标；player 边界扩大到湿地并对联合可行走区域投影；gateCompleted 清洗口径调整。04-B 增量：`equipmentUpgrades`（稳定类型键 → 0–3）；启用 wetland `campCleared/captainDefeated/openedChests/dailyDrops`；04-A v6 档缺字段兼容。04-C 增量：`daily`（日常事务状态）、`npcChoices`（三 NPC 分支选择）；启用 `wetland.loreRead` 白名单；缺字段旧 v6 档补默认、不升 v7** |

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
| wetland | `sanitizeWetland` / `wetlandDrops` / `wetlandStory` | 无对象/缺省 → 默认值；`visited/campCleared/captainDefeated` 仅 `=== true`；`loreRead` 仅 5 个 `lore-*` 白名单并去重上限 32；`openedChests` 仅 `'wetland-camp' | 'captain-cache'` 去重上限 16；`dailyDrops` 当 `day === worldTime.day`（且 day>0）时保留并夹取计数，否则重置为 `{day:0, mireKills:0, captainDay:0}` |
| daily 04-C | `sanitizeDaily(raw, worldTime.day)` | 布尔只严格认 `true`；缺省/非对象按当前日默认全 false；`day` 非法夹取 ≥1；`day !== worldTime.day` 整日重置为当前日全 false；未接取（`accepted=false`）的清空对应 `lit/completed`；`completed` 为真时推回 `accepted=true`，`ferryLamp.completed` 同时推回 `lit=true`；读取时 `normalizeDaily` 同口径，运行时 0.2 s tick 对齐当前日 |
| npcChoices 04-C | `sanitizeNpcChoices` / `sanitizeNpcChoiceValue` | 仅保留白名单键 `keeper:ferry`（`guard`/`visit`）、`artisan:material`（`enhance`/`steady`）、`ranger:lamp`（`night`/`day`）；未知键/非法选项丢弃；非法输入返回 `{}`；防原型链污染 |
| proficiency 04-C | `sanitizeProficiency` | 在既有规则上放行 `lore:<id>`（5 个）、`landmark:wetland/ancient-ferry/lost-tower`、`npc:keeper:ferry-lore`、`npc:artisan:sand-lore`、`npc:ranger:captain-lore` 一次性事件；日常/里程碑直发奖励（+25 生活、+20 对应熟练度）不占用每日桶计数；`beacon:wetland` +50 规则不变 |

**损坏存档拒绝（返回 `null`）**：
- 非对象、缺少基础字段、`player/camera` 必需数值非有限数 → 拒绝并回到新开局；
- 非法 JSON（`localStorage` 解析失败）视为无存档；
- 版本号不是 1–6 的整数（含未知未来版本）。

## 5. 运行时集成（已实现）

- 自动保存、手动保存、休息/完成关键事件触发保存，均走 `createSaveGame({...}) → storage.save()`；`applySaveToGame` 先 `syncEquipmentStats()` 再同步玩家体力/生命与 wetland 状态。
- 读档顺序：`worldTime → inventory → equipment → proficiency → syncEquipmentStats → HUD`；`wetland.visited` 在 04-A 中由主循环首次进入湿地范围时置 true 并随下次保存落盘。
- 快照接口：`version: 'phase04c-wetland'`、`schemaVersion: 6`，包含 `state.wetland`、`progress.activatedBeacons`（可含 `wetland`）、`daily`、`npcChoices`、`dailyStatus`、`lore`、`ferryLamp`、`minimapObjective`、`loreEntries` 等。
- 读档时按 `worldTime.day` 清洗 `daily` 并同步旧灯柱灯芯 Sprite（`setLit(isDailyLampLit(daily))`）；`npcChoices` / `loreRead` 同步回状态；日常提交通过单次 `commitState` 原子写 state 并触发存档。

## 6. 测试覆盖（已测试）

- `tests/save.test.ts`（24 项）、`tests/phase04b.test.ts`（19 项）与 `tests/phase04c.test.ts`（20 项）：除既有 v1–v5/v6 迁移、强化与唯一性清洗外，新增 `daily`/`npcChoices`/`loreRead` 清洗、04-B v6 缺字段默认、同日损坏修复、残旧星门/信标保留、跨日重置、日常事务原子失败与幂等、未知 lore/非法分支拒绝；全量单测 21 文件 / 244 项通过。
- 浏览器 E2E（`scripts/browser-phase04c-e2e.mjs`，64 项）：五处 lore 阅读与重读幂等、三处地标一次奖励、统一 E 目标与 HUD 一致、两条日常真实扣料/缺料原子失败/交付原子/重复交付拒绝、灯柱精灵与跨日熄灭/再次接取、存档 v6 写入与刷新恢复、刷新后再读/再对话不重复发奖、三位 NPC 分支选择/Lv.7 里程碑/问候优先级与刷新恢复、04-B v6（缺 daily/npcChoices/loreRead）迁移、v5 完成星门旧档迁移；`consoleErrors=[]`。
- 回归（`scripts/browser-phase04c-regression.mjs`，173 项）：Phase 02/03-A/B/C/D/04-A/04-B 全部玩法/迁移断言通过；04-B 旧脚本与旧证据保持不改。

## 7. 04-C 存档扩展结论

- Phase 04-C 已在 v6 内完成 `daily`、`npcChoices` 与 `wetland.loreRead` 的增量，未升 v7；Phase 04-A/04-B v6 旧档缺字段自动补默认，v5 旧档继续沿迁移链升到 v6，已解锁的星门完成状态保留。
- 后续如涉及破坏性结构变化（如多存档槽、切片重排）再统一评估 schema v7；当前保持 v6 向后兼容。

---

## Phase 07 增量（v1.0.0，`SAVE_VERSION = 6` 未升版）

- `SaveGame.artisan: SaveArtisan`（07-A，additive，必填于新存档；旧 v6 缺省由 `normalizeArtisan` 补默认）：`sideStage: 'not-started' | 'active' | 'craft' | 'travel' | 'return' | 'completed'`；`giftPoints: 0..6`；`giftDay / giftCount / giftLastItem`；`commissionDay / commissionAccepted / commissionCompleted`。跨日重置每日赠礼与委托，但保留支线阶段与累计好感。
- `SaveWetland.eventDay?: number` 与 `eventClaims?: number`（07-B，additive，可选）：默认 0；sanitize 缺省 0、clamp 0..999999；`createSaveGame/applySaveToGame/snapshot/load` 均保留；事件内容由 `(day-1)%3` 确定性推导，不另存事件 id 列表。
- 兼容与安全：`parseSaveGame` 继续接受 v1–v6 并逐级迁移；旧存档缺 `artisan` / `wetland.eventDay/eventClaims` 自动补默认；不删除玩家数据、不重置既有任务、不重复发放一次性奖励（赠礼/委托/湿地事件均为「校验→同事务提交」；缺料/袋满/非法物品/当日已领零扣除）；灰盒页面不读写存档。
- 验证：`tests/phase07a.test.ts`（8 项）、`tests/phase07b.test.ts`（5 项）、`save.test.ts` 及全量 Vitest 30 文件 296 项；07-A E2E 21/21（保存→刷新→恢复支线/赠礼/委托）、07-B E2E 14/14（saveNow→刷新恢复 eventDay/eventClaims/物品，同日重复不重复发奖）；173 项 Phase 06 基线回归含 v1–v6 迁移/损坏存档/刷新恢复。

---

## Phase 08 增量（v1.1.0 候选，`SAVE_VERSION = 6` 未升版）

- `SaveGame.frostveil: SaveFrostveil`（08-C，additive，新档必填、旧 v6 缺省由 `sanitizeFrostveil` 补默认）：
  - `visited: boolean`（是否到过霜垣盐原）；
  - `gateClue / basinClue / ridgeClue: boolean`（三处辨认线索：星岚北门、盐镜刻痕、听风石）；
  - `observatoryLit: boolean`（旧观星台星晷已校准、星环点亮）；
  - `rewardClaimed: boolean`（唯一护符 `stargazer-lens` 已领取；`sanitize` 保证 `rewardClaimed=true` 时 `observatoryLit=true`）。
- 奖励幂等：`completeObservatory` 在缺少线索时返回 `missing-clues`；已领取返回 `already-claimed`；背包已满返回 `inventory-full` 且**不标记领取**，腾出空间后可再次领取；成功时只发一次 `stargazer-lens` 并把 `observatoryLit/rewardClaimed` 同时置真。
- 位置与区域：`parseSaveGame` 位置夹取 `x∈[-74,74]`、`z∈[-196,122]` 后投影到可行走区域（新增北门走廊与霜垣矩形），存档后读档不会出生在界外或错误区域；`frostveilSystem.setActive` 在读档/新游戏/退出标题时按位置同步，读档后星环状态按 `observatoryLit` 恢复。
- 设置分离：画质偏好存于独立 `localStorage` 键 `everworld.settings.quality.v1`（不写入存档、不创建游戏进度），刷新后恢复；存档更新不覆盖画质选择。
- 兼容与安全：保留 v1–v6 迁移链；`tests/save.test.ts`、`tests/phase08.test.ts` 覆盖旧档补默认、位置夹取、线索/奖励幂等；Phase 06 回归 173/173 含 v1–v6 迁移/损坏存档/刷新恢复（2026-12-30 本地实测）。
