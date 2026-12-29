# Known Issues

- 更新时间：2026-12-29（Asia/Shanghai）
- 适用版本：v0.7.0（Phase 04-C — 沉星渡湿地故事与日常；存档 v6；Phase 04 最后功能阶段已完成）
- 说明：Phase 04-C 在 04-A/04-B 基础上新增统一最近目标 E 交互、5 处环境叙事、3 处湿地地标、NPC 状态问候与分支话题及 Lv.7 话题、2 条日常委托与跨日重置、舆图目标箭头联动、存档 v6 增量 `daily`/`npcChoices`/`wetland.loreRead`；以下为当前真实状态。Phase 05 未启动。

## 已关闭

### ~~KI-24 — 派生体力上限未进入玩家控制器（已于 Phase 03-D 关闭）~~（已关闭 2026-12-29）

- 现象：D1/D2 提升 `maxStamina` 后面板显示 108/114，但 `player.ts` 固定 `STAMINA_MAX = 100` 且 `app.ts` 5 处 `player.stamina = 100`，休憩/重生/读档后体力被夹回 100，与派生属性不一致。
- 处理：`PlayerController.maxStamina` + `setMaxStamina(value, grantDelta)`；`syncEquipmentStats()` 同步上限；休憩/重生/读档回满改用 `player.maxStamina`；`tests/player.test.ts` 4 项 + E2E 实测 `player.stamina === 102`（探索 Lv.2 后）；提交 `f819517`。

### ~~KI-17 — 默认视角 Draw Calls 升高~~（已于 Phase 03-D 大幅缓解）

- 03-C 基线：默认视角 Draw Calls 1166（03-B 探针口径 1180）、阴影投射体 339、网格 551、几何体 543。
- 03-D：新增通用静态刚体合批 `renderBatch.ts` 并接入 structures / npcSystem / enemySystem / character（动态、透明、带子节点对象通过 `userData.noBake` 或规则排除），默认视角 Draw Calls **1166 → 811（−30.4%）**、阴影投射体 339 → 204（−39.8%）、网格 551 → 387、几何体 543 → 379、可见三角面保持 339,506 不变。证据：`docs/evidence/phase03d-perf-*.json`、`docs/PERFORMANCE.md`。
- 剩余：NPC 约 71 个网格、主角约 58 个网格因材质/阴影标志不同无法继续同桶合并；NPC 剩余 Draw Calls 未再压降（诚实记为部分关闭，后续若引入更少材质变体可再评估）。

### ~~KI-01 — 五个设计字母缺少原始释义~~（已关闭 2026-12-29）

- 用户确认：E/E/B/A/D；已写入 `GAME_DESIGN_DOCUMENT.md` 第 2 节并作为长期约束。

### ~~KI-02 — GitHub 远程仓库未创建~~（已关闭 2026-12-29）

- 已创建公开仓库 `ghjxyc/Project-Everworld`（id `1516072932`），配置 `main`/`develop` upstream；Actions 运行见 `TEST_REPORT.md` §7。

### ~~Phase 02 KI-05 子项“无帧时间 P95/内存曲线”~~（已于 Phase 03-A 关闭）

- 已实现 `PerformanceMonitor` 与有头 `npm run perf`：帧间隔/CPU/render 均值与 P95、draw calls、三角面、JS Heap 趋势与长时采样；结果见 `TEST_REPORT.md` §4。

### ~~KI-16 — 历史证据文件被新构建重跑更新~~（03-B 起关闭，证据只增不改）

- Phase 03-B/03-C 均保持旧证据未改动；03-C 回归脚本中误指向 `phase03b-*.png` 的 20 张截图已改为 `phase03c-reg-legacy-*.png` 并重跑验证，`git status` 对 `phase03b-*` 零修改。

### ~~KI-18 — 玩家攻击命中仍使用基础属性而非派生属性~~（已于 Phase 03-C 关闭）

- `app.ts` 的 `handlePlayerAttackHit` 已改用 `getDerivedAttributes()`；护符及未来攻击型装备/增益会真实参与 `enemySystem.applyPlayerHit` 命中公式。

### ~~KI-19 — 背包/工作台面板状态仍为并列布尔，尚无统一 overlay 栈~~（已于 Phase 03-C 关闭）

- 新增 `src/game/overlay.ts` 统一互斥栈（inventory/station/dialogue/questLog），`app.ts` 通过单一 `overlays` 实例处理 open/push/close/top/size 与顶层 Esc；`tests/overlay.test.ts` 5 项与 E2E 互斥验证通过。

### ~~KI-20 — 休息尚未推进世界时间~~（已于 Phase 03-C 关闭）

- 驿火休憩完成提交点已调用 `advanceWorldTimeByGameMinutes(state, 120)` 并刷新环境/NPC/任务；E2E 实测 17:30 休息后到 `第 1 日 19:42 夜晚` 并自动存 v4。

## 当前已知问题与限制

### KI-27 — Heap 长跑锯齿与对象级归因（04-C 185 s 复核后仍为观察项）

- 严重度：低（观察项，非已确认泄漏；**不宣称无内存泄漏**）
- 04-A 记录：62 s 长跑前后半均值 +5.64 MB（26.82→32.46 MB，范围 22.85–46.06 MB，锯齿）。
- 04-B 185 s 复核：90 个 2 s 样本；初始 45.50 MB、结束 34.82 MB、范围 27.13–52.73 MB；前半 41.29 → 后半 40.19 MB（**−1.10 MB**）；0–30 s 均值 40.52、30–90 s 42.52（+2.00）、90–150 s 40.19、150–185 s 38.84；45 次 ≥0.25 MB 回落（累计 391.73 MB、最大单次 22.98 MB）。
- 04-C 185 s 复核（`phase04c-perf-after.json`，带 `lorePanel` 阶段后的 185 s 长跑）：90 个 2 s 样本；初始 **35.10 MB**、结束 **36.02 MB**、范围 **26.74–53.04 MB**；前半均值 **40.17 MB** → 后半 **40.74 MB（+0.57 MB）**；分窗均值 0–30 s 40.09、30–90 s 40.51、90–150 s 40.15、最后 30 s 41.21 MB（较初始 +6.22 MB）；最后 30 s 战斗后均值 41.32 MB；记录 **49 次** ≥0.25 MB 回落（累计 332.73 MB、最大单次 18.40 MB）。阶段点示例：2.1 s 35.10 → 30.7 s 47.69 → 59.5 s 43.08 → 90.3 s 45.10 → 120.9 s 27.87 → 149.4 s 42.52 → 180.2 s 40.36 → 184.3 s 36.02 MB。末值接近初始、未呈持续单调抬升，但后半均值略高于前半、最后 30 s 均值高于初始，不能据此排除缓慢累积。
- 判断：与 04-B 同为 V8 GC 锯齿 + 周期性短时分配的典型形态；页面未暴露直接 GC 事件，未执行 DevTools Heap Snapshot / Allocation Timeline 对象级对比，故**不宣称无内存泄漏**；若需对象级归因需后续 DevTools 补测。
- 处理：保留 `perf-phase04c.mjs` 长跑采样与 `longRunHeapSummary`；后续需要对象级归因时用 DevTools Allocation Timeline/Heap Snapshot 补充。

### KI-28 — ~~沉星渡湿地环境叙事与日常委托尚未接线~~（已于 Phase 04-C 关闭）

- 严重度：—（已关闭）
- 04-C 已实现 5 处环境叙事物件 `E` 阅读（`lore:<id>` +15 探索 XP、`loreRead`）、3 处湿地地标发现（+25 探索 XP）、岑岚/闻砚/云朔状态问候与分支话题 + Lv.7 各一次性 +20 对应熟练度、2 条日常委托与跨日重置、`daily`/`npcChoices` 存档清洗；主线任务流程/状态机不变，分支只影响问候语与对话文本，不锁定任务/奖励/装备/探索区域。E2E 64/64 与 `tests/phase04c.test.ts` 20 项覆盖。

### ~~KI-29 — 第四信标沿用既有 `beacon:<id>` 经验事件~~（已关闭 2026-12-29）

- 04-B 用户正式决定：`beacon:wetland` 保留现有一次性 +50 探索 XP，不并入新的熟练度里程碑事件表，不改变既有信标奖励规则；已写入 `PHASE_04B_PLAN.md` §2，单测 `keeps beacon:wetland as a one-time +50 exploration reward outside the new milestone event table` 与 E2E 覆盖锁定。

### KI-30 — 首屏加载与舆图逐像素烘焙开销

- 严重度：低
- 现象：04-A 有头 `sceneLoadMs=2296.8 ms`、`wallTimeToPlayingMs=5076 ms`；04-B 2445.8 / 6403 ms；04-C `sceneLoadMs=2366.8 ms`、`wallTimeToPlayingMs=3192 ms`（单次测量，波动大）。舆图范围扩为半径 122 并逐像素烘焙地形/水深，未做独立 A/B 分段归因，也未缓存或延迟烘焙。
- 处理：记录为观察；04-B 若启停时间继续上升再做分段计时/缓存优化。

### KI-31 — 历史阶段自动化脚本与当前快照/schema 不匹配

- 严重度：低（仅历史入口）
- 现象：`smoke:phase03d` / `regression:phase03d` / `perf:phase03d` 仍保留供追溯（旧快照/schema v5）；`smoke:phase04a` / `perf:phase04a` 为 04-A 历史证据脚本；`smoke:phase04b` / `perf:phase04b` 为 04-B 历史脚本；`regression:phase04a` 含旧假设 `enemies.length===3`、`camp.every(!alive)` 与 6 张配方卡，在 04-B 新增 6 个湿地敌人与第 7 张配方后不再通过；04-B E2E/回归断言旧快照 `phase04a-wetland`、`version:6` 但缺乏 04-C 新字段时能通过 04-C 运行时的兼容读取，但旧脚本与旧证据未改动以遵守“证据只增不改”。
- 处理：当前门禁切换为 04-C：`smoke`=`browser-phase04c-e2e.mjs`（64 项）、`regression`=`browser-phase04c-regression.mjs`（173 项，基于 04-B 脚本仅改证据前缀/版本断言 `phase04a-wetland → phase04c-wetland` 和输出名，业务断言不变）、`perf`=`perf-phase04c.mjs after`、`pages:probe`=`pages-phase04c-live-probe.mjs`；`package.json` 保留 04-B/04-A 及更早历史入口并在此说明其状态。

### KI-33 — 实时战斗中 `E` 交互被战斗状态门控（04-C 实测观察）

- 严重度：低
- 现象：`app.ts` 的交互入口受 `input.consumeInteract() && playerCombat.phase === 'idle'` 限制。在落星台附近有敌人攻击时 `playerCombat.phase` 非 `idle`，单次 `E` 会被忽略（E2E 在落星台打开 lore 前设置生命并最多重试 12 次，以等待战斗回到 idle；真实玩家离开战斗或再按 `E` 即可）。这属既有战斗门控，不是交互解析错误。
- 处理：如实记录；若后续希望战斗中也允许阅读/开箱，可在 Phase 05 评估将非危险叙事物件与战斗状态解耦，并同步更新 E2E 与统一交互规则。

### KI-34 — 新开局出生点自动触发广场地标（04-C 幂等账本口径）

- 严重度：低（既有行为，非 04-C 回归）
- 现象：`START_POSITION (0,35)` 位于既有 `landmark:square (0,30,r10)` 半径内，新开局首次 `syncLandmarks` 即写入 `landmark:square` 并给 +25 探索 XP。E2E 的地标增量断言按“首次进入湿地前已持有 `landmark:square`”计算；跨日唯一计数含 square + 3 个 04-C 湿地地标 + 5 lore = 9。
- 处理：保留既有行为不改；测试按增量口径断言，避免误判为重复奖励。

### KI-35 — 04-C 叙事面板 DOM 结构与交互校准（测试/维护观察）

- 严重度：低
- 现象：lore 面板复用 `#dialogue-screen`，通过 `dataset.panelKind='lore'` / `dataset.loreId` 区分；标题位于 `#dialogue-speaker-name`、分类位于 `#dialogue-speaker-role`（`分类 · 沉星渡湿地`）、正文 `#dialogue-text`、提示 `#dialogue-hint-text`（`E / 空格 / 点击 合上`）、`#dialogue-choices.hidden`、卡片 `.is-lore`。残塔铭牌/日志页原场景坐标位于塔基碰撞体内不可达，实施时已校准到 `(34.25,104.25)` / `(34.5,112)`（半径 1.42 不变），QA 锚点与 `PHASE_04C_PLAN.md` 第五节已同步。
- 处理：UI 复用既有 overlay/对话样式，未新增独立面板 DOM；后续若重构对话 UI 需保留上述语义选择器以兼容 E2E。

### KI-32 — 04-B 距离剔除/LOD 边界未做真人观感评估（新增）

- 严重度：低（性能优化副作用，需后续体验确认）
- 现象：为守住 04-A/04-B 性能预算，`enemySystem.ts` 在距玩家 >55 m 时隐藏敌人视觉根节点、`npcSystem.ts` 在 >58 m 隐藏 NPC 视觉（逻辑/AI/ECS/交互照常）；`wetland-reeds` 关闭阴影投射；草叶 4→3、野花低面数化。idle 与湿地战斗截图未见过渡异常，但超过阈值的瞬间理论上可能出现轻微模型弹出（pop-in），且未做真人长时间观察。
- 处理：如实记录；如后续试玩观感性受影响，可改为分级 LOD / 淡出而非硬切换，并同步复测性能预算。

### KI-03 — 无法验证底层模型路由（环境限制，长期）

- 严重度：低
- 现象：运行时不可见模型选择器/路由日志；不能验证底层模型名称或切换。
- 处理：结论只基于可观测证据；如需固定模型在平台侧配置。

### KI-04 — GitHub Actions 结果读取依赖网页/API，无 MCP 查询工具（工具限制）

- 严重度：低
- 现象：GitHub MCP 无 Actions 查询工具；阶段收尾用 `api.github.com/repos/ghjxyc/Project-Everworld/actions/runs` 或 Actions 页面 HTML 核验。
- 处理：核验并记录运行编号与结论；推送偶发网络超时重试。

### KI-05 — 浏览器/硬件验证矩阵仍有限

- 严重度：中（Phase 04 / Phase 06 处理）
- 现象：仅验证 Windows Edge 159（无头 1600×900 / 1440×900 + 有头 1920×1080）与 ANGLE D3D11 / RTX 5060 Laptop；Firefox、Safari、移动端、低端核显与真实人工自由游玩未测。
- 处理：已真实执行有头性能（03-D/04-A 62 s、04-B 185 s 长跑 + 10 阶段、04-C 185 s 长跑 + 11 阶段）；跨浏览器/设备矩阵与真人试玩仍待后续阶段。

### KI-11 — GPU 帧时间与 GPU 显存无法通过浏览器可靠获取

- 严重度：低（已如实标记，不影响当前判断）
- 现象：本机 Edge 159 未暴露 `EXT_disjoint_timer_query_webgl2`，`gpuFrameMs=null`、`gpuTimerSupported=false`；WebGL 无可靠显存接口，`gpuMemoryMb` 恒为 `null`，在面板显示 `n/a` 并在 JSON `notes` 说明。
- 处理：保持 `null` 不估算；如需真 GPU 计时/显存，后续研究 RenderDoc/GPUView/PresentMon 等离线工具或在支持扩展的环境复测。

### KI-06 — 程序化美术仍属样板，未达最终“全面高品质”（D）

- 严重度：中（已知，符合阶段定位）
- 现象：旅者/敌人/NPC（岑岚、闻砚、云朔）/建筑/夜间灯柱/石灯/资源节点/生活站点均为程序化几何 + 共享 PBR 材质；NPC 近景仍可见几何拼装感；无高模、扫描材质、真实布料/毛发与贴花磨损；星门完成状态 Bloom 仍较强。
- 处理：`assetPipeline.ts`（GLB/DRACO/AnimationMixer）与 `docs/GRAPHICS_PIPELINE_RESEARCH.md` 保持就绪；后续按 P1–P4 接入原创/合规高品质资产并保留程序化回退；在此之前均称“程序化样板”。

### KI-07 — 可交互内容与世界模拟范围仍受控（03-D 已补成长与装备获取制作）

- 严重度：低（按计划由 Phase 04 扩展）
- 现象：当前世界已包含 3 信标、星门、营地战斗、7 资源节点、2 生活站点、3 位日程 NPC、3 条委托链、基础昼夜与夜间灯火、3 条熟练度成长线（Lv.1–10）与双槽装备（6 件装备 / 6 配方）；仍无天气/季节、关系/声望、经济/商店、任务失败分支、随机事件、第二区域与更多敌人。
- 备注：HUD 主指引仍为三信标/星门流程，HUD 另有世界时钟、任务追踪、三条熟练度条；Toast 连续触发时最多同时显示 3 条，快速操作会短暂叠放；无功能影响。
- 处理：Phase 04 候选方案（内容纵深 / 在线可分发 / 沙盒深化）见 `PHASE_04_PLAN.md`。

### KI-12 — 战斗与成长/装备数值为基线版本，平衡与手感未经真实体验校准

- 严重度：中（预期内，等待用户实机反馈）
- 现象：04-B 现为 4 种敌人 / 9 个实例（旧营地 3 + 湿地游荡者 4 + 湿地哨兵 1 + 哨兵队长 1）与 2 个营地组；轻/重击冷却、体力消耗、软锁定、±8% 伤害浮动、14% 暴击为设计基线；成长每级加成 + 04-B 九条里程碑（Lv1–Lv10 累计表单测锁定，并有满级属性红线平衡测试）与装备强化 0–3、唯一护符渡灯坠；仍未经多轮真人试玩校准，无格挡/弹反/技能树。
- 处理：数值全部集中在配置表（`proficiency.ts`、`items.ts`、`enemySystem.ts`），`tests/phase04b.test.ts` 已锁定 Lv1–Lv10 累计表、敌方数值/布点/重生、强化消耗与满级平衡红线；后续按试玩反馈调参。

### KI-13 — 自动存档/读档边界行为

- 严重度：低（设计选择）
- 现象：倒地瞬间保存会以 1 HP 写入；重生调用 `enemySystem.resetAll()` 会复活营地敌人并清除 `campCleared`（“死亡=清场进度重置”），但已完成的高地任务/奖励不会因此丢失。
- 处理：已写入设计/测试；若后续改为营地部分保存需单独评审。

### KI-14 — 端到端测试部分依赖 QA 辅助，非纯人工操作路径

- 严重度：低（测试方法说明）
- 现象：Phase 03-A 的 `teleportToCamp/teleportNearEnemy/damagePlayer/setPlayerHp/resetEnemies`；03-B 的 `teleportToNode/teleportToStation/resetResources/grantItem`；03-C 的 `teleport/teleportToNpc/grantItem/resetEnemies/setPlayerHp/saveNow`；03-D 的 `teleport/teleportToNpc/teleportToNode/grantItem/resetEnemies/setPlayerHp/saveNow/awardProficiency`，以及 perf 的 `setWorldTime/setTimeScale/teleportNearEnemy/teleportToNode` 用于布景/缩短赶路；核心动作（对话推进/选项点击、接取/交付、采集/制作/双击防护、装备/卸下/丢弃、真实 J 轻击伤害采样、战斗、休息、任务札记、刷新恢复、注入旧版/篡改存档后刷新迁移）均走真实键鼠/DOM。
- 处理：已在 `TEST_REPORT.md` 披露；03-D/04-A/04-B 继续保持“布置/加速用 QA、核心动作真实输入”。04-B 新增 QA 辅助：`teleportToChest`（传送到箱前用于真实 E 开箱）、`setProficiencyLevel`（设定熟练度等级以测试 Lv.9 锁定/Lv.10 解锁重制）、`setCaptainRespawnRemaining`（仅用于 E2E 加速 120 s 重生倒计时；真实配置由单测锁定 120 s）。

### KI-15 — 性能资产管线中 GLB 适配器为未接线状态，`RiggedCharacterSystem.play()` 同名 once 动作不重播

- 严重度：低（架构预备，尚未被运行路径调用）
- 现象：`src/game/assetPipeline.ts` 的 GLTFLoader/DRACOLoader/AnimationMixer 适配器尚未接入任何真实 `.glb`；同名 `once` 动作连续触发时不会自动 `reset()` 重播。
- 处理：接入真实 GLB 前先补 `action.reset()` 与单测；`docs/GRAPHICS_PIPELINE_RESEARCH.md` 已记录。

### KI-09 — 单包体积与首屏加载（Phase 03-D 部分缓解）

- 严重度：低（当前本地可用）
- 现象：04-B 产物 `three-vendor` 594.90 kB / gzip 144.84 kB、应用 309.41 kB / gzip 105.14 kB、CSS 35.45 kB / gzip 8.46 kB（JS 合计 904.32 kB / gzip 249.98 kB）；`sceneLoadMs` 有头实测 04-A 2296.8 ms → 04-B 2445.8 ms，`wallTimeToPlayingMs` 04-A 5076 ms → 04-B 6403 ms（单次采样、未做 A/B 归因）；主因仍是着色器编译、EffectComposer 首帧与 320×320 舆图烘焙；未做加载分段与延后初始化。
- 处理：Phase 04 候选做首屏分段计时与进度条、延后非首帧可见系统初始化、画质档位；改动会涉及标题画面呈现，需先评估回归范围。

### KI-21 — 背包图标内联 SVG 渐变 ID 固定

- 严重度：低（当前未发现视觉问题）
- 现象：`ui.ts` 的物品/对话/任务图标使用固定渐变 `id`；同名共存时依赖浏览器同名解析，未观察到渲染错误；若未来动态增量挂载不同片段可能冲突。
- 处理：后续 UI 重构为每个实例生成唯一 ID 或改 CSS/共享 symbol sprite。

### KI-22 — 对话打开期间状态变化不实时刷新当前对话树

- 严重度：低（当前流程无影响）
- 现象：`app.ts` 的 `refreshOpenDialogueAfterStateChange` 当前为空占位；打开对话时世界时间被冻结、战斗/背包不可操作，因此正常单人流程中对话树不会在打开期间需要刷新；03-D 未扩展对话中事件，状态未变。
- 处理：Phase 04-C 若加入条件选项/对话中事件，先实现该刷新函数并补 UI 测试。

### KI-08 — 相机在狭窄空间/星门前可能过近或穿入强光（仍在）

- 严重度：低
- 现象：星门近景时相机距玩家约 4.35 m，强光下 Bloom 覆盖上半屏；相机步进避障只对半径 ≥0.58 的圆形碰撞体与 AABB 生效；营地战斗未针对多敌包围做拉远/锁定转向。
- 处理：Phase 03-D/Phase 05 改进战斗镜头与大型建筑遮挡策略。

### KI-10 — 移动端/触控/手柄未适配

- 严重度：低（符合操作方式 A：键鼠优先）
- 现象：输入仅键盘/鼠标；小屏幕 HUD（含新增时钟/任务追踪/札记）未做响应式验证；无手柄映射。
- 处理：桌面核心稳定后单独立项。

### KI-25 — 同构建运行的 fps / CPU 帧时间波动大，帧时间改善无可信结论

- 严重度：中（测量方法与环境限制）
- 现象：本机 240 Hz 面板把 rAF 帧间隔量化为 4.17 / 4.3 / 4.5 / 5.x / 6.x / 8.3 ms 离散档（`fpsConsistency.ratio` 0.805–1.127）；同一优化后构建两次有头运行 `after` 与 `after-run2`：idle fps 149.4 vs 184.6、longRun fps 212.5 vs 179.4、idle CPU JS 5.73 vs 4.74 ms，差异大于优化前后差异；且 after 轮多数阶段 CPU JS 时间高于 baseline。
- 处理：仅把确定性结构指标（Draw Calls / 网格 / 阴影投射体 / 几何体 / 可见三角面不变 / 分包）作为优化成效证据，**不宣称帧率或 CPU 性能提升**；后续需在固定高性能电源、关闭后台负载条件下连续 ≥3 轮取中位数，或使用浏览器 Tracing/GPU 计数器采样（Phase 04 性能闸门）。

### KI-26 — 装备缺少掉落/强化获取循环，成长后期与内容体量不足

- 严重度：中（设计范围，Phase 04 候选）
- 现象：全部 6 件装备均来自工坊配方（3 旧 + 3 新），无敌人掉落、宝箱、区域奖励或强化升级；敌人仅 2 类 3 个实例、1 个营地；3 条一次性委托完成后除采集/制作外无持续目标；熟练度 Lv.10 需 1170 XP 而当前内容约可得 800+ XP，满级后成长无后续；仅星岚驿单区域。
- 处理：`PHASE_04_PLAN.md` 方案 A 针对此缺口（第二小区域、确定性掉落、工坊强化、熟练度里程碑、日常委托与叙事分支）；本轮未擅自增加随机词缀/货币经济。

### KI-27 — 无真人完整试玩记录，成长/装备数值曲线待人工确认

- 严重度：中（验证范围限制）
- 现象：D1–D5 全部结论来自 186 项单测、88 项无头 E2E、173 项历史回归与有头性能脚本；没有真人从新开局到三任务完成、满级、装备毕业的完整体验记录。自动测试只证明规则、状态、数值公式与界面更新正确，不证明「手感好」「难度曲线合适」。
- 处理：拟在 Phase 04-D 输出人工试玩清单交用户执行并记录；在用户确认前不写「人工试玩通过」。

## 尚未实现（非缺陷，但不可误报）

- 天气/季节变化、关系/声望/经济/商店、任务失败与随机事件、第二区域与敌人层级、装备掉落/强化（Phase 04 候选，见 `PHASE_04_PLAN.md`）。
- （03-D 已完成：成长熟练度三线、双槽装备与确定性词缀、存档 v5、静态合批与分包、62 s 长跑采样——不再列为未实现。）
- 真实 GLB 高品质角色/敌人/NPC/植被/建筑资产（仅管线与调研就绪；当前全部程序化样板）。
- 种植/烹饪等更深入生活系统（未排期，避免提前堆叠无用功能）。
- 大型城市、多生态区域、地下城、完整主线/支线任务线（Phase 04 起重启规划，先做单个小区域验证）。
- 联机与账号、云存档、反作弊（远期）；GitHub Pages 在线地址（Phase 07 或经确认提前）。
- 外部模型/贴图/音频/字体仍为 0；无需要署名或付费的第三方美术/音频资源。