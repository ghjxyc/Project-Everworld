# Phase 09-B Report — KI-41 资源对象级归因与 KI-44 首屏分段治理

- 日期：2026-12-30（Asia/Shanghai）
- 版本：v1.2.0 候选 ｜ 存档 `SAVE_VERSION = 6`（未升版）
- 证据等级声明：本报告数据全部来自 **本地无头/有头 Edge 自动脚本**，不是真人试玩，不是真实低端硬件测试；GPU 帧时间/显存不可得，保持 `null`。

## 1. 结论摘要

| 项目 | 结论 | 状态 |
| --- | --- | --- |
| KI-41 | 4 轮 182.83 s 往返测试无单调增长：Heap 前 20.672 MB → 末 19.390 MB，Detached DOM 16→16，区域 `liveResources=0`；轮次差集对象可归因为**敌人在飞行投射物（共享球体几何 + 共享 128×128 发光贴图 + 每次新建的 SpriteMaterial）**；Renderer 出现一次 +14 geometry / +1 texture 台阶后持平（场景计数不变，未能逐一命名这 14 个 geometry），**不宣称彻底关闭，保留为已知观察项** | 部分归因 / 保留观察 |
| KI-44 | 3 次独立冷启动：titleShown 中位 1467.8 ms、firstFrame 中位 3379.7 ms（Phase 08 3186.4 ms，+193.3 ms / +6.1%）；增量全部落在 **title 之前**（冷启动 WebGL context 初始化 renderer-init 中位 402.7 ms，Phase 08 热会话仅 15.9 ms），**title→first-frame 的首次渲染段 1951.3 ms 与 Phase 08 1974.6 ms 基本持平（−23.3 ms）**；JS 主包 139,973→148,156 B（+8.2 KB，下载 37.4 ms）影响可忽略；未做会牺牲画面/资源治理的改动，建立当前稳定基线 | 明确归因 / 不关闭观察 |

## 2. KI-41：对象级归因

### 2.1 测试方法

- 脚本：`scripts/memory-phase09b.mjs`（本地无头 Edge 1280×720 DPR1 + CDP `HeapProfiler.collectGarbage` + Heap Snapshot + `Renderer.info` + Three.js 场景遍历索引）。
- 证据：`docs/evidence/phase09b-resources.json`、`docs/evidence/phase09b-resources.log`。
- 实际运行：182.83 s，248 ticks，4 个完整往返周期，console/page errors = 0/0。
- 路线：预热 `gate → npc:artisan → camp → wetland-tide → gate` 后取 baseline；每轮 `gate → artisan → camp → wetland → frostveil gate → basin → ridge → archive-case → wind-stele → observatory → gate-return`；每轮收尾统一传送 `gate-return`（卸载霜垣）、等待 450 ms、强制 GC、采集 Renderer / 场景索引 / Heap 快照。

### 2.2 四轮对比（每次均为卸载霜垣并强制 GC 后）

| 采样点 | t(s) | Heap MB | Detached DOM | Renderer geo | Renderer tex | Renderer programs | Scene geo | Scene tex | 霜垣 scope live |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| baseline | 4.7 | 20.672 | 16 | 429 | 72 | 98 | 601 | 15 | 0 |
| cycle-1-unloaded | 47.7 | 20.317 | 16 | 432 | 73 | 128 | 602 | 16 | 0 |
| cycle-2-unloaded | 92.7 | 20.597 | 16 | 432 | 73 | 128 | 601 | 15 | 0 |
| cycle-3-unloaded | 137.6 | 19.592 | 16 | 446 | 74 | 130 | 602 | 16 | 0 |
| cycle-4-unloaded | 182.8 | 19.390 | 16 | 446 | 74 | 129 | 601 | 15 | 0 |

- Renderer 在霜垣内观测点：tick 9~179 `geometries 483–485 / textures 73–74`；**tick 189 起 498 / 75 并保持到 tick 239**；同时段 `scene` 计数始终为 655 geo / 316 mat / 16 tex / 3 points（未新增场景对象）。
- 说明：headless 环境下 `window` 事件监听计数为 0（无头页面 inert，不能用于对比有头 Phase 08 的 71 稳定值）；Detached DOM 16 与 Phase 08 一致且稳定。
- `cycle-3-unloaded` 收集时先传 `gate-return` 再采样，`frostveilRootChildren=0`、`frostveilScope.liveResources=0`，确认是卸载后数据。

### 2.3 轮次差集对象归因（相对 baseline 场景索引）

| 对象 | 出现轮次 | 签名 / UUID（本次运行） | 归属 |
| --- | --- | --- | --- |
| `SphereGeometry` v=143，attrs position/normal/uv | cycle-1、cycle-3；cycle-2/4 为 0 | uuid `ae444d13-af0d-4d77-83a9-7dbab9fc3a9c` | `enemySystem.ts:847` `projectileGeometry = new THREE.SphereGeometry(0.14, 12, 10)` 的共享投射物网格，仅在 `enemies` 组里有在飞投射物时进入场景遍历 |
| 128×128 贴图（type `1009`），`SpriteMaterial.map` | cycle-1、cycle-3；cycle-2/4 为 0 | uuid `49be6d03-37cd-403d-8f0c-2d8fffc2efad` | `enemySystem.ts:855` `projectileGlowTexture = createGlowTexture()`，投射物光晕共享贴图 |
| `MeshStandardMaterial`（owner `Mesh<enemies`） | cycle-1、cycle-3 | uuid 随运行变化 | 投射物共享材质（`projectileMaterial`） |
| `SpriteMaterial`（owner `Sprite`） | cycle-1 2 个、cycle-3 2–3 个 | 每次运行不同 | **每次发射投射物新建一个**，`removeProjectile()` 命中/落地/超时时 `material.dispose()`（`enemySystem.ts:1415-1420`） |

- 为什么 cycle-1/3 有、cycle-2/4 没有：采样瞬间恰好有湿地敌人投射物在飞（或飞行结束前的残留），并非每轮累积；cycle-2/4 场景计数回到 601 / 15，与 baseline 完全一致。
- 代码证据：`src/game/enemySystem.ts` 841–856（共享几何/材质/贴图）、1360–1390（每次 `spawnProjectile` 新建 `SpriteMaterial`）、1415–1420（`removeProjectile` 移除 mesh 并 dispose SpriteMaterial）、1422–1427（`resetAll` 清理全部投射物）。
- 结论：这组对象属于 **正常共享资源 + 瞬时动态对象**，不是霜垣资源泄漏，也不是重复创建未释放。

### 2.4 霜垣资源与缓存

| 指标 | baseline | cycle-1 | cycle-4 | 说明 |
| --- | ---: | ---: | ---: | --- |
| 霜垣 scope liveResources（卸载后） | 0 | 0 | 0 | 区域独占资源已释放 |
| 霜垣 scope 活动时 liveByKind | — | geometry 54 / material 19 / other 3 / texture 1（共 77） | 同左 | 每次进入计数一致（E2E 亦断言） |
| GLB 缓存 cachedBuffers | 6 | 8 | 8 | 新增 2 个霜垣 GLB（salt-spire / observatory-arch） |
| 缓存字节 | 2,146,092 | 2,296,572 | 2,296,572 | 缓存上限 16 项 / 25,165,824 B，远未触顶 |
| hits / misses / evictions | 6 / 6 / 0 | 16 / 8 / 0 | 56 / 8 / 0 | 缓存命中持续增长，evictions=0，属 ≤24 MiB 有界保留 |

- 由此可确定：GLB 解析结果（2 个霜垣 GLB、共 3 个 mesh primitive）被 `PinnedLruCache` 有界保留，用于再次进入秒开；`ResourceScope` 管理的 77 个区域资源在卸载后全部 live=0。

### 2.5 未完成部分（如实保留）

1. Renderer 计数在 **cycle-3 → cycle-4 之间出现一次 +14 geometries / +1 texture**（同时刻场景计数不变，仍为 655 geo / 16 tex；tick 189 在霜垣旧观星台画面），随后 cycle-4 持平在 446 / 74，没有继续增长。现有 Three.js 调试 API 只暴露场景对象索引，不暴露 WebGLRenderer 内部已上传对象表，**未能逐一命名这 14 个 geometry 与 1 个 texture**。可证事实：它们不是新增场景对象、不是霜垣 scope 泄漏（卸载后 live=0）、不是时间/黄昏驱动（补充黄昏探针在星岚 10:00→20:50→次日无变化）、跨轮无累积（446→446）。
2. 按当前证据分类：候选为「已存在于场景中的对象在特定视角首次被渲染上传到 GPU，渲染器保留其缓冲」或「有界缓存/渲染器内部资源」，但**不把未归因对象写成“正常”**。KI-41 保持“部分归因/观察项”，Phase 10 可在 Three.js 渲染器侧加对象级上传钩子继续追。
3. 未复现 Phase 08 报告中的特定 +8 geometry / +1 texture 集合：本轮场景差集最多为 1 个敌弹几何 + 1 贴图，且轮次间可回落；Phase 08 的 8 个对象没有可考的逐对象名单，本报告不推测其身份。

## 3. KI-44：首屏分段分析

### 3.1 数据来源

- 脚本：`scripts/boot-phase09b.mjs`（有头 Edge 1920×1080 DPR1，3 次独立冷启动，每次全新浏览器进程与 context，记录 Navigation/Resource Timing、boot stages、firstFrameMs）。
- 证据：`docs/evidence/phase09b-boot.json`、`docs/evidence/phase09b-boot.log`。
- 对比基线：Phase 07 `docs/evidence/phase07d-perf.json`；Phase 08 `docs/evidence/phase08d-perf.json`。注：Phase 07/08 的 bootProfile 来自单次有头 perf 进程，非严格冷启动，因此对比时同时看阶段构成与绝对差。

### 3.2 三次冷启动结果（ms）

| 运行 | entry | renderer-init | world:terrain | environment-pmrem | enemies-create | titleShown | firstFrame | firstRender（title→首帧） |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| run 1 | 245.6 | 351.4 | 363.3 | 195.2 | 133.4 | 1525.4 | 3498.3 | 1971.7 |
| run 2 | 192.7 | 492.9 | 253.8 | 165.5 | 154.5 | 1467.8 | 3379.7 | 1910.7 |
| run 3 | 162.2 | 402.7 | 283.0 | 194.3 | 133.4 | 1374.6 | 3327.8 | 1951.3 |
| 中位 | 192.7 | 402.7 | 283.0 | 194.3 | 133.4 | **1467.8** | **3379.7** | **1951.3** |

（run 2/3 的 entry 用中位表 atMsMedian 192.7 计；最终 run3 明细以 JSON 为准。）

### 3.3 与 Phase 07 / Phase 08 对比（ms）

| 阶段 | Phase 07-D | Phase 08-D | Phase 09-B（冷启动中位） | 09 vs 08 |
| --- | ---: | ---: | ---: | ---: |
| entry（JS 解析+模块启动） | 162.2 | 257.7 | 192.7 | −65.0 |
| renderer-init（WebGL2 context/渲染器） | 277.4 | 15.9 | 402.7 | **+386.8** |
| world:terrain | 197.5 | 304.0 | 283.0 | −21.0 |
| world:nature | 123.9 | 133.3 | 114.0 | −19.3 |
| environment-pmrem | 196.2 | 248.8 | 194.3 | −54.5 |
| enemies-create | 170.3 | 153.5 | 133.4 | −20.1 |
| title-shown（累计） | 1220.7 | 1210.4 | 1467.8 | +257.4 |
| shader-compile-ready → first-frame（首次渲染） | 1645.7 | 1974.6 | 1951.3 | −23.3 |
| firstFrameMs（累计） | 2867.7 | 3186.4 | 3379.7 | +193.3 |

- 资源下载（run 1）：`main-BpdOcbnp.js` 148,156 B / 37.4 ms；`three-vendor` 155,771 B / 44.7 ms；`gltf-loader` 13,356 B / 17.6 ms；CSS 9,077 B / 22.4 ms；DOMContentLoaded 1445.2 ms。Phase 08 主入口 139,973 B；Phase 09 增量 +8,183 B（+5.8%），对首屏贡献约 +1 ms 量级。
- 阶段归因：
  1. **title 之前**：world 构建（terrain 283 + nature 114 + structures 32 ≈ 420 ms）、PMREM 环境 194 ms、敌人 133 ms 等与 Phase 08 同量级或更小；唯一显著增量是 **renderer-init 402.7 ms**，为 3 次全新冷启动创建 WebGL2 上下文/初始化渲染器的真实成本；Phase 08 的 15.9 ms 来自复用了已预热图形进程的会话，不代表代码变快。
  2. **title 之后到首帧**：约 1.91–1.97 s，是同步首帧 `composer.render(dt)` 的着色器编译 + 纹理/几何上传 + 首帧绘制，三次冷启动稳定（波动 ±61 ms），与 Phase 08 的 1974.6 ms 相同、比 Phase 07 的 1645.7 ms 多约 307 ms（Phase 08 引入霜垣拱门/镜面等材质后形成的新基线）。代码中原有 `renderer.compileAsync` 尝试（Phase 06-A 注释）已被证明更慢，因此未重新启用。
- 单次 perf 运行（`scripts/perf-phase09d.mjs`）同机首帧 4088.4 ms / titleShown 1573.5 ms，说明单次非严格冷启动的波动可达 +700 ms；因此 KI-44 以 3 次冷启动中位为准，不选择性引用更低样本。

### 3.4 为什么未做“压低首帧”的代码改动

- 首帧成本是首次真实渲染必须完成的 shader 编译与 GPU 上传；题目约束要求不影响资源释放、GLB fallback、玩家出生、存档与核心画面，且不把同步卡顿转成不可见的长加载。评估后：
  - 延迟非关键资源：霜垣区域与 GLB 已经按需加载（首屏只预取 6 个常驻 GLB）；天气粒子/支线道具已在霜垣 scope 内，首次进入才加载，不影响首屏。
  - 缩小首帧可见范围或临时降画质：会改变标题页画面/阴影/Bloom，属于牺牲核心画面，不采用。
  - 分帧初始化：world/terrain 等已同步构建，拆帧会把阻塞移到 title 之后的可交互阶段，并增加状态复杂度，不采用。
  - 重新启用 `compileAsync`：历史实测更慢，不采用。
- 结论：KI-44 明确归因为「冷启动 WebGL 初始化 + 首次渲染 shader/上传」；相对 Phase 08 的 +193 ms 是冷启动条件下 renderer-init 的差异，不是 Phase 09 内容加载回退。保持 `firstFrame` 作为后续阶段的稳定基线，KI-44 保留为观察项。

## 4. 未解决项目

1. KI-41：tick 189 起一次 +14 geometry / +1 texture 的 Renderer 台阶未逐一命名，保留观察；KI-41 不关闭。
2. KI-44：首次渲染 ~1.95 s 的编译/上传成本仍在；未找到不牺牲画质/资源治理的低风险降法，保留观察。
3. 无头环境无法观测事件监听与真实低端 GPU 表现，仍受 Phase 09-A 的 KI-42/KI-43 限制。