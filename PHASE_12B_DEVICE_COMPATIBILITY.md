# Phase 12-B — 设备画像与设备适配复核

## 1. Phase 11 设备画像现状

`src/game/deviceProfile.ts` 在启动时采集信号：
- `webgl2`、GPU renderer 字符串、设备像素比、viewport、粗指针（coarse pointer）、`prefers-reduced-motion`；
- 可选 `deviceMemory` / 硬件并发；
- 不可得项标记 `unavailable`；在本机与 Chromium 系中 `vram` 始终不可得（`null`），Firefox 中 `deviceMemory` 也不可得。
- 输出 tier（high/standard/low）与推荐画质 `recommended`，并区分 `savedPreference`（玩家手动画质选择，独立 localStorage）与 `activeProfile`。首次无偏好时采用推荐；手动画质不会被后续推荐覆盖（`phase11-e2e` 5 项质量检查 + Phase 12 回归 28/28 验证）。

## 2. Phase 12 补测观察

| 环境 | 设备画像 tier / recommended | activeProfile | 说明 |
| --- | --- | --- | --- |
| Edge 159 无头 1280×720 | high / high | high | 本机 RTX 5060 Laptop；WebGL2 可用 |
| Chrome for Testing 161 无头 1280×720 | high / high | high | WebGL2 可用 |
| Firefox 162 Playwright 无头 1280×720 | high / high | high | WebGL2 可用；`deviceMemory` unavailable |
| Mobile 视口模拟 390×844 触屏 | **low / low** | low | 粗指针+小视口触发 low；页面可加载、GLB/存档/UI 可运行 |
| 真实低端硬件 | NOT_TESTED | — | 无设备，不宣称 PASS |
| Safari / iOS / Android 真机 | NOT_TESTED | — | 无环境 |

## 3. 三档画质实际参数（`qualityProfiles.ts`）

| 参数 | High | Standard | Low |
| --- | --- | --- | --- |
| pixelRatioScale / maxPixelRatio | 1 / 1.75 | 0.85 / 1.5 | 0.7 / 1.0 |
| cameraFar | 460 | 400 | 320 |
| shadows | 开 | 开 | **关** |
| bloom | 开 | 开 | **关** |
| vegetationScale | 1 | 0.85 | 0.65 |
| lodBias | 1 | 1.15 | 1.35 |

低端/低档额外降采样项（Phase 10 已有）：霜垣盐尘/寒流粒子低档约 68/41（高档 150/90）；湿地生态（萤火/涟漪/芦苇）按档缩放。Low 不是“空场景”：仍保留角色、地形、三区域、任务/NPC/战斗/采集/制作/存档，视觉辨识度保留。

## 4. 结论与 KI-43

- 设备画像与推荐在 Edge/Chrome/Firefox/移动模拟上工作正常；手动偏好保护有自动化回归。
- 低档 `low` 在移动视口中被采用且页面、GLB、UI、存档跑通，但**不是低端硬件实测**，也未验证真实触屏可玩性。
- 结论：KI-43 **保持开放**（Chrome/Firefox 自动化补测 PASS；Safari/真实移动/真实低端 NOT_TESTED；触屏未实现）。
