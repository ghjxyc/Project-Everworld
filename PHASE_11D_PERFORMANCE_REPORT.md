# Phase 11-D 性能报告（v1.4.0）

> 验证等级：**D 浏览器运行确认（有头/无头 Edge 自动化采样）** + **C 自动化测试确认**；**非 E 真人体验**，**非真实低端硬件**，**非 Firefox/Safari/移动端**。
> 设备：Windows 11，Intel Core i9-13900HX，NVIDIA GeForce RTX 5060 Laptop 8GB，16GB RAM；浏览器 Microsoft Edge（Chromium 159 系），本地 `vite preview` 生产构建；分辨率 1920×1080，DPR 1。
> **GPU 帧时间与显存**：当前浏览器/驱动未暴露可用的 GPU timer/VRAM 查询，所有 `gpuFrameMs` / `vramMb` 保持 **`null`**，不以估算值代替。
> 证据：`docs/evidence/phase11d-perf.json`、`phase11d-soak.json`、`phase11d-ki46-before.json`、`phase11d-ki46.json`、16 张 `phase11d-perf-*.png`。

## 1. KI-46 湿地首入间歇停顿：根因定位与修复（已解决）

### 1.1 根因（实测证据）
- `scripts/ki46-phase11d.mjs` 在 3 个全新浏览器上下文（fresh context，标题→进入星岚→首次传送湿地）中采集帧间隔、`PerformanceObserver('longtask')`、`renderer.info` 与 GL program 缓存键。
- 修复前 `phase11d-ki46-before.json`（有头 1080p）：
  - run1 首次进入湿地 max **3641.5 ms**（含 2 条 LongTask：400 ms 与 3642 ms），programs **61→94**、geometries 358→427、textures 70→72；
  - run2 max **158.3 ms**，LongTask 160 ms，programs 64→94；
  - run3 max **166.6 ms**，LongTask 163 ms，programs 64→94；
  - 预热后二次进入（warm reentry）max 14.4–45.8 ms、无 LongTask、programs 不再增长。
- 通过程序缓存键比对与逐灯追踪确认：湿地哨兵/首领的 `PointLight` 挂在敌人 `hover` 根节点下，LOD 隐藏敌人根节点时灯随之不再计入活动灯；首次进湿地时活动 PointLight 数量在 **15↔16** 间变化。Three.js 的材质 shader 缓存键包含 `numPointLights`，灯数变化会使所有已渲染材质（Cloak/Leather/Metal/Linen/MossStone/WetlandReedGLB 等）同步重编译 **25–27 个 shader 程序**，形成 150 ms–3.6 s 的主线程长任务；此外标题页未预热时湿地新材质/纹理首次上传也会叠加冷缓存开销。

### 1.2 修复实现
- `src/game/enemySystem.ts`：将哨兵/首领点光从 LOD 隐藏的敌人根节点解耦，移入常驻 `enemy-lights` 子组；每帧 `syncEnemyLight()` 同步灯位置并在 LOD 隐藏、死亡、重生期间把 `intensity` 置 0。**灯对象始终 active，活动 PointLight 数量恒定，shader 不再重编译**；视觉上隐藏/死亡敌人不再照明，玩法与数值不变。
- `src/game/app.ts`：新增标题页空闲离屏预热 `scheduleScenePrewarm()`——在标题显示、主资源状态落定后延迟 700 ms，执行一次 64×36 离屏渲染（斜俯视湿地、临时解除隐藏、同步阴影视锥、目标类型/颜色空间克隆 `composer.renderTarget1`，完成后 dispose）；若玩家已离开标题页则标记 `skipped`，不阻塞操作、不改变画面。调试 API 增加 `getScenePrewarmState()`。

### 1.3 修复后（`phase11d-ki46.json`，3 次 fresh context）

| 指标 | 修复前（run1 / 2 / 3） | 修复后（run1 / 2 / 3） |
| --- | --- | --- |
| 首次进入最大帧 | 3641.5 / 158.3 / 166.6 ms | **137.3 / 20.8 / 16.8 ms** |
| LongTask 条数 | 2 / 1 / 1（3542 / 160 / 163 ms） | **0 / 0 / 0** |
| 首入期间 `renderer.info.programs` | 61→94 / 64→94 / 64→94（+25~30） | **53→53 / 53→53 / 53→53（+0）** |
| 首入 geometry / texture 增量 | +54~69 / +2~3 | **+1 / +1**（597/77） |
| 标题预热耗时 | 无 | 2772.1 ms（冷缓存）/ 163.2 ms / 161.7 ms |
| 预热后二次进入最大帧 | 29.2 / 45.8 / 14.4 ms | 13.7 / 14.1 / 17.5 ms |

**结论与残余**：湿地首入停顿的根因（敌方 LOD 隐藏导致活动 PointLight 数量变化 → Three.js 全材质 shader 重编译级联）已由自动化浏览器证据证实并修复，shader 重编译级联与 LongTask 已消除。残余仅冷缓存 run1 的单帧 **137.3 ms**（约 t=487.7 ms 一次 geometry+texture 首次上传，无 LongTask；run2/3 为 20.8/16.8 ms），属一次性 GPU 上传；离屏预热冷启动耗时约 2.77 s 运行于标题页空闲期，不阻塞标题可交互。以上为 D 级自动化证据，未经真人步行复核（KI-42 仍开放）。

## 2. KI-44 首屏时间（统一口径）

`scripts/perf-phase11d.mjs`（有头 Edge 1080p、本地 preview、单一冷启动会话）测得：

| 阶段 | 时间 |
| --- | --- |
| Navigation responseEnd | 14.1 ms |
| DOMContentLoaded / loadEventEnd | 1360.1 / 1361.4 ms |
| JS 主包下载 `main-w8jsorDf.js` | 48.1 ms / 166,393 B |
| `three-vendor-Cl66O5D3.js` | 50.9 ms / 155,777 B |
| `gltf-loader-DDq2jOy-.js` | 54.3 ms / 13,357 B |
| `apiReadyMs` | 1423 ms |
| `titleReadyMs`（含 `title-shown` 1389.4 ms） | **1428 ms** |
| 首次有效渲染 `firstFrameMs`（`bootProfile`） | **3382.6 ms**（其中 `shader-compile-start 1390.9 → first-frame 3382.6`，首次着色器编译/首帧 1991.7 ms） |
| 点击开始到进入可玩 `wallTimeToPlayingMs` | 7375 ms |

分段：entry 190.6、renderer-init 365.9、world:terrain 287.7、world:nature 124.7、world:structures 29.8、environment-pmrem 194.5、enemies-create 131.4、npcs-create 13.9、save-load 29.9 ms。
**口径说明**：Phase 10 的 1749.9 / 4246.2 ms 来自 `boot-phase10d.mjs` 3 次独立冷启动中位数；本次为 `perf-phase11d.mjs` 单会话值（titleReady 1428 ms、firstFrame 3382.6 ms），两者脚本/缓存/会话条件不同，**不宣称首屏已优化或直接对比提速**。本次未新增代码级首屏拆分；标题空闲离屏预热发生在标题可交互之后，不延迟 titleReady，但会占用约 0.16–2.77 s 空闲 GPU/CPU 并提前编译湿地程序。KI-44 继续保持观察，若后续要压缩首屏，优先方向仍是 shader 编译异步化/首帧内容分级（需评估进入游戏后卡顿风险）。

## 3. 场景性能采样（16 场景，每场景 5–7 s 有头 1080p）

| 场景 | 平均 FPS | p50 | p95 | p99 | 最大帧 | >16.67 ms 帧 | >50 ms | Draw Calls | Triangles | Heap (MB) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 星岚驿 high | 238.3 | 4.2 | 4.4 | 6.7 | 8.4 | 0 | 0 | 183 | 283,638 | 37.3 |
| 星岚 NPC 活跃 high | 179.2 | 4.2 | 12.1 | 12.9 | 17.2 | 2 | 0 | 677 | 560,598 | 44.35 |
| 见闻录界面 high | 232.0 | 4.2 | 4.3 | 8.4 | 8.7 | 0 | 0 | 676 | 560,596 | 57.24 |
| 湿地探索首次 high | 182.3 | 4.2 | 12.5 | 16.6 | 20.7 | 6 | 0 | 706 | 723,018 | 58.51 |
| 湿地战斗 high | 199.3 | 4.2 | 8.2 | 8.4 | 8.5 | 0 | 0 | 579 | 704,578 | 51.61 |
| 湿地探索预热后 high | 200.2 | 4.2 | 8.4 | 13.6 | 16.7 | 2 | 0 | 664 | 713,250 | 61.44 |
| 湿地夜间生态 high | 222.0 | 4.2 | 8.3 | 8.4 | 12.6 | 0 | 0 | 667 | 713,698 | 56.6 |
| 湿地夜间生态 low | 223.4 | 4.2 | 8.3 | 12.4 | 16.7 | 1 | 0 | 579 | 563,855 | 61.77 |
| 霜垣盆地 high | 236.8 | 4.2 | 4.4 | 6.8 | 8.8 | 0 | 0 | 128 | 231,776 | 49.26 |
| 霜垣盆地 standard | 238.2 | 4.2 | 4.3 | 4.8 | 8.4 | 0 | 0 | 128 | 223,631 | 39.04 |
| 霜垣盆地 low | 238.5 | 4.2 | 4.3 | 5.2 | 8.4 | 0 | 0 | 77 | 154,986 | 62.65 |
| 听风脊 cold-wind high | 238.2 | 4.2 | 4.3 | 6.2 | 25.1 | 2 | 0 | 103 | 231,492 | 47.22 |
| 盆地 salt-dust high | 236.8 | 4.2 | 6.5 | 7.2 | 8.0 | 0 | 0 | 154 | 240,200 | 35.13 |
| 盆地 calm high | 235.7 | 4.2 | 6.2 | 7.2 | 8.4 | 0 | 0 | 138 | 237,352 | 39.99 |
| 观星台 high | 239.0 | 4.2 | 4.3 | 4.7 | 8.4 | 0 | 0 | 110 | 228,902 | 35.47 |
| 旧匣/手记案 high | 232.6 | 4.2 | 6.7 | 7.8 | 11.9 | 0 | 0 | 140 | 232,856 | 39.83 |

- 16 场景 `consoleErrors=[]`、`pageErrors=[]`；全部场景平均 FPS ≥179，p95 ≤12.5 ms，>50 ms 帧 0，最大单帧 25.1 ms（听风脊 1 帧抖动）。
- 画质切换 4 次（low→high→standard→high）：同步耗时 4.7 / 2.6 / 5.7 / 5.8 ms，切换后采样最大帧 7.5 / 9.4 / 8.5 / 8.3 ms，**0 帧 >100 ms**。
- 区域加载：basin 冷加载 583.5 ms → 热 95.5 ms → 缓存 67.8 ms；2 轮往返 wallMs 2700 / 2674 ms，霜垣卸载后 `scopeLive=0`、`renderer` 449 geo / 74 tex / 49 programs 稳定；资源缓存 8 项 / 2,296,572 B，hits 10 / misses 8 / prefetches 6 / evictions 0。
- 低画质不是单纯降分辨率：霜垣盆地 low 相比 high，Draw Calls 128→77、Triangles 231,776→154,986、textures 75→64（植被 100%→65%、远景 460→320、阴影更新关闭、Bloom/雾调整）；数值为软件画质档，**不代表真实低端硬件表现**。

## 4. 300 秒长跑与区域往返（KI-41 复核）

`scripts/soak-phase11d.mjs`（有头 1080p，修复后最终代码）：`elapsedMs=313,823`、`completedRounds=190`、采样 41 次、无错误。

| 指标 | 结果 |
| --- | --- |
| 帧数 / 平均 FPS | 60,181 帧 / **191.8 FPS** |
| p50 / p95 / p99 | 4.2 / 9.8 / 15.9 ms |
| 最大帧 | **404.2 ms**（全程 2 帧 >100 ms、43 帧 >50 ms、472 帧 >16.67 ms，占 0.78%） |
| Heap（强制 GC 后） | 30.37 → **31.99 MB**（+1.62 MB；全程 30.22–32.51 MB，无单调增长） |
| Renderer | baseline geo 358 / tex 70 / programs 44 → final geo **416** / tex **72** / programs **48**（+58 geo / +2 tex / +4 programs；范围 geo 414–416、tex 恒 72，约前两轮后平台期） |
| 场景 live 对象 | 603 geo / 299 materials / 661 meshes / 1061 objects，baseline 与 final 完全一致（差集 0） |
| 霜垣 scope | 访问中最多 77 项；每轮卸载后 `liveResources` min=max=**0** |
| DOM nodes | 341 → 335（非 detached 指标） |
| 错误 | `errors=[]` |

**KI-41 结论**：修复后长跑仍表现为首两轮一次性预热/上传台阶（+58 geo / +2 tex / +4 programs），之后 190 轮区域往返与 ~5 分钟持续运行不增长；场景静止差集 0，霜垣资源每次卸载归零，Heap +1.62 MB 属会话波动范围。**不宣称零泄漏**；剩余 58 几何/2 贴图/4 程序未逐一命名（与 Phase 10 残余 +16/+2 同属一次性对象，因标题预热与灯组调整路径改变，计数台阶变大但仍有界且平台期稳定）。2 帧 >100 ms（最大 404.2 ms）在 313.8 s 中偶发，无错误且不影响平均帧率（191.8 FPS）；可能为 GC/系统调度/场景切换，未进一步归因，保留观察。

## 5. 新增界面对性能的影响
- 见闻录界面（打开覆盖层采样）：232 FPS、p50 4.2 ms、p99 8.4 ms、最大 8.7 ms、0 帧 >16.67 ms；绘制 676 calls / 560,596 tris，与星岚 NPC 场景同体量，覆盖层本身无明显额外渲染压力；无新增 WebGL 纹理/几何常驻（24 条记录为 DOM 文本 + 内联样式）。
- 新手提示卡为 DOM 浮层；跨区委托为见闻录页签内卡片；标题画质建议行为 DOM；均未新增每帧渲染开销。

## 6. 结论与边界
- 阶段目标性能项：KI-46 已定位并修复；KI-44 建立同口径数据（未宣称提速）；KI-41 完成 300 s 复核；新增系统未见性能回归（16 场景 + 切换 + 往返 + 长跑）。
- 边界：仅单台高端 Windows 设备 + Edge 有头/无头自动化；GPU 帧时间/显存不可得（`null`）；真实低端硬件、Chrome/Firefox/Safari、移动端、真人观感均未验证。