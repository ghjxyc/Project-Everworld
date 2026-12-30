# Phase 15 Bug Tracker（v1.7.0 → v1.8.0）

- 日期：2026-12-30
- 等级定义：**P0** 阻断游戏/数据损坏/严重崩溃｜**P1** 核心玩法异常/明显功能失效｜**P2** 体验/兼容/潜在性能风险｜**P3** 低影响/代码质量
- 统计：已登记缺陷 **21**（P1×6、P2×13、P3×2，无 P0），**已修复 21 / 未修复 0**；残留风险 **6**（P15-R01..R06，开放或观察）。
- 验证口径：全部为**自动化**（Vitest 单测 `tests/phase15.test.ts`；Playwright 无头 Edge e2e `scripts/phase15-e2e.mjs` 35/35；历史回归 `scripts/phase15-history-regression.mjs`）。**无真人复验**（KI-42）。
- 来源标注：`[反馈 A–G]` = 用户 v1.7.0 真人体验反馈；`[审计]` = 本轮全项目审计新发现。

---

## 一、已修复缺陷

### P15-01 [P1] 输入恢复路径不统一：对话/暂停/结局/失焦后键盘输入失效、Esc 无响应、焦点滞留、Pointer Lock 未重捕获　`[反馈 A]`
- **涉及文件**：`src/game/input.ts`、`src/game/app.ts`、`src/game/ui.ts`
- **涉及模块**：输入管理 / 覆盖层 / UI 焦点
- **触发条件**：对话结束（选项点击或 Esc）、暂停菜单点击“继续”、关闭结局点“继续探索”、死亡/休息等遮罩结束、窗口失焦后重新获得焦点、Pointer Lock 失锁后再次点击画面。
- **根因**：每个退出路径各自调用 `input.setEnabled(true)`，未清按键与瞬态队列、未重新捕获 Pointer Lock、未 blur 隐藏面板内的按钮；`hidePause()`/`hideDialogue()` 后焦点仍停留在已隐藏的按钮上，键盘事件落到不可见元素；窗口重新获得焦点/页面可见性恢复时无人恢复输入状态。
- **影响范围**：对话、暂停、结局、死亡遮罩后的键盘移动/交互/Esc；鼠标视角。
- **修复方案**：新增统一恢复入口 `restoreGameplayInput()`（`input.resetState()` → `setEnabled(true)` → `requestPointerLock()`（带 Promise catch）→ `hudTimer=1`），由 `resumeAfterLifeOverlay/resumeGame/continueExploring/enterPlaying/closeEnding` 与对话关闭统一调用；`stepPlaying()` 兜底 `if (!input.isEnabled()) input.setEnabled(true)`；`focus`/`visibilitychange(visible)` 触发 `recoverInputFocus()`；`InputManager` 新增 `resetState()/isEnabled()`，`setEnabled` 同值早退并在关闭时清空按键；`pointerlockchange` 获得锁时重置 `suppressingLockLoss`，失锁时清按键；`ui.hidePause()/hideDialogue()` 主动 blur。
- **是否已修复**：✅ 是
- **回归测试**：`phase15-e2e` A4（对话 Esc 关闭）、A5（对话后 Esc 暂停）、A6（继续后保持 playing）、A7（焦点离开隐藏暂停按钮）、A8（继续后键盘移动生效）、A9（继续后时钟推进）；全量历史回归（大量脚本以真实 KeyE/Escape/WASD 驱动）。

### P15-02 [P1] 瞬态输入队列残留（`pauseQueued`）：点“继续”后被立即再次暂停（时间冻结 / 操作无响应）　`[反馈 A]`
- **涉及文件**：`src/game/input.ts`
- **涉及模块**：输入管理 / 暂停状态
- **触发条件**：暂停界面残留一次排队的暂停输入（例如 Esc 关闭对话/暂停的同帧又触发暂停判定），随后点击“继续”。
- **根因**：`clearTransient()`/`setEnabled(false)` 只清部分字段，`pauseQueued` 等瞬态队列可跨暂停周期存活；恢复后消费到旧的暂停请求，`pauseGame()` 再次执行 → 世界时钟停走、键盘输入不生效。
- **影响范围**：暂停恢复后的整个世界循环（体感为“游戏时间冻结/键盘失效/Esc 失效”）。
- **修复方案**：新增 `clearTransientQueue()`，在 `clearTransient()/setEnabled()/resetState()` 中一律清空 `pauseQueued` 等瞬态队列。
- **是否已修复**：✅ 是
- **回归测试**：`phase15-e2e` A6/A9；`tests/phase15.test.ts`（输入/采集相关）。

### P15-03 [P2] 对话选项不支持数字键 1–9 选择　`[反馈 A]`
- **涉及文件**：`src/game/dialogueKeys.ts`（新建）、`src/game/app.ts`、`src/game/ui.ts`
- **涉及模块**：对话系统 / 输入管理 / UI
- **触发条件**：对话出现选项时按主键盘 `1–9` 或小键盘 `1–9`。
- **根因**：对话态键盘处理没有数字键分支，也没有序号键位映射函数。
- **影响范围**：对话快捷选择；用户反馈“数字键 1 无法选择”。
- **修复方案**：新增 `dialogueChoiceIndexFromCode(code, optionCount)`（Digit1–9 / Numpad1–9，越界与非数字返回 `null`）与 `handleDialogueChoice(index)`（非 repeat）；UI 选项加 `.dialogue-choice-key` 序号徽章与提示“按 1–9 或点击选择 · Esc 离开”。
- **是否已修复**：✅ 是
- **回归测试**：`tests/phase15.test.ts`（映射/越界 2 项）；`phase15-e2e` A1（徽章）、A3（Digit1 选中并推进）。

### P15-04 [P2] 对话刚出现的选项可被快速双击误选　`[反馈 A]`
- **涉及文件**：`src/game/ui.ts`、`src/game/dialogueKeys.ts`
- **涉及模块**：对话系统 / UI
- **触发条件**：用鼠标快速双击对话层（继续/关闭）时，第二下或惯性点击落在刚渲染的选项按钮上。
- **根因**：选项按钮无“武装延迟”，渲染当帧即可被 click 触发 `onDialogueChoice`。
- **影响范围**：误选非预期选项（可能误交任务/误买东西）。
- **修复方案**：选项点击加 260 ms 武装延迟（`CHOICE_ARM_DELAY_MS`），仅拦截 `event.isTrusted === true` 的真实鼠标事件；编程式 `.click()`（自动化 QA 与历史脚本）豁免，避免破坏既有回归；`hideDialogue` 清空 `choicesShownAt`。
- **是否已修复**：✅ 是
- **回归测试**：`tests/phase15.test.ts`（`isDialogueChoiceArmed`）；`phase15-e2e` A2（真实 `page.mouse.click` 在窗口内点击被忽略，对话仍停留同一节点）；历史 `phase13-full-run`/`special`/`phase12` 使用 DOM `.click()` 全部继续通过。

### P15-05 [P1] 存档镜像新旧比较失效：`savedAt` 为 ISO 字符串但 `saveStamp` 只接受 number　`[反馈 B]`
- **涉及文件**：`src/game/storage.ts`
- **涉及模块**：存档与存储
- **触发条件**：任何一次写入后同时存在 IndexedDB 主副本与 `localStorage` 镜像，且两者新旧不同（例如刷新前最后一次同步写只落在镜像）。
- **根因**：`saveFromState` 写出的 `savedAt` 是 ISO 字符串，旧比较函数 `typeof savedAt === 'number'` 永远为假 → 两个副本被判为同样旧/无效，`load()` 盲信 IndexedDB 旧副本。
- **影响范围**：读档得到旧快照（行程 50 m→43 m、时间回退、材料/位置回退）。
- **修复方案**：`saveStamp()` 同时支持有限 number 与 `Date.parse` 可解析的 ISO 字符串，非法值视为最旧；`pickNewerSave()` 取较新（并列保留主副本、缺副本容错）；`load()` 同时读 IndexedDB 与 `localStorage` 后取较新；`save()` 写 IDB 后再 `writeFallbackIfNewer()`。
- **是否已修复**：✅ 是
- **回归测试**：`tests/phase15.test.ts` 存档镜像 4 项（含 ISO 字符串、非法值、并列、缺副本）；`phase15-e2e` B1/B2。

### P15-06 [P1] 退出页面仅异步落盘 + 乱序异步写覆盖较新镜像 → 行程/时间回退　`[反馈 B]`
- **涉及文件**：`src/game/storage.ts`、`src/game/app.ts`
- **涉及模块**：存档与存储 / 页面生命周期
- **触发条件**：自动存档已写入但刷新/关闭页面来得很快（如刚走完一段路立刻刷新）；或较早发起的异步 `persistGame` 晚于较新一次完成。
- **根因**：`pagehide`/`visibilitychange(hidden)` 只调用异步 IndexedDB 写，未提交事务在卸载时被丢弃；`persistGame` 无 `savedAt` 乱序保护；异步完成后无条件写 `localStorage` 镜像。
- **影响范围**：刷新后进度/时间回退（用户反馈 50 m→43 m）。
- **修复方案**：`SaveStorage.saveSync()`（`localStorage` 同步镜像）+ `loadFallback()`；`pagehide`/`visibilitychange(hidden)` 先 `persistGameSync()` 再异步写；`writeFallbackIfNewer()` 阻止旧异步写覆盖新镜像；`saveSync` 增加外部写入保护（镜像内容非本会话上次写入/加载时放弃覆盖，兼容多标签页与原始存档注入测试）；`persistGame` 仅在 `savedAt` 不旧于 `lastSaveAt` 时更新缓存/状态；`load()` 主源解析失败时回退 `loadFallback()`。
- **是否已修复**：✅ 是
- **回归测试**：`tests/phase15.test.ts`（镜像选择/ISO）；`phase15-e2e` B1（走动 1.2 s 后立即刷新，读档距离 ≥ 刷新前）、B2（总游戏分钟不回退）、B3（schema 仍 6）。

### P15-07 [P2] 自动存档计时使用被 0.05 s 钳制的模拟 dt → 低 FPS 下存档滞后　`[反馈 B]`
- **涉及文件**：`src/game/app.ts`（`tickPlayingTimers`）
- **涉及模块**：主循环 / 存档
- **触发条件**：帧率较低（<20 FPS）或长帧时，自动存档间隔被拉长。
- **根因**：自动存档累加器使用已钳制的模拟 `dt`（0.05 s 上限），真实经过时间大于累计值。
- **影响范围**：自动存档滞后于真实时间（加剧 B-06 的回退窗口）。
- **修复方案**：`tickPlayingTimers(dt, realDt)`：自动存档改用真实帧间隔（上限 2 s），模拟 dt 仅用于玩法；写入仍节流，不每帧写盘。
- **是否已修复**：✅ 是
- **回归测试**：`tests/phase15.test.ts`（时钟/步进）；`phase15-e2e` A9（时钟推进）、B1/B2（读档不回退）；`npm run ci`。

### P15-08 [P1] 异常玩家/相机姿态（死亡、半空、越界、覆盖层打开）被保存并在刷新后恢复　`[反馈 B]`
- **涉及文件**：`src/game/app.ts`（`buildSaveGame`、`saveAnchor`）、`src/game/save.ts`（未改）
- **涉及模块**：存档 / 玩家控制 / 相机
- **触发条件**：玩家在死亡触发瞬间、非落地状态/越界位置、或覆盖层打开时触发存档（手动/自动/pagehide）。
- **根因**：`buildSaveGame` 直接写入当前 `player.position` 与相机 yaw/pitch，未判断瞬态；无“最近一次安全落地锚点”。
- **影响范围**：刷新后出现在异常相机位置/半空/界外，或带着死亡 HP 恢复。
- **修复方案**：`buildSaveGame()` 净化：`normalizeYaw`，死亡/半空/越界/覆盖层打开时回退到 `saveAnchor`（`stepPlaying` 每帧仅在 grounded 且 not dead 且在可玩区域内才更新锚点），HP 死亡态给 60%，`worldTime` 非法回退初始时间；`resetForNewGame()` 复位锚点到出生点；`SAVE_VERSION` 仍 6、字段未变。
- **是否已修复**：✅ 是
- **回归测试**：`phase15-e2e` B1–B3（刷新后位置/距离/时间一致、schema 6）；`tests/phase15.test.ts`（存档镜像）；历史 `phase14-e2e`（死亡重生/结局恢复）继续通过。

### P15-09 [P2] 世界时钟复用 0.05 s 模拟钳制 → 低于 20 FPS 时昼夜推进变慢　`[反馈 G]`
- **涉及文件**：`src/game/app.ts`（`frame()`、`rawClockDt`、`advanceWorldClockTick`）；`src/game/worldTime.ts`（未改速度）
- **涉及模块**：时间系统 / 主循环
- **触发条件**：帧时间 > 50 ms（低 FPS、卡顿、后台节流后返回）。
- **根因**：模拟用 `dt = min(rawDt, 0.05)` 同时被用于世界时钟，真实 100 ms 的帧只推进 50 ms 的游戏时间 → 昼夜周期随 FPS 变化；且暂停/覆盖层下没有对时钟推进显式门控说明。
- **影响范围**：低 FPS 时昼夜变慢（体感“时间卡住”），高/低 FPS 昼夜时长不一致。
- **修复方案**：世界时钟独立使用 `rawClockDt = Number.isFinite(rawDt) ? clamp(rawDt, 0, 0.25) : dt`，仅在 `mode === 'playing'` 且无覆盖层时推进 `advanceWorldClockTick(rawClockDt)`；**不改** `DEFAULT_TIME_SCALE = 0.8` 游戏分钟/秒（30 分钟真实时间/游戏日）与初始 17:30。
- **是否已修复**：✅ 是（速度基线未改）
- **回归测试**：`tests/phase15.test.ts` 2 项：10–144 FPS 下同一真实时长推进的游戏分钟一致；文档化测试证明旧 0.05 s 钳制在 10 FPS 下会把推进减半。`phase15-e2e` A9。

### P15-10 [P1] 采集通道开始瞬间被仍按住的移动键取消（“需要连续按键才成功”）　`[反馈 C]`
- **涉及文件**：`src/game/interactionRules.ts`、`src/game/app.ts`（`startGather`/`finishGather`/通道 tick）
- **涉及模块**：采集 / 交互 / 输入
- **触发条件**：按住 W/A/S/D 走到沉霜木等资源旁，保持移动键不放并按下 E 开始采集。
- **根因**：通道期间“有移动轴输入即取消”的规则未区分“开始时就已按住的键”和“开始后新按下的键”，开始当帧就被取消。
- **影响范围**：采集/通道（休息同理由同一移动判定）失败，需反复按 E。
- **修复方案**：`updateGatherArming(armed, moveAxisActive)`：开始时已有移动输入则 `armed=false`，须松开再按才 `armed=true`；`shouldCancelGatherForMove(armed, moveAxisActive)` 仅已武装且当前有移动输入时取消；`startGather` 记录 `moveArmed`，通道 tick 改用该判定。
- **是否已修复**：✅ 是
- **回归测试**：`tests/phase15.test.ts` 采集 arming 3 项；`phase15-e2e` C2（按住 W 按 E 进入采集通道）、C3（单次 E 采集成功）。

### P15-11 [P2] 资源/NPC/生活站交互时通用 interact 教学提示抢占专项提示　`[反馈 C]`
- **涉及文件**：`src/game/tutorial.ts`（`pickTutorialHint`）
- **涉及模块**：教学提示 / 交互
- **触发条件**：首次靠近可采集资源（如沉霜木）并按下交互时，通用的 `interact` 提示先于 `gather/npc/craft` 专项提示被选中。
- **根因**：`pickTutorialHint` 未按 `promptKind`（resource/npc/workbench/rest）优先匹配对应专项提示。
- **影响范围**：玩家只看到通用提示（“靠近沉霜木按 E 只弹出教程提示”），且占用提示位。
- **修复方案**：`promptKind` 为 resource/npc/workbench/rest 时，若对应专项提示条件满足且未看过则优先返回（gather/npc/craft），其余条件（冷却、当前活跃提示、总开关）保持不变。
- **是否已修复**：✅ 是
- **回归测试**：`tests/phase15.test.ts` 2 项（资源节点返回 gather 提示；冷却/活跃提示/总开关仍生效）；`phase15-e2e` C1。

### P15-12 [P2] 采集成功后教学提示残留、重复弹出，HUD 计数未即时刷新　`[反馈 C]`
- **涉及文件**：`src/game/app.ts`（`finishGather`、`tickTutorial`、`getHudData`）
- **涉及模块**：采集 / 教学提示 / HUD
- **触发条件**：在采集教学提示显示期间完成一次采集。
- **根因**：`finishGather` 未清空活跃教学提示、未标记 `gather` 已学、未设置冷却；下一帧教学 tick 重新显示旧提示；HUD 交互提示未在完成当帧刷新。
- **影响范围**：采集后旧 E 提示/教学小笺仍挂在屏幕上；背包计数显示滞后。
- **修复方案**：`finishGather` 无条件清空教学提示、标记 `gather` 已学并设置 4 s 冷却；采集完成即时刷新交互提示与 HUD（`hudTimer=1`）。
- **是否已修复**：✅ 是
- **回归测试**：`phase15-e2e` C4（采摘后教学提示清除）、C5（旧 E 提示消失）、C6（背包计数即时更新）。

### P15-13 [P2] 旅途小笺自动隐藏后无冷却、位置居中、在采集/休息/死亡/治疗中也弹出 → 连续弹出遮挡中央视野　`[反馈 D]`
- **涉及文件**：`src/game/app.ts`（`tickTutorial`、`tutorialCooldownUntil`）、`src/style.css`（`.tutorial-hint`）
- **涉及模块**：教学提示 / UI 布局
- **触发条件**：连续触发多个教学提示；或处于采集/休息通道、死亡、治疗期间。
- **根因**：自动隐藏后冷却过短/缺失，展示时长偏长；提示框位置在屏幕中央；通道状态未抑制提示。
- **影响范围**：遮挡中央视野与目标卡，连续弹窗打断操作。
- **修复方案**：自动隐藏后冷却 16 s、展示时长 6.5 s；`gathering/resting/死亡/治疗` 中不弹；桌面端移到左侧（`left:28px; bottom:132px; width:min(310px, calc(100vw - 56px))`，动画 `tutorialNoteInLeft`），矮屏（`max-height:560px`）移到右下（`right:10px; bottom:84px; width:min(210px, 34vw)`）。
- **是否已修复**：✅ 是
- **回归测试**：`phase15-e2e` C1/C4 + 5 分辨率布局检查（`layout hud/title` 10 项，确认不遮挡目标卡/血条/按钮）。

### P15-14 [P2] 开局双目标冲突：HUD 目标卡（旧信标）与任务追踪条（主线/委托）同时显示 + 旧信标 pip 残留　`[反馈 D]`
- **涉及文件**：`src/game/app.ts`（`getHudData`）、`src/game/ui.ts`（`HudData.showBeaconPips`、`updateHUD`）
- **涉及模块**：HUD / 任务引导
- **触发条件**：新档开局、主线未开始、在星岚驿接到旧三件委托时。
- **根因**：`getHudData` 的目标卡数据来自旧“信标”目标函数，而 Phase 14 的主线/委托引导来自 quest tracker；两条来源并存；`.pip` 行始终显示。
- **影响范围**：开局同时看到“激活星辉信标”和“与岑岚交谈/今日委托”两个目标。
- **修复方案**：`getHudData` 在主线未开始、非霜垣、非 `main-04` 待接、且尚无信标进度（`activatedBeacons` 为空且未完成星门）时，目标卡直接复用 quest tracker 的 title/step+guidance；新增 `HudData.showBeaconPips`，`ui.updateHUD` 控制 `#objective-pips` 显隐，仅信标/星门目标时才显示旧 pips；主线进行中/霜垣/main-04 待接态显式关闭。点亮任意信标或完成星门后恢复旧信标目标与 pips（保留 Phase 03 信标流程；初版范围过宽曾使 `browser-phase06-regression` 5 项失败，已收窄并复测 173/173）。
- **是否已修复**：✅ 是
- **回归测试**：`phase15-e2e` D1（目标卡标题与追踪条一致、无旧 pip）；5 分辨率布局检查；历史 `phase13-full-run`（旧委托→主线映射）、`first-hour-audit-phase12` 与 `browser-phase06-regression` 173/173（HUD 1/3 → 回星门 → 星门已苏醒 → 恢复 3/3 与 4 pips）回归。

### P15-15 [P2] 最近目标缺少方向箭头　`[反馈 D]`
- **涉及文件**：`src/game/app.ts`（`computeMinimapObjective`、`updateObjectiveCompass`、`updateHUDNow`）、`src/game/ui.ts`（`updateObjectiveCompass`）、`index.html`（`#objective-compass`）、`src/style.css`
- **涉及模块**：HUD / 导航
- **触发条件**：游玩中需要找到当前最近目标（今日委托 / 主线指引 / 信标 / 星门）。
- **根因**：HUD 只有“最近目标：… · 约 N m”文字，没有相对玩家朝向的方向指示。
- **影响范围**：找路成本高（用户反馈）。
- **修复方案**：新增顶部罗盘 `#objective-compass`（▲ 箭头 + 目标标签）；`computeMinimapObjective()` 产出带 label 的单一最近目标；`updateObjectiveCompass()` 用屏幕相对角 `atan2(fx*dz - fz*dx, fx*dx + fz*dz)` 旋转箭头；距离 < 2.5 m 自动隐藏；仅一个箭头不堆标记。
- **是否已修复**：✅ 是
- **回归测试**：`phase15-e2e` D2（出生点罗盘可见且带方向标签文字）；5 分辨率布局检查（罗盘不与其他面板重叠）。

### P15-16 [P2] 小地图可读性差（压暗过强、玩家/目标箭头不醒目）　`[反馈 D]`
- **涉及文件**：`src/game/minimap.ts`、`src/style.css`（`.minimap-shell`）
- **涉及模块**：小地图 / UI
- **触发条件**：常驻 HUD 小地图。
- **根因**：边缘渐变压暗系数过高，玩家箭头细小无底，目标边缘箭头与外圈不突出。
- **影响范围**：小地图难以辨认方向与目标。
- **修复方案**：边缘渐变压暗 0.62→0.42；玩家箭头加大并加暗底；外圈加粗（0.82 / 4 px）；目标边缘箭头加大半径并加暗圆底（`rimRadius = center - 19`）；`.minimap-shell` 204 px、加粗边框；矮屏 118 px。
- **是否已修复**：✅ 是
- **回归测试**：`phase15-e2e` 5 分辨率 HUD 布局检查（尺寸/无重叠/可点击）+ 截图 `phase15-hud-*.png`。

### P15-17 [P2] NPC 名牌不够醒目　`[反馈 D]`
- **涉及文件**：`src/game/app.ts`（`updateNpcNameplatesNow`）、`src/game/ui.ts`（`updateNpcNameplates`、`NpcNameplateView`）、`index.html`（`#npc-nameplates`）、`src/style.css`
- **涉及模块**：HUD / NPC
- **触发条件**：靠近 NPC（24 m 内且在屏幕内）。
- **根因**：NPC 头顶没有 HTML 名牌投影，可读性差。
- **影响范围**：难以分辨 NPC 与位置。
- **修复方案**：新增 `#npc-nameplates` 与 3 位 NPC 的头顶投影名牌（`walkableHeightAt + 2.5`，24 m 内且屏幕内才显示，随 `updateHUDNow` 刷新），加粗字体+暗底描边。
- **是否已修复**：✅ 是
- **回归测试**：`phase15-e2e` D3（靠近岑岚可见名牌且文本正确）；`pages-phase15-live-probe` 线上同名检查。

### P15-18 [P2] 640×400 HUD 面板相互遮挡；800×500 标题页底部文字与画质卡重叠　`[反馈 E]`
- **涉及文件**：`src/style.css`（`@media (max-height:560px)` 块）
- **涉及模块**：HUD / 标题页 / 响应式布局
- **触发条件**：窗口高度 ≤ 560 px（640×400、800×500 等）。
- **根因**：HUD 面板与标题页按桌面尺寸固定定位，无矮屏适配；标题页内容高度超过视口。
- **影响范围**：矮屏/小窗口下 HUD 相互遮挡、标题页文字与画质卡重叠导致不可读/难点。
- **修复方案**：`@media (max-height:560px)` 紧凑布局（宽度自适应，不写死单一分辨率坐标）：隐藏次要面板/辅助说明（`.proficiency*`、`.controls-hint`、`.locale-sub`、`.title-ornament`、`.btn-sub`、画质卡小字），收紧 HUD 左/右/下与 minimap（118 px），教学提示移到右下，标题页压缩并允许 `overflow-y: auto`；主要按钮与关键信息优先保留。
- **是否已修复**：✅ 是
- **回归测试**：`phase15-e2e` 10 项布局检查：640×400、800×500、1024×768、1280×720、1920×1080 的标题页与 HUD 均无重叠、关键按钮 `elementFromPoint` 命中可点击；证据截图 `docs/evidence/phase15-{title,hud}-*.png`。

### P15-19 [P2] 重开流程依赖浏览器原生 `window.confirm`，嵌入式浏览器可能不可用　`[反馈 F]`
- **涉及文件**：`src/game/app.ts`（`onStartNew`、`beginNewJourney`）、`src/game/ui.ts`（`showConfirm`/`showConfirmDialog`/`settleConfirm`）、`index.html`（`#confirm-dialog`）、`src/style.css`
- **涉及模块**：重开流程 / UI
- **触发条件**：已有存档时在标题页点击开始新游戏。
- **根因**：使用 `window.confirm`，在部分嵌入式 WebView/受限环境被禁用或静默返回，且无后果说明与误触保护。
- **影响范围**：重开不可用或误触直接覆盖存档。
- **修复方案**：全 `src/` 移除原生 confirm/alert/prompt；`ui.showConfirm(options)` 返回 `Promise<boolean>`，渲染 `#confirm-dialog`（标题「覆盖当前存档？」、正文说明会清除的内容且无法恢复、按钮「覆盖并重新开始」/「保留存档」）；默认聚焦取消按钮；Esc 在 capture 阶段取消（不触发暂停）；点遮罩取消；Enter 仅在焦点位于确认键时生效；`onStartNew` 在存在已载入存档缓存时先弹确认，取消则保持标题页与存档。
- **是否已修复**：✅ 是
- **回归测试**：`phase15-e2e` F1（游戏内确认框出现且 native dialog 计数 0）、F2（说明后果、默认聚焦取消）、F3（Esc 取消且保留存档、`#btn-continue` 可见）、F4（点确认进入序章并关闭面板）；`pages-phase15-live-probe` 线上重启确认检查。

### P15-20 [P3] `resetForNewGame()` 未重置 `saveAnchor`　`[审计]`
- **涉及文件**：`src/game/app.ts`（`resetForNewGame`）
- **涉及模块**：存档 / 新游戏初始化
- **触发条件**：重开新档后，在玩家首次落地前就触发存档（极短窗口：新档第一帧之前、或刚重开即死亡/覆盖层打开）。
- **根因**：`saveAnchor` 只在 `stepPlaying` 的 grounded 分支更新，`resetForNewGame` 没有把它复位到出生点。
- **影响范围**：理论上会把上一局最后的安全锚点带入新档的第一次存档（P3，触发窗口极窄）。
- **修复方案**：`resetForNewGame()` 在 `player.placeAt(START_POSITION…)` 后把 `saveAnchor` 复位为出生点坐标、朝向与相机 yaw/pitch。
- **是否已修复**：✅ 是
- **回归测试**：`phase15-e2e` F4（确认后进入新档序章）与 B 系列（存档恢复）；`npm run ci`；历史 `phase13-full-run`（新档开始主线全流程）。

### P15-21 [P3] 站在已采尽节点旁无任何交互反馈（资源耗尽状态不明确）　`[反馈 C]`
- **涉及文件**：`src/game/app.ts`（`updateInteractionPrompt`、`findDepletedResourceHint`）、`src/game/ui.ts`（`showPrompt(text, disabled)`）、`src/style.css`
- **涉及模块**：交互 / HUD / 采集
- **触发条件**：资源节点采尽后的再生冷却期间站在节点旁。
- **根因**：`updateInteractionPrompt` 在无可交互目标时直接隐藏提示，已采尽节点与“什么都没有”无法区分。
- **影响范围**：用户以为按 E 无效或提示残留；缺少“资源耗尽”反馈。
- **修复方案**：无可交互目标但靠近已采尽节点时，用置灰样式（`.interaction-prompt.disabled` 隐藏键帽）显示“X已采尽 · N 秒后再生”。
- **是否已修复**：✅ 是
- **回归测试**：`phase15-e2e` C5（采尽后旧 E 提示消失，改为置灰再生提示）。

---

## 二、残留风险（未修 / 开放 / 观察）

| 编号 | 等级 | 内容 | 现状 / 原因 | 后续动作 |
| --- | --- | --- | --- | --- |
| P15-R01 | P2 | 真人完整通关仍未发生（KI-42） | `WAITING_FOR_USER_PLAYTEST`；本轮只有自动化证据 | 用户按 `PHASE_14_PLAYTEST_GUIDE.md` 复验 A–G 修复体感并完成一次完整通关 |
| P15-R02 | P2 | 浏览器/设备覆盖（KI-43）：Safari、真实移动、低端设备、触屏未测 | 本轮仅在本地 Windows + Edge 验证 | 需要时做真机/跨浏览器专项（属 Phase 15 之后） |
| P15-R03 | P3 | 本轮未重建性能基线 | 未改渲染逻辑与资源数量；新增仅 DOM/CSS（罗盘/名牌/确认框/紧凑样式） | 如后续改动渲染再跑 `phase14-perf`/`phase15-perf`；当前 FPS 仍引用 v1.7.0 基线 |
| P15-R04 | P3 | 资源小幅残留（KI-41/44/46 观察） | Phase 14 基线 geo 596→597、tex 76→78；首屏/霜垣首次进入耗时为观察项 | 保持观察，不宣称零泄漏 |
| P15-R05 | P3 | 矮屏（640×400/800×500）观感未经真人目视 | 仅有自动化布局命中检查与截图 | 真人复验时看一眼矮屏效果 |
| P15-R06 | P3 | 历史脚本 `phase13-full-run` 的精英前摇采样存在时序波动（KI-49，仅测试脚本） | 4 次运行 2 次 61/61、2 次 60/61（缺 1 项前摇采样）；同类检查在 `phase13-special-e2e` 26/26 通过；未修改历史脚本 | 如需彻底稳定，可单独评审是否放宽该脚本的精英预观察窗口（本轮未做） |

---

## 三、历史测试的适配说明（未删除任何历史测试）

- `scripts/phase14-e2e.mjs` 第 173 行的**版本字面量**断言由 `v1.7.0` 更新为 `v1.8.0`（与 `app.ts` 结局副标题/制作名单的版本升级同步），断言逻辑与覆盖内容不变。
- `scripts/phase14-perf.mjs` 为 v1.7.0 性能基线脚本（证据 `docs/evidence/phase14-perf.json` 仍为 v1.7.0），本轮未重跑也未修改。
- 新增 `scripts/pages-phase15-live-probe.mjs`（v1.8.0 线上探针），保留 `pages-phase14-live-probe.mjs` 为历史脚本。
- 其余历史脚本（Phase 06–14 全部套件）**未改动**并已重跑，结果见 `PHASE_15_REGRESSION_REPORT.md`。
