# Task Board

- 更新时间：2026-12-29 13:50（Asia/Shanghai）
- 当前阶段：Phase 03-A — 角色、动画与战斗基础（`VERIFIED`）→ 准备进入 Phase 03-B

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

## Phase 03-B/C/D（`PLANNED`，按用户确认拆分）

| ID | 任务 | 状态 | 依赖 / 备注 |
| --- | --- | --- | --- |
| P03B-01 | 物品定义、背包/装备栏、采集节点与重生计时 | `PLANNED` | 03-A store/ECS 架构；存档 v3 + v2→v3 迁移 |
| P03B-02 | 工作台配方链（药剂/灯油/护符）与生活休息循环 | `PLANNED` | 与探索/战斗数值联动 |
| P03C-01 | 驿站守望者 NPC 对话与短任务链、状态持久化 | `PLANNED` | 任务系统模块，不扩图 |
| P03C-02 | 昼夜/环境时段与世界模拟变化 | `PLANNED` | 驱动环境光/音景/资源刷新 |
| P03D-01 | 成长曲线、系统整合与全量存档迁移回归 | `PLANNED` | 跨子阶段端到端 |
| P03D-02 | 真实性能采样驱动的优化（实例化/LOD/分包）与 Phase 03 最终验收 | `PLANNED` | `npm run perf` + 无头回归 |

## 阻塞与待用户输入

- 无。长期架构、画质、性能与自主开发规范已由用户确认；Phase 03-A 已完成，进入 Phase 03-B 不需要额外确认。
- 仅在涉及重大方向变更、不可逆操作、权限授权、重大成本或必须由用户选择时再发起确认（例如是否提前部署 GitHub Pages 公开可玩预览）。