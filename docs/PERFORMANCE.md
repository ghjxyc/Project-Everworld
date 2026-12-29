# 性能基准与优化记录（Performance）— Phase 03-D（v0.6.0）与 Phase 04-A（湿地扩展）

> 本文记录 **真实有头浏览器采样** 的基准、逐项优化、优化前后对比、未优化原因与后续建议。
> 证据：`docs/evidence/phase03d-perf-baseline.json`、`phase03d-perf-after.json`、`phase03d-perf-after-run2.json`，以及 `phase03d-perf-{baseline,after,after-run2}-*.png`（各 7 张）与 `phase03d-probe-*.json/.png`。
> 结论适用边界：单台开发机（Windows 11，RTX 5060 Laptop GPU，ANGLE/D3D11，Edge 159.0.4402.78，1920×1080，dpr 1，非 headless 有头窗口，Playwright 驱动）。**不外推到低端 GPU、核显、Firefox/Safari 或移动端。**

---

## 1. 测量工具与口径

**脚本**：`scripts/perf-phase03d.mjs <label>`（`npm run perf` 默认 label `after`；`npm run perf:baseline` 为 `baseline`；`npm run perf:probe` 为 `scripts/probe-phase03d.mjs` 快速单点探针）。

**流程**：`vite build` → `vite preview`（4173）→ 有头 Edge（1920×1080，dpr 1）打开游戏 → 记录 `sceneLoadMs`（导航开始到场景创建完成）与 `wallTimeToPlayingMs`（导航开始到可操作/首帧可玩）→ 按阶段采集 → 输出 JSON + 各阶段截图。`bundle` 由构建产物统计（`totalJsKb`、`totalJsGzipKb`、`jsChunks`、`files[]` 含 CSS）。

**阶段设计**（除 `idleOverview` 外均有真实键鼠输入 / QA 传送定位）：

| 阶段 | 时长 | 内容 |
|---|---:|---|
| idleOverview | 5 s | 默认开场视角，无输入，用于 Draw Calls 结构拆解与 idle 基线 |
| exploration | 6 s | 真实 WASD 奔跑、视角转动（经过广场、信标、地标） |
| combat | 7 s | 传送到星风营地，真实键鼠攻击 2 游荡者 + 1 哨兵 |
| lifeSimulation | 12 s | 真实采集节点、打开背包、工坊双击制作、使用药剂/提灯 |
| dayNightCycle | 9 s | 设置时间倍率快速推进，覆盖黄昏→夜晚→黎明→白昼连续变化 |
| npcDialogue | 10 s | 与 NPC 真实打开对话、推进多段对话、关闭 |
| longRun | **62 s** | 混合循环：奔跑/停留/战斗/采集合成 + 31 s 处跳至第 2 日 04:40 覆盖夜晚→黎明→白昼→黄昏，期间开关背包/札记/任务面板；每 ~2 s 采样一次 Heap/CPU/fps 写入 `longRunTimeline` |

**指标定义**（同时写入每份 JSON 的 `monitorNotes`）：

- `fps = frameCount / elapsedSeconds`，其中 `elapsedSeconds` 为测量窗口内 **rAF 间隔（相邻帧 `performance.now()` 差值）之和**；不是 `1000 / 平均帧间隔`。
- `frameMsAvg = mean(min(rawFrameMs, 1000))`；`frameMsP95` 为排序后第 `ceil(0.95 × n)` 个帧间隔（同样先 clamp 1000 ms）。
- 互相核对：每阶段 `fpsConsistency = { fps, impliedFpsFromAvgFrameMs: 1000/frameMsAvg, ratio: fps / implied }`。因 rAF 在 240 Hz 面板上被 vsync 量化为 4.17 / 4.3 / 4.5 / 5.x / 8.3 ms 等离散档位，平均值落在档位之间，`ratio` 在 0.81–1.13 之间属正常量化偏差（见 §4）。
- `cpuFrameMsAvg/P95`：rAF 回调内 JS 耗时（玩法更新 + 世界模拟 + UI + `composer.render` 调用本身）。
- `renderMsAvg/P95`：`composer.render(dt)` 的墙钟耗时（含 WebGL 命令提交，不含 GPU 完成时间）。
- `drawCalls` / `triangles`：从 `renderer.info.render` 读取（每阶段快照为窗口内最近一帧，`idleRenderBreakdown` 为默认视角下按顶层组拆分的网格/可见/阴影响应/几何体统计）。
- `jsHeapMb`：`performance.memory.usedJSHeapSize`（Chromium 非标准，含 GC 锯齿）。
- `gpuFrameMs`：仅在 `EXT_disjoint_timer_query_webgl2` 可用时测量；本机 `gpuTimerSupported=false` → **`null`**（不估算）。`gpuMemoryMb`：WebGL 无可靠显存查询 → 恒为 **`null`**。
- 采样脚本只把 QA 传送/给物品/设时间倍率用于**布置阶段**；战斗、采集、对话、制作、UI 开关均为真实键鼠事件。

---

## 2. 优化前基线（`phase03d-perf-baseline.json`，旧构建 855.36 kB 单 chunk）

| 阶段 | fps | 帧均 ms | P95 ms | CPU 均 ms | render 均 ms | Draw Calls | 三角面 | Heap MB |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| idleOverview | 213.9 | 4.25 | 4.3 | 3.16 | 2.92 | **1166** | 762,932 | 21.37 |
| exploration | 232.8 | 4.17 | 4.3 | 1.92 | 1.68 | 598 | 418,010 | 30.39 |
| combat | 218.7 | 4.81 | 4.3 | 1.85 | 1.62 | 574 | 415,516 | 21.90 |
| lifeSimulation | 217.0 | 4.17 | 4.3 | 2.18 | 1.94 | 616 | 419,464 | 32.65 |
| dayNightCycle | 229.8 | 4.81 | 4.3 | 2.14 | 1.92 | 603 | 424,804 | 30.20 |
| npcDialogue | 232.0 | 4.17 | 4.3 | 1.56 | 1.33 | 400 | 404,228 | 31.23 |
| longRun（62 s 末帧） | 238.1 | 4.33 | 4.3 | 3.65 | 3.42 | 1117 | 760,440 | 24.70 |

- `sceneLoadMs = 4106 ms`；`wallTimeToPlayingMs = 5626 ms`。
- 默认视角渲染拆解：`meshes 551 / visibleMeshes 527 / shadowCasters 339 / visibleTriangles 339,506 / materials 142 / geometries 543 / textures 4`。
- 长跑 Heap：`samples 30`，前半均值 25.84 MB，后半均值 27.30 MB，差值 **+1.46 MB**，min 19.92 / max 36.16 MB。
- 控制台错误 0。

---

## 3. 逐项优化（每项一个独立提交）

### 优化 ① 静态刚体合批 — `src/game/renderBatch.ts`（提交 `1d33101`）

**问题来源**：探针 `scripts/probe-phase03d.mjs` 的按组拆解显示，Draw Calls 主要来自四处：`character`（主角 75 个 mesh）、`enemySystem`（84 个）、`npcSystem`（3 个 NPC 合计约 71 个）、以及 `structures` 中的亭子/桥/观星台/石灯/信标底座/星门（Group#25/26/33/34/35/36 各 8–52 个）。这些对象的绝大多数部件是**同一刚体上的静态小件**（同材质、同阴影标志），却各自独立 draw。

**方案**：`bakeStaticGroup(root, { directOnly?, exclude?, minBucket? })`
- 遍历 `root` 的直接/深层子 Mesh，按 `material.uuid + castShadow + receiveShadow + 顶点属性布局签名` 分桶；
- 分桶内用 `three/addons/utils/BufferGeometryUtils.js` 的 `mergeGeometries` 合并（先应用相对 `root` 的局部位移/旋转/缩放）；
- 合并结果挂回 `root`，原 Mesh 移除；被合并部件的引用通过 `exclude` 或 `userData.noBake = true` 保留（如信标水晶、轨道环、星门门环/节点、浑天仪、主角手持剑/提灯、NPC 头与四肢枢轴——它们必须随动画/旋转独立运动）；
- 跳过：`InstancedMesh`、`SkinnedMesh`、带 morph attributes 的几何体、透明材质、`depthWrite === false`、非 `NormalBlending`、非 `MeshStandardMaterial/MeshBasicMaterial`、`renderOrder !== 0`、负行列式（镜像缩放）、`userData.noBake` 子树、带子 Mesh 的 Mesh（避免误合并层次）、桶内少于 `minBucket`（默认 2）个的；合并失败自动回退原 Mesh。
- 单元测试 `tests/renderBatch.test.ts` 4 项（合批后网格数/几何体保留、排除项保留、透明/带子节点不合并、变换烘焙正确）。

**接入**：`structures.ts`（亭子/木桥/观星台塔身/5 石灯/3 信标底座与散石/星门石构与金饰）；`npcSystem.ts`（每个 NPC 的头、双臂、双腿各自枢轴内合批 + 静态躯干直接件）；`enemySystem.ts`（躯干直接件、头、双肩、双腿）；`character.ts`（躯干直接件、头、帽子、上臂、前臂、大腿、小腿、收鞘剑柄、手持剑、提灯）。

**效果（`phase03d-probe-opt1-batch2.json` 与 `phase03d-perf-after.json` 的 `idleRenderBreakdown`）**：

| 指标 | 基线 | 优化后 | 变化 |
|---|---:|---:|---:|
| 默认视角 Draw Calls | 1166 | **811** | **−30.4%** |
| `meshes` | 551 | 387 | −29.8% |
| `visibleMeshes` | 527 | 363 | −31.1% |
| `shadowCasters` | 339 | 204 | −39.8% |
| `geometries` | 543 | 379 | −30.2% |
| `visibleTriangles` | 339,506 | 339,506 | **不变** |
| `materials` / `textures` | 142 / 4 | 142 / 4 | 不变 |

- 可见三角面完全一致，证明**没有删减场景物体或隐藏 NPC**；阴影投射体减少来自静态小件合并后投射体数下降，并非关闭阴影。
- 探针组级变化（idle）：`character 75→58`、`enemySystem 84→72`、`Group#26 52→8`、`Group#36 44→14`、`Group#25 38→8`、`Group#33/34/35 14→9`；`npcSystem` 仍约 71（每个 NPC 部件材质/阴影标志各不相同，无法进一步合并）。截图对比（baseline-idle.png vs opt1-batch2-idle.png）画面一致。
- 其他阶段 Draw Calls（after / after-run2 同值或近同值）：exploration 598→371、combat 574→310（run2 322）、life 616→457、dayNight 603→404、npc 400→272；`longRun` 末帧 1117→404（注意末帧视角/位置与基线不同，不可直接对比；同位置对比见探针）。

### 优化 ② Bundle 分块 — `vite.config.ts`（提交 `2252cd7`）

**问题**：构建为**单一 JS chunk**（855.36 kB / gzip 233.78 kB），Three.js 引擎与玩法代码耦合，任何玩法更新都会让玩家重新下载整个引擎；首屏单请求阻塞解析。

**方案**：Vite 8（Rolldown）下改用 `build.rolldownOptions.output.codeSplitting.groups = [{ name: 'three-vendor', test: /node_modules[\\/]three/ }]`（Rolldown 不接受旧 Rollup 的 `manualChunks` 字符串函数写法）。

**效果**：

| 产物 | 优化前 | 优化后（after） | after-run2 |
|---|---|---|---|
| JS chunk 数 | 1 | **2** | 2 |
| three-vendor | — | 594.90 kB / gzip 144.84 kB | 594.9 / 144.84 |
| 应用代码 | 855.36 kB / gzip 233.78 kB（含引擎） | 263.25 kB / gzip 90.51 kB | 262.93 / 90.42 |
| JS 合计 | 855.36 / 233.78 | 858.15 / 235.35 | 857.83 / 235.26 |
| CSS | 34.69 kB / gzip 8.31 kB | 34.69 / 8.31 | 34.69 / 8.31 |

- 合计 gzip 增加约 1.5 kB（分包头），收益在于引擎块可长期缓存、两请求并行；`sceneLoadMs` 4106 → 3912（run2 3658 ms），`wallTimeToPlayingMs` 5626 → 5213（run2 4892 ms），属小幅下降且落在噪声区间，**不宣称显著改善首屏**。

### 未优化 / 暂缓项与原因

| 项目 | 状态 | 原因 |
|---|---|---|
| GPU 帧时间 / 显存 | 未验证（`null`） | 本机 WebGL2 未暴露 `EXT_disjoint_timer_query_webgl2`；无可靠显存 API；不用估算值代替 |
| FPS / CPU / render 帧时间改善 | **无可信结论** | 见 §4：同构建两轮运行的差异（idle fps 149 vs 185、longRun 212 vs 179）大于优化前后差异，本机存在外部负载/频率波动 |
| 首屏加载进一步削减（3.7–4.1 s） | 暂缓 | 主要耗时在首帧着色器编译与 Bloom/EffectComposer 首次渲染；延后 NPC/敌人/场景构造会改变标题画面与读档画面，需要设计确认与新的加载分段器，放入 Phase 04 的 04-A/04-B 评估 |
| NPC / 主角剩余网格继续合批 | 暂缓 | 材质/阴影标志不同的小件无法同桶；继续拆会引入更多材质或合并到不必要的大几何体，收益/复杂度不划算 |
| 不做的「伪优化」 | 明确禁止 | 未关闭阴影、未降低全部细节、未隐藏 NPC、未删减场景物体（可见三角面一致） |

---

## 4. 优化后数据与噪声分析（`after` / `after-run2` 同构建两轮）

| 阶段 | fps（基线 / after / after-run2） | 帧均 ms（同） | P95 ms（同） | CPU 均 ms（同） | Draw Calls（基线 / after / run2） |
|---|---|---|---|---:|---|
| idleOverview | 213.9 / 149.4 / 184.6 | 4.25 / 6.41 / 5.51 | 4.3 / 8.4 / 8.4 | 3.16 / 5.73 / 4.74 | 1166 / 811 / 811 |
| exploration | 232.8 / 221.2 / 233.2 | 4.17 / 4.33 / 4.17 | 4.3 / 4.4 / 4.3 | 1.92 / 3.47 / 3.00 | 598 / 371 / 371 |
| combat | 218.7 / 181.3 / 191.5 | 4.81 / 5.89 / 5.47 | 4.3 / 8.3 / 4.3 | 1.85 / 3.30 / 2.79 | 574 / 310 / 322 |
| lifeSimulation | 217.0 / 177.6 / 186.7 | 4.17 / 4.65 / 4.31 | 4.3 / 8.4 / 4.3 | 2.18 / 3.94 / 3.64 | 616 / 457 / 457 |
| dayNightCycle | 229.8 / 204.5 / 219.7 | 4.81 / 5.22 / 5.13 | 4.3 / 4.3 / 4.4 | 2.14 / 3.68 / 3.25 | 603 / 404 / 404 |
| npcDialogue | 232.0 / 217.5 / 226.4 | 4.17 / 4.17 / 4.19 | 4.3 / 4.3 / 4.3 | 1.56 / 2.71 / 2.72 | 400 / 272 / 272 |
| longRun（62 s） | 238.1 / 212.5 / 179.4 | 4.33 / 4.60 / 6.26 | 4.3 / 8.3 / 8.4 | 3.65 / 3.69 / 4.91 | 1117 / 404 / 421（末帧视角不同，不作同口径比较） |

**如实解读**：
1. `after` 轮 CPU JS 时间在多数阶段高于基线（例如 idle 3.16 → 5.73 ms、exploration 1.92 → 3.47 ms），且 `after-run2` 在 idle/longRun 阶段 P95 落到 8.4 ms 档；而两轮优化后运行的 Draw Calls 完全相同。同一构建两次运行之间 idle fps 差 35 fps（149.4 vs 184.6）、longRun fps 差 33 fps（212.5 vs 179.4）。这说明测量时机器存在外部负载/功耗频率变化，**帧率与 CPU 时间的差异不能被归因于代码优化**，也不能宣称优化降低了 GPU/CPU 时间。
2. 帧间隔量化：240 Hz 面板上 rAF 间隔呈 4.17 / 4.3 / 4.5 / 5.x / 6.x / 8.3 ms 离散值，`fpsConsistency.ratio` 在 0.805–1.127 间波动（如 after lifeSimulation implied 215.1 vs fps 177.6）；这解释了 `fps` 与 `1000/帧均` 的偏差，是 vsync 量化的正常现象，不是统计错误。
3. 可信的确定性收益：Draw Calls −30.4%、可见网格 −31.1%、阴影投射体 −39.8%、几何体 −30.2%、默认视角三角面不变、JS 拆为 2 chunk 且应用代码 gzip 90.5 kB（引擎可长期缓存）；长跑 62 s Heap 无持续增长趋势（见 §5）。
4. 后续若要得出帧时间结论：应在关掉其他负载、固定电源高性能模式下连续跑 ≥3 轮同构建取中位数，或使用 Chrome Tracing/GPU 硬件计数器；并把该流程固化为 Phase 04 的性能闸门。

---

## 5. 长时运行（62 s）Heap 与 GC 观察

| 运行 | 样本数 | 前半均值 MB | 后半均值 MB | 差值 MB | min / max MB |
|---|---:|---:|---:|---:|---|
| baseline | 30 | 25.84 | 27.30 | +1.46 | 19.92 / 36.16 |
| after | 30 | 25.66 | 26.34 | +0.67 | 19.72 / 33.05 |
| after-run2 | 29 | 26.21 | 26.43 | +0.23 | 20.12 / 32.76 |

- 三份 `longRunTimeline` 均显示 Heap 在 20–36 MB 之间锯齿波动（分配—GC 回收），覆盖了黄昏/夜晚/黎明/白昼、战斗、采集、制作、对话与 UI 开关；未见持续单调增长。前后半均值差在 0.23–1.46 MB 之间且随运行波动，**不构成泄漏证据，也不能据此宣称"内存已优化"**；若未来引入更多常驻资源（如新区域资产），需继续用同一脚本 + 更长时长（≥3 分钟）复核。
- `longRun` 中的 `worldMinute`、`phase`、`npcsMoving` 字段记录了每 2 s 的世界时间与 NPC 活动，可用于复算阶段覆盖是否完整（见 JSON）。

---

## 6. 复现命令

```powershell
cd E:\开放世界
npm run build
npx playwright-core --version            # 使用系统 Edge（channel msedge）
node scripts/perf-phase03d.mjs baseline  # 旧构建基线标签
node scripts/perf-phase03d.mjs after     # 当前构建
node scripts/probe-phase03d.mjs opt1-batch   # 快速单点：Draw Calls 拆解 + idle 截图
```

- 输出：`docs/evidence/phase03d-perf-<label>.json` 与 7 张 `phase03d-perf-<label>-*.png`（idle / explore / combat / life / daynight / dialogue / panel）。
- 新证据使用新 label（如 `phase03d-perf-after-run2`），**不覆盖**既有证据文件。
- 任何前置构建变化（新依赖、新场景）都应先重跑 `baseline` 与 `after` 同口径比较，再写结论。

---

## 7. 后续性能建议（Phase 04 候选）

1. **加载分段**：给首屏加分段计时（下载/解析/场景构造/着色器预热/首帧），只在关键路径上延迟初始化非首帧可见系统（NPC 日程、远处湿地）并显示进度条；目标 `wallTimeToPlayingMs` 明显下降，并以同口径验证。
2. **画质档位**：低/中/高档（阴影贴图分辨率、Bloom 开关、像素比上限、粒子数量），默认可按 GPU 探测选择；为低端设备提供可验证路径。
3. **更可信的帧时间测量**：连续 ≥3 轮取中位数 + 记录电源/外负载备注；保留 `fpsConsistency` 核对。
4. **新区域合批预算**：04-A 湿地的新结构必须走 `bakeStaticGroup`，并让 `perf-phase04` 的湿地阶段 Draw Calls 不超过 03-D after 的同一视角值 +15%。
---

## 8. Phase 04-A（沉星渡湿地，v0.6.0 / 存档 v6）实测补充

**脚本与证据**：`scripts/perf-phase04a.mjs after`（有头 GUI Edge 1920×1080，dpr 1，8 阶段：idleOverview 5 s / exploration 6 s / **wetlandTraversal 9 s** / combat 7 s / lifeSimulation 12 s / dayNightCycle 9 s / npcDialogue 10 s / longRun 62 s）。输出 `docs/evidence/phase04a-perf-after.json` + 9 张 `phase04a-perf-after-*.png`（新增 `wetland.png`、`wetland-tower.png`）。环境：Windows 11、Edge 159.0.4402.78、NVIDIA GeForce RTX 5060 Laptop GPU（ANGLE D3D11）、1920×1080、非 headless。

| 阶段 | fps | frameMsAvg | p95 | cpuFrameMsAvg | renderMsAvg | Draw Calls | Triangles | Heap |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| idleOverview（默认视角） | 225.0 | 4.54 | 8.3 | 3.33 | 3.06 | **833** | **870,598** | 28.48 MB |
| exploration | 237.0 | 4.17 | 4.3 | 1.59 | 1.36 | 410 | 496,336 | 24.90 MB |
| **wetlandTraversal（湿地）** | **229.6** | **4.17** | **4.3** | **1.07** | **0.87** | **216** | **338,266** | **29.61 MB** |
| combat | 224.7 | 4.87 | 4.3 | 1.36 | 1.15 | 333 | 486,502 | 25.05 MB |
| lifeSimulation | 221.0 | 4.17 | 4.3 | 1.63 | 1.45 | 472 | 493,582 | 25.28 MB |
| dayNightCycle | 231.8 | 4.69 | 4.3 | 1.53 | 1.35 | 414 | 498,188 | 30.11 MB |
| npcDialogue | 231.2 | 4.17 | 4.3 | 1.18 | 0.98 | 279 | 478,042 | 24.29 MB |
| longRun（62 s） | 240.0 | 4.17 | 4.3 | 1.55 | 1.35 | 399 | 489,328 | 35.66 MB |

**与大纲预算对比**（03-D after 默认视角基线 Draw Calls 811 / Triangles 763,728；大纲上限 +15%：≤933 / ≤878,000）：

| 指标 | 03-D after | 04-A 首轮 | 04-A 优化后（最终证据） | 上限 | 结果 |
|---|---:|---:|---:|---:|---|
| 默认视角 Draw Calls | 811 | 833 | **833** | 933 | 通过（+2.7%） |
| 默认视角 Triangles（含阴影/多通道） | 763,728 | 938,598（超限） | **870,598** | 878,000 | 通过（+14.0%） |
| 湿地阶段 Draw Calls / Triangles | — | — | **216 / 338,266** | 933 / 878,000 | 通过 |

- **首轮超限与优化**：首轮 `wetland-reeds` 720 簇 × 136 三角形/簇 ≈ 97,920 可见三角形，使默认视角达 938,598（超 60,598）。将芦苇合并几何改为开口 4 边茎/穗 + 2 片交叉叶面（约 44 三角形/簇）并把簇数调为 680 后，默认视角降至 870,598，回到预算内；湿地结构与芦苇/莎草全部走 `bakeStaticGroup` 与 2 个 `InstancedMesh`。证据以最终 `phase04a-perf-after.json` 为准（首轮数值仅作为优化记录，未保留为独立 JSON）。
- **Bundle（Node zlib 统计）**：`three-vendor` 594.90 kB / gzip 144.84 kB + 应用 284.94 kB / gzip 98.08 kB + CSS 34.69 kB / gzip 8.31 kB（应用较 03-D +21.69 kB / +7.57 kB gz，来自湿地地形、建筑、芦苇、舆图与存档 v6）。`sceneLoadMs = 2296.8 ms`，`wallTimeToPlayingMs = 5076 ms`（受 320×320 舆图背景逐像素烘焙影响，仍在本机 ~5 s 内；未做分段加载优化）。
- **长跑 62 s Heap**：30 个样本，前后半均值 26.82 → 32.46 MB，差 **+5.64 MB**，范围 22.85–46.06 MB；时间线为明显锯齿（多次回落到 22–27 MB，43 s 与 61.7 s 出现 40.74 / 46.06 MB 峰值），未见单调持续增长，但大于 03-D 的 +0.23~+1.46 MB；**不宣称无泄漏**，列为遗留观察项，后续 04-B 继续用同一脚本与更长时长（≥3 分钟）复核。
- **未测量/不可得**：`gpuFrameMs = null`（`EXT_disjoint_timer_query_webgl2` 不可用）、`gpuMemoryMb = null`（WebGL 无可靠显存接口）；未做低端 GPU/核显/Firefox/Safari/移动端验证；fps 受本机 240 Hz vsync 量化与外部负载影响，不宣称帧率提升。
