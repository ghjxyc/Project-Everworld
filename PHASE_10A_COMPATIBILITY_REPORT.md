# Phase 10-A 浏览器与设备兼容性报告

- 日期：2026-12-30
- 方法：本机实际安装探测 + 有头 Edge 运行检查（`scripts/experience-phase10a.mjs`）+ 源码静态 API 扫描；**未使用模拟设备，也未把静态分析冒充真实跨浏览器测试**。

## 1. 实际测试矩阵

| 浏览器/设备 | 安装/可用 | 是否实际运行 | 结果与边界 |
| --- | --- | --- | --- |
| Microsoft Edge 159.0.0.0（Windows，Chromium） | 已安装 | 是（有头 1600×900，DPR 1）；历史另有 1920×1080 无头 E2E/性能 | WebGL2 可用；本次自动走查 18/19，无 console/page error；不支持结论外推到其他浏览器 |
| Google Chrome | 未安装（本机常见路径均不存在） | 否 | **未验证**；仅与 Edge 同属 Chromium，但不能据此声明通过 |
| Mozilla Firefox | 未安装 | 否 | **未验证** |
| Safari | Windows 无此浏览器 | 否 | **未验证** |
| 移动端（iOS/Android） | 无设备 | 否 | **未验证**；当前输入模型为键鼠 + Pointer Lock，移动端触控未实现 |
| 真实低端设备/核显 | 无设备 | 否 | **未验证**；`low` 画质档只是 RTX 5060 Laptop 上的降载配置，不等于低端硬件验证 |

实测硬件/环境：Windows x64，32 逻辑线程，16 GB 内存，NVIDIA GeForce RTX 5060 Laptop Laptop GPU（ANGLE D3D11，WebGL 2.0 OpenGL ES 3.0 Chromium，max texture 16384）；1600×900 视口，`devicePixelRatio` ≈ 1，语言 zh-CN。

## 2. 运行时 API 探测（Edge）

| 能力 | 结果 | 用途/说明 |
| --- | --- | --- |
| `canvas.getContext('webgl2')` | true | 渲染入口；`src/core/environment.ts` 获取 WebGL2 上下文 |
| Pointer Lock | true | 第三人称鼠标视角；输入层 `src/game/input.ts`、`src/game/app.ts` |
| localStorage | true | 画质偏好与存档相关（`qualityProfiles.ts`、`storage.ts`） |
| IndexedDB | true | 存档持久化相关（`storage.ts`） |
| AudioContext | true | 程序化环境音/音效（`audio.ts`） |
| 标题画质选项 | 3 个 | high / standard / low |

## 3. 静态源码兼容性扫描（只说明代码使用/防护的存在，不代表已在目标浏览器运行）

| 检查项 | 命中文件 | 结论 |
| --- | --- | --- |
| WebGL2 上下文获取 | `src/core/environment.ts` | 单一渲染入口；存在 WebGL2 提示/降级错误路径（`environment.ts`、`perf.ts`、`app.ts`） |
| Pointer Lock | `src/game/app.ts`、`src/game/input.ts` | 依赖 Pointer Lock/鼠标事件的 PC 输入；不保证移动端触摸可玩 |
| 存储 | `src/game/qualityProfiles.ts`、`src/game/storage.ts` | localStorage/IndexedDB，带读取失败容错路径（历史单测覆盖） |
| 音频 | `src/game/audio.ts` | 现代 AudioContext；无旧前缀分支命中 |
| 可见性/窗口变化 | `src/game/app.ts`、`src/graybox/main.ts` | 有 `visibilitychange`/`resize` 处理 |
| 指针事件 | `src/game/input.ts`、`src/graybox/main.ts` | PointerEvent 监听 |
| 现代 CSS | `src/style.css` | 含 `backdrop-filter`/`color-mix()` 等；旧 Safari/Firefox 版本可能降级，需真实测试确认 |

## 4. 已知风险与待验证项（需后续真机/人工）

1. Safari：WebGL2 实现与 `backdrop-filter`/`color-mix()` 表现未验证；iOS Safari 无 Pointer Lock 鼠标模式且无触控适配。
2. Firefox：WebGL2/ANGLE 路径、着色器编译耗时与 `OffscreenCanvas`/`compileAsync`（如使用）未实测。
3. Chrome：与 Edge 同内核但未在本机实际启动，版本差异未验证。
4. 低端核显/集显：仅有 RTX 5060 Laptop 上的 low 档降载数据，不构成低端设备证明。
5. 移动端：无响应式触控操作层，不在当前 PC 优先支持范围。

**结论**：当前可以确认的只有 **Windows + Edge 159 + RTX 5060 Laptop** 的可运行性与本次自动走查结果；其余组合均保持"未验证"，KI-43 不关闭。