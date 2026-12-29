# Project Everworld — Phase 06 最终报告（v0.9.0）

**Phase 06：资产管线扩展与性能稳定化（Asset Pipeline Expansion & Performance Stabilization）**

- 报告日期：2026-12-30（Asia/Shanghai）
- 目标版本：`v0.9.0` ｜ 存档 schema：`v6`（**未升版**，v1–v6 迁移保持兼容） ｜ 快照版本：`phase06-visual`
- 分支：`phase/06-a-performance` → `phase/06-b-npc-assets` → `phase/06-c-enemy-assets` → `phase/06-d-integration` → `develop` → `main`
- 仓库：<https://github.com/ghjxyc/Project-Everworld> ｜ 在线游戏：<https://ghjxyc.github.io/Project-Everworld/>

---

## 1. 阶段总览

Phase 06 在 Phase 05（v0.8.0，3 个 GLB）基础上，把原创 GLB 管线从“玩家 + 环境”扩展到 **真实 NPC 与真实敌人**，并在引入新资产前先建立性能余量、优化首屏加载与资源生命周期。核心成果：

| 子阶段 | 内容 | 提交 | 状态 |
| --- | --- | --- | --- |
| 审计 | 基于仓库真实代码的基线审计与风险/计划 | 审计提交 | ✅ `PHASE_06_AUDIT.md` |
| 06-A | 性能余量与加载优化：减面、芦苇阴影代理、GLB 预取缓存、帧时间分布 | `cd9bcd1` → develop `0bc2498` | ✅ 完成并合入 develop |
| 06-B | NPC 真实 3D 资产试点：原创岑岚 `npc-keeper.glb`（5 clip）与行为状态路由 | `9be0389` → develop `ff881b8` | ✅ 完成并合入 develop |
| 06-C | 敌人真实 3D 资产试点：原创湿地游荡者 `mire-marauder.glb`（8 clip）与战斗 AI/动画同步 | `18819a2` → develop `9faeea3` | ✅ 完成并合入 develop |
| 06-D | 系统整合、173 项全量回归、有头 1080p 性能验收、视觉补拍、文档与 v0.9.0 发布 | 见 §9 | ✅ 本地完成；发布记录见 §9 |

**版本/资产总览（5 个原创 GLB，全部自有原创、零第三方模型/贴图、零依赖生成器可复现，全部保留程序化 fallback）**

| 资产 | 路径 | 面数 | 骨骼 / clip | 大小 | 接入 |
| --- | --- | --- | --- | --- | --- |
| 旅者（Phase 05） | `public/assets/models/traveler-rigged.glb` | 2,960 | 23 骨骼 / 14 clip | 627,500 B | 玩家皮肤（`travelerAsset.ts`），失败回退程序化旅者 |
| 湿地芦苇簇（Phase 05） | `wetland-reed-cluster.glb` | 98 | — | 12,972 B | 680 实例 InstancedMesh + 06-A 6-tri 阴影代理 |
| 湿地石灯（Phase 05） | `wetland-stone-lantern.glb` | 456 | — | 48,360 B | 5 实例 / 3 InstancedMesh |
| 岑岚（06-B） | `npc-keeper.glb` | 2,788 | 23 骨骼 / 5 clip：Idle,Walk,Talk,Turn,Rest | 479,976 B | `npcAsset.ts` 挂到 `npcSystem` 岑岚，按行为状态路由动画 |
| 湿地游荡者（06-C） | `mire-marauder.glb` | 2,320 | 23 骨骼 / 8 clip：Idle,Walk,Chase,Alert,Attack,Hit,Stagger,Death | 448,080 B | `enemyAsset.ts` SkeletonUtils 克隆 4 实例接入 `enemySystem` 战斗 AI |

详细来源/许可/sha256 见 `public/assets/models/ASSET_SOURCES.md`、`ART_PIPELINE.md` 与 `PHASE_06_B_REPORT.md` / `PHASE_06_C_REPORT.md`。

---

## 2. 06-A 性能余量与加载优化

完整内容见 `PHASE_06_A_REPORT.md`、`docs/PERFORMANCE.md`。要点：

- **减面**：乔木/花树/松树/野花几何减面（树合计约 35.1k tris，较 05 约 −50%）；野花 54→42 tris。
- **湿地阴影代理**：芦苇近景阴影改为 6 tris/clump 交叉卡片阴影代理 `wetland-reeds-shadow`（`colorWrite:false`，随 26/34 m 滞回阈值显隐）；680 簇芦苇本体保持 98 tris GLB 且不再以本体投射阴影；近景阴影 pass 由 66,640 → 4,080 tris。
- **加载与缓存**：`assetPipeline.ts` GLB 单飞（single-flight）预取缓存，上限 16 项 / 24 MiB，LRU 淘汰，失败不缓存；`parseGlbBuffer` 统一解析与释放；`prefetchGltf/preloadGltfLoader/clearGltfBufferCache/getAssetPipelineStats`；帧时间统计新增 p50/p99/max、>16.67ms、>33.33ms；`scripts/perf-phase06.mjs` 13 阶段 + 185 s 长跑。
- **回退项**：`renderer.compileAsync` 预热实测使首帧劣化到 6.36 s，已回退并记录，未保留。
- **修复**：QA 切换皮肤时 `attachSkin(null)` 误释放共享缓存 handle 的问题，改为 `dispose:false`。
- 06-A 实测预算未改（calls ≤ 933 / tris ≤ 878,000；10% 余量目标 ≤ 790,200）。**06-D 全资产终测见 §4，取代 06-A 的中间数值。**

---

## 3. 06-B / 06-C 资产试点摘要

### 06-B 岑岚（`npc-keeper.glb`）

- 原创设计：星岚守望者，斗笠/宽袍/提灯与玩家旅者同一东方幻想语汇，青灰+暖金+提灯青辉，夜间提灯辉光增强；`tools/assetgen/build-keeper.mjs` 生成（2,788 tris / 10 primitives / 10 材质 / 23 骨骼 / 5 clip）。
- `npcAsset.ts` + `npcSystem.ts`：`attachSkin / detachSkin / getSkinStates`；状态路由 Talk/Walk/Rest/Turn（synced）/Idle，缺 clip 回退；原有四时段日常、锚点巡逻、对话、分支、任务、交互距离、存档/读档逻辑未重写。
- 验证：`tests/phase06b.test.ts` 3 项；`browser-phase06b-e2e.mjs` **12/12 PASS**（真实 GLB、按 E 对话切 `talk`、procedural↔glb 切换、拦截 `npc-keeper.glb` 后 fallback 仍可对话；consoleErrors=0）。

### 06-C 湿地游荡者（`mire-marauder.glb`）

- 原创设计：沉星渡湿地伏行生物，-Z 前向，类虫/兽复合头部、长肢、暗绿苔藓+锈红臂刃，与湿地游荡者队长形成体型/轮廓/配色区分；`tools/assetgen/build-mire-marauder.mjs` 生成（2,320 tris / 10 primitives / 10 材质 / 23 骨骼 / 8 clip）。
- `enemyAsset.ts` + `enemySystem.ts`：每实例独立克隆（SkeletonUtils）、独立材质与 AnimationMixer；`attachMireMarauderSource(source, enabled)`、`getAssetStates`；Attack 动画与 `windupTime + recoverTime`（1.67 s）同进度；Stagger 前 0.28 s 用 Hit 尾段、其余 Stagger；死亡 synced；距离 >22 m / >36 m 降低动画更新频率；缺 clip 回退。
- 验证：`tests/phase06c.test.ts` 4 项；`browser-phase06c-e2e.mjs` **15/15 PASS**（真实 J 击打使 mire-1 HP 54→6、玩家 120→110，采集 `alert/chase/attack/hit/stagger`；procedural↔glb 切换；拦截 GLB 后 fallback 仍可被击中 HP 54→22；consoleErrors=0）。原有属性、仇恨/警戒、巡逻/追击、攻击判定与冷却、受击硬直、失衡、脱战、死亡、复活、掉落、经验、清场、日常奖励限制全部保留，动画只驱动外观不替代战斗逻辑。

---

## 4. 06-D 性能验收（真实有头浏览器，本机实际执行）

- 证据：`docs/evidence/phase06-perf-after.json`、`docs/evidence/phase06-perf-final-run.log` 与 13 张 `docs/evidence/phase06-perf-after-*.png`（脚本 `npm run perf` → `scripts/perf-phase06.mjs after`）。
- 条件：Windows 11 本机，Microsoft Edge **159.0.4402.78 有头窗口**，**1920×1080**，DPR 1，ANGLE D3D11，NVIDIA GeForce RTX 5060 Laptop GPU（WebGL 2.0），含 5 个 GLB 全资产（旅者 external、环境 glb、岑岚 glb、湿地游荡者 4 实例 glb），`consoleErrors=[]`，`passed=true`、`budgetPassed=true`。
- **GPU 帧时间与显存：`null`**（浏览器/驱动未暴露 `EXT_disjoint_timer_query_webgl2`，WebGL 无可靠显存查询接口；不编造）。下表帧时间均为 JS `requestAnimationFrame` 间隔与 CPU/渲染提交耗时，不是 GPU timer。
- 预算门禁数字**未修改**：Draw Calls ≤ 933、三角面 ≤ 878,000；Phase 06 10% 余量目标 ≤ 790,200。

### 4.1 13 阶段采样（1080p 有头）

| 阶段 | FPS | 平均帧 ms | p50 | p95 | p99 | 最大 ms | >16.67ms 帧占比 | Draw Calls | 三角面 | JS Heap MB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| idleOverview 星岚驿默认 | 230.6 | 4.19 | 4.2 | 4.3 | 4.5 | 8.4 | 0% | 735 | 542,764 | 44.79 |
| exploration 星岚驿探索 | 239.3 | 4.17 | 4.2 | 4.3 | 4.3 | 4.7 | 0% | 347 | 295,344 | 36.32 |
| wetlandTraversal 湿地探索 | 150.2 | 4.17 | 4.2 | 4.3 | 4.3 | 8.4 | 0% | 220 | 301,492 | 37.71 |
| combat 旧营地战斗 | 176.2 | 6.58 | 4.2 | 4.3 | 4.3 | 1000 | 0.33% (2/1235) | 251 | 282,378 | 50.53 |
| **wetlandCombat 湿地战斗** | **165.8** | **6.19** | **4.2** | **8.4** | **12.5** | 358.4 | **0.33% (2/1162)**；>33.33ms 0.17% | **654** | **699,028** | 57.19 |
| workbenchEnhance 工坊强化 | 193.5 | 4.77 | 4.2 | 4.3 | 8.4 | 237.3 | 0.67% | 685 | 535,292 | 54.99 |
| lifeSimulation 生活模拟 | 220.9 | 4.17 | 4.2 | 4.3 | 4.3 | 4.4 | 0% | 380 | 291,944 | 57.08 |
| dayNightCycle 昼夜 | 230.8 | 4.75 | 4.2 | 4.3 | 4.3 | 354.2 | 0.17% | 369 | 299,094 | 39.88 |
| **npcGathering NPC 聚集** | **221.2** | **4.17** | **4.2** | **4.3** | **4.3** | 4.3 | **0%** | **364** | **295,304** | 41.63 |
| assetSwitch 资产切换（QA） | 115 | 8.71 | 4.2 | 4.3 | 8.4 | 908.5 | 0.69% (2/288) | 383 | 295,306 | 32.48 |
| npcDialogue NPC 对话 | 229.6 | 4.17 | 4.2 | 4.3 | 4.3 | 4.3 | 0% | 166 | 266,636 | 45.20 |
| lorePanel 环境叙事面板 | 222.2 | 4.17 | 4.2 | 4.3 | 4.3 | 4.3 | 0% | 599 | 689,694 | 34.91 |
| **longRun 185 s 长跑** | **231.2** | **4.58** | **4.2** | **8.3** | **8.4** | 8.5 | **0% (0/42767)** | **662** | **700,768** | 39.76 |

说明：平均帧与 p95/p99 为 rAF 间隔样本；单帧尖峰（如 1000 ms、908.5 ms、358.4 ms）出现在 QA 传送/切换皮肤/阶段切换瞬间，属于测试脚本驱动的瞬态，不代表持续战斗帧率；`wetlandCombat` 超过 16.67 ms 的 2 帧均为瞬态长帧，p95 8.4 ms、p99 12.5 ms 仍在 16.67 ms 以内。`wetlandTraversal` 的 FPS 字段按有效采样窗口计算低于帧间隔均值对应的瞬时帧率，原始数值如 JSON 记录，不做修饰。

### 4.2 预算与功耗余量对比

| 指标 | Phase 05（v0.8.0） | Phase 06-A（中间） | **Phase 06-D（全资产终测）** | 预算/目标 | 结论 |
| --- | ---: | ---: | ---: | ---: | --- |
| 湿地战斗 Draw Calls | 629 | 627 | **654** | ≤ 933 | 通过（余量 279 / 29.9%） |
| 湿地战斗三角面 | 853,696 | 680,848 | **699,028** | ≤ 878,000；10% 目标 ≤ 790,200 | 通过；较 05 少 154,668（−18.1%），余量 178,972（占上限 20.4%），**10% 余量目标富余 91,172** |
| 185 s 长跑 Draw Calls / 三角面 | 673 / 858,730 | 687 / 688,924 | **662 / 700,768** | ≤ 933 / ≤ 878,000；≤ 790,200 | 通过，10% 目标富余 89,432 |
| 星岚驿默认 Draw Calls / 三角面 | 742 / 649,516 | 742 / 532,636 | **735 / 542,764** | ≤ 933 / ≤ 878,000 | 通过；较 06-A +10,128 tris（岑岚 2,788 + 4×游荡者 9,280 与材质），较 05 少 106,752 |
| NPC 聚集 Draw Calls / 三角面 | — | 355 / 290,284 | **364 / 295,304** | ≤ 933 / ≤ 878,000 | 通过 |
| 长跑 Heap 变化 | 36.05→36.82 MB | 48.30→31.69 MB（前后半 −3.18 MB） | **见下** | 只记录不设硬门禁 | 无持续单调增长证据，**仍不宣称零泄漏** |

**长跑内存（185 s，42,767 帧，每 2 s 采样 90 次）**：初值 51.90 MB → 末值 39.98 MB；上半段均值 44.92 MB → 下半段均值 49.21 MB（deltaMean **+4.30 MB**，存在周期波动）；分窗均值 0–30 s 47.07 / 30–90 s 43.41 / 90–150 s 48.92 / 最后 30 s 50.02 MB；最后 30 s 均值 − 初值 −2.11 MB；最小 32.83 / 最大 62.86 MB；41 次 ≥0.25 MB 的疑似 GC 回落合计 361.8 MB（最大单次 −21.49 MB）。周期性回落明显，末值低于初值，但后半均值略高，按事实记录，仍不宣称零泄漏。

### 4.3 首屏与加载

- `bootProfile`（本次 06-D 实测，`docs/evidence/phase06-perf-after.json`）：`titleShownMs = 1367.4`、`firstFrameMs = 2925.9`、`sceneLoadMs = 2472.9`、`wallTimeToPlayingMs = 4124`；分段：entry 452.0、ui-init 0.7、renderer-init 127.4、world-create 累计 921.9（terrain 171.2 / nature 132.0 / structures 34.5 / PMREM 232.2）、enemies 162.7、npcs 13.4、save-load 25.1、firstRender 1558.5。与 06-A（firstFrame 2881.4 / title 1376.8）相比处于同一水平，本次略慢约 44 ms，在本地波动范围，GLB 加载不阻塞标题与可操作。
- GLB 加载：`assetState` 角色 `loaded/external` 230.3 ms、环境 `glb`（芦苇 glb / 石灯 glb×5、3 InstancedMesh）231.9 ms、keeper `loaded/glb` 4.1 ms、mire `loaded/glb` 2.7 ms；`assetPipelineStats`：`prefetches 5 / hits 5 / misses 5 / cachedBuffers 5 / cachedBytes 1,616,888 / evictions 0 / loaderPreloaded true`，5 个 GLB 均由预取缓存命中；`consoleErrors=[]`。`wallTimeToPlayingMs` 包含 Playwright 从标题点击到跨过开场与可操作的等待，不等于用户首帧渲染时间。
- 说明：本次未重跑 Phase 05 的 300 s CDP Heap Snapshot 脚本；06-D 内存以 185 s 长跑为实测依据，300 s 快照证据仍为 `docs/evidence/phase05-memory.json`（Phase 05 版本）。

---

## 5. 06-D 功能回归与存档兼容（本机实际执行）

- `npm run ci`（ESLint + `tsc --noEmit` + Vitest + Vite build）：见 §7 执行记录；本机日志 `docs/evidence/phase06-ci.log`。
- **全量浏览器回归**：`node scripts/browser-phase06-regression.mjs`（`npm run regression`）→ **173/173 PASS**，`consoleErrors=[]`，证据 `docs/evidence/phase06-regression.json` 与 `docs/evidence/phase06-reg-*.png`（53 张截图），日志 `docs/evidence/phase06-regression-run.log`。覆盖：启动/标题/开场、星岚驿与沉星渡地图切换与探索、移动/相机、战斗（轻/重击/受击/失衡/死亡/复活）、背包/装备/强化、采集/制作/休憩、成长/熟练度、NPC 日常/对话/分支/任务、昼夜、信标、星门、环境叙事 5 lore、日常委托、宝箱、营地清场与日常奖励限制、存档/读档、刷新恢复、v1–v6 旧存档迁移、损坏存档安全回退、GLB 正常加载与缺资产读档。
- **专项 E2E 仍保留并通过**（Phase 06-B 12/12、06-C 15/15，见 §3；06-D 终测 `assetState` 为 5 GLB 全加载）。fallback 链路：06-B 拦截 `npc-keeper.glb`、06-C 拦截 `mire-marauder.glb` 均自动回退程序化模型且玩法不受影响；05-B 的旅者/环境 fallback 由历史 E2E 与 `tests/phase05b.test.ts` 覆盖。
- **存档版本保持 v6**：无新增持久化字段，`SAVE_VERSION = 6` 未改；迁移函数保留 v1–v6，未删除/重置旧档；回归覆盖旧档迁移、损坏存档回退、刷新恢复、新资产缺失读档。
- **线上探针**：`scripts/pages-phase06-live-probe.mjs`（`npm run pages:probe`）在 Pages 部署后对在线版本执行，检查 HTTP、部署版本 `phase06-visual`、schema v6、5 个 GLB HTTP 200、`assetState`（旅者/环境/岑岚/游荡者 4 实例）、键盘移动、湿地传送与敌对实例。**结果见 §9**（未实际在线执行通过前不宣称线上通过）。

---

## 6. 06-D 视觉验收（本地实测截图）

证据：`docs/evidence/phase06-visual.json`、`phase06-visual-keeper.png`、`phase06-visual-mire.png`（脚本 `scripts/browser-phase06d-visual.mjs`，无头 Edge 1280×720，真实游戏运行时 GLB；`consoleErrors=[]`，`passed=true`）；以及 `phase06-perf-after-*.png`（有头 1080p）、`phase06b-keeper-*.png`、`phase06c-mire-*.png`。

| 检查项 | 观察 | 结论 |
| --- | --- | --- |
| 玩家与 NPC 风格统一 | 旅者（斗笠/披风/提灯/剑）与岑岚（宽袍/提灯/斗笠轮廓/背印）共享东方幻想配色与低多边形手绘质感；星岚驿日间截图三者同框协调 | ✅ 通过 |
| NPC 与环境协调 | 岑岚站位、提灯暖光与营火/石灯/栈桥氛围一致，夜间提灯青辉更明显（脚本与单测路由） | ✅ 通过 |
| 敌人辨识度 | `phase06-visual-mire.png`：湿地游荡者暗绿甲壳、长肢、锈红臂刃、头部高光，轮廓/配色明显区别于旅者与岑岚，与湿地冷绿+夕阳暖色协调 | ✅ 通过 |
| 动画自然 | 游荡者追击截图为前倾奔跑姿态、玩家移动中旅者步态正常；06-B/06-C E2E 采样真实 clip 状态路由；仍为程序化关键帧动作，精细度低于手工动捕 | ✅ 基础通过（见 §8 局限） |
| 模型穿模 | 抽查截图中角色与地形/栈桥/设施无明显穿模 | ✅ 抽查通过 |
| 阴影 | 角色/敌人接触阴影正常，芦苇近景阴影代理过渡自然，无闪烁/断层；中远景阴影按滞回分级 | ✅ 通过 |
| LOD 跳变 | 06-A 滞回 + 缩放过渡保留；06-D 截图未见过早消失或突变 | ✅ 抽查通过 |
| 材质异常发光/过曝 | 提灯/信标/火盆 HDR 辉光在 Bloom 下保持克制，无材质纯白过曝；阴天与黄昏均正常 | ✅ 抽查通过 |
| GLB 与 fallback 一致性 | fallback 使用同色系程序化角色/敌人（06-B/06-C 截图），轮廓略简化但身份/配色一致，玩法不变 | ✅ 通过 |

说明：截图均为浏览器自动拍摄，不是真人试玩；视觉结论仅基于上述抽查帧，不宣称覆盖所有机位/所有时段。

---

## 7. 测试与证据分类（截至 06-D 本地提交前）

| 类别 | 项目 | 结果 | 证据 |
| --- | --- | --- | --- |
| 本地实际执行 | `npm run ci`（ESLint / tsc / Vitest / Vite build） | 见 §9 回填；06-A/B/C 阶段日志均为 PASS（26 文件 / 276 项于 06-C） | `docs/evidence/phase06-ci.log` |
| 本地实际执行 | `browser-phase06-regression.mjs` | **173/173 PASS**，consoleErrors=0 | `phase06-regression.json`、`phase06-reg-*.png` |
| 本地实际执行（无头） | `browser-phase06b-e2e.mjs` | **12/12 PASS** | `phase06b-e2e.json` |
| 本地实际执行（无头） | `browser-phase06c-e2e.mjs` | **15/15 PASS** | `phase06c-e2e.json` |
| 本地实际执行 | `perf-phase06.mjs after`（有头 1080p） | `passed=true` / `budgetPassed=true`，0 console error | `phase06-perf-after.json` + 13 截图 |
| 本地实际执行（无头） | `browser-phase06d-visual.mjs` | `passed=true`，2 张视觉截图 | `phase06-visual.json` + 2 截图 |
| 代码静态检查 | ESLint / TypeScript / 单测路由断言 | 由 `npm run ci` 覆盖 | 同上 |
| GitHub Actions | CI 与 Deploy Pages | 见 §9 | Actions 页面/HTML 查询 |
| 线上实际探针 | `pages-phase06-live-probe.mjs` | 见 §9 | `docs/evidence/phase06-pages-live.json` |
| 尚未验证 | 真人完整试玩、低端 GPU/核显/Firefox/Safari/移动端、GPU timer/显存、逐帧动作捕捉级对齐 | 不在本阶段宣称范围 | `KNOWN_ISSUES.md` |

**不夸大声明的边界**：无头 Playwright 测试只证明功能链路与资源加载，不等同真人试玩；有头性能只代表本机（RTX 5060 Laptop / Edge 159 / 1080p），不外推到其他硬件；GPU 帧时间/显存为 `null`。

---

## 8. 尚存问题、取舍与已知风险

1. **动作精细度**：岑岚 5 clip、游荡者 8 clip 为程序化关键帧骨骼动画，覆盖必需动作但不如手工动捕自然；Attack 与判定共用 `windup/recover` 进度，未做逐帧动作捕捉级对齐。
2. **QA 皮肤切换卡顿（KI-38）**：`assetSwitch` 阶段因 QA 主动 `attachSkin`/切换材质并触发编译，出现一次 ~908.5 ms 长帧（脚本驱动，不是正常游玩路径）；保留记录，未隐藏。
3. **长跑内存波动**：185 s 长跑中点均值较上半段高 4.30 MB，末值低于初值且 GC 回落规律明显；不宣称零泄漏，未重跑 300 s CDP 快照。
4. **首屏首次渲染占比高**：`firstRender 1558.5 ms` 仍是首屏最大项；`compileAsync` 已证伪回退，后续可研究更细粒度的按需着色器预热而不牺牲首帧。
5. **未做第三片地图/新敌人种类/新 NPC 种类**：本阶段按指令先扩展资产管线与性能稳定化，不改变世界观、核心玩法与区域布局。
6. **视觉证据局限**：第三人称越肩视角下目标常被玩家遮挡，已用侧移+拖拽脚本补拍清晰同框图；仍非全机位覆盖。
7. **Draw Calls 仍偏高**：Default 735 / 长跑 662，主要来自 NPC/敌人/建筑材质拆分与多 pass 阴影；预算内但仍是后续优化空间。

---

## 9. 发布记录（v0.9.0）

- **提交与合并（已推送，未 force push）**：
  - 06-D 分支提交：`ccfe01e`（`feat(phase06-d): integrate v0.9.0 regression, 1080p perf, visual acceptance and docs`），`phase/06-d-integration` 推送至 origin。
  - `develop` 合并提交：`b45556c`（`merge: Phase 06-D integration (v0.9.0) into develop`）。
  - `main` 合并提交：`2916db8`（`merge: Phase 06 v0.9.0 into main`）；附标签 `v0.9.0` 已推送。
  - 历史阶段分支（`phase/06-a-performance=cd9bcd1`、`phase/06-b-npc-assets=9be0389`、`phase/06-c-enemy-assets=18819a2`）保留未删除；`develop`/`main` 线性核对一致。
- **GitHub Actions（实际线上查询 github.com/ghjxyc/Project-Everworld/actions）**：
  - CI #50（06-B 合并 `ff881b8`）success；CI #51（06-C 合并 `9faeea3`）success。
  - CI #52（06-D 合并 develop `b45556c`）success；CI #53（v0.9.0 合并 main `2916db8`）success。
  - Deploy Pages #13（main `2916db8`）**success**，部署完成后才进行线上探针。
- **线上实际探针（`npm run pages:probe` → `scripts/pages-phase06-live-probe.mjs`，2026-12-29T17:23:31Z = 2026-12-30 01:23 北京时间）**：
  - URL：<https://ghjxyc.github.io/Project-Everworld/>，HTTP **200**，页面标题 `Project Everworld · 星岚驿`。
  - 16/16 检查通过，`passed=true`，`consoleErrors=[]`、`failedRequests=[]`：`httpOk`、`noConsoleErrors`、`noFailedRequests`、`titleMode`、`deployedVersion`（`phase06-visual`）、`deployedSchema`（6）、`playing`、`movedWithKeyboard`、`objectiveHud`、`glbHttp200AllFive`（`traveler-rigged.glb`、`wetland-reed-cluster.glb`、`wetland-stone-lantern.glb`、`npc-keeper.glb`、`mire-marauder.glb` 全部 HTTP 200）、`travelerExternalLoaded`（2960 tris / 14 clip）、`environmentGlbLoaded`（芦苇 glb / 石灯 5 实例 3 InstancedMesh）、`keeperGlbLoaded`（loaded/glb / 2788 tris / 5 clip / missing []）、`mireGlbLoaded`（loaded/glb / 2320 tris / 8 clip / 4 实例 activeClips）、`noAssetErrors`、`wetlandVisited`。
  - 证据：`docs/evidence/phase06-pages-live.json`、`phase06-pages-live-run.log` 与 4 张截图 `phase06-pages-live-{title,playing,wetland,mire}.png`。
- **版本与回滚**：`package.json` / `package-lock.json` **0.9.0**；快照 `phase06-visual`；`SAVE_VERSION = 6` 未改。回滚方案：保留 `v0.8.0` 发布提交 `58c4777` 与历史阶段分支；如线上异常可 revert 合并提交并重新部署，不删除旧存档结构。
- 说明：发布记录/文档回填提交会在其后触发一次仅文档变更的 CI 与 Pages 部署；功能构建内容与 `2916db8` 相同。

---

## 10. 文档与资产来源清单

- 更新：`README.md`、`CHANGELOG.md`、`GAME_DESIGN_DOCUMENT.md`（§16）、`ART_PIPELINE.md`、`docs/PERFORMANCE.md`、`KNOWN_ISSUES.md`、`TEST_REPORT.md`、`PROJECT_STATUS.md`、`TASK_BOARD.md`、`public/assets/models/ASSET_SOURCES.md`。
- 阶段报告：`PHASE_06_AUDIT.md`、`PHASE_06_A_REPORT.md`、`PHASE_06_B_REPORT.md`、`PHASE_06_C_REPORT.md`、`PHASE_06_FINAL_REPORT.md`（本文）。
- 资产来源（名称/路径/生成方式/工具/原创/第三方依赖/许可/面数骨骼动画/fallback）：`public/assets/models/ASSET_SOURCES.md`、`ART_PIPELINE.md`，生成器 `tools/assetgen/build-assets.mjs`、`build-keeper.mjs`、`build-mire-marauder.mjs`。

---

## 11. Phase 07 路线建议（待用户确认，不视为已批准）

Phase 06 之后，游戏具备“玩家 + NPC + 敌人 + 环境”四类原创 GLB 资产与可复现生成管线、稳定的 1080p 性能余量（湿地战斗 10% 余量达标、长跑稳定）、v1–v6 存档兼容和 173 项回归安全网。建议下一步从“管线扩展”转入“**可玩内容扩展 + 生活模拟深化**”，推荐首选方案：

**推荐方案 A（平衡优先）：Phase 07 — 星岚生活圈扩展与第二片探索区预研（v1.0.0 候选）**
1. **星岚驿生活模拟深化**：常驻 NPC 增至 2–3 位（第二位原创 GLB 角色 + 分时段日程/个人支线/赠礼/日常委托轮换），让当前只有一位真实 NPC 的星岚驿形成生活感；复用餐岚管线，风险低。
2. **湿地生态与敌人变体**：在湿地游荡者 GLB 管线上做“队长/精英”体型与配色变体（同骨架不同缩放/材质/配件），不改现有战斗数值与种类；加重生点/湿地事件轮换。
3. **星门目标区（新区域）预研与灰盒**：以现有地形/植被/烘焙管线做第三片小型区域灰盒验证（不直接大改世界观），先出性能预算与美术规范评审，再进入正式资产。
4. **技术债清理**：按材质/阴影合批压 Draw Calls；按需着色器预热替代整包 compileAsync；把 300 s 内存快照与低端设备性能档纳入定期验收。

**备选方案 B（内容优先）**：直接制作第三片大区域并新增敌人/NPC 种类，风险是地图与资产工作量大幅上升、性能与回归成本高。
**备选方案 C（系统优先）**：先做联机/经济/建造等新系统，风险是偏离当前单人开放世界动作 RPG 的已验证核心，返工成本最大。

建议按方案 A 推进：先补星岚驿生活圈与敌人变体，再评估新区域灰盒；请用户确认 Phase 07 方向后再开工。