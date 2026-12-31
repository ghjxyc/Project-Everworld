# PHASE_16_PERFORMANCE_REPORT — Phase 16 性能与资源生命周期实测（v1.9.0）

- 测试脚本：`scripts/phase16-perf.mjs`（**有头** Microsoft Edge，1600×900，本机 RTX 5060 Laptop GPU / ANGLE Direct3D11，真机桌面会话；`humanPlaytest: false`，自动化采样≠真人主观体验）
- 证据：`docs/evidence/phase16-perf.json`、`docs/evidence/phase16-perf-*.png`
- 结果：**10/10 checks PASS**，`consoleErrors = []`

## 1. 场景实测（有头 Edge，每场景取稳态采样）

| 场景 | FPS | 帧时均值 | P95 | P99 | 最大帧 | Draw Calls | 三角形 | 几何体 | 纹理 | JS 堆 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 标题页 `title` | 74.3 | 19.92 ms | 5.5 ms | 966.7 ms | 1000 ms | 357 | 325,198 | 599 | 75 | 41.1 MB |
| 星岚驿自由探索 `xinglan` | 209.8 | 4.76 ms | 8.4 ms | 8.7 ms | 13.4 ms | 718 | 568,960 | 599 | 76 | 48.9 MB |
| 高画质真实战斗 `combatHigh` | 194.2 | 5.72 ms | 12.5 ms | 16.8 ms | 29.2 ms | 703 | 724,990 | 600 | 77 | 50.6 MB |
| 低画质真实战斗 `combatLow` | 165.1 | 5.69 ms | 9.2 ms | 12.6 ms | 17.8 ms | 521 | 551,435 | 600 | 66 | 55.4 MB |
| 对话语音 `dialogueVoice` | 205.2 | 4.89 ms | 8.4 ms | 14.1 ms | 54.1 ms | 394 | 313,904 | 600 | 77 | 57.7 MB |
| Boss 战 `bossCombat`（蚀潮沼主） | 141.4 | 7.10 ms | 12.8 ms | 17.0 ms | 29.2 ms | 637 | 703,176 | 620 | 77 | 45.9 MB |
| Boss 死亡过场 `bossCinematic` | 183.6 | 5.46 ms | 11.4 ms | 16.7 ms | 20.8 ms | 635 | 702,968 | 620 | 77 | 57.4 MB |

说明：
- **标题页** P99/最大帧 ~1 s 是首屏着色器/资源预热的一次性长帧（`titleReadyMs 3406`，与 Phase 14/15 同性质；`frameMsP95 5.5 ms` 表明稳态流畅），不是 Phase 16 FX/语音造成（此时两者都未激活）。如实列出，不隐藏。
- `combatHigh` 期间真实挥砍命中 **24 次 burst / 19 环 / 14 斩击弧 / 5 次死亡 FX**，`droppedFx = 0`；`combatLow` 同期 **21 burst、0 环、0 弧**，`maxAliveParticles 18`（高画质 64），`maxHitStop 0.015`（高画质 0.03 / 上限 0.09）。
- 各场景 `fps` 均远高于 20 的脚本下限；`bossCombat` 最低（141.4），仍 >8× 阈值。`combatLow` 的 FPS（165.1）略低于 `combatHigh`（194.2），属单次有头采样的波动，本报告不作「低画质更快/更慢」的结论；可确定的是低画质裁剪严格生效：高画质 24 burst / 19 环 / 14 弧 / 粒子峰值 64 / hitStop 0.03 s，低画质 21 burst / 0 环 / 0 弧 / 粒子峰值 18 / hitStop 0.015 s，draw calls 703 → 521。
- `dialogueVoice`：manifest 131 条就绪，**1 条 MP3 被真实拉取**（`audioResources 2`，含 manifest；`mp3DurationsMs [18]` 为性能资源计时项，非音频时长），`voiceState = playing`，场景 FPS 205.2 说明单实例 `HTMLAudioElement` 播放不阻塞帧循环。

## 2. 资源池与生命周期（同一轮采样）

| 指标 | 实测 | 预算 |
| --- | --- | --- |
| 粒子峰值 `maxAliveParticles` | 高画质 64 / 低画质 18 | 池上限 **240** |
| 同时存活 FX `maxLiveFx` | 高 5 / 低 2 | 高 32 / 中 20 / 低 10 |
| 溢出丢弃 `droppedFx` | **0** | 允许但应尽量为 0 |
| 单次 Hit Stop 峰值 | 高 0.03 s / 低 0.015 s | ≤ 0.09 s |
| 战后池归零 `postCombat` | `aliveParticles 0 / aliveRings 0 / aliveSlashes 0 / pending 0 / liveFx 0 / droppedFxTotal 0` | 战斗结束 1.8 s 内归零 |
| 几何体（基线 599） | 自由探索 599 / 战斗 600（+1）/ Boss 战与过场 620（+21，Boss 场景实体与 FX 池）/ 战后 620 | ≤ 基线 + 160（实测 +21） |
| 纹理（基线 75） | 自由探索 76 / 战斗与 Boss 77（+2）/ 战后 77 | ≤ 基线 + 16（实测 +2） |
| JS 堆 | 场景峰值 57.7 MB，战后 42.7 MB（较峰值回落 15 MB，无单向增长） | 无持续增长 |
| GPU 帧时间 / 显存 `gpuFrameMs / vramMb` | **null**（浏览器未暴露 `EXT_disjoint_timer_query_webgl2` / WebGL 不提供显存占用） | 如实置空，不估算 |

## 3. 语音资源体积与加载

| 指标 | 数值 |
| --- | --- |
| 条目 | 131（6 speaker） |
| 总字节 | 4,936,608 B（4.71 MiB） |
| 总时长 | 822.8 s |
| 平均单条 | 37.7 kB / 6.3 s |
| 运行时加载 | 仅按当前台词单条 `HTMLAudioElement` 懒加载；manifest 一次性拉取（约 30 kB）；无外部网络请求 |
| 对构建产物体积影响 | `dist` 合计 13.51 MB（其中 `three-vendor 618.1 kB`、`main 566.8 kB`、`main.css 56.6 kB`）；语音占 `dist` 约 4.7 MB、不进入 JS bundle |

## 4. 与上一阶段基线的对照说明

- Phase 16 没有修改渲染分辨率、阴影、后处理、GLB 资产、地形或 LOD 设置；新增的只是对象池化的 `THREE.Points`（240 顶点）+ 10 个环/6 个弧网格 + 单个 `Audio` 元素 + DOM 字幕/滑杆。
- 因此同机对比 `xinglan` 自由探索：209.8 FPS / draw calls 718 / triangles 568,960，与 Phase 14 起沿用的同机基线同量级（无 Phase 16 造成的额外渲染负荷）；战斗场景 draw calls 703–718 与探索同档，`+0` 个每帧新建材质/几何。
- 跨机型（低端集显、Safari、移动端）**未测**（KI-43 延续），仅桌面 RTX 5060 环境实测。

## 5. 结论

Phase 16 的战斗表现与语音系统在实测机上满足全部性能预算：粒子池峰值 64/240、无 FX 溢出、战后池完全归零、几何/纹理增量远低于上限、无每帧对象创建、语音单条懒加载不阻塞帧循环、控制台零错误。无法获得的 GPU 帧时间/显存指标如实标 null。主观手感仍需真人试玩（KI-42）。
