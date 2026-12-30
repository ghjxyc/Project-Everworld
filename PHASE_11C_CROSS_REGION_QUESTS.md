# Phase 11-C 跨区域委托设计（驿使委托）

> 实现：`src/game/crossRegion.ts`、`src/game/app.ts`、`src/game/ui.ts`、`index.html`、`src/style.css`；测试 `tests/phase11.test.ts`（委托 8 条）+ `scripts/phase11-e2e.mjs`（9 条委托/持久化检查）。
> 展示位置：旅者见闻录面板（V）→“驿使委托”页签；当前仅 3 条代表性委托，不追求数量。

## 1. 设计原则落实

| 原则 | 落实方式 |
| --- | --- |
| 不强制重复跑图 | 委托目标基于“到访/持有材料/完成既有探索节点”，一次探索同时推进见闻录与委托；`twin-winds` 到访两域自动 ready；`ferry-salt` 只需各 1 份常见材料；`north-road-ledger` 三种既有关卡任一完成即可（点亮观星台 / 领取观星台奖励 / 完成观星镜谜题），不强迫重做 |
| 不成为唯一成长途径 | 奖励经验均为 20 XP 的 once 事件，纳入既有 `PROFICIENCY_ONCE_EVENTS`；玩家仍可靠探索/战斗/制作/主线成长 |
| 避免奖励膨胀 | 仅给 1 件基础消耗品/功能物品 + 20 熟练度 + 见闻录记录；无稀有装备、无大量货币 |
| 幂等与原子 | `acceptCrossRegion` 幂等（已接/已完成返回原因）；`turnInCrossRegion` 先检查 `completed` 直接拒绝；再检查已接/目标/材料；克隆库存扣料并发奖，任一失败回滚原库存（满包不会吞材料） |
| 世界连续性 | 委托人均为星岚驿既有 NPC（云朔/闻砚/岑岚），内容围绕三域风物/旧观星台/渡口材料；奖励文案与 NPC 身份一致 |
| 不改变既有任务 | 独立 `state.crossRegion` slice，不触碰 `quests/daily/artisan`；E2E 验证旧 `quests` 仍存在且正常 |

## 2. 委托列表

### `twin-winds`「风过两域」— 云朔（ranger）
- 解锁：`wetlandVisited`（到访沉星渡湿地）。
- 目标：`wetlandVisited && frostveilVisited`（到访湿地与霜原；霜原到访兼容 `frostveil.visited` 或见闻录 `region-frostveil` 解锁）。
- 奖励：`lamp-oil ×1`；探索熟练度事件 `cross:twin-winds`（+20，once）；见闻录 `bond-twin-winds`。
- 设计意图：让巡林人把南边水汽与北边盐风联系起来，鼓励玩家亲自走完两域，再回星岚听他说一句“风是通的”。

### `ferry-salt`「渡口的盐与砂」— 闻砚（artisan）
- 解锁：`wetlandVisited`。
- 目标：行囊持有 `sunken-sand ×1`（沉星砂）与 `frost-salt ×1`（霜垣盐晶）。
- 奖励：`healing-potion ×1`；生活熟练度事件 `cross:ferry-salt`（+20，once）；见闻录 `bond-ferry-salt`。
- 设计意图：工匠用湿地砂与霜原盐调一份护手/药引，把两域材料带进星岚生活系统；不要求长距离往返，路过采集一次即可。

### `north-road-ledger`「北行札记」— 岑岚（keeper）
- 解锁：`frostveilVisited`。
- 目标：`frostveilObservatoryLit || frostveilRewardClaimed || frostveilMirrorSolved` 任一。
- 奖励：`frost-salt-tonic ×1`；探索熟练度事件 `cross:north-road-ledger`（+20，once）；见闻录 `bond-north-road-ledger`。
- 设计意图：驿使关心北行者的记录；完成旧观星台任一关键节点即可回禀，不必重复解谜。

## 3. 状态机与幂等

`CrossRegionState { accepted: string[]; completed: string[] }`（v6 增量字段）。

- 视图状态：`locked`（未解锁）→ `available`（可接取）→ `accepted`（进行中）→ `ready`（目标达成可交付）→ `completed`。
- `acceptCrossRegion`：非法 ID/未解锁/已接/已完成均失败并返回原因；成功把 ID 加入 `accepted`。
- `turnInCrossRegion`：
  1. 若 `completed` 已包含 → `{ ok:false, reason:'already-completed' }`（绝不重复发奖）；
  2. 若未接取 → `accepted-required`；若目标未达 → `requirements-incomplete`；
  3. 材料类先检查数量；克隆 `inventory` 扣除并调用既有 `addItem` 发放奖励；若任一步失败（如行囊满）回滚，返回失败且原库存不变；
  4. 成功返回新 `inventory`、`crossRegion`（移出 accepted、加入 completed）、`rewardItems`、`xpEvent`、`journalId`。调用方 `app.ts` 以**单次 `commitState`** 同时写入 inventory/crossRegion，再 `awardProficiencyEvent(xpEvent,false)` 与见闻录同步，最后持久化。
- 清洗：`sanitizeCrossRegion` 忽略未知 ID/重复项，completed 优先并从 accepted 移除已完成项。

## 4. 存档与旧档

- 新增 `SaveCrossRegion` 字段，默认 `{ accepted: [], completed: [] }`；旧 v6 存档读入自动补默认；不重置任何进度。
- 见闻录 `bond-*` 记录由 `completed` 推导（另加持久化 `journal.unlocked` 兜底）。
- 单元测试覆盖：锁定、接取幂等、交付幂等、`ferry-salt` 精确扣 1 砂 1 盐且缺料不改库存、满包回滚、`north-road-ledger` 三条件、恶意列表清洗。
- 浏览器 E2E：真实 UI 点击接取/交付；重复 `debugTurnInCrossRegion` 后 XP/库存/见闻录不变；刷新后 completed 仍不可重复交付。

## 5. 限制

- 委托只有 3 条，属于“代表性世界联系”而非完整日常体系；没有每日刷新或随机池。
- 委托交付只能在见闻录的“驿使委托”页签完成，HUD 不单独提醒任务列表（可交付时会有 Toast“委托可交付 · 标题”，提示回星岚找对应 NPC）。
- 真人是否理解“不找 NPC、在见闻录交付”的设计，需要 11-A 试玩确认（见 11A-07 观察项）。