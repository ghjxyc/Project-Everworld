# Phase 12-B — 浏览器兼容性补测报告

- 测试时间：2026-12-30（Asia/Shanghai）
- 构建：本地 `vite preview`（正式生产构建）
- 性质：**无头自动化兼容检查**（`scripts/browser-compat-phase12.mjs`），不是真人试玩，不代表真实低端 GPU。
- 证据：`docs/evidence/phase12-compat-edge.json`、`phase12-compat-chrome.json`、`phase12-compat-firefox.json`、`phase12-compat-mobile.json`

## 1. 浏览器覆盖总表

| 目标 | 版本 / 形态 | 状态 | 检查结果 | 说明 |
| --- | --- | --- | --- | --- |
| Microsoft Edge（Windows 本机） | 159.0.4402.78，无头 | **PASS** | 20/20 | 本机真实安装浏览器；自动化检查 |
| Chrome for Testing（Chromium 内核） | 161.0.8219.4，无头 | **PASS** | 20/20 | 通过 Playwright 下载的官方 Chrome for Testing；不是用户日常安装的稳定版 Chrome |
| Firefox（Playwright 构建） | 162.0.1，无头 | **PASS** | 20/20 | 通过 Playwright 下载的 Firefox 构建；WebGL2/GLB/交互全部通过，性能数字仅无头软件渲染参考 |
| 移动浏览器（视口模拟） | Chrome for Testing 161，390×844、DPR2、`isMobile`+`hasTouch` 模拟 | **PARTIAL** | 20/20（模拟键鼠事件） | 页面/UI/WebGL2/GLB/存档可运行，且设备画像推荐 `low`；但脚本仍用键盘/鼠标事件驱动，**未验证真实触摸操作** |
| Safari / macOS WebKit | 无 macOS/Safari 环境 | **NOT_TESTED** | — | 不将 Playwright WebKit 冒充 Safari |
| 真实移动设备 | 无手机/平板实机 | **NOT_TESTED** | — | 未宣称真机通过 |
| 真实低端设备 | 无低端 PC | **NOT_TESTED** | — | 本机 RTX 5060 Laptop；`low` 档非低端硬件验证 |

> KI-43 状态：**部分缓解，仍开放**。Chrome/Firefox 已从 `NOT_TESTED` 提升为无头自动化 PASS；Safari、真实移动端、真实低端设备仍 `NOT_TESTED`；触屏操作仍为**未实现/未验证**（见 §4）。

## 2. 每个浏览器执行的检查项（20 项）

1. 页面加载并进入标题（`mode==='title'`、标题屏可见）
2. WebGL2 上下文激活
3. Three.js 渲染标题场景（draw calls / triangles / textures > 0）
4. 设备画像检测 WebGL2 并给出 high/standard/low 推荐
5. 点击开始→跳过序章→进入 playing 且 HUD 可见
6. GLB 角色加载为 external 且带 14 个动画 clip（Idle/Walk/Run/Jump/Dodge/Attack1–3/Heavy/Hurt/Dead/Gather/Craft/Rest）
7. 环境/NPC GLB 无错误加载
8. 真实键盘 W 移动使玩家位移 > 0.3
9. 角色动画 activeClip 在活动时有效
10. B 打开/关闭行囊
11. L 打开/Esc 关闭任务札记
12. V 打开见闻录（24 条）并关闭
13. Esc 暂停、暂停界面可见、音频状态可查询
14. Esc 从暂停恢复
15. 鼠标拖动旋转第三人称相机（yaw/pitch 变化）
16. 湿地与霜原往返传送可通行
17. 存档写入 IndexedDB，schemaVersion=6
18. 刷新后继续游戏恢复 schema v6、物品和位置
19. 帧循环持续运行（无头 sanity，仅要求 fps>0，不作性能基准）
20. 无 console error / page error / 请求失败

全部四组证据均 `passed=true`（20/20）。

## 3. 关键结果摘要

| 项目 | Edge | Chrome for Testing | Firefox (Playwright) | Mobile emulation |
| --- | --- | --- | --- | --- |
| WebGL2 / GPU 字符串 | 可用 | 可用 | 可用 | 可用 |
| 设备画像推荐 | high | high | high | **low** |
| 加载到标题（ms，脚本实测） | 2107 | 1407 | 2917 | 4174 |
| 角色 GLB | loaded / external | loaded / external | loaded / external | loaded / external |
| 动画 clips | 14 | 14 | 14 | 14 |
| NPC keeper / artisan | loaded / loaded | loaded / loaded | loaded / loaded | loaded / loaded |
| 环境 GLB | glb（reed/lantern 正常） | glb | glb | glb |
| 音频 contextState | running | running | running | running |
| 帧循环 sanity | 65.6 fps | 57.5 fps | 8.8 fps（无头软件渲染） | 179.1 fps（模拟） |
| GPU 帧时间 | null | null | null | null |
| 错误数 | 0 | 0 | 0 | 0 |

- **Firefox 性能**：无头 Firefox 实测 8.8 fps / 89.55 ms 平均帧（脚本中等待 1.5 s 后采样），仅能说明帧循环在跑，**不得作为 Firefox 真实性能结论**；需有头真实设备再测。
- **移动模拟**：设备画像按粗指针/小视口推荐 `low` 并自动采用；所有 20 项通过是因为脚本用 Playwright 键盘/鼠标事件驱动。真实手机无键盘/鼠标、无指针锁定，不能据此认为可玩。

## 4. 触屏与移动浏览器限制（重要）

- 代码审查：`src/game/input.ts` 只监听键盘、鼠标移动/按键与 `canvas pointerdown`（指针锁定/拖动视角），**没有**触屏虚拟摇杆、移动摇杆、攻击/交互/背包触控按钮或手势适配。
- 结论：真实手机浏览器即使能加载标题与 WebGL2，也**无法正常移动/战斗/交互**；状态按 **PARTIAL（仅页面可运行，触控未实现/未验证）**，KI-43 保持开放。
- 是否在 Phase 15 前做触屏适配需用户确认范围；Phase 15 当前硬目标是“可由真人从开场到结局完整通关”，未指定移动端。按 Phase 15 准入规则，触屏层属于高成本新增能力，本阶段不擅自投入。

## 5. 环境准备说明

为补测 Chrome/Firefox，执行了 `npx playwright-core install firefox chromium`（联网下载约 128 MiB Firefox + 316 MiB Chrome for Testing + 139 MiB headless shell + ffmpeg/winldd 到 `%LOCALAPPDATA%\ms-playwright`）。这些是测试工具缓存，不在仓库内；Safari/macOS、真实手机、低端硬件仍无环境。
