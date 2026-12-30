# Task Board

- 更新时间：2026-12-30（Asia/Shanghai）
- 当前阶段：**Phase 12 — 首小时体验定型、兼容性补测与体验优化（v1.5.0）**

## Phase 12（v1.5.0）

| ID | 任务 | 状态 | 证据 / 备注 |
| --- | --- | --- | --- |
| P12-00 | 仓库审计、基线核对与启动审计 | 已完成 | `PHASE_12_AUDIT.md` |
| P12-A | 真人试玩与反馈分析 | 自动化审查完成（18/18）；**KI-42 待用户本人试玩** | `PHASE_12A_*` 三份；复用 `PHASE_11A_PLAYTEST_PLAN.md` / 模板；`phase12-first-hour-audit.json` + 3 PNG |
| P12-B | 浏览器兼容补测与设备适配 | 已完成补测（Edge/Chrome for Testing/Firefox 无头 20/20；移动模拟 20/20 仅键鼠；Safari/真实移动/真实低端 `NOT_TESTED`；触屏未实现） | `PHASE_12B_*` 三份；`phase12-compat-*.json` ×4 |
| P12-C | 首小时体验优化 | 已完成 | `firstHour.ts`、`tests/phase12.test.ts` 9 项、首小时 E2E 18/18；`PHASE_12C_*` 三份 |
| P12-D-1 | KI-44 统一首屏、KI-46 复测、KI-41 长跑、16 场景性能 | 已完成（观察项保留） | `phase12d-first-screen.json`、`phase12d-ki46.json`、`phase12d-soak.json`、`phase12d-perf.json`；`PHASE_12D_PERFORMANCE_REPORT.md` |
| P12-D-2 | 全量回归与本地 CI | 已完成 | `phase12d-reg-*.json` ×8；Vitest 36 文件 366 项；`PHASE_12D_REGRESSION_REPORT.md` |
| P12-D-3 | 版本/文档/CI/合并 develop→main/Pages/线上探针/tag v1.5.0 | 已完成 | develop `e7d79ad`、main `7ec0329`、tag `v1.5.0`；CI `52712857903`/`52713085525`、Pages `52713085644` success；线上探针 17/17 `passed=true`；`PHASE_12D_FINAL_REPORT.md` §6 |
| P12-D-4 | Phase 15 倒推路线台账 | 已完成 | `PROJECT_PHASE15_ROADMAP.md` |

## Phase 11（v1.4.0）

| ID | 任务 | 状态 | 证据 / 备注 |
| --- | --- | --- | --- |
| P11-00 | 仓库审计与实施计划 | 已完成 | `PHASE_11_AUDIT.md` |
| P11-A | 真人试玩方案、模板、自动化体验审查、问题登记 | 已完成（KI-42 待用户本人） | `PHASE_11A_*` 四份；修复 11A-01/02/03 |
| P11-B | 设备画像、画质推荐、浏览器兼容性 | 已完成（Edge 自动化 PASS；其他 `NOT_TESTED`；触屏 `NOT_VERIFIED`） | `PHASE_11B_*` 四份、`deviceProfile.ts` |
| P11-C | 新手引导、跨区域委托、旅者见闻录、存档 v6 增量 | 已完成 | 单测 28 项、E2E 28/28、`PHASE_11C_*` 五份 |
| P11-D-1 | KI-46 根因取证与修复 | 已完成（自动化确认；残余冷缓存单帧观察） | 修复前 3641.5/158.3/166.6 ms → 后 137.3/20.8/16.8 ms；`phase11d-ki46*.json` |
| P11-D-2 | 性能专项、300 s 长跑、全量回归、存档兼容 | 已完成 | `PHASE_11D_*` 三份、`phase11d-perf.json`、`phase11d-soak.json`、回归 12/12+7/7+30/30+16/16+fallback+9/9+173/173 |
| P11-D-3 | 版本/文档/CI/合并/Pages/线上探针/tag v1.4.0 | 已完成 | develop `3803ee5`、main `7c506f4`、tag `v1.4.0`；CI `52701462855`、Pages `52701462860` success；线上探针 18/18；`PHASE_11D_FINAL_REPORT.md` §6 |
| P12 | Phase 12 推荐方案 | 待用户批准 | 见 `PHASE_11D_FINAL_REPORT.md` §9（建议：首小时留存验证与体验定型，不扩地图） |

## Phase 09（v1.2.0）

| ID | 任务 | 状态 | 证据 / 备注 |
| --- | --- | --- | --- |
| P09-00 | 仓库审计 | 已完成 | `PHASE_09_AUDIT.md` |
| P09-A | 三域体验验证、浏览器兼容与低端设备评估 | 部分完成（自动 6/6 + 30/30；真人 KI-42、Chrome/Firefox/低端 KI-43 未完成） | `PHASE_09_A_REPORT.md`、`phase09a-experience.json`、`phase09a-headed-*.png`；截图审阅修复观星台山体遮挡/刻石遮挡/湿地 HUD 名 |
| P09-B | KI-41 对象归因与 KI-44 首屏分段 | 已完成归因（两项均保留观察，不宣称关闭） | `PHASE_09_B_REPORT.md`、`phase09b-resources.json`、`phase09b-boot.json` |
| P09-C | 霜垣内容深化（2 支线、三镜谜题、2 配方、天气事件） | 已完成并验证 | `PHASE_09_C_REPORT.md`、`FROSTVEIL_QUESTS.md`、`FROSTVEIL_PUZZLE_DESIGN.md`、`FROSTVEIL_ENVIRONMENT_EVENTS.md`、`tests/phase09.test.ts` |
| P09-D-1 | 三域整合、存档兼容、全量回归与性能 | 已完成（本地） | `PHASE_09_D_REPORT.md`、`phase09d-perf.json`、`phase09-e2e.json`（30/30）、CI 323 tests、历史回归 173/173 + 9/9 + 16/16 + fallback |
| P09-D-2 | v1.2.0 提交、CI、tag、Pages 部署与线上探针 | 已完成 | PR #1 → `feab6ec`；CI `52663710133` / `52663947030` / `52664007211` success、Pages `52664007158` success、tag `v1.2.0`、线上探针 20/20；`PHASE_09_FINAL_REPORT.md` §4 |
| P10 | Phase 10 推荐路线 | 待用户批准 | 见 `PHASE_09_FINAL_REPORT.md` 建议，不提前开发 |

## Phase 08（v1.1.0）

| ID | 任务 | 状态 | 证据 / 备注 |
| --- | --- | --- | --- |
| 08-A | 资源生命周期与内存治理 | 已完成（残余 KI-41） | `resourceLifecycle.ts`、`memory-phase08a.mjs`、`phase08a-longrun.json`、`PHASE_08_A_REPORT.md` |
| 08-B | 三档画质真实接入与相机避障/淡出 | 已完成（真人观感 KI-42） | `qualityProfiles.ts`、`nature.ts`、`camera.ts`、`phase08d-perf.json`、`PHASE_08_B_REPORT.md` |
| 08-C | 霜垣盐原垂直切片 | 已完成 | `frostveil.ts`、`frostveilData.ts`、2 GLB、`phase08-e2e.json` 16/16、`phase08c-fallback.json`、`PHASE_08_C_REPORT.md` |
| 08-D | 回归、性能、多浏览器、存档、发布 | 本地/线上完成；真人视觉 KI-42 | `PHASE_08_D_REPORT.md`、`PHASE_08_FINAL_REPORT.md`；CI #61/#62 success、Pages #17 success、线上探针 15/15 |
| 09 | Phase 09 方向 | 待用户批准 | 见 `PHASE_08_FINAL_REPORT.md` 建议 |

## Phase 07（v1.0.0）

| ID | 任务 | 状态 | 证据 / 备注 |
| --- | --- | --- | --- |
| P07-00 | 仓库审计 | `VERIFIED` | `PHASE_07_AUDIT.md`；提交 `c4dac4a` 分支链起点 |
| P07-A1 | 第二位原创 GLB 常驻 NPC 闻砚 `npc-artisan.glb`（3,044 tris / 23 骨骼 / 6 clip） | `VERIFIED` | `tools/assetgen/build-artisan.mjs`、`src/game/npcAsset.ts`、`tests/phase07a.test.ts`；提交 `c4dac4a` → develop `d78ba58` |
| P07-A2 | 闻砚四时段日程 / 支线「旧模的余温」/ 6 类赠礼（每日 1 次、原子）/ 3 日委托轮换 / 存档 v6 additive | `VERIFIED` | `artisanStory.ts`、`npcData.ts`、`dialogues.ts`、`state.ts`、`save.ts`；E2E 21/21；`PHASE_07_A_REPORT.md` |
| P07-B1 | mire elite/alpha 视觉变体（复用 GLB/骨骼/AI）+ 队长轮廓强化 | `VERIFIED` | `enemyAsset.ts`、`enemySystem.ts`；不改属性/奖励/AI；提交 `5cc1ff6` → develop `4014140` |
| P07-B2 | 按日湿地事件轮换（still-mist / lantern-tide / reed-bloom）+ 每日一次原子领取 + 存档 additive | `VERIFIED` | `wetlandEvents.ts`、`wetlandEventMarker.ts`、`interactables.ts`；`tests/phase07b.test.ts` 5 项 + E2E 14/14；`PHASE_07_B_REPORT.md` |
| P07-C1 | 第三片区域三候选概念对比（推荐 A 霜垣盐原，候选未批准） | `VERIFIED`（仅设计） | `PHASE_07_C_REGION_CONCEPT.md`；提交 `5850126` → develop `79dfffa` |
| P07-C2 | 隔离灰盒（180×150 m / 13,500 tris / 4 区 / 碰撞 / 相机 / 2 个标记 mesh） | `VERIFIED`（仅预研） | `graybox.html`、`src/graybox/*`；`tests/phase07c.test.ts` 4 项 + `graybox-phase07c.mjs` 10/10；`PHASE_07_C_GRAYBOX_REPORT.md` |
| P07-D1 | KI-40 越肩肩位自适应（0.56–0.90 m）+ DebugSnapshot 曝光 | `PARTIAL` | `camera.ts`、`app.ts`；E2E 9/9；未做遮挡物透明/SphereCast/真人视觉验收 |
| P07-D2 | high/standard/low 软件画质档 + DebugApi + 有头 1080p 实测 | `VERIFIED`（低档有已知停顿） | `qualityProfiles.ts`、`phase07d-perf.json`；low 运行中切换 2 帧 1000 ms，vegetationScale/lodBias 未接入，非真实低端硬件 |
| P07-D3 | 300 s 长跑 + CDP Heap Snapshot + DOM/Renderer/缓存采样 | `VERIFIED`（对象级归因未验证） | `scripts/memory-phase07d.mjs`、`phase07d-longrun.json`（300.99 s，GC 后 +1.427 MB，geo +104 / tex +121，不宣称零泄漏） |
| P07-D4 | 发布卫生：默认构建排除 `graybox.html` | `VERIFIED` | `vite.config.ts`、`dist/graybox.html` 不存在；线上探针要求 404 |
| P07-D5 | 全量回归 / CI / 文档 / v1.0.0 版本与快照 | `VERIFIED`（本地） | lint 0 / tsc 0 / Vitest 30 文件 296 项 / build；07-A 21/21、07-B 14/14、07-D 9/9、灰盒 10/10、回归 173/173；版本 1.0.0、快照 phase07-visual；`PHASE_07_D_REPORT.md`、`PHASE_07_FINAL_REPORT.md` |
| P07-D6 | 提交、合并 develop、CI、合并 main、Deploy Pages、线上探针 | `VERIFIED` | `15acf00` → develop `891c99b`（CI #58 success）→ main `90cc374`（CI #59 success、Deploy Pages #15 success）→ tag `v1.0.0`；线上探针 20/20 `passed=true`、graybox 404（`docs/evidence/phase07-pages-live.json`） |

## Phase 06（v0.9.0）

| ID | 任务 | 状态 | 证据 / 备注 |
| --- | --- | --- | --- |
| P06-00 | 仓库/文档/代码/性能/存档基线审计 | `VERIFIED` | `PHASE_06_AUDIT.md` |
| P06-A1 | 减面与湿地芦苇 6-tri 阴影代理（`wetland-reeds-shadow`，680 实例） | `VERIFIED` | `nature.ts`、`tests/phase06a.test.ts`、`PHASE_06_A_REPORT.md` |
| P06-A2 | GLB 单飞预取缓存（16 项 / 24 MiB LRU）+ 帧时间分布 + `perf-phase06.mjs` | `VERIFIED` | `assetPipeline.ts`、`scripts/perf-phase06.mjs`；提交 `cd9bcd1` → develop `0bc2498` |
| P06-B1 | 原创岑岚 `npc-keeper.glb`（2,788 tris / 23 骨骼 / 5 clip）与 `npcAsset.ts` 状态路由、回退 | `VERIFIED` | `public/assets/models/npc-keeper.glb`、`tools/assetgen/build-keeper.mjs`、`tests/phase06b.test.ts`、`browser-phase06b-e2e.mjs` 12/12；提交 `9be0389` → develop `ff881b8` |
| P06-C1 | 原创湿地游荡者 `mire-marauder.glb`（2,320 tris / 23 骨骼 / 8 clip）4 实例 + 战斗 AI/动画同步 + 距离降频 + 回退 | `VERIFIED` | `enemyAsset.ts`、`enemySystem.ts`、`tests/phase06c.test.ts`、`browser-phase06c-e2e.mjs` 15/15；提交 `18819a2` → develop `9faeea3` |
| P06-D1 | 版本 0.9.0 / 快照 `phase06-visual`、173 项全量回归、有头 1080p 13 阶段 + 185 s 长跑 | `VERIFIED` | `phase06-regression.json`（173/173）、`phase06-perf-after.json`（wetlandCombat 654 / 699,028，10% 余量通过） |
| P06-D2 | 视觉补拍、文档与阶段报告、资产来源更新 | `VERIFIED` | `phase06-visual.json` + 2 截图、`PHASE_06_FINAL_REPORT.md`、`ASSET_SOURCES.md`、`ART_PIPELINE.md` |
| P06-D3 | 提交/合并 develop→main、CI、Deploy Pages、线上探针 | `VERIFIED` | `ccfe01e` → develop `b45556c` → main `2916db8` + tag `v0.9.0`；CI #52/#53 success、Deploy Pages #13 success；线上探针 16/16 `passed=true`（`docs/evidence/phase06-pages-live.json`） |

## Phase 05（v0.8.0，已发布）

| ID | 任务 | 状态 | 证据 / 备注 |
| --- | --- | --- | --- |
| P05-00 | 项目基线审计（仓库/文档/测试/性能/存档/资产/KI 复核） | `VERIFIED` | `PHASE_05_AUDIT_REPORT.md`；提交 `5639c53` |
| P05-A1 | 战斗交互规则（KI-33）：instant/read/service 策略、8.5 m 威胁、HUD 与执行同源、排序不变 | `VERIFIED` | `interactionRules.ts`、`tests/phase05a.test.ts` 8 项、E2E |
| P05-A2 | LOD 滞回/阴影分级/缩放过渡（KI-32）：敌人 48/58、NPC 50/60、芦苇阴影 26/34 | `VERIFIED` | `lod.ts`、`lodScene.ts`、enemySystem/npcSystem/nature、E2E |
| P05-A3 | 首屏分段剖析（KI-30）：`bootProfile.ts` + QA；GLTFLoader 懒加载 chunk | `VERIFIED` | `phase05a-e2e.json`、`phase05-perf-after.json` bootProfile |
| P05-A4 | 300 s 内存长跑 + CDP Heap Snapshot（KI-27） | `VERIFIED` | `browser-memory-phase05.mjs`、`phase05-memory.json`；仍不宣称零泄漏 |
| P05-A5 | 05-A E2E 44 项 + 全量回归 173 项 | `VERIFIED` | `phase05a-e2e.json`、`phase05-regression.json`；提交 `b0285a7` |
| P05-B1 | 原创 GLB 生成器与 3 个 GLB + `ART_PIPELINE.md` + `ASSET_SOURCES.md` | `VERIFIED` | `tools/assetgen/`、`public/assets/models/`、`asset-manifest.generated.json` |
| P05-B2 | 旅者 GLB 皮肤接入、14 clip、回退与切换、KI-15 修复 | `VERIFIED` | `travelerAsset.ts`、`character.ts`、`assetPipeline.ts`、`phase05b-e2e.json` |
| P05-B3 | 湿地芦苇/石灯 GLB 接入（InstancedMesh、阴影滞回、碰撞 0.28、fallback） | `VERIFIED` | `nature.ts`、`environmentAssets.ts`、`phase05b-e2e.json`、截图 |
| P05-B4 | 视觉 E2E 31/31（动作、远近景、昼夜、对比、fallback） | `VERIFIED` | `browser-phase05b-visual-e2e.mjs`、16 张截图；提交 `338579b` |
| P05-C1 | 整合与有头性能（11 阶段 + 185 s 长跑，`passed=true`） | `VERIFIED` | `phase05-perf-after.json`；`PHASE_05C_REPORT.md` |
| P05-C2 | 存档 v6 兼容 / v1–v6 迁移 / 损坏回退复测 | `VERIFIED` | `phase05-regression.json` 173/173 + Vitest |
| P05-D1 | 文档/版本 0.8.0、分支合并、CI、Pages、线上探针 | `VERIFIED` | `c6e6945` → develop/main；CI #45/#46/#47 success；Deploy Pages #11 success；线上探针 14/14 `passed=true`（`docs/evidence/phase05-pages-live.json`）；详见 `PHASE_05_FINAL_REPORT.md` |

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

## Phase 03-D — 成长系统、装备扩展、存档整合与性能优化（v0.6.0）

| ID | 任务 | 状态 | 证据 / 备注 |
| --- | --- | --- | --- |
| P03D-01 | D1 成长系统与熟练度闭环：`src/game/proficiency.ts`（三线 Lv.1–10、阈值表、一次性事件 + 前缀事件、每日重复上限 30/48/60、`awardProficiency` 幂等、`sanitizeProficiency`）；HUD 三条进度条 + 升级 toast/音效；全部加成进入 `getDerivedAttributes()`；修复 `PlayerController.maxStamina` 派生体力上限链路 | `VERIFIED` | `tests/proficiency.test.ts` 15 项、`tests/player.test.ts` 4 项；E2E 三路线 / 幂等 / 每日上限 / 存档恢复；提交 `38afc84`、`f819517` |
| P03D-02 | D2 装备扩展与战斗闭环：`equipment = { weapon, charm }`；确定性词缀 5 种；新增逐风长剑 / 星辉短剑 / 霜纹护符与 3 配方；`describeEquipmentComparison`；武器栏按钮与物品详情词缀/对比/已装备；护符卸下与满包拒绝/换装；真实伤害验证 | `VERIFIED` | `tests/equipment.test.ts` 16 项；E2E 真实键鼠伤害采样与换装；提交 `dec917a` |
| P03D-03 | D3 存档 v5 与全量整合：`SAVE_VERSION=5`、`proficiency` 切片、v1–v5 单一管线连续补齐与清洗；跨系统钩子（信标/星门/地标/任务/营地/击杀/采集/制作）；v1/v3/v4 注入迁移、篡改 v5 清洗、损坏拒绝 | `VERIFIED` | `tests/save.test.ts` 21 项；E2E；`docs/SAVE_SYSTEM.md`；提交 `56f23c8` |
| P03D-04A | D4 统一性能基准工具与优化前基线：`scripts/perf-phase03d.mjs`（有头 1080p 7 阶段 + 62 s 长跑）、`scripts/probe-phase03d.mjs`、baseline JSON/截图 | `VERIFIED` | `docs/evidence/phase03d-perf-baseline.json`；提交 `66ffee9` |
| P03D-04B | D4 Draw Calls 优化：通用静态刚体合批 `renderBatch.ts` 接入 structures / npcSystem / enemySystem / character | `VERIFIED` | idle Draw Calls 1166→811（−30.4%）、阴影投射体 339→204、网格 551→387、几何体 543→379、可见三角面不变；`tests/renderBatch.test.ts` 4 项；提交 `1d33101` |
| P03D-04C | D4 Bundle 优化：`three-vendor` 与应用代码分块 | `VERIFIED` | vendor 594.90 kB/gz 144.84 + app 263.25 kB/gz 90.51；提交 `2252cd7` |
| P03D-04D | D4 优化后真实采样与噪声分析（after / after-run2）、长跑 Heap 观察、未优化项说明 | `VERIFIED`（结构指标）/ 如实标注（帧时间无可信结论；GPU null） | `phase03d-perf-after.json`、`phase03d-perf-after-run2.json`；`docs/PERFORMANCE.md` |
| P03D-05 | D5 全量验收：ESLint / tsc / Vitest 186 / Build / Phase 03-D E2E 88/88 / 历史回归 173/173 / 有头性能 / 存档迁移；新建 E2E 与回归适配脚本 | `VERIFIED`（本地） | `docs/evidence/phase03d-e2e.json`、`phase03d-regression.json`、`phase03d-reg-*.png`；`scripts/browser-phase03d-e2e.mjs`、`browser-phase03d-regression.mjs` |
| P03D-06 | D5 文档：`PHASE_03D_REPORT`、`PHASE_04_PLAN`、`docs/SAVE_SYSTEM.md`、`docs/PERFORMANCE.md`、README、CHANGELOG、GDD §10、TECHNICAL_ARCHITECTURE §9、KNOWN_ISSUES、TEST_REPORT、PROJECT_STATUS、PROJECT_ROADMAP、TASK_BOARD | `VERIFIED`（本地） | 见各文件 |
| P03D-07 | D5 Git / GitHub 发布：feature 分支提交推送 → 合并 develop → 合并 main → 远程 SHA 与 GitHub Actions 真实核验 | `VERIFIED`（归档） | develop `6118a63`（CI #19 success）、main `2850eb1`（CI #20 success），详见 `PHASE_03D_REPORT.md` §8 |
| P03D-08 | Phase 04 规划建议（至少两方案 + 推荐 + 阶段拆分 + 下一轮 AI 指令） | `VERIFIED`（文档） | `PHASE_04_PLAN.md`；等待用户确认方向后执行 |

## Phase 04 — 沉星渡湿地与内容纵深（v0.7.0 目标，存档 v6）

| ID | 任务 | 状态 | 证据 / 备注 |
| --- | --- | --- | --- |
| P04-00 | 04-0 GitHub Pages 在线试玩入口与线上探针 | `VERIFIED` | Pages 部署 `https://ghjxyc.github.io/Project-Everworld/`；旧构建证据 `docs/evidence/phase04-pages-live.json` + 2 张截图；04-A 新构建部署后另用 `phase04a-*` 前缀实测 |
| P04-01 | Phase 04 预备大纲与五项修订：`PHASE_04_OUTLINE.md` v0.7.0-r1（旧档信标兼容、熟练度保留+里程碑基线及 Lv1–Lv10 累计表、渡灯坠唯一、统一水深、GDD 版本同步）；先行修订文档 | `VERIFIED` | `PHASE_04_OUTLINE.md`、`GAME_DESIGN_DOCUMENT.md`；`feature/phase04-outline-revision` `c799ae4` → develop `4751768` → main `3b9b49f` |
| P04A-01 | 配置与关卡数据：`WETLAND_BOUNDS/SPOTS/DECKS`、6 条湿地路径、第 4 座信标 `wetland`、`GATE_BEACON_IDS/COUNT=3` | `VERIFIED` | `src/game/config.ts`；`tests/wetland.test.ts` |
| P04A-02 | 地形/统一水深/联合边界：湿地高度场、浅潭/浅滩/7 深水坑/POI 台地、`wetlandMaskAt/HeightAt`、`waterDepthAt/waterSpeedMultiplier/isDeepWater`、`deckHeightAt`、`structureOffsetAt`、`isInPlayableRegion/clampToPlayableRegion`；`resolveCircleMovementInBounds`；玩家连续减速/禁冲刺/深水 0.88 m 阻挡 | `VERIFIED` | `src/game/terrain.ts`、`src/core/collision.ts`、`src/game/player.ts`；13 项湿地单测 + collision +1；E2E 真实 `W` 键/浅滩/深水 |
| P04A-03 | 世界与水面：地形 176×216（184×226 段）南移远山；`sunken-wetland-water` 独立水面 | `VERIFIED` | `src/game/world.ts`、`src/game/sky.ts`；E2E 截图 |
| P04A-04 | 湿地建筑：`createWetlandStructures` 合批 9 网格（入口石阶/矮墙/半塌牌坊、古渡口石铺/栈桥/断板/沉船/石碑/旧灯柱/半截航簿、芦苇栈道、沉星营地棚屋/火塘/箱桶/晾架/残旗杆、落星台残塔/铭牌/讲台/落石、西侧木桩）与碰撞 | `VERIFIED` | `src/game/structures.ts`；`structureOffsetAt`/合批单测；`phase04a-e2e-*.png` |
| P04A-05 | 植被：`wetland-reeds` 680 簇 + `wetland-sedge` 3600 簇 InstancedMesh（芦苇约 44 三角形/簇） | `VERIFIED`（本地） | `src/game/nature.ts`；`phase04a-perf-after.json` 可见拆解；首轮超三角面后已优化 |
| P04A-06 | 采集节点与物品：`herb-4` 芦苇星辉草、`ore-3` 浅滩沉星砂、`ore-4` 西塘沉星砂；材料 `sunken-sand` 沉星砂（堆叠 20） | `VERIFIED` | `src/game/lifeData.ts`、`src/game/items.ts`；`tests/wetland.test.ts`、`tests/inventory.test.ts`；E2E 采集/刷新 |
| P04A-07 | 舆图扩展：中心 (0,26)/半径 122、水深着色复用 `waterDepthAt/MAX_WADE_DEPTH`、甲板、4 新地标、目标方向小箭头、纯函数导出 | `VERIFIED` | `src/game/minimap.ts`；`tests/wetland.test.ts` 阈值一致性；E2E 截图 |
| P04A-08 | 星门语义拆分为三座 + 第四信标独立激活/toast；HUD 目标/最近信标/星门完成只按三座星门 | `VERIFIED` | `src/game/progression.ts`；`tests/progression.test.ts` 6 项；E2E 激活湿地信标后 HUD 仍 0/3 |
| P04A-09 | 存档 v6 基础结构：`SAVE_VERSION=6`、`wetland` 切片与清洗、v1–v6 迁移、旧档 `gateCompleted` 不降级（v1–v5 原 true 保留；v6 当前档要求三座星门全激活）、扩展坐标与联合区域夹取 | `VERIFIED` | `src/game/save.ts`、`src/game/state.ts`；`tests/save.test.ts` 24 项；E2E v5→v6、刷新、篡改清洗 |
| P04A-10 | 无头 E2E 脚本与证据：`scripts/browser-phase04a-e2e.mjs` 26/26，13 张截图 | `VERIFIED` | `docs/evidence/phase04a-e2e.json`、`phase04a-e2e-*.png`；`consoleErrors=[]` |
| P04A-11 | 全量回归适配：`scripts/browser-phase04a-regression.mjs` 173/173（资源节点 7→10 唯一断言适配），历史脚本与证据不改 | `VERIFIED` | `docs/evidence/phase04a-regression.json`、43 张 `phase04a-reg-*.png` |
| P04A-12 | 有头 1080p 性能采样：`scripts/perf-phase04a.mjs` 8 阶段 + 62 s 长跑；首轮三角面超限后优化芦苇并复测；idle 833 calls / 870,598 tris、wetland 216 / 338,266、Heap +5.64 MB 观察、GPU null | `VERIFIED`（结构指标） | `docs/evidence/phase04a-perf-after.json` + 9 张截图；`docs/PERFORMANCE.md` §8 |
| P04A-13 | 文档同步：GDD §12、README、CHANGELOG、SAVE_SYSTEM、PERFORMANCE、TEST_REPORT、KNOWN_ISSUES、PROJECT_STATUS、TASK_BOARD、TECHNICAL_ARCHITECTURE、PROJECT_ROADMAP、PHASE_04A_REPORT、PHASE_04_REPORT | `VERIFIED`（本地） | 本仓库文档 |
| P04A-14 | 代码审查、提交、feature 推送、合并 develop/main、远程 CI 与 GitHub Pages 线上核验 | `VERIFIED` | feature `caa06de`；develop `14b35a4`（CI #31 run `52511433084` success 54 s）；main `91f900a`（CI #32 run `52511636765` success 32 s；Deploy Pages #4 run `52511636812` success 49 s）；线上探针 `phase04a-pages-live.json` + 2 张截图 `passed=true` |
| P04B-01 | 实施方案含用户两项正式决定与四项补充约束（每日战斗 XP、渡灯坠重制继承强化、性能预算、≥180 s Heap 长跑）；feature 分支提交 | `VERIFIED` | `PHASE_04B_PLAN.md`；`feature/phase04b-wetland-loops` 基于 develop `9c874bf` |
| P04B-02 | 湿地敌人变体与布点：2 变体（湿地游荡者/哨兵队长）+ 6 新布点 + `wetland-camp` 三敌组 + 队长 120 s 独立重生 + 视觉复用低增量 | `VERIFIED` | `src/game/enemySystem.ts`；`tests/phase04b.test.ts` 敌方数值/布点/重生断言；E2E 实战击杀/重生 |
| P04B-03 | 确定性掉落与两只旧箱：`chest:wetland-camp` / `chest:captain-cache`、整包原子校验、灯匣去重、每日沉星砂掉落与按日重置 | `VERIFIED` | `src/game/wetlandDrops.ts`、`wetlandChests.ts`；单测 + E2E 开箱/满包/跨日/已持有渡灯坠 |
| P04B-04 | 工坊强化 0–3：世界/制作/强化页签与强化卡片、`equipmentUpgrades` 稳定类型键、消耗 1/2/3 矿石+砂（+3 灯油×1）、620/820/1100 ms、单一属性链路 | `VERIFIED` | `src/game/items.ts`、`inventory.ts`、`app.ts`、`ui.ts`；单测 + E2E +1/+3 与真实 UI |
| P04B-05 | 渡灯坠唯一制作/装备与重制继承 + 生活 Lv10 解锁 + 背包/装备槽/制作/灯匣/清洗五路径唯一性 + 全球唯一 `ferry-charm` | `VERIFIED` | `items.ts`、`inventory.ts`、`wetlandDrops.ts`、`save.ts`；单测 5 路径 + E2E 丢失重制继承 +3 |
| P04B-06 | 熟练度里程碑与奖励：保留既有逐级加成，叠加 9 条里程碑（Lv1–Lv10 累计表单测锁定与满级平衡红线）；每日战斗 XP 首次不计上限/重复共用 48/按日重置；`beacon:wetland` 保留 +50 | `VERIFIED` | `src/game/proficiency.ts`、`player.ts`、`app.ts`；`tests/phase04b.test.ts`、`proficiency.test.ts`；E2E 首杀/同日重复/跨日/读档 |
| P04B-07 | 存档 v6 增量与兼容：`equipmentUpgrades` 新增与清洗、`wetland` 04-B 字段启用、04-A v6 缺字段补 `{}`、v5 旧档迁移（星门/装备/熟练度保持） | `VERIFIED` | `save.ts`、`state.ts`；`tests/phase04b.test.ts`、`save.test.ts`；E2E 04-A v6 与 v5 旧档迁移 |
| P04B-08 | 性能预算与优化：idle 836 calls / 673,486 tris、湿地战斗 754 calls / 736,288 tris（上限 933 / 878,000）；敌人 >55 m、NPC >58 m 视觉剔除；草叶 4→3、野花低面数、芦苇不投影；185 s Heap 长跑前后半 −1.10 MB（45 次回落） | `VERIFIED`（单硬件有头） | `scripts/perf-phase04b.mjs`；`docs/evidence/phase04b-perf-after.json` + 11 张截图；`docs/PERFORMANCE.md` §0；首轮超限与优化如实记录 |
| P04B-09 | 测试与证据：单元 20 文件/224 项、E2E `scripts/browser-phase04b-e2e.mjs` 39/39、回归 `scripts/browser-phase04b-regression.mjs` 173/173、E2E 控制台错误 0、旧脚本/证据未改 | `VERIFIED` | `docs/evidence/phase04b-e2e.json` + 11 张截图、`phase04b-regression.json` + 43 张截图；`TEST_REPORT.md` |
| P04B-10 | 文档同步：GDD §13/版本适用说明、README、CHANGELOG、SAVE_SYSTEM、PERFORMANCE、KNOWN_ISSUES、TEST_REPORT、PROJECT_STATUS、TASK_BOARD、`PHASE_04B_REPORT.md`；`package.json` 门禁切到 04-B；`.github/workflows/pages.yml` 注释 224 单测 | `VERIFIED`（本地） | 本仓库文档与脚本 |
| P04B-11 | 代码审查、feature 提交推送、合并 develop/main、CI 与 Deploy Pages、线上探针、收尾文档 | `VERIFIED` | feature `454fb45`；develop 合并 `a8858b8`（CI #35 run `52528749472` success 42 s）；main 合并 `a896f53`（CI #36 run `52528999939` success 52 s；Deploy Pages #6 run `52528999745` success 71 s）；线上探针 `phase04b-pages-live.json` + 2 张截图 `passed=true`；详见 `PHASE_04B_REPORT.md` §8 |
| P04C-00 | 实施方案含用户七模块顺序、两项正式决定与五项补充约束；feature 分支先行提交 | `VERIFIED` | `PHASE_04C_PLAN.md`；`feature/phase04c-wetland-stories` `8844f3c`（基于 `ddd830d`）；实施校准记录见计划第五节 |
| P04C-01 | 统一最近目标 E 交互：`interactables.ts` 唯一目标（半径→最近→0.05 m 并列 priority→id 稳定序）；HUD 提示与 E 执行同一解析；相邻叙事/灯柱/箱/采集/NPC 不误交互 | `VERIFIED` | `src/game/interactables.ts`、`app.ts`；`tests/phase04c.test.ts`；E2E 一致性/不误交互 |
| P04C-02 | 5 处环境叙事：石碑/半截航簿/残塔铭牌/观测塔日志页/旧灯柱刻字；首次 `lore:<id>` +15 探索与 `loreRead`；`.is-lore` 读面板；文本风格与不直揭真相约束 | `VERIFIED` | `wetlandStory.ts`、`proficiency.ts`、`ui.ts`、`overlay.ts`、`style.css`；单测 + E2E 5 处首次/重读；坐标校准见计划第五节 |
| P04C-03 | 3 处湿地地标：`landmark:wetland` / `landmark:ancient-ferry` / `landmark:lost-tower`，首次 +25 探索，重访不重复 | `VERIFIED` | config/app/proficiency；单测 + E2E |
| P04C-04 | NPC 状态问候与分支话题：岑岚 `keeper:ferry`、闻砚 `artisan:material`、云朔 `ranger:lamp`；`npcChoices` 持久化；问候前置不改选项/不锁内容；Lv.7 话题各一次性 +20 对应熟练度；主线状态机不变 | `VERIFIED` | `dialogues.ts`、`proficiency.ts`、`app.ts`；单测 + E2E（分支/ack/问候/Lv.7/隐藏/刷新） |
| P04C-05 | 2 条日常委托与跨日重置：渡口换灯（真实扣灯油×1 添灯→药剂×1+生活 +25）；浅滩取样（真实扣沉星砂×1+星辉草×3→灯油×1+生活 +25）；缺料/部分料拒绝；原子完成；同日防重；跨日清空熄灯；`wetlandLamp.ts` 光点无新增实时点光源 | `VERIFIED` | `wetlandStory.ts`、`wetlandLamp.ts`、`app.ts`；单测 + E2E（接取/拒绝/扣料/交付/重复/跨日/刷新） |
| P04C-06 | 舆图目标箭头：优先追踪日常目标，无日常回退最近未激活星门信标，皆无 `none` | `VERIFIED` | `resolveMinimapObjective`、`minimap.ts`、`app.ts`；单测 + E2E 回退 |
| P04C-07 | 存档 v6 增量（不升 v7）：`daily`/`npcChoices`/`wetland.loreRead` 清洗与默认；04-A/04-B v6 缺字段兼容、v1–v5 迁移链与旧档星门完成不降级；快照 `phase04c-wetland`；版本 `0.7.0` | `VERIFIED` | `save.ts`、`state.ts`、`package.json`；单测 + E2E 04-B v6 与 v5 旧档迁移、刷新/跨日 |
| P04C-08 | 测试与证据：单元 21 文件/244 项（新增 20）、E2E 64/64（+8 截图）、回归 173/173（+43 截图）、有头 11 阶段+185 s 长跑 `passed=true`、旧脚本/证据未改 | `VERIFIED` | `docs/evidence/phase04c-e2e.json`、`phase04c-regression.json`、`phase04c-perf-after.json` + 截图；`TEST_REPORT.md` |
| P04C-09 | 有头性能与内存长跑：idle 836/673,486、wetlandCombat 776/737,892、wetlandTraversal 282/299,134、lorePanel 637/726,028（上限 933/878,000）；185 s 90 样本 35.10→36.02 MB，前半 40.17→后半 40.74（+0.57），49 次回落，不宣称无泄漏 | `VERIFIED`（单硬件有头） | `scripts/perf-phase04c.mjs`；`phase04c-perf-after.json` + 11 截图；`docs/PERFORMANCE.md` §0；`KNOWN_ISSUES.md` KI-27 |
| P04C-10 | 代码审查、合并 develop/main、CI/Deploy Pages、线上探针 | `VERIFIED` | feature `031f7d2`；develop `4972bcd`（CI #39 run `52538511734` success）；main `5a1aa1d`（CI #40 run `52538532918` success；Deploy Pages #8 run `52538533006` success）；`phase04c-pages-live.json` + 2 截图 `passed=true`；自审/`git diff --check`/密钥扫描无异常 |
| P04C-11 | 文档同步与阶段报告：GDD §14、SAVE_SYSTEM、PERFORMANCE §0、README、CHANGELOG、TEST_REPORT、KNOWN_ISSUES、PROJECT_STATUS、TASK_BOARD、`PHASE_04C_REPORT.md`、`PHASE_04_REPORT.md`；pages.yml 注释 244 单测 | `VERIFIED` | 本仓库文档；远程回填见报告 |
| P04C-12 | Phase 04 全面验收与 v0.7.0 发布报告（04-A/B/C 衔接、存档兼容、奖励幂等、性能、遗留问题、下一阶段建议） | `VERIFIED` | `PHASE_04_REPORT.md`；等待用户确认 Phase 05 方向 |

## 阻塞与待用户输入

- Phase 04（04-A/04-B/04-C）与 v0.7.0 已完成并发布到 GitHub Pages；**等待用户审核并确认 Phase 05 方向与范围**后再进入下一阶段，不提前开发。
- 其余仅在涉及重大方向变更、不可逆操作、权限授权、重大成本或必须由用户选择时再发起确认。