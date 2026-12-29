# Project Status

- 更新时间：2026-12-29（Asia/Shanghai）
- 当前阶段：**Phase 04-B — 沉星渡湿地循环（Phase 04 第 2 子阶段）**
- 阶段状态：**VERIFIED（本地完整验证：224 单测 / E2E 39/39 / 回归 173/173 / 有头 1080p 性能达标 / 185 s Heap 长跑；已合并 develop/main，远程 CI #35/#36、Deploy Pages #6 成功，线上探针 `passed=true`；详见 `PHASE_04B_REPORT.md` §8）**
- 当前版本：`0.6.0` ｜ 存档：`SAVE_VERSION = 6` ｜ 快照版本：`phase04a-wetland`（Phase 04 全部完成后统一升 `0.7.0`）
- 可玩状态：**是**。`npm run dev` / `npm run preview` / GitHub Pages 可游玩旧区完整垂直切片 + 沉星渡湿地：04-A 地形/浅滩/水面/建筑/芦苇/古渡口/残塔/第四信标/采集/舆图/碰撞/存档 v6，以及 04-B 湿地敌人变体与 6 布点、营地清场与两只旧箱、每日战斗 XP 与每日沉星砂、工坊强化 0–3、唯一护符渡灯坠及重制继承强化、9 条熟练度里程碑、存档 v6 `equipmentUpgrades` 增量兼容；04-C（NPC 分支/日常委托/环境叙事交互）未实施。

## Phase 04-B 已完成并验证（本地）

| 项目 | 状态 | 证据 |
| --- | --- | --- |
| 实施方案与四项正式约束写入 `PHASE_04B_PLAN.md` 并先行提交 | `VERIFIED` | feature/phase04b-wetland-loops `bf104f6`（基于 develop `9c874bf`） |
| 模块 1 湿地敌人：`mire-marauder`（54 HP/12 攻/5 防/近战，首杀 25/重复 8）与 `sentinel-captain`（150 HP/15 攻/8 防/远程，首杀 60/重复 12，独立 120 s 重生）；6 新布点；`wetland-camp` 三敌组清场 +60；旧营 3 敌不变；视觉复用低增量 + >55 m 视觉剔除 | `VERIFIED` | `src/game/enemySystem.ts`；`tests/phase04b.test.ts`；E2E 实战击杀/重生；`PHASE_04B_PLAN.md` |
| 模块 2 确定性掉落与两箱：`chest:wetland-camp`（清场后可开：矿石×2/沉霜木×2/沉星砂×1/药剂×1）与 `chest:captain-cache`（队长后可开：渡灯坠×1（已持有跳过）/沉星砂×2/灯油×1）；整包原子校验；每日游荡者前 2 次/队长首胜各沉星砂×1，按 `worldTime.day` 重置 | `VERIFIED` | `src/game/wetlandDrops.ts`、`wetlandChests.ts`；单测；E2E 开箱/跨日/已持有 |
| 模块 3 工坊强化 0–3：「制作/强化」双页签；+1/+2/+3 消耗 1/2/3 星铁矿石+沉星砂（+3 另灯油×1），620/820/1100 ms；`equipmentUpgrades[type:<itemId>]`；`getEquipmentModifiers → deriveAttributes` 单一链路；原子扣料；UI 强化卡片与徽标 | `VERIFIED` | `items.ts`、`inventory.ts`、`app.ts`、`ui.ts`；单测；E2E +1/+3 与属性变化；性能 `workbenchEnhance` 阶段 |
| 模块 4 渡灯坠：唯一护符 `ferry-charm`（未强化 防+1/体力+14/移速+0.08；+3 总计 防+4/生命+4/体力+20/移速+0.08）；生活 Lv.10 解锁 `recipe-ferry-charm`（沉星砂×3/灯油×1/星铁矿石×2，780 ms）；背包/装备槽/制作/灯匣/存档清洗五路径唯一；丢失重制继承 `type:ferry-charm` 强化等级，不依赖实例 ID | `VERIFIED` | `items.ts`、`inventory.ts`、`wetlandDrops.ts`、`save.ts`；单测 5 路径与继承；E2E 丢失重制继承 +3、唯一拒绝不耗材 |
| 模块 5 熟练度里程碑：保留既有逐级加成，叠加 9 条（探索 Lv4 体力+6、Lv7 涉水×0.90+标记、Lv10 移速+0.10；战斗 Lv4 攻+1、Lv7 暴击+2%、Lv10 防+2；生活 Lv4 防+1、Lv7 生命+10+标记、Lv10 采集总 ×0.7708+渡灯坠配方）；首次一次性不计每日 48、重复共用每日 48 战斗上限、按 `worldTime.day` 重置；`beacon:wetland` 保留一次性 +50 不入新表 | `VERIFIED` | `proficiency.ts`、`player.ts`、`app.ts`；`tests/phase04b.test.ts`、`tests/proficiency.test.ts`；E2E 首杀/同日重复/跨日/刷新/读档 |
| 模块 6 存档 v6 增量与兼容：保持 `SAVE_VERSION=6`；新增 `equipmentUpgrades`（04-A v6 缺字段补 `{}`，未知键丢弃、等级夹取 0–3）；启用 `wetland` 04-B 字段；v1–v5 迁移链与星门完成旧档不降级；第四信标独立 | `VERIFIED` | `save.ts`、`state.ts`；单测 + E2E 04-A v6 无字段兼容、v5 完成星门旧档迁移与篡改清洗 |
| 单元测试 | `VERIFIED` | **20 文件 / 224 项**通过（新增 `tests/phase04b.test.ts` 19 项，更新 `tests/proficiency.test.ts` 旧 Lv10 期望） |
| 静态检查 / 类型 / 构建 | `VERIFIED` | ESLint 0 错误 0 警告；`tsc --noEmit` 0；Vite 构建成功（vendor 594.90 kB/gz 144.84 + 应用 309.41/gz 105.14 + CSS 35.45/gz 8.46，Node zlib） |
| Phase 04-B E2E（无头 Edge 1600×900） | `VERIFIED` | `scripts/browser-phase04b-e2e.mjs` **39/39**，`consoleErrors=[]`；`docs/evidence/phase04b-e2e.json` + 11 张 `phase04b-e2e-*.png`（startedAt 13:02:22Z UTC） |
| 全量回归（无头 Edge 1440×900） | `VERIFIED` | `scripts/browser-phase04b-regression.mjs` **173/173**，`consoleErrors=[]`；`docs/evidence/phase04b-regression.json` + 43 张 `phase04b-reg-*.png`；旧 `phase02/03a/03b/03c/03d/04a-*` 脚本与证据未改；旧 04-A 回归因 3 敌/6 配方旧假设不再作为门禁（KI-31） |
| 有头 1080p 性能采样（10 阶段 + 185 s 长跑） | `VERIFIED`（单硬件） | `scripts/perf-phase04b.mjs`；`budgetPassed=true`；idle **836 calls / 673,486 tris**、wetlandCombat **754 / 736,288**、wetlandTraversal 282 / 299,134（上限 933 / 878,000）；185 s Heap 90 样本前半 41.29→后半 40.19 MB（−1.10），45 次回落（最大 22.98 MB）；`gpuFrameMs/gpuMemoryMb=null`；`phase04b-perf-after.json` + 11 张截图（12:54:19Z→12:58:46Z UTC） |
| 首轮超限与优化（如实记录） | `VERIFIED` | 初版首轮湿地战斗约 1,042 calls / 955,442 tris 超限（首轮 JSON 被复跑覆盖未保留）；经敌人 >55 m 与 NPC >58 m 视觉剔除、草叶 4→3、野花低面数化、`wetland-reeds` 关闭投影后复测达标；未增加新敌模型复杂度、未改玩法方向 |
| 文档 | `VERIFIED`（本地；远程回填见 §8） | `PHASE_04B_PLAN.md`、`PHASE_04B_REPORT.md`、GDD §13/版本适用说明、README、CHANGELOG、`docs/SAVE_SYSTEM.md`、`docs/PERFORMANCE.md` §0、TEST_REPORT、KNOWN_ISSUES、PROJECT_STATUS、TASK_BOARD；`.github/workflows/pages.yml` 注释 224 单测 |
| 远程 CI / GitHub Pages | `VERIFIED` | feature `454fb45`；develop 合并 `a8858b8`（CI #35 run `52528749472` success 42 s）；main 合并 `a896f53`（CI #36 run `52528999939` success 52 s；Deploy Pages #6 run `52528999745` success 71 s）；线上探针 `docs/evidence/phase04b-pages-live.json` + 2 张截图 `passed=true`（`phase04a-wetland` / schema 6 / 9 敌 5 组 / `equipmentUpgrades={}` / `dailyDrops` 默认 / HUD 0/3 / 控制台 0 错） |

## 关键实测数据（Phase 04-B）

### 功能/回归（无头 Edge，仅验证功能链路，不作性能结论）

- E2E 39/39：新开局 9 敌；工坊强化 +1 攻 25→26；营地清场→开旧箱；队长首杀/独立 120 s 重生（E2E 用 QA 加速倒计时并条件等待）/同日重复仅 +12 XP 无砂；灯匣给渡灯坠×1+沉星砂×2+灯油×1；渡灯坠 +3 总消耗矿石6+沉星砂6+灯油1，装备属性防御 6→10、HP 124→128、体力 100→120、移速 4.38→4.46；丢弃后强化账本保留；生活 Lv9 配方锁定→Lv10 解锁重制继承 +3→唯一拒绝→装备；刷新恢复；跨日重置；04-A v6 无 `equipmentUpgrades` 与 v5 完成星门旧档迁移；`beacon:wetland` 一次性 +50 保持；控制台 0 错误。
- 回归 173/173：旧敌断言限定 `old-camp`、总敌数 9、配方卡 7；其余历史主线全部通过。
- 单元 224/224：`tests/phase04b.test.ts` 19 项覆盖 Lv1–Lv10 累计表与满级红线、强化、唯一性、继承、每日 XP/掉落、两箱、存档增量。

### 有头 Edge 159.0.4402.78、1920×1080、dpr 1、RTX 5060 Laptop（ANGLE D3D11）

| 指标 | 04-A 最终（对照） | 04-B 最终 | 上限 | 说明 |
| --- | ---: | ---: | ---: | --- |
| 默认视角 Draw Calls | 833 | **836** | ≤933 | 余量 97；敌人/NPC 剔除抵消新增内容 |
| 默认视角 Triangles | 870,598 | **673,486** | ≤878,000 | 余量 204,514；草叶/野花/芦苇优化 |
| 湿地遍历 Draw Calls / Triangles | 216 / 338,266 | **282 / 299,134** | ≤933 / ≤878,000 | 通过 |
| 湿地战斗 Draw Calls / Triangles | — | **754 / 736,288** | ≤933 / ≤878,000 | 通过；余量 179 / 141,712 |
| 工坊强化阶段 Draw Calls / Triangles | — | 760 / 668,334 | — | 通过（无单独上限） |
| 185 s 长跑 Draw Calls / Triangles | 62 s: 399 / 489,328 | 794 / 741,404 | — | 湿地战斗+昼夜；fps 234.2 |
| 185 s Heap 前后半均值 | 62 s: +5.64 MB | **−1.10 MB**（41.29→40.19） | — | 90 样本，45 次回落（最大 22.98）；30–90 s 短暂 +2.00 MB；不宣称无泄漏，KI-27 |
| `sceneLoadMs` / `wallTimeToPlayingMs` | 2296.8 / 5076 | 2445.8 / 6403 | — | 单次测量，未 A/B 归因（KI-30） |
| `gpuFrameMs` / `gpuMemoryMb` | `null` | `null` | — | 接口不可得，不估算 |

## GitHub 状态

- 账户：`ghjxyc`；仓库：`ghjxyc/Project-Everworld`（Public）；Pages：`https://ghjxyc.github.io/Project-Everworld/`
- Phase 04-A 归档：feature `caa06de` → develop `14b35a4`（CI #31 success）→ main `91f900a`（CI #32 success；Deploy Pages #4 success）；线上探针 `phase04a-pages-live.json` `passed=true`。
- feature 推送 `454fb45`（`454fb45d11772256b574ee425203c56216f09945`），`ls-remote` 一致。
- 合并 `feature/phase04b-wetland-loops` → `develop`：`--no-ff` 合并提交 `a8858b8`（`a8858b8c258877dd8563465a02fdfff4cd7ef946`）；**CI #35**（run `52528749472`）**success**（13:16:36Z→13:17:18Z）。
- 合并 `develop` → `main`：`--no-ff` 合并提交 `a896f53`（`a896f534c71e7c3c5cc8482148c9d40ec04ae2cc`）；**CI #36**（run `52528999939`）**success**（13:18:03Z→13:18:55Z）；**Deploy to GitHub Pages #6**（run `52528999745`）**success**（13:18:03Z→13:19:14Z）。
- GitHub Pages 线上探针（无头 Edge 1440×900，`scripts/pages-phase04b-live-probe.mjs`，startedAt 13:19:37Z）：http 200、页面与进入 playing 均 `phase04a-wetland` / schema 6、9 敌 5 组、`equipmentUpgrades={}`、`dailyDrops` 默认、HUD「唤醒星辉信标（0 / 3）」、`consoleErrors=[]`、`failedRequests=[]`、`passed=true`；证据 `phase04b-pages-live.json` + 2 张截图 `phase04b-pages-live-{title,playing}.png`（旧 `phase04-pages-live-*` 未覆盖）。
- 本机直连 github.com:443 超时，git push/ls-remote 与 REST API 经本地代理 `http://127.0.0.1:10808`；不使用强制推送。
- 敏感信息：新增代码/脚本/证据/文档不含 API Key、密码、令牌或个人凭证；提交前执行 `git diff --cached --check`（退出 0；CRLF 提示）与密钥模式扫描（clean）；`.env` 未提交。

## Phase 04-A 历史摘要（v0.6.0，存档 v6，已归档）

- 沉星渡湿地地形/浅滩/水面、联合可玩区域与统一水深、`createWetlandStructures` 静态合批 9 网格（入口石阶/牌坊、古渡口、栈道、沉星营地、落星台残塔、西侧木桩）、`wetland-reeds` 680 簇 + `wetland-sedge` 3600 簇、3 采集节点与沉星砂、扩展舆图、第四信标独立于星门、存档 v6 基础切片、v5 完成星门旧档不降级；19 文件 205 单测、E2E 26/26、回归 173/173、idle 833 / 870,598 tris。详见 `PHASE_04A_REPORT.md`。

## 已锁定的项目约束

- 五项正式设计：E/E/B/A/D（全面融合开场、全面融合核心、完整区域首发、键鼠优先 PC 浏览器、全面高品质）。
- Phase 04 大纲 v0.7.0-r1 五项修订：旧档 `gateCompleted` 不降级；保留既有熟练度逐级加成并叠加 04-B 9 条里程碑（Lv1–Lv10 累计表为基线）；渡灯坠全局唯一、丢失可经生活 Lv10 配方重制并继承强化；统一水深计算/碰撞/涉水速度/舆图；GDD 版本说明同步。
- Phase 04-B 两项正式决定：按六模块顺序不扩大范围、不提前 04-C；`beacon:wetland` 保留一次性 +50 探索 XP，不并入新里程碑事件表。
- Phase 04-B 四项正式约束：每日战斗 XP 首次一次性不计 48、重复共用 48、按 `worldTime.day` 重置并覆盖同日/跨日/刷新/读档；渡灯坠全局唯一、丢失可重制并继承强化、用稳定类型键不依赖实例 ID、五路径唯一检查；新敌复用资源、不突破 878,000 tris、idle 与湿地战斗 Draw Calls/Triangles 验收；Heap 长跑 ≥180 s 并如实记录回落/异常，不得直接宣称无泄漏。
- 阶段边界：04-B 未做 04-C 的 NPC 分支/日常委托/环境叙事交互/`daily`/`npcChoices`；04-C 不得提前开发。
- 证据只增不改：`phase02/03a/03b/03c/03d/04a-*` 未覆盖；04-B 新证据前缀 `phase04b-*`；不编造结果、不降低验收标准、不改设计方向。

## 技术债务（当前真实状态）

- **Heap 对象级归因**：04-B 185 s 前后半 −1.10 MB、无单调增长，但 30–90 s 窗口短暂 +2.00 MB；页面无直接 GC 事件，未做 DevTools Heap Snapshot（KI-27）。
- **LOD 观感**：敌人 >55 m / NPC >58 m 视觉硬剔除、芦苇不投影，未真人评估弹出/阴影差异（KI-32）。
- **GPU 帧时间/显存不可得**、**仅 Edge + RTX 5060 Laptop 单硬件**、**无人工完整试玩**（KI-05/KI-11）。
- **首屏加载**：`sceneLoadMs 2445.8 ms` / `wallTimeToPlayingMs 6403 ms` 单次，未分段/缓存（KI-30）。
- **历史旧脚本**：`regression:phase04a` 因 3 敌/6 配方旧假设不再作为门禁（KI-31）；当前门禁为 04-B 脚本。
- **程序化美术 / 无音频资产**：继续程序化几何与 WebAudio 合成（KI-06）；`assetPipeline.ts` 仍为预备架构。

## 下一步

- Phase 04-B 完成本地验证并合并/部署/线上探针核验后，向用户提交 `PHASE_04B_REPORT.md`（含测试证据、性能数据、存档兼容、遗留问题与 04-C 建议）。
- **等待用户审核并确认 Phase 04-C 方案**（存档增量 → 5 处环境叙事 → 湿地地标 → NPC 状态问候与分支 → 2 条日常委托 → 舆图箭头联动 → 验证与 0.7.0 收尾）后再进入；不提前开发。详见 `PHASE_04B_REPORT.md` §9。