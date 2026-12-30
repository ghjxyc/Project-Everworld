# Phase 11-B 设备画像与分级（Device Profile）

> 实现文件：`src/game/deviceProfile.ts`；测试：`tests/phase11.test.ts`（设备画像 5 条）；真实采样：`docs/evidence/phase11-e2e.json` 的 `device`。

## 1. 目标

- 用**可获取的**浏览器信号给出 `high / standard / low` 设备分级与推荐画质。
- 信息缺失或不可靠时使用安全默认值，**绝不编造 GPU 型号、显存或内存**。
- 推荐只作为建议展示，**不覆盖玩家已手动选择的画质**。
- 不因低端/移动而削减核心玩法；低画质仍保留地标轮廓和玩法信息。

## 2. 采集的信号（`DeviceSignals`）

| 字段 | 来源 | 缺失/非法时 |
| --- | --- | --- |
| `webgl2` | canvas.getContext('webgl2') 是否成功 | false（并走现有启动兜底） |
| `renderer` | `gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)`（`WEBGL_debug_renderer_info`） | `null` |
| `vendor` | `UNMASKED_VENDOR_WEBGL` | `null` |
| `dpr` | `window.devicePixelRatio` | 归一化到合理正数，否则默认 1 |
| `viewportWidth / viewportHeight` | `window.innerWidth/innerHeight` | 非正数则 null/默认值 |
| `deviceMemoryGb` | `navigator.deviceMemory` | `null` |
| `hardwareConcurrency` | `navigator.hardwareConcurrency` | `null` |
| `pointerCoarse` | `matchMedia('(pointer: coarse)')` | false |
| `reducedMotion` | `matchMedia('(prefers-reduced-motion: reduce)')` | false |

`normalizeDeviceSignals(partial)` 只清洗输入：不把未知值推断为某个 GPU、显存或内存。

## 3. 不可获取字段（`unavailable`）

| 字段 | 本机实测 | 说明 |
| --- | --- | --- |
| `gpuModel` | false（可获取，Edge+RTX 返回完整字符串） | 其他浏览器可能为 true |
| `vram` | **true（永远不可获取）** | WebGL 无标准显存查询 API；不填猜测值，性能报告中 VRAM 记 `null` |
| `deviceMemory` | false（本机 Edge 返回 16） | 不支持该 API 的浏览器为 true |

## 4. 分级规则（`assessDeviceProfile`）

输入为归一化信号；输出 `{ tier, recommended, confidence, reasons, signals, unavailable, recommendationText, generatedAt }`。`tier` 与 `recommended` 当前取同一档，`reasons` 给出人类可读依据。

1. **low（低性能）**：命中任一强低端信号：
   - 软件渲染器（`SwiftShader` / `llvmpipe` / `softpipe` / `software` / `basic render` / `microsoft basic` / `mesa offscreen`）；
   - WebGL2 不可用（`webgl2 === false`）；
   - 粗指针（触屏/笔）或视口最小边 ≤ 540；
   - `deviceMemoryGb ≤ 4`；
   - `hardwareConcurrency ≤ 2`。
2. **high（高性能）**：
   - `webgl2 === true` 且渲染器匹配强 GPU（`RTX/GTX/Quadro/GeForce/Radeon RX/Radeon Pro/Arc A/Arc B` 或 `Apple M1+ / Apple GPU`）；
   - 非软件渲染、非粗指针、非小视口、非 `deviceMemoryGb ≤ 4`、非 `hardwareConcurrency ≤ 4`、且不被识别为弱 GPU。
3. **standard（标准，安全默认）**：
   - 弱 GPU（Intel HD/UHD/Iris、UHD/HD Graphics、Radeon Graphics、Mali、Adreno、PowerVR、VideoCore）；
   - `hardwareConcurrency ≤ 4`（但不满足 low 的 ≤2 强低端条件）；
   - 强 GPU 但被其他约束（低内存/低线程）拦住；
   - 渲染器未知/未暴露/未在已知型号库；
   - **所有信号缺失或 webgl2 为 null 时默认 standard**，不会仅因字段缺失而判 low。

置信度：`webgl2 === false`、软件渲染、明确强 GPU 为 `high`；触屏/小屏/低内存低线程为 `medium`；信息缺失/未知渲染器为 `low`/`medium`。规则为纯函数，单元测试覆盖高/中/低/垃圾输入/未知默认/不覆盖偏好。

## 5. 本机真实采样（Edge，自动化）

```json
{
  "tier": "high",
  "recommended": "high",
  "confidence": "high",
  "reasons": [
    "检测到高性能 GPU（ANGLE (NVIDIA, NVIDIA GeForce RTX 5060 Laptop GPU (0x00002D19) D）",
    "32 线程 · 内存 16GB"
  ],
  "signals": {
    "webgl2": true,
    "renderer": "ANGLE (NVIDIA, NVIDIA GeForce RTX 5060 Laptop GPU (0x00002D19) Direct3D11 vs_5_0 ps_5_0, D3D11)",
    "vendor": "Google Inc. (NVIDIA)",
    "dpr": 1,
    "viewportWidth": 1280,
    "viewportHeight": 720,
    "deviceMemoryGb": 16,
    "hardwareConcurrency": 32,
    "pointerCoarse": false,
    "reducedMotion": false
  },
  "unavailable": { "gpuModel": false, "vram": true, "deviceMemory": false },
  "activeProfile": "high",
  "savedPreference": null
}
```

> 注意：这是 dev 机的自动化采样，不代表低端设备或移动设备通过。低/中档的真实硬件仍为 `NOT_TESTED`。

## 6. 调试接口

`window.__EVERWORLD__.getDeviceProfile()` 返回：`tier/recommended/confidence/reasons/signals/unavailable/recommendationText`，并附 `activeProfile`（当前实际档位）与 `savedPreference`（localStorage 手动保存值或 null）。用于后续在 Chrome/Firefox/真机现场收集信号，不伪造结果。