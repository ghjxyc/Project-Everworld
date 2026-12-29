# Task Board

- 更新时间：2026-12-29 16:06（Asia/Shanghai）
- 当前阶段：Phase 03-C — NPC、任务、昼夜与世界模拟（`VERIFIED`，v0.5.0，已合并 main）→ Phase 03-D 规划

## Phase 01

| ID | 任务 | 状态 | 证据 / 备注 |
| --- | --- | --- | --- |
| P01-01 | 环境审计（工具链、硬件、浏览器、目录） | `VERIFIED` | `docs/ENVIRONMENT_AUDIT.md` |
| P01-02 | 项目资产审计（本地、GitHub、历史记录） | `VERIFIED` | 初始化前目录为空；无既有 Everworld 仓库与文档 |
| P01-03 | 技术路线确认与最小工程骨架 | `VERIFIED` | Vite + TypeScript + Three.js；启动基线页已由 Phase 02 替换 |
| P01-04 | 建立基础文档体系 | `VERIFIED` | 本仓库全部基础文档 |
| P01-05 | 配置本地自动化质量门 | `VERIFIED` | `npm run verify` / `npm run ci` 退出码 0 |
| P01-06 | 本地 Git 初始化与基线提交 | `VERIFIED` | `e000684`（main）、`3130773`（develop 基线） |
| P01-07 | 创建 GitHub 公开仓库 `ghjxyc/Project-Everworld` | `VERIFIED` | Public；remote id `1516072932`；用户确认公开 |
| P01-08 | 推送远程并配置分支追踪 | `VERIFIED` | `main`/`develop` 均追踪 `origin/*`；Actions 运行已检查（见 TEST_REPORT §6） |
| P01-09 | Phase 01 阶段汇报 | `VERIFIED` | 已交付；后续阶段继续沿用自主开发原则 |
| P01-10 | GitHub Pages 部署 | `PLANNED` | 留至 Phase 07（或 Phase 03 末提前部署可玩预览） |

## Phase 02 — Core Vertical Slice

| ID | 任务 | 状态 | 证据 / 备注 |
| --- | --- | --- | --- |
| P02-01 | 确认五项正式设计并写入 GDD | `VERIFIED` | `GAME_DESIGN_DOCUMENT.md`：E/E/B/A/D 全文 + 项目定位 |
| P02-02 | 游戏循环、渲染器、后处理、输入、越肩相机、玩家控制器 | `VERIFIED` | `app.ts`、`input.ts`、`camera.ts`、`player.ts`、`character.ts`；62 项冒烟覆盖移动/疾行/跳跃/视角 |
| P02-03 | 星岚驿 3D 场景、地形、光照氛围、建筑、植被 | `VERIFIED` | `world.ts`、`sky.ts`、`nature.ts`、`structures.ts`、`textures.ts`；截图 `phase02-*.png` |
| P02-04 | 碰撞、涉水、三信标与星门完整目标链 | `VERIFIED` | `core/collision.ts`、`structures.ts`、`progression.ts`；实测基座阻挡、未集齐拒绝、完成与继续漫步 |
| P02-05 | UI（标题/序章/HUD/暂停/完成）、状态、IndexedDB 存档与恢复 | `VERIFIED` | `ui.ts`、`minimap.ts`、`storage.ts`、`save.ts`；实测刷新后恢复位置/镜头/进度/视觉 |
| P02-06 | 单元测试、真实浏览器端到端冒烟、截图证据 | `VERIFIED` | 20 单元测试通过；`scripts/browser-smoke.mjs` 62/62 通过；13 张截图 + `phase02-smoke.json` |
| P02-07 | 独立审查、视觉/过曝/性能修正、文档更新与阶段汇报 | `VERIFIED` | 修复 shader 保留字、阴影类型、Bloom 过曝、广场与远山质量；本文档与提交 `b8edf5a` 及收尾提交 |
| P02-08 | 合并 `feature/phase02-core-slice` → `develop` → `main` 并推送、核验 Actions | `VERIFIED` | `develop` `887a255`、`main` `b901e91`；GitHub Actions #1–#6 均 success |

## Phase 03-A — 角色、动画与战斗基础（v0.3.0）

| ID | 任务 | 状态 | 证据 / 备注 |
| --- | --- | --- | --- |
| P03A-01 | 统一状态 store、轻量 ECS、属性/伤害公式、性能监控核心模块 | `VERIFIED` | `src/core/store.ts`、`ecs.ts`、`combat.ts`、`perf.ts`、`src/game/state.ts`；`tests/core.test.ts` 12 项 |
| P03A-02 | 玩家战斗控制器：三段轻击连招、重击、翻滚无敌帧、软锁定、受击/死亡/复活 | `VERIFIED` | `playerCombat.ts`、`character.ts`、`player.ts`、`input.ts`；`tests/playerCombat.test.ts` 7 项；浏览器实测 J/K/F |
| P03A-03 | 敌人营地与 ECS AI：2 苔铠游荡者 + 1 星辉哨兵、投射物、清场状态 | `VERIFIED` | `enemySystem.ts`；浏览器实测警觉/追击/近战伤害/连招击杀/三敌清场 |
| P03A-04 | 战斗 UI/反馈/音频：血条、敌人条、伤害数字、性能面板、战斗音效 | `VERIFIED` | `ui.ts`、`index.html`、`style.css`、`audio.ts`；截图 `phase03a-*.png` |
| P03A-05 | 存档 v2 与 v1→v2 迁移：生命、击败敌人、世界标志 | `VERIFIED` | `save.ts`、`state.ts`、`tests/save.test.ts`；浏览器实测刷新恢复 95 HP、3 击败、campCleared |
| P03A-06 | 画面与环境光预备：PMREM 暮色环境光、GLB/骨骼动画适配器、管线研究 | `VERIFIED`（PMREM/研究）/ `IMPLEMENTED`（GLB 适配器，未接真实资产） | `environment.ts`、`assetPipeline.ts`、`docs/GRAPHICS_PIPELINE_RESEARCH.md` |
| P03A-07 | 自动化与真实浏览器验证：41 单测、无头 90/90、有头 1080p 性能采样 | `VERIFIED` | `npm run ci` 0；`phase03a-smoke.json` 90/90；`phase03a-perf-headed.json` |
| P03A-08 | 文档更新、Git 提交、推送 GitHub、合并 develop/main 与 Actions 核验 | `VERIFIED` | `6f27776` feat、`ccc692a` docs；`develop` `4154048`（CI #7 success 44 s）、`main` `237b5a4`（CI #8 success 22 s）；feature/develop/main upstream 已配置 |

## Phase 03-B — 背包、采集、制作与生活模拟（v0.4.0）

| ID | 任务 | 状态 | 证据 / 备注 |
| --- | --- | --- | --- |
| P03B-01 | 统一物品定义（6 物品/3 配方）、12 格背包与护符装备栏、事务式增删/装备/制作/清洗 | `VERIFIED` | `src/game/items.ts`、`inventory.ts`、`tests/inventory.test.ts` 24 项；真实 B/Esc/点击 DOM 实测 |
| P03B-02 | 三类 7 个采集节点、交互提示、通道、耗尽/重生、防连点/刷新绕过；接入共享 ECS | `VERIFIED` | `lifeData.ts`、`resourceNodes.ts`、`app.ts`；浏览器 7 节点全采、herb-2 移动取消、herb-1/wood-1/ore-1 真实重生复采、连点/满包拒绝；`ecsEntities=12` |
| P03B-03 | 星岚工坊工作台、三配方链、进度/缺料/满包禁用、单例制作与原子结算 | `VERIFIED` | `lifeStations.ts`、`inventory.ts`；浏览器 4 连点只启动一次、完成前不扣料、完成后只产 1；灯油→护符链式制作；满包/缺料/强制点击均无效 |
| P03B-04 | 药剂回血、灯油提灯强化、护符防御/生命上限接入属性与战斗减伤 | `VERIFIED` | `app.ts`、`playerCombat.ts`、`character.ts`、`lifeStations.ts`；满血拒绝/60→105、灯油 90 s 倒计时/燃烧拒绝、护符 derived 9/130、真实近战 9→8、卸下恢复 120/6 |
| P03B-05 | 驿火休憩处：1.25 s 通道、回满生命体力、反馈、自动存档、03-C 时间挂点 | `VERIFIED` | `lifeStations.ts`、`app.ts`；浏览器 HP 50→130、体力 100、restCount 1、toast/闪光/v3 自动保存 |
| P03B-06 | 存档 v3、v1/v2→v3 迁移、背包/生活字段清洗与损坏存档回退 | `VERIFIED` | `save.ts`、`state.ts`、`tests/save.test.ts` 10 项；浏览器 v3 刷新恢复（背包/装备/HP/灯油/耗尽/计数）、注入 v2 迁移、损坏存档安全新开局 |
| P03B-07 | 生活场景与表现：节点/站点程序化模型 + 静态烘焙合批、角色姿态/提灯点光、背包/工坊 UI、生活音效 | `VERIFIED` | `resourceNodes.ts`、`lifeStations.ts`、`character.ts`、`ui.ts`、`style.css`、`audio.ts`；48 张 `phase03b-*.png`；draw calls 1318→1046（同视角探针） |
| P03B-08 | 自动化与真实浏览器验证：≥20 新单测、173 项 E2E、有头 1080p 5 阶段性能采样 | `VERIFIED` | `npm run ci` 0；Vitest 71/71（+30）；`phase03b-smoke.json` 173/173；`phase03b-perf-headed.json`（217–240 fps、sceneLoad 2645.7 ms、GPU null） |
| P03B-09 | 文档更新、Git 提交、推送 GitHub、合并 develop/main 与 Actions 核验 | `VERIFIED` | `087407b` / `992e9e3` / `7731d07`；`develop 0f9d38c`（CI #11 success）、`main bc938be`（CI #12 success）；远程分支追踪一致；详见 `PROJECT_STATUS.md`、`TEST_REPORT.md` §7 |

## Phase 03-C — NPC、任务、昼夜与世界模拟（v0.5.0）

| ID | 任务 | 状态 | 证据 / 备注 |
| --- | --- | --- | --- |
| P03C-01 | 世界时间核心（`worldTime` 纯时钟/四时段/速率夹取/仅 playing 且无 overlay 推进）、休息推进 2 小时、HUD 时钟、存档 v4 与 v1/v2/v3 迁移清洗 | `VERIFIED` | `src/game/worldTime.ts`、`state.ts`、`save.ts`、`app.ts`；`tests/worldTime.test.ts` 10 项、`tests/save.test.ts` 16 项；E2E 时钟/HUD/冻结/休息跳时/迁移/篡改清洗/损坏拒绝 |
| P03C-02 | 连续昼夜环境：`timeOfDay` 调色（17:30 保留旧配方）、动态天空/太阳/水/雾/星点/浮尘、夜间灯柱/石灯/亭灯、夜间环境音层 | `VERIFIED` | `timeOfDay.ts`、`sky.ts`、`structures.ts`、`audio.ts`、`app.ts`；`tests/timeOfDay.test.ts` 9 项；有头 1080p 跨夜→黎明→白昼采样与截图 |
| P03C-03 | 统一 overlay 栈 + 3 位日程 NPC + 对话系统（共享 ECS、动态碰撞、夜间提灯、动态对话/接取/交付、`npcs.talked`） | `VERIFIED` | `overlay.ts`、`npcData.ts`、`npcSystem.ts`、`dialogues.ts`、`app.ts`、`ui.ts`；`tests/overlay.test.ts` 5、`npcData.test.ts` 9、`dialogue.test.ts` 12；E2E 互斥/对话/日程/失败回滚 |
| P03C-04 | 三条任务链（驿火重燃/高地驱扰/夜巡星岚）：纯状态机、前置解锁、真实采集/制作/战斗/休息/巡查联动、原子交付与幂等奖励、HUD 追踪与 L 星岚札记、5 Hz 世界投影 | `VERIFIED` | `quests.ts`、`app.ts`、`dialogues.ts`、`enemySystem.ts`；`tests/quests.test.ts` 20 项；E2E 完整三任务链 + 双击/满包交付防护 + 刷新恢复 |
| P03C-05 | 系统整合：`handlePlayerAttackHit` 改用派生属性、共享 ECS 扩至 15 实体、`syncQuestWorld` 存档前强制同步、完成夜巡清洗修复 | `VERIFIED` | `app.ts`、`quests.ts`、`enemySystem.ts`；全套单测/回归/E2E 通过 |
| P03C-06 | 测试/性能/文档/合并收尾：≥20 新单测（实际 +71）、专用 E2E 73/73、历史回归 173/173、有头 1080p 6 阶段采样、版本 0.5.0、全套文档、Git 提交推送合并与 Actions 核验 | `VERIFIED` | `phase03c-smoke.json`、`phase03c-regression.json`、`phase03c-perf-headed.json`、`phase03c-*.png`（67 张）；旧 `phase03b-*` 未改动；develop 合并 `74c9671`（CI #15 success）、main 合并 `d07a68e`（CI #16 attempt 2 success） |

## Phase 03-D（`PLANNED`，建议计划）

| ID | 任务 | 状态 | 依赖 / 备注 |
| --- | --- | --- | --- |
| P03D-01 | 成长数据契约与熟练度闭环（版本化 `progression` 切片、现有事件投影、纯函数等级/属性小步修正、HUD） | `PLANNED` | 依赖 03-A/03-B/03-C；不另建数值体系 |
| P03D-02 | 装备/物品扩展与战斗闭环（有限装备槽 + 确定性词缀，全部经 `deriveAttributes` 进入命中/减伤） | `PLANNED` | 依赖 P03D-01；先确定性表不做随机刷词 |
| P03D-03 | 全量存档迁移与跨系统整合（`SAVE_VERSION=5`、v1→…→v5 全链迁移、跨系统 E2E、v1/v3/v4 注入迁移与异常清洗） | `PLANNED` | 依赖 P03D-01/02 |
| P03D-04 | 真实采样驱动的性能优化（默认视角 Draw Calls 1180 → 实例化/合批/可见性；单 chunk 拆分；sceneLoad 2144.5 ms；≥60 s 长时内存复测） | `PLANNED` | 依赖功能稳定；每项前后同机有头 1080p 对比 |
| P03D-05 | 文档、Git 合并推送与 Actions 核验，Phase 03 最终验收与 Phase 04 准备建议 | `PLANNED` | 新证据前缀 `phase03d-*`，旧证据只读 |

## 阻塞与待用户输入

- 无。长期架构、画质、性能与自主开发规范已由用户确认；Phase 03-C 已完成并验证，进入 Phase 03-D 不需要额外确认。
- 仅在涉及重大方向变更、不可逆操作、权限授权、重大成本或必须由用户选择时再发起确认（例如是否提前部署 GitHub Pages 公开可玩预览）。