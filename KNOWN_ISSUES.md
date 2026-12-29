# Known Issues

- 更新时间：2026-12-29（Asia/Shanghai）
- 适用版本：v0.6.0（Phase 04-A — 沉星渡湿地；存档 v6；Phase 04-B/04-C 未实施）
- 说明：Phase 04-A 新增地形/浅滩/水面/建筑/芦苇/第四信标/采集/舆图/存档 v6；以下为当前真实状态，04-A 未做敌人掉落、装备强化、成长奖励、NPC 分支与日常委托。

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

### KI-27 — 62 s 长跑 Heap 前后半均值 +5.64 MB，需更长时长复核（Phase 04-A 观察）

- 严重度：中
- 现象：`docs/evidence/phase04a-perf-after.json` 的 62 s `longRun` Heap 前半均值 26.82 MB → 后半 32.46 MB，差 +5.64 MB；范围 22.85–46.06 MB，时间线多次锯齿回落、非单调增长，但高于 03-D 基线（+0.23~+1.46 MB）。
- 处理：如实记录，不宣称无泄漏；04-B 性能采样延长至 ≥3 分钟并增加 GC 可控性观察，定位是否为运行时分配/GC 波动或真实累积。

### KI-28 — 沉星渡湿地环境叙事与敌人内容尚未接线（阶段边界，非缺陷）

- 严重度：低（设计边界）
- 现象：古渡口石碑、旧灯柱、搁浅沉船旁的半截航簿、落星台残塔的塔内铭牌与日志讲台均为静态场景物件，04-A 不响应交互；湿地尚无敌人、掉落与宝箱开启（`openedChests`/`campCleared`/`captainDefeated`/`dailyDrops` 仅为存档基础切片占位）。
- 处理：04-B 接敌人变体/确定性掉落/强化/渡灯坠/成长里程碑；04-C 接 NPC 分支、日常与 5 处环境叙事交互。不提前实现。

### KI-29 — 第四信标沿用既有 `beacon:<id>` 经验事件

- 严重度：低（需在 04-B 决策）
- 现象：激活 `beacon:wetland` 走既有通用信标 +50 探索 XP，可能触发探索熟练度升级 toast（E2E 已观测 Lv.2）；大纲约定熟练度成长保留现有逐级加成并叠加 04-B 里程碑奖励，未提前改事件表。
- 处理：04-B 明确新里程碑是否复用/拆分该事件，并在存档迁移与回归中覆盖。

### KI-30 — 首屏加载与舆图逐像素烘焙开销

- 严重度：低
- 现象：04-A 有头 `sceneLoadMs=2296.8 ms`、`wallTimeToPlayingMs=5076 ms`；舆图范围扩为半径 122 并逐像素烘焙地形/水深，未做独立 A/B 分段归因，也未缓存或延迟烘焙。
- 处理：记录为观察；04-B 若启停时间继续上升再做分段计时/缓存优化。

### KI-31 — 历史 Phase 03-D 自动化脚本与当前快照/schema 不匹配

- 严重度：低（仅历史入口）
- 现象：`smoke:phase03d` / `regression:phase03d` / `perf:phase03d` 仍保留在 `package.json` 供追溯，但脚本断言旧快照 `phase03d-*` 与 `schemaVersion=5`，不再作为当前门禁；当前门禁为 `smoke`/`regression`/`perf`（04-A 脚本）。
- 处理：不删除历史脚本与证据（证据只增不改）；文档与 CI 明确以 04-A 入口为准。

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
- 处理：有头性能已真实执行（03-D 与 04-A 均为 62 s 长跑；04-A 新增湿地 9 s 阶段与 1080p 截图）；跨浏览器/设备矩阵待后续阶段。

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
- 现象：2 类敌人（3 个实例）与 1 个营地；轻/重击冷却、体力消耗、软锁定、敌人 48 HP、±8% 伤害浮动、14% 暴击为设计基线；成长每级加成（探索 体力+2/移速+0.02，战斗 攻+1/生命+2，生活 生命+2 及 Lv.4/7/10 防御+1）与装备词缀（如逐风长剑攻击 +7）为保守初始配置，未经多轮试玩校准；无格挡/弹反/技能树。
- 处理：数值全部集中在配置表（`proficiency.ts`、`items.ts`），后续按试玩反馈调参；Phase 04-B 若引入新敌人/强化需设平衡门槛单测。

### KI-13 — 自动存档/读档边界行为

- 严重度：低（设计选择）
- 现象：倒地瞬间保存会以 1 HP 写入；重生调用 `enemySystem.resetAll()` 会复活营地敌人并清除 `campCleared`（“死亡=清场进度重置”），但已完成的高地任务/奖励不会因此丢失。
- 处理：已写入设计/测试；若后续改为营地部分保存需单独评审。

### KI-14 — 端到端测试部分依赖 QA 辅助，非纯人工操作路径

- 严重度：低（测试方法说明）
- 现象：Phase 03-A 的 `teleportToCamp/teleportNearEnemy/damagePlayer/setPlayerHp/resetEnemies`；03-B 的 `teleportToNode/teleportToStation/resetResources/grantItem`；03-C 的 `teleport/teleportToNpc/grantItem/resetEnemies/setPlayerHp/saveNow`；03-D 的 `teleport/teleportToNpc/teleportToNode/grantItem/resetEnemies/setPlayerHp/saveNow/awardProficiency`，以及 perf 的 `setWorldTime/setTimeScale/teleportNearEnemy/teleportToNode` 用于布景/缩短赶路；核心动作（对话推进/选项点击、接取/交付、采集/制作/双击防护、装备/卸下/丢弃、真实 J 轻击伤害采样、战斗、休息、任务札记、刷新恢复、注入旧版/篡改存档后刷新迁移）均走真实键鼠/DOM。
- 处理：已在 `TEST_REPORT.md` §3.2 披露；03-D 继续保持“布置用 QA、核心动作真实输入”。

### KI-15 — 性能资产管线中 GLB 适配器为未接线状态，`RiggedCharacterSystem.play()` 同名 once 动作不重播

- 严重度：低（架构预备，尚未被运行路径调用）
- 现象：`src/game/assetPipeline.ts` 的 GLTFLoader/DRACOLoader/AnimationMixer 适配器尚未接入任何真实 `.glb`；同名 `once` 动作连续触发时不会自动 `reset()` 重播。
- 处理：接入真实 GLB 前先补 `action.reset()` 与单测；`docs/GRAPHICS_PIPELINE_RESEARCH.md` 已记录。

### KI-09 — 单包体积与首屏加载（Phase 03-D 部分缓解）

- 严重度：低（当前本地可用）
- 现象：JS 已拆为 `three-vendor`（594.90 kB / Vite gzip 146.43 kB）与应用（263.25 kB / gzip 91.28 kB）两块，玩法更新不再重新下载引擎；合计 gzip（235.35 kB per perf JSON）较 03-C 单包（230.36 kB）略增约 1.5 kB。`sceneLoadMs` 03-D 有头实测 3.7–4.1 s（03-C 为 2144.5 ms，但采样脚本阶段/环境不同，不作直接对比），主因是着色器编译与 EffectComposer 首帧；未做加载分段与延后初始化。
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