# Phase 12-D — 性能报告（首屏、KI-46、资源治理、全量性能）

- 环境：Windows 11 / Edge 159.0.4402.78 / RTX 5060 Laptop 8GB / i9-13900HX / 16GB，有头 1080p DPR1（性能场景）；首屏统一脚本为无头 Edge 1280×720。
- 证据：`docs/evidence/phase12d-first-screen.json`、`phase12d-ki46.json`、`phase12d-soak.json`、`phase12d-perf.json`。
- 重要边界：`gpuFrameMs` / `gpuMemoryMb` 本平台不可得（`EXT_disjoint_timer_query_webgl2` 未暴露，WebGL 无可靠显存查询），全部为 `null`；GPU 指标不作推断。

## 1. KI-44 首屏统一测量规范 v1（`scripts/first-screen-phase12.mjs`）

| 指标 | 定义 |
| --- | --- |
| HTML 加载 | NavigationTiming `responseEnd`（相对 navigationStart） |
| JS 加载 | `performance.getEntriesByType('resource')` 中 init script 的 duration 之和 |
| JS 执行（boot → UI 初始化） | `bootProfiler` `ui-init` span：entry 到 `ui-init` |
| Three.js 初始化 | renderer 初始化耗时 `rendererInitMs` |
| 场景初始化 | worldCreate + environment + systemsInit + saveLoad 合计 |
| GLB 加载 | 角色与环境关键 GLB 状态 settled（loaded/fallback）时的 `performance.now()`（相对 navigationStart 的绝对时刻，不是纯网络耗时） |
| 首次有效渲染 | `bootProfile.firstFrameMs` |
| 标题界面可交互 | `mode==='title'` 且标题屏可见、按钮可点的 `performance.now()` |
| 进入游戏后的首帧 | 进入 `playing` 后第二个 rAF 的 `performance.now()` |
| 标题空闲预热完成 | 预热阶段 `done` 时的 `performance.now()`（仅记录，不纳入首屏） |

测试：3 次全新 browser + context 冷启动（无缓存复用），本地 `vite preview` 生产构建。

| 指标 (ms) | cold-1 | cold-2 | cold-3 | 中位概算 |
| --- | --- | --- | --- | --- |
| HTML | 11.8 | 11.1 | 11.8 | 11.8 |
| JS 加载 | 109.1 | 120.3 | 103.9 | 109.1 |
| JS 执行 boot→uiInit | 1.0 | 0.8 | 1.1 | 1.0 |
| Three.js 初始化 | 836.4 | 666.4 | 1076.5 | 836.4 |
| 场景初始化 | 904.6 | 1249.8 | 1164.6 | 1164.6 |
| GLB settled（绝对时刻） | 11178.9 | 12105.3 | 10661.1 | 11178.9 |
| 首次有效渲染 | 4268.0 | 4896.9 | 4972.1 | 4896.9 |
| 标题界面可交互 | 1968.4 | 2092.2 | 2433.0 | 2092.2 |
| 标题空闲预热完成 | 4741.1 | 4431.6 | 3311.5 | 4431.6 |
| 进入游戏后的首帧（绝对时刻） | 12134.2 | 13109.2 | 11369.8 | 12134.2 |
| errors | 0 | 0 | 0 | 0 |

GLB settled：角色 / 岑岚 / 匠人 `loaded`，环境 `glb`。

**口径说明**：
- Phase 11 的 `titleReady 1428 ms` / `firstFrame 3382.6 ms` 来自另一套脚本（有头、不同采样点、不同构建），**禁止与本表直接相减比较**；本表不宣称“提速 X ms”或“回归”。
- “标题可交互（约 2.1 s）”早于“首次有效渲染（约 4.9 s）”，说明标题 UI 已可操作但 3D 标题场景此时仍在首帧/pipeline 编译中；用户点击开始后经过序章/跳过，进入 playing 约 12.1 s（含等待 GLB 与预热完成，非纯加载阻塞）。
- “进入游戏首帧”包含序章自动/跳过与 GLB/预热等待，是端到端体验时刻，不是场景加载耗时。

### 标题空闲预热评估（保留）

- 标题空闲预热仍在（prewarm done 约 3.3–4.7 s），用于缓解湿地首次进入的 Shader 编译停顿（Phase 11 定位并显著改善，KI-46）。
- 本阶段**未取消预热**：首小时体验与 KI-46 的收益高于“缩短首屏数字”。首屏与进入游戏体验的权衡结论：保留预热；GLB 并行异步加载；不分包、不改资源格式。
- 后续可做的非必要优化（未实施，按准入规则延期）：动态分包 `three-vendor` 以外的模块、非关键 GLB 延迟初始化、首屏资源预取提示。均非 Phase 15 必要条件，收益需在有头真机对比后决定。

## 2. KI-46 冷缓存首次进入湿地残余观察

复跑 `scripts/ki46-phase11d.mjs`（3 次全新冷缓存轮次，湿地首次进入），证据 `docs/evidence/phase12d-ki46.json`：

| 轮次 | 首入帧耗时最大值 ms | >50 ms | >100 ms | LongTask | 预热后最大帧 ms |
| --- | --- | --- | --- | --- | --- |
| run1 | 58.3 | 1 | 0 | 0 | 53.9 |
| run2 | 21.1 | 0 | 0 | 0 | 18.6 |
| run3 | 20.9 | 0 | 0 | 0 | 16.3 |

- 对比 Phase 11 同期记录（首入最大 137.3 ms / 1 帧 >100 ms）：本次 run1 为 58.3 ms 单帧、无 LongTask；run2/3 首入最大约 21 ms。
- 结论：**趋势明显改善，但冷缓存单帧 >50 ms 仍可复现（1/3 轮），不宣称彻底解决**；KI-46 保持观察。该 >50 ms 帧无 LongTask，不构成阻断。

## 3. KI-41 资源治理（120 s 长跑）

复跑 `scripts/soak-phase11d.mjs`（`EVERWORLD_SOAK_MS=120000`，湿地/霜垣/星岚多轮往返 + 传送），证据 `docs/evidence/phase12d-soak.json`：

- elapsed 120,733 ms；completedRounds 82；frames 19,353；avgFps 160.3；p50 4.2 / p95 12.5 / p99 20.9 / max 529.1 ms；>16.67 ms 406 帧；>50 ms 47 帧；>100 ms 3 帧。
- JS Heap：29.86 → 31.52 MB（全程范围 30.27–32.49 MB，无单调增长趋势）。
- Renderer：programs 46 → 48；textures 70 → 72（范围内 72）；geometries 383 → 432（在首次加载湿地后升到 432 并保持平台期 min=max=432，属于按需缓存而非持续泄漏）。
- Scene live 对象：baseline 与 final 完全一致（geometry 603 / material 299 / texture 15 / mesh 661 / instanced 17 / points 2 / sprites 25 / object 1061），差集 0。
- 区域 ResourceScope：Frostveil 作用域在访问中 max 77，每轮卸载后 live = 0；共享/缓存的几何与纹理不强行释放（保持合理内存-加载权衡）。
- errors: []。
- **未直接测量**：Detached DOM 节点数（脚本/浏览器接口未暴露可靠计数），不宣称“零泄漏”。

结论：**KI-41 保持观察**。已验证 2 分钟内存平台期、场景常驻对象零差异、霜垣卸载清理；但 3 帧 >100 ms（多为区域切换/资源上传瞬时峰值）与 detached DOM 未测，证据不足以关闭。

## 4. 全量场景性能（`scripts/perf-phase11d.mjs`，16 场景）

证据 `docs/evidence/phase12d-perf.json`（新文件，未覆盖 Phase 11 证据）：

| 场景 | avg FPS | p50 ms | p95 ms | max ms | draw calls | triangles | >16.67 帧数 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| xinglanHigh | 226.1 | 4.2 | 7.5 | 10.1 | — | — | 0 |
| xinglanNpcHigh | 107.8 | 8.5 | 16.5 | 25.1 | — | — | 22 |
| journalPanel | 138.9 | 6.7 | 12.6 | 16.8 | — | — | 2 |
| wetlandExploreHigh | 77.8 | 12.5 | 21.8 | 38.0 | — | — | 98 |
| wetlandCombatHigh | 116.4 | 8.3 | 14.2 | 49.9 | — | — | 12 |
| wetlandExploreWarmHigh | 109.1 | 8.4 | 16.8 | 37.4 | — | — | 40 |
| wetlandEcologyNightHigh | 150.1 | 6.3 | 12.4 | 16.8 | 669 | 714,186 | 1 |
| wetlandEcologyNightLow | 155.1 | 4.3 | 8.5 | 16.8 | 579 | 563,855 | 1 |
| frostveilBasinHigh | 217.4 | 4.2 | 8.3 | 12.1 | 128 | 231,776 | 0 |
| frostveilBasinStandard | 229.5 | 4.2 | 5.4 | 12.5 | 128 | 223,631 | 0 |
| frostveilBasinLow | 235.5 | 4.2 | 4.5 | 12.5 | 77 | 154,986 | 0 |
| ridgeColdWindHigh | 230.3 | 4.2 | 8.2 | 29.2 | — | — | 2 |
| basinSaltDustHigh | 219.1 | 4.2 | 8.3 | 12.5 | — | — | 0 |
| basinCalmHigh | 217.8 | 4.2 | 7.4 | 10.8 | — | — | 0 |
| observatoryHigh | 189.0 | 4.2 | 8.9 | 16.6 | — | — | 0 |
| archiveCaseHigh | 210.6 | 4.2 | 7.4 | 175.0 | 140 | 232,856 | 1 |

- 16 场景 FPS 范围 77.8（湿地探索首帧段）–235.5；p95 最高 21.8 ms（湿地探索）。
- 区域加载：basin loadMs 73.4 / 27.5 / 31.7，sceneLoadTotal 458.1 / 512.5 / 465.8 ms（high/standard/low 三轮）。
- 画质切换同步耗时：low 8.3 / high 7.2 / standard 7.5 / high 9.9 ms；切换后最大帧 12.5 / 12.6 / 12.5 / 12.7 ms，>100 ms 帧 0。
- 异常记录：`archiveCaseHigh` 出现 1 帧 max 175 ms（over16.67=1），其余帧正常（p95 7.4 ms）；**未归因**，记录观察，不作“无卡顿”结论。
- 脚本内 firstScreen（apiReady 2253 / titleReady 2266 / firstFrame 5302.8 / wallToPlaying 12752 ms）与统一规范 v1 口径不同，仅留档不用于比较。
- consoleErrors / pageErrors 均为 []。

## 5. 结论

- KI-44 已建立**统一、可复现的首屏测量规范 v1** 与冷启动基线（3 次），后续所有阶段沿用同一脚本对比；不宣称相对 Phase 11 提速或回归。
- 标题空闲预热保留；未做分包/懒加载等非必要优化。
- KI-46：残余单帧改善（本次 58.3 ms vs Phase 11 137.3 ms），保持观察。
- KI-41：120 s 长跑内存平台期、场景对象零泄漏、霜垣作用域卸载归零；detached DOM 未测，保持观察。
- GPU 帧时间/显存不可得，全部 `null`。
