# Phase 15 全项目代码审计报告（v1.7.0 → v1.8.0）

- 日期：2026-12-30（Asia/Shanghai）
- 审计对象：`E:\开放世界` 仓库 `src/` 下全部实际参与运行的源码（77 个文件，约 35,300 行，TS/TSX）+ `index.html` + `src/style.css` + 构建与测试脚本（`scripts/`、`tests/`）。
- 基线：`v1.7.0`（develop）。审计完成后同步产出修复版本 `v1.8.0`。
- 方法：**静态工具 + 模式扫描 + 人工逻辑审读 + 可执行验证**四层，不只依赖 ESLint/tsc：
  1. 工具层：`npm run ci`（ESLint 0 error、`tsc --noEmit` 0 error、Vitest 403 项、Vite build）；
  2. 模式扫描（全部 `src/**/*.ts`）：
     - `addEventListener` 67 处 / `removeEventListener` 9 处（其余为应用生命周期内只注册一次的全局监听，随页面销毁）；
     - `dispose(` 90 处（Three.js 几何/材质/贴图/渲染目标释放路径）；
     - `setInterval` **0** 处（无未清理的周期定时器）；
     - `setTimeout` 15 处：app.ts 5（预热/加载延迟）、ui.ts 7（toast/序章/加载遮罩/Boss 横幅/存档闪烁/休息闪烁，均为短时 UI）、storage.ts 1（IndexedDB 打开超时 1800 ms）、assetPipeline.ts 1（资源管线定时器）；无长期驻留且不可取消的定时器；
     - `requestAnimationFrame` 4 处（app.ts 主循环两处互相排斥的入口、main.ts 两个启动入口）；
     - `JSON.parse` 仅 1 处（`storage.ts:79 readFallback()`，包在 `try/catch` 中）；`JSON.stringify` 3 处；
     - 原生弹窗 `window.confirm/alert/prompt` **0 处**（仅两处注释提到）。
  3. 人工审读重点：主循环 `frame()` / `stepPlaying()`、输入状态机、覆盖层栈、对话与教学提示生命周期、采集/休息通道状态机、存档读写的竞态与净化、`worldTime` 推进、`resetForNewGame()`、资源生命周期与场景切换、HUD 数据来源。
  4. 可执行验证：为每个确认的缺陷补 Vitest 单测或 Playwright（无头 Edge）e2e；再跑全量历史回归（Phase 06–14）。
- 证据：`docs/evidence/phase15-e2e.json`、`docs/evidence/phase15-history-regression.json`、`tests/phase15.test.ts`。

---

## 1. 审计覆盖范围（系统 → 审读重点 → 结论）

| 系统 | 涉及文件 | 审读重点 | 本轮结论 |
| --- | --- | --- | --- |
| 游戏主循环 | `app.ts`（`frame`/`stepPlaying`/`tickPlayingTimers`） | dt 钳制、暂停/覆盖层、时钟与自动存档的 dt 来源、重复推进 | **发现 2 项**（P15-07 自动存档 dt；P15-09 世界时钟 FPS 依赖）→ 已修 |
| 输入管理 | `input.ts`、`app.ts`（键盘/鼠标/Pointer Lock） | 重复注册、失锁、瞬态队列残留、焦点、启用/禁用对称性 | **发现 2 项**（P15-01、P15-02）→ 已修 |
| 对话系统 | `app.ts`（`handleDialogueChoice` 等）、`ui.ts`、`dialogueKeys.ts` | 选项生命周期、键盘/鼠标、Esc、快速双击、问答状态 | **发现 2 项**（P15-03 数字键缺失；P15-04 双击误选）→ 已修 |
| 暂停/覆盖层/焦点 | `ui.ts`（`hidePause`/`hideDialogue`/`showConfirm`）、`app.ts` | 关闭后焦点、Esc 传播、覆盖层栈一致性、点击穿透 | 纳入 P15-01/P15-02 修复；确认框默认焦点取消、遮罩点击取消、Esc capture 拦截 |
| 存档与存储 | `storage.ts`、`app.ts`（`buildSaveGame`/`persistGame`/`persistGameSync`）、`save.ts`、`state.ts` | 异步写入竞争、镜像新旧比较、`savedAt` 类型、异常姿态、schema 兼容 | **发现 4 项**（P15-05、P15-06、P15-08，及自动存档滞后 P15-07）+ 审计新发现 P15-20（`saveAnchor` 未随新档重置）→ 全部已修 |
| 时间系统 | `worldTime.ts`、`app.ts` | 换算、dt、暂停、刷新恢复、FPS 一致性、重复推进 | **发现 1 项**（P15-09）；30 分钟昼夜基线与 `DEFAULT_TIME_SCALE=0.8` 未改 |
| 采集/交互 | `interactionRules.ts`、`app.ts`（`startGather`/`finishGather`/`updateInteractionPrompt`）、`ui.ts` | 距离、目标选择、通道取消条件、成功/失败/耗尽反馈、HUD 刷新 | **发现 4 项**（P15-10、P15-12、P15-21，及提示优先级 P15-11 位于 tutorial）→ 全部已修 |
| 教学提示 | `tutorial.ts`、`app.ts`（`tickTutorial`） | 重复触发、冷却、占位、与交互提示优先级、遮挡 | **发现 3 项**（P15-11、P15-12、P15-13）→ 全部已修 |
| HUD/导航/小地图/NPC 名牌 | `app.ts`（`getHudData`/`computeMinimapObjective`/`updateObjectiveCompass`/`updateNpcNameplatesNow`）、`ui.ts`、`minimap.ts` | 双目标来源、重复标记、方向指示、对比度、刷新时机 | **发现 4 项**（P15-14、P15-15、P15-16、P15-17）→ 全部已修 |
| UI 样式与分辨率适配 | `style.css`、`index.html` | 640×400/800×500/1024×768/1280×720/1920×1080 重叠、裁切、可点击性 | **发现 1 项**（P15-18）→ 已修并加 5 分辨率 10 项布局校验 |
| 重开/新游戏 | `app.ts`（`onStartNew`/`beginNewJourney`/`resetForNewGame`）、`ui.ts` | `window.confirm` 依赖、重置完整性 | **发现 2 项**（P15-19 原生确认框；P15-20 `saveAnchor` 未重置）→ 已修 |
| 战斗/Boss AI/敌人 | `enemySystem.ts`、`app.ts` 战斗回调 | 死亡后旧攻击事件、Boss 阶段切换、奖励重复 | 本轮未改动；历史 `phase13-special-e2e`（含 Boss 两阶段/死亡重置/奖励唯一）与 `phase14-e2e` 全部通过；未发现新的状态残留证据 |
| 主线/任务/结局 | `mainline.ts`、`quests.ts`、`app.ts` | 任务无法继续、重复奖励、结局重复触发、结局后继续探索、刷新保留 | 本轮未改动逻辑；历史 `phase13-full-run`/`special` 回归覆盖；仅把结局版本标识改为 `v1.8.0`（对应更新 `phase14-e2e` 的字面量断言） |
| 背包/制作/生活/成长/装备 | `inventory.ts`、`lifeData.ts`、`progression.ts`、`app.ts` | 数值边界、负数/NaN、重复奖励、HUD 同步 | 未发现新缺陷；采集后的背包 HUD 即时刷新纳入 P15-12/P15-13 修复与 C6 验证 |
| NPC/对话内容/区域切换 | `npcSystem.ts`、`dialogues.ts`、`frostveilSystem.ts` | 状态不一致、场景切换残留 | 未发现新缺陷；历史回归通过 |
| 渲染/场景管理/资源与 GLB 生命周期 | `assetPipeline.ts`、`character.ts`、`wetland.ts`、`frostveil.ts`、`main.ts` | Geometry/Texture/Material 释放、重复加载、事件监听残留、缓存引用 | `dispose` 路径 90 处齐全；未发现新增泄漏路径；KI-41 小幅残留保持观察（未宣称零泄漏） |
| 音效/特效 | `audio.ts`、`combatFeedback.ts` | WebAudio 节点生命周期、定时器 | 未发现问题（WebAudio 合成，无外部资源） |
| 初始化/销毁、性能管理 | `main.ts`、`app.ts`、`assetPipeline.ts` | 重复初始化、回调在各覆盖层下的有效性 | 确认 `frame()` 有互斥入口；HUD 更新按节流/脏标记触发，无每帧 DOM 重写新增；新增罗盘/名牌仅改文本与 `transform` |
| 兼容性 | `ui.ts`（确认框/对话/提示）、`index.html` | 原生弹窗、Pointer Lock 拒绝、localStorage 异常 | 原生弹窗已移除；`requestPointerLock` 有 Promise catch；`localStorage`/`IndexedDB` 访问均有 `try/catch` 与超时回退 |

---

## 2. 本轮确认并修复的问题（摘要）

完整字段（编号/等级/文件/触发条件/根因/影响/修复方案/是否修复/回归测试）见 `PHASE_15_BUG_TRACKER.md`。这里只列类别与根因摘要：

1. **输入状态机（P1×2 + P2×1）**：退出覆盖层时恢复路径不统一；`pauseQueued` 等瞬态队列在禁用/重置时未清空；对话选项无数字键选择且可被双击穿透。
2. **存档一致性（P1×3 + P2×1）**：`saveStamp` 只认 number 而实际 `savedAt` 是 ISO 字符串导致镜像比较永远失效；`pagehide` 仅异步写；乱序异步写可覆盖新镜像；自动存档计时用被钳制的模拟 dt；异常姿态/相机被直接写入存档。
3. **时间系统（P2×1）**：世界时钟复用 0.05 s 模拟钳制 → 低于 20 FPS 时昼夜推进变慢（30 分钟基线未改）。
4. **采集与教学提示（P1×1 + P2×4）**：按住移动键开始采集被立即取消；资源节点被通用 interact 教学抢占；采集后提示残留/重复弹；提示居中遮挡。
5. **HUD/导航（P2×4）**：目标卡与追踪条双目标 + 旧 pip 残留；缺方向箭头；小地图对比差；无 NPC 头顶名牌。
6. **分辨率适配（P2×1）**：矮屏 HUD/标题页重叠。
7. **重开流程（P2×1）**：`window.confirm` → 游戏内确认框。
8. **审计新发现（P3×1）**：`resetForNewGame()` 未重置 `saveAnchor`（新档首个存档若玩家尚未落地会继承上一局锚点）→ 已修（`saveAnchor` 复位为出生点）。

所有修复均为**局部修改**：未改剧情/任务结构/地图/敌人与 Boss 数值/经济数值/昼夜周期；`SAVE_VERSION` 保持 6；新增 3 个纯函数模块/文件（`dialogueKeys.ts`、以及 `interactionRules.ts`/`tutorial.ts` 的追加函数）与 1 个 UI 确认框。

---

## 3. 检查过但判定“非缺陷”的项（避免为凑数登记）

- `setTimeout` 15 处：均为短时 UI 或带超时兜底的加载逻辑，不会长期泄漏或覆盖新状态。
- `addEventListener` 67 处 vs `removeEventListener` 9 处：差额主要是 `app.ts`/`input.ts` 在初始化时对 `window`/`document`/canvas 注册一次的监听器，生命周期与页面一致；未发现“每次开对话/每次切场景重复注册”的路径。
- `JSON.parse` 仅 1 处且已 `try/catch`；`localStorage` 全部包 `try/catch`；`IndexedDB` 打开 1800 ms 超时回退。
- 无 `setInterval`；无 `as any`；无 TODO/FIXME；无 `eval`/动态脚本注入。
- 历史 Phase 10/11/13 已知的“失败场景”（旧档无 `mainline`、损坏 `mainline` 切片、任务中刷新、Boss 战死亡、结局重复触门）在 `phase13-special-e2e`/`phase13-full-run` 中继续通过，未发现回退。
- 代码风格问题（命名、注释、重复 CSS 变量等）不计入 Bug。

---

## 4. 仍然存在的风险（详见 Bug Tracker 的 P15-R 系列）

| 风险 | 说明 | 状态 |
| --- | --- | --- |
| 真人完整通关未完成（KI-42） | 本轮修复均由自动化验证，**无真人复验**；Phase 15 第一门禁未满足 | 开放（`WAITING_FOR_USER_PLAYTEST`） |
| 浏览器/设备覆盖（KI-43） | 仅本地 Windows + Edge；Safari / 真实移动 / 低端 / 触屏未测 | 开放 |
| 本轮未重建性能基线 | 未改渲染逻辑与资源数量；新增为 DOM/CSS（罗盘、名牌、确认框、紧凑样式），但未重新跑 `phase14-perf`/`phase15-perf` 采样；FPS 数据仍引用 v1.7.0 基线 | 观察 |
| 资源残留（KI-41/44/46） | Phase 14 基线 geo 596→597、tex 76→78 的小幅残留；首屏/霜垣首次进入耗时观察项不变 | 观察，未宣称零泄漏 |
| 矮屏观感 | 640×400/800×500 仅做自动化布局命中检查与截图留证，未真人目视 | 待复验 |
| 历史脚本采样波动 | `phase13-full-run` 的精英前摇采样对时序敏感（4 次运行 2 次 60/61、2 次 61/61），非游戏缺陷；见 P15-R06 / KI-49 | 记录，不改历史脚本 |

---

## 5. 审计结论

- 本轮共登记 **21 个缺陷（P1×6、P2×13、P3×2）**，全部已修复并有单测或 e2e 覆盖；另登记 **6 项残留风险（P15-R01..R06）** 保持开放/观察（其中 R06 为历史测试脚本采样波动的记录，不是游戏缺陷）。
- 未发现新的 P0 级阻断、数据损坏级或崩溃级问题；未发现新的主线无法继续、Boss 奖励重复、结局重复触发等流程完整性问题。
- 代码基线在修复后：ESLint 0 error、tsc 0 error、Vitest 40 文件 403 项全通过、Vite build 成功；历史回归（Phase 06–14）与 Phase 15 专项 e2e 结果见 `PHASE_15_REGRESSION_REPORT.md` 与 `docs/evidence/phase15-history-regression.json`。
