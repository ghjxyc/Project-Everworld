# Phase 06-A 报告：性能余量与加载优化

- 日期：2026-12-30（Asia/Shanghai）
- 分支：`phase/06-a-performance`（审计提交 `8294088`）
- 目标版本线：v0.9.0；存档保持 v6
- 证据：`docs/evidence/phase06-perf-after.json`、`phase06-perf-run.log`、`phase06-perf-after-*.png`、`tests/phase06a.test.ts`

## 1. 本阶段完成内容

1. **湿地与植被减面**
   - 乔木几何重构减面：树干 6×3、根 6、枝 5×1、松 8×1、银杏/花树球体 8×6。银杏 1704→864 tris、花树 1536→784、松 432→200；全部树约 70,920→约 35,144 tris。
   - 野花单朵 54→42 tris（360 朵约省 4,320 tris）。
2. **芦苇阴影代理**
   - 新增 6 tris/clump 交叉竖卡片 `wetland-reeds-shadow`（`MeshBasicMaterial({ colorWrite:false, depthWrite:false, depthTest:false, side:DoubleSide })`，`castShadow=true`、`visible` 由原滞回阈值驱动）。
   - 680 实例芦苇本体继续使用 98 tris/clump GLB，`castShadow=false`；`getDebugState().wetlandReedsCastShadow` 改读代理可见性，保持 Phase 05 QA 契约，并新增 `reedShadowProxy: true`、`reedShadowTrianglesPerClump`。
3. **GLB 预取缓存与资源生命周期**
   - `assetPipeline.ts` 新增单飞 GLB buffer 缓存（上限 16 项 / 24 MiB，超限淘汰最旧，失败即删，统计 hits/misses/prefetches/evictions/cachedBytes）。
   - `prefetchGltf`、`preloadGltfLoader`、`clearGltfBufferCache`、`parseGlbBuffer`、`getAssetPipelineStats`；`loadRiggedGltf` 改走缓存 + 15 s 超时 + 统一 `dispose()`（几何、材质及材质纹理）。
   - `app.ts` 在标题显示时启动预取（旅者、石灯、芦苇；06-B 追加岑岚），GLTFLoader 动态分包预热；角色皮肤回退时 `attachSkin(null, { dispose:false })`，修复共享 handle 误释放造成的 `_cacheIndex` 页面错误（KI-15 延伸）。
   - 曾尝试 `renderer.compileAsync` 预热 Shader：本机实测 compile 1.64 s + 首帧 3.53 s，`firstFrameMs` 劣化到 6358.9 ms，已回退为同步首帧（记录于代码注释与 PERFORMANCE.md）。
4. **性能可观测性**
   - `PerfSummary` 新增 `frameMsP50/frameMsP99/frameMsMax/framesOver16_67/framesOver33_33` 及占比。
   - 新增 `scripts/perf-phase06.mjs`（`npm run perf:phase06`），增加 `npcGathering`、`assetSwitch` 两阶段，输出 `assetState` 与 `assetPipelineStats`。
   - 预算数字保持 `drawCalls ≤ 933`、`triangles ≤ 878,000`；新增 10% 三角面余量目标 `≤ 790,200`（878,000×0.9），未修改任何既有上限。
5. **测试**：`tests/phase06a.test.ts` 5 项；`tests/phase05b.test.ts` 保持覆盖并适配新增资产清单。

## 2. 性能实测（本机有头 Edge 159 / 1920×1080 dpr 1 / ANGLE D3D11 RTX 5060 Laptop GPU）

| 指标 | Phase 05 基线 | Phase 06-A | 变化 | 门禁 |
| --- | ---: | ---: | --- | --- |
| `wetlandCombat` Draw Calls | 629 | 627 | −2 | ≤933 通过 |
| `wetlandCombat` Triangles | 853,696 | **680,848** | **−172,848（−20.2%）** | ≤790,200（10% 余量）通过，余量 197,152（22.5%） |
| `longRun` Draw Calls | 673 | 687 | +14 | ≤933 通过 |
| `longRun` Triangles | 858,730 | **688,924** | **−169,806（−19.8%）** | ≤790,200 通过，余量 189,076（21.5%） |
| `idleOverview` Draw Calls / Tris | 742 / 649,516 | 742 / 532,636 | −116,880 tris | 通过 |
| `wetlandTraversal` Tris | 387,192 | 292,632 | −94,560 | 通过 |
| `npcGathering`（新增） | — | 355 calls / 290,284 tris | — | 通过 |
| `assetSwitch`（新增） | — | 374 calls / 290,286 tris | — | 通过（帧时间见 §3） |
| firstFrameMs / sceneLoadMs | 2807.7 | 2881.4 | +73.7 ms（波动） | — |
| titleShownMs | 1285.3 | 1376.8 | +91.5 ms | — |
| GLB loadMs（角色 / 环境） | 543.9 / 537.4 | 224.8 / 226.7 | 预取命中 | — |
| assetPipelineStats | — | prefetches 3 / hits 3 / misses 3 / cachedBytes 688,832 / evictions 0 / loaderPreloaded true | — | — |
| 长跑 Heap 前后半均值 | 40.48 → 41.15（+0.67 MB） | 44.88 → 41.70（**−3.18 MB**） | 无单调增长 | — |

帧时间分布（关键阶段）：`wetlandCombat` p50 4.2 / p95 4.3 / p99 8.3 ms，>16.67 ms 占 0.2%；`longRun` p50 4.2 / p95 4.3 / p99 8.3 ms，>16.67 ms 0.0%；`idleOverview` p50 4.2 / p99 4.5 ms，0.0%。`consoleErrors=[]`。完整 13 阶段表见 `docs/PERFORMANCE.md` §0。

## 3. 未达标/遗留与边界

- `assetSwitch` QA 切换皮肤时出现一次 937.7 ms 卡顿（2/282 帧 >33.33 ms）；仅影响 debug 切换，已列 KI-38。
- 首屏没有比 Phase 05 显著降低：同步首帧约 2.88 s（本机波动 +74 ms）；受地形/PMREM/Shader 首编译固定成本约束，预取主要将 GLB 加载从 543.9 ms 降至约 225 ms（命中缓存）。
- `gpuFrameMs = null`（无 `EXT_disjoint_timer_query_webgl2`）、`gpuMemoryMb = null`（WebGL 无可靠显存接口）；未验证低端 GPU、核显、Firefox/Safari、移动端。
- 单机 240 Hz vsync 量化下 FPS 不代表所有设备；本报告只对三角面预算、帧时间分布、加载分段与内存趋势作实测结论。
- 本报告阶段证据为本地有头实测；完整 lint/typecheck/test/build 与 GitHub Actions 结果随阶段提交与 CI 记录补充（见 `PHASE_06_FINAL_REPORT.md`）。

## 4. 结论

06-A 达成目标：在不改预算数字、不降低近景芦苇视觉与阴影氛围的前提下，最重场景保留 **22.5%** 三角面余量（超过 10% 目标），新增预取缓存、资源释放与帧时间分布可观测性，并通过 Phase 06-A 单元测试与有头性能门禁。具备开工 06-B 的条件。