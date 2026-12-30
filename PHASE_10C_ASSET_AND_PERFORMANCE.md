# Phase 10-C 资产来源与性能记录

- 日期：2026-12-30
- 结论摘要：本阶段**未引入任何外部模型、图片贴图或音频资产**；全部新增表现由现有原创 GLB/程序化几何与着色器、WebAudio 既有节点参数完成，来源可审计。

## 1. 新增/变更资产来源

| 资产 | 类型 | 来源 | 资源归属 | 释放策略 |
|---|---|---|---|---|
| 湿地芦苇风摆 | 顶点着色器修改（`onBeforeCompile`） | 项目自研 `src/game/nature.ts`，复用既有 `windUniform` | 既有芦苇材质/GLB 材质 | 随既有材质与 GLB 生命周期 |
| 湿地萤火 `wetland-fireflies` | 程序化 Points（64 顶点，无贴图） | 项目自研确定性种子 `createRng(77311)` | `NatureSystem` 常驻场景 | 仅在小场景常驻，1 个 geometry + 1 个 material，无每帧分配 |
| 湿地涟漪 `wetland-ripple` ×4 | 程序化 `RingGeometry`（20 段）+ 共享 MeshBasicMaterial | 项目自研 | 4 个 Mesh 共享 1 geometry + 1 material | 常驻，无每帧分配 |
| 霜垣风向/阵风 | 纯数学函数 + 既有 Points 顶点更新 | 项目自研 `frostveil.ts` | 既有 `frostveil-region` ResourceScope | 区域卸载 `scope.dispose()` 原样回收 |
| 生境/天气音频偏置 | 既有 Gain/Filter 参数 | 项目自研 `audio.ts` | 既有 WebAudio 节点 | 随 `audio.dispose()` |
| NPC 手势/招呼 | 现有程序化骨骼与 GLB 动作状态机 | 项目自研 `npcSystem.ts` | 既有 NPC 对象 | 无新增资源 |
| NPC 闲谈 Toast | UI 文本 | 项目自研 `app.ts` | 既有 Toast DOM | 由 Toast 调度器清理 |

未新增 GLB / glTF / PNG / JPG / 音频文件；既有 8 个原创 GLB 未改动。

## 2. 性能影响评估

- **Draw Calls**：星岚与霜垣无新增；湿地在显示生态时最多 +5（1 Points + 4 涟漪），low 档最多 +3，离开湿地 0。注：本阶段未做 1080p 专项 draw call 计数，10-D 统一性能报告将实测并记录。
- **三角面**：萤火为点图元（无三角面）；涟漪 4×20 段环形，低量级；芦苇风摆仅修改顶点位置，不增加三角面。
- **CPU**：仅玩家在湿地范围附近时每帧更新 64 个萤火坐标与最多 4 个涟漪缩放；霜垣仍按既有 150/90 循环，低画质通过 `setDrawRange` 减渲染，未改循环结构。
- **内存**：新增约 64×6 float 级别缓冲区与 1 个 RingGeometry，无纹理；无每帧对象创建（仅 `attribute.needsUpdate`）。
- **资源释放**：湿地生态为 `NatureSystem` 常驻对象（生命周期同主场景），不随区域反复创建；霜垣粒子仍归区域 ResourceScope，退出霜垣 `liveResources=0` 的 Phase 08/09 回归契约未被修改（本阶段未触碰 scope 归属逻辑）。

## 3. 有头自动观察数据（非正式性能报告）

环境：Windows 本机 Edge，有头，1280×720，DPR 1，high 档（low 项单独切换），RTX 5060 Laptop；GPU 帧时间 = `null`，GPU 显存 = `null`。

| 场景 | 帧数 | 平均 FPS | p95 帧间隔 | 最大帧间隔 |
|---|---|---|---|---|
| 星岚驿（含 NPC 闲谈） | 286 | 190.15 | 8.4 ms | 11.7 ms |
| 湿地夜间（萤火+涟漪） | 300 | 199.64 | 8.4 ms | 10.2 ms |
| 听风脊 cold-wind | 356 | 237.24 | 5.8 ms | 8.9 ms |

- 数据文件：`docs/evidence/phase10c-liveliness.json`
- 说明：高刷开发机自动采样，仅用于确认无异常帧；**不与 10-B 的 1920×1080 数据直接比较**，不宣称低端设备性能。正式 1920×1080 性能报告在 10-D 产出。