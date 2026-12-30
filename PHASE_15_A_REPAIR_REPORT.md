# Phase 15-A 修复报告 — 真人反馈问题修复（v1.7.0 → v1.8.0）

- 日期：2026-12-30（Asia/Shanghai）
- 基线：`v1.7.0`（develop 分支，含 Phase 14 完整主线/结局/引导）
- 目标：`v1.8.0`（质量修复版本；**不新增地图、主线、Boss、联机、玩法或经济系统**）
- 范围：用户 v1.7.0 真人体验反馈的 A–G 七类问题（输入焦点与游戏状态、存档与恢复、采集交互、开局提示与导航、HUD 与分辨率适配、重开流程、昼夜时间），以及为验证这些修复新增的自动化测试。
- 证据类型：**自动化浏览器（无头 Edge，`vite preview` 4173）与本地 Vitest；不是真人复验**。真人复验状态仍为 `WAITING_FOR_USER_PLAYTEST`（KI-42）。
- 关键数据：存档 `SAVE_VERSION` 保持 **6**（未升版，旧档兼容）；版本号 `1.7.0 → 1.8.0`；Vitest **40 文件 / 403 项**（含新增 `tests/phase15.test.ts` 14 项）；`scripts/phase15-e2e.mjs` **35/35 PASS**、consoleErrors=0。

---

## 0. 处置总表（真人反馈 → 根因 → 修复 → 验证）

| 编号 | 真人反馈 | 根因（代码层） | 修复要点 | 验证 | 状态 |
| --- | --- | --- | --- | --- | --- |
| A-1 | 对话结束后键盘输入偶尔失效 | 多个退出路径（对话、暂停、结局、死亡遮罩、窗口失焦/可见性切换、Pointer Lock 丢失）各自恢复，没有统一入口；`input.setEnabled(false)` 后缺少对称的恢复状态清理 | `input.ts` 新增 `resetState()/clearTransientQueue()/isEnabled()`；`app.ts` 新增统一入口 `restoreGameplayInput()`（resetState → setEnabled(true) → 重新请求 Pointer Lock → HUD 刷新），对话结束、暂停继续、继续探索、进入游玩、关闭结局全部走它；`stepPlaying` 兜底 `if (!input.isEnabled()) setEnabled(true)`；`focus` / `visibilitychange` 触发 `recoverInputFocus()` | `phase15-e2e` A5–A8；`tests/phase15` gather/save 等 | ✅ 已修复 |
| A-2 | 对话结束后 Esc 无法使用 | 同上（退出路径未统一），并叠加 A-4 的暂停队列残留：下一次 Esc/暂停输入被旧状态吞掉或误触发 | 同 A-1；`clearTransient()`/`setEnabled()`/`resetState()` 一律清空 `pauseQueued` 等瞬态队列；失锁/获得锁时重置按键与 `suppressingLockLoss` | `phase15-e2e` A5（对话结束→Esc 可暂停）、A4（对话内 Esc 关闭） | ✅ 已修复 |
| A-3 | 游戏时间偶尔冻结 | 两层原因：① 暂停→点击“继续”被残留 `pauseQueued` 立即再次暂停，世界时钟停走；② 主循环对世界时钟复用了 0.05 s 的模拟钳制，低于 20 FPS 时时间变慢（体感“卡住”） | `pauseQueued` 随瞬态队列一起清空（A-1）；`frame()` 中世界时钟改用独立 `rawClockDt = clamp(rawDt, 0, 0.25)`，并只在 `mode==='playing'` 且无覆盖层时推进；30 分钟昼夜基线（0.8 游戏分钟/秒）**不改** | `phase15-e2e` A6/A9；`tests/phase15` 10–144 FPS 一致性 2 项 | ✅ 已修复 |
| A-4 | 暂停菜单点击“继续”后输入焦点异常 | `hidePause()` 后焦点仍停留在隐藏的暂停面板按钮上（键盘事件被按钮/隐藏层吞掉）；且继续时未重新捕获 Pointer Lock | `ui.hidePause()` blur 内部焦点；`resumeAfterLifeOverlay()` 走 `restoreGameplayInput()`（含 `requestPointerLock`，已有 Promise catch） | `phase15-e2e` A6（继续后保持 playing）、A7（焦点离开隐藏的暂停按钮）、A8（继续后 WASD 立即可用） | ✅ 已修复 |
| A-5 | 对话选项数字键 1 无法选择 | 对话层没有数字键选择逻辑 | 新增 `src/game/dialogueKeys.ts`（`dialogueChoiceIndexFromCode` 支持 Digit1–9 与 Numpad1–9、`isDialogueChoiceArmed`）；`app.ts` 对话态键盘处理调用 `handleDialogueChoice(index)`（忽略 key repeat）；`ui.ts` 选项按钮加 `.dialogue-choice-key` 序号徽章与提示“按 1–9 或点击选择 · Esc 离开” | `tests/phase15` 3 项；`phase15-e2e` A1（徽章）、A3（Digit1 选中） | ✅ 已修复 |
| A-6 | 鼠标点击可能误选其他对话选项 | “点击继续/关闭对话”的快速双击（或按钮刚渲染时的惯性点击）落到刚出现的选项按钮上 | `ui.ts` 选项点击加 260 ms 武装延迟 `CHOICE_ARM_DELAY_MS`，**仅对可信事件（`event.isTrusted`）生效**（真人双击被拦；QA 脚本的编程式 `.click()` 豁免，保证历史回归脚本不被误伤）；`hideDialogue` 清 `choicesShownAt` | `tests/phase15` 1 项；`phase15-e2e` A2（真实鼠标在延迟窗口内点击被忽略） | ✅ 已修复 |
| B-1 | 自动存档存在滞后 | 自动存档计时使用被 0.05 s 钳制的模拟 `dt`，低 FPS 下实际间隔被拉长 | `tickPlayingTimers(dt, realDt)`：自动存档改用真实帧间隔 `realDt`（上限 2 s），模拟 dt 仍用于玩法；写入仍节流，**不每帧写盘** | `tests/phase15`（时钟/存档相关）；`phase15-e2e` B1/B2 | ✅ 已修复 |
| B-2 | 行程数据 50m → 43m 回退 | ① 异步 IndexedDB 写入滞后于刷新，`pagehide` 只做异步落盘；② `storage.ts` 的 `saveStamp` 只认 number，而 `savedAt` 是 ISO 字符串 → 比较主/备镜像时永远判旧，`load()` 读到旧副本；③ 旧异步写晚到会覆盖新写的 localStorage 镜像 | `storage.ts` 重写：`saveStamp` 同时支持 number 与 ISO 字符串；`pickNewerSave` 比较取新；`saveSync`（`localStorage` 同步镜像）+ `loadFallback()`；`load()` 比较主/备取较新；`writeFallbackIfNewer` 防止旧异步写覆盖新镜像；`pagehide` / `visibilitychange(hidden)` 先同步 `persistGameSync()` 再异步；`persistGame` 仅当 `savedAt` 不旧于 `lastSaveAt` 时才刷新缓存/状态 | `tests/phase15` 存档镜像 4 项；`phase15-e2e` B1（走动后立即刷新不回落）、B2（时间不回退）、B3（`SAVE_VERSION` 6） | ✅ 已修复 |
| B-3 | 游戏时间可能回退 | 同 B-2 的时间字段随旧存档回退 | 同上；`buildSaveGame` 校验 `worldTime` 非法时回退初始时间 | `phase15-e2e` B2 | ✅ 已修复 |
| B-4 | 异常相机位置被保存并在刷新后恢复 | 存档直接取当前相机/玩家姿态，死亡、半空坠落、越界、覆盖层打开等瞬态也被写入 | `buildSaveGame()` 净化：`normalizeYaw`；玩家死亡/半空/越界/覆盖层打开时回退到最近一次“落地且在可玩区域内”的 `saveAnchor`（`stepPlaying` 每帧仅在 grounded 且 not dead 且在可玩区域时更新）；HP 死亡态回退 60%；`resetForNewGame()` 重置 `saveAnchor`（审计发现） | `phase15-e2e` B1–B3；`tests/phase15`；`npm run ci` | ✅ 已修复 |
| C-1 | 靠近沉霜木按 E 可能只弹出教程提示 | `pickTutorialHint` 在交互目标为资源/ NPC /生活站时仍可能先返回通用 `interact` 提示，占用了提示位与按键反馈 | `tutorial.ts`：`promptKind` 为 resource/npc/workbench/rest 时优先返回对应专项提示（gather/npc/craft，条件满足且未看过的前提下） | `tests/phase15` 2 项；`phase15-e2e` C1 | ✅ 已修复 |
| C-2 | 采集需要连续按键才成功 | 通道期间“按移动键即取消”的判定把 **开始采集时仍按住的 W** 当作新移动输入，通道被立刻取消 | `interactionRules.ts` 新增 `updateGatherArming` / `shouldCancelGatherForMove`：记录开始时是否已有移动轴（`moveArmed`），只有“先松开再重新按下移动键”才取消；`app.ts` `startGather` / `finishGather` 接入 | `tests/phase15` 3 项；`phase15-e2e` C2（按住 W 按 E 进入通道）、C3（单次 E 采集成功） | ✅ 已修复 |
| C-3 | 采集成功后提示仍然存在 | 采集完成未清空教学提示，下一次 tick 又弹出旧提示 | `finishGather` 无条件清空教学提示、标记 `gather` 已学、冷却 4 s；`updateInteractionPrompt` 无目标但靠近已采尽节点时显示置灰提示“X已采尽 · N 秒后再生”（`.interaction-prompt.disabled` 隐藏键帽） | `phase15-e2e` C4（采摘后教学提示清除）、C5（旧 E 提示消失，改显示再生提示） | ✅ 已修复 |
| C-4 | HUD 计数更新滞后 | 采集完成状态未在当帧刷新 HUD，且旧提示仍占据交互槽 | 采集完成后即时刷新交互提示与背包 HUD（`hudTimer=1` 路径），清除失效提示 | `phase15-e2e` C6（采摘后背包计数立即更新） | ✅ 已修复 |
| D-1 | 开局双目标冲突 | HUD 目标卡走旧“信标”目标，而任务追踪条/引导走新主线/委托目标，两者同时显示 | `getHudData` 统一：主线未开始、非霜垣、非 main-04 待接、且**尚无信标进度（`activatedBeacons` 为空且未完成星门）**时，目标卡直接使用 quest tracker 的 title/step+guidance，并新增 `HudData.showBeaconPips` 隐藏旧 `.pip` 行；一旦玩家开始走信标路线（点亮任意信标或完成星门），旧信标目标与 pips 恢复显示，保留 Phase 03 信标流程（由 `browser-phase06-regression` 173/173 验证） | `phase15-e2e` D1（目标卡与追踪条一致）；`browser-phase06-regression` 173/173（HUD 1/3、回星门、星门已苏醒、恢复 3/3 + 4 pips） | ✅ 已修复 |
| D-2 | 旅途小笺连续弹出、遮挡中央视野 | 教学提示只有 0 冷却/短冷却，自动隐藏后立刻重弹；位置在屏幕中央；采集/休息/死亡/治疗通道中也弹 | 自动隐藏后冷却 16 s、展示时长 6.5 s；`gathering/resting/死亡/治疗` 中不弹；CSS 把 `.tutorial-hint` 移到左侧（桌面）/矮屏右下，避免遮挡中央视野与目标卡 | `phase15-e2e` C1/C4 与 5 分辨率布局检查 | ✅ 已修复 |
| D-3 | 最近目标缺少方向箭头 | 只有距离文字，没有方向指示 | 新增 HUD 顶部 `#objective-compass`（▲ 箭头 + 目标文字），`computeMinimapObjective()` 给出带 label 的最近目标（今日委托/主线指引/信标/星门），`updateObjectiveCompass()` 用屏幕相对角 `atan2(fx*dz - fz*dx, fx*dx + fz*dz)` 更新箭头；距离 <2.5 m 时隐藏；仅一个箭头，不堆标记 | `phase15-e2e` D2（出生点罗盘可见且带方向文字） | ✅ 已修复 |
| D-4 | 小地图可读性较差 | 边缘渐变压暗过强、玩家箭头细小无底、目标边缘箭头不醒目 | `minimap.ts`：边缘渐变压暗 0.62→0.42、玩家箭头加大+暗底、外圈加粗（0.82 / 4px）、目标边缘箭头加大+暗圆底；`.minimap-shell` 204 px、加粗边框 | `phase15-e2e` 5 分辨率 HUD 布局检查 | ✅ 已修复 |
| D-5 | NPC 名牌不够醒目 | NPC 头顶没有 HTML 名牌（仅有 3D 内文字或过小） | 新增 `#npc-nameplates` 与 `updateNpcNameplatesNow()`：3 位 NPC 头顶投影标签，24 m 内且屏幕内才显示，高度取 `walkableHeightAt + 2.5`，随 HUD 一起刷新 | `phase15-e2e` D3（岑岚名牌可见且可读） | ✅ 已修复 |
| E-1 | 640×400 HUD 面板相互遮挡；800×500 标题页底部文字与画质卡重叠 | HUD/标题页按桌面尺寸固定定位，无矮屏适配 | `style.css` 追加 `@media (max-height:560px)` 紧凑布局（隐藏次要面板 proficiency/controls-hint/locale-sub/title-ornament/btn-sub/quality small；minimap 118 px；`.tutorial-hint` 右下；标题页压缩且可滚动）；不使用只针对单一分辨率的坐标补丁 | `phase15-e2e` 10 项布局检查：640×400、800×500、1024×768、1280×720、1920×1080 的标题页与 HUD 无重叠、按钮可点（`clickable()` 校验） | ✅ 已修复 |
| F-1 | 重开依赖浏览器原生 `confirm`，嵌入式浏览器不可用 | `onStartNew` 调用 `window.confirm` | `ui.ts` 新增 `showConfirm(options)`（`.confirm-screen` 自定义面板，展示标题/后果说明/确认与取消）；`app.ts` `beginNewJourney()` 走游戏内确认；默认聚焦“取消”，Esc 取消，点遮罩取消，Enter 仅在焦点在确认键时生效；`#confirm-dialog` 加入 `index.html` | `phase15-e2e` F1（使用游戏内确认框且 native dialog 0 次）、F2（说明后果且默认聚焦取消）、F3（Esc 取消保留存档）、F4（确认进入序章并关闭面板）；`tests/phase15` | ✅ 已修复 |
| G-1 | 昼夜时间审计 | 见 §G | 不改 30 分钟昼夜基线与 `DEFAULT_TIME_SCALE=0.8`；只修复低 FPS 时钟变慢与暂停残留；`advanceWorldClockTick` 只在 playing 且无覆盖层推进 | `tests/phase15` 10–144 FPS 一致性（含旧 0.05 钳制在 10 FPS 减半的文档化测试）；`phase15-e2e` A9 | ✅ 已修复（基线未改） |

> 「状态」列均为**自动化验证通过**；未经真人复验的体感项（例如“焦点异常是否完全消失”“采集手感”）列在 §8 待真人验证。

---

## A. 输入焦点与游戏状态（`src/game/input.ts`、`src/game/app.ts`、`src/game/ui.ts`、`src/game/dialogueKeys.ts`）

### A.1 统一输入恢复机制

- 新入口 `restoreGameplayInput()`（`app.ts`）：
  1. `input.resetState()`：清空所有按键状态、瞬态队列（包括 `pauseQueued`、`interactQueued` 等）、重置 `suppressingLockLoss`；
  2. `input.setEnabled(true)`；
  3. 请求 Pointer Lock（已带 Promise catch，失败不会抛未处理拒绝）；
  4. `hudTimer = 1` 促使下一帧刷新 HUD。
- 调用方：`resumeAfterLifeOverlay()`、`resumeGame()`、`continueExploring()`、`enterPlaying()`、`closeEnding()`，以及对话关闭路径。
- 兜底：`stepPlaying()` 开头 `if (!input.isEnabled()) input.setEnabled(true)`；窗口 `focus` 与 `visibilitychange(visible)` 调用 `recoverInputFocus()`（在暂停/对话/结局等覆盖层打开时不抢输入，只恢复底层可用性）。
- `InputManager` 修正：
  - `clearTransientQueue()` 清 `pauseQueued` 等；`setEnabled()`/`resetState()`/`clearTransient()` 都调用它；
  - `setEnabled(same value)` 直接返回，关闭时清空按键；
  - `pointerlockchange`：获得锁时重置 `suppressingLockLoss = false`，失锁时清空按键；
  - 新增只读 `isEnabled()`。

### A.2 暂停→继续焦点异常

- `ui.hidePause()` 主动 `blur()` 面板内部元素；`hideDialogue()` 同样 blur。
- 实测（`phase15-e2e` A6/A7/A8）：对话结束 → Esc 暂停 → 点击 `#btn-resume` 后 `mode==='playing'` 保持（不再被残留 `pauseQueued` 再次暂停）、`document.activeElement` 不在隐藏的暂停按钮上、WASD 立即生效、世界时钟推进。

### A.3 对话数字键与鼠标误选

- `src/game/dialogueKeys.ts`（新建，纯函数，可单测）：
  - `dialogueChoiceIndexFromCode(code, optionCount)`：`Digit1–9` / `Numpad1–9` → 0 基索引，越界或非数字键返回 `null`；
  - `isDialogueChoiceArmed(shownAt, now, armDelayMs)`。
- `app.ts` 对话态键盘处理新增数字键分支（非 `repeat`），调用 `handleDialogueChoice(index)`。
- `ui.ts` 选项按钮：
  - 增加 `.dialogue-choice-key` 序号徽章（1…n），提示文案改为“按 1–9 或点击选择 · Esc 离开”；
  - 260 ms 武装延迟，且仅拦截 `event.isTrusted` 的真实鼠标点击；编程式 `.click()`（历史 QA 脚本）仍立即生效。

---

## B. 存档与恢复（`src/game/storage.ts` 重写、`app.ts`）

- 保持 `SAVE_VERSION = 6`，不升版；`save.ts` 的 schema 未改；旧档（含无 `mainline` 的 v6 旧档、损坏 `mainline` 切片）兼容路径未动。
- `storage.ts`：
  - `saveStamp(value)`：支持 number（毫秒时间戳）与 ISO 字符串（`saveFromState` 实际写入的格式）——修复了此前只认 number 导致“主/备镜像比较永远失效”的缺陷；
  - `pickNewerSave(a, b)`：按 `savedAt` 取新，时间相同保留主副本，缺副本容错；
  - `SaveStorage.saveSync(game)`：同步写入 `localStorage` 镜像；`loadFallback()` 读取该镜像；
  - `load()`：同时读 IndexedDB 与 `localStorage`，取较新的一份；
  - `writeFallbackIfNewer(game)`：异步写完成时只有当它不旧于现有镜像才更新，防止旧异步写覆盖新镜像；
  - `saveSync(data)` 外部写入保护：若镜像内容已不是本会话上次写入/加载的内容（例如另一标签页写入，或测试/外部工具直接注入了原始旧档/损坏档），`pagehide` 同步落盘放弃覆盖；正常游玩路径下镜像与上次写入一致，照常落盘；
  - `clear()`：两边同时清（仅重开新档/显式清除时调用，不会清用户旧档）。
- `app.ts`：
  - `persistGame(reason, flash)`：仅当 `savedAt` 不旧于 `lastSaveAt` 时才更新缓存与状态展示，防止乱序异步写回退；
  - `persistGameSync(reason)`：`pagehide` / `visibilitychange(hidden)` 时先同步写镜像，再异步写 IndexedDB；
  - `buildSaveGame(reason)`：姿态/相机/时间净化（见 §B-4 总表）；`saveAnchor` 在 `stepPlaying` 中每帧仅在 grounded 且 not dead 且在可玩区域内时更新；
  - `tickPlayingTimers(dt, realDt)`：自动存档基于真实帧间隔（上限 2 s），写入仍节流，不会每帧写盘；
  - `resetForNewGame()`：重置 `saveAnchor`（审计发现并修复的 P3）。
- 验证：`tests/phase15.test.ts` 存档镜像 4 项；`phase15-e2e` B1–B3（走 1.2 s 后立即刷新 → `#btn-continue` → 距离/时钟均不回退，schema 仍为 6）。

---

## C. 采集交互（`src/game/interactionRules.ts`、`app.ts`、`tutorial.ts`、`ui.ts`）

- `interactionRules.ts` 新增纯函数：
  - `updateGatherArming(armed, moveAxisActive)`：开始采集时如果已有移动输入则 `armed = false`，需松开后再按才置 `true`；
  - `shouldCancelGatherForMove(moveArmed, moveAxisActive)`：仅当已武装且当前有移动输入时才取消。
- `app.ts`：`startGather()` 计算 `moveArmed`；通道中的取消判定改用 `shouldCancelGatherForMove`；`finishGather()` 成功时清空教学提示、标记 `gather` 已学、`tutorialCooldownUntil = performance.now() + 4000`；`updateInteractionPrompt()` 无目标但靠近已采尽节点时显示置灰提示（新增 `findDepletedResourceHint()`）；交互提示支持 `disabled` 样式。
- `ui.ts`：`showPrompt(text, disabled)`；CSS `.interaction-prompt.disabled` 隐藏键帽、降低强调。
- 验证：`tests/phase15.test.ts` 采集 arming 3 项；`phase15-e2e` C1–C6（C1 沉霜木提示与采集教学一致；C2 按住 W 按 E 进入通道；C3 单次 E 采集成功；C4 采摘后提示清除；C5 已采尽节点显示“采尽 · 再生”置灰提示；C6 背包计数立即更新）。

---

## D. 开局提示与导航（`app.ts`、`ui.ts`、`minimap.ts`、`style.css`、`index.html`）

- 开局目标统一：`getHudData()` 的 `objective` 与 quest tracker 使用同一 title/step+guidance；新增 `HudData.showBeaconPips`，只有信标/星门目标时才显示 `.pip` 行；`mainline.started`、霜垣、`main-04` 待接态都显式关闭旧 pips。
- 教学提示（旅途小笺）：
  - `tickTutorial` 自动隐藏后冷却 16 s、展示 6.5 s；采集中/休息中/死亡/治疗中不弹；`finishGather` 后 4 s 冷却并已学；
  - 桌面端移到左侧（`left:28px; bottom:132px; width:min(310px,calc(100vw - 56px))`），矮屏（`max-height:560px`）移到右下（`right:10px; bottom:84px; width:min(210px,34vw)`），避免遮挡中央视野/目标卡/血条。
- 方向提示：新增 `#objective-compass`（`#objective-compass-arrow` ▲ + `#objective-compass-label`），`computeMinimapObjective()` 产出带 label 的单一最近目标，`updateObjectiveCompass()` 用屏幕相对角旋转箭头；<2.5 m 自动隐藏；不新增多余世界标记，保留探索自由。
- 小地图：`minimap.ts` 提高对比与箭头尺寸（见 D-4）。
- NPC 名牌：`#npc-nameplates` + `updateNpcNameplatesNow()`（24 m 内、屏幕内投影；`walkableHeightAt + 2.5`）。
- 验证：`phase15-e2e` D1–D3 与 5 分辨率布局检查。

---

## E. HUD 与分辨率适配（`src/style.css`、`index.html`）

- 新增 `@media (max-height:560px)` 紧凑样式（配合宽度自适应，不按单一分辨率写死坐标）：
  - 隐藏次要面板/说明：`.proficiency*`、`.controls-hint`、`.locale-sub`、`.title-ornament`、`.btn-sub`、画质卡小字；
  - HUD 左/右/下收紧、`minimap-shell` 118 px、`tutorial-hint` 右下；
  - 标题页改 `overflow-y: auto` 并压缩间距，底部提示不再与画质卡重叠。
- 按钮可点击校验：`phase15-e2e` 的 `clickable()` 用元素命中测试（`elementFromPoint`），验证 5 个分辨率下标题页与 HUD 关键按钮均未被遮挡/裁切。
- 自动化结果：640×400、800×500、1024×768、1280×720、1920×1080 共 10 项布局检查全部 PASS（截图 `docs/evidence/phase15-{title,hud}-<分辨率>.png`）。

---

## F. 重开流程（`ui.ts`、`app.ts`、`index.html`、`style.css`）

- 移除 `window.confirm`（全 `src/` 已无原生 confirm/alert/prompt 调用，仅注释提及）。
- `ui.showConfirm({ kicker, title, message, confirmLabel, cancelLabel })` → `Promise<boolean>`：`#confirm-dialog`（`.screen.overlay.confirm-screen`），默认焦点在“保留存档”（取消），Esc 取消（capture 阶段拦截，不会误触暂停），点击遮罩取消，Enter 仅在焦点位于确认键时生效。
- `onStartNew()`：若存在已载入的存档缓存（`savedGameCache`，由 `storage.load()` 从 IndexedDB 与 `localStorage` 取较新副本恢复）先弹确认（kicker「新的旅程」、标题「覆盖当前存档？」、正文「开始新的旅程会清除现有进度：信标、任务、行囊、采集点与主线记录都会从零开始，且无法恢复。」、确认键「覆盖并重新开始」、取消键「保留存档」）；取消则保持标题页与存档不变；确认才 `beginNewJourney()`（`resetForNewGame()` → `setMode('intro')` → 序章）。无存档时直接开始新旅程，不弹确认。
- 验证：`phase15-e2e` F1–F4；`tests/phase15`；代码检索无原生弹窗。

---

## G. 昼夜时间审计（`src/game/worldTime.ts` 未改速度、`app.ts` 主循环）

- 时间换算：`DEFAULT_TIME_SCALE = 0.8` 游戏分钟/真实秒 → 完整 24h（1440 游戏分钟）= 1800 s = **30 分钟真实时间**；初始 `INITIAL_WORLD_MINUTE = 17:30`。**本轮未改任何速度参数**。
- `deltaTime`：模拟用 `dt` 保留 0.05 s 上限（防物理穿透）；世界时钟改用独立 `rawClockDt = Number.isFinite(rawDt) ? clamp(rawDt, 0, 0.25) : dt`，并在 `frame()` 中仅当 `mode === 'playing'` 且无覆盖层时 `advanceWorldClockTick(rawClockDt)`。
- 暂停：暂停不推进；修复了“继续后残留 `pauseQueued` 立即再次暂停导致时间停走”。
- 刷新恢复：`worldTime` 随存档与 `savedAt` 一起按较新镜像恢复（B 节）；非法值回退初始时间。
- 不同 FPS 一致性：`tests/phase15.test.ts` 用 10–144 fps 模拟同一真实时长，游戏分钟一致（误差为步进量化）；另保留一项“文档化测试”：旧 0.05 s 钳制在 10 FPS 下会把时钟推进减半（证明修改前确有 FPS 依赖，且本轮未改 30 分钟基线）。
- 是否重复推进：审计未发现重复调用 `advanceWorldClockTick`（单处调用，仅 playing 且无覆盖层）。

---

## 0.2 未能稳定复现 / 边界说明

- 用户反馈中属于“偶发/体感”的症状（如“对话结束后键盘输入偶尔失效”“Esc 无法使用”“时间偶尔冻结”）：在自动化环境中无法逐次稳定复现“偶发”本身；本轮通过代码审计定位到上述可解释的根因（统一恢复缺失、`pauseQueued` 残留、焦点留在隐藏按钮、低 FPS 时钟变慢），修复后用专项 e2e（A5–A9）覆盖修复后行为。**仍建议真人复验确认体感消失。**
- “鼠标点击可能误选其他对话选项”：自动化中通过真实鼠标点击在 260 ms 窗口内点击被忽略来验证（A2）；真人双击场景未由真人复测。
- 本轮未改动：剧情/文本、地图、敌人与 Boss 数值、任务结构、经济与制作数值、30 分钟昼夜周期、结局文本（仅版本标识 `v1.7.0 → v1.8.0`）。
