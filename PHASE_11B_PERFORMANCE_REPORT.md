# Phase 11-B 性能与设备采样报告（初始基线）

> 本报告记录 11-B 阶段的设备画像与 1080p 自动化采样，作为 11-D 正式性能验收的基线；更完整的 300s 长跑、KI-46/KI-44/KI-41 专项见 `PHASE_11D_PERFORMANCE_REPORT.md`。
> **等级：D 浏览器自动化运行（本机 Edge 有头/无头）+ C 单测；不是 E 真人体验，也不是真实低端设备验证。**

## 1. 测试设备与口径

- 机器：Intel Core i9-13900HX（32 逻辑线程）、NVIDIA GeForce RTX 5060 Laptop GPU 8GB、16GB RAM。
- 系统：Windows 11；浏览器：Microsoft Edge（本机唯一安装的桌面浏览器）。
- 分辨率：1920×1080，DPR 1（性能脚本）；另有 1280×720 无头 E2E 功能验证。
- 构建：`vite build` 生产构建 + `vite preview`；有头 Edge 使用 `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist`。
- **GPU 帧时间：`null`（不可得）；显存：`null`（WebGL 无标准 API，不编造）。**
- 低画质档是软件限制模拟档，不代表真实低端硬件通过。

## 2. 设备画像采样（Edge 1280×720）

来源：`docs/evidence/phase11-e2e.json` → `device`。

| 字段 | 值 |
| --- | --- |
| tier / recommended / confidence | high / high / high |
| webgl2 | true |
| renderer | `ANGLE (NVIDIA, NVIDIA GeForce RTX 5060 Laptop GPU (0x00002D19) Direct3D11 vs_5_0 ps_5_0, D3D11)` |
| vendor | `Google Inc. (NVIDIA)` |
| dpr / viewport | 1 / 1280×720 |
| deviceMemoryGb / hardwareConcurrency | 16 / 32 |
| pointerCoarse / reducedMotion | false / false |
| unavailable | gpuModel=false, **vram=true**, deviceMemory=false |
| savedPreference / activeProfile | null / high |

## 3. 1080p 性能采样（`scripts/perf-phase11d.mjs`）

证据：`docs/evidence/phase11d-perf.json`，运行时间 2026-12-30T06:10:34Z，`consoleErrors=[]`、`pageErrors=[]`。脚本在 v1.4.0 代码上新增了见闻录界面场景；每阶段时长 5–7 秒，采样为自动 rAF 帧间隔。

| 场景（档位） | FPS | p50 ms | p95 ms | p99 ms | 最大帧 ms | >16.67ms | >50ms | >100ms | Draw Calls | 三角面 | geo / tex | Heap MB |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 星岚驿 high | 237.4 | 4.2 | 6.0 | 7.5 | 42.1 | 1 | 0 | 0 | 183 | 283,638 | 358 / 70 | 45.73 |
| 星岚 NPC 活跃 high | 204.6 | 4.2 | 8.3 | 9.9 | 16.3 | 0 | 0 | 0 | 677 | 560,598 | 360 / 70 | 37.96 |
| **见闻录界面 high（新增）** | 226.9 | 4.2 | 7.0 | 8.8 | 11.0 | 0 | 0 | 0 | 677 | 560,598 | 360 / 70 | 59.62 |
| 湿地探索首次 high | 195.2 | 4.2 | 10.7 | 14.0 | 45.9 | 2 | 0 | 0 | 719 | 725,368 | 431 / 73 | 42.84 |
| 湿地战斗 high | 220.5 | 4.2 | 8.2 | 8.4 | 16.6 | 0 | 0 | 0 | 588 | 703,990 | 446 / 74 | 61.32 |
| 湿地探索预热 high | 217.2 | 4.2 | 8.3 | 8.5 | 12.6 | 0 | 0 | 0 | 666 | 713,738 | 446 / 74 | 47.36 |
| 湿地夜间生态 high | 228.3 | 4.2 | 7.2 | 8.4 | 9.6 | 0 | 0 | 0 | 669 | 714,186 | 447 / 74 | 47.25 |
| 湿地夜间生态 low | 233.2 | 4.2 | 6.2 | 8.3 | 41.7 | 1 | 0 | 0 | 579 | 563,855 | 447 / 63 | 52.69 |
| 霜原盆地 high | 238.3 | 4.2 | 4.7 | 7.2 | 8.4 | 0 | 0 | 0 | 128 | 231,776 | 495 / 75 | 43.28 |
| 霜原盆地 standard | 237.8 | 4.2 | 4.3 | 4.3 | 45.8 | 1 | 0 | 0 | 128 | 223,631 | 495 / 75 | 49.82 |
| 霜原盆地 low | 239.5 | 4.2 | 5.8 | 6.9 | 8.8 | 0 | 0 | 0 | 77 | 154,986 | 495 / 64 | 59.08 |
| 听风脊冷风 high | 239.6 | 4.2 | 5.9 | 6.9 | 8.3 | 0 | 0 | 0 | 103 | 231,492 | 496 / 75 | 66.36 |
| 盆地盐尘 high | 234.8 | 4.2 | 6.3 | 8.5 | 26.5 | 1 | 0 | 0 | 155 | 240,256 | 496 / 75 | 43.99 |
| 盆地晴 calm high | 238.1 | 4.2 | 6.2 | 7.2 | 10.8 | 0 | 0 | 0 | 138 | 237,352 | 496 / 75 | 56.82 |
| 旧观星台 high | 237.7 | 4.2 | 4.3 | 5.0 | 8.4 | 0 | 0 | 0 | 110 | 228,902 | 496 / 75 | 41.91 |
| 盐封旧匣 high | 238.2 | 4.2 | 5.9 | 7.0 | 8.5 | 0 | 0 | 0 | 140 | 232,856 | 499 / 75 | 58.59 |

> “>50ms / >100ms 为 0”依据该阶段实测最大帧均 <50ms（最高 45.9ms）得出，不是遗漏计数。高帧率数字是 1080p 下 headless/headed 合成与 rAF 间隔口径，不代表真实显示器的刷新上限或真人感知。

### 3.1 低/标准/高差异可见

- 霜原盆地高→标准→低：三角面 231,776 → 223,631 → 154,986；Draw Calls 128 → 128 → 77；纹理 75 → 75 → 64；核心地标画面保留（截图 `phase11d-perf-frostveil-basin-*.png`）。
- 夜间生态高→低：三角面 714,186 → 563,855；Draw Calls 669 → 579；纹理 74 → 63。

### 3.2 画质切换（运行中）

| 切到 | 同步耗时 ms | 最大帧 ms | >100ms 帧数 | 采样帧数 |
| --- | --- | --- | --- | --- |
| low | 6.1 | 8.2 | 0 | 346 |
| high | 4.5 | 8.2 | 0 | 348 |
| standard | 2.9 | 8.4 | 0 | 348 |
| high | 2.6 | 8.4 | 0 | 345 |

### 3.3 区域加载与往返

- 霜原首次加载（进入 basin）：547.8ms（其中 `frostveil.system.loadMs` 89.1ms，其余为等待帧/切换）；二次/三次进入：60.4ms / 49.0ms（loadMs 12.9 / 8.4）。
- 两轮区域往返（星岚→湿地→霜原盆地→观星台→返回）：总耗时 3356ms / 2648ms；返回后霜原 scope `liveResources=0`；Renderer 两轮均为 449 geometry / 74 texture / 126 programs；强制 GC 后 Heap 41.43 → 49.41 MB（两轮间波动，不能单独判定泄漏）。
- 资产管线：缓存命中率 0.556（hits 10 / misses 8），缓存 8 缓冲 2,296,572 字节，预取 6 次、逐出 0 次。

## 4. 首屏（KI-44 同口径采样，详见 11-D）

本次 `perf-phase11d` 同一口径下：
- API ready 1312ms；标题就绪 1318ms；`bootProfile.firstFrameMs = 3271.3ms`；点击开始到可操控 wall 6861ms。
- 启动阶段：renderer-init 223.3ms、world:terrain 314.9ms、world:nature 142.8ms、environment-pmrem 194.7ms、enemies-create 133.6ms、asset-prefetch 启动于 1295.8ms；**first-frame 阶段 delta 1974.2ms** 是最大头（从 title-shown 到首帧期间包含资源预取/GLB/着色器/首次渲染）。
- 资源下载时长均 ~20–42ms（缓存/本地），主要耗时在初始化/编译/首帧，而非网络。

## 5. 限制

- 唯一真实硬件为 RTX 5060 Laptop；low 档是模拟，不是低端实测。
- GPU frame time / VRAM 为 null；无真实 GPU 计数器。
- 300 秒长跑、KI-46 首入湿地停顿、KI-41 资源增长与 KI-44 统一口径结论见 `PHASE_11D_PERFORMANCE_REPORT.md`。