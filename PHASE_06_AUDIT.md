# Project Everworld — Phase 06 审计报告

**阶段：** Phase 06：资产管线扩展与性能稳定化（Asset Pipeline Expansion & Performance Stabilization）
**目标版本：** v0.9.0
**审计日期：** 2026-12-30
**审计基线：** `main` / `develop` = `58c4777`（Phase 05 / v0.8.0 已发布）
**审计方式：** 本地仓库真实代码与文档静态审计 + 远程 `git ls-remote` 核对 + GitHub Actions 页面实查 + 已提交性能/测试证据复核。

---

## 1. 仓库与发布状态

| 项目 | 实际状态 |
| --- | --- |
| 当前分支 / HEAD | `main` @ `58c4777`；`develop` 同点 |
| 工作区 | 干净，无未提交改动 |
| 远程同步 | `origin/main`、`origin/develop` 均为 `58c4777`（`git ls-remote` 实测） |
| 阶段分支 | `phase/05-a-quality`=`b0285a7`、`phase/05-b-visual`=`338579b`、`phase/05-c-integration`=`58c4777`；历史 `feature/*` 分支保留未删 |
| 版本 | `package.json` `version: 0.8.0`；Git tag 当前无远程标签（`ls-remote --tags` 为空，v0.8.0 为仓库文档/发布口径） |
| CI 最近运行 | GitHub Actions 实查：CI `#49`、`#48` SUCCESS；Deploy to GitHub Pages `#12`、`#11` SUCCESS（全部 completed） |
| 在线版本 | https://ghjxyc.github.io/Project-Everworld/ —— Phase 05 最终报告记录线上探针 14/14 通过（deployed version `phase05-visual`、存档 schema v6、3 个 GLB HTTP 200、无 console/page error） |
| 测试/工程栈 | TypeScript 6.0.3、Vite 8.4.6、Three.js 0.188、WebGL2、Vitest 5.1.2、ESLint 10.17、Playwright-core 1.66.1；Node 22 |

**结论：** Phase 05 已真实合并、提交、部署并线上验证；工作区可直接从 `main` 拉出 `phase/06-a-performance` 开始 Phase 06，无需等待或修复基线。

---

## 2. 文档与代码一致性审计

已核对文档：`README.md`、`GAME_DESIGN_DOCUMENT.md`、`ART_PIPELINE.md`、`ASSET_MANIFEST.md`、`ASSET_SOURCES.md`（位于 `public/assets/models/`）、`docs/PERFORMANCE.md`、`KNOWN_ISSUES.md`、`TEST_REPORT.md`、`CHANGELOG.md`、`PHASE_05_AUDIT_REPORT.md`、`PHASE_05A_REPORT.md`、`PHASE_05B_REPORT.md`、`PHASE_05C_REPORT.md`、`PHASE_05_FINAL_REPORT.md`、`PROJECT_STATUS.md`、`TASK_BOARD.md`、`docs/SAVE_SYSTEM.md`。

审计结论：
- 文档与代码在玩法系统、存档 v6、GLB 资产管线、LOD/交互门控、性能预算口径上一致；未发现阻断性文档冲突。
- 差异/口径提示（非阻断）：
  1. Git 远程无版本 tag，版本发布以 `package.json` + `CHANGELOG.md` + Pages 部署为准；Phase 06 发布 v0.9.0 时将补打 `v0.9.0` 标签。
  2. `KNOWN_ISSUES.md` 中 KI-36（湿地/长跑三角面余量小）、KI-06（敌人/NPC/建筑程序化）、KI-37（旅者关键帧、石灯偏亮）、KI-30（首帧准备）、KI-27（内存观察）、KI-25（fps 量化口径）为 Phase 06 直接工作项。
  3. `wetlandTraversal` 的 fps 与帧时间口径存在量化/采样窗口不一致（KI-25），Phase 06 性能脚本会显式记录 `fpsConsistency` 并保留原始帧时间分布，不用 FPS 单独下结论。

---

## 3. 功能实现状态盘点（已实现 / 部分实现 / 仅设计）

### 3.1 已实现（有代码 + 测试/证据）
- **两片区域**：星岚驿与沉星渡湿地（地形、建筑、栈桥、水塘、残塔、环境叙事、宝箱、信标、星门、营地、队长、日常委托/掉落限制）。
- **核心玩法**：移动/相机/冲刺/闪避、近战连招/重击、敌人 AI（巡逻/警戒/追击/抬手/恢复/硬直/脱战/死亡/复活/远程投射物）、属性/装备/成长/熟练度、背包/采集/制作/生活站点/休息/灯油。
- **世界模拟**：NPC 三人（岑岚 `keeper`、闻砚 `artisan`、云朔 `ranger`）四时段日程、路径点采样、对话分支、任务交互、昼夜/天气氛围、交互距离与战斗威胁门控。
- **存档**：`SAVE_VERSION = 6`，`save.ts` 具备 v1→v6 迁移与 sanitize；`storage.ts` 使用 IndexedDB `everworld-save` + localStorage fallback。
- **资产管线（Phase 05）**：`tools/assetgen` 零依赖 GLB 生成器（`glb.mjs` / `geometry.mjs` / `build-traveler.mjs` / `build-assets.mjs`）生成 3 个原创 GLB：
  - `public/assets/models/traveler-rigged.glb`（2960 tris、11 primitives、11 材质、23 骨骼、14 clips）
  - `public/assets/models/wetland-stone-lantern.glb`（456 tris、3 材质、高约 1.78m）
  - `public/assets/models/wetland-reed-cluster.glb`（98 tris/簇、vertexColors）
  - `asset-manifest.generated.json`、`ASSET_SOURCES.md`
- **运行时加载**：`assetPipeline.ts`：`loadRiggedGltf`（fetch + 15s AbortController + `GLTFLoader.parseAsync`，无 Draco）、`RiggedAsset.dispose`、`ASSET_MANIFEST`；`travelerAsset.ts`（`CharacterSkin` 适配，14 clip 映射、one-shot 按进度同步、`missingClips` 记录）；`environmentAssets.ts`（芦苇 GLB 替换 680 实例几何/材质、石灯 3 个 InstancedMesh × 5 实例、失败回退程序化石灯）；`app.ts` 首帧后 `setTimeout(startPhase05AssetLoad, 0)` 并行加载，失败 `console.warn` 保留程序化旅者/芦苇。
- **性能/LOD 基础设施（Phase 05-A）**：
  - `lod.ts` / `lodScene.ts`：可见性滞回（敌 48/58m、NPC 50/60m）、平滑缩放包络、阴影分级（敌 36/44m、NPC 32/46m）、芦苇阴影滞回（26/34m）。
  - `interactionRules.ts`：威胁半径 8.5m，HUD 与执行同源。
  - `bootProfile.ts`：分段首屏计时与资源计时。
- **测试体系**：Vitest 23 文件 264 项（含 `phase05a.test.ts` 14 项、`phase05b.test.ts` 6 项、`save.test.ts` 等）；Playwright 脚本：`browser-phase05a-e2e.mjs`(44)、`browser-phase05b-visual-e2e.mjs`(31)、`browser-phase05-regression.mjs`(173)、`browser-memory-phase05.mjs`(300s + CDP Heap Snapshot)、`perf-phase05.mjs`(11 阶段 + 185s 长跑)、`pages-phase05-live-probe.mjs`(14)。

### 3.2 部分实现 / 仅设计
- **NPC 真实 GLB**：无。`npcSystem.ts` 仍全部程序化模型（`createNpcModel`：圆柱/球/帽/法杖/工具卷/提灯 + `bakeStaticGroup` 刚体合批），无 `NpcSkin` 接口、无 NPC GLB 加载/动画/fallback 状态。
- **敌人真实 GLB**：无。`enemySystem.ts` 仍全部程序化模型（`createMarauderVisual('default'|'mire')`、`createSentinelVisual('default'|'captain')`）；`EnemyVisual` 接口已存在（root + update），可作为 GLB 接入点，但无 GLB 加载、动画混合、LOD 动画降频或 fallback 状态。
- **资产缓存/生命周期**：`assetPipeline` 只有单次加载 + dispose 能力，没有统一的带容量/引用计数的资源缓存，也没有重复加载去重；Phase 05 各 GLB 只加载一次，因此尚未暴露重复加载问题。
- **首屏加载**：有分段计时，但没有关键资源优先级队列、shader 预热/并行编译、非关键资源延迟调度；当前首帧前同步执行 `composer.render`（含全部 shader 编译与阴影图首次生成）。
- **场景切换清理**：两片区域在同一 Scene 中常驻，无真正场景卸载；需补充的是长时运行内存观察、临时对象/事件监听器审计与资源容量控制，而不是伪场景切换。

### 3.3 审计中发现的关键风险
1. **湿地/长跑三角面余量过小（KI-36）**：Phase 05 有头 1080p 证据：
   - `wetlandCombat`：185.6 fps / 4.99ms / P95 8.3ms / Draw Calls 629 / **Triangles 853,696**（预算 878,000，余量 24,304 = 2.8%）。
   - `longRun`（185s 湿地战斗）：225.5 fps / 4.25ms / 673 calls / **858,730 tris**（余量 2.2%）。
   - 80% 以上余量消耗在**阴影通道 + 投影体**：`wetlandRenderBreakdown`（湿地区域）单帧可见三角面 358,650，投影体合计 194,402；其中树 70,920 tris（银杏 39,192 / 松 19,440 / 花树 12,288）、湿地芦苇 66,640 tris（680 × 98，近景投影时阴影通道再计一次）、草甸草 43,500（14,500 × 3）、野花 19,440（360 × ~54）、湿地莎草 10,800、地形 83,168。太阳阴影相机为 ±44m / 2048 / PCFShadowMap。
   - 06-B/06-C 引入真实 NPC/敌人 GLB 与骨骼动画后还会增加数千至万余三角面与 draw call，若不先扩容余量，必然爆预算。
2. **首屏首帧准备耗时高（KI-30）**：`bootProfile` 实测 `titleShown=1285.3ms`、`firstFrame=2807.8ms`，`firstRenderMs=1522.4ms`；其中 world-create 375.1ms（terrain 185.8 + nature 148.5 + structures 36.7）、PMREM 203.8ms、systems 183.4ms（enemies 160.7）、renderer-init 316.4ms。首帧 1.5s 主要消耗在首次 `composer.render` 的 shader 编译 + 阴影图生成，阻塞玩家进入可玩状态。
3. **内存长时观察（KI-27）**：300s `phase05-memory.json`：Heap 23.17→25.82MB(+2.65)，renderer geo 356→497、tex 29→31、program 61→107 约 210s 进入平台期，DOM 284→892；两次 Heap Snapshot 总大小 25.8→30.1MB，detached 10→10 但字节 +668,568B；增长主要来自 array elements/InstructionStream/Object/VAO/UniformLocation/Array。不宣称零泄漏。
4. **多硬件/GPU 指标限制（KI-05 / KI-11）**：本机 Edge 可通过 `WEBGL_debug_renderer_info` 取得 renderer 字符串，但 `EXT_disjoint_timer_query_webgl2` 不可用，GPU 帧时间与显存必须为 `null`，不得估算；性能结论仅代表本机有头 Edge，不代表所有设备。
5. **既有观感残留**：石灯核心偏亮（KI-37 部分）、残塔上方深色横梁略生硬（历史几何，不在本阶段强行重构）；旅者程序化关键帧节奏可继续优化但非本阶段主项。
6. **攻击动画与判定同步风险（06-C 特有）**：现有 `windup` 到达 `def.windupTime`（0.72s for `mire-marauder`）当帧才执行 `hitPlayer`，`windup` 期间只转向；若 GLB `Attack` clip 时长与 `windupTime + recoverTime` 不匹配，必须用归一化进度同步而不是依赖 clip 自身时长，且不能把伤害移入动画事件导致无动画/丢判定。

---

## 4. 现有 NPC / 敌人 / 存档 / 性能脚本关键实现事实

### 4.1 NPC 系统（`src/game/npcSystem.ts`）
- `createNpcSystem(scene, colliders, ecs)`；`NPC_DEFINITIONS` 在 `npcData.ts`。
- `createNpcModel(def)` 返回 `{ root, rig, leftLeg, rightLeg, leftArm, rightArm, head, lanternMaterial, accentMaterial }`；`root.name = npc-${id}`；`applyPose` 驱动腿/臂摆动、bob、head 点头；`update` 内 LOD 滞回 + envelope + `createShadowLodController(root, NPC_SHADOW_LOD)` + 提灯 emissive（nightFactor）+ accent 呼吸。
- 交互/任务/对话通过 `NpcSnapshot`（x/z/yaw/activity/phase/moving/interactRadius）与 `setTalkingNpc` 驱动；`applyPose` 里 talking 时面向玩家。
- 存档只保存 `npcs.talked` 等对话标记，不保存 NPC 网格状态；`snapToSchedule(minuteOfDay)` 在启动/读档后定位。更换视觉模型不改变任何持久化结构。
- **06-B 接入方案**：新增 `NpcSkin`/`npcAsset.ts`，保留 `createNpcModel` 为 fallback；`createNpcSystem` 暴露 `attachSkin(id, skin)`、`setNpcAssetMode('auto'|'procedural')`、`getAssetStates()`；GLB 加载异步在首帧后，不影响 NPC 逻辑/时间表/存档。优先试点 `keeper` 岑岚（星岚守望者：宽帽、深青袍、金边、法杖星饰、提灯；配色 robe `#214247` / trim `#d6b170` / skin `#e7c3a1` / hair `#2c3138` / accent `#ffcf8a`），辨识度与现有场景协调。
- 需要动画：`Idle`（站立待机）、`Walk`（行走）、`Talk`（交谈）、`Turn`（转身/方向调整）；可另加 `Rest` 供休息日程，但至少 4 个必需 clip。`Talk` 在 `talkingNpcId===id` 时循环播放；`Turn` 在移动方向与当前 yaw 差较大/小角度调整时播放或混合；`Walk` 速率随移动速度；`Rest`（若实现）在 `activity==='rest'` 且非 talking 时播放。

### 4.2 敌人系统（`src/game/enemySystem.ts`）
- `EnemyKind = 'marauder'|'sentinel'|'mire-marauder'|'sentinel-captain'`；`mire-marauder` 名称「湿地游荡者」，HP 54 / 攻 12 / 防 5 / 速 2.55 / 半径 0.55 / 警戒 6.4 / 脱战 14 / 攻击范围 2.05 / 弧 1.7 / windup 0.72 / recover 0.95 / 冷却 1.5 / 近战（`attackStyle:'melee'`）。
- 4 个实例：`mire-1`(17,90, wetland-wild)、`mire-2`(-12.5,100.8, wetland-camp)、`mire-3`(-8.2,104.6, wetland-camp)、`mire-4`(30,104, tower-front)。`sentinel-2` 在营地，`captain-1` 在残塔。
- `createMarauderVisual('mire')` 程序化模型 `root.scale=0.9`，`bakeStaticGroup` 合批，材质 cloak/leather/armor/bone/dark/blade/eye；`update(info)` 根据 `state/stateTime/windupTime/staggerDuration/hitFlash/deadTimer/moveBlend/stride` 驱动姿态，`dead` 分支对 `root.rotation.x` 做倒地；`applyPlayerHit` 造成硬直/死亡；`respawnEnemy` 重置 root/scale/rotation/visual。
- `EnemyVisual` 接口已是天然适配层；`EnemyEntity` 已有 `baseScale`、`lodEnvelope`、`shadowLod`。**06-C 接入方案**：新增 `enemyAsset.ts` / `EnemyAssetRegistry`，在 `buildEnemy` 中为 `mire-marauder` 尝试使用已加载的 `mire-marauder.glb`，未加载/失败/动画异常时保留/回退 `createMarauderVisual('mire')`；GLB visual 遵循同一 `root`（root.scale = 0.9，不覆盖 `root.rotation.x`，死亡倒地放到内部 `body` 或动画 clip）；动画映射：`idle/return→Idle`、`patrol/walk→Walk`、`alert→Idle/Turn`、`chase→Chase`、`windup+recover→Attack`（`windup` 段按 `stateTime/windupTime` 映射到攻击前摇，`recover` 映射收招；保证与 0.72s 判定帧对齐）、`stagger→Hit`（按 `staggerDuration` 同步；受击瞬间叠加 `Hit` clip 进度）→`Stagger` 可选独立 clip、`dead→Death`（按 `deadTimer` 同步，0.9s 后隐藏由原逻辑控制）；保留 `eye/blade emissive` 可映射到材质/发光子 mesh。多敌人 LOD：超过一定距离（如 >24m）动画降频（每 2/3 帧更新一次 `mixer`），CLIP 简化为低频；不能把动画当作伤害来源。
- **验证风险**：`ENEMY_LOD` 与 `shadowLod` 通过遍历 `root` 内的 mesh 切换 `castShadow`；GLB visual 挂载后 `createShadowLodController` 应覆盖新 mesh（需要在 attach 后重建 shadowLod 或提供 refresh 方法）。

### 4.3 存档（`src/game/save.ts` / `storage.ts`）
- `SAVE_VERSION = 6`、`SAVE_KEY = 'slot-1'`；包含 `npcs.talked`、`combat.defeatedEnemies`、`wetland.*`、`worldTime`、`daily` 等。Phase 06 更换 NPC/敌人视觉不新增持久化字段，**优先保持 v6 不变**。若最终无新增字段，则不升版本；测试旧存档 v1-v6、损坏存档、刷新恢复、资产缺失读档。

### 4.4 性能脚本（`scripts/perf-phase05.mjs`，作为 06 性能基线脚本）
- 有头 Edge 1920×1080 DPR1；11 阶段：idleOverview、exploration、wetlandTraversal、combat、wetlandCombat、workbenchEnhance、lifeSimulation、dayNightCycle、npcDialogue、lorePanel、longRun（185s 湿地战斗循环）。输出阶段 summary（fps/frameMsAvg/P95/cpu/render/drawCalls/triangles/heap/sceneLoad）、`idleRenderBreakdown`、`wetlandRenderBreakdown`、`bootProfile`、`assetState`、`longRunTimeline`/`longRunHeapSummary`、截图。
- 预算硬上限：**Draw Calls <= 933，Triangles <= 878,000**（Phase 04 上限，Phase 06 不修改数字）。
- Phase 06-A 要求最重场景保留约 10% 三角面余量（即 ≤ 790,200 tris），不得改预算伪装达标。Phase 06 新增 `scripts/perf-phase06.mjs`（保留 phase05 脚本原样），增加帧时间分布（P50/P95/P99、>16.67ms 与 >33.3ms 帧占比）、首屏分段/可交互时间、assetState 扩展、NPC 聚集场景、场景结构检查；证据输出前缀 `phase06-*` 到 `docs/evidence/`。

---

## 5. Phase 06 实施计划

### 06-A：性能余量与加载优化（分支 `phase/06-a-performance`）
1. **湿地性能与三角面余量**：
   - `nature.ts`：降低树木多边形（保持近景轮廓；减少球体/锥体分段、trunk/branch 分段），目标树 70,920 → 约 40k（主通道 + 阴影双计收益约 6 万+）；适度降低野花花瓣/花心分段（360 朵 ~19k → ~8k）；保留草甸与湿地草密度（不通过砍近景密度降质）；芦苇：不要删除近景投影氛围，改为降低单簇三角形（程序化与 GLB 同步降复杂度/或可选简化投影代理）并保留 680 实例与 26/34m 阴影滞回；将湿地芦苇阴影改为更轻量的投影几何（若无法单独代理则以降低 GLB 芦苇面数实现，并重新生成 GLB + 来源记录）。
   - 对湿地/长跑最重场景目标 ≤ 790,200 tris；若未达到，报告实际差距、原因和替代方案。
2. **首屏加载**：
   - 首帧前工作剖析：拆分并减少主线程长任务（地形/植被生成可下放；如果必须同步，记录真实耗时）。
   - 加入可观测的 `bootProfile` 细粒度分段（例如 `load:first-paint` 与资源阶段），不隐藏加载；首帧后（`requestAnimationFrame` 下一帧 / `setTimeout 0`）加载 3 个 GLB 的逻辑保留，并优先关键资源（角色 GLB 优先，环境资产并行/延迟），失败 fallback。
   - 尝试 shader 预编译（`renderer.compileAsync` 或减少材质 count）以降低首次 `composer.render` 阻塞；保持诚实 `sceneLoadMs` 与 `wallTimeToPlayingMs`。
3. **资源生命周期**：审查临时 Geometry/Material/Texture、Mixer/Action、event listener、DOM detached；在 `assetPipeline` 增加带容量上限的缓存/去重（避免重复 fetch/parse）；对场景切换（当前同场景）做显式资源统计与上限保护，不销毁共享资源。
4. **验收**：`perf-phase06.mjs` 有头 1080p 采样（默认/湿地探索/湿地战斗/NPC 聚集/长跑/资产切换）、`npm run ci`、Phase 05 回归（保留旧脚本，必要时新增 phase06 版本断言脚本）；更新 `docs/PERFORMANCE.md`、`KNOWN_ISSUES.md`、`TEST_REPORT.md`、`PHASE_06_A_REPORT.md`；提交并推送分支跑 CI。

### 06-B：NPC 真实 3D 资产试点（分支 `phase/06-b-npc-assets`）
- 试点 `keeper`（岑岚）。扩展 `tools/assetgen`：新增 `build-npc.mjs`（或通用 rigged 角色构建器）产出 `public/assets/models/npc-keeper.glb`：原创宽檐帽 + 星纹长袍 + 金边饰带 + 法杖星饰/提灯 + 面部/发饰；骨骼（Root/Hips/Spine/Chest/Neck/Head/Shoulder/Arm/ForeArm/Hand/Thigh/Shin/Foot/Staff 等 20+ 骨骼）；蒙皮权重（按骨骼线段距离衰减，类似 traveler）；PBR 材质（robe/trim/skin/hair/accent/glow，emissive 星饰/提灯）；面数预算约 2,500–3,500 tris（不超过 4,000）。动画 clips：`Idle`、`Walk`、`Talk`、`Turn`，可选 `Rest`。GLB 来源记录写入 `ASSET_SOURCES.md` / manifest。
- `npcAsset.ts`：`NpcSkinHandle`（root、update、dispose、clipNames、missingClips、activeClip），LoopRepeat 循环 + crossFade；`missingClips` 容错；动画异常/加载失败不得让 NPC 消失，回退程序化。`npcSystem.ts`：支持 `attachSkin(id, skin)`、`setNpcAssetMode('auto'|'procedural')`、`getAssetStates()`；`applyPose` 在有 skin 时驱动 skin、保留程序化 rig 作为 fallback；根节点位置/缩放/可见性/LOD/阴影仍由原系统控制。
- `app.ts`：首帧后关键资源优先加载 keeper GLB（或与其他 GLB 顺序可观测），失败 `console.warn`；QA API 扩展 `getAssetState().npcs`、`setNpcAssetMode`；测试：Vitest（clip 映射/fallback/状态）、E2E 有头（GLB 正常、404/失败回退、动画异常回退、对话/任务/四时段/存档恢复）；更新 `ART_PIPELINE.md`、`TEST_REPORT.md`、`PHASE_06_B_REPORT.md`。

### 06-C：湿地游荡者真实 3D 资产试点（分支 `phase/06-c-enemy-assets`）
- 新增 `build-mire-marauder.mjs` → `public/assets/models/mire-marauder.glb`：原创湿地生态造型（苔藓披风/芦苇穗肩饰/骨面/鹿角/锈蚀砍刀/发光眼），与 `mire-marauder` 现有 0.9 缩放与 2.05m 攻击范围匹配；骨骼、蒙皮、材质（含 blade/eye emissive 子材质）；面数预算约 2,000–3,000 tris；clips：`Idle`、`Walk`、`Chase`、`Attack`、`Hit`、`Stagger`、`Death`（可加 `Alert`/`Return`）。
- `enemyAsset.ts` / `enemySystem.ts`：GLB 加载注册表 + `createMireAssetVisual`；保持 `EnemyVisual` 契约与 `root.scale=0.9`；动画与 AI 状态/时间同步（`windup` 0.72s 与 `Attack` 前摇同步、判定仍在 `stateTime>=windupTime` 执行；`recover` 收招；`stagger`/`Hit`；`dead`/`Death`）；保留 `Hit` 受击闪烁可映射材质 emissive；多敌人距离降频动画（>24m 每 2 帧/或 0.5 倍更新，>40m 每 3 帧；影子/可见性仍走 05-A LOD）；加载失败/动画异常回退程序化视觉；QA 状态 `getAssetState().enemies` / `setEnemyAssetMode('auto'|'procedural')`。
- 验证原有全部战斗逻辑：属性/仇恨/巡逻/追击/攻击判定冷却/受击硬直/失衡/脱战/死亡/复活/掉落/经验/营地清场/日常奖励限制；E2E + 单元测试 + 多敌人性能（湿地战斗 4 敌人与长跑），更新 `ART_PIPELINE.md`、`ASSET_SOURCES.md`、`TEST_REPORT.md`、`PHASE_06_C_REPORT.md`。

### 06-D：系统整合、验收与 v0.9.0 发布（分支 `phase/06-d-integration`）
- 完整回归（启动/两图/移动相机/战斗/背包/采集/制作/装备/成长/熟练度/NPC 四时段/对话/任务/昼夜/信标/星门/环境叙事/日常委托/宝箱/存读档/v1-v6 迁移/损坏存档/刷新恢复/资产缺失读档/GLB 正常与失败 fallback）。
- 性能验收与 Phase 05 同条件对比（1080p、60 FPS≈16.67ms，记录帧时间分布 P50/P95/P99、超标帧占比），含默认、湿地探索、湿地战斗、NPC 聚集、长跑；GPU 指标不可得保持 null。
- 视觉验收（旅者/NPC 风格、NPC/环境、敌人辨识度、动画自然度、穿模、阴影、LOD 跳变、材质过曝、GLB 与程序化一致性）并保留截图证据。
- 文档更新：README、CHANGELOG、GAME_DESIGN_DOCUMENT、ART_PIPELINE、PERFORMANCE、KNOWN_ISSUES、TEST_REPORT；生成 PHASE_06_AUDIT.md、PHASE_06_A_REPORT.md、PHASE_06_B_REPORT.md、PHASE_06_C_REPORT.md、PHASE_06_FINAL_REPORT.md；资产来源记录完整（名称/路径/生成方式/工具/原创/第三方/许可/面数/骨骼/动画/fallback）。
- 版本 v0.9.0；合并流程：各阶段分支独立提交 → 验证 CI → 合并 develop → 合并/验证 main（不强制推送、不删历史分支）；GitHub Actions Deploy Pages 确认完成；运行新 `pages-phase06-live-probe.mjs` 线上探针（版本 `phase06-visual`、存档 v6、4 个 GLB HTTP 200、NPC/敌人 GLB 状态、键盘移动、无 console/page error），记录线上证据后宣布发布；提交并补打 `v0.9.0` tag。最后输出 Phase 07 路线建议（仅建议，不擅自开工）。

---

## 6. 审计结论

- 基线干净、Phase 05 已上线，可立即进入 06-A。
- 最大技术风险是湿地/长跑三角面余量（2.8%/2.2%）与首帧 1.5s 阻塞；06-A 必须先完成真实优化并通过有头性能采样验证，再允许 06-B/06-C 增加新资产。
- 所有新增资产保持原创、零第三方依赖、程序化 fallback；存档 v6 不升级；不触碰既有玩法规则与世界观。
- 性能/测试结论严格区分「本地实际执行 / GitHub Actions / 线上探针 / 静态检查 / 尚未验证」，GPU 指标不可得即 null。