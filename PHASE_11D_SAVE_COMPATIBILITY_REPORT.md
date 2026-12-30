# Phase 11-D 存档兼容性报告（v1.4.0）

> 等级：**B 代码审计确认** + **C 自动化测试确认** + **D 浏览器运行确认（Edge 自动化刷新/继续）**；不含 E 真人存档实测。
> 证据：`tests/phase11.test.ts`、`tests/save*.test.ts`（全量 35 文件/357 项）、`docs/evidence/phase11-e2e.json`、`PHASE_11C_SAVE_MIGRATION.md`。

## 1. 存档版本与策略
- **`SAVE_VERSION` 保持 `6`**（未升 v7，未清空/重置任何已有存档；IndexedDB 槽位与格式未改）。
- 新增字段均为 **additive + 默认值 + 清洗**：
  - `journal`：`unlocked`（24 条见闻录 id 白名单）、`read`（已读 id 白名单）、`unread`（由 unlocked − read 推导/清洗）、`frostveilArrived`（运行时到达标记持久化，用于区域解锁幂等）；
  - `crossRegion`：`accepted` / `completed`（仅 3 个合法委托 id 白名单，完成集合去重，接取与完成不冲突清洗）；
  - `tutorial`：`enabled`（默认 true）、`seen`（9 个提示 id 白名单）。
- 旧 v6 存档若不含这三个键：解析时给出默认值；`tutorial` 通过 `legacy` 检测将已有进度的老存档视为已看过提示（不重播完整教程）；`journal` 由既有事件（区域到访、地标/熟练度 `landmark:*` / lore 等）幂等推导补录，不凭空解锁未经历内容（11A-06 观察项）。
- v1–v5 迁移链保持不变，迁移后到 v6 再补默认新字段；不丢旧字段、不覆盖用户进度。
- 损坏/非法字段：非数组、未知 id、重复 id、非布尔值等由 `sanitizeJournal/sanitizeCrossRegion/sanitizeTutorial` 清洗；不因新字段异常丢弃旧存档。

## 2. 自动化测试结论（C 级）
`tests/phase11.test.ts`（28 项）与既有存档测试全部通过：
- 缺新键的旧 v6 存档可正常读取，新字段为默认值，旧字段（背包/任务/熟练度/霜垣进度/昼夜/时间线等）保持。
- 新字段 JSON 往返一致；state 克隆与保存不丢 `wetland.eventDay/eventClaims`（11A-03 修复）。
- 损坏新字段（错类型/未知 id/重复项）清洗后仍可继续，不抛出未捕获异常。
- 见闻录解锁幂等（同一事件重复触发不重复记录）；委托完成幂等、重复交付拒绝、奖励不重复发放、库存不足回滚、奖励备份/满包拒绝。
- 教程 `seen/enabled` 持久化与老档不重播判定。
- 既有 v1–v6 迁移/损坏存档回退回归由 Phase 06 173 项与既有单测保持通过。

## 3. 浏览器实测（D 级，Edge 自动化）
- `phase11-e2e`：见闻录解锁、委托接取/完成/拒绝重复领取、教程 seen/disabled、手动画质偏好、刷新后继续全部恢复；`schemaVersion === 6`。
- `phase10-e2e` / `integration-phase10d`：v6 存档保存→刷新→继续→第二次刷新幂等，休息/采集/背包/位置/时间/委托奖励不重复。
- 线上探针（发布后）：开始→到访湿地→接取 `twin-winds`→保存→刷新→继续，验证 `schemaVersion === 6`、见闻录与委托状态保留（结果见 `PHASE_11D_FINAL_REPORT.md` §4）。
- 未发现清空、覆盖或回退玩家已有进度；未改动正式存档槽位名称/结构。

## 4. 结论
- 存档方案满足 3.2 节全部要求：**版本不变、增量兼容、默认值、旧档可读、不覆盖进度、迁移/往返/损坏测试齐全**。
- 边界：浏览器自动化仅 Edge；老存档来自合成测试数据与自动化会话，未在用户本人真实长期存档上实测（需用户反馈，属 KI-42 体验范围之外的数据兼容观察项）。