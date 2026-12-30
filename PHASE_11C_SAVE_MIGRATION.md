# Phase 11-C 存档兼容与迁移说明（保持 SAVE_VERSION = 6）

> 实现：`src/game/save.ts`、`src/game/state.ts`、`src/game/journal.ts`、`src/game/crossRegion.ts`、`src/game/tutorial.ts`；测试 `tests/phase11.test.ts`（存档兼容 5 条）、既有 `tests/save.test.ts` 全部通过。

## 1. 结论

- **`SAVE_VERSION` 保持 6**，不升级到 v7，不做破坏性迁移。
- 只在 v6 存档上**增量新增 3 个带默认值与清洗的切片**：`journal`、`crossRegion`、`tutorial`；旧字段全部保留。
- 旧 v6 存档读入：缺字段 → 默认值；损坏字段 → 清洗/回退，不影响既有进度（位置、任务、背包、熟练度、湿地/霜原状态等）。
- 绝不自动清空、重置或替换用户存档。

## 2. 新增字段

| 字段 | 类型 | 新档默认 | 旧 v6 档缺省时 | 清洗规则 |
| --- | --- | --- | --- | --- |
| `journal` | `SaveJournal { unlocked: string[]; unread: string[] }` | `{ unlocked: [], unread: [] }`（进入游戏推导后自动补 `region-xinglan`，若旧档已有湿地/霜原 visited 则同步补对应区域 / 线索记录） | 同新档默认 + 首次同步按旧进度推导 | 只保留 `JOURNAL_ID_SET` 已知 ID、去重、只接受字符串数组；`unread` 仅保留已解锁 ID |
| `crossRegion` | `SaveCrossRegion { accepted: string[]; completed: string[] }` | `{ accepted: [], completed: [] }` | 同新档默认 | 只保留 `CROSS_REGION_IDS` 已知 ID、去重；`completed` 优先，自动从 `accepted` 移除已完成项；未知/非数组丢弃 |
| `tutorial` | `SaveTutorial { seen: TutorialHintId[]; enabled: boolean }` | `{ seen: [], enabled: true }` | **`seen` = 全部 9 条提示，`enabled = true`**（`sanitizeTutorial(raw.tutorial, legacy = raw.tutorial === undefined)`） | `seen` 只保留已知提示 ID、去重；`enabled` 仅严格布尔，否则按 `true` |

> 旧档“不重播教程”通过 `legacy=true` 检测：只有原始存档完全没有 `tutorial` 键时才把全部提示标为已看；新档 `createSaveGame` 显式写入 `{ seen: [], enabled: true }`，不会误判为旧档。若旧档被外部工具写入了非法 `tutorial` 值（键存在但坏），视作非 legacy，仅清洗，不静默补全 seen（安全保守）。

## 3. 读档与保存路径

- `createSaveGame` 新输入 `journal/crossRegion/tutorial` 可选，内部调用 `createInitialJournal/clone/sanitize` 等生成默认。
- `parseSaveGame` / `parseCommon`：`journal: sanitizeJournal(raw.journal)`、`crossRegion: sanitizeCrossRegion(raw.crossRegion)`、`tutorial: sanitizeTutorial(raw.tutorial, raw.tutorial === undefined)`；其余既有字段校验保持原逻辑。
- `state.ts`：`GameState`、`createInitialGameState`、`createGameStateStore`、`saveFromState` 接入三个新 slice；`createGameStateStore` 顺带补齐既有 wetland `eventDay/eventClaims` 复制（11A-03）。
- `app.ts`：`applySaveToGame` / boot hydrate / `resetForNewGame` 都写入对应 slice 并克隆；读档后清空运行时观察标志（`wetlandNightSeen`、`frostveilArrivedSeen`、`frostveilWeatherSeen`、`crossReadyNotified`），随后 `syncJournalFromState(false)` 与 `primeCrossRegionNotices()` 静默同步。
- 读档推导：旧档已有 `wetland.visited` / `loreRead` / `npcs.talked` / `proficiency.claimedEvents`（含 `landmark:*`）/ `frostveil.*` / 既有 `quests` 若满足则补录见闻录；不修改旧字段值，不发放旧委托奖励（旧档若之前未完成 `crossRegion` 则视为未接取/未完成，不会自动补发）。
- 新档 `resetForNewGame`：`journal` 初始（随后同步得 `region-xinglan`）、`crossRegion` 初始空、`tutorial { seen: [], enabled: true }`；运行时标志清零。

## 4. 迁移/往返/损坏测试（`tests/phase11.test.ts`）

| 测试 | 覆盖 |
| --- | --- |
| `keeps SAVE_VERSION at 6 and defaults new slices for brand-new saves` | `SAVE_VERSION === 6`；新档三 slice 默认正确 |
| `legacy v6 save without the new keys loads with defaults and tutorial already seen` | 合成旧 v6 JSON（无三个新键）：读档不抛错；`journal/crossRegion` 默认空；`tutorial.seen` 全部 9 条且 `enabled=true`；旧进度字段保持 |
| `corrupted new fields are sanitized without losing existing progress` | 给 `journal/crossRegion/tutorial` 塞未知 ID、重复、非数组、非法布尔：清洗后旧字段（任务/物品/湿地 visited 等）不变 |
| `round-trips new slices through JSON and state saveFromState` | 新切片经 `JSON.stringify/parse` 与 `saveFromState` 往返一致 |
| `fresh state carries empty new slices and valid base fields` | `createInitialGameState` 与 `saveFromState` 字段合法 |

另外：`npx vitest run` 全量 35 文件 / 357 测试通过（含既有 `tests/save.test.ts` 对 v6 其他字段的回归）；E2E 真实刷新→继续验证 `completed/accepted/unlocked/quality` 保留；`integration-phase10d.mjs` 的两次刷新幂等（不重复发奖/不重复物品）通过。

## 5. 兼容性边界

- 没有新增“发现时间”字段，避免存档结构复杂化与时钟依赖；见闻录仅记录 `unlocked/unread`。
- 没有为委托增加每日刷新状态；`accepted/completed` 为永久状态，后续若要周期性委托需另设字段，不在本阶段假定。
- 旧档如果之前已领取过 `landmark:*` 一次性事件，见闻录可直接补录；如果旧档从未触发某个 `landmark:*` 事件但玩家自认去过，见闻录不会凭位置猜补（见 11A-06 观察项）。
- 未改存档槽位数量、IndexedDB 结构或云同步逻辑；未删除任何旧档字段。