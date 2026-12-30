# Phase 11-C 实施报告（新手引导、跨区域委托、旅者见闻录）

**阶段状态：** 代码实现与自动化验证完成（A 报告 / C 自动化测试 / D Edge 浏览器自动化）；**E 真人体验未完成**，等待 KI-42。
**完成日期：** 2026-12-30
**分支：** `feature/phase11-experience-and-retention`（从 develop 1b4589f 创建）

## 1. 阶段完成情况

### 已完成
- 轻量新手引导（`tutorial.ts`）：9 条行为驱动提示、跳过/关闭/全局关闭、老档不重播、Enter/X 键盘收起、暂停菜单开关、持久化。
- 跨区域委托（`crossRegion.ts`）：3 条高质量委托，接取/交付状态机，原子扣料发奖，幂等防重复领奖，满包回滚，NPC/世界观一致。
- 旅者见闻录（`journal.ts`）：24 条 / 6 类记录，真实事件推导，唯一 ID 幂等，未解锁不剧透，独立界面 + 分类 + 已读/未读 + 驿使委托页签。
- 存档 v6 增量扩展（`save.ts`/`state.ts`）：保持 `SAVE_VERSION = 6`，三新 slice 默认/清洗/旧档兼容/往返测试。
- 既有系统集成：熟练度 `cross:*` once 事件、overlay `journal`、HUD 按钮与 V 键、教程提示与暂停菜单、设备建议画质行（11-B 联动）、调试 API。
- 自动化：`tests/phase11.test.ts` 28 条；`scripts/phase11-e2e.mjs` 28 项检查；构建通过；证据与 4 张截图归档。

### 未完成 / 明确保留
- **KI-42 真人试玩**：`WAITING_FOR_USER_PLAYTEST`，没有用户本人反馈，不能宣称“引导易懂/见闻录有趣/委托值得做”。
- **north-road-ledger 成功交付的浏览器 E2E**：E2E 覆盖接取与未达条件拒绝交付；成功交付路径由单元测试（三条件各自通过、奖励/幂等）覆盖，未在浏览器里实际解完观星镜后点交付。
- 所有历史 `landmark:*` 未触发的旧档玩家不会自动补录见闻录（11A-06）；未实现每日刷新委托；未做移动端触屏控制。

## 2. 代码变更

### 新增文件
- `src/game/journal.ts`：24 条见闻录目录（6 类）、`createInitialJournal/cloneJournal/sanitizeJournal`、`deriveJournalUnlocks`（含霜原到达运行时观察）、`updateJournal`（幂等/`unlockedNow`）、`markJournalRead/markJournalUnread`、`getJournalView`（锁定去剧透）、`journalToastTitle`、`JOURNAL_IDS/JOURNAL_ENTRY_MAP/JOURNAL_ID_SET`。
- `src/game/crossRegion.ts`：`CROSS_REGION_QUESTS`（twin-winds / ferry-salt / north-road-ledger）、`createInitialCrossRegion/cloneCrossRegion/sanitizeCrossRegion`、`acceptCrossRegion`、`turnInCrossRegion`（先判 completed 幂等，库存/奖励失败回滚）、`getCrossRegionView`、`crossRegionSummary`。
- `src/game/tutorial.ts`：`TUTORIAL_HINTS`（9 条）、`createInitialTutorial/cloneTutorial/sanitizeTutorial(value, legacy)`、`markTutorialSeen/setTutorialEnabled/allTutorialHintsSeen`、`TutorialContext/createTutorialContext`、`tutorialHintCondition`、`pickTutorialHint`、`tutorialHintView`。
- `src/game/deviceProfile.ts`：设备画像与画质推荐（11-B 共用，本轮一并接入）。
- `tests/phase11.test.ts`：28 条测试（见闻录 5、委托 8、教程 5、设备 5、存档 5）。
- `scripts/phase11-e2e.mjs`：Edge 自动化 E2E（28 项）。

### 修改的既有文件
- `src/game/save.ts`：`SaveGame` 增加 `journal/crossRegion/tutorial`，`createSaveGame` 默认与输入，`parseCommon` 清洗，`tutorial` legacy 检测；`SAVE_VERSION` 仍 6。
- `src/game/state.ts`：`GameState`/`createInitialGameState`/`createGameStateStore`/`saveFromState` 接入三个新 slice；补齐 wetland `eventDay/eventClaims` 克隆。
- `src/game/proficiency.ts`：`PROFICIENCY_ONCE_EVENTS` 增加 `cross:twin-winds`、`cross:ferry-salt`、`cross:north-road-ledger`（各 20 XP，once）。
- `src/game/overlay.ts`：`OverlayKind` 增加 `'journal'`。
- `src/game/ui.ts`：`JournalPanelView`/`TutorialHintView`/`DeviceRecommendationView` 类型；UIHooks 新增 `onApplyRecommendedQuality/onToggleJournal/onJournalClose/onJournalTab/onJournalRead/onCrossRegionAction/onTutorialDismiss/onTutorialDisable/onTutorialToggle`；UISystem 新增 `showJournal/updateJournal/hideJournal/isJournalOpen/setDeviceRecommendation/showTutorialHint/hideTutorialHint/setTutorialEnabled`；实现见闻录/委托渲染、画质建议行、提示卡与暂停按钮同步。
- `src/game/app.ts`：boot 设备画像与推荐画质；journal/cross/tutorial 运行时状态与全部函数；V 键/Enter/X 键处理；overlay/存档/新游戏/enterPlaying 集成；每帧 `tickTutorial(dt)`；`syncExplorationProgress` 0.5s 观察同步；可交付 Toast；调试 API（`getDeviceProfile/getJournalState/getTutorialState/debugForceTutorial/debugDismissTutorial/debugSetTutorialEnabled/debugAcceptCrossRegion/debugTurnInCrossRegion`）。
- `index.html`：HUD 见闻录按钮（`btn-hud-journal`）；`#tutorial-hint` 卡片（含“Enter 收起 · Esc 暂停菜单可关闭全部提示”）；标题/暂停画质推荐行；暂停 `btn-pause-tutorial`；`#journal-screen` 覆盖层与页签/网格/关闭。
- `src/style.css`：Phase 11 样式（tutorial-hint、quality-recommendation、journal/cross-region 卡片、720px 响应式、prefers-reduced-motion）。
- `package.json`：尚未添加 phase11 脚本别名、版本号仍 1.3.0（11-D 发布前统一更新）。

### 删除文件
- 无。

## 3. 测试结果

| 测试 | 结果 | 说明 |
| --- | --- | --- |
| `npx tsc --noEmit` | 通过 | 零报错 |
| `npx vitest run` | **35 文件 / 357 测试通过** | 含新 28 条与旧 329 条 |
| `npm run build` | 通过 | 89 modules；产物含 `main-CKnL2n2B.js` 等（随后重构再构建哈希会变） |
| `scripts/phase11-e2e.mjs` | **28 / 28 通过** | 设备推荐/覆盖、教程、见闻录、委托、刷新持久化、旧任务保留、无 console/page error |
| `scripts/phase10-e2e.mjs` | 两次：11/12、12/12 | 唯一不稳定为 320ms toast 时序竞争（11A-08），非新系统崩溃 |
| `scripts/integration-phase10d.mjs` | **7 / 7 通过** | 三域往返、天气、UI、画质、存档幂等 |
| 真实浏览器（Edge） | 见上 | 本机唯一可用浏览器；其他浏览器 `NOT_TESTED` |
| 线上验证 | 未到发布阶段 | 11-D 发布后执行 |

## 4. 性能数据

本阶段未单独做全量性能验收；11-D 报告给出最终数据。本轮 E2E 运行环境：Edge 无头 1280×720、RTX 5060 Laptop（ANGLE D3D11）、设备画像 high。`PHASE_11D_PERFORMANCE_REPORT.md` 给出 1080p 性能、见闻录界面、画质切换、300s 长跑与 KI-46 数据。

## 5. 存档与兼容性

- 当前存档版本：**v6（不变）**。
- 新增字段：`journal`、`crossRegion`、`tutorial`（均有默认值/清洗/旧档行为）。
- 旧存档测试：合成 v6 旧 JSON 无新键可读，教程全 seen 不重播，旧进度字段保持；损坏字段清洗后不丢旧进度；JSON/state 往返一致。
- 不重置、不覆盖用户已有进度；IndexedDB 槽位/格式未改。
- 详见 `PHASE_11C_SAVE_MIGRATION.md`。

## 6. GitHub 状态

- 分支：`feature/phase11-experience-and-retention`（待提交）。
- 本阶段提交：将在子阶段提交中记录哈希（提交后回填）。
- CI/Pages：尚未推送；发布流程在 11-D 统一执行（develop → main → CI → Pages → tag v1.4.0）。

## 7. 问题与风险

- 已解决：11A-01 指针锁定提示按钮不可点（Enter/X + 暂停开关）；11A-02 霜原到达不触发见闻录/委托（到达观察 + 委托上下文兼容）；11A-03 wetland 事件字段克隆缺失。
- 新增/保留：11A-04 霜原谜题入口说明可能偏弱（未改，待真人）；11A-05 首入加载帧时间拉长待 11-D 量化；11A-06 老档 landmark 补录边界；11A-07 委托入口发现性；11A-08 既有 toast 测试时序竞争。
- 风险：设备画像依赖 `WEBGL_debug_renderer_info` 与 `navigator.deviceMemory`，在 Firefox/Safari 可能缺失，已用安全默认 standard，无真实浏览器验证。
- 风险：`north-road-ledger` 成功交付未走浏览器 E2E，仅单测；后续可在 E2E 直接用调试接口完成观星台状态后点交付补强。

## 8. 验证等级

- **A 报告声称**：本报告描述的实现内容。
- **B 代码/文档审计确认**：文件级实现与 `GAME_DESIGN_DOCUMENT.md` 方向一致；存档结构审计。
- **C 自动化测试确认**：357 单测 + 28 项 E2E 断言 + phase10/integration 脚本。
- **D 真实浏览器运行确认**：Edge（无头/有头）实际构建运行、截图、刷新持久化；仅本机。
- **E 真人体验确认**：**无**。KI-42 仍为 `WAITING_FOR_USER_PLAYTEST`。

## 9. 下一阶段建议

按既定顺序推进 **11-D：性能问题专项治理、整合验收与 v1.4.0 发布**。重点：完成 KI-46 首入湿地停顿取证（不无证据重构）、统一口径重测首屏 KI-44、300s 长跑与区域往返复核 KI-41、全量回归与存档兼容、合并 CI/Pages、线上探针、发布 v1.4.0。Phase 12 仅在本阶段最终报告中提出建议，等待用户批准后再启动。