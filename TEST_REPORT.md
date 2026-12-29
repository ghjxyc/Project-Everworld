# Test Report

- 测试对象：Project Everworld Phase 03-B — 背包、采集、制作与生活模拟（v0.4.0）
- 测试时间：2026-12-29 13:55–14:40（Asia/Shanghai；perf 采样 14:27–14:28，最终 smoke 14:31–14:33）
- 测试环境：Windows；PowerShell 7.6.4；Node v22.23.2；npm 10.9.8；Microsoft Edge 159.0.4402.78；NVIDIA GeForce RTX 5060 Laptop GPU / 13th Gen Intel Core i9-13900HX / 15.7 GB RAM（JS Heap 上限 4192 MB）
- 工作目录：`E:\开放世界`
- 开发分支：`feature/phase03b-inventory-life`（基于 `develop` `686dddb`；代码/测试/证据提交 `992e9e3`，文档提交见 `git log`）；合并与 Actions 哈希见 `PROJECT_STATUS.md` 与本文件 §7
- 原则：以下所有结果均为本机实际执行输出；未执行、不可得或不可靠的数据明确标注。历史 Phase 01/02/03-A 证据文件未覆盖、未删除。

## 1. 最终验证结果

| 步骤 | 命令 | 结果 | 实测证据 |
| --- | --- | --- | --- |
| ESLint | `npm run lint`（`npm run ci` 内） | **PASS** | 0 错误、0 警告 |
| TypeScript | `npm run typecheck` | **PASS** | `tsc --noEmit` 退出码 0 |
| Vitest | `npm run test` | **PASS** | 8 个测试文件、**71 / 71** 通过（较 03-A 新增 30 项） |
| Vite build | `npm run build` | **PASS** | 构建成功（51 modules）；主 JS 789.23 kB（gzip 214.36 kB）；CSS 28.95 kB；仅 >500 kB chunk 提示（非错误） |
| 无头 Edge 端到端冒烟 | `npm run smoke` | **PASS** | **173 / 173** 检查通过；console errors 0；page errors 0；`docs/evidence/phase03b-smoke.json` |
| 有头 1080p 性能采样 | `npm run perf` | **PASS** | 5 阶段（idle/exploration/combat/lifeSimulation/longRun 24 s）+ 长时时间线；`docs/evidence/phase03b-perf-headed.json` |
| 远程 CI | GitHub Actions | 见 §7 | 推送/合并后核验（lint → typecheck → test → build） |

### 构建产物（关键）

| 文件 | 大小 | gzip |
| --- | ---: | ---: |
| `dist/index.html` | 12.58 kB | — |
| `dist/assets/index-*.css` | 28.95 kB | — |
| `dist/assets/index-*.js` | 789.23 kB | 214.36 kB |

说明：JS 较 03-A（730.91 kB / gzip 195.44 kB）增加约 58.3 kB，来自物品/背包/采集合成/生活站点/存档 v3 与背包工作台 UI；代码拆分与按需初始化仍列入 Phase 03-D。

## 2. 单元测试（71 / 71，8 文件）

| 文件 | 数量 | 覆盖内容 |
| --- | ---: | --- |
| `tests/environment.test.ts` | 3 | WebGL2 检测、WebGPU API 存在性、非浏览器安全默认值 |
| `tests/collision.test.ts` | 4 | 无碰撞直行、圆-AABB 推出、滑移、世界边界夹紧 |
| `tests/terrain.test.ts` | 5 | 地形确定性、可行走高度与水深、路径/桥/广场高度、结构平台高度 |
| `tests/progression.test.ts` | 4 | 目标文案与完成条件、重复激活去重、未集齐拒绝、集齐后完成 |
| `tests/save.test.ts`（+4） | 10 | 原有 6 项 + v2→v3 迁移补默认背包/生活数据、v3 往返保留背包/装备/耗尽节点/灯油/计数、非法背包槽位/超堆叠/过期耗尽时间清洗、损坏/其他版本拒绝 |
| `tests/core.test.ts` | 12 | store 订阅/不可变提交/reset；ECS 实体、组件、query、system；属性 Modifier、减伤、暴击、伤害、攻击弧；招式表常量 |
| `tests/playerCombat.test.ts`（+2） | 9 | 原有 7 项 + `setMaxHp` 提升补差值/降低夹取当前 HP，死亡保持 0 |
| `tests/inventory.test.ts`（新增） | 24 | 物品定义完整性（6 物品/3 配方/图标/堆叠）；空背包初始化；添加/合并堆叠/跨槽；满包拒绝与部分溢出报告；非法数量/未知物品；移除/消耗/丢弃；装备护符修正（防御 +3、生命上限 +10）与从满包装备不溢出、卸下回包；非法槽位/非装备物品拒绝；配方缺料校验（含灯油链式依赖）；`craftItem` 原子扣料与产物生成、满包/缺料失败不改状态；重复扣料保护；`sanitizeInventory` 清洗未知物品、负数、超堆叠、非法护符 |
| **合计** | **71** | 较 03-A（41）新增 30 项 |

## 3. 真实浏览器端到端冒烟（无头 Edge，173 / 173）

- 脚本：`scripts/browser-smoke.mjs`
- 证据：`docs/evidence/phase03b-smoke.json`（`passed=true`、173 checks、failures 0、consoleErrors 0、43 张截图路径、keySnapshots）、43 张阶段截图 + 5 张有头 perf 截图，共 48 张 `phase03b-*.png`
- 浏览器：Playwright Core 1.66.1 启动本机 Edge 159.0.4402.78，headless，1440×900，启动参数 `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist --enable-webgl --enable-unsafe-swiftshader`
- 渲染环境（快照实测）：ANGLE NVIDIA GeForce RTX 5060 Laptop GPU（D3D11），WebGL 2.0；首帧 `colliders=146`、`calls=1046`、`triangles=755616`、`ecs=12`

### 3.1 历史回归（Phase 01/02/03-A）

- Phase 02 全流程（标题 → 序章 → 探索/疾行/跳跃/视角 → 三信标与星门 → 暂停/存档/声音 → 刷新继续恢复）全部保持通过；旧截图另存 `phase03b-reg-*.png`（23 张），未覆盖 `phase02-*`。
- Phase 03-A 全流程（F3 性能面板、营地 3 敌警觉、真实敌人近战命中、K 重击、F 翻滚无敌帧与位移、J 三连击杀 3 敌、营地清场与自动存档、刷新恢复战斗状态、致死倒地与重生重置）全部保持通过；存档版本断言由 2 更新为 3。
- 03-A 敌人首击采样由固定等待改为“等待 HP 首次下降后 30 ms 取快照”，得到单次近战伤害：无护符 120→111（9），有护符 130→122（8），客观验证护符防御减伤。

### 3.2 Phase 03-B 新增检查（核心实测结论）

| 模块 | 实测结论（均来自 JSON 逐项 checks） |
| --- | --- |
| 基线/快照 | `version=phase03b-inventory-life`；`nodes=7`、`stations=2`、共享 `ecs=12`（3 敌 + 7 节点 + 2 站点） |
| 背包 UI 开关 | 真实按 `B` 打开背包 overlay 并冻结模拟输入；再按 `B` 关闭；`Esc` 只关背包不暂停（`mode=playing`） |
| 空背包 | 渲染 12 槽全空、`0 / 12`；使用/装备/丢弃按钮均 disabled |
| 星辉草采集 | 靠近节点出现“采集 · 东径星辉草”；真实按 `E` 进入计时通道、进度推进、提示隐藏；完成后一次获得 2 个 `starlight-grass`、节点 `ready=false` 且写入 `readyAt`、HUD 更新“行囊 1 / 12 · B”、toast 显示材料与重生秒数 |
| 重复采集 | 耗尽节点连续按 `E` 无交互、无通道、不增物品 |
| 缺料制作 | 工作台 E 打开 3 配方；炼药缺矿时按钮 disabled、显示“材料不足：星铁矿石 还差 1。”；对禁用按钮强制点击（JS click）无状态变化 |
| 三类资源与全部节点 | 真实 `E` 采集 herb-1/herb-2/herb-3/ore-1/ore-2/wood-1/wood-2 共 7 节点：星辉草 6、星铁矿 3、沉霜木 4、`totalGathered=14`，全部写入耗尽时间戳 |
| 中断采集 | 采集 herb-2 中按 `W` 移动 → 通道取消、无奖励、节点未耗尽；重新 `E` 完成才获得 2 个草 |
| 节点重生 | herb-1、wood-1、ore-1 真实等待重生窗口后恢复可采并再次成功采集（`totalGathered` 从 14 → 16 → 18 → 20） |
| 制作事务 | 4 连点制作按钮：第 1 次启动、其余按钮立即 disabled 为“制作中 0%”，完成前背包不扣料；0.52 s 完成后只扣一次 2 草 + 1 矿并只生成 1 瓶药剂；`life.crafts=1`；toast/反馈“制作完成” |
| 配方链 | 用采集材料真实制作灯油（2 草 + 1 木）、第二瓶灯油、护符（2 矿 + 2 木 + 1 灯油）：`life.crafts=4`；物品详情与材料计数正确 |
| 恢复药剂 | 满 HP 使用被拒（“生命已满，无需使用恢复药剂。”）且不消耗；QA 将 HP 降至 60 后真实点击使用 → HP 105、药剂消耗、行囊与反馈刷新 |
| 灯油 | 使用后消耗 1 瓶，`lanternOilUntil=now+90s`、`lanternActive=true`；HUD 显示“✦ 提灯强化 01:30”；燃烧期间再次使用被拒且不消耗（“提灯仍在燃烧（剩余 87 秒），无需添油。”）；角色提灯 PointLight/光晕实际增强 |
| 护符与战斗 | 装备护符 → 派生 `defense 9`、`maxHp 130`；装备时 +10 生命差值入账（105→115）；背包 UI 显示“生命 115 / 130、防御 9”；真实敌人近战单次伤害 无护符 9 vs 有护符 8；卸下后护符回包、属性恢复 120/6 |
| 战斗/死亡冲突 | 按 `J` 进入攻击中按 `B` 被拒并 toast“此刻无法打开行囊”；动作结束后可开；倒地时按 `B` 被拒；重生后背包内容保留、HP 72 |
| 休息点 | 靠近驿火显示“休憩 · 驿火”；真实 `E` 进入 1.25 s 通道；完成 HP 50→130（受护符上限）、体力 100、`restCount=1`、toast 与闪光、自动写入 v3 存档（时间戳前移） |
| 刷新恢复（v3） | 修改 HP 至 70 并保存后整页刷新：标题识别 v3 存档；继续后恢复行囊（草 2 / 矿 3 / 木 2）、护符已装备、`attributes defense 9/maxHp 130`、`HP=70`、`crafts=4/restCount=1/totalGathered=20`、灯油仍激活、ore-1/wood-1 耗尽态与剩余秒数、HUD“行囊 3 / 12”“提灯强化 01:13”；背包 UI 列出保存堆叠与装备 |
| v2→v3 迁移 | 向 IndexedDB + localStorage 注入合法 v2 存档并刷新：标题摘要保留“1 / 3 座信标”；继续后 `schemaVersion=3`，保留 grove 激活、HP 88、击败 marauder-1，默认空背包/护符空/`life` 全零，派生基础属性 defense 6/maxHp 120 |
| 损坏存档 | 注入损坏存档刷新：`hasCachedSave=false`、标题提供全新开始、0 console error；新游戏得到干净空背包/默认 life/满血/3 敌存活 |
| 满包边界 | QA 填满 12 格护符 → UI `12 / 12`；真实采集被拒并 toast“背包已满”；丢弃 1 件释放槽位后采集成功再填满；满包中从背包装备护符成功且不溢出（11/12），卸下回到腾出槽位（12/12）；补入矿石后材料足够但成品无位——配方显示“行囊已满，无法放入成品”且按钮禁用，无法制作 |
| 控制台健康 | `consoleErrors=[]`，无 pageerror |

### 3.3 测试辅助披露（QA helper）

- 下列 `window.__EVERWORLD__` 辅助仅用于布置边界状态或缩短赶路：`teleportToNode`、`teleportToStation`、`resetResources`、`grantItem`、`damagePlayer`、`setPlayerHp`、`saveNow`、`teleportToCamp`、`resetEnemies`。
- 所有核心玩法动作均走真实键盘/鼠标与 DOM：`B`/`Esc` 开关背包、点击物品与使用/装备/卸下/丢弃按钮、真实 `W` 移动与 `E` 采集/打开工作台/休息、真实点击制作按钮（含 4 连点）、真实 `J` 攻击与敌人自然近战、真实刷新页面验证存档恢复；未用 QA 直接改背包/制作结果来伪造流程。

### 3.4 截图证据清单（`docs/evidence/phase03b-*.png`，48 张）

- **Phase 03-B 功能截图（20 张）**：`phase03b-inventory-empty.png`、`phase03b-node-herb-ready.png`、`phase03b-gathering.png`、`phase03b-node-herb-depleted.png`、`phase03b-workbench-shortage.png`、`phase03b-node-ore-ready.png`、`phase03b-workbench-crafting.png`、`phase03b-workbench-crafted.png`、`phase03b-inventory-item-detail.png`、`phase03b-node-wood-ready.png`、`phase03b-lantern-active.png`、`phase03b-workbench-crafted-charm.png`、`phase03b-inventory-equipped.png`、`phase03b-resting.png`、`phase03b-rested.png`、`phase03b-restored.png`、`phase03b-inventory-restored.png`、`phase03b-v2-migrated.png`、`phase03b-inventory-full.png`、`phase03b-workbench-full.png`。
- **Phase 01/02/03-A 回归截图（23 张，新文件名，不覆盖旧证据）**：`phase03b-reg-title.png`、`phase03b-reg-intro.png`、`phase03b-reg-explore.png`、`phase03b-reg-beacon-grove-approach.png`、`phase03b-reg-beacon-grove.png`、`phase03b-reg-gate-locked.png`、`phase03b-reg-beacon-pool.png`、`phase03b-reg-beacon-ridge.png`、`phase03b-reg-complete.png`、`phase03b-reg-gate-awake.png`、`phase03b-reg-title-continue.png`、`phase03b-reg-restored.png`、`phase03b-reg-perf-panel.png`、`phase03b-reg-camp-alert.png`、`phase03b-reg-enemy-strike.png`、`phase03b-reg-heavy-attack.png`、`phase03b-reg-dodge.png`、`phase03b-reg-combat-strike.png`、`phase03b-reg-enemy-defeated.png`、`phase03b-reg-camp-cleared.png`、`phase03b-reg-restored-combat.png`、`phase03b-reg-death.png`、`phase03b-reg-respawn.png`。
- **有头 1080p 性能截图（5 张）**：`phase03b-perf-1080p.png`（长跑后 F3 面板）、`phase03b-headed-explore.png`、`phase03b-headed-combat.png`、`phase03b-headed-life.png`、`phase03b-headed-inventory.png`。

## 4. 有头真实渲染性能采样（`npm run perf`）

- 时间：2026-12-29 14:27:25–14:28:30（Asia/Shanghai）；证据：`docs/evidence/phase03b-perf-headed.json`（`passed=true`、`headless=false`、`consoleErrors=[]`）。
- 方式：Playwright Core 启动**可见** Edge 窗口（`headless:false`），viewport 1920×1080、deviceScaleFactor 1；GPU 参数 `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist --enable-webgl`，禁用背景节流；脚本 `scripts/perf-sample.mjs`（约 65 s，含 12 s `lifeSimulation` 阶段）。
- GPU：`ANGLE (NVIDIA, NVIDIA GeForce RTX 5060 Laptop GPU (0x00002D19) Direct3D11 vs_5_0 ps_5_0, D3D11)`，WebGL 2.0。
- 采样方法：每阶段 `resetPerf(false)` 隔离；`lifeSimulation` 阶段脚本真实采集 herb-1、打开工作台制作药剂、打开/关闭背包、在驿火休息并截图；`longRun` 24 s 混合冲刺/攻击/翻滚，并每 2 s 记录 heap/fps/calls 时间线。

### 4.1 首帧与能力

| 指标 | 实测值 | 说明 |
| --- | ---: | --- |
| 场景加载 `sceneLoadMs` | **2645.7 ms** | `boot()` 开始至首帧 `composer.render` 完成；较 03-A 有头基线 1825 ms 增加 **约 821 ms**，来自节点/站点程序化几何构建、材质与 `bakeStaticGroup` 合并、初始存档/生活状态接入；待 03-D 优化 |
| GPU 帧时间 | `null` | Edge 159/驱动未暴露 `EXT_disjoint_timer_query_webgl2`（`gpuTimerSupported=false`），不估算 |
| GPU 显存 | `null` | WebGL 无可靠显存查询接口；JSON `notes` 明确标注，不以估算代替 |
| JS Heap 上限 | 4192 MB | 浏览器 `performance.memory.jsHeapSizeLimit` |

### 4.2 分阶段结果

| 阶段（时长） | 样本/帧 | fps | 帧间隔 均值 / p95 | CPU JS 均值 / p95 | render 均值 / p95 | Draw calls | 三角面 | Points | 几何/纹理 | Heap 末值（MB） |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | --- | ---: |
| idleOverview（5 s，广场待机） | 1168 | 233.0 | 4.22 / 4.3 ms | 1.77 / 2.8 ms | 1.55 / 2.6 ms | 394 | 402,614 | 260 | 451 / 28 | 28.80 |
| exploration（6 s，Shift+W / S） | 1439 | 239.8 | 4.17 / 4.3 ms | 3.02 / 3.7 ms | 2.79 / 3.4 ms | 450 | 409,386 | 260 | 451 / 28 | 25.65 |
| combat（7 s，J/K/F 对 marauder-1） | 1553 | 221.9 | 5.01 / 4.3 ms | 1.80 / 2.2 ms | 1.57 / 1.9 ms | 512 | 412,294 | 260 | 459 / 29 | 29.86 |
| lifeSimulation（12 s，采集→工作台制作→背包→休息） | 2608 | 217.3 | 4.17 / 4.3 ms | 2.06 / 2.4 ms | 1.86 / 2.2 ms | 632 | 422,942 | 260 | 461 / 29 | 30.62 |
| longRun（24 s 混合探索/战斗） | 5759（24 点时间线） | 240.0 | 4.17 / 4.3 ms | 1.99 / 2.3 ms | 1.77 / 2.1 ms | 576 | 416,210 | 260 | 461 / 29 | 27.73 |

- 与 Phase 03-A 有头基线（同机）对比：03-A peak `calls=584 / triangles=414,594`；03-B `idleOverview calls=394`、探索 450、战斗 512、生活模拟 632、长跑 576，三角面 40.3–42.3 万；帧率 217–240 fps，帧间隔 p95 全程 4.3 ms（240 Hz 垂直同步节拍），CPU JS p95 2.2–3.7 ms，render 均值 0.92–2.79 ms，远低于 60 FPS 的 16.7 ms 帧预算。
- Draw Call 优化记录：首次探针发现起始画面因 7 节点 + 2 站点大量独立 primitive 升至 **1318** calls；引入 `bakeStaticGroup` 静态合并后同一视角降到 **1046** calls（无头首帧），有头各阶段保持 394–632 calls；未牺牲节点/站点可读性与动画部件（火焰、炭火、星徽、光晕仍独立动画）。
- 说明：本机为 RTX 5060 Laptop + i9-13900HX 高性能独显，以上不能外推到低端核显；Playwright 脚本驱动不等同于真实人工自由游玩；F3 面板关闭期间采样。

### 4.3 长时运行内存（24 s，longRun）

| 指标 | 值（MB） |
| --- | ---: |
| 首个 ≥1 s 采样 | 30.62 |
| 末尾采样 | 19.12 |
| 最小值 | 19.12 |
| 最大值 | 31.92 |
| 净变化 | **−11.5 MB**（GC 锯齿，无单调增长信号） |

- 额外 2 s 时间线 11 点 heap 在 19.08–30.07 MB 之间锯齿波动，fps 稳定 240，calls 570–582，三角面 41.6 万；lifeSimulation 12 点 heap 20.41–31.92 MB、delta −3.52 MB。
- 局限：仍仅 24 s；分钟级稳定性、长时间多场景切换与真实人工游玩内存需 Phase 03-D 延长采样。

## 5. 首次失败、根因与修复记录

| 现象 | 根因 | 修复与复验 |
| --- | --- | --- |
| 首次扩展 smoke 在 110 项处等待超时 | 脚本误用配方 id `healing-potion` 而非 `recipe-healing-potion` | 全部配方 id 修正为 `recipe-*`；173/173 通过 |
| 03-A 敌人首击伤害采样一度为 16（偏高） | 等待期间同时吃到 marauder 近战 + 哨兵投射物两击 | 改为 `waitForFunction(hp < beforeHP)` 后 30 ms 取单次快照：无护符 9 / 有护符 8，最终 smoke 复验 |
| 首次性能探针起始视角 Draw Calls 1318 | 7 节点 + 2 站点各自由大量独立 primitive 组成 | `resourceNodes.ts` / `lifeStations.ts` 新增 `bakeStaticGroup` 按材质+阴影分桶合并静态子网格，保留动画部件；同视角 1318→1046；有头 217–240 fps |
| 收尾 typecheck 报错：未使用 `ITEM_DEFINITIONS`/`missing`、`spawnDamageAt` 不接受 `'gain'`、channel 进度变量可能 null | 新 UI/反馈/通道逻辑遗留 | 清理未使用导入、扩展伤害浮字类型 `'gain'`、补空值收窄后 `tsc --noEmit` 通过 |
| `tests/inventory.test.ts` 与 `save.test.ts` 类型/断言初稿不匹配 | 新纯函数返回结构与测试期望需对齐（如清洗报告、失败 reason） | 按真实接口修正测试并复跑 71/71 |
| 采集/制作/满包 E2E 边界需要构造 12 格满包、低速等待材料、设置 HP | 真实流程构造耗时 | 用 QA `grantItem/damagePlayer` 布置边界；核心动作真实键鼠/DOM，已在 §3.3 披露 |

## 6. 未验证 / 不可夸大项

| 项目 | 状态 | 说明 |
| --- | --- | --- |
| GPU 帧时间 | 不可得（`null`） | 驱动未暴露 `EXT_disjoint_timer_query_webgl2`；未用估算替代 |
| GPU 显存 | 不可得（`null`） | WebGL 无可靠接口 |
| 低端硬件/核显 1080p 60 FPS | 未验证 | 仅 RTX 5060 Laptop 实测；需更多设备矩阵 |
| 60 s+ 长时内存与真实人工游玩性能 | 未验证 | 已做 24 s 有头采样（无单调增长）；03-D 延长 |
| 最终美术品质 | 未达 | 物品/节点/站点为统一风格程序化模型 + 烘焙合并；仍属程序化样板，GLB/PBR 高品质资产未接入（管线与调研就绪） |
| 生活循环手感/数值平衡 | 待用户体验 | 背包容量 12、材料产出 2、配方耗时 0.48–0.70 s、药剂 +45、灯油 90 s、护符 +3 防/+10 血为首版基线；自动测试只证明规则/状态/流程正确 |
| Firefox / Safari / 移动端 / 触控 | 未验证 | 本阶段只验证 Windows Edge 159 无头+有头 |
| 完整昼夜、NPC/任务、经济/商店、装备词缀 | 未实现 | 属后续子阶段范围（03-C/D），不宣称完成 |
| GitHub Pages 在线部署 | 未配置 | 待后续阶段（Phase 07 或经确认提前） |

## 7. GitHub 与 Actions 核验

- 仓库：`ghjxyc/Project-Everworld`（Public，id `1516072932`）。
- 历史：Phase 02/03-A 的 Actions #1–#8 均成功（见历史记录）。
- Phase 03-B：开发分支 `feature/phase03b-inventory-life`（基于 `develop` `686dddb`）：
  - 提交：`087407b`（物品/背包/存档 v3 规则与单测）→ `992e9e3`（功能实现/测试/证据）→ `7731d07`（文档）。
  - 合并推送：`--no-ff` 合并入 `develop` `0f9d38c`（Actions **CI #11**，run `52466796258`，**Success**，总耗时约 25 s / verify job 17 s）；合并入 `main` `bc938be`（Actions **CI #12**，run `52466950777`，**Success**，总耗时约 24 s / verify job 18 s）。
  - 远程追踪：GitHub API 核验 `main bc938be…`、`develop 0f9d38c…`、feature `7731d07…` 与本地一致；各分支 upstream 已设置。
  - 说明：远程 CI 只运行 lint / typecheck / test / build（不依赖本机 Edge）；无头 smoke 与有头 perf 仍为本地质量门。文档中记录上述核验结果的收尾提交为纯文档变更，其后的 CI 在最终汇报中按实际状态核验。
- 敏感信息：提交前执行 `git diff --cached --check` 与密钥模式扫描（`sk-*`、`ghp_*`、`github_pat_*`、`AKIA*`、`PRIVATE KEY`），未发现匹配；未提交 `.env`、令牌、密码或本机凭证。

### 最终核验

- 本地质量门：`npm run ci` 退出码 0（ESLint 0 / tsc 0 / Vitest 8 文件 71 通过 / Vite 构建成功）；`npm run smoke` 173/173 通过（consoleErrors 0）；`npm run perf` 5 阶段通过（consoleErrors 0）。
- Git 状态：`feature/phase03b-inventory-life`、`develop`、`main` 均与 `origin/*` 同步；历史 Phase 01/02/03-A 证据文件在 `git status` 中无修改/删除，仅新增 `phase03b-*`。
- GitHub Actions：develop CI #11 success、main CI #12 success；工作流未改动。
- 已知待办：sceneLoad 增至 2645.7 ms、单 chunk 789.23 kB、GPU 帧时间/显存 `null`、`handlePlayerAttackHit` 仍用基础属性、overlay 状态待统一、03-C 计划待启动——详见 `KNOWN_ISSUES.md` 与阶段汇报。