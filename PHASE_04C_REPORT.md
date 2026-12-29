# Phase 04-C 阶段报告 — 沉星渡湿地故事与日常（v0.7.0）

- 日期：2026-12-29（Asia/Shanghai）
- 分支：`feature/phase04c-wetland-stories`（基于 develop/main `ddd830d`）
- 方案提交：`8844f3c`（`PHASE_04C_PLAN.md`，含七模块顺序、两项正式决定、五项补充约束；实施校准追加第五节）
- 实施 + 证据提交：`031f7d2`（`feat(phase04c): add wetland stories, dailies, NPC branches and v0.7.0 coverage`）
- 合并：develop `4972bcd`（`--no-ff`）、main `5a1aa1d`（`--no-ff`）；收尾文档提交见 §8
- 版本：`0.7.0`（`package.json` / `package-lock.json`）｜ 存档：`SAVE_VERSION = 6`（不升 v7）｜ 快照：`phase04c-wetland`

## 1. 范围与遵守的边界

本阶段严格只实现用户批准的 Phase 04-C 七模块与原定顺序：

1. 统一最近目标 E 交互（`interactables.ts`）；
2. 5 处环境叙事阅读（`lore:<id>` 一次性 +15 探索 XP、`wetland.loreRead`）；
3. 3 处湿地地标发现（`landmark:<id>` 一次性 +25 探索 XP）；
4. 岑岚/闻砚/云朔状态化问候、分支话题与 Lv.7 里程碑话题（各一次性 +20 对应熟练度）；
5. 2 条日常委托与跨日重置（渡口换灯 / 浅滩取样）；
6. 舆图目标箭头联动（优先追踪日常，无日常回退最近未激活星门信标）；
7. 存档 v6 增量 `daily`/`npcChoices`/`wetland.loreRead`（不升 v7）与全部验证、文档、CI/Pages 收尾。

**未做/未改**：未提前进入 Phase 05；未改 04-B 数值、渡灯坠唯一性/强化继承、主线任务流程/状态机；未新增敌人/装备强化/成长奖励；`beacon:wetland` 保留既有一次性 +50 探索 XP 不并入新里程碑事件表；未新增实时点光源（灯柱点亮使用 `wetlandLamp.ts` 的 128px CanvasTexture + Sprite 加色光点）。

## 2. 功能实现

### 2.1 统一最近目标 E 交互

- 新增 `src/game/interactables.ts`：`resolveInteractionTarget(candidates)` 按交互半径过滤 → 取最小距离 → 0.05 m 并列桶内按 `priority` 升序 → `id` 码点稳定序；候选空/无有效返回 null。
- 优先级：信标/星门 10；NPC/工坊/休憩 20；叙事物件/旧灯柱 30；宝箱 40；采集点 50。
- `app.ts` 将湿地所有可交互对象（5 lore、旧灯柱添灯位、湿地两箱、3 采集节点、3 NPC、工坊等）接入同一候选列表；`interaction` 快照与 HUD 提示文本来自同一个解析结果，实际 `E` 执行也以同一 id 分发。
- 约束落实：同一时刻只存在一个当前目标；距离相同/接近用稳定 priority+id；HUD 显示对象与实际 E 执行对象一致；E2E 验证叙事物件/灯柱/宝箱/采集点/NPC 相邻时不会误交互。

### 2.2 五处环境叙事

- 数据与事务位于 `src/game/wetlandStory.ts`：`WETLAND_LORE_ENTRIES` 5 条白名单：
  - `lore-ferry-stone` 古渡口石碑 `(-23.4, 86.6)` r1.5；
  - `lore-ferry-log` 半截航簿 `(-20, 87.5)` r1.55；
  - `lore-tower-plate` 落星台残塔铭牌 `(34.25, 104.25)` r1.42；
  - `lore-tower-page` 观测塔日志页 `(34.5, 112)` r1.42；
  - `lore-reed-post` 旧灯柱刻字 `(20.75, 95.55)` r1.7。
- 首次 `readWetlandLore` 写入 `wetland.loreRead` 并经 `proficiency.ts` 事件 `lore:<id>` 一次性 +15 探索 XP；重复阅读/刷新/读档/跨日均不重复；`sanitizeLoreRead` 去重、剔除未知/非字符串/原型键并限长。
- UI 复用对话 overlay：`panelKind='lore'`/`dataset.loreId`、`.is-lore` 暖纸色样式；标题 `#dialogue-speaker-name`、分类 `#dialogue-speaker-role`（`分类 · 沉星渡湿地`）、正文 `#dialogue-text`、提示 `#dialogue-hint-text`（`E / 空格 / 点击 合上`）、选项隐藏；按 `E`/空格/点击关闭。
- 文本保持地方志、航行日志、观测记录、民间刻字口吻；不直接揭示星门、镜界或世界观终极真相（单测含文本约束断言）。

### 2.3 三处湿地地标

- 在既有 `LANDMARKS` 体系新增：`wetland`（沉星渡湿地，2,90,r26）、`ancient-ferry`（古渡口，-22,86,r8）、`lost-tower`（落星台，34,108,r9）。
- 首次发现经既有 `landmark:<id>` 一次性 +25 探索 XP，与 04-A/B 地标共用 `claimedEvents` 幂等账本；重访/刷新/读档/跨日均不重复。
- 注：既有新开局出生点 `START_POSITION (0,35)` 位于旧 `landmark:square (0,30,r10)` 半径内，首次同步即写入 `landmark:square` 并 +25（既有行为，未改；E2E 按增量口径断言，见 KI-34）。

### 2.4 NPC 状态化问候与分支话题

- `dialogues.ts` 新增 `decorateWithPhase04C` 与可选对话上下文，`app.ts` 把 `npcChoices`/熟练度/已领事件传入：
  - 岑岚 `keeper:ferry` 选项 `guard`（先守好驿火）/ `visit`（我去看看旧渡）；`visit` 问候「石阶湿，踩稳。渡口红柱上那盏灯，早没人添油了。」
  - 闻砚 `artisan:material` 选项 `steady` / `enhance`（求快）；`enhance` 问候「沉星砂吃火，别贪快。急了，刃口会裂。」
  - 云朔 `ranger:lamp` 选项 `day` / `night`；`night` 问候「夜里浅滩反光，看不清深浅。提灯，别信水面。」
- 选择通过对话 action 写入 `npcChoices`（白名单清洗 `sanitizeNpcChoices`；非法值拒绝），再次交谈时分支问候前置在首行，但 `unshift` 只增加问候文本，不删除任何选项（主线/委托/强化/日常等仍可见），不锁定任务、奖励、装备、探索区域或其他可玩内容；既有主线任务流程与状态机未改。
- Lv.7 解锁对应话题：探索 Lv.7 → 岑岚「让我去看看落星台。」事件 `npc:keeper:ferry-lore`；生活 Lv.7 → 闻砚「沉星砂怎么磨」事件 `npc:artisan:sand-lore`；战斗 Lv.7 → 云朔「落星台那个队长」事件 `npc:ranger:captain-lore`；每个一次性 +20 对应熟练度（直发，不占每日桶），领取后选项隐藏，重复对话/刷新/读档/跨日不重复。

### 2.5 日常委托与跨日重置

状态机与原子事务在 `wetlandStory.ts`，由 `app.ts` 对接对话/灯柱/采集 NODES 与 `worldTime.day`：

| 委托 | 接取 | 完成条件与真实消耗 | 奖励 | 重置 |
| --- | --- | --- | --- | --- |
| 渡口换灯（岑岚） | `daily.accepted.ferryLamp=true`，`dailyStatus='accepted'`；需在渡口红柱灯柱 `E` 添灯 | 携带灯油×1 添灯：真实扣 1 灯油、`lit.ferryLamp=true`、`dailyStatus='ready'`；未接取或已亮时灯柱不成为目标；无灯油拒绝不扣；重复 `E` 不重复扣；回岑岚交付 | 基础恢复药剂×1 + 生活熟练度 +25（`DAILY_XP_REWARD=25`，直发不占每日桶）；`daily.completed.ferryLamp=true` | 完成标记与奖励原子发放；同日重复交付无选项、灯柱不再命中；跨日 `daily.day` 变化清空 accepted/lit/completed 并熄灭灯柱 |
| 浅滩取样（闻砚） | `daily.accepted.shallowSample=true`，`dailyStatus='ready'`（接取即可交付） | 交付真实消耗沉星砂×1 + 星辉草×3；缺料或部分材料（如 1 砂 2 草）整笔失败不扣料不完成 | 灯油×1 + 生活熟练度 +25；`daily.completed.shallowSample=true` | 同上；跨日清空可重新接取 |

- 覆盖同日重复、刷新、退出、读档、跨日重置，防重复扣料与重复领奖（单测 + E2E）；`sanitizeDaily` 清洗非法结构/原型键并处理跨日字段。
- 灯柱表现：`wetlandLamp.ts` 128px CanvasTexture + Sprite 加色光点，点亮/熄灭与存档 `lit` 同步；不新增实时点光源；性能计入有头 `lorePanel`/长跑阶段。

### 2.6 舆图目标箭头

- `resolveMinimapObjective(state)`：优先当前追踪的日常委托目标（渡口换灯未添灯→灯柱；待交付→岑岚；浅滩取样→闻砚），无日常时回退最近未激活星门信标（只按三座星门信标），两者皆无返回 `source='none'`、坐标 null。
- 快照 `minimapObjective`、HUD/舆图外圈箭头与 E2E 断言一致；主线星门目标语义未被第四信标污染。

### 2.7 存档 v6 增量与兼容

- 保持 `SAVE_VERSION = 6`（raw IndexedDB 存档 `version: 6`），不升 v7。
- 新增并持久化：`daily`（`{ day, accepted:{ferryLamp,shallowSample}, lit:{ferryLamp}, completed:{ferryLamp,shallowSample} }`）、`npcChoices`（白名单键值）、`wetland.loreRead`（白名单去重）；加载/重置/刷新/0.2 s 周期与事务后同步。
- 04-A v6（缺 04-B/04-C 字段）与 04-B v6（缺 `daily`/`npcChoices`/`loreRead`）读取为默认值；v1–v5 迁移链保持，旧档已完成星门 `gateCompleted:true` 不降级，第四信标独立。E2E 实测 04-B v6 与 v5 完成星门旧档迁移到 v6 且保留信标/星门/熟练度/默认新字段。

## 3. 实施方案之外的校准与修复（如实记录）

1. **lore 坐标可达性**：原观测塔铭牌 `(34.25,106.38)` / 日志页 `(34.5,108.55)` 位于塔基碰撞体内部，`teleportToLore` 被推到 `(34.73,104.08)`，且塔前宝箱更近导致 E 无效；调整为铭牌 `(34.25,104.25)`、日志页 `(34.5,112)`（半径 1.42 不变），`app.ts` QA 锚点相应调整为 `(34.25,103.2)` / `(34.5,113.0)`；石碑/半截航簿/旧灯柱 QA 锚点亦校准（见 `PHASE_04C_PLAN.md` 第五节）。
2. **E2E 脚本 lint**：最终 `npm run ci` 暴露 `scripts/browser-phase04c-e2e.mjs` 8 处 lint（`preserve-caught-error` 缺 `cause`、浏览器上下文 `document` 未声明）；改为 `{ cause: error }` 与 `globalThis.document`，不改断言语义；修正后 CI 退出 0 并复跑 E2E 64/64。
3. **新脚本/证据 EOF 空行**：`git diff --cached --check` 发现 `scripts/browser-phase04c-regression.mjs` 末尾多余空行并修正（不改变脚本行为，未重跑回归，因其结果对应的应用代码未变）。
4. **长跑时长**：计划写 190 s，脚本实际使用 `LONG_RUN_MS = 185_000`（≥180 s 满足用户要求），已在计划第五节记录。
5. **测试口径**：新开局 `landmark:square` 自动触发（KI-34）；`teleport(0,74)` 后 `landmark:wetland` 由 0.2 s 周期 `syncLandmarks` 异步触发，E2E 用条件等待；`teleportToLore` 打开前 `setPlayerHp(120)` 并重试 E 以规避战斗非 idle 门控（KI-33）；对话分支话题有 2 行，点击话题后需推进到末行选项可见（E2E 显式处理）。

## 4. 测试证据

- **环境**：Windows 11；PowerShell 7.6.4；Node v22.23.2；npm 10.9.8；Microsoft Edge 159.0.4402.78；ANGLE D3D11 / NVIDIA GeForce RTX 5060 Laptop GPU；i9-13900HX / 15.7 GB RAM；工作目录 `E:\开放世界`。
- **本地门禁（最终代码）**：
  - `npm run ci`：ESLint 0 错 0 警；`tsc --noEmit` 0；Vitest **21 文件 / 244 项**通过（新增 `tests/phase04c.test.ts` 20 项）；Vite build 成功（v0.7.0，vendor 594.90 kB/gz 144.84 + app 334.13/gz 112.58 + CSS 35.82/gz 8.55，Node zlib）。
  - `npm run smoke`（`scripts/browser-phase04c-e2e.mjs`，无头 Edge 1600×900，14:09:28Z→14:10:45Z）：**64/64**，`consoleErrors=[]`；证据 `docs/evidence/phase04c-e2e.json` + 8 张截图（`lore-ferry-stone` / `lore-tower-page` / `ferry-lamp-lit` / `ferry-turnin` / `daily-complete-greeting` / `cross-day-lamp-dark` / `legacy-v6-migrated` / `v5-migrated`）。
  - `npm run regression`（`scripts/browser-phase04c-regression.mjs`，无头 Edge 1440×900，startedAt 14:00:41Z）：**173/173**，`consoleErrors=[]`；`docs/evidence/phase04c-regression.json` + 43 张 `phase04c-reg-*.png`。旧 `phase02/03a/03b/03c/03d/04a/04b-*` 脚本与证据未改。
  - `node scripts/pages-phase04c-live-probe.mjs`：见 §8。
- **代码审查/静态检查**：自审 diff 确认无新增 `any`/TODO/FIXME/console.log；未改 04-B 数值/渡灯坠唯一与强化继承/主线任务状态机；未新增实时点光源；`git diff --cached --check` 退出 0；密钥模式扫描无命中；旧证据只读未改。
- 详细覆盖矩阵见 `TEST_REPORT.md` Phase 04-C 节。

## 5. 性能与内存

- **环境**：有头 GUI Edge 159.0.4402.78 / 1920×1080 / dpr 1 / RTX 5060 Laptop ANGLE D3D11；`scripts/perf-phase04c.mjs after`；`startedAt` 14:03:36Z、`timestamp` 14:08:06Z；`passed=true` / `budgetPassed=true` / `consoleErrors=[]`；`gpuFrameMs=null`、`gpuMemoryMb=null`（接口不可得，不估算）；`sceneLoadMs=2366.8`、`wallTimeToPlayingMs=3192`（单次）。
- **预算验收（上限 Draw Calls 933 / Triangles 878,000）**：

| 指标 | 04-B | 04-C | 变化 | 余量 |
| --- | ---: | ---: | ---: | ---: |
| idleOverview calls / tris | 836 / 673,486 | **836 / 673,486** | 0 / 0 | 97 / 204,514 |
| wetlandTraversal calls / tris | 282 / 299,134 | **282 / 299,134** | 0 / 0 | 651 / 578,866 |
| wetlandCombat calls / tris | 754 / 736,288 | **776 / 737,892** | +22 / +1,604 | 157 / 140,108 |
| lorePanel（新增） calls / tris | — | 637 / 726,028 | — | — |
| longRun（185 s） calls / tris | 794 / 741,404 | 799 / 741,934 | +5 / +530 | — |

- 其余阶段：exploration 394/381,006（236.3 fps）；combat 307/368,008（156.9 fps）；workbenchEnhance 760/668,334（198.7 fps）；lifeSimulation 454/380,566（222 fps）；dayNightCycle 413/384,648（231.1 fps）；npcDialogue 250/362,978（230.3 fps）；lorePanel 637/726,028（221.4 fps，avg 4.17 ms，p95 4.3）；longRun 799/741,934（237.6 fps，avg 4.17 ms，p95 4.3，43,953 帧样本）。
- **185 s Heap 长跑（90 个 2 s 样本）**：初始 **35.10 MB** → 结束 **36.02 MB**；范围 **26.74–53.04 MB**；前半均值 **40.17** → 后半 **40.74 MB（+0.57 MB）**；分窗 0–30 s 40.09、30–90 s 40.51、90–150 s 40.15、最后 30 s 41.21 MB（较初始 +6.22）；最后 30 s 战斗后均值 41.32 MB；阶段点 2.1 s 35.10 → 30.7 s 47.69 → 59.5 s 43.08 → 90.3 s 45.10 → 120.9 s 27.87 → 149.4 s 42.52 → 180.2 s 40.36 → 184.3 s 36.02 MB；共 **49 次** ≥0.25 MB 回落（累计 332.73 MB、最大单次 18.40 MB）。
- **判断**：锯齿形态与 04-B 一致，末值接近初始、未见持续单调抬升；但后半均值略高于前半、最后 30 s 均值高于初始，页面未暴露直接 GC 事件、未做 DevTools Heap Snapshot/Allocation Timeline 对象级对比，故**如实报告不宣称无内存泄漏**（KI-27 观察项）。未出现异常跨越式增长；若后续需要对象级归因需用 DevTools 补测。
- 证据：`docs/evidence/phase04c-perf-after.json` + 11 张 `phase04c-perf-after-*.png` + `phase04c-perf-after.log.txt`；`docs/PERFORMANCE.md` §0。

## 6. 存档兼容性

- 保存仍为 v6（raw `version: 6`）；04-C 只增加 `daily`/`npcChoices`/`wetland.loreRead` 增量并由 `sanitizeSaveGame` 白名单清洗。
- 实测（单测 + E2E）：新开局默认；04-B v6 缺三字段迁移为默认且保留三信标与 `gateCompleted:true`；v5 完成星门旧档迁移 v6 保留星门/熟练度；刷新恢复 `daily`/`npcChoices`/`loreRead`/灯柱点亮；跨日重置 `daily` 并熄灯但不清理 lore/地标账本；篡改/未知字段丢弃；损坏存档回退新开局（历史回归覆盖）。
- 既有 04-A/04-B 字段（`wetland.visited/campCleared/captainDefeated/openedChests/dailyDrops`、`equipmentUpgrades`）语义不变；渡灯坠唯一性/强化继承未改。

## 7. 遗留问题与未测指标

- KI-27：Heap 对象级归因未做；04-C 后半均值 +0.57 MB、最后 30 s 均值高于初始 +6.22 MB，不宣称无泄漏。
- KI-32：敌人 >55 m / NPC >58 m 视觉硬剔除与芦苇无阴影的观感未真人确认。
- KI-33：实时战斗中 `E` 受 `playerCombat.phase === 'idle'` 门控，落星台交战需离开战斗或再按 E（既有门控，本阶段未改）。
- KI-34：新开局出生点在 `landmark:square` 内自动触发 +25（既有），E2E 按增量断言。
- KI-35：lore 面板复用对话 DOM 语义选择器；观测塔两处坐标校准记录在 `PHASE_04C_PLAN.md` 第五节。
- KI-30 首屏加载未分段归因；KI-05/KI-11 仅 Edge + RTX 5060 Laptop 单硬件、GPU 帧时间/显存 null、无真人完整试玩；KI-31 历史 04-A 回归脚本不再作门禁；KI-06 程序化美术/无外部资产。
- 未测：低端 GPU/核显/Firefox/Safari/移动端、DevTools 分配时间线、线上 Pages 性能（仅本机 1080p 有头性能结论）。

## 8. 远程 CI、GitHub Pages 与部署核验

- 远程：`origin https://github.com/ghjxyc/Project-Everworld.git`（git 操作经本地代理 `http://127.0.0.1:10808`）。
- feature `031f7d2`（`031f7d2` 已推送，feature/phase04c-wetland-stories 跟踪 origin）。
- develop 合并 `4972bcd`（`4972bcd`）：**CI #39**（run `52538511734`）**success**（14:12:21Z→14:13:22Z，约 61 s）。
- main 合并 `5a1aa1d`（`5a1aa1d`）：**CI #40**（run `52538532918`）**success**（14:12:28Z→14:13:31Z，约 63 s）；**Deploy to GitHub Pages #8**（run `52538533006`）**success**（14:12:28Z→14:14:24Z，约 116 s）。
- 线上探针：`node scripts/pages-phase04c-live-probe.mjs`（无头 Edge 1440×900，URL `https://ghjxyc.github.io/Project-Everworld/`，startedAt 14:15:04Z）**`passed=true`**；http 200；18 项检查全 true：无控制台错误、无失败请求、标题/进入 playing 均 `phase04c-wetland` / schema 6、3 信标 HUD「唤醒星辉信标（0 / 3）」、湿地切片存在、9 敌 5 组、`equipmentUpgrades={}`、`dailyDrops` 默认、`daily` 默认、`npcChoices={}`、`loreEntries` 5 条、`loreRead=[]`、灯柱未亮、`minimapObjective.source='gate-beacon'` 且目标 `ridge`；证据 `docs/evidence/phase04c-pages-live.json` + 2 张截图 `phase04c-pages-live-title.png` / `phase04c-pages-live-playing.png`（旧 04-B/04-A 截图未覆盖）。
- 收尾文档提交（本报告/验收报告/状态文档）推送后将再触发一次 CI 与 Pages 部署；其最终 run 记录见 `PHASE_04_REPORT.md` §7/§8（待回填最终提交 SHA 与 run 号）。

## 9. 结论

Phase 04-C 七模块与五项补充约束全部落地并通过本地单测/ E2E / 回归 / 有头性能与 185 s Heap 长跑；存档 v6 增量兼容、奖励幂等、叙事质量约束与统一交互均有自动化证据；远程 CI、Deploy Pages 与线上探针通过。未降验收标准、未改设计方向。**Phase 04 三个子阶段功能闭环，可进入 Phase 04 全面验收与 v0.7.0 发布报告**（见 `PHASE_04_REPORT.md`）；等待用户确认后再进入 Phase 05。