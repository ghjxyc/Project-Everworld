# Phase 10 浏览器与设备兼容性报告（v1.3.0）

- 日期：2026-12-30（Asia/Shanghai）
- 方法：本机实际安装探测 + Windows + Edge 159 有头/无头自动化（10-A 有头走查、10-C 有头生命感观察、10-D 有头 1080p 性能/冷启动、无头回归与 318.52 s 资源长跑）+ 源码静态 API 扫描。
- **未使用模拟设备，也未把静态分析或单一浏览器结果表述为全平台兼容。**

## 1. 实际测试矩阵

| 浏览器/设备 | 安装/可用 | 实际运行 | 结果与边界 |
| --- | --- | --- | --- |
| Microsoft Edge 159.0.0.0（Windows，Chromium） | 已安装 | **是**（有头 1600×900 / 1280×720 / 1920×1080 DPR1；无头 1280×720 E2E 与长跑） | WebGL2 可用；10-A 自动走查 18/19（KI-45 已修复）、10-C 生命感 10/10、10-D 性能 15 阶段与 318.52 s 资源长跑通过、整合 7/7、历史回归全部通过、console/page error 0；**仅此组合有实测结论** |
| Google Chrome | 未安装（常见路径与 App Paths 均未找到） | 否 | **未验证**；与 Edge 同内核不能据此声明通过 |
| Mozilla Firefox | 未安装 | 否 | **未验证** |
| Safari | Windows 无此浏览器 | 否 | **未验证**；macOS/iOS 的 WebGL2、CSS `backdrop-filter`/`color-mix()` 表现未知 |
| 移动端（iOS/Android） | 无设备 | 否 | **未验证**；当前为 PC 键鼠 + Pointer Lock，无触控操作层，不在当前 PC 优先支持范围 |
| 真实低端设备/核显 | 无设备 | 否 | **未验证**；`low` 档只是 RTX 5060 Laptop 上的降载配置（像素比 0.7、far 320、无阴影 pass、无 Bloom、植被 0.65、霜垣/湿地粒子降采样），**不是低端硬件验证** |

实测硬件/环境：Windows x64，32 逻辑线程，16 GB 内存，NVIDIA GeForce RTX 5060 Laptop（ANGLE D3D11，WebGL 2.0 OpenGL ES 3.0 Chromium，max texture 16384）；有头视口 1920×1080 / 1600×900 / 1280×720，DPR 1，zh-CN。GPU 帧时间与显存：`null`。

## 2. 运行时 API 探测（Edge 159 实测，10-A）

| 能力 | 结果 | 用途/说明 |
| --- | --- | --- |
| `canvas.getContext('webgl2')` | true | 渲染入口 `src/core/environment.ts`；存在 WebGL2 提示/降级错误路径 |
| Pointer Lock | true | 第三人称越肩鼠标视角（`input.ts`/`app.ts`） |
| localStorage | true | 画质偏好与存档辅助（`qualityProfiles.ts`/`storage.ts`） |
| IndexedDB | true | 存档持久化（`storage.ts`） |
| AudioContext | true | 程序化环境音/音效（`audio.ts`，10-C 新增生境/天气偏置仍使用既有节点） |
| 标题画质档位数 | 3 | high / standard / low |

## 3. 静态源码兼容性扫描（只说明代码路径存在，不代表已在目标浏览器运行）

| 检查项 | 命中位置 | 结论 |
| --- | --- | --- |
| WebGL2 获取与降级 | `src/core/environment.ts`、`perf.ts`、`app.ts` | 单一入口，带错误提示路径；其他内核实际实现未测 |
| Pointer Lock / 鼠标 | `src/game/app.ts`、`input.ts` | 依赖 PC 键鼠；Safari/iOS/移动端无触控适配 |
| 存储容错 | `src/game/storage.ts`、`qualityProfiles.ts`、`save.ts` | localStorage/IndexedDB 读取失败回退由单测与 Phase 06 回归覆盖 |
| 音频 | `src/game/audio.ts` | 现代 AudioContext；10-C 仅调整既有节点参数，无新增音频资源/格式 |
| 生命周期 | `src/game/app.ts`、`graybox/main.ts` | 有 `visibilitychange`/`resize` 处理；页面切换 Toast 清理在 10-D 整合中实测 |
| 现代 CSS | `src/style.css` | `backdrop-filter`、`color-mix()` 等，旧版 Firefox/Safari 可能降级，需真机确认 |
| 资源加载 | `src/game/assetPipeline.ts`、`assetFallback` 路径 | GLB 失败自动程序化 fallback，10-D 重跑 `browser-phase08c-fallback.mjs` 通过 |

## 4. Phase 10 新功能相关兼容性观察

- **Toast 调度**：纯 DOM/定时器，无新 API；区域切换清理、手动存档抢占经无头 E2E 与整合检查。
- **湿地生态**：`Points` + 共享 `RingGeometry` + 芦苇顶点风摆（`onBeforeCompile` 注入 shader 片段，WebGL2/GLSL ES 3.0 语法；在 Edge ANGLE D3D11 实测通过）。其他 ANGLE/Metal/OpenGL 后端未测。
- **霜垣风/盐尘**：`BufferGeometry.setDrawRange` 降采样 + 既有 Points 材质；无新 API。
- **天气视觉倍率与 UI**：纯 JS/CSS 参数；无新 API。
- **10-D 资源脚本**：依赖 Chromium CDP `Memory.getDOMCounters`，仅用于自动化证据，不进入游戏运行时。

## 5. 风险与未关闭项（KI-43 保持开放）

1. Chrome 未实机启动（同内核但版本与 GPU 路径未验证）。
2. Firefox：WebGL2 实现、shader 编译（芦苇风摆 `onBeforeCompile`）与 `backdrop-filter`/`color-mix()` 未测。
3. Safari/macOS/iOS：WebGL2、Pointer Lock（iOS 无桌面鼠标模式）、CSS 表现未测；移动端无触控操作层。
4. 真实低端核显/集显：只有 RTX 5060 Laptop 上的 `low` 档降载数据（1080p 下霜垣盆地 low 77 calls / 154,986 tris / 8.2 ms p99），不能外推到低端硬件。
5. GPU 帧时间/显存 `null`。

**结论**：v1.3.0 可确认的兼容范围为 **Windows + Edge 159（Chromium）+ RTX 5060 Laptop**；其余浏览器/设备/低端硬件均标注“未验证”，KI-43 不关闭，不得将本报告表述为全平台兼容。