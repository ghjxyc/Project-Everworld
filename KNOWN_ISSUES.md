# Known Issues

- 更新时间：2026-12-29 16:05（Asia/Shanghai）
- 适用版本：v0.5.0（Phase 03-C — NPC、任务、昼夜与世界模拟）
- 说明：Phase 03-C 关闭了原 KI-18（命中仍用基础属性）、KI-19（无统一 overlay 栈）、KI-20（休息不推进时间）；KI-16 继续关闭（旧证据未覆盖）；新增 KI-22 默认视角 Draw Calls 上升、KI-23 对话打开时状态变化不实时刷新对话树；以下为当前真实状态。

## 已关闭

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

### KI-03 — 无法验证底层模型路由（环境限制，长期）

- 严重度：低
- 现象：运行时不可见模型选择器/路由日志；不能验证底层模型名称或切换。
- 处理：结论只基于可观测证据；如需固定模型在平台侧配置。

### KI-04 — GitHub Actions 结果读取依赖网页/API，无 MCP 查询工具（工具限制）

- 严重度：低
- 现象：GitHub MCP 无 Actions 查询工具；阶段收尾用 `api.github.com/repos/ghjxyc/Project-Everworld/actions/runs` 或 Actions 页面 HTML 核验。
- 处理：核验并记录运行编号与结论；推送偶发网络超时重试。

### KI-05 — 浏览器/硬件验证矩阵仍有限

- 严重度：中（Phase 03-D / Phase 06 处理）
- 现象：仅验证 Windows Edge 159（无头 1440×900 + 有头 1920×1080）与 ANGLE D3D11 / RTX 5060 Laptop；Firefox、Safari、移动端、低端核显与真实人工自由游玩未测。
- 处理：有头性能已真实执行；03-D 延长长时采样，Phase 06 做跨浏览器/设备矩阵。

### KI-11 — GPU 帧时间与 GPU 显存无法通过浏览器可靠获取

- 严重度：低（已如实标记，不影响当前判断）
- 现象：本机 Edge 159 未暴露 `EXT_disjoint_timer_query_webgl2`，`gpuFrameMs=null`、`gpuTimerSupported=false`；WebGL 无可靠显存接口，`gpuMemoryMb` 恒为 `null`，在面板显示 `n/a` 并在 JSON `notes` 说明。
- 处理：保持 `null` 不估算；如需真 GPU 计时/显存，后续研究 RenderDoc/GPUView/PresentMon 等离线工具或在支持扩展的环境复测。

### KI-06 — 程序化美术仍属样板，未达最终“全面高品质”（D）

- 严重度：中（已知，符合阶段定位）
- 现象：旅者/敌人/NPC（岑岚、闻砚、云朔）/建筑/夜间灯柱/石灯/资源节点/生活站点均为程序化几何 + 共享 PBR 材质；NPC 近景仍可见几何拼装感；无高模、扫描材质、真实布料/毛发与贴花磨损；星门完成状态 Bloom 仍较强。
- 处理：`assetPipeline.ts`（GLB/DRACO/AnimationMixer）与 `docs/GRAPHICS_PIPELINE_RESEARCH.md` 保持就绪；后续按 P1–P4 接入原创/合规高品质资产并保留程序化回退；在此之前均称“程序化样板”。

### KI-07 — 可交互内容与世界模拟范围仍受控（03-C 已补齐 NPC/任务/昼夜）

- 严重度：低（按计划由 03-D/Phase 04 扩展）
- 现象：当前世界已包含 3 信标、星门、营地战斗、7 资源节点、2 生活站点、3 位日程 NPC、3 条委托链、基础昼夜与夜间灯火；仍无天气/季节、关系/声望、经济/商店、任务失败分支、随机事件与更多敌人。
- 备注：HUD 主指引仍为三信标/星门流程，HUD 另有世界时钟与任务追踪；Toast 连续触发时最多同时显示 3 条，快速操作会短暂叠放；无功能影响。
- 处理：Phase 03-D 做成长/装备/整合与性能；Phase 04 再扩图与内容。

### KI-12 — 战斗系统为基线版本，平衡与手感未经真实体验校准

- 严重度：中（预期内，等待用户实机反馈）
- 现象：仅 2 类敌人（3 个实例）与 1 个营地；轻/重击冷却、体力消耗、软锁定、敌人 48 HP 三连击杀等数值为设计基线；无格挡/弹反/武器切换/技能树。
- 处理：Phase 03-D 汇入成长与装备系统时统一调参；据用户实机反馈调整。

### KI-13 — 自动存档/读档边界行为

- 严重度：低（设计选择）
- 现象：倒地瞬间保存会以 1 HP 写入；重生调用 `enemySystem.resetAll()` 会复活营地敌人并清除 `campCleared`（“死亡=清场进度重置”），但已完成的高地任务/奖励不会因此丢失。
- 处理：已写入设计/测试；若后续改为营地部分保存需单独评审。

### KI-14 — 端到端测试部分依赖 QA 辅助，非纯人工操作路径

- 严重度：低（测试方法说明）
- 现象：Phase 03-A 的 `teleportToCamp/teleportNearEnemy/damagePlayer/setPlayerHp/resetEnemies`；03-B 的 `teleportToNode/teleportToStation/resetResources/grantItem`；03-C 的 `teleport/teleportToNpc/grantItem/resetEnemies/setPlayerHp/saveNow` 以及 perf 的 `setWorldTime/setTimeScale/teleportNearEnemy` 用于布景/缩短赶路；核心动作（对话推进/选项点击、接取/交付、背包/制作/使用/丢弃、战斗、休息、任务札记、刷新恢复）均走真实键鼠/DOM。
- 处理：已在 `TEST_REPORT.md` §3.2 披露；03-D 继续保持“布置用 QA、核心动作真实输入”。

### KI-15 — 性能资产管线中 GLB 适配器为未接线状态，`RiggedCharacterSystem.play()` 同名 once 动作不重播

- 严重度：低（架构预备，尚未被运行路径调用）
- 现象：`src/game/assetPipeline.ts` 的 GLTFLoader/DRACOLoader/AnimationMixer 适配器尚未接入任何真实 `.glb`；同名 `once` 动作连续触发时不会自动 `reset()` 重播。
- 处理：接入真实 GLB 前先补 `action.reset()` 与单测；`docs/GRAPHICS_PIPELINE_RESEARCH.md` 已记录。

### KI-09 — 单包体积偏大与首屏加载（Phase 03-C 更新）

- 严重度：低（当前本地可用，03-D 优化）
- 现象：生产 JS **838.12 kB**（gzip 230.36 kB）、CSS 33.49 kB，Vite 提示 >500 kB；Three.js/后处理/战斗/生活/世界模拟全部在主包无代码拆分；03-C 有头 `sceneLoadMs=2144.5 ms`（较 03-B 2645.7 ms 回落约 501 ms，仍高于 03-A 1825 ms）。
- 处理：Phase 03-D 做动态 import/按需初始化/chunk 拆分与预构建，并复测冷启动；Phase 07 部署前记录缓存策略。

### KI-17 — 新增场景对象导致 Draw Calls 上升（03-B 已缓解，03-C 默认视角再升）

- 严重度：低（帧率未破预算，03-D 优化）
- 现象：03-B 首次探针起始 calls 由约 584 升到 1318，经 `bakeStaticGroup` 同视角降到 1046；03-C 有头 `idleOverview` 实测 calls **1180**、三角面 **763,140**（03-B 为 394 / 402,614），其余阶段 calls 400–657、三角面 40.4–42.1 万；帧率 221–240 fps、idle 4.54 ms 均值（p95 8.3 ms）未退化。
- 来源：默认黄昏视角同时可见新增 3 NPC、夜间灯柱/石灯 PointLight/亭灯与相关结构，初始帧还包含材质/阴影准备；尚未逐对象剖析贡献。
- 处理：Phase 03-D 用实例化/共享几何/合批/可见性剔除/阴影 cast 精简压降，并补逐对象剖析与有头前后对比。

### KI-21 — 背包图标内联 SVG 渐变 ID 固定

- 严重度：低（当前未发现视觉问题）
- 现象：`ui.ts` 的物品/对话/任务图标使用固定渐变 `id`；同名共存时依赖浏览器同名解析，未观察到渲染错误；若未来动态增量挂载不同片段可能冲突。
- 处理：后续 UI 重构为每个实例生成唯一 ID 或改 CSS/共享 symbol sprite。

### KI-22 — 对话打开期间状态变化不实时刷新当前对话树

- 严重度：低（当前流程无影响）
- 现象：`app.ts` 的 `refreshOpenDialogueAfterStateChange` 当前为空占位；打开对话时世界时间被冻结、战斗/背包不可操作，因此正常单人流程中对话树不会在打开期间需要刷新；若未来加入对话中触发任务/时间事件，需要补齐局部刷新。
- 处理：Phase 03-D 若扩展对话中事件，先实现该刷新函数并补 UI 测试。

### KI-08 — 相机在狭窄空间/星门前可能过近或穿入强光（仍在）

- 严重度：低
- 现象：星门近景时相机距玩家约 4.35 m，强光下 Bloom 覆盖上半屏；相机步进避障只对半径 ≥0.58 的圆形碰撞体与 AABB 生效；营地战斗未针对多敌包围做拉远/锁定转向。
- 处理：Phase 03-D/Phase 05 改进战斗镜头与大型建筑遮挡策略。

### KI-10 — 移动端/触控/手柄未适配

- 严重度：低（符合操作方式 A：键鼠优先）
- 现象：输入仅键盘/鼠标；小屏幕 HUD（含新增时钟/任务追踪/札记）未做响应式验证；无手柄映射。
- 处理：桌面核心稳定后单独立项。

## 尚未实现（非缺陷，但不可误报）

- 天气/季节变化、关系/声望/经济/商店、任务失败与随机事件（Phase 03-D 或后续）。
- 成长曲线/熟练度、完整装备词缀、跨系统最终整合与性能优化（Phase 03-D，建议计划 D1–D5）。
- 真实 GLB 高品质角色/敌人/NPC/植被/建筑资产（仅管线与调研就绪；当前全部程序化样板）。
- 种植/烹饪等更深入生活系统（未排期，避免提前堆叠无用功能）。
- 大型城市、多生态区域、地下城、完整主线/支线任务线（Phase 04）。
- 联机与账号、云存档、反作弊（远期）；GitHub Pages 在线地址（Phase 07 或经确认提前）。
- 外部模型/贴图/音频/字体仍为 0；无需要署名或付费的第三方美术/音频资源。