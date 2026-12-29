# Project Roadmap

> 原则：先建立完整、可靠、可玩的核心体验，再扩大世界规模。阶段可依据实测结果调整，但重大方向调整必须经用户确认。Phase 02 已明确是技术与体验样板，不是最终规模上限。

## 总目标

交付一个可通过浏览器直接进入并游玩的原创 3D 开放世界游戏：东西方幻想融合、具有统一世界观、可持续扩展的区域/角色/任务/系统，以及完整探索、冒险、战斗、剧情、成长与生活模拟体验。

## 阶段总览

| 阶段 | 名称 | 状态 | 目标 |
| --- | --- | --- | --- |
| Phase 01 | Environment Audit & Project Initialization | `VERIFIED` | 环境审计、工程骨架、文档、CI、GitHub 初始化 |
| Phase 02 | Core Vertical Slice | `VERIFIED` | 星岚驿核心闭环：控制/相机/场景/碰撞/交互/存档/UI/音效/真实浏览器验证 |
| Phase 03 | Core Gameplay（03-A 角色/动画/战斗 → 03-B 生活模拟 → 03-C NPC/任务/昼夜 → 03-D 整合/成长/存档/性能） | `IN_PROGRESS`（03-A `VERIFIED`） | 战斗、物品、敌人、任务、NPC、成长与生活模拟首层闭环；统一架构、画质与性能长期规范 |
| Phase 04 | Launch World | `PLANNED` | 按首发规模 B 建设完整区域：大型城市、多生态、遗迹、地下城、完整任务线 |
| Phase 05 | Visual & Content Polish | `PLANNED` | 模型、材质、光照、动画、音效、UI、特效全面提质 |
| Phase 06 | QA & Optimization | `PLANNED` | 兼容性、性能、内存、长时运行、回归与可达性 |
| Phase 07 | Release | `PLANNED` | 生产构建、GitHub Pages 部署、在线验证、发布说明 |

## Phase 01 检查表（已完成）

- [x] 环境审计：工具链、硬件、浏览器、目录
- [x] 项目资产审计：初始化前为空，无既有 Everworld 代码/文档
- [x] 技术路线确认：浏览器首发，TypeScript + Vite + Three.js + WebGL2
- [x] 本地工程骨架与 Git 初始化
- [x] 11 份基础项目文档
- [x] 本地 CI 等价检查：lint / typecheck / test / build
- [x] 真实浏览器冒烟：无头 Edge、控制台零错误、WebGL2 可用
- [x] GitHub 公开仓库创建（`ghjxyc/Project-Everworld`）、`main`/`develop` 推送与追踪
- [ ] GitHub Pages 部署：留到 Phase 07（或 Phase 03 末提前做可玩预览）

## Phase 02 — Core Vertical Slice（已完成，`VERIFIED`）

### 交付

1. 正式设计约束写入 `GAME_DESIGN_DOCUMENT.md`（E/E/B/A/D 与项目定位）。
2. 工程：渲染器 + EffectComposer + 固定相机/玩家更新、输入、音频、存储、UI 状态机、`window.__EVERWORLD__` QA API。
3. 场景“星岚驿”：起伏地形、三层远山、暮色天空、水面、程序化树/草/花/石/芦苇、圆形星盘石板广场、北侧星门、三座信标、东亭、观测站、镜池木桥、六条步道、127 个碰撞体。
4. 角色与相机：程序化旅者（斗笠、披风、围巾、铜甲、提灯、刀鞘与分层动画）；第三人称越肩弹簧相机（遮挡步进、地形最低高度、滚轮缩放、指针锁 + 拖拽回退）。
5. 控制器：相机相对移动、碰撞滑移、台阶/跳跃/落地、涉水减速与深水阻挡、Shift 体力消耗与恢复。
6. 交互闭环：三信标唤醒 → 未集齐星门拒绝 → 集齐后星门完成 → 继续漫步；均有视觉、声音、HUD、存档状态变化。
7. 存档：IndexedDB + localStorage 回退、版本化数据、自动+手动存档、刷新恢复。
8. 音效：Web Audio 程序化风声/树叶/和声/脚步/涉水/信标琶音/星门和弦。
9. 验证：20 单元测试、62 项无头 Edge 端到端检查、13 张实机截图与 1 份 JSON 证据。

### 验收结果（真实测试）

- 新玩家可进入、完成序章、移动/疾行/跳跃/转视角、被碰撞阻挡、完成三信标+星门闭环并继续探索。
- 刷新后继续旅程可恢复位置、朝向、镜头、三信标与星门状态。
- 控制台错误 0；`npm run ci` 退出码 0；`npm run smoke` 62/62 通过。
- 未通过真实测试的项目不在本文写成完成（如 Firefox/Safari、真实长时帧率、移动端、联机）。

## Phase 03 — Core Gameplay（`IN_PROGRESS`；按用户确认拆分为 03-A/B/C/D）

> 用户长期规范（2026-12-29）：保留全部功能目标；每个子阶段必须产生可独立运行与验证的成果；统一状态/ECS/属性战斗/物品/任务/时间/版本存档架构；从程序化几何逐步过渡到高品质可扩展资产；建立持续真实性能监控（禁止无头 rAF 冒充）；保持长期自主开发流程。详见 `GAME_DESIGN_DOCUMENT.md` 第 6 节与 `DEVELOPMENT_RULES.md` §5.1–5.2。

### Phase 03-A — 角色、动画与战斗基础（`VERIFIED`，v0.3.0）

**已完成交付：**

1. 核心架构：`core/store.ts`、`core/ecs.ts`、`core/combat.ts`、`core/perf.ts`、`game/state.ts`、`game/save.ts` v2（含 v1→v2 迁移）。
2. 角色与战斗：`playerCombat.ts`（三段轻击连招、重击、翻滚无敌帧、软锁定、受击硬直、死亡/复活）、`character.ts` 战斗动作 + 剑/残影、`player.ts` 强制位移/速度覆盖/体力消耗、`input.ts` 新键位。
3. 敌人营地：`enemySystem.ts` ECS 驱动 2 苔铠游荡者 + 1 星辉哨兵（巡逻/警觉/追击/蓄力/收招/失衡/脱战/死亡；投射物；营地道具与碰撞；清场状态）。
4. 表现与交互：血条、敌人条、浮动伤害数字、性能面板（F3）、战斗音效、PMREM 程序化暮色环境光、`assetPipeline.ts`（GLB/DRACO/AnimationMixer 架构就绪，未接真实资产）、`app.ts` 系统整合。
5. 性能：`PerformanceMonitor` 记录帧/CPU/渲染耗时均值与 P95、draw calls、三角面、点、几何/纹理数、JS Heap 趋势、场景加载耗时；GPU timer 扩展不可用时 `null`，GPU 显存恒为 `null`；`npm run perf` 有头 1080p 采样。
6. 验证：41 单元测试；无头 Edge 90/90 端到端（Phase 02 62 项回归 + Phase 03-A 28 项）；有头 Edge 1920×1080 实测数据（见 `TEST_REPORT.md`）；证据 `docs/evidence/phase03a-*` 与 `docs/evidence/phase03a-perf-headed.json`；图形管线研究 `docs/GRAPHICS_PIPELINE_RESEARCH.md`。

**本子阶段未做（按计划留给后续）：** 物品/背包/制作/生活模拟（03-B）、NPC/任务/昼夜（03-C）、成长与正式性能优化（03-D）、真实高模 GLB 资产替换（管线已就绪）。

### Phase 03-B — 背包、采集、制作与生活模拟（下一子阶段，`PLANNED`）

- 资源节点（星辉草/矿石/木材）与重生计时；物品定义/背包/装备栏；工作台配方链（采集物 → 药剂/灯油/护符）；休息与生活节奏；全部进入版本化存档（升至 v3 并提供 v2→v3 迁移）。
- 复用统一 store/ECS/属性系统，不引入强耦合的独立状态副本。

### Phase 03-C — NPC、任务、昼夜与世界模拟（`PLANNED`）

- 可对话 NPC（驿站守望者）、短任务链（探索→采集→战斗/交付）与奖励支线；任务状态持久化；昼夜/环境时段循环与世界状态联动。

### Phase 03-D — 系统整合、成长、存档与性能优化（`PLANNED`）

- 成长曲线与系统联动；全量存档迁移测试；跨子阶段端到端回归；真实性能采样驱动的优化（实例化/LOD/分包等）；最终 Phase 03 验收。

### 阶段验收基线

- 单元测试覆盖战斗伤害公式、玩家战斗状态机、资源/制作/任务/存档状态；测试数不少于 40（03-A 已达 41）。
- 无头 Edge 端到端脚本覆盖：探索回归 + 战斗/敌人/闪避/受击/营地清场/存档恢复/性能链路；后续子阶段扩展采集→制作→NPC 任务→昼夜→刷新恢复。
- 有头浏览器真实渲染性能采样：记录 draw calls、三角面、CPU/渲染/帧间隔均值与 P95、GPU 帧时间（可得时）、JS Heap 长时变化、场景加载耗时；GPU 显存明确标记不可得。
- 保持控制台 0 错误、`npm run verify` 退出码 0、截图与 JSON 证据齐全。

## Phase 04 — Launch World（`PLANNED`）

按首发规模 **B 完整区域**建设：一座大型城市（东西方分区与功能街区）、多个生态区域、遗迹群、地下城、完整主线与支线任务线。原则：每个区域有独立的美术/光照/音景/敌人/资源组合，避免同一模板复制；复用 Phase 03 已稳定的系统与存档结构。

## Phase 05 — Visual & Content Polish（`PLANNED`）

- 角色/植被/建筑程序化资产升级为电影感写实目标；材质细节、布料/水面/天空、后处理、UI 动效统一。
- 环境音分层、配乐与动态音乐；性能与画质档位。

## Phase 06 — QA & Optimization（`PLANNED`）

Chromium/Firefox/Safari、桌面分辨率矩阵、内存曲线、长时运行、可达性（色弱/字号/键位重绑）、回归与兼容降级。

## Phase 07 — Release（`PLANNED`）

GitHub Pages 生产部署、在线地址实测、隐私/许可清单（`THIRD_PARTY_NOTICES`）、发布说明与已知问题。

## 路线图变更记录

- 2026-12-29：创建初始路线图。Phase 01 本地基线完成；远程仓库因可见性待确认而阻塞；推荐 Phase 02。
- 2026-12-29：GitHub 公开仓库 `ghjxyc/Project-Everworld` 建立并推送；五项设计 E/E/B/A/D 正式确认写入 GDD；Phase 02 Core Vertical Slice 完成并通过 20 单元测试 + 62 项真实浏览器检查；Phase 01/02 标为 `VERIFIED`，进入 Phase 03 Core Gameplay 方案。
- 2026-12-29：用户确认 Phase 03 拆分为 03-A/03-B/03-C/03-D 与长期架构/画质/性能/自主开发规范；Phase 03-A（角色、动画与战斗基础）完成：41 单元测试、90/90 无头端到端、有头 1080p 性能采样，版本升至 `0.3.0`；下一子阶段 Phase 03-B。