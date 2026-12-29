# Test Report

- 测试对象：Project Everworld Phase 03-C — NPC、任务、昼夜与世界模拟（v0.5.0）
- 测试时间：2026-12-29 15:30–16:10（Asia/Shanghai；Phase 03-C E2E 最终运行 15:38:30–15:39:26；历史回归重跑 15:48:38–15:50:52；有头 perf 采样 15:44:03–15:45:24；feature push 15:56、develop/main 合并推送 15:56–15:57；远程 CI 核验 15:57–16:06）
- 测试环境：Windows；PowerShell 7.6.4；Node v22.23.2；npm 10.9.8；Microsoft Edge 159.0.4402.78；NVIDIA GeForce RTX 5060 Laptop GPU / 13th Gen Intel Core i9-13900HX / 15.7 GB RAM（JS Heap 上限 4192 MB）
- 工作目录：`E:\开放世界`
- 开发分支：`feature/phase03c-world-simulation`（基于 `develop` `d4d599a`；开发提交 `82c6d5c`、`296b6f7`、`d60376c`、`44cf512`、C5 `9f37901`）；合并与 Actions 哈希见 §7 与 `PROJECT_STATUS.md`
- 原则：以下结果均为本机实际执行输出；未执行、不可得或不可靠的数据明确标注。历史 Phase 01/02/03-A/03-B 证据文件未覆盖、未删除（`git status` 对 `phase03b-*` 零修改）。

## 1. 最终验证结果

| 步骤 | 命令 | 结果 | 实测证据 |
| --- | --- | --- | --- |
| ESLint | `npm run lint`（`npm run ci` 内） | **PASS** | 0 错误、0 警告 |
| TypeScript | `npm run typecheck` | **PASS** | `tsc --noEmit` 退出码 0 |
| Vitest | `npm run test` | **PASS** | 14 个测试文件、**142 / 142** 通过（较 03-B 新增 71 项） |
| Vite build | `npm run build` | **PASS** | 构建成功（58 modules）；主 JS 838.12 kB（gzip 230.36 kB）；CSS 33.49 kB；仅 >500 kB chunk 提示（非错误） |
| Phase 03-C E2E | `npm run smoke`（`scripts/browser-phase03c-e2e.mjs`） | **PASS** | **73 / 73** 检查通过；consoleErrors 0；`docs/evidence/phase03c-smoke.json`；18 张 `phase03c-*.png` |
| 历史回归 | `npm run regression`（`scripts/browser-phase03c-regression.mjs`） | **PASS** | **173 / 173** 通过；consoleErrors 0；`docs/evidence/phase03c-regression.json`；43 张 `phase03c-reg-*.png`（23 + 20 legacy） |
| 有头 1080p 性能采样 | `npm run perf`（`scripts/perf-phase03c.mjs`） | **PASS** | 6 阶段（idle/exploration/combat/lifeSimulation/worldSimulation/longRun 30 s）+ 14 点长时内存时间线；`docs/evidence/phase03c-perf-headed.json`；6 张有头截图 |
| 远程 CI | GitHub Actions | 见 §7 | 推送/合并后按实际核验记录 |

### 构建产物（关键）

| 文件 | 大小 | gzip |
| --- | ---: | ---: |
| `dist/index.html` | 15.02 kB | 3.99 kB |
| `dist/assets/index-*.css` | 33.49 kB | 8.18 kB |
| `dist/assets/index-*.js` | 838.12 kB | 230.36 kB |

说明：JS 较 03-B（789.23 kB / gzip 214.36 kB）增加约 48.9 kB，来自世界时间、昼夜调色、overlay、NPC 系统/对话、任务状态机、v4 存档与 UI；CSS 增加约 4.5 kB；代码拆分与按需初始化仍列入 Phase 03-D。

## 2. 单元测试（142 / 142，14 文件）

| 文件 | 数量 | 覆盖内容 |
| --- | ---: | --- |
| `tests/environment.test.ts` | 3 | WebGL2 检测、WebGPU API 存在性、非浏览器安全默认值 |
| `tests/collision.test.ts` | 4 | 无碰撞直行、圆-AABB 推出、滑移、世界边界夹紧 |
| `tests/terrain.test.ts` | 5 | 地形确定性、可行走高度与水深、路径/桥/广场高度、结构平台高度 |
| `tests/progression.test.ts` | 4 | 目标文案与完成条件、重复激活去重、未集齐拒绝、集齐后完成 |
| `tests/core.test.ts` | 12 | store 订阅/不可变提交/reset；ECS 实体、组件、query、system；属性 Modifier、减伤、暴击、伤害、攻击弧；招式表常量 |
| `tests/playerCombat.test.ts` | 9 | 三连击/重击/翻滚无敌帧/受击/死亡复活、`setMaxHp` 提升补差值/降低夹取当前 HP |
| `tests/inventory.test.ts` | 24 | 物品/配方完整性、堆叠/转移/满包、装备护符修正、缺料/原子制作、清洗 |
| `tests/worldTime.test.ts`（新增） | 10 | 初始第 1 日 17:30、时段边界（05/07/17/19:30）、跨日/多日推进、取模、timeScale 夹取、休息 120 分钟、`setWorldClock`、格式化标签、负值/NaN 防护 |
| `tests/timeOfDay.test.ts`（新增） | 9 | 17:30 精确等于 03-B 配方、白昼/黄昏/夜晚采样连续、lampFactor/starIntensity 范围、sunDirection 单位化、边界与异常输入 |
| `tests/overlay.test.ts`（新增） | 5 | 打开/互斥替换/嵌套 push/LIFO close/top/size/未知 ID 防护 |
| `tests/npcData.test.ts`（新增） | 9 | 3 NPC 定义、四时段时长总和 1440、相位进度边界、日程确定性、路径插值、活动标签、未知时间/负值归一化 |
| `tests/dialogue.test.ts`（新增） | 12 | 对话开始/推进/最后一行/选项可见性/选择跳转/结束/动态节点、接取与交付动作态、锁定选项、被拒绝/未知选项不改变状态 |
| `tests/quests.test.ts`（新增） | 20 | 初始未接取、前置解锁（ember→highland→night）、ember 采集/制作/交付/完成步骤推导、交付扣除 1 灯油、奖励幂等、满包交付 `inventory-full` 不改状态、`advanceQuestState` 投影与事件、重复交付防护、夜巡 patrol 需夜晚+提灯与三处巡查、completed 夜巡 `patrolSites` 全 true、非法 step 重置、断链 follower 降级、flags 清洗、追踪/札记条目 |
| `tests/save.test.ts`（扩至 16） | 16 | 原有 10 项 + v3→v4 迁移默认时钟/任务/NPC、保留 03-B 背包/装备/生活/战斗、v4 往返保存世界时间/任务/NPC、非法时钟夹取/取模、未知 NPC ID 过滤、损坏任务链修复（非法 step/断链/flags/patrolSites）、v4 篡改字段清洗 |
| **合计** | **142** | 较 03-B（71）新增 71 项，新增 6 个测试文件（总 14 文件） |

## 3. 真实浏览器端到端测试（无头 Edge）

### 3.0 Phase 03-C 专用 E2E（`npm run smoke`，73 / 73）

- 脚本：`scripts/browser-phase03c-e2e.mjs`；证据：`docs/evidence/phase03c-smoke.json`（`passed=true`、73 checks、failed 0、consoleErrors 0、keySnapshots 15 组）；浏览器：Playwright Core 1.66.1 启动本机 Edge 159.0.4402.78，headless，1440×900。
- 与历史回归分离：E2E 从全新存档开始走完整三任务链；回归脚本 `scripts/browser-phase03c-regression.mjs` 专注 Phase 02/03-A/03-B 既有流程。

| 模块 | 实测结论（均来自 JSON 逐项 checks） |
| --- | --- |
| 初始/时钟/NPC | 快照 `phase03c-world-simulation`；初始 `第 1 日 · 17:30 · 黄昏`，HUD 时钟可见带文字；3 位 NPC 全部存在于 `npcs[]` 与共享 ECS（`ecsEntities=15`）；`keeper` 黄昏在驿火旁歇息、姿态有限确定；环境 `phase=dusk` 使用昼夜采样；探索时世界时钟推进 |
| 札记 + overlay 互斥 | 真实 `L` 打开任务札记，列出三条委托及锁定状态；打开期间世界时钟冻结；`Esc` 关闭并恢复 `playing` 与时钟推进；HUD 追踪显示待接取“驿火重燃” |
| 对话交互 | 靠近岑岚提示“交谈”；真实 `E` 打开对话且世界时间冻结；对话中按 `B` 不打开背包（互斥）；最后一行出现选项；点击“接下委托”只激活一次 `ember`，`npcs.talked.keeper` 仅 +1；关闭对话恢复探索，追踪切换为进行中采集步骤 |
| 采集/制作事务 | 连点 `E` 只成功采集一次星辉草（草 +2、节点耗尽写 `readyAt`）；采集沉霜木后 `ember` 步骤推进到 `craft`；工作台真实打开并暂停世界；双击制作按钮只启动并完成 1 次灯油制作、材料恰好扣一次（草 2 + 木 1），`ember` 推进到 `deliver`；`Esc` 关闭工作台 |
| 交付/奖励/解锁 | 携带灯油对话时出现“交付灯油”选项；交付后 `ember=completed`、灯油恰好扣 1、只发一次奖励药剂 ×2；追踪推进到高地待接取；接取 `highland` 后清场战斗（真实 `J` 连击）使 `highland` 转 `return`；向岑岚复命完成并只发一次灯油 ×1 + 药剂 ×1；云朔解锁夜巡委托 |
| 夜巡完整链路 | 接取 `night` 为 `prepare`；驿火真实休息回满 HP/体力、`restCount=1`、推进 2 游戏小时至 `第 1 日 19:42 夜晚` 并自动存 v4；休息后任务仍 `prepare`；真实 `B` 打开背包装备/使用灯油→提灯激活、任务转 `patrol`；`B` 关背包；巡查三处地标后 `patrolSites` 全 true、`patrolVisited=3`、任务转 `return`；HUD 追踪指向云朔 |
| 满包交付防护 | QA 填满 12/12 → 向云朔交付被拒：toast“无法交付委托 / 行囊已满，请腾出至少一个空位再交付。”，任务仍 `return`、未扣料未完成；失败交付不显示虚假感谢（仍是“三处灯火都还亮着吧？辛苦了…”并保留交付选项）；真实丢弃 1 件护符腾格后交付成功且只发一次奖励（灯油 ×1 + 药剂 ×1）；追踪与札记显示三任务均已完成（已完成 3） |
| 刷新持久化（v4） | 保存前再丢弃 1 个护符并真实采集新鲜 `herb-1`；整页刷新后标题识别 v4、摘要含 `第 1 日 19:46 夜晚`；继续后恢复三任务 completed、全部 flags、三处 patrolSites、背包堆叠（药剂 4 / 沉霜木 1 / 灯油 1 / 星辉草 2 / 护符 8）与装备状态、世界时钟（day 1 夜晚 19:46）、`restCount=1 / crafts=1 / totalGathered=6`、新鲜 `herb-1` 耗尽时间戳与提灯激活（剩余约 73.7 s）、`npcs.talked`（keeper 4 / ranger 3）；刷新期间自然过期的 `wood-1` 正常重生移除 |
| v3→v4 迁移 | 注入合法 v3 存档刷新：识别并迁移为 schema 4；时钟种子为默认第 1 日 17:30 黄昏；任务为默认未接取（追踪待接取驿火重燃）、NPC 切片默认；保留背包（药 2 / 矿 3）、护符已装备（maxHp 130/defense 9）、`life` 耗尽/计数、战斗 HP 96、已击败 marauder-1/营地状态与 `herb-1` 耗尽时间戳 |
| 篡改 v4 清洗 | 注入篡改 v4：时钟 `day 99/minute 99999/timeScale 999` → 清洗为第 3 日 10:46 白昼、`timeScale=10`；`npcs.talked` 未知 ID 被过滤，仅保留 keeper 4；损坏任务链 `ember` 非法 step 重置为 `active/collect`，后续 highland/night 断链降级未接取、奖励/巡查 flags 归零 |
| 损坏存档 | 注入损坏 v4 存档刷新：`hasCachedSave=false`、`schemaVersion=null`、标题安全回退新开局；控制台 0 错误 |
| 控制台健康 | `consoleErrors=[]`，无 pageerror |

### 3.1 历史回归（`npm run regression`，173 / 173）

- 脚本 `scripts/browser-phase03c-regression.mjs`（由 Phase 03-B `browser-smoke.mjs` 派生，独立证据前缀）；证据 `docs/evidence/phase03c-regression.json`（`passed=true`、173 checks、43 张截图、consoleErrors 0）。
- Phase 02 全流程（标题→序章→探索/疾行/跳跃/视角→三信标与星门→暂停/存档/声音→刷新恢复）保持通过；截图 23 张 `phase03c-reg-*.png`，未覆盖 `phase02-*`。
- Phase 03-A 全流程（F3 性能面板、营地 3 敌警觉、真实近战命中、重击、翻滚无敌帧与位移、J 三连清场、自动存档、刷新恢复战斗、致死倒地与重生）保持通过。
- Phase 03-B 全流程（12 格背包开关/选择/使用/装备/卸下/丢弃、7 节点采集与中断/连点/重生、工作台缺料/满包/重复制作、药剂/灯油/护符效果、休息点、满包边界、死亡/攻击冲突、刷新恢复、v2→v4 迁移）保持通过；20 张生活截图另存 `phase03c-reg-legacy-*.png`，未覆盖 `phase03b-*`。
- 历史证据校验：重跑回归后 `git status -- docs/evidence/phase03b-*` 为空，旧 Phase 03-B 的 48 张 PNG 与 JSON 未改动。

### 3.2 测试辅助披露（QA helper）

- Phase 03-C E2E 仅使用以下 `window.__EVERWORLD__` 辅助布置边界/缩短赶路：`teleport`、`teleportToNode`、`teleportToStation`、`teleportToNpc`、`teleportNearEnemy`、`grantItem`（填满背包/布景材料）、`resetEnemies`、`setPlayerHp`、`saveNow`、`getSnapshot`；历史回归沿用其既有辅助（`teleportToBeacon/Gate/Camp`、`damagePlayer`、`resetResources` 等）。
- 核心玩法路径全部走真实键盘/鼠标 + DOM：`E` 交谈/采集/工作台/休息、`Space`/`Enter` 推进对话、鼠标点击选项与接取/交付、`B` 开关背包与点击使用/装备/丢弃、`L` 开关札记、`Esc` 关闭面板、点击制作（含双击）、真实 `J` 战斗连击、真实 `W` 移动、真实整页刷新恢复；未用 QA 直接改任务阶段/奖励/背包结果伪造流程。
- E2E 的 v3/v4 迁移与篡改测试通过向浏览器 IndexedDB + localStorage 注入存档数据后刷新完成（验证真实解析/迁移/清洗路径）；性能采样 `perf-phase03c.mjs` 使用 `setWorldTime/setTimeScale/teleportToNpc/teleportNearEnemy/grantItem/resetEnemies/setPlayerHp` 布景，所有帧统计来自可见窗口真实 rAF 与渲染器。

### 3.3 截图证据清单（`docs/evidence/phase03c-*.png`，67 张）

- **Phase 03-C 功能 E2E（18 张）**：`phase03c-title.png`、`phase03c-questlog-initial.png`、`phase03c-dialogue-keeper.png`、`phase03c-gathering-herb.png`、`phase03c-workbench-crafting.png`、`phase03c-workbench-crafted.png`、`phase03c-dialogue-ember-turnin.png`、`phase03c-camp-cleared.png`、`phase03c-quest-night-accepted.png`、`phase03c-resting.png`、`phase03c-inventory-lampoil.png`、`phase03c-night-patrol.png`、`phase03c-dialogue-night-turnin.png`、`phase03c-questlog-complete.png`、`phase03c-title-continue.png`、`phase03c-restored.png`、`phase03c-v3-migrated.png`、`phase03c-v4-sanitized.png`。
- **历史回归（43 张）**：23 张 `phase03c-reg-*.png`（Phase 02 主线 + Phase 03-A 战斗/恢复，文件名与 Phase 03-B 回归对应）+ 20 张 `phase03c-reg-legacy-*.png`（Phase 03-B 生活循环/满包/迁移回归）。
- **有头 1080p 性能采样（6 张）**：`phase03c-perf-1080p.png`（长跑后 F3 面板）、`phase03c-headed-explore.png`、`phase03c-headed-combat.png`、`phase03c-headed-life.png`、`phase03c-headed-dialogue.png`、`phase03c-headed-questlog.png`。
- 历史证据：`phase03b-*`（48 张 + 2 JSON）、`phase03a-*`、`phase02-*`、`phase01-*` 均保持未修改。

## 4. 有头真实渲染性能采样（`npm run perf`）

- 时间：2026-12-29 15:44:03–15:45:24（Asia/Shanghai）；证据：`docs/evidence/phase03c-perf-headed.json`（`passed=true`、`headless=false`、`consoleErrors=[]`）；脚本 `scripts/perf-phase03c.mjs`（约 81 s）。
- 方式：Playwright Core 启动**可见** Edge 窗口（`headless:false`），viewport 1920×1080、deviceScaleFactor 1；GPU 参数 `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist --enable-webgl`，禁用背景节流。
- GPU：`ANGLE (NVIDIA, NVIDIA GeForce RTX 5060 Laptop GPU (0x00002D19) Direct3D11 vs_5_0 ps_5_0, D3D11)`，WebGL 2.0；浏览器 Edge `159.0.4402.78`。
- 采样阶段：`idleOverview` 5 s 默认黄昏 → `exploration` 6 s Shift+W/S → `combat` 7 s J/K/F 对 marauder-1 → `lifeSimulation` 12 s 采集 herb-1/工作台制作药剂/背包开关/休息 → `worldSimulation` 11 s 设置 21:00 夜晚/NPC 对话/札记/三处巡查真实移动 → `longRun` 30 s 混合移动/战斗/翻滚，世界时钟 10×（允许最大值）从 04:30 自动推进到 ~08:30，跨越 `night → dawn → day`；每阶段 `resetPerf(false)` 隔离，每 2 s 记录 Heap/帧率/调用/三角面/世界分钟/NPC 移动数时间线。

### 4.1 首帧与能力

| 指标 | 实测值 | 说明 |
| --- | ---: | --- |
| 场景加载 `sceneLoadMs` | **2144.5 ms** | `boot()` 开始至首帧 `composer.render` 完成；较 03-B 2645.7 ms 回落约 501 ms，仍高于 03-A 1825 ms；列入 03-D 优化 |
| 导航到可玩 `wallTimeToPlayingMs` | 4721 ms | `page.goto` → 标题 → 点击开始 → 跳过序章 → `mode=playing`（含网络加载/输入等待，不等同 sceneLoadMs） |
| GPU 帧时间 | `null` | `gpuTimerSupported=false`，Edge 159/驱动未暴露 `EXT_disjoint_timer_query_webgl2`，不估算 |
| GPU 显存 | `null` | WebGL 无可靠显存查询接口；JSON `notes` 明确标注，不以估算代替 |
| JS Heap 上限 | 4192 MB | 浏览器 `performance.memory.jsHeapSizeLimit` |

### 4.2 分阶段结果

| 阶段（时长） | 样本帧 | fps | 帧间隔 均值 / p95 | CPU JS 均值 / p95 | render 均值 / p95 | Draw calls | 三角面 | Points | 几何/纹理 | Heap 末值 |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | --- | ---: |
| idleOverview（5 s 广场默认黄昏） | 1133 | 226.6 | 4.54 / 8.3 ms | 3.74 / 6.3 ms | 3.49 / 5.9 ms | 1180 | 763,140 | 260 | 490 / 28 | 33.41 MB |
| exploration（6 s 疾行） | 1416 | 235.3 | 4.17 / 4.3 ms | 1.75 / 2.2 ms | 1.54 / 1.9 ms | 601 | 421,360 | 260 | 490 / 28 | 33.13 MB |
| combat（7 s J/K/F 战斗） | 1547 | 220.9 | 5.06 / 4.3 ms | 1.64 / 2.1 ms | 1.43 / 1.8 ms | 540 | 413,818 | 260 | 498 / 29 | 24.73 MB |
| lifeSimulation（12 s 采集/制作/背包/休息） | 2694 | 224.3 | 4.17 / 4.3 ms | 2.09 / 2.5 ms | 1.88 / 2.3 ms | 657 | 421,148 | 260 | 526 / 29 | 22.55 MB |
| worldSimulation（11 s 夜晚/对话/札记/巡查） | 2530 | 229.7 | 4.17 / 4.3 ms | 1.44 / 1.7 ms | 1.23 / 1.5 ms | 400 | 404,228 | 260 | 528 / 29 | 24.11 MB |
| longRun（30 s 混合 + 跨时段） | 7202 | 240.0 | 4.17 / 4.3 ms | 2.12 / 2.5 ms | 1.89 / 2.2 ms | 611 | 417,330 | 260 | 528 / 29 | 22.44 MB |

- 与 03-B 对比（同机、同为 Playwright 驱动的有头 1080p）：03-B 217–240 fps → 03-C 221–240 fps；CPU JS p95 2.2–3.7 → 1.7–6.3 ms（idle 首测较高、其余 ≤2.5 ms）；render p95 2.1–3.4 → 1.5–5.9 ms；**`idleOverview` Draw Calls 394 → 1180、三角面 402,614 → 763,140**（默认黄昏视角同时进入新增 NPC、夜间灯柱/石灯/亭灯与相关结构，且首测包含初始帧阶段；其余阶段 calls 400–657、三角面 40.4–42.1 万）。帧率没有明显退化，但 Draw Calls 上升已列 Phase 03-D 优化项，不掩饰。
- 所有阶段帧间隔 p95 ≤ 8.3 ms（idle 首测；其余 4.3 ms），均值 4.17–5.06 ms，远低于 60 FPS 的 16.67 ms 帧预算；GPU timer/显存不可得。
- 说明：本机为 RTX 5060 Laptop + i9-13900HX 高性能独显，以上不能外推到低端核显；Playwright 脚本驱动不等同于真实人工自由游玩；F3 面板关闭期间采样。

### 4.3 长时运行内存（30 s，longRun，跨夜晚→黎明→白昼）

| 指标 | 值（MB） |
| --- | ---: |
| `heapTrendMb` 首个 ≥1 s 采样 | 24.11 |
| 末尾采样 | 29.31 |
| 最小值 | 19.93 |
| 最大值 | 31.35 |
| 净变化 | **+5.20 MB**（GC 锯齿，无单调增长信号） |
| 额外 2 s 时间线（14 点）范围 | 20.1 – 33.13 |

- 14 点时间线（atSeconds / heapMb / worldMinute / phase / npcsMoving）：2.1 s 31.27 / minute 291 / night / 0 → 4.1 s 20.10 / 311 / dawn / 3 → 8.3 s 21.96 / 354 / dawn / 3 → 12.4 s 21.34 / 394 / dawn / 2 → 16.5 s 20.12 / 435 / day / 1 → 24.7 s 23.76 / 517 / day / 0 → 28.9 s 28.64 / 559 / day / 0；fps 全程 240，calls 552–634，三角面 41.1–42.2 万。
- 说明：Heap 在 20–33 MB 区间锯齿波动，末值高于首值属于 GC 周期相位，未见持续单向增长；30 s 时长短于分钟级稳定性要求，Phase 03-D 将延长到 ≥60 s 并覆盖更多场景切换。

## 5. 首次失败、根因与修复记录

| 现象 | 根因 | 修复与复验 |
| --- | --- | --- |
| Phase 03-C E2E 首跑 68/72 | 期望误判：wood 节点实际产 2（脚本写 1）、制作后余 1 木（脚本写 0）、完成后 night `patrolSites` 被持久化清洗为 false、持久化前 herb 重生时间已过期 | 脚本修正产量/余量期望；`sanitizeQuests` 对 completed night 强制 `patrolSites` 全 true 并补单测；保存前重新采集新鲜 herb-1；复跑 73/73 |
| 复跑 55/55 后 fatal：等待 `totalGathered` 增长超时（592 行） | 夜巡交付奖励后背包重新 12/12 满，脚本再采 herb-1 被满包规则正确拒绝 | 脚本真实打开背包再丢弃 1 个护符腾格（新增断言 `usedSlots=11`）再采集；复跑 73/73 |
| 随后 72/73：刷新后 depleted 断言失败 | 存档时 `wood-1` 耗尽时间戳仍在 18 s 窗口内，但整页刷新耗时约 5.6 s 后过期，引擎按规则移除并重生，非缺陷 | 断言改为“新鲜 `herb-1` 时间戳精确恢复；刷新后 depleted 项均为存档内相同时间戳的子集；过期节点正常移除；提灯/`totalGathered` 保留”；复跑 73/73 |
| 回归脚本改写 20 张旧 `phase03b-*.png` | `browser-phase03c-regression.mjs` 的生活段截图名未从源脚本改名 | 全部改为 `phase03c-reg-legacy-*.png` 并重跑 173/173；`git status` 确认 `phase03b-*` 零改动；旧文件已从 git 恢复原版 |
| 有头 perf 首版 longRun 只停在夜晚 | 10× 上限下从 20:00 起跑 30 s 仅到 00:00，未跨时段 | 改为从 04:30 起跑，30 s 内真实覆盖 `night → dawn → day`、NPC 日程切换（移动数 0–3）；重跑完整采样写入最终 JSON |
| C3 编译/测试问题 | 碰撞模块导入路径、残留旧函数与重复函数、对话测试最后一行选项 | 路径改为 `../core/collision`，清理残留函数，修正测试断言后整体通过 |

## 6. 未验证 / 不可夸大项

| 项目 | 状态 | 说明 |
| --- | --- | --- |
| GPU 帧时间 | 不可得（`null`） | 驱动未暴露 `EXT_disjoint_timer_query_webgl2`；未用估算替代 |
| GPU 显存 | 不可得（`null`） | WebGL 无可靠接口 |
| 低端硬件/核显 1080p 60 FPS | 未验证 | 仅 RTX 5060 Laptop 实测；需更多设备矩阵 |
| 60 s+ 长时内存与真实人工游玩性能 | 未验证 | 已做 30 s 有头长跑（20–33 MB 锯齿无单调增长）；Phase 03-D 延长 |
| 最终美术品质 | 未达 | NPC/夜间灯具/资源节点仍为统一暮色风格程序化模型；GLB/PBR 高品质资产未接入（管线与调研就绪） |
| NPC 对话/任务/昼夜手感与平衡 | 待用户体验 | 时间流速 0.8 分/秒、休息 +2 h、三任务奖励与步骤为首版基线；自动测试只证明规则/状态/流程正确 |
| 天气/季节、关系/声望、经济/商店、任务失败分支 | 未实现 | 不在 Phase 03-C 范围（后续阶段） |
| Firefox / Safari / 移动端 / 触控 | 未验证 | 本阶段只验证 Windows Edge 159 无头 + 有头 |
| GitHub Pages 在线部署 | 未配置 | 待后续阶段（Phase 07 或经确认提前） |

## 7. GitHub 与 Actions 核验

- 仓库：`ghjxyc/Project-Everworld`（Public，id `1516072932`）。
- 历史：Phase 02/03-A/03-B 的 Actions 均成功（详见历史记录与 `PROJECT_STATUS.md`）。
- Phase 03-C：开发分支 `feature/phase03c-world-simulation`（基于 `develop` `d4d599a`）：
  - 开发提交：`82c6d5c`（C1 世界时间核心与存档 v4）→ `296b6f7`（C2 昼夜环境）→ `d60376c`（C3 overlay/NPC/对话）→ `44cf512`（C4 任务链/奖励/札记）→ `9f37901`（C5 验证修复、脚本/证据、版本 0.5.0、文档；90 files changed，+14455/-366）。feature 分支已推送到 `origin/feature/phase03c-world-simulation`（工作流仅监听 `push`/`pull_request` 到 main/develop，feature push 不单独触发 run）。
  - `feature/phase03c-world-simulation` → `develop`：`--no-ff` 合并提交 **`74c9671`** 并推送；GitHub Actions **CI #15**（run id `52477101787`，event `push`，branch `develop`，sha `74c9671`）→ **completed / success**（attempt 1；耗时约 30 s）。
  - `develop` → `main`：`--no-ff` 合并提交 **`d07a68e`** 并推送；GitHub Actions **CI #16**（run id `52477133175`，event `push`，branch `main`，sha `d07a68e`）→ **completed / success（run_attempt 2）**。说明：attempt 1 在 GitHub 托管 runner 上 `Checkout` 步骤停滞约 8 分钟，经 GitHub API 取消后重跑（`rerun`）；attempt 2 中 Setup job / Checkout / Set up Node.js / Install dependencies / Lint, type-check, test, and build / Post setup / Post checkout / Complete 全部 success，运行时间 2026-12-29 08:05:07–08:05:27 UTC（16:05:07–16:05:27 CST）。该次停滞发生在远程 runner 基础设施阶段，非代码/依赖失败，本地与 develop 同一代码已通过。
  - 收尾：本次纯文档提交记录远程哈希与 Actions 结果并推送 `main`，触发 CI #17（仅文档变更，不修改代码/证据/脚本）；其结果在最终阶段回复中按实际核验说明。
- 敏感信息：提交前执行 `git diff --cached --check`（修正 `package.json`/`package-lock.json` 末尾多余空行后清零）与密钥模式扫描（`ghp_*`、`github_pat_*`、`sk-*`、`AKIA*`、`PRIVATE KEY`），`NO_SECRET_MATCHES`；未提交 `.env`、令牌、密码或本机凭证。

### 最终核验

- 本地质量门：`npm run ci` 退出码 0（ESLint 0 / tsc 0 / Vitest 14 文件 142 通过 / Vite 构建 58 modules、JS 838.12 kB gzip 230.36 kB）；`npm run smoke` 73/73 通过（consoleErrors 0）；`npm run regression` 173/173 通过（consoleErrors 0）；`npm run perf` 6 阶段通过（consoleErrors 0，`headless=false`，GPU timer/显存 `null`）。
- Git 状态：`feature/phase03c-world-simulation` = `9f37901`、`develop` = `74c9671`、`main` = `d07a68e`，推送后与 `origin/*` 一致；历史 `phase03b-*` 及更早证据在 `git status` 中无修改/删除，仅新增 `phase03c-*`（67 张 PNG + 3 份 JSON）。
- GitHub Actions：#15（develop `74c9671`）success；#16（main `d07a68e`，attempt 2）success；收尾纯文档提交触发的 #17 以最终回复实际核验为准。
- 已知待办：`idleOverview` Draw Calls 1180、单 chunk 838.12 kB、`sceneLoadMs` 2144.5 ms、GPU 帧时间/显存 `null`、长时采样仅 30 s、程序化美术未替换——详见 `KNOWN_ISSUES.md` 与阶段汇报。