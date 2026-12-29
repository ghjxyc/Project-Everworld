# Project Roadmap

> 原则：先建立完整、可靠、可玩的核心体验，再扩大世界规模。阶段可依据实测结果调整，但重大方向调整必须经用户确认。Phase 02 已明确是技术与体验样板，不是最终规模上限。

## 总目标

交付一个可通过浏览器直接进入并游玩的原创 3D 开放世界游戏：东西方幻想融合、具有统一世界观、可持续扩展的区域/角色/任务/系统，以及完整探索、冒险、战斗、剧情、成长与生活模拟体验。

## 阶段总览

| 阶段 | 名称 | 状态 | 目标 |
| --- | --- | --- | --- |
| Phase 01 | Environment Audit & Project Initialization | `VERIFIED` | 环境审计、工程骨架、文档、CI、GitHub 初始化 |
| Phase 02 | Core Vertical Slice | `VERIFIED` | 星岚驿核心闭环：控制/相机/场景/碰撞/交互/存档/UI/音效/真实浏览器验证 |
| Phase 03 | Core Gameplay（03-A 角色/动画/战斗 → 03-B 生活模拟 → 03-C NPC/任务/昼夜 → 03-D 整合/成长/存档/性能） | `VERIFIED`（03-A/03-B/03-C/03-D 全部完成） | 战斗、物品、敌人、任务、NPC、成长与生活模拟首层闭环；统一架构、画质与性能长期规范 |
| Phase 04 | Content Depth First（04-0 Pages → 04-A 湿地 → 04-B 敌人/掉落/强化/里程碑 → 04-C 叙事/日常 → 04-D 发布） | `IN_PROGRESS`（04-0/大纲/04-A `VERIFIED` 本地；04-B/04-C `PLANNED`） | 内容纵深与单区域扩展验证（沉星渡湿地），存档 v6，版本目标 v0.7.0 |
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

### Phase 03-B — 背包、采集、制作与生活模拟（`VERIFIED`，v0.4.0）

**已完成交付：**

1. 物品/配方数据与事务式背包：`items.ts`（6 物品 + 3 配方）、`inventory.ts`（12 格、堆叠/转移/丢弃/装备/原子制作/清洗）、`lifeData.ts`（7 节点 + 2 站点 + 重生/灯油常量）。
2. 采集与生活场景：`resourceNodes.ts`（星辉草 ×3 / 星铁矿 ×2 / 沉霜木 ×2，含耗尽/重生、提示、通道、浮字、静态合批、共享 ECS）、`lifeStations.ts`（星岚工坊与驿火休憩处，含烘焙、动态火光、点光、碰撞）。
3. 物品使用与战斗联动：药剂 +45 HP、灯油 90 s 提灯强化（PointLight 0.9/4.6→13.5/12.5 + HUD 倒计时）、护符防御 +3/生命上限 +10（派生属性 + `setMaxHp` + `mitigateDamage`；真实近战 9→8）。
4. 操作与界面：`B` 背包、`Esc` 关闭；背包 12 格/装备栏/详情/操作按钮/属性面板；工作台配方/材料/缺料/满包/进度；休息打坐与闪光；新增生活音效。
5. 存档 v3：背包/装备/耗尽节点/灯油/休息/制作/采集计数持久化 + v1/v2→v3 迁移 + 清洗/损坏回退。
6. 验证：Vitest 8 文件 **71** 项（+30）；无头 Edge **173/173** 端到端（历史回归 + 45 项 03-B）；有头 Edge 1920×1080 5 阶段真实采样（217–240 fps、frame p95 4.3 ms、calls 394–632、sceneLoad 2645.7 ms、GPU timer/显存 null）；`docs/evidence/phase03b-*`（48 张截图 + smoke JSON + perf JSON），历史证据未覆盖。

**本子阶段未做（按计划留给后续）：** 完整昼夜/NPC/任务/世界模拟（03-C）、成长曲线与最终性能优化（03-D）、真实 GLB/PBR 高品质资产替换。

### Phase 03-C — NPC、任务、昼夜与世界模拟（`VERIFIED`，v0.5.0）

**已完成交付：**

1. **世界时间核心与存档 v4（C1）**：`worldTime.ts` 纯时钟（`day/minuteOfDay/timeScale`，默认 0.8 分/秒、范围 0.05–10、起始第 1 日 17:30、四时段 dawn 05–07 / day 07–17 / dusk 17–19:30 / night 19:30–05）；仅 `mode==='playing' && overlays.size()===0` 推进；休息完成推进 120 游戏分钟；HUD `#world-clock`；存档 `SAVE_VERSION=4`，v1/v2/v3→v4 迁移与清洗；`worldTime.test.ts` 10 项、`save.test.ts` 扩至 16 项。
2. **昼夜环境（C2）**：`timeOfDay.ts` 连续调色（17:30 精确等于 03-B 暮色配方）；`sky.ts` 动态太阳/天空/云/雾/水/星点/浮尘；`structures.ts` 夜间灯柱/石灯/亭灯与 `lampFactor`；`audio.ts` 夜间环境层；`app.ts` ~7 Hz 采样写曝光/Bloom/环境；`timeOfDay.test.ts` 9 项。
3. **统一 Overlay 栈与 NPC/对话（C3）**：`overlay.ts` 单一互斥栈（open/嵌套 push/LIFO/top/size）；`npcData.ts` 3 NPC（岑岚 keeper、闻砚 artisan、云朔 ranger）四时段确定性日程与往返路径；`npcSystem.ts` 程序化人形、共享 ECS（`transform/npc/schedule`）、动态碰撞、夜间提灯；`dialogues.ts` 数据树/状态机/动态选项与接取/交付动作；`npcs.talked` 持久化；HUD `#quest-tracker`、`#btn-hud-quest-log`、`#dialogue-screen`、`#quest-log-screen`；`overlay.test.ts` 5 项、`npcData.test.ts` 9 项、`dialogue.test.ts` 12 项；`handlePlayerAttackHit` 改用 `getDerivedAttributes()`（原 KI-18 关闭）。
4. **任务链与世界模拟（C4）**：`quests.ts` 纯状态机（`ember` 驿火重燃、`highland` 高地驱扰、`night` 夜巡星岚，前置链 ember→highland→night）；`syncQuestWorld()` 5 Hz 投影背包/阶段/提灯/位置/营地并在 `persistGame` 前强制同步；交付/奖励原子幂等、满包整单拒绝且回滚对话；HUD 追踪与 `L` 星岚札记；`quests.test.ts` 20 项。
5. **整合验证与收尾（C5）**：Vitest 14 文件 **142** 项（+71）；Phase 03-C E2E `browser-phase03c-e2e.mjs` **73/73**；历史回归 `browser-phase03c-regression.mjs` **173/173**；有头 1080p `perf-phase03c.mjs` 6 阶段（worldSimulation + 30 s 跨时段 longRun）实测 221–240 fps、frame p95 4.3 ms（idle 首测 8.3 ms）、sceneLoad 2144.5 ms、GPU timer/显存 `null`；版本 `0.5.0`；全部文档与 `phase03c-*` 证据（E2E 18 张 + 回归 43 张 + 有头 6 张 + 3 份 JSON），旧证据未改动。

**本子阶段未做（按计划留给 Phase 03-D/后续）：** 成长/熟练度、完整装备词缀、经济/商店、天气/季节、跨子阶段最终性能优化（Draw Calls 实例化/单 chunk 拆分/sceneLoad）、真实 GLB/PBR 高模替换、扩图与 GitHub Pages 部署。

#### 原建议计划（已全部落地，保留作追溯）

> 用户长期自主规划要求：完成 03-B 后主动提出 03-C 最合理实施计划，不改变已确认核心定位；以下为当时的推荐计划，实际实现以上方交付列表为准。

#### C1 — 世界时间核心与存档 v4（优先，一切昼夜/日程/任务的时间基座）

- **内容**：`worldClock{day, minuteOfDay}`（如 1 现实秒 = 2 游戏分钟，1 游戏日 = 12 现实分钟，起始 17:30 暮色与现有美术衔接）；纯函数 `advanceClock`、时段划分（dawn 05–07 / day 07–17 / dusk 17–19 / night 19–05）、`timePhaseChanged` 事件；休息完成挂点推进 2 游戏小时；HUD 时钟/时段显示；QA `setWorldClock/getWorldClock` 仅用于测试布景。
- **存档 v4**：新增 `worldClock`（及为 C3/C4 预留的 `quests`、`npcs` 结构），v1/v2/v3→v4 自动迁移默认 第1日 17:30；清洗非法 day/minute（夹取/取模），保留 03-B 背包/生活/战斗字段。
- **为什么先做**：C2 环境、C3 NPC 日程、C4 任务与世界模拟全部依赖统一时钟和可持久化状态；先定数据契约可避免各系统各自计时导致耦合；独立可验证（纯函数单测 + 时钟推进/休息跳跃/刷新恢复 + v3→v4 迁移）。

#### C2 — 昼夜循环与环境时段表现

- **内容**：把 `sky.ts` 中固定暮色参数抽为 `timeOfDay.ts` 纯函数调色（天空渐变/太阳方向与色温/半球与平行光强度/雾色/曝光/水面色），按时间连续驱动；灯柱与驿站灯笼在黄昏/夜晚自动点亮、清晨熄灭；角色提灯/灯油在夜间更有实际照明价值（保持既有 `lanternBoost` 链路）；夜空空尘、星点与夜间环境音层；保持 PMREM 环境光衔接（建议相位切换时切换预烘焙的 4 张低分辨率 PMREM 或在 boot 后异步生成，避免每帧重建）。
- **依赖/验证**：依赖 C1；单测覆盖时段映射/颜色范围/边界单调；浏览器白昼、黄昏、夜晚三时段截图与真实设置时钟 QA；有头 1080p 分时段采样，确认 calls/帧时间不退化、夜间 HUD 可读、Bloom 不过曝。

#### C3 — 可对话 NPC 与对话系统

- **内容**：在星岚驿添加 2–3 名程序化角色（核心为**驿站守望者**，可配工坊匠人与夜巡旅人），沿用东方/西境融合服饰风格，加入共享 ECS（`transform + npc + schedule`）与静态碰撞；靠近显示“交谈”提示，按 `E` 打开对话 UI（说话人名、逐句推进、分支选项/接受/结束，沿用墨绿—石青—旧金令牌）；基础日程（守望者夜间回驿火旁、白天巡视广场）；对话/日程状态进入 store 与存档。
- **架构**：把当前背包/工作台两个面板开关整理为统一 overlay 栈/状态（`none | inventory | station | dialogue`），消除多面板争抢 `Esc`/指针锁/输入冻结的隐患；对话数据纯数据驱动、条件函数可单测；NPC 交互并入现有提示路由，不与采集/站点/信标冲突。
- **验证**：对话推进/选项/关闭与输入恢复；NPC 日程随时钟切换且重载恢复；不干扰 03-B 采集/制作与 03-A 战斗；画面与性能采样。

#### C4 — 任务链、事件与世界模拟

- **内容**：轻量事件层（`itemGained/itemCrafted/restCompleted/enemyDefeated/npcTalked/timePhaseChanged`，由现有提交点发出，不侵入规则函数）；纯函数任务状态机（`available → active → completed/failed`，步骤类型：talk / gather / craft / deliver / defeat / rest / timePhase）；短任务链 3 条左右，串起已实现系统：
  1. **驿火重燃**（教学/生活）：与守望者交谈 → 采集星辉草 → 制作灯油 → 在驿火休憩 → 回报；串联 03-B 新循环。
  2. **高地驱扰**（战斗）：清掉星风营地敌人 → 向守望者回报；复用 03-A 战斗与 `campCleared`。
  3. **夜巡星岚**（昼夜）：在夜晚与守望者/灯柱交互或携带提灯巡查一处地标 → 回报；让昼夜有实际玩法落点，不做失败惩罚。
  奖励仅用现有物品/配方/世界 flag（避免引入独立货币或成长数值，成长留 03-D）；HUD 任务追踪与任务日志（建议独立 `L` 键或背包内页签，避免与现状轻击 `J` 冲突）；世界模拟范围受控：NPC 日程、夜晚灯火/星辉草微光、任务阶段驱动的环境/NPC 反应，不扩图、不做天气灾害。
- **验证**：任务状态机/条件/重复交付/顺序错乱/存档中途恢复单测；E2E 从新游戏真实对话→采集→制作→休息跨夜→战斗/回报→任务完成→刷新恢复；v3→v4 迁移；不破坏信标/星门主线。

#### C5 — 整合验证、性能与文档收尾

- 全量回归：Vitest 新增 ≥20 项（时间/任务/对话/日程/v4 迁移）+ 扩展无头 E2E 覆盖完整任务链与昼夜；有头 1920×1080 分别在白昼/黄昏/夜晚与 NPC/任务 UI 下采样，重点观察 sceneLoad、Draw Calls、三角面、帧间隔 p95、Heap 与夜间灯光开销；更新全部文档、提交、推送、合并 `develop`/`main` 并核验 Actions。
- 可提前解决的架构问题：统一 overlay 管理；事件总线轻量实现；`timeOfDay` 纯函数化；`handlePlayerAttackHit` 改用派生属性（同时为 03-D 攻击型装备铺路）；把场景加载构建拆分/延迟初始化纳入 C5 或 03-D 首项。

#### 推荐顺序与依赖

`C1 时钟/存档 v4` → `C2 昼夜环境`（依赖 C1）→ `C3 NPC/对话/overlay`（依赖 C1；可与 C2 并行设计但顺序开发以便单点验证）→ `C4 事件/任务/世界模拟`（依赖 C1–C3）→ `C5 整合/回归/性能/文档`（依赖全部）。

#### 主要风险与质控

| 风险 | 质控 |
| --- | --- |
| 动态光照/天空/夜间点光拖慢帧率或过曝 | 纯函数调色 + 分时段有头 1080p 真实采样；避免每帧分配/重建 PMREM；Bloom/曝光 clamp |
| 多面板（背包/工作台/对话/暂停）Esc 与输入锁冲突 | 统一 overlay 状态机 + 各面板开关回归测试 |
| 任务状态与存档不一致、重复领奖 | 纯函数任务状态机 + 事件幂等 + 完成/领奖一次提交 + 中途刷新/异常存档测试 |
| 存档 v4 迁移破坏 03-B 字段 | 迁移链 v1→v2→v3→v4 全版本单测 + 浏览器注入迁移；保存前清洗 |
| 时钟被反复休息跳过或测试不确定 | 休息固定推进 2 游戏小时有上限；时间纯函数可注入/QA 设定；E2E 不依赖真实等待 |
| 场景加载时间已在 03-B 升至 2.65 s | 03-C 控制新资源初始化成本；PMREM 预烘焙延迟/异步；把 sceneLoad 优化列为 C5/03-D 指标 |
| NPC/任务扩张成开放世界量产 | 本阶段只星岚驿内 2–3 NPC、3 条短任务链，不新增区域，保持垂直切片 |

#### 为后续完整开放世界（Phase 04）做的准备

- 时间/事件/任务/NPC 接口数据驱动、可配置、可迁移，后续区域只需新增数据表与实体，不重写核心；overlay/对话/任务 UI 可复用于城市 NPC 与阵营任务；存档版本链支撑内容扩充；昼夜参数化支撑不同生态时段氛围；本次不扩图、不提前堆叠经济/势力/天气等未验证系统。

### Phase 03-D — 成长系统、装备扩展、存档整合与性能优化（`VERIFIED`（本地），v0.6.0）

**实际交付摘要**（详见 `PHASE_03D_REPORT.md`）：
- D1：`src/game/proficiency.ts` 三线熟练度 Lv.1–10（阈值 `[0,50,120,210,320,450,600,770,960,1170]`）、一次性事件 + 前缀事件 + 每日重复上限 30/48/60、`awardProficiency` 幂等、`sanitizeProficiency`；`getDerivedAttributes()` 合并装备与熟练度；修复 `PlayerController.maxStamina` 派生体力上限链路。
- D2：`equipment = { weapon, charm }` 双槽；5 种确定性词缀；新增逐风长剑 / 星辉短剑 / 霜纹护符与 3 配方（工坊 6 配方）；物品详情词缀/对比/已装备与武器栏按钮；真实伤害与属性验证。
- D3：`SAVE_VERSION = 5`，`proficiency` 切片，v1–v4 连续补齐 + 清洗；跨系统钩子（信标/星门/地标/任务/营地/击杀/采集/制作）；v1/v3/v4 注入迁移、篡改 v5 清洗、损坏拒绝。
- D4：`scripts/perf-phase03d.mjs`（有头 1080p 7 阶段 + 62 s 长跑）与 `probe-phase03d.mjs`；静态刚体合批 `renderBatch.ts` 接入 structures/npcSystem/enemySystem/character（默认视角 Draw Calls 1166→811、阴影投射体 339→204、网格 551→387、几何体 543→379、可见三角面 339,506 不变）；`three-vendor` 与应用分块；三份有头证据 baseline/after/after-run2；GPU 帧时间/显存 `null`；fps 受 240 Hz vsync 与外部负载影响无可信提升结论（如实记录）。
- D5：本地 `npm run ci` 通过（ESLint 0 / tsc 0 / Vitest 18 文件 186 项 / Build 成功）；`npm run smoke` 88/88；`npm run regression` 173/173；文档（`PHASE_03D_REPORT.md`、`PHASE_04_PLAN.md`、`docs/SAVE_SYSTEM.md`、`docs/PERFORMANCE.md` 等）；Git 分支流 `feature/phase03d-growth-performance → develop → main` 与远程 CI 结果见报告 §8。
- 未包含：天气/季节、掉落/强化、NPC 关系、第二区域、货币经济、触控/移动端、GitHub Pages 部署、人工完整试玩（见 `KNOWN_ISSUES.md` KI-25/26/27 与 `PHASE_04_PLAN.md`）。

> 以下为启动 03-D 前的原建议计划，保留作历史记录（实际实现与计划一致，唯角色成长模块命名为 `proficiency.ts` 以避免与既有世界目标 `progression.ts` 冲突）。

**目标**：在 03-C 已稳定的统一状态/ECS/属性/物品/任务/时间/存档架构上完成“系统整合与品质收口”，不扩图、不堆孤立功能，重点让既有系统产生长期成长动力并把性能/资产底座做实，为 Phase 04 完整区域做准备。

#### 推荐开发顺序与依赖

1. **D1 — 成长数据契约与熟练度闭环**（依赖 03-A 战斗、03-B 生活、03-C 任务）：在 `GameState` 增加版本化 `progression` 切片（如探索/战斗/生活三类经验或熟练度等级），由现有事件点（信标/营地清场/采集/制作/任务完成）投影累积；等级只通过现有 `deriveAttributes` 产生小幅属性修正（生命/防御/体力/采集效率等），不另建并行数值系统；新增 `progression.ts` 纯函数与单测；HUD 轻量等级显示。
2. **D2 — 装备/物品扩展与战斗闭环**（依赖 D1）：在现有 `inventory.ts` 基础上支持少量可扩展装备槽（武器/护符）与确定性词缀（先固定表而非随机刷词，避免不可复现）；所有攻击/防御修正经 `deriveAttributes` 进入 `handlePlayerAttackHit` 与敌方减伤；保持存档清洗与事务一致性；补战斗/装备/存档测试。
3. **D3 — 全量存档迁移与跨系统整合**（依赖 D1–D2）：`SAVE_VERSION=5`，实现 v1→v2→v3→v4→v5 全链迁移与清洗；集成回归（战斗→生活→任务→昼夜→成长→装备→刷新恢复）；补跨系统 E2E（成长获取、装备效果、v1/v3/v4 迁移、异常存档）。
4. **D4 — 真实采样驱动的性能优化**（依赖全部功能稳定）：针对 03-C 实测重点：默认视角 Draw Calls 1180（灯柱/石灯/NPC 实例化或合批、可见性/阴影 cast 优化）；单 chunk 838 kB 拆分（动态 import 场景/UI 或 vendor 分包）；`sceneLoadMs` 2144 ms（延迟初始化/预构建程序化几何）；延长有头 1080p 长跑到 ≥60 s 观察 Heap 与跨时段；所有改动前后同条件复测并保留证据 `phase03d-*`。
5. **D5 — 文档、Git 与阶段验收**：更新全套文档、CHANGELOG/TEST_REPORT/KNOWN_ISSUES/ASSET_MANIFEST，提交推送 `feature/phase03d-* → develop → main`，核验 Actions 与远程状态，提出 Phase 04 准备建议。

#### 为什么下一步做这些

- 03-A/B/C 已打通“探索→战斗→采集→制作→任务→昼夜→存档”的完整垂直切片；当前最大缺口是**长期成长动力**（玩家变强路径）与**性能/包体债务**（Draw Calls、单 chunk、sceneLoad），而不是继续加系统数量。
- 成长与装备必须复用现有属性/战斗公式与事务规则，否则后续扩区会出现多套数值与无法迁移的存档；因此先 D1 数据契约、再 D2 装备、再 D3 迁移，顺序不可倒置。
- 性能优化放在功能稳定后的 D4，避免优化后又被 D1–D3 新功能推翻；但架构上提前避免新增每帧分配/独立计时器/绕过合批的静态物件。

#### 技术风险与质量控制

| 风险 | 质控 |
| --- | --- |
| 成长数值破坏战斗平衡或形成不可迁移的旁路体系 | 只改 `deriveAttributes` 输入；纯函数单测覆盖边界；E2E 真实伤害对比；数值保持小步基线 |
| 装备词缀随机导致测试/存档不可复现 | 先用确定性词缀表与种子；`sanitizeInventory` 校验；失败回滚事务 |
| v5 迁移破坏 v1–v4 旧档 | 全版本迁移单测 + 浏览器注入 v1/v3/v4；损坏存档安全拒绝；保存前强制同步投影 |
| 性能优化改坏合批/画面 | 每项优化单独提交、同机有头 1080p 前后对比、`phase03d-*` 新证据；保留旧 `phase03c-*` 证据 |
| 范围膨胀到开放世界量产 | 本阶段只在星岚驿垂直切片内；不新增区域/敌人种类/货币商店；重大方向变更先报告用户 |

#### 为完整开放世界（Phase 04）做好准备

- 数据驱动（`items/lifeData/npcData/dialogues/quests/progression`）与版本化存档链使新区域可只加数据表与实体；统一 overlay/对话/任务 UI 可直接复用于城市 NPC 与阵营任务；性能优化沉淀的实例化/分包/加载方案支撑后续区域与资产扩容；图形管线 `assetPipeline.ts` 与 `docs/GRAPHICS_PIPELINE_RESEARCH.md` 保持就绪，待 D4/Phase 05 接入原创/合规高品质 GLB/PBR 资产。

### 阶段验收基线

- 单元测试覆盖战斗伤害公式、玩家战斗状态机、资源/制作/任务/存档状态；测试数不少于 40（03-A 已达 41）。
- 无头 Edge 端到端脚本覆盖：探索回归 + 战斗/敌人/闪避/受击/营地清场/存档恢复/性能链路；后续子阶段扩展采集→制作→NPC 任务→昼夜→刷新恢复。
- 有头浏览器真实渲染性能采样：记录 draw calls、三角面、CPU/渲染/帧间隔均值与 P95、GPU 帧时间（可得时）、JS Heap 长时变化、场景加载耗时；GPU 显存明确标记不可得。
- 保持控制台 0 错误、`npm run verify` 退出码 0、截图与 JSON 证据齐全。

## Phase 04 — Content Depth First（`IN_PROGRESS`，用户确认方案 A，大纲见 `PHASE_04_OUTLINE.md`）

原路线图把 Phase 04 称为 Launch World（大型城市/多生态/地下城完整区域）。基于 v0.6.0 真实状态复盘，**先做内容纵深与可玩闭环（v0.7.0，存档 v6）**，而不是直接跳到完整区域量产：
- 方案 A：04-0 GitHub Pages 在线试玩入口 → 04-A 第二小区域「沉星渡湿地」 → 04-B 敌人变体、确定性掉落表与工坊强化、渡灯坠、熟练度里程碑奖励 → 04-C 叙事分支/环境叙事、2 条日常委托 → 04-D 全量验收与发布 + 人工试玩清单。
- 备选方案 B（在线可分发与触控/手柄适配）与方案 C（沙盒深化）保留为后续候选，详见 `PHASE_04_PLAN.md`。
- 大型城市、多生态区域、地下城、完整主线/支线仍为长期目标（Phase 05+），需在 04 验证单区域扩展管线后再扩大规模。

### Phase 04-0 — GitHub Pages 在线试玩（`VERIFIED`）

- Pages 已上线 `https://ghjxyc.github.io/Project-Everworld/`；`pages.yml` 在 main push/manual 运行 `npm run ci` 后部署 dist；旧构建线上探针证据 `docs/evidence/phase04-pages-live.json` 与 2 张截图（`phase04-pages-live-*`）。

### Phase 04 大纲修订（`VERIFIED`）

- `PHASE_04_OUTLINE.md` 升为 v0.7.0-r1，纳入用户确认的五项修订：旧档 `gateCompleted` 不降级（v1–v5 原 true 保留）、保留 `proficiency.ts` 现有逐级加成并叠加 04-B 里程碑（§4 Lv1–Lv10 累计表与属性平衡复核）、渡灯坠全局唯一（丢失后生活 Lv10 配方 `recipe-ferry-charm` 重制）、统一水深计算/碰撞/涉水速度/舆图表现、GDD 版本适用说明同步。
- 提交：`feature/phase04-outline-revision` `c799ae4` → `develop` `4751768` → `main` `3b9b49f`。

### Phase 04-A — 沉星渡湿地（`VERIFIED` 本地；v0.6.0 / 存档 v6 / 快照 `phase04a-wetland`）

**已完成交付：**
1. 配置与关卡：`WETLAND_BOUNDS/SPOTS/DECKS`、6 条湿地路径、第四信标 `wetland`（独立于星门）、`GATE_BEACON_IDS/COUNT=3`。
2. 地形/水深/碰撞：湿地高度场（中心浅潭、浅滩、7 深水坑、POI/采集台地）、统一 `waterDepthAt/isDeepWater/waterSpeedMultiplier`、`deckHeightAt`、`structureOffsetAt`、联合可行走区域与边界投影、玩家连续减速/禁冲刺/0.88 m 深水阻挡。
3. 场景：176×216 地形 + 南移远山、`sunken-wetland-water` 水面、`createWetlandStructures` 9 个合批网格（牌坊/古渡口/沉船/石碑/灯柱/航簿/栈道/营地/落星台残塔/木桩）、`wetland-reeds` 680 簇与 `wetland-sedge` 3600 簇 InstancedMesh。
4. 玩法基础：采集节点 `herb-4/ore-3/ore-4` 与材料 `sunken-sand`、扩展舆图（半径 122、水深着色、新地标、目标方向箭头）、第四信标独立激活、存档 v6 基础切片与 v1–v6 兼容。
5. 验证：Vitest 19 文件 205 项；E2E 26/26；全量回归 173/173；有头 1080p 8 阶段（idle 833 calls / 870,598 tris，上限 933/878,000；wetland 216 / 338,266；Heap +5.64 MB 观察；GPU null）；证据 `phase04a-*`。
6. 未包含（留 04-B/04-C）：敌人变体/掉落、沉星砂强化 0–3、渡灯坠唯一制作/装备、熟练度里程碑奖励、NPC 分支对话、2 条日常委托、5 处环境叙事交互。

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
- 2026-12-29：Phase 03-B（背包、采集、制作与生活模拟）完成：物品/背包/装备、三类 7 节点采集与重生、工作台三配方链、药剂/灯油/护符接入属性与战斗、驿火休息与自动存档、存档 v3 与 v2→v3 迁移；71 单元测试（+30）、173/173 无头 E2E、有头 1080p 5 阶段采样；版本升至 `0.4.0`；提出 Phase 03-C C1–C5 建议计划。
- 2026-12-29：Phase 03-C（任务、NPC、昼夜与世界模拟）完成并验证：世界时钟与存档 v4、连续昼夜环境与夜间灯火、统一 overlay 栈、3 位日程 NPC 与对话、3 条任务链与任务札记/追踪；142 单元测试（+71）、73/73 专用 E2E、173/173 历史回归、有头 1080p 6 阶段采样（221–240 fps、sceneLoad 2144.5 ms、GPU timer/显存 null）；版本升至 `0.5.0`；提出 Phase 03-D 建议计划（D1–D5）。
- 2026-12-29：Phase 03-D（成长系统、装备扩展、存档整合与性能优化）本地完成：三线熟练度 Lv.1–10、双槽装备与确定性词缀（6 装备 + 6 配方）、存档 v5（v1–v4 连续迁移 + 清洗）、静态刚体合批（idle Draw Calls 1166→811、阴影投射体 339→204、可见三角面不变）、vendor/app 分包、62 s 有头长跑；18 文件 186 单测、88/88 专用 E2E、173/173 历史回归、三份有头性能证据；版本升至 `0.6.0`；重写 Phase 04 启动建议（`PHASE_04_PLAN.md`：内容纵深 / 在线可分发 / 沙盒深化三方案，推荐内容纵深）。
- 2026-12-29：04-0 GitHub Pages 上线并完成旧构建线上探针；用户确认方案 A 与 Phase 04 大纲五项修订，`PHASE_04_OUTLINE.md` 升 v0.7.0-r1（`c799ae4` → develop `4751768` → main `3b9b49f`）；Phase 04-A 沉星渡湿地完成本地验证：地形/统一水深/联合边界、水面、9 网格环境建筑、680+3600 簇芦苇、古渡口/残塔/第四信标、3 采集节点与沉星砂、扩展舆图、存档 v6（兼容 v1–v5）、19 文件 205 单测、E2E 26/26、回归 173/173、有头 8 阶段（idle 833 calls / 870,598 tris、wetland 216 / 338,266、Heap +5.64 MB 观察）；版本保持 `0.6.0`，待 04-B/04-C 完成后升 `0.7.0`。