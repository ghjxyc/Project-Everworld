# Phase 04 全面验收与 v0.7.0 发布报告 — 沉星渡湿地与内容纵深

- 日期：2026-12-29（Asia/Shanghai）
- 版本：**v0.7.0**（`package.json` / `package-lock.json`）｜ 存档：`SAVE_VERSION = 6`（不升 v7）｜ 快照：`phase04c-wetland`
- 范围：Phase 04 三个子阶段 04-A（沉星渡湿地）、04-B（湿地循环与成长）、04-C（故事与日常）的全面验收与 v0.7.0 发布汇总
- 结论：**Phase 04（04-A/04-B/04-C）功能完整闭环，本地验证、远程 CI、GitHub Pages 部署与线上探针全部通过；v0.7.0 可发布**。未提前进入 Phase 05，未改既有设计方向、04-B 数值、渡灯坠唯一性/强化继承或主线任务状态机；未降低验收标准。

## 1. 子阶段交付回顾

### 1.1 Phase 04-A — 沉星渡湿地区域（已归档）

- 地形/浅滩/水面：`WETLAND_BOUNDS/SPOTS/DECKS`、6 条湿地路径、湿地高度场与浅滩/深水坑、独立湿地水面 `sunken-wetland-water`、地形 176×216（184×226 段）。
- 环境：`createWetlandStructures` 合批 9 网格（入口石阶/矮墙/半塌牌坊、古渡口石铺/栈桥/断板/沉船/石碑/旧灯柱/半截航簿、芦苇栈道、沉星营地棚屋/火塘/箱桶/晾架/残旗杆、落星台空心残塔/铭牌/讲台/落石、西侧木桩）与碰撞；`wetland-reeds` 680 簇 + `wetland-sedge` 3600 簇。
- 第四信标 `wetland`（落星台信标，独立于星门）与三座星门信标语义拆分（`GATE_BEACON_IDS = grove/pool/ridge`，HUD 仍 0/3）。
- 3 个采集节点（芦苇星辉草、两处沉星砂）与材料 `sunken-sand`。
- 统一水深/碰撞/涉水速度/禁冲刺（0.35 m）/深水阻挡（0.88 m）/舆图水深着色（复用 `waterDepthAt` 与 `MAX_WADE_DEPTH`），联合可行走区域与坐标夹取；扩展舆图（中心 (0,26)、半径 122、4 新地标、目标方向小箭头）。
- 存档 v6 基础切片与 `sanitizeWetland`，v1–v6 迁移链，旧档 `gateCompleted` 不降级。

### 1.2 Phase 04-B — 沉星渡湿地循环与成长（已归档）

- 湿地敌人：`mire-marauder`（54 HP/12 攻/5 防/近战，首杀 25/重复 8）与 `sentinel-captain`（150 HP/15 攻/8 防/远程，首杀 60/重复 12，120 s 独立重生）；6 新布点；`wetland-camp` 三敌组清场 +60；旧营 3 敌不变；视觉复用资源 + >55 m 视觉剔除。
- 确定性掉落与两箱：`chest:wetland-camp`（清场后：矿石×2/沉霜木×2/沉星砂×1/药剂×1）与 `chest:captain-cache`（击败队长：渡灯坠×1（已持有跳过）/沉星砂×2/灯油×1）；整包原子校验；每日沉星砂（游荡者前 2 次/队长每日首胜）按 `worldTime.day` 重置；旧箱开启动画与静态合批。
- 每日战斗 XP：首次击败一次性不计每日 48（+25/+60）；重复共用每日 48（游荡者 8/队长 12/旧敌 8）；按 `worldTime.day` 重置；同日/跨日/刷新/读档防重；`beacon:wetland` 保留一次性 +50 不入新表（用户正式决定）。
- 工坊强化 0–3：「制作/强化」双页签；+1/+2/+3 消耗 1/2/3 星铁矿石+沉星砂（+3 另灯油×1），620/820/1100 ms；`equipmentUpgrades[type:<itemId>]` 稳定类型键；`getEquipmentModifiers → deriveAttributes` 单一属性链路；原子扣料。
- 唯一护符渡灯坠：未强化 防+1/体力+14/移速+0.08；+3 总计 防+4/生命+4/体力+20/移速+0.08；背包/装备槽/制作/灯匣/存档清洗五路径唯一；生活 Lv.10 配方重制继承原强化等级，不依赖实例 ID。
- 9 条熟练度里程碑：保留 `proficiency.ts` 既有逐级加成并叠加（探索 Lv4 体力+6、Lv7 涉水×0.90 + 话题、Lv10 移速+0.10；战斗 Lv4 攻+1、Lv7 暴击+2%、Lv10 防+2；生活 Lv4 防+1、Lv7 生命+10 + 话题、Lv10 采集总 ×0.7708 + 渡灯坠配方）。

### 1.3 Phase 04-C — 沉星渡湿地故事与日常（本阶段）

详见 `PHASE_04C_REPORT.md`。要点：统一最近目标 E 交互（`interactables.ts`，唯一目标、0.05 m 并列 priority→id、HUD/实际一致）；5 处环境叙事（`lore:<id>` +15 探索、暖纸色 lore 面板、不直揭真相）；3 处湿地地标（+25 探索）；岑岚/闻砚/云朔状态问候与分支话题（`npcChoices`，不锁任何玩法选项）+ Lv.7 话题各 +20 对应熟练度；2 条日常委托（渡口换灯真实扣灯油×1 添灯→药剂×1+生活 +25；浅滩取样真实扣沉星砂×1+星辉草×3→灯油×1+生活 +25；缺料拒绝、原子完成、同日防重、跨日清空熄灯）；舆图目标优先日常、否则最近未激活星门信标；存档 v6 增量 `daily`/`npcChoices`/`wetland.loreRead`（不升 v7）；`wetlandLamp.ts` Sprite 光点不新增实时点光源；版本升 `0.7.0`。

## 2. 04-A / 04-B / 04-C 衔接验收

| 验收项 | 结论 | 证据 |
| --- | --- | --- |
| 区域探索闭环 | 通过：旧区南坡入口石阶→湿地通道→浅滩/栈道→沉星营地→落星台残塔（观测塔）→古渡口/旧灯柱；地形/碰撞/统一水深在 04-A 建立，04-B 在其上布敌/箱/采集，04-C 在其上布叙事/地标/日常 | `tests/wetland.test.ts`；`phase04c-e2e`（传送锚点与真实移动/交互）；`phase04c-regression`（旧区全量） |
| 第四信标与主线 | 通过：`beacon:wetland` 独立于三座星门信标，保留一次性 +50 探索 XP 不入新里程碑表；HUD 主线仍 0/3；旧档 `gateCompleted` 不降级 | `proficiency.ts`、`progression.ts`；单测；E2E；线上探针 HUD 0/3 |
| 交互统一 | 通过：04-A 旧灯柱、04-B 两箱/采集/工坊/NPC、04-C lore/灯柱添灯全部接入同一解析；相邻不误交互 | `interactables.ts`；单测 20 项含解析；E2E 64 项 |
| 日常与战斗/采集/工坊 | 通过：日常消耗灯油（既有工坊配方产物）与沉星砂×1+星辉草×3（湿地采集/敌人掉落/箱子），奖励基础药剂/灯油为既有物品；未改既有物品属性与配方 | `wetlandStory.ts`、`items.ts`；单测 + E2E |
| NPC 分支与主线状态机 | 通过：分支仅增加话题/问候语，所有原有选项保留；三 NPC 主线委托（驿火重燃/高地驱扰/夜巡星岚）流程未改 | `dialogues.ts`、`quests.ts`；`phase04c-regression` 173/173 与 E2E 注入完成主线场景 |
| 舆图 | 通过：04-A 外圈箭头只指星门；04-C 优先追踪日常、回退最近未激活星门；湿地地标/水深着色保持 | `resolveMinimapObjective`；单测；E2E 与线上探针 `gate-beacon:ridge` |
| 性能 | 通过：04-A 870,598 tris → 04-B 优化后 673,486 → 04-C 保持；湿地战斗 04-B 754/736,288 → 04-C 776/737,892，均低于 933/878,000 | §5；`phase04a/b/c-perf-after.json` |
| 版本/文档 | 通过：0.7.0、快照 `phase04c-wetland`、GDD 版本适用说明 §14、SAVE_SYSTEM、PERFORMANCE §0、README、CHANGELOG、TEST_REPORT、KNOWN_ISSUES、PROJECT_STATUS、TASK_BOARD、阶段报告 | 本仓库文档 |

## 3. 存档兼容性（v1–v6 矩阵）

| 来源存档 | 读取/迁移结果 | 证据 |
| --- | --- | --- |
| v1 / v2 / v3 / v4 | 经单一迁移链连续补齐至 v6，保留位置/进度/背包/时间/任务/熟练度等既有字段；损坏存档安全回退新开局 | `tests/save.test.ts` 24 项；`phase04c-regression` 173/173（v1/v2 注入迁移与损坏拒绝） |
| v5（含已完成星门） | 迁移 v6；三信标 + `gateCompleted:true` 保留；熟练度保留；新字段取默认 | `tests/phase04c.test.ts`；E2E `v5-migrated` 截图；`phase04b` 历史 |
| 04-A v6（无 `equipmentUpgrades`/04-C 字段） | 读取默认 `{}`/默认 `daily`/`{}`/`[]`；湿地基础与进度保留 | `tests/phase04b.test.ts`、`tests/save.test.ts`、`tests/phase04c.test.ts` |
| 04-B v6（无 `daily`/`npcChoices`/`loreRead`） | 读取默认值；`equipmentUpgrades`/`wetland.*` 保留；三信标与 `gateCompleted` 保留 | E2E `phase04c-e2e-legacy-v6-migrated.png` 与断言 |
| 04-C v6（当前） | raw `version: 6`；`daily`/`npcChoices`/`wetland.loreRead` 白名单清洗、上限与原型键防护；刷新/跨日/退出恢复 | 单测 + E2E 刷新与跨日 |
| 篡改/未知字段 | 未知键丢弃、非法类型回退、列表限长去重、原型键剔除 | `tests/phase04c.test.ts`、`tests/save.test.ts` |
| 渡灯坠唯一与强化继承 | 五路径唯一与 `type:ferry-charm` 账本不变；存档清洗去重 | `tests/phase04b.test.ts`；04-B 历史 E2E/回归保持通过 |

## 4. 一次性奖励与幂等核对

| 事件/来源 | 奖励 | 是否计入每日桶 | 重置/幂等 | 证据 |
| --- | --- | --- | --- | --- |
| `beacon:wetland` | 探索 +50（一次性） | 否 | 永久一次，不入新里程碑表 | 单测锁定 + 04-B/04-C E2E |
| 三座主线信标/星门 | 既有规则（+50/地标等） | 按既有 | 永久一次 | 单测 + 回归 |
| 探索 Lv.4/7/10、战斗 Lv.4/7/10、生活 Lv.4/7/10 共 9 条里程碑 | 属性/倍率/解锁 | 否 | 里程碑一次性 | `tests/phase04b.test.ts`、`tests/proficiency.test.ts` |
| 首次击杀 `mire-marauder` / `sentinel-captain` / 湿地营清场 | 战斗 +25 / +60 / +60 | **否**（不计每日 48） | 永久一次 | 04-B 单测/E2E；04-C 回归 |
| 重复击杀（湿地/旧敌） | 战斗 +8 / +12 | 是，共用每日 48 | 按 `worldTime.day` 重置；同日/跨日/刷新/读档防重 | 04-B 单测/E2E；04-C 回归 |
| 5 处环境叙事 `lore:<id>` | 对应探索 +15 | 否（直发） | 首次由 `wetland.loreRead` + `claimedEvents` 双账本；重读/刷新/读档/跨日不重发 | `tests/phase04c.test.ts`；E2E |
| 3 处湿地地标 `landmark:wetland/ancient-ferry/lost-tower` | 探索 +25 | 否（直发） | 首次由 `claimedEvents`；重访/刷新/读档/跨日不重发（新开局 `landmark:square` 既有行为见 KI-34） | 单测；E2E |
| NPC Lv.7 话题 `npc:keeper:ferry-lore` / `npc:artisan:sand-lore` / `npc:ranger:captain-lore` | 对应熟练度 +20 | 否（直发） | 首次 `claimedEvents`；领取后选项隐藏；重复对话/刷新/读档/跨日不重发 | 单测；E2E |
| 日常「渡口换灯」交付 | 基础恢复药剂×1 + 生活 +25 | 否（直发，不占每日 60 生活桶） | 原子发放与 `daily.completed.ferryLamp`；同日无选项；跨日重置 | 单测；E2E |
| 日常「浅滩取样」交付 | 灯油×1 + 生活 +25 | 否（直发） | 原子发放与 `daily.completed.shallowSample`；同日无选项；跨日重置 | 单测；E2E |
| 每日沉星砂（04-B） | 沉星砂×1 | 不适用（次数上限） | 按 `worldTime.day` 重置；满包不推进计数 | 04-B 单测；04-C 回归 |

- 结论：所有一次性奖励均有稳定事件 ID 与持久化账本，重复领取路径（重读、重复对话、刷新、读档、跨日）有单测/E2E 覆盖；日常委托缺料/部分料不扣料不完成，奖励与完成标记在同一事务内原子化。

## 5. 性能与内存（Phase 04 汇总）

环境：有头 GUI Edge 159.0.4402.78 / 1920×1080 / dpr 1 / RTX 5060 Laptop（ANGLE D3D11）；单硬件，不外推。

| 指标 | 04-A | 04-B | 04-C（v0.7.0） | 上限 / 说明 |
| --- | ---: | ---: | ---: | --- |
| idleOverview Draw Calls | 833 | 836 | **836** | ≤933（余量 97） |
| idleOverview Triangles | 870,598 | 673,486 | **673,486** | ≤878,000（余量 204,514） |
| wetlandTraversal calls / tris | 216 / 338,266 | 282 / 299,134 | **282 / 299,134** | ≤933 / ≤878,000 |
| wetlandCombat calls / tris | 未单列 | 754 / 736,288 | **776 / 737,892** | ≤933 / ≤878,000（余量 157 / 140,108） |
| lorePanel calls / tris | — | — | 637 / 726,028 | 04-C 新增阶段 |
| longRun calls / tris | 62 s: 399 / 489,328 | 185 s: 794 / 741,404 | 185 s: **799 / 741,934** | fps 237.6 |
| Heap 长跑前后半均值 | 62 s: +5.64 MB | 185 s: −1.10 MB | 185 s: **+0.57 MB**（40.17→40.74） | 初始 35.10→结束 36.02，范围 26.74–53.04，49 次回落（最大 18.40） |
| `sceneLoadMs` / `wallTimeToPlayingMs` | 2296.8 / 5076 | 2445.8 / 6403 | 2366.8 / 3192 | 单次，未 A/B 归因（KI-30） |
| `gpuFrameMs` / `gpuMemoryMb` | null | null | null | 接口不可得，不估算 |

- 结论：04-A 的三角面上限经 04-B 植被/敌人/NPC 优化回到预算内；04-C 未新增敌人/高模/实时点光源，idle 与 traversal 与 04-B 完全持平，湿地战斗增量 +22 calls / +1,604 tris 仍在预算内（余量 157 / 140,108）。04-C 未超限，未为达标降低玩法或验收标准。
- 内存：04-C 185 s 长跑呈现与 04-B 相同的 GC 锯齿，末值接近初始、无持续单调抬升；后半均值略高于前半（+0.57 MB）、最后 30 s 均值高于初始（+6.22 MB），未做对象级 DevTools 快照，**不宣称无内存泄漏**（KI-27）；未观察到异常跨越式增长。
- 未测：低端 GPU/核显、Firefox/Safari、移动端、真实 GPU 帧时间/显存、线上 Pages 性能、真人完整试玩。

## 6. 测试与质量门总览（v0.7.0）

| 门禁 | 结果 | 证据 |
| --- | --- | --- |
| ESLint / TypeScript | 0 错误 0 警告 / 0 | `npm run ci`（最终代码） |
| Vitest | **21 文件 / 244 项通过**（04-A 19/205 → 04-B 20/224 → 04-C 21/244） | 本地最终 `npm run ci` |
| Vite build | 成功，v0.7.0；vendor 594.90 kB / gz 144.84 + app 334.13 / gz 112.58 + CSS 35.82 / gz 8.55（Node zlib） | 本地最终构建 |
| Phase 04-C E2E | 无头 Edge 1600×900 **64/64**，`consoleErrors=[]` | `docs/evidence/phase04c-e2e.json` + 8 截图 |
| 全量回归 | 无头 Edge 1440×900 **173/173**，`consoleErrors=[]` | `docs/evidence/phase04c-regression.json` + 43 截图 |
| 有头性能 | 11 阶段 + 185 s，`passed=true` / `budgetPassed=true` | `docs/evidence/phase04c-perf-after.json` + 11 截图 |
| 历史证据完整性 | `phase02/03a/03b/03c/03d/04a/04b-*` 未覆盖、未删除；04-C 新证据 `phase04c-*` | `git status`/回归脚本核对 |
| 代码审查 | 自审 diff、`git diff --cached --check` 退出 0、密钥模式扫描无命中 | 本阶段提交记录 |

## 7. 远程 CI、GitHub Pages 与部署结果

- 仓库：`ghjxyc/Project-Everworld`（Public）；Pages：`https://ghjxyc.github.io/Project-Everworld/`。
- Phase 04-C 实现合并（`031f7d2` → develop / main）：
  - develop 合并 `4972bcd` → **CI #39**（run `52538511734`）**success**（14:12:21Z→14:13:22Z）。
  - main 合并 `5a1aa1d` → **CI #40**（run `52538532918`）**success**（14:12:28Z→14:13:31Z）；**Deploy to GitHub Pages #8**（run `52538533006`）**success**（14:12:28Z→14:14:24Z）。
- 线上探针（部署后，无头 Edge 1440×900，startedAt 14:15:04Z）：`npm run pages:probe` → **`passed=true`**；18 项全 true：http 200、`consoleErrors=[]`、`failedRequests=[]`、标题与进入 playing 均 `phase04c-wetland` / schema 6、HUD「唤醒星辉信标（0 / 3）」、湿地切片存在、9 敌 5 组、`equipmentUpgrades={}`、`dailyDrops` 默认、`daily` 默认、`npcChoices={}`、`loreEntries` 5 条、`loreRead=[]`、灯柱未亮、`minimapObjective.source='gate-beacon'` 目标 `ridge`；证据 `docs/evidence/phase04c-pages-live.json` + 2 张截图 `phase04c-pages-live-title.png` / `phase04c-pages-live-playing.png`。
- 文档收尾提交随后推送到 develop/main，将触发一次文档专用 CI 与 Pages 重部署（源码未变，线上仍为 v0.7.0 同一构建）；最终提交 SHA 与 run 编号在最终回复中报告。
- Phase 04 历史归档：04-A feature `caa06de` → develop `14b35a4`（CI #31）→ main `91f900a`（CI #32；Deploy Pages #4）；04-B feature `454fb45` → develop `a8858b8`（CI #35）→ main `a896f53`（CI #36；Deploy Pages #6）→ 收尾 `ddd830d`；04-0 首次 Pages 部署与探针见 `PHASE_04A_REPORT.md` / `CHANGELOG.md`。

## 8. 遗留问题与风险

| 编号 | 问题 | 严重度 | 状态/建议 |
| --- | --- | --- | --- |
| KI-27 | 185 s Heap 后半较前半 +0.57 MB，未做对象级归因 | 低（观察项） | 继续保留长跑采样；需要结论时用 DevTools Heap Snapshot / Allocation Timeline 对象级对比；不宣称无泄漏 |
| KI-32 | 敌人 >55 m / NPC >58 m 视觉硬剔除、芦苇无阴影，未真人观感评估 | 低 | 后续试玩确认是否改分级 LOD/淡出并复测预算 |
| KI-33 | 实时战斗中 `E` 受 `playerCombat.phase === 'idle'` 门控（04-C 实测） | 低 | 既有战斗门控；Phase 05 可评估叙事阅读/开箱与战斗状态解耦 |
| KI-34 | 新开局出生点自动触发 `landmark:square` +25（既有行为） | 低 | 保留；测试按增量口径 |
| KI-35 | lore 面板复用对话 DOM 语义选择器；观测塔两处坐标校准 | 低 | 后续重构对话 UI 需保留 `panelKind/loreId/.is-lore` 等选择器 |
| KI-30 | 首屏 `sceneLoadMs 2366.8 ms` / `wallTimeToPlayingMs 3192 ms` 未分段归因 | 低 | 后续可缓存/延迟舆图烘焙并 A/B |
| KI-31 | 历史 04-A 回归含旧假设（3 敌/6 配方），不再作门禁 | 低（历史脚本） | 当前门禁为 04-C 脚本；历史脚本与证据保留不删 |
| KI-05 / KI-11 | 仅 Edge + RTX 5060 Laptop 单硬件；GPU 帧时间/显存 null；无真人完整试玩 | 中 | 后续扩浏览器/设备矩阵与人工试玩，考虑离线 GPU 工具 |
| KI-06 | 程序化美术样板、WebAudio 合成音效，未接 GLB/外部高品质资产 | 中 | `assetPipeline.ts` 就绪，按既有 P1–P4 研究推进并保留程序化回退 |
| — | 版本存档 v6 不升 v7 | 决策 | 与用户决定一致；`daily`/`npcChoices`/`loreRead` 为增量清洗字段 |

## 9. 下一阶段发展建议（等待用户确认，不提前实施）

按用户偏好“可直接落地、细节充分、不扩大范围”，建议 Phase 05 先做**内容与体验纵深**而非横向扩系统，候选方向按优先级：

1. **建议 A（推荐）— 湿地之后的新区域/季节与天气切片 + 世界事件**：在既有 3D/ECS/存档/任务框架上扩一个可探索子区域或天气/季节层（如雨雾对水面/能见度/涉水/敌人行为与采集的影响），并加入 1–2 个可重复世界事件；复用现有资产与合批策略，先设性能预算与数值表，不引入新底层框架。
2. **建议 B — 生活与装备纵深 II**：新增 2–3 张工坊配方/护符与采集链、装备词缀可见强化反馈、日常委托池扩展至 4–5 条并带轮换；沿用既定唯一性与幂等规则，重点补数值平衡与防重复测试。
3. **建议 C — 战斗与敌人行为扩展**：新增 2–3 种敌人变体/精英 AI（优先复用骨骼/几何/材质）、首领阶段与掉落表；必须同时提交 Draw Calls/Triangles 预算评估、≥180 s Heap 长跑与窗口稳定性验证。
4. **建议 D — 叙事与 NPC 深化**：主线第二章/新 NPC 支线、对话状态机扩展与地方志收集册；保持“不锁玩法内容、不直揭真相、主线状态机不变”的既有约束，并同步存档增量清洗。
5. **横向质量项（可与任选方向并行）**：补 DevTools Heap 对象级归因；将 KI-33 战斗交互门控做成可配置并复测 E2E；引入低成本分级 LOD；评估 1–2 件原创 GLB 资产接入 `assetPipeline`（含性能回归）；跨浏览器/移动端冒烟矩阵。

- **推荐正式启动方式**：由用户选择 A/B/C/D 中一项或组合并确认 Phase 05 范围后，先写 `PHASE_05_OUTLINE.md`（性能预算、存档增量、验收标准、阶段拆分 05-A/05-B），按既有“方案先行提交 → feature 分支 → 单测/E2E/回归/有头性能与 ≥180 s Heap → 代码审查/CI → 合并 main → Pages 线上探针 → 阶段报告”流程执行；本轮到此停止，不提前开发 Phase 05。

## 10. 发布结论

- **v0.7.0 发布判定：PASS**。Phase 04 三子阶段功能、测试、性能、存档兼容、奖励幂等、文档、CI 与 GitHub Pages 部署均已核验；无阻断级遗留问题。遗留项均为已如实记录的观察/限制（KI-27/30/32/33/34/35、KI-05/11/06、KI-31 历史脚本）。
- 当前线上：`https://ghjxyc.github.io/Project-Everworld/`（`phase04c-wetland` / schema 6 / v0.7.0）。
- **等待用户审核本报告并确认 Phase 05 方向与范围后再进入下一阶段。**