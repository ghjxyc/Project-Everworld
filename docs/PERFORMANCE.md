# 性能基准与优化记录（Performance）— Phase 16（v1.9.0）战斗表现与语音版

> **当前最新证据（Phase 16，v1.9.0，2026-12-31）**：`docs/evidence/phase16-perf.json` + 4 张 `phase16-perf-*.png`（有头 Edge 1600×900，RTX 5060 Laptop，7 场景：title / xinglan / combatHigh / combatLow / dialogueVoice / bossCombat / bossCinematic，**10/10 checks PASS**，console/page errors 0，`humanPlaytest=false`）。新增实测：`combatHigh` 194.2 FPS（粒子峰值 64/240、droppedFx 0、hitStop 峰值 0.03 s）/ `combatLow` 165.1 FPS（0 环 0 弧、粒子峰值 18、hitStop 0.015 s）/ `dialogueVoice` 205.2 FPS（单条 MP3 真实拉取）/ `bossCombat` 141.4 FPS / `bossCinematic` 183.6 FPS；战后 FX 池全部归零，几何 599→620（Boss 场景 +21）、纹理 75→77（+2），JS 堆峰值 57.7 MB、战后 42.7 MB；GPU 帧时间/显存仍 `null`。详表见 §0-K 与根目录 `PHASE_16_PERFORMANCE_REPORT.md`。
>
> Phase 15（v1.8.0，2026-12-30）未重新采样性能，其说明保留在 §0-J（当时最新基准为 §0-I Phase 14-D v1.7.0）。以下 §0-I 及更早为历史基准，保留不改。
>
> 本文记录 **真实有头浏览器采样** 的基准、逐项优化、优化前后对比、未优化原因与后续建议。

## 0-K. Phase 16（v1.9.0 / 战斗表现与角色声音）性能基线

- **证据**：`docs/evidence/phase16-perf.json`（有头 Edge 1600×900，RTX 5060 Laptop / ANGLE D3D11，`humanPlaytest=false`）、`docs/evidence/phase16-perf-{combat-high,dialogue-voice,boss-combat,...}.png`；脚本 `scripts/phase16-perf.mjs`（`npm run perf:phase16`）。完整分析：`PHASE_16_PERFORMANCE_REPORT.md`。
- **场景实测（FPS / 帧时均值 / P95 / P99 / 最大帧）**：title 74.3 / 19.92 / 5.5 / 966.7 / 1000 ms（首屏预热长帧，稳态 P95 5.5 ms）；xinglan 209.8 / 4.76 / 8.4 / 8.7 / 13.4 ms；combatHigh 194.2 / 5.72 / 12.5 / 16.8 / 29.2 ms；combatLow 165.1 / 5.69 / 9.2 / 12.6 / 17.8 ms；dialogueVoice 205.2 / 4.89 / 8.4 / 14.1 / 54.1 ms；bossCombat 141.4 / 7.10 / 12.8 / 17.0 / 29.2 ms；bossCinematic 183.6 / 5.46 / 11.4 / 16.7 / 20.8 ms。`titleReadyMs 3406`、`firstEnterMs 2259`。
- **FX 预算实测**：粒子池 240 上限，峰值 64（高）/18（低）；`liveFx` 峰值 5（高）/2（低）；`droppedFx` 全程 0；Hit Stop 峰值 0.03 s（高）/0.015 s（低），上限 0.09 s；战后 `aliveParticles/aliveRings/aliveSlashes/pending/liveFx` 全 0。
- **新增开销**：`THREE.Points` 240 顶点单几何 + 10 环 + 6 斩击弧（预分配复用）+ 6 槽相机冲量 + 单实例 `HTMLAudioElement`（单条懒加载 MP3，平均 37.7 kB）+ DOM 字幕/音量面板。无每帧新建几何/材质/纹理；未改渲染分辨率、阴影、后处理、GLB、地形或 LOD。
- **资源增量**：几何 599 → 600（战斗）→ 620（Boss 场景，战后保持 620）；纹理 75 → 76/77（+2）；JS 堆峰值 57.7 MB、战后 42.7 MB（无单向增长）；显存/GPU 帧时间 `null`（不可得，不估算）。
- **构建体积**：`dist` 合计 13.51 MB（`three-vendor 618.1 kB`、`main 566.8 kB`、`main.css 56.6 kB`、语音 MP3 4.71 MiB 为静态资产不入 bundle）。
- **未做 / 边界**：低端集显、Safari、移动端、120 s+ 长跑堆曲线与 detached DOM 专项未测（KI-43 / KI-48 延续）；`combatLow` FPS 略低于高画质的单次采样波动不作快慢结论，只确认低画质裁剪规则生效。
- **结论**：Phase 16 的战斗表现与语音在实测环境满足全部性能预算，无已知性能回退证据；主观手感仍待真人试玩（KI-42）。

## 0-J. Phase 15（v1.8.0 / 质量修复）性能说明 — 未重建基线

- 变更范围：无渲染管线、材质、几何、贴图、着色器、场景或资源数量改动；新增/修改为 DOM 与 CSS（`.objective-compass`、`.npc-nameplate*`、`.confirm-screen`、`.dialogue-choice-key`、`.tutorial-hint` 位置、`@media (max-height:560px)`），以及输入/存档/采集/教学提示/HUD 数据逻辑。
- 主循环：世界时钟改用独立 `rawClockDt`（`clamp(rawDt, 0, 0.25)`），仅 `playing` 且无覆盖层时调用一次 `advanceWorldClockTick`；自动存档改按真实帧间隔（上限 2 s）累计 20 s 节流触发，不增加写盘频率上限；HUD 仍按 0.08 s 模拟时间节流刷新，新增 `updateObjectiveCompass()`（一次 `atan2` + 两个 style 写）与 `updateNpcNameplatesNow()`（最多 3 个 NPC 投影，仅在 24 m 且屏幕内显示）。
- 未做：有头 1080p 7 场景 FPS/p99 采样、GPU 帧时间/显存（仍 `null` 边界）、120 s 长跑、detached DOM 专项。
- 结论：**无新性能证据，也无已知性能回退证据**；v1.8.0 的性能状态按 v1.7.0 §0-I 基线 + 上述变更范围说明，列入 KI-48 观察项。后续若改动渲染或 HUD 结构，应重跑 `phase14-perf` 或新增 `phase15-perf`。

## 0-I. 最新基准：Phase 14-D（v1.7.0 / 存档 v6 / 三域体验深化与终局打磨）

> 证据：`docs/evidence/phase14-perf.json`，运行时间 2026-12-30T11:21:42Z，GPU：NVIDIA GeForce RTX 5060 Laptop GPU（ANGLE/D3D11，开发机），Edge 159.0.4402.78。`humanPlaytest=false`。本轮新增 Boss banner（DOM/CSS）、结局分段动画（CSS）与 WebAudio 合成音（`playBossPhase`/`playEndingDawn`），不新增 WebGL 资源。

| 场景 | FPS | p50 | p95 | p99 | max | >16.67ms | Calls | Tris | Geo/Tex | Heap MB | 备注 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | ---: | --- |
| title | 80.5 | 4.2 | 4.4 | 929.2 | 1000 | 4 | 357 | 325,198 | 596/75 | 33.54 | 首载抖动计入 p99 |
| 星岚驿 xinglan | 222.0 | 4.2 | 8.3 | 12.1 | 12.6 | 0 | 718 | 568,960 | 596/76 | 38.75 | — |
| 湿地探索 wetlandExplore | 198.5 | 4.2 | 8.4 | 13.4 | 50.0 | 1 | 766 | 734,886 | 596/76 | 51.02 | `wetlandEnterMs=926` |
| 湿地战斗 wetlandCombat | 170.0 | 4.2 | 12.5 | 16.7 | 29.1 | 7 | 759 | 730,882 | 617/76 | 54.25 | 实打 `boss-mire` 到 phase2 |
| 霜垣探索 frostveilExplore | 237.0 | 4.2 | 6.1 | 7.7 | 9.8 | 0 | 228 | 307,988 | 664/78 | 59.98 | `frostveilActiveMs=52`、`frostveilReadyMs=392` |
| 霜垣战斗 frostveilCombat | 234.5 | 4.2 | 4.5 | 7.4 | 8.5 | 0 | 143 | 235,176 | 666/79 | 46.04 | 实打 `boss-frost` 到 phase2 |
| 结局 ending | 223.1 | 4.2 | 4.4 | 8.5 | 79.2 | 2 | 149 | 276,326 | 597/78 | 44.20 | dawn、credits 含 v1.7.0 |

- 关键耗时：`titleReadyMs=1650`、`firstEnterMs=1899`；`wetlandEnterMs=926`；`frostveilActiveMs=52`、`frostveilReadyMs=392`。
- 资源差分：baseline geo 596/tex 76 → 峰值 666/79（霜垣战斗）→ ending 597/78；落入 KI-41 观察的小幅残留范围，无无界增长证据。
- 限制：`gpuFrameMs=null`（无 `EXT_disjoint_timer_query_webgl2`）、`vramMb=null`（WebGL 不提供可靠显存查询）；仅适用本开发机/本浏览器/1920×1080，不外推到低端 GPU、核显、Firefox/Safari、移动端或真实玩家设备。有头采样由脚本驱动，不等同真人体验。

---

## 0-H. 最新基准：Phase 10-D（v1.3.0 / 存档 v6 / 8 GLB + 10-C 生命感效果）

> 证据：`docs/evidence/phase10d-perf.json` + 16 张 `phase10d-perf-*.png`（有头 Edge 1920×1080 DPR1，RTX 5060 Laptop / i9-13900HX，15 阶段 17,599 帧，console/page errors 0）；`phase10d-boot.json` / `phase10d-boot-run1.json`（3 次独立冷启动分段）；`phase10d-resources.json`（无头 Edge 1280×720，318.52 s / 112 检查点，GC + CDP）。**不是真人体验、不是低端硬件**；GPU 帧时间/显存 `null`。完整分析见 `PHASE_10_PERFORMANCE_REPORT.md`。

| 阶段 | 档位 | 帧数 | FPS | p50 | p95 | p99 | max | >16.67ms | Calls | Tris | Renderer geo/tex | Heap MB | 天气 |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | ---: | --- |
| 星岚驿 | high | 1388 | 231.2 | 4.2 | 6.2 | 7.7 | 29.2 | 2 | 183 | 283,638 | 358/70 | 44.65 | cold-wind |
| 星岚 NPC 活跃（10-D 新增） | high | 714 | 142.8 | 6.7 | 13.6 | 17.7 | 26.7 | 8 | 677 | 560,598 | 360/70 | 44.48 | cold-wind |
| 湿地探索（首次） | high | 753 | 125.5 | 8.2 | 14.6 | 19.0 | 45.9 | 15 | 706 | 723,018 | 428/73 | 38.49 | cold-wind |
| 湿地战斗 | high | 1036 | 147.8 | 6.0 | 10.0 | 12.5 | 15.5 | 0 | 588 | 703,990 | 446/74 | 41.49 | cold-wind |
| 湿地探索（预热后） | high | 883 | 147.0 | 6.6 | 12.5 | 15.2 | 24.7 | 3 | 666 | 713,738 | 446/74 | 50.86 | cold-wind |
| 湿地夜间生态（10-D 新增） | high | 1047 | 174.3 | 4.7 | 8.5 | 12.5 | 15.9 | 0 | 669 | 714,186 | 447/74 | 36.31 | salt-dust |
| 湿地夜间生态（10-D 新增） | low | 863 | 172.5 | 4.8 | 9.0 | 13.6 | 14.8 | 0 | 579 | 563,855 | 447/63 | 59.76 | salt-dust |
| 霜垣盆地 | high | 1364 | 227.0 | 4.2 | 7.0 | 8.4 | 11.7 | 0 | 128 | 231,776 | 495/75 | 39.11 | cold-wind |
| 霜垣盆地 | standard | 1416 | 235.7 | 4.2 | 4.3 | 8.3 | 8.5 | 0 | 128 | 223,631 | 495/75 | 61.19 | cold-wind |
| 霜垣盆地 | low（软件档） | 1425 | 237.2 | 4.2 | 4.3 | 8.2 | 8.4 | 0 | 77 | 154,986 | 495/64 | 46.08 | cold-wind |
| 听风脊 | high | 1409 | 234.7 | 4.2 | 6.3 | 7.9 | 50.0 | 1 | 103 | 231,492 | 495/75 | 38.12 | cold-wind |
| 盐镜盆地 | high | 1387 | 230.6 | 4.2 | 7.1 | 8.4 | 9.5 | 0 | 155 | 240,256 | 496/75 | 38.64 | salt-dust |
| 盐镜盆地 | high | 1395 | 232.0 | 4.2 | 6.7 | 8.2 | 8.4 | 0 | 138 | 237,352 | 496/75 | 61.98 | calm |
| 旧观星台 | high | 1391 | 231.7 | 4.2 | 7.3 | 8.3 | 8.4 | 0 | 110 | 228,902 | 496/75 | 41.39 | cold-wind |
| 盐封旧匣 | high | 1128 | 225.5 | 4.2 | 7.2 | 8.5 | 9.1 | 0 | 140 | 232,856 | 499/75 | 56.69 | cold-wind |

- 预算门禁沿用 `drawCalls ≤ 933`、`triangles ≤ 878,000`：15 阶段全部通过，最高湿地探索首次 706 / 723,018。
- 汇总：全部阶段 avg FPS ≥125、p95 <16.67 ms；p99 仅星岚 NPC（17.7）与湿地首入（19.0）略超；>16.67ms 共 29 / 17,599 帧（0.16%）；**无 >100 ms 帧**，全局 max 50.0 ms（听风脊单帧）。相对 Phase 09-D 同场景无实质退化；霜垣 low calls 43→77 因 10-C 粒子以 `setDrawRange` 降采样替代整层隐藏（仍远低于 high 128，tris 154,986 / t64 进一步下降）。
- 冷启动（最终构建，3 次中位）：`titleShown 1749.9 ms / firstFrame 4246.2 ms`（第一组 1717.3 / 3992.2；Phase 09-B 1467.8 / 3379.7）；renderer-init 387.8 ms、world-create 583.4 ms、首次渲染段 2378.4 ms。主包大小未变，原因未完全隔离；未做代码级首屏优化，KI-44 保留观察。
- 资源（318.52 s）：Heap 强制 GC 后 33.458→33.523 MB（+0.065），Renderer g416/t72→g432/t74（+16/+2，一次性预热平台期，90 轮往返不增），场景静止差集 0（瞬态 1 个在飞投射物），霜垣 scope 卸载归 0，GLB 缓存 8 项/2,296,572 B/evict 0，JS 监听器 71 不变，DOM 总节点 839→975（懒创建，非 detached）。
- 边界：单机有头 Edge 159 + RTX 5060 Laptop / 1080p；Chrome/Firefox/Safari/移动端/真实低端未验证；GPU 指标 `null`；无真人试玩；KI-46 湿地首入 200–430 ms 间歇停顿在 10-D 脚本中未复现（max 45.9 ms）但未定位根因。

## 0-G. Phase 10-C 观察（v1.3.0 开发中，2026-12-30）

- **非标准 1080p 基准**：有头 Edge 1280×720 high（low 项单测），RTX 5060 Laptop；rAF 快照：星岚（含 NPC 闲谈）190.15 fps / p95 8.4 / max 11.7 ms；湿地夜间（萤火+涟漪）199.64 / 8.4 / 10.2 ms；听风脊 cold-wind 237.24 / 5.8 / 8.9 ms。GPU 帧时间/显存 `null`。**不与 10-B/Phase 09 的 1920×1080 数值直接比较**；正式 1080p 汇总在 10-D `PHASE_10_PERFORMANCE_REPORT.md`。
- 生态新增渲染成本：湿地最多 +5 draw call（1 Points + 4 共享几何涟漪），low 最多 +3，离开湿地 0；芦苇风摆不增 draw call；无新贴图/音频资源（`PHASE_10C_ASSET_AND_PERFORMANCE.md`、`docs/evidence/phase10c-liveliness.json`）。
## 0-F. 最新基准：Phase 09-D（v1.2.0 候选 / 存档 v6 / 8 GLB + 程序化霜垣内容）

> 证据：`docs/evidence/phase09d-perf.json`、`phase09d-perf.log`、`phase09d-perf-*.png`（有头 Edge 1920×1080 DPR1，RTX 5060 Laptop / i9-13900HX，Playwright 驱动，自动采样）；`phase09b-boot.json`（3 次独立冷启动首屏分段）；`phase09b-resources.json` / `.log`（KI-41 四轮 182.83 s 对象归因）。**不是真人体验、不是低端硬件**；GPU 帧时间/显存 `null`。

| 阶段 | 档位 | 帧数 | FPS | p50 | p95 | p99 | max | >16.67ms | Calls | Tris | Renderer geo/tex | Heap MB | 天气 |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | ---: | --- |
| 星岚驿 | high | 1395 | 232.0 | 4.2 | 4.6 | 7.1 | 58.5 | 1 | 183 | 283,638 | 358/70 | 36.66 | — |
| 湿地探索（首次） | high | 779 | 129.7 | 8.3 | 12.6 | 16.7 | 75.0 | 13 | 715 | 725,208 | 414/73 | 50.11 | — |
| 湿地战斗 | high | 965 | 137.8 | 8.2 | 12.5 | 12.6 | 425.0 | 2 | 579 | 704,626 | 429/74 | 61.18 | — |
| 湿地探索（预热后） | high | 855 | 142.3 | 8.2 | 12.6 | 16.7 | 20.9 | 9 | 660 | 713,090 | 429/74 | 61.70 | — |
| 霜垣盆地 | high | 1428 | 237.3 | 4.2 | 4.4 | 5.7 | 8.5 | 0 | 128 | 231,776 | 477/75 | 52.05 | cold-wind |
| 霜垣盆地 | standard | 1406 | 233.8 | 4.2 | 6.5 | 8.2 | 20.8 | 1 | 94 | 220,979 | 479/75 | 42.41 | cold-wind |
| 霜垣盆地 | low（软件档） | 1435 | 238.9 | 4.2 | 4.3 | 6.0 | 8.4 | 0 | 43 | 152,334 | 479/64 | 64.58 | cold-wind |
| 听风脊 | high | 1416 | 235.8 | 4.2 | 4.3 | 5.7 | 45.8 | 1 | 103 | 231,492 | 479/75 | 59.06 | cold-wind |
| 盐镜盆地 | high | 1404 | 234.2 | 4.2 | 4.6 | 8.3 | 9.2 | 0 | 155 | 240,256 | 480/75 | 64.21 | salt-dust |
| 盐镜盆地 | high | 1389 | 231.2 | 4.2 | 5.0 | 8.4 | 9.8 | 0 | 138 | 237,352 | 480/75 | 39.88 | calm |
| 旧观星台 | high | 1429 | 238.0 | 4.2 | 6.4 | 7.8 | 8.4 | 0 | 110 | 228,902 | 480/75 | 56.11 | cold-wind |
| 盐封旧匣 | high | 1193 | 238.2 | 4.2 | 5.1 | 6.9 | 8.3 | 0 | 140 | 232,856 | 481/75 | 59.78 | cold-wind |

- 预算门禁沿用 `drawCalls ≤ 933`、`triangles ≤ 878,000`（10% 目标 ≤790,200）：12 阶段全部通过，最高为湿地探索首次 715 / 725,208。
- 湿地为三域最重场景（p50 8.2–8.3 ms、约 130–142 fps、660–715 calls、71–73 万 tris）；首次进入出现 75 ms 单帧上传/编译卡顿，预热后 max 20.9 ms。霜垣各视角 high p50 4.2 ms、0–1 帧 >16.67 ms、103–155 calls、22.9–24.0 万 tris；盐尘（155 calls / 240,256 tris）与风寒（103 calls / 231,492 tris）均未超出常规预算。
- 运行时画质切换 low/high/standard/high：sync 3.5/3.2/7.0/3.1 ms，切换后 1.1 s 最大帧间隔 8.7/7.4/8.4/9.7 ms，>100 ms 帧 0。
- 区域加载：霜垣首入 428.7 ms（`loadMs 42.1`），卸载后重入 70.7 / 62.1 ms（`loadMs 27.0 / 8.1`）；GLB 缓存 8 项 / 2,296,572 B（上限 16 项 / 24 MiB），hits 10 / misses 8 / evictions 0，本次总命中率 0.556（含首次新 GLB 必然 miss）。
- 首屏（3 次独立冷启动中位，`phase09b-boot.json`）：titleShown 1467.8 ms、firstFrame 3379.7 ms；Phase 08 为 3186.4 ms（+193.3 ms / +6.1%），增量来自冷启动 `renderer-init` 402.7 ms（Phase 08 热会话 15.9 ms），title→first-frame 首次渲染段 1951.3 ms 与 Phase 08 1974.6 ms 基本持平；JS 主包 148,156 B（+8.2 KB，下载 37.4 ms）。单次 perf 进程首帧 4088.4 ms，体现单次冷启动波动。
- KI-41 长跑（无头 4 轮 182.83 s）：Heap 20.672→19.390 MB，Detached 16 稳定，`liveResources=0`；Renderer 429/72 → 432/73 → 446/74 → 446/74，场景计数 601/15 ↔ 602/16 波动源自在飞敌弹，无单调增长；一次 +14 geo/+1 tex 台阶未逐一命名（保留观察）。详见 `PHASE_09_B_REPORT.md`。
- 结论边界：仅本机有头 Edge 1080p / RTX 5060 Laptop 自动采样，高刷 240 Hz 使 p50 触底 4.2 ms；不外推低端 GPU、核显、Firefox/Safari、移动端；无真人试玩。

## 0-E. 最新基准：Phase 07-D（v1.0.0 / 存档 v6 / 6 GLB）

> 证据：`docs/evidence/phase07d-perf.json`（本地有头 Edge 1920×1080 DPR1，RTX 5060 Laptop，Playwright 驱动；三档软件画质 + 湿地战斗 + NPC 聚集 + 切换 + 首屏）、`phase07d-longrun.json`（本地无头 Edge 1280×720 DPR1，300.99 s + CDP Heap Snapshot）；截图 `phase07d-*.png`。历史 Phase 06 基准保留在下文 §0。GPU 帧时间/显存仍为 `null`。

| 阶段 | 档位 | FPS | 平均 ms | p50 | p95 | p99 | max | >16.67 帧 | Calls | Tris | Heap MB |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| idleHigh | high | 227.6 | 4.26 | 4.2 | 4.3 | 8.3 | 8.4 | 0 | 708 | 548,356 | 52.27 |
| wetlandCombatHigh | high | 106.9 | 5.03 | 4.2 | 8.4 | 8.5 | 8.5 | 0 | **616** | **689,602** | 36.89 |
| wetlandCombatStandard | standard | 181.4 | 5.53 | 4.2 | 8.4 | 12.5 | 16.6 | 0 | 652 | 696,692 | 40.97 |
| wetlandCombatLow | low（软件模拟） | 27.0 | 14.84 | 4.2 | 4.3 | 1000 | 1000 | 2 | 545 | 635,049 | 44.54 |
| npcGatheringHigh | high | 217.4 | 4.17 | 4.2 | 4.3 | 4.3 | 4.4 | 0 | 375 | 300,860 | 34.18 |
| assetSwitch（QA） | high | 151.6 | 6.61 | 4.2 | 4.3 | 4.3 | 933.3 | 1 | 394 | 300,862 | 38.90 |

- 预算门禁不变：`drawCalls ≤ 933`、`triangles ≤ 878,000`；10% 三角面余量目标 `≤ 790,200`。`wetlandCombatHigh` 689,602 tris（余量 188,398；10% 目标富余 100,598）、616 calls，均低于 Phase 06-D 的 699,028 / 654。
- 首屏（有头 1080p）：apiReady 1267 ms、titleReady 1273 ms、bootProfile.titleShownMs 1220.7 ms、firstFrameMs 2867.7 ms、sceneLoadMs 2704.3 ms、wallTimeToPlayingMs 5942 ms；prefetch 6/6（2,146,092 B，命中 6、misses 6、hits 6、evictions 0、容量 16 项 / 24 MiB）。
- 有头 JS bundle：5 chunks、JS 1077.44 kB / gzip 303.92 kB（three-vendor 632.92 kB、主入口 389.80、gltf-loader 44.90、CSS 35.82）。
- 300 s 长跑（无头）：FPS 226、p50 4.2 / p95 4.3 / p99 8.3 / max 962.4 ms、>16.67 ms 2 帧（0.33%，68,773 帧）、draw calls 602 / tris 660,788；Heap 前后半均值 24.253→33.820 MB（+9.567 MB）、峰值 46.644 / 最低 17.664 MB；CDP Heap Snapshot 强制 GC 后 self size 31.964→33.391 MB（+1.427 MB）、节点 462,328→479,870；Detached 16→16（均为启动即存在的 128×128 canvas）、DOM listeners 69→69、nodes 757→803；Renderer geometries 435→539、textures 73→194、programs 89→92；GLB 缓存 6 项 / 2,146,092 B 前后不变。**结论：存在 GC 周期波动，也有强制 GC 后持续保留与渲染资源增长，对象级归因未验证，不宣称零泄漏。**
- 低档警告：low 为软件限制模拟（非真实低端硬件）；运行中切换档位会触发一次重编译停顿，settle 2.8 s 后仍观察到 2 帧 1000 ms（189 帧窗口），p50/p95 正常但 FPS 被长帧拉低；推荐开局前选档，后续需补设置 UI 持久化与植被密度/LOD 实际降级。
- 结论边界：仅本机有头 RTX 5060 Laptop / Edge / 1080p；不外推低端 GPU、核显、Firefox/Safari、移动端；未做真人视觉验收。

## 0. 最新基准：Phase 06-D 全资产终测（v0.9.0 / 存档 v6）

- 证据：`docs/evidence/phase06-perf-after.json`、`phase06-perf-final-run.log`、13 张 `phase06-perf-after-*.png`；`passed=true`、`budgetPassed=true`、`consoleErrors=[]`；`assetState` 5 GLB 全部加载（旅者 external 14 clip、环境 glb、岑岚 glb 5 clip、游荡者 4 实例 glb 8 clip）。
- 预算门禁 **未修改数字**：`drawCalls ≤ 933`、`triangles ≤ 878,000`；10% 三角面余量目标 `≤ 790,200`（878,000 × 0.9）。

| 阶段 | FPS | 平均 ms | p50 | p95 | p99 | 最大 ms | >16.67 ms 占比 | Calls | Tris | Heap MB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| idleOverview | 230.6 | 4.19 | 4.2 | 4.3 | 4.5 | 8.4 | 0% | 735 | 542,764 | 44.79 |
| exploration | 239.3 | 4.17 | 4.2 | 4.3 | 4.3 | 4.7 | 0% | 347 | 295,344 | 36.32 |
| wetlandTraversal | 150.2 | 4.17 | 4.2 | 4.3 | 4.3 | 8.4 | 0% | 220 | 301,492 | 37.71 |
| combat | 176.2 | 6.58 | 4.2 | 4.3 | 4.3 | 1000 | 0.33% (2/1235) | 251 | 282,378 | 50.53 |
| **wetlandCombat** | **165.8** | **6.19** | **4.2** | **8.4** | **12.5** | 358.4 | **0.33% (2/1162)** | **654** | **699,028** | 57.19 |
| workbenchEnhance | 193.5 | 4.77 | 4.2 | 4.3 | 8.4 | 237.3 | 0.67% | 685 | 535,292 | 54.99 |
| lifeSimulation | 220.9 | 4.17 | 4.2 | 4.3 | 4.3 | 4.4 | 0% | 380 | 291,944 | 57.08 |
| dayNightCycle | 230.8 | 4.75 | 4.2 | 4.3 | 4.3 | 354.2 | 0.17% | 369 | 299,094 | 39.88 |
| **npcGathering** | **221.2** | **4.17** | **4.2** | **4.3** | **4.3** | 4.3 | **0%** | **364** | **295,304** | 41.63 |
| assetSwitch（QA） | 115 | 8.71 | 4.2 | 4.3 | 8.4 | 908.5 | 0.69% (2/288) | 383 | 295,306 | 32.48 |
| npcDialogue | 229.6 | 4.17 | 4.2 | 4.3 | 4.3 | 4.3 | 0% | 166 | 266,636 | 45.20 |
| lorePanel | 222.2 | 4.17 | 4.2 | 4.3 | 4.3 | 4.3 | 0% | 599 | 689,694 | 34.91 |
| **longRun 185 s** | **231.2** | **4.58** | **4.2** | **8.3** | **8.4** | 8.5 | **0% (0/42767)** | **662** | **700,768** | 39.76 |

- **预算与目标**：`wetlandCombat` 699,028 tris（预算 878,000，余量 178,972 / 20.4%；10% 目标 790,200，富余 91,172）；`longRun` 700,768 tris（余量 177,232；10% 目标富余 89,432）；`idleOverview` 735 / 542,764；`npcGathering` 364 / 295,304。与 Phase 05 比湿地战斗 −154,668 tris（−18.1%）；与 06-A 全资产前比 +18,180 tris（+2.7%，岑岚 + 4 实例游荡者及材质）。Draw Calls：654 / 662 / 735 / 364 均远低于 933。
- **瞬态尖峰**：1000 ms（combat QA 阶段）、908.5 ms（assetSwitch QA 切换皮肤，见 KI-38）、358.4 ms / 354.2 ms / 237.3 ms（阶段切换/传送）为脚本驱动瞬态；`wetlandCombat` p95 8.4 ms、p99 12.5 ms 在 16.67 ms 内，2 帧超 16.67 ms 为瞬态长帧。
- **首屏**：`titleShownMs 1367.4`、`firstFrameMs 2925.9`、`sceneLoadMs 2472.9`、`wallTimeToPlayingMs 4124`；firstRender 1558.5（仍是最大项）；GLB loadMs 角色 230.3 / 环境 231.9 / keeper 4.1 / mire 2.7；预取 `prefetches 5 / hits 5 / cachedBytes 1,616,888 / evictions 0`。
- **长跑内存（185 s / 90 采样）**：初值 51.90 → 末值 39.98 MB；上半均值 44.92 → 下半均值 49.21 MB（+4.30 MB）；分窗 47.07 / 43.41 / 48.92 / 50.02 MB；末 30 s 均值 −2.11 vs 初值；41 次疑似 GC 回落合计 361.8 MB（最大 −21.49 MB）。周期回落明显但后段均值略高，**不宣称零泄漏**；本次未重跑 300 s CDP Heap Snapshot（历史 `phase05-memory.json`）。
- **GPU**：`gpuTimerSupported=false`、`gpuFrameMs=null`、`gpuMemoryMb=null`（如实标注，不估算）。

### 0-History-06A：Phase 06-A 中间基准（v0.9.0 开发线 / 存档 v6，性能余量与加载优化，已被 06-D 终测覆盖同名证据）

- 证据：`docs/evidence/phase06-perf-after.json`、`phase06-perf-run.log` 与 `phase06-perf-after-*.png`（脚本 `npm run perf:phase06`，13 阶段 + 185 s 湿地战斗长跑）。测试环境与 Phase 05 相同（Edge 159 有头 / 1920×1080 dpr 1 / ANGLE D3D11 RTX 5060 Laptop GPU）。
- 预算门禁 **未修改数字**：`drawCalls ≤ 933`、`triangles ≤ 878,000`。Phase 06-A 额外记录 10% 三角面余量目标 `≤ 790,200`（878,000 × 0.9），`wetlandCombat`、`longRun`、`idleOverview`、`npcGathering` 全部通过。`passed=true / budgetPassed=true`、`consoleErrors=[]`。
- 优化措施：
  1. 乔木/花树/松树/野花几何减面（树合计约 35.1k tris，较 05 约 −50%）；野花单朵 54→42 tris。
  2. 湿地芦苇近景阴影改用 **6 tris/clump 交叉卡片阴影代理**（`wetland-reeds-shadow` InstancedMesh，`colorWrite:false`，随滞回阈值显隐），芦苇本体 680 实例保持 98 tris/clump GLB 且不再投射原几何阴影；近景阴影 pass 由 66,640 → 4,080 tris。
  3. GLB buffer 单飞预取缓存（上限 16 项 / 24 MiB，LRU 淘汰，失败不缓存），首帧与标题显示阶段并发预取旅者/石灯/芦苇；`parseGlbBuffer` 统一释放几何/材质/纹理；预加载 GLTFLoader 分包。
  4. `PerfSummary` 新增 p50/p99/max 帧时间及 >16.67ms、>33.33ms 帧数/占比；QA 切换皮肤使用 `dispose:false`，修复重复挂载 `_cacheIndex` 页面错误。
- 首屏：`firstFrameMs = 2881.4`、`sceneLoadMs = 2881.4`、`titleShownMs = 1376.8`（Phase 05 为 2807.7），在本地波动范围内；`renderer-init 431.7`、`terrain 178.1`、`nature 130.3`、`structures 33.4`、`PMREM 195.3`、`enemies 147.5`、`npcs 13.3`、`save 31.0`、`firstRender 1504.6`。曾尝试 `renderer.compileAsync` 预热，实测首帧劣化至 6.36 s（compile 1.64 s + first render 3.53 s），已回退并记录。GLB 加载：角色 `loadMs 224.8`、环境 `226.7`（预取缓存命中：`prefetches 3 / hits 3 / cachedBytes 688,832`），异步不阻塞标题与可操作。
- **10% 余量目标**：`wetlandCombat` 680,848 tris（余量 197,152 / 22.5%）、`longRun` 688,924（余量 189,076 / 21.5%）、`idleOverview` 532,636（−116,880 vs 05）、`npcGathering` 290,284。Phase 05 `wetlandCombat` 853,696 / `longRun` 858,730 的历史余量不足问题已关闭（KI-36）。

| 阶段 | fps | frameMsAvg | frameMsP50 | frameMsP95 | frameMsP99 | >16.67ms 占比 | Draw Calls | Triangles |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `idleOverview` | 233.2 | 4.17 | 4.2 | 4.3 | 4.5 | 0.0% | 742 | 532,636 |
| `exploration` | 239.8 | 4.17 | 4.2 | 4.3 | 4.4 | 0.0% | 340 | 290,396 |
| `wetlandTraversal` | 156.7 | 4.17 | 4.2 | 4.3 | 4.3 | 0.0% | 206 | 292,632 |
| `combat` | 176.8 | 6.63 | 4.2 | 4.3 | 4.3 | 0.3% | 240 | 276,958 |
| `wetlandCombat` | 209.3 | 4.77 | 4.2 | 4.3 | 8.3 | 0.2% | 627 | **680,848** |
| `workbenchEnhance` | 197.6 | 4.76 | 4.2 | 4.3 | 8.4 | 0.5% | 666 | 527,484 |
| `lifeSimulation` | 223.1 | 4.17 | 4.2 | 4.3 | 4.4 | 0.0% | 395 | 288,228 |
| `dayNightCycle` | 231.3 | 4.72 | 4.2 | 4.3 | 4.3 | 0.2% | 358 | 293,950 |
| `npcGathering`（新增） | 222.6 | 4.17 | 4.2 | 4.3 | 4.3 | 0.0% | 355 | 290,284 |
| `assetSwitch`（新增） | 112.8 | 8.88 | 4.2 | 4.3 | 8.3 | 0.7% | 374 | 290,286 |
| `npcDialogue` | 228.9 | 4.17 | 4.2 | 4.3 | 4.4 | 0.0% | 166 | 266,636 |
| `lorePanel` | 221.4 | 4.17 | 4.2 | 4.3 | 4.3 | 0.0% | 530 | 672,562 |
| `longRun`（185 s） | 239.0 | 4.23 | 4.2 | 4.3 | 8.3 | 0.0% | 687 | **688,924** |

- 长跑（185 s）：Heap 48.30 → 31.69 MB；前后半均值 44.88 → 41.70 MB（**−3.18 MB**）；四段均值 44.53 / 45.39 / 41.65 / 41.58 MB；46 次 GC-like 回落共 377.64 MB。未观察到单调增长，但 GC 锯齿明显，不能据此宣称零泄漏。
- `assetSwitch` 有一次 937.7 ms 的 QA 专用切换卡顿（仅切换皮肤模式时出现，正常游玩不触发；见 KI-38）。
- 不可得项：`gpuFrameMs = null`（无 `EXT_disjoint_timer_query_webgl2`）、`gpuMemoryMb = null`；`deviceScaleFactor=1` 1920×1080；未测低端 GPU、核显、Firefox/Safari、移动端。帧率受 240 Hz vsync 量化影响，不宣称性能提升，只报告三角面余量与帧时间分布。

---

## 0. 最新基准：Phase 05（v0.8.0 / 存档 v6，原创 GLB 资产 + 05-A 质量打磨）

- 测试环境：Windows 11 / Edge 159.0.4402.78 有头 GUI / 1920×1080 dpr 1 / ANGLE D3D11（RTX 5060 Laptop GPU）/ Playwright 驱动；JSON `startedAt` 15:23:46Z、`timestamp` 15:28:17Z（UTC）。
- 预算与门禁：`drawCalls ≤ 933`、`triangles ≤ 878,000`；脚本对 `idleOverview`、`wetlandTraversal`、`wetlandCombat` 均计算 `withinBudget`，`passed`/`budgetPassed` 仅在全部满足时为 `true`。本次实测 **`passed=true` / `budgetPassed=true`**、`consoleErrors=[]`。
- 资产状态（`assetState`）：角色 `loaded / external / 14 clips / missing [] / 2960 tris / 11 meshes / loadMs 543.9`；环境 `glb / reed glb / reedSource glb / 98 tris/clump / lantern glb / 5 实例 / 3 InstancedMesh / loadMs 537.4`；首个 GLB 在首帧后异步加载，不阻塞标题与首次可操作。

| 阶段 | 内容 | fps | frameMsAvg | frameMsP95 | CPU avg | render avg | Draw Calls | Triangles | 阶段末 Heap |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `idleOverview` | 默认视角 idle（5 s） | 217.0 | 4.18 | 4.3 | 2.62 | 2.33 | **742** | **649,516** | 28.03 MB |
| `exploration` | 旧区探索/视角（6 s） | 234.2 | 4.18 | 4.3 | 2.17 | 1.78 | 337 | 366,768 | 36.18 MB |
| `wetlandTraversal` | 湿地栈道/浅滩/渡口/营地/残塔（9 s） | 149.3 | 4.17 | 4.3 | 1.51 | 1.15 | **205** | **387,192** | 38.24 MB |
| `combat` | 旧营地 2 游荡者 + 1 哨兵（7 s） | 172.4 | 6.74 | 4.3 | 4.09 | 3.74 | 241 | 353,470 | 35.80 MB |
| `wetlandCombat` | **湿地营地真实战斗（7 s）** | 185.6 | 4.99 | 8.3 | 3.07 | 2.70 | **629** | **853,696** | 43.97 MB |
| `workbenchEnhance` | 工坊「强化」页签 + +1 真实点击（4.5 s） | 200.6 | 4.75 | 4.3 | 2.62 | 2.30 | 666 | 644,364 | 33.43 MB |
| `lifeSimulation` | 采集/制作/使用/休息（12 s） | 219.9 | 4.17 | 4.3 | 1.96 | 1.66 | 396 | 365,988 | 40.42 MB |
| `dayNightCycle` | 昼夜连续推进（9 s） | 231.0 | 4.73 | 4.3 | 1.77 | 1.49 | 369 | 371,488 | 46.61 MB |
| `npcDialogue` | NPC 对话/推进/关闭（10 s） | 230.6 | 4.17 | 4.3 | 1.62 | 1.25 | 166 | 343,116 | 48.99 MB |
| `lorePanel` | 环境叙事 lore 面板（5 s） | 214.8 | 4.22 | 4.3 | 2.68 | 2.32 | 539 | 845,270 | 45.53 MB |
| `longRun`（185 s） | 湿地连续战斗/昼夜/UI/移动/真实攻击/跨日 | 225.5 | 4.25 | 4.3 | 2.99 | 2.64 | 673 | 858,730 | 45.86 MB |

**预算对照（04-C → 05 对比）**

| 指标 | 04-C 基线（v0.7.0） | 05 最终（v0.8.0） | 变化 | 上限 | 结果 |
| --- | ---: | ---: | --- | ---: | --- |
| 默认视角 Draw Calls | 836 | **742** | −94（−11.2%） | ≤933 | 通过（余量 191） |
| 默认视角 Triangles | 673,486 | **649,516** | −23,970（−3.6%） | ≤878,000 | 通过（余量 228,484） |
| 湿地遍历 Draw Calls | 282 | **205** | −77（−27.3%） | ≤933 | 通过 |
| 湿地遍历 Triangles | 299,134 | **387,192** | +88,058（+29.4%） | ≤878,000 | 通过 |
| 湿地战斗 Draw Calls | 776 | **629** | −147（−18.9%） | ≤933 | 通过（余量 304） |
| 湿地战斗 Triangles | 737,892 | **853,696** | +115,804（+15.7%） | ≤878,000 | 通过（余量 **24,304**） |
| 185 s 长跑 Draw Calls / Triangles | 799 / 741,934 | 673 / 858,730 | −126 / +116,796 | ≤933 / ≤878,000 | 通过（余量 260 / **19,270**） |

**变化原因（如实说明）**

1. **Draw Calls 下降**：05-A 为敌人/NPC 引入滞回显隐（敌人 48/58 m、NPC 50/60 m，较原 55/58 m 更早隐藏远距对象）与阴影分级（敌人 36/44 m、NPC 32/46 m reduced 关阴影），在默认视角/湿地战斗/长跑中减少远端敌人/NPC 与阴影 pass；GLB 石灯用 3 个 InstancedMesh（5 实例）、芦苇复用既有 680 实例 InstancedMesh，仅新增 +3 Draw Calls（石灯 3 材质）；旅者 GLB 11 材质与程序化角色网格数接近。
2. **Triangles 上升（预算内）**：
   - 芦苇 GLB 每簇 98 tris（原程序化 44）→ 680 实例可见三角 29,920 → 66,640（+36,720）；近景（<26 m）启用芦苇阴影，阴影 pass 再计入 66,640 tris（原程序化无芦苇阴影）。
   - 石灯 3 InstancedMesh × 5 实例 = 2,280 tris；旅者 GLB 2,960 tris。
   - 湿地战斗与 185 s 长跑均含近景芦苇（阴影开启）与石灯，因此净增约 +116k tris；Draw Calls 因 LOD 滞回下降约 126–147。
3. **预算余量提示**：湿地战斗三角面 853,696 / 878,000，余量仅 24,304（2.8%）；长跑 858,730，余量 19,270（2.2%）。未为压数字删内容或降视觉；Phase 06 若新增环境/角色 GLB，需优先优化芦苇阴影策略（如更远阈值或低模阴影变体）或远景实例密度，并重新跑门禁。
4. **帧率口径**：本机 240 Hz 面板量化 + 运行间波动（KI-25）。本次 `wetlandTraversal` reported fps 149.3 但 `frameMsAvg=4.17 ms`、`p95=4.3 ms` 与 04-C 完全一致（fps 与 avg 帧间隔不一致，见 JSON `fpsConsistency`）；`wetlandCombat` 4.99 vs 4.81 ms（+0.18 ms）、p95 8.3 vs 4.3；`longRun` 4.25 vs 4.17 ms。不将 fps 波动宣称为性能提升或确定性回退；结构指标（Draw Calls/Triangles/GPA 资源）与预算门禁作为主证据。
5. **首屏与分段**：`sceneLoadMs=2626.2 ms`（04-C 2366.8，+259.4 ms 单次波动）、`wallTimeToPlayingMs=3871 ms`（04-C 3192，+679 ms）。`bootProfile`：title 1285.3 ms、firstFrame 2807.7 ms、UI 0.6 ms、renderer-init 316.4 ms、world-create 375.1 ms、environment PMREM 203.8 ms、systems-init 183.4 ms、save-load 25.2 ms、title→first-frame 首帧渲染准备 1522.4 ms。主耗时仍是首帧渲染准备（着色器编译/EffectComposer 首帧/舆图烘焙）；GLB 加载在首帧后（loadMs 543.9/537.4 ms）进行，不阻塞首帧与可操作时间。单次采样未做 A/B 多轮，不将 +259 ms 归因于 GLB。
6. **构建产物（Node zlib，JSON `bundle`）**：`three-vendor` 632.92 kB / gzip 154.84 kB；应用 `index-*.js` 352.43 kB / gzip 119.45 kB；`gltf-loader` 44.90 kB / gzip 13.03 kB（首帧后懒加载）；CSS 35.82 kB / gzip 8.55 kB；JS 合计 1030.25 kB / gzip 287.33 kB（Vite 报告 gzip：156.63 / 120.58 / 13.16 / 8.69）。首屏必需 JS（不含懒加载 `gltf-loader`）985.35 kB / gzip 274.30 kB，较 04-C 929.03 / 257.43 增加 +56.25 kB / +16.87 kB（GLTFLoader 引入的 three 额外导出与新增代码）。Vite 仍提示 three-vendor >500 kB（已知，历史同样存在）。

**185 s 长跑与 Heap 观察（`longRun`，90 个 2 s 采样点）**

- 采样方法：`performance.memory.usedJSHeapSize`（Chromium 非标准）；无页面级直接 GC 事件 API；“GC 式回落”定义为相邻 2 s 采样下降 ≥0.25 MB。
- 总览：初始 **36.05 MB** → 结束 **36.82 MB**；范围 **28.12–56.57 MB**；前半均值 **40.48 MB** → 后半均值 **41.15 MB**，差 **+0.67 MB**；最后 30 s 均值 **45.38 MB**，较初始高 **+9.90 MB**（最后 30 s 战斗后均值 45.95 MB）。
- 阶段窗口均值：0–30 s **40.85 MB**；30–90 s **40.05 MB**；90–150 s **38.95 MB**；最后 30 s **45.38 MB**。
- 阶段采样：0 s 36.05 MB（682 calls / 858,630 tris / fps 177）→ 30 s 34.19（578 / 849,156 / 222.9）→ 60 s 55.70（552 / 846,740 / 224.1）→ 90 s 56.57（639 / 854,568 / 219.8）→ 120 s 28.12（682 / 859,764 / 221.0）→ 150 s 31.50（588 / 850,446 / 223.7）→ 180 s 54.94（585 / 849,108 / 225.2）→ 末 36.82 MB（674 / 859,016 / 225.4）。
- 回落：共记录 **40 次**下降 ≥0.25 MB 的锯齿回落，累计回落 **390.35 MB**，最大单次回落 **24.99 MB**。
- 判断：锯齿形态与 04-B/04-C 一致，末值 36.82 与初始 36.05 接近，无持续单调抬升；但最后 30 s 均值高于初始（+9.90 MB），**不宣称“不存在内存泄漏”**。05-A 的 300 s 内存脚本已补 2 次 CDP Heap Snapshot：总大小 +4.31 MB、detached 节点/大小 delta 0，渲染器资源约 210 s 后进入平台期（详见 `PHASE_05A_REPORT.md` A4）。
- `gpuFrameMs = null`（`EXT_disjoint_timer_query_webgl2` 不可得）、`gpuMemoryMb = null`（WebGL 无可靠显存接口），未估算。
- 未测/限制：仅本机 Edge + RTX 5060 Laptop 单硬件；低端 GPU/核显/Firefox/Safari/移动端未测；无头 E2E 数据不作性能结论；有头性能脚本 `wetlandCombat` 截图前景局部被营地遮挡（视觉体验以 05-B E2E 截图为准）。

---

## 0-History-04C. Phase 04-C 基准（v0.7.0 / 存档 v6，已归档）

- 测试环境：Windows 11 / Edge 159.0.4402.78 有头 GUI / 1920×1080 dpr 1 / ANGLE D3D11（RTX 5060 Laptop GPU）/ Playwright 驱动；JSON `startedAt` 14:03:36Z、`timestamp` 14:08:06Z（UTC）。
- 预算与门禁：`drawCalls ≤ 933`、`triangles ≤ 878,000`；脚本对 `idleOverview`、`wetlandTraversal`、`wetlandCombat` 均计算 `withinBudget`，`passed`/`budgetPassed` 仅在全部满足时为 `true`。本次实测 **`passed=true` / `budgetPassed=true`**、`consoleErrors=[]`。

| 阶段 | 内容 | fps | frameMsAvg | frameMsP95 | CPU avg | render avg | Draw Calls | Triangles | 阶段末 Heap |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `idleOverview` | 默认视角 idle（5 s） | 224.0 | 4.17 | 4.3 | 3.21 | 2.90 | **836** | **673,486** | 26.65 MB |
| `exploration` | 旧区探索/视角（6 s） | 236.3 | 4.17 | 4.3 | 1.75 | 1.47 | 394 | 381,006 | 35.01 MB |
| `wetlandTraversal` | 湿地栈道/浅滩/渡口/营地/残塔（9 s） | 179.4 | 4.17 | 4.3 | 1.32 | 1.04 | **282** | **299,134** | 38.50 MB |
| `combat` | 旧营地 2 游荡者 + 1 哨兵（7 s） | 156.9 | 6.54 | 4.3 | 5.28 | 4.98 | 307 | 368,008 | 39.04 MB |
| `wetlandCombat` | **湿地营地真实战斗（7 s）** | 190.5 | 4.81 | 4.3 | 3.04 | 2.70 | **776** | **737,892** | 40.06 MB |
| `workbenchEnhance` | 工坊「强化」页签 + +1 真实点击（4.5 s） | 198.7 | 4.73 | 4.3 | 2.59 | 2.30 | 760 | 668,334 | 35.75 MB |
| `lifeSimulation` | 采集/制作/使用/休息（12 s） | 222.0 | 4.17 | 4.3 | 1.91 | 1.64 | 454 | 380,566 | 44.02 MB |
| `dayNightCycle` | 昼夜连续推进（9 s） | 231.1 | 4.73 | 4.3 | 1.78 | 1.52 | 413 | 384,648 | 51.38 MB |
| `npcDialogue` | NPC 对话/推进/关闭（10 s） | 230.3 | 4.19 | 4.3 | 1.51 | 1.23 | 250 | 362,978 | 51.00 MB |
| `lorePanel` | **环境叙事 lore 面板（新增 5 s）** | 221.4 | 4.17 | 4.3 | 2.67 | 2.37 | 637 | 726,028 | 48.69 MB |
| `longRun`（185 s） | 湿地连续战斗/昼夜/UI/移动/真实攻击/跨日 | 237.6 | 4.17 | 4.3 | 3.25 | 2.92 | 799 | 741,934 | 31.20 MB |

**预算对照**

| 指标 | 04-A 最终（对照） | 04-B 最终 | 04-C 最终 | 上限 | 结果 |
| --- | ---: | ---: | ---: | ---: | --- |
| 默认视角 Draw Calls | 833 | 836 | **836** | ≤933 | 通过（余量 97） |
| 默认视角 Triangles | 870,598 | 673,486 | **673,486** | ≤878,000 | 通过（余量 204,514） |
| 湿地遍历 Draw Calls / Triangles | 216 / 338,266 | 282 / 299,134 | **282 / 299,134** | ≤933 / ≤878,000 | 通过 |
| 湿地战斗 Draw Calls / Triangles | 未单独设阶段 | 754 / 736,288 | **776 / 737,892** | ≤933 / ≤878,000 | 通过（余量 157 / 140,108） |
| lore 面板 Draw Calls / Triangles | — | — | 637 / 726,028 | 无单独上限 | 记录（渲染场景仍为湿地战斗） |

**04-C 性能说明（如实记录）**：本阶段未为 04-C 新增敌人/高模或实时点光源；环境叙事物件、灯柱光点（`wetlandLamp.ts` 128px CanvasTexture + Sprite 加色光点）与交互候选在既有场景上增量；idle 与湿地遍历的 Draw Calls/Triangles 与 04-B 完全一致；湿地战斗阶段较 04-B 增加 +22 Draw Calls / +1,604 Triangles（776 / 737,892），仍低于上限 933 / 878,000（余量 157 / 140,108）；`lorePanel` 阶段只新增加载/显示 DOM 面板，渲染计数 637 / 726,028，fps 221.4。未出现新增预算超限。

**185 s 长跑与 Heap 观察（`longRun`，90 个 2 s 采样点）**

- 采样方法：`performance.memory.usedJSHeapSize`（Chromium 非标准）；无页面级直接 GC 事件 API；“GC 式回落”定义为相邻 2 s 采样下降 ≥0.25 MB。
- 总览：初始 **35.10 MB** → 结束 **36.02 MB**；范围 **26.74–53.04 MB**；前半均值 **40.17 MB** → 后半均值 **40.74 MB**，差 **+0.57 MB**；最后 30 s 均值 **41.21 MB**，较初始高 **+6.22 MB**；最后 30 s 战斗后均值 **41.32 MB**。
- 阶段窗口均值：0–30 s **40.09 MB**；30–90 s **40.51 MB**；90–150 s **40.15 MB**；最后 30 s **41.21 MB**。
- 阶段采样：2.1 s 35.10 MB（第1日白昼/战斗中）→ 30.7 s 47.69 MB（第1日夜晚）→ 59.5 s 43.08 MB（第2日白昼）→ 90.3 s 45.10 MB（第2日白昼/战斗中）→ 120.9 s 27.87 MB（第2日黄昏/战斗中）→ 149.4 s 42.52 MB（第3日夜晚）→ 180.2 s 40.36 MB（第3日黎明/战斗中）→ 184.3 s 36.02 MB（第3日黎明）。
- 回落：共记录 **49 次**下降 ≥0.25 MB 的锯齿回落，累计回落 **332.73 MB**，最大单次回落 **18.40 MB**；在 14.4 s（16.46）、18.5 s（18.40）、43.1 s（17.83）、75.9 s（16.55）、92.4 s（18.36）、139.2 s（17.32）等时刻出现明显 GC 式回落。
- 判断：形态与 04-B 一致为锯齿状，末值（36.02）接近初始（35.10）、无持续单调抬升；但后半均值略高于前半（+0.57 MB）、最后 30 s 均值高于初始（+6.22 MB），因此**不宣称“不存在内存泄漏”**。页面未暴露直接 GC 事件，未执行 DevTools Heap Snapshot/Allocation Timeline 对象级对比（KI-27）。
- `gpuFrameMs = null`（`EXT_disjoint_timer_query_webgl2` 不可得）、`gpuMemoryMb = null`（WebGL 无可靠显存接口），未估算。
- 构建产物（JSON `bundle`/Node zlib 统计）：`three-vendor` 594.90 kB / gzip 144.84 kB；应用 `index-*.js` 334.13 kB / gzip 112.58 kB；CSS 35.82 kB / gzip 8.55 kB；JS 合计 929.03 kB / gzip 257.43 kB（Vite 报告 gzip 为 146.43 / 113.63 / 8.69）。`sceneLoadMs = 2366.8 ms`、`wallTimeToPlayingMs = 3192 ms`（单次测量，含首屏舆图烘焙，未做 A/B 归因，见 KI-30）。
- 未测/限制：仅本机 Edge + RTX 5060 Laptop 单硬件；低端 GPU/核显/Firefox/Safari/移动端未测；无头 E2E 数据不作性能结论；`wetlandCombat` 阶段战斗进行中采集，前景被营地局部遮挡（视觉体验以 E2E 实机截图为准）。

---

## 0-History. Phase 04-B 基准（v0.6.0 / 存档 v6，已归档）

- 测试环境：Windows 11 / Edge 159.0.4402.78 有头 GUI / 1920×1080 dpr 1 / ANGLE D3D11（RTX 5060 Laptop GPU）/ Playwright 驱动；JSON `startedAt` 12:54:19Z、`finishedAt` 12:58:46Z（UTC）。
- 预算与门禁：`drawCalls ≤ 933`、`triangles ≤ 878,000`；脚本对 `idleOverview`、`wetlandTraversal`、`wetlandCombat` 均计算 `withinBudget`，`passed`/`budgetPassed` 仅在全部满足时为 `true`。本次实测 **`passed=true` / `budgetPassed=true`**。

| 阶段 | 内容 | fps | frameMsAvg | frameMsP95 | CPU avg | render avg | Draw Calls | Triangles | 阶段末 Heap |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `idleOverview` | 默认视角 idle（5 s） | 228.8 | 4.44 | 8.1 | 3.32 | 3.02 | **836** | **673,486** | 30.11 MB |
| `exploration` | 旧区探索/视角 | 237.8 | 4.17 | 4.3 | 1.77 | 1.49 | 394 | 381,006 | 27.09 MB |
| `wetlandTraversal` | 湿地栈道/浅滩/渡口/营地/残塔 | 180.0 | 4.18 | 4.3 | 1.56 | 1.24 | 282 | 299,134 | 35.30 MB |
| `combat` | 旧营地 2 游荡者 + 1 哨兵 | 148.4 | 6.71 | 4.3 | 6.11 | 5.76 | 306 | 368,352 | 34.64 MB |
| `wetlandCombat` | **湿地营地真实战斗（新增）** | 185.9 | 5.07 | 8.3 | 3.45 | 3.07 | **754** | **736,288** | 33.90 MB |
| `workbenchEnhance` | **工坊「强化」页签 + +1 真实点击（新增）** | 199.5 | 4.76 | 4.3 | 3.11 | 2.77 | 760 | 668,334 | 50.92 MB |
| `lifeSimulation` | 采集/制作/使用/休息 | 219.7 | 4.21 | 4.3 | 2.32 | 1.99 | 454 | 380,566 | 30.26 MB |
| `dayNightCycle` | 昼夜连续推进 | 230.3 | 4.78 | 4.3 | 2.11 | 1.81 | 416 | 384,756 | 43.08 MB |
| `npcDialogue` | NPC 对话/推进/关闭 | 228.9 | 4.19 | 4.3 | 1.67 | 1.36 | 250 | 362,978 | 32.14 MB |
| `longRun`（185 s） | 湿地连续战斗/昼夜/UI/移动/真实攻击 | 234.2 | 4.29 | 4.3 | 3.44 | 3.10 | 794 | 741,404 | 38.97 MB |

**预算对照**

| 指标 | 04-A 最终（对照） | 04-B 最终 | 上限 | 结果 |
| --- | ---: | ---: | ---: | --- |
| 默认视角 Draw Calls | 833 | **836** | ≤933 | 通过（余量 97） |
| 默认视角 Triangles | 870,598 | **673,486** | ≤878,000 | 通过（余量 204,514） |
| 湿地遍历 Draw Calls / Triangles | 216 / 338,266 | **282 / 299,134** | ≤933 / ≤878,000 | 通过 |
| 湿地战斗 Draw Calls / Triangles | 未单独设阶段 | **754 / 736,288** | ≤933 / ≤878,000 | 通过（余量 179 / 141,712） |

**首轮超限与 04-B 优化（如实记录）**：04-B 初版接入 6 个新敌人、2 个新箱体后，首轮有头采样（该轮 JSON 未保留，随后复跑覆盖）出现湿地战斗视角 Draw Calls 约 1,042 / Triangles 约 955,442（超上限），idle 约 885 calls / 877,334 tris（贴近三角面上限）；原因是湿地战斗镜头朝旧区方向时把 9 个敌人全部逐网格渲染（含阴影）、旧区 NPC 约 72 个网格、以及全部植被/阴影投射进入视锥。采取的优化（不改玩法与设计方向、不给新敌增加模型复杂度）：
1. **敌人视觉距离剔除**：`enemySystem.ts` 距玩家 >55 m 隐藏视觉根节点（AI/ECS/碰撞照常模拟），死亡动画结束后隐藏根节点；旧营地与湿地在同一镜头下互斥显示，减少约 60–80 Draw Calls。
2. **NPC 距离剔除**：`npcSystem.ts` 距玩家 >58 m 隐藏 NPC 视觉（日程/对话逻辑照常），湿地战斗视角减少约 72 Draw Calls。
3. **低面数植被优化**：`nature.ts` 草叶 4→3 片（`meadow-grass` 58,000→43,500 tris；`wetland-sedge` 14,400→10,800 tris）；野花花瓣/花心球体 6×4→4×2 段、茎 5 边闭合→3 边开口（两组 `wildflowers-*` 从约 85,000 tris 降至约 13,608 tris，远景视觉不变）；`wetland-reeds` 不再投射阴影（节省 ~29,920 shadow tris，仍保留 680 簇主通道与密度）。
4. **新敌人/箱体低增量**：新增变体复用既有分段几何/材质，只加少量共享几何挂件（4 个芦苇羽饰、队长灯芯/冠饰等）；湿地两箱走 `bakeStaticGroup` 合批（仅箱盖单独动画，以减少每帧对象数）。

**185 s 长跑与 Heap 观察（`longRun`，90 个 2 s 采样点）**

- 采样方法：`performance.memory.usedJSHeapSize`（Chromium 非标准）；无页面级直接 GC 事件 API；“GC 式回落”定义为相邻 2 s 采样下降 ≥0.25 MB。
- 总览：初始 **45.50 MB** → 结束 **34.82 MB**；范围 **27.13–52.73 MB**；前半均值 **41.29 MB** → 后半均值 **40.19 MB**，差 **−1.10 MB**；最后 30 s 均值 **39.24 MB**，较初始低 **6.26 MB**；最后 30 s（战斗后段）均值 38.84 MB。
- 阶段窗口均值：0–30 s **40.52 MB**；30–90 s **42.52 MB**（较首窗 +2.00 MB）；90–150 s **40.19 MB**；150–185 s **38.84 MB**。
- 阶段采样示例：2.1 s 45.50 MB（第1日白昼/战斗中）→ 30.7 s 32.16 MB（第1日夜晚）→ 59.7 s 45.49 MB（第2日白昼）→ 90.5 s 29.76 MB → 119 s 42.71 MB（第2日黄昏/战斗中）→ 149.7 s 31.83 MB（第3日夜晚）→ 180.5 s 44.81 MB（第3日黎明/战斗中）→ 184.6 s 34.82 MB。
- 回落：共记录 **45 次**下降 ≥0.25 MB 的锯齿回落，累计回落 **391.73 MB**，最大单次回落 **22.98 MB**；多次从 ~45–52 MB 回落到 ~27–32 MB。30–90 s 窗口均值短暂抬高约 2 MB，但后半段回落并低于前半段，未呈单调持续增长；**不宣称“不存在内存泄漏”**，仅陈述 185 s 观察结果。原因定位：时间线与周期性战斗中大量短时分配 + V8 GC 节奏一致（锯齿与战斗/昼夜循环同步），未见单次采样后不回落的内存累积；如需进一步归因，需在后续版本用 DevTools Heap Snapshot / Allocation Timeline 做对象级对比（本阶段未执行，列为遗留）。
- `gpuFrameMs = null`（`EXT_disjoint_timer_query_webgl2` 不可得）、`gpuMemoryMb = null`（WebGL 无可靠显存接口），未估算。
- 构建产物（Node zlib 统计）：`three-vendor` 594.90 kB / gzip 144.84 kB；应用 `index-*.js` 309.41 kB / gzip 105.14 kB；CSS 35.45 kB / gzip 8.46 kB；JS 合计 904.32 kB / gzip 249.98 kB。`sceneLoadMs = 2445.8 ms`、`wallTimeToPlayingMs = 6403 ms`（单次测量，含首屏舆图烘焙，未做 A/B 归因，见 KI-30）。
- 未测/限制：仅本机 Edge + RTX 5060 Laptop 单硬件；低端 GPU/核显/Firefox/Safari/移动端未测；无头 E2E 数据不作性能结论；`wetland-perf-after-wetland-combat.png` 截图前景被营地棚架局部遮挡（不影响 renderer 计数采样，视觉体验以 E2E 实机截图为准）。

---

## 1. 测量工具与口径（历史：Phase 03-D / 04-A）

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

---

## Phase 08 — 资源治理、三档画质与新区域性能（v1.1.0 候选，2026-12-30）

### 0-F. 结论与证据来源
- 来源：本地实际执行（Edge 147+ / Chromium 引擎，Windows 11，Node 22.23.2）。**自动采样，非真人试玩**；测试机为开发用 PC（高刷新率），不代表低端硬件；GPU 帧时间/显存不可得（`null`）。
- 证据：`docs/evidence/phase08a-longrun.json`、`phase08d-perf.json`、`phase08-e2e.json`、`phase08c-fallback.json`、`phase08d-legacy-phase06-regression.json`、`phase08d-legacy-phase07d-e2e.json`。

### 1. 300 秒资源长跑（无头 1280×720，CDP Heap Snapshot，3 个区域往返周期）
实际 301.99 s；`consoleErrors=[]`、`pageErrors=[]`。

| 快照 | Heap (MB) | DOM 节点 | Detached | 监听 | geometries | textures | programs | 霜垣 live |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| baseline | 32.524 | 468,389 | 16 | 71 | 429 | 72 | 98 | 0 |
| cycle-1-unloaded | 34.957 | 496,292 | 16 | 71 | 438 | 73 | 128 | 0 |
| cycle-2-unloaded | 35.184 | 497,914 | 16 | 71 | 438 | 73 | 127 | 0 |
| cycle-3-unloaded | 35.068 | 494,356 | 16 | 71 | 446 | 74 | 128 | 0 |

- 三轮合计 Heap +2.544 MB（第 2 轮 +0.227、第 3 轮 −0.116）；Renderer geometries 净 +17（Phase 07 为 +104）、textures 净 +2（Phase 07 为 +121）；第 2 轮 platform，第 3 轮残余 +8 geometries/+1 texture 未完全归因（KI-41），**不宣称零泄漏**。
- 霜垣区域作用域 `cycleScopeLive=[0,0,0]`，单次进入加载 7.7/14.4/8.7 ms（热缓存）。

### 2. 有头 1080p 自动采样（1920×1080 DPR1，6–7 s/阶段）
| 场景 | FPS | p50(ms) | p95(ms) | p99(ms) | >16.67 ms 帧 | Draw Calls | 三角面 | 档位 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 霜垣盆地 high | 237.2 | 4.2 | 6.2 | 7.1 | 0 | 87 | 230,094 | high |
| 霜垣盆地 standard | 239.2 | 4.2 | 4.3 | 4.8 | 0 | 87 | 221,949 | standard |
| 霜垣盆地 low | 239.3 | 4.2 | 4.3 | 4.7 | 0 | 44 | 153,456 | low（软件限制档） |
| 旧观星台 high | 237.2 | 4.2 | 4.3 | 4.9 | 1 | 68 | 226,450 | high |
| 听风脊 high | 239.5 | 4.2 | 4.3 | 5.4 | 0 | 76 | 228,842 | high |
| 原湿地战斗 high（回归） | 75.4 | 4.2 | 12.5 | 20.7 | 8 | 594 | 704,686 | high |

- 预算沿用 Phase 04：Draw Calls ≤ 933、三角面 ≤ 878,000（10% 余量目标 ≤790,200）；全部阶段通过。原湿地战斗三角面较 Phase 07 的 689,602 增加约 2.2%（地形网格由 176×216 m / 184×226 段扩至 176×356 m / 180×256 段），仍在预算内。
- 首屏：`apiReady=1252 ms`、`titleReady=1263 ms`、`firstFrame=3186.4 ms`（Phase 07 title 1220.7 / firstFrame 2867.7 ms；首帧慢约 10.5%，列为观察项）；`wallTimeToPlaying=6809 ms` 含测试脚本 1200 ms 等待与点击。
- 运行时画质切换（4 次 low/high/standard/high）：sync 5.7/4.0/6.9/3.9 ms；切换后 1.1 s 内 rAF 最大帧间隔 16.7/16.8/12.4/16.7 ms；>100 ms 帧 0（Phase 07 low 档 2 帧约 1000 ms 停顿已消失）。
- GPU 帧时间/显存：`null`（不可得）。

### 3. 未验证/限制
- 无真实低端硬件（手机/核显）验证；low 档为软件限制模拟（降像素比/视距/阴影 pass/植被实例/Bloom）。
- 无头 Edge 功能 E2E 与有头自动采样均不等于真人试玩；Chrome/Firefox 本机未安装，未验证。
