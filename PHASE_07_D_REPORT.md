# PHASE 07-D REPORT — 技术债清理、完整回归与 v1.0.0 候选验收

- 阶段：Phase 07-D（技术债清理与最终验收）
- 分支：`phase/07-d-quality-release`（基于已合并 07-A/B/C 的 `develop` `79dfffa`）
- 日期：2026-12-30（Asia/Shanghai）
- 版本：`package.json` / `package-lock.json` **1.0.0**；快照 `phase07-visual`；`SAVE_VERSION = 6`（未升版）
- 证据来源标记：**本地实测**（有头/无头 Edge + Node/Vitest）｜**静态检查**（ESLint/tsc）｜**历史证据**｜**未验证**。本报告不含未实际执行的 GitHub Actions / 线上结论（见 `PHASE_07_FINAL_REPORT.md` 的发布记录）。

---

## 1. 本阶段完成内容

### 1.1 KI-40 第三人称越肩镜头遮挡

- `src/game/camera.ts`：
  - 新增 `setFocusPoint(point | null)`、`shoulderOffset` 只读属性、纯函数 `computeOcclusionShoulder(playerX, playerZ, forwardX, forwardZ, focusX, focusZ, base = 0.56)`。
  - 当目标位于前方走廊内（`forwardDist > 0.25 m`、偏角 `< 0.5 rad`、距离 `0.8–12 m`）时，在基础肩位 0.56 上平滑增加最多 0.34 m（范围 0.56–0.90 m）；距离越近、偏角越小增量越大；目标在身后、过远、侧向或重合时保持基础 0.56。
  - 控制器内部 `currentShoulder` 用指数阻尼（7/s）平滑过渡，瞬时/无 pivot 调用直接取目标值，`setView` 时重置为 0.56。**没有把镜头整体拉远**，保持原越肩视角与锁定逻辑。
- `src/game/app.ts`：
  - `updateCameraOcclusionFocus()` 在 playing 主循环 `cameraController.update` 前执行：按当前 `yaw` 扫描前方 12 m 内的存活敌人与 9 m 内的 NPC，取走廊横向阈值 `0.95 + dist × 0.14` 内评分最高者（敌人 aggro 权重更高，NPC 次之），设置 `setFocusPoint(x, player.y + 1.15, z)`，否则清空。
  - `DebugSnapshot.cameraOcclusion = { shoulderOffset, focusActive }` 暴露给 QA；现有相机墙体/地形碰撞与越肩偏移逻辑保留。
- 实测（本地无头 Edge 1280×720，`phase07d-e2e.json`，9/9 PASS）：
  - 传送至白昼闻砚附近并朝向目标：`focusActive=true`，`shoulderOffset > 0.56` 且 `≤ 0.90`。
  - 转身背向目标 1 s 后：`focusActive=false` 或 `shoulderOffset` 回落（平滑回归基础 0.56）。
  - 未做真人逐帧视觉验收；采用「肩位自适应平滑扩宽」，**未实现**遮挡物淡化/角色局部透明化/SphereCast 射线选目标，也未验证所有建筑柱体与极端转角；如实列为未完成项。

### 1.2 KI-38 资产切换瞬态卡顿

- 保留并复用资产句柄与缓存（`attachSkin(null, { dispose:false })`），不重复 parse GLB。
- 本地实测：
  - `phase07d-e2e.json`：QA 连续 3 次 `setNpcAssetMode('procedural' ↔ 'auto')`，同步调用 `detachMs/attachMs` 均 ≤ 0.2 ms（句柄保留、无 GLB 重解析）。
  - `phase07d-perf.json` 的 `assetSwitch` 阶段（角色程序化 ↔ GLB 切换）：`max 933.3 ms`，1 帧 > 16.67 ms（`over16=1`），p50 4.2 / p95 4.3 / p99 4.3 ms。
- 结论：**QA 主动切换皮肤的一次 ~0.9 s 长帧仍存在**（发生在角色 GLB 重挂/首帧渲染路径），仅正常玩家流程不会触发；按用户优先级低于镜头/内存，未强行以牺牲加载稳定性换取指标。保留为低优先级已知问题。

### 1.3 KI-27 / 长跑内存（编号说明）

- README/KNOWN_ISSUES 中当前 **KI-27** 还用于「无真人完整试玩记录」，历史 Phase 05 又以 **KI-27** 记录 Heap 长跑锯齿；用户指令中的「KI-27 内存」在本仓库对应这条历史内存项，Phase 06-D 又将其合并进 **KI-40**（越肩遮挡 + 长跑内存后段略高）。本报告按实际内容执行内存长跑，不擅自改编号。
- 新增 `scripts/memory-phase07d.mjs`：本地 **无头 Edge 1280×720 DPR1**，真实 300 s（实测 **300.99 s**，68,773 帧采样）连续游走：轮流传送营地/星港门/闻砚/岑岚/湿地灯柱/敌人 mire-1/2/4，配合 `advanceGameMinutes` 跨昼夜、周期性资产 detach/reattach、真实循环攻击；CDP `HeapProfiler.takeHeapSnapshot` + `HeapProfiler.collectGarbage` 前后快照、每 10 s `Runtime.getHeapUsage` 与 `Memory.getDOMCounters`。
- 证据 `docs/evidence/phase07d-longrun.json`（本地实测，无头，不作为有头性能结论）：

| 指标 | 前/初 | 后/末 | 差值/说明 |
| --- | ---: | ---: | --- |
| `Runtime.getHeapUsage` 前半/后半均值 | 24.253 MB | 33.820 MB | **+9.567 MB**（末值非单调；峰值 46.644、最低 17.664 MB） |
| CDP Heap Snapshot 节点数 | 462,328 | 479,870 | +17,542 |
| CDP Heap Snapshot self size | 31.964 MB | 33.391 MB | **+1.427 MB**（强制 GC 后） |
| Detached 计数（`detachedness=2`） | 16 | 16 | 0 增长；样本名前 20 项均为 `<canvas width="128" height="128">`（启动即存在，非本次长跑新增） |
| DOM counters | documents 1 / nodes 757 / listeners 69 | documents 1 / nodes 803 / listeners 69 | nodes +46；listeners 0 增长；documents 不变 |
| Renderer memory | geometries 435 / textures 73 / programs 89 | geometries 539 / textures 194 / programs 92 | geometries **+104**、textures **+121**、programs +3 |
| GLB 资产缓存 | 6 项 / 2,146,092 B / hits 6 / evictions 0 | 6 项 / 2,146,092 B / hits 6 / evictions 0 | 无重复加载；缓存上限 16 项 / 24 MiB |

- 帧/渲染统计（该无头长跑）：FPS 226，p50 4.2 / p95 4.3 / p99 8.3 / max 962.4 ms，>16.67 ms **2 帧（0.33%）**；draw calls 602 / triangles 660,788；`consoleErrors=[]`、`pageErrors=[]`；GPU 帧时间/显存 `null`。
- **区分与结论**：
  - Heap 总量存在大幅周期波动（最低 17.664 MB，符合 GC 回收），不是单调直线增长。
  - 强制 GC 后 Heap Snapshot self size 仍 **+1.427 MB**，且前后半均值 +9.567 MB、Renderer 侧 geometries/textures 明显增加，属于**持续性增长/可疑资源保留**信号，**不能宣称无泄漏**。
  - 资产缓存计数稳定、DOM 事件监听不增长、Detached 不增长，排除「重复 GLB 缓存/事件监听/Detached canvas 持续增长」这几条路径。
  - 增长对象级归因（哪类几何/纹理、是否一次性区域懒加载或场景切换未释放）**未验证**：仅分析了快照聚合字段，未做 retaining tree / allocation timeline 归因；未区分「一次性区域变体懒加载后未再增长」与「持续泄漏」。需 Phase 08 做多轮 300 s + 快照 diff/支配树确认。
- 首屏/资源加载与 Draw Calls 复核见 §2 的 `phase07d-perf.json`（本地有头 1080p）。
- 材质/阴影合批、InstancedMesh、远景剔除、GLB 预取/缓存容量/淘汰复核：
  - `getRenderBreakdown()` 显示植被/芦苇/石灯/树/野花/岩石均使用 `InstancedMesh`（如 `meadow-grass` 14,500 实例 1 个 draw call、`wetland-reeds` 680 实例 1 个 draw call、`wetland-sedge` 3,600 实例 1 个 draw call、`wetland-stone-lanterns` 5 实例 3 个 InstancedMesh）。
  - 既有 `renderBatch.ts` 静态合批保留；`assetPipelineStats` 6/6 预取命中、`cachedBytes 2,146,092`、`cacheMaxEntries 16`、`cacheMaxBytes 25,165,824`、`evictions 0`（容量未触顶，淘汰路径仅由单测覆盖，未在 300 s 实测触发）。
  - 首屏：有头 1080p 实测 `apiReadyMs 1267`、`titleReadyMs 1273`、`bootProfile.titleShownMs 1220.7`、`bootProfile.firstFrameMs 2867.7`、`sceneLoadMs 2704.3`、`walletTimeToPlayingMs 5942`；6 个 GLB 在首帧后预取均约 20–24 ms（本地）。
  - 未新增合批/剔除架构改造；`phase07d-perf.json` 的 `high` 湿地战斗 616 calls / 689,602 tris 在预算内。

### 1.4 低端性能档（软件限制模拟，非真实低端硬件）

- 新增 `src/game/qualityProfiles.ts` 三档与 `getQualityProfile`；`app.ts` 新增 `applyQualityProfile(name)` 与 DebugApi `setQualityProfile(name)`，`DebugSnapshot.quality` 暴露 `profile/pixelRatio/cameraFar/shadows/bloom/fogDensity/vegetationScale/lodBias`。

| 档位 | pixelRatioScale / max | cameraFar | shadows | bloom | fogScale | vegetationScale | lodBias |
| --- | --- | ---: | --- | --- | ---: | ---: | ---: |
| high（默认） | 1.0× / 1.75 | 460 | 开 | 开 | 1.00 | 1.00 | 1.00 |
| standard | 0.85× / 1.5 | 400 | 开 | 开 | 1.05 | 0.85 | 1.15 |
| low | 0.70× / 1.0 | 320 | 关 | 关 | 1.12 | 0.65 | 1.35 |

- **如实说明**：`pixelRatio/far/shadows/bloom/fogDensity` 已实际应用到 renderer/composer/camera/scene；`vegetationScale` 与 `lodBias` 目前**只记录在配置和快照中，尚未接入植被实例与 LOD 系统**，没有实际降低植被密度/LOD 距离，本阶段不宣称已生效。
- 有头 Edge 1920×1080 实测（`phase07d-perf.json`，RTX 5060 Laptop，软件档位，非真实低端设备）：

| 阶段 | 档位 | FPS | 平均 ms | p50 | p95 | p99 | max | >16.67 帧 | Calls | Tris | Heap MB |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| idleHigh | high | 227.6 | 4.26 | 4.2 | 4.3 | 8.3 | 8.4 | 0 | 708 | 548,356 | 52.27 |
| wetlandCombatHigh | high | 106.9 | 5.03 | 4.2 | 8.4 | 8.5 | 8.5 | 0 | **616** | **689,602** | 36.89 |
| wetlandCombatStandard | standard | 181.4 | 5.53 | 4.2 | 8.4 | 12.5 | 16.6 | 0 | 652 | 696,692 | 40.97 |
| wetlandCombatLow | low | 27.0 | 14.84 | 4.2 | 4.3 | 1000 | 1000 | **2** | 545 | 635,049 | 44.54 |
| npcGatheringHigh | high | 217.4 | 4.17 | 4.2 | 4.3 | 4.3 | 4.4 | 0 | 375 | 300,860 | 34.18 |
| assetSwitch | high | 151.6 | 6.61 | 4.2 | 4.3 | 4.3 | 933.3 | 1 | 394 | 300,862 | 38.90 |

- **低档异常如实记录**：两次运行时切换档位均出现一次性 shader/render-target 重编译停顿（未等待的早期运行低档 FPS 4.7、p95 724.9 ms；加 2.8 s settle 后仍有 2 帧 1000 ms，over16 比例 1.06%，p50 4.2/p95 4.3 ms）。因此**低档在运行中切换后尚不稳定**；推荐把档位选择放到标题/开局前（本阶段未实现设置 UI 持久化）。低档实测 `low` 湿地 545 calls / 635,049 tris，较 high 降 71 calls / −54,553 tris（关闭阴影与 bloom 的降幅）。不将本测试宣称为真实低端硬件验证。
- 三档截图证据：`docs/evidence/phase07d-perf-idle-high.png`、`phase07d-perf-wetland-combat-{high,standard,low}.png`、`phase07d-perf-npc-gathering.png`、`phase07d-perf-title.png`、`phase07d-quality-{high,low}.png`。人工视觉检查/低端真机验证未完成。

### 1.5 灰盒隔离与发布包卫生

- `vite.config.ts` 仅在 `EVERWORLD_BUILD_GRAYBOX=1` 时把 `graybox.html` 加入多入口；默认生产构建 `/graybox.html` **不出现在 `dist/`**（本地实测 `Test-Path dist/graybox.html` 为 `False`）。
- 开发态 `npm run dev` 仍可访问 `/graybox.html`；`scripts/graybox-phase07c.mjs` 改为启动 Vite dev server，重跑 **10/10 PASS**（`phase07c-graybox.json`，本地有头 1920×1080，`localStorage=0/sessionStorage=0`，不改正式存档）。
- 线上探针新增 `grayboxNotPublished` 检查（要求 `graybox.html` 返回 404）。

---

## 2. 本地执行的检查与结果

| 检查 | 模式 | 结果 | 证据/说明 |
| --- | --- | --- | --- |
| ESLint (`npm run lint`) | 本地静态 | PASS（0 错误 0 警告） | 修复历史 07-A/B/C 脚本与 graybox 15 处 lint 错误；`phase07d` 脚本 0 错误 |
| `tsc --noEmit` | 本地静态 | PASS | 新增 camera/qualityProfiles/app API 类型通过 |
| Vitest (`npx vitest run`) | 本地单测 | **30 文件 / 296 项全部 PASS** | 新增 `tests/phase07d.test.ts` 3 项；含 07-A 8、07-B 5、07-C 4 及历史 276 项 |
| `npm run build` / `npm run ci` | 本地构建 | PASS | v1.0.0；three-vendor 632.92 kB、主入口 389.80 kB、gltf-loader 44.90 kB、CSS 35.82 kB；dist 无 graybox.html；JS 合计 1077.44 kB / gzip 303.92 kB（5 chunk） |
| `node scripts/browser-phase07a-e2e.mjs` | 本地无头 Edge | **21/21 PASS** | `phase07a-e2e.json`；含 2 条由主动 abort GLB 触发 fallback 的预期网络错误（无 pageErrors） |
| `node scripts/browser-phase07b-e2e.mjs` | 本地无头 Edge | **14/14 PASS** | `phase07b-e2e.json`，consoleErrors 0 |
| `node scripts/browser-phase07d-e2e.mjs` | 本地无头 Edge 1280×720 | **9/9 PASS** | KI-40 聚焦/肩位、三档质量属性、KI-38 同步切换计时、无 console/page 错误；`phase07d-e2e.json` + 2 张质量截图 |
| `node scripts/perf-phase07d.mjs` | 本地有头 Edge 1920×1080 | `passed=true`（高/标准/低与 NPC 聚集/切换见上表） | `phase07d-perf.json` + 7 张截图；GPU 帧时间/显存 `null` |
| `node scripts/memory-phase07d.mjs`（300 s） | 本地无头 Edge 1280×720 + CDP | 完成 300.99 s，数据见 §1.3 | `phase07d-longrun.json`；对象级归因未验证 |
| `node scripts/graybox-phase07c.mjs` | 本地有头 Edge 1920×1080 dev | **10/10 PASS** | `phase07c-graybox.json`、`phase07c-graybox.png` |
| `node scripts/browser-phase06-regression.mjs` | 本地无头 Edge | **173/173 PASS** | 覆盖 Phase 02→06 基线（含两片地图、战斗、NPC 日常对话任务、v1–v6 迁移/损坏存档/刷新恢复）；断言版本已适配 `phase07-visual`；跑后已 `git checkout` 还原历史 `phase06-reg-*` 证据 |
| GitHub Actions | 远程 CI | **CI #58（develop）success、CI #59（main）success** | 07-D 修复 lint 后推送；历史 #56/#57 failure 为 07-B/C 脚本 lint 遗留，详见 `PHASE_07_FINAL_REPORT.md` §6 |
| GitHub Pages 线上探针 | 线上 | **20/20 PASS**（Deploy Pages #15 success 后实测） | `scripts/pages-phase07-live-probe.mjs`；`docs/evidence/phase07-pages-live.json`（版本 phase07-visual、schema 6、6 GLB HTTP 200、graybox 404、无 console/page 错误） |

---

## 3. 完整回归覆盖说明（Phase 07-D 口径）

- 用户要求的完整回归清单中，已在本地实际覆盖：
  - 基础体验/启动/标题/序章/移动/相机/交互/暂停/读档：`browser-phase06-regression.mjs` 173 项 + `browser-phase07d-e2e.mjs`。
  - 玩家动画/战斗/翻滚/体力/敌人 AI/攻击判定/受击/失衡/死亡/复活：173 项基线 + 07-B E2E（mire 变体动画仍活跃、GLB clip 路由）。
  - 生活模拟（NPC 日程/巡逻/对话/新 NPC 支线/赠礼/关系/委托轮换/跨日）：07-A E2E 21 项 + 单测 `phase07a.test.ts`；07-A/B/C 阶段已执行并保留证据；D 阶段复跑 07-A/B E2E。
  - 背包/采集/制作/装备/熟练度/经验/奖励/唯一物品：173 项基线。
  - 世界系统（昼夜/信标/星门/环境叙事/宝箱/日常委托/湿地事件/敌人刷新/两片正式地图）：173 项基线 + 07-B E2E。
  - 存档（新/旧/v1–v6/损坏/刷新/跨日/赠礼/支线/委托）：`save.test.ts` 等单测 + 07-A/B E2E + 173 项基线；`SAVE_VERSION=6` 未升版。
  - 资产（玩家/岑岚/闻砚/游荡者/队长变体/环境 GLB/预取/淘汰/fallback）：07-A/B/D E2E + 单测；缓存淘汰仅单测覆盖，长跑未触发 evictions。
  - 灰盒（加载/地形/碰撞/移动/相机/性能/正式地图隔离）：`phase07c.test.ts` 4 项 + `graybox-phase07c.mjs` 10/10 + 发布构建无 graybox.html。
- **未覆盖/无法验证（如实列出）**：真人完整通关与逐帧动作视觉验收；Firefox/Safari/移动端；真实低端 GPU/核显硬件；GPU 帧时间与显存（工具/扩展不可得，标 `null`）；CDP 快照对象级 retaining-tree 归因；植被密度/LOD 档位真实生效；多设备/多分辨率泛化。

---

## 4. 技术债务与后续建议

1. **低档运行中切换卡顿**：shader/render-target 重编译造成 2 帧 1000 ms；建议增加标题页画质选择/存档持久化，或在切换时异步预编译/暖机，并补充真正消费 `vegetationScale/lodBias` 的植被/LOD 降级逻辑。
2. **KI-40 镜头**：当前仅肩位自适应平滑扩宽；建议补充墙体/柱体 SphereCast 探测与遮挡物淡化，并做真人视觉验收。
3. **内存核查**：Renderer geometries/textures 在 300 s 多区域传送后增长（+104/+121），Heap Snapshot 强制 GC 后 +1.427 MB；需多轮 300 s + 快照 diff/支配树定位是否为一次性区域懒加载或缓存未释放。
4. **KI-38**：QA 角色皮肤切换仍有 1 帧 ~933 ms；可考虑材质/骨骼预热或接受为 QA-only 限制。
5. **文档/术语一致性**：`KI-27`/`KI-40` 编号在历史文档中有重叠指代，建议后续统一编号（本阶段未改历史编号）。
6. **第三片区域**：仍为候选 + 隔离灰盒，不随 v1.0.0 发布；正式定题与建图等待用户批准。