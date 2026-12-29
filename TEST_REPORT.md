# Test Report

- 测试对象：Project Everworld Phase 03-A — 角色、动画与战斗基础（v0.3.0）
- 测试时间：2026-12-29 13:05–13:48（Asia/Shanghai）
- 测试环境：Windows；PowerShell 7.6.4；Node v22.23.2；npm 10.9.8；Microsoft Edge 159.0.4402.78；NVIDIA GeForce RTX 5060 Laptop GPU / 13th Gen Intel Core i9-13900HX / 15.7 GB RAM（系统识别可用 4.0 GB JS Heap 上限）
- 工作目录：`E:\开放世界`
- 开发分支：`feature/phase03a-character-combat`（起点 `develop` `887a255`）；代码提交哈希见 `PROJECT_STATUS.md` / 阶段汇报
- 原则：以下所有结果均为本机实际执行输出；未执行或不可靠的数据明确标注

## 1. 最终验证结果

| 步骤 | 命令 | 结果 | 实测证据 |
| --- | --- | --- | --- |
| ESLint | `npm run lint`（`npm run ci` 内） | **PASS** | 0 错误、0 警告 |
| TypeScript | `npm run typecheck` | **PASS** | `tsc --noEmit` 退出码 0 |
| Vitest | `npm run test` | **PASS** | 7 个测试文件、41 / 41 通过 |
| Vite build | `npm run build` | **PASS** | 构建成功；主 JS 730.91 kB（gzip 195.44 kB）；Vite 对 >500 kB chunk 提示仍在（非错误） |
| 无头 Edge 端到端冒烟 | `npm run smoke` | **PASS** | 90 / 90 检查通过；console errors 0；page errors 0 |
| 有头 1080p 性能采样 | `npm run perf` | **PASS** | 4 阶段 + 24 s 长时；数据见 §4；`docs/evidence/phase03a-perf-headed.json` |
| 远程 CI | GitHub Actions | 见 §7 | 工作流未改；推送/合并后核验 |

### 构建产物（关键）

| 文件 | 大小 | gzip |
| --- | ---: | ---: |
| `dist/assets/index-*.js` | 730.91 kB | 195.44 kB |

说明：JS 体积较 Phase 02（674.23 kB）增加约 56.7 kB，来自战斗/ECS/敌人/性能/存档 v2/新界面逻辑；代码拆分与按需初始化仍列入 Phase 03-D。

## 2. 单元测试（41 / 41）

| 文件 | 数量 | 覆盖内容 |
| --- | ---: | --- |
| `tests/environment.test.ts` | 3 | WebGL2 检测、WebGPU API 存在性、非浏览器安全默认值 |
| `tests/collision.test.ts` | 4 | 无碰撞直行、圆-AABB 推出、滑移、世界边界夹紧 |
| `tests/terrain.test.ts` | 5 | 地形确定性、可行走高度与水深、路径/桥/广场高度、结构平台高度 |
| `tests/progression.test.ts` | 4 | 目标文案与完成条件、重复激活去重、未集齐拒绝、集齐后完成 |
| `tests/save.test.ts` | 6 | 存档序列化往返、损坏/非法字段拒绝、pitch 夹取 0.92、v2 默认字段、v1→v2 迁移、其他版本拒绝与字段清洗 |
| `tests/core.test.ts`（新增） | 12 | store 订阅/不可变提交/reset；ECS 实体、组件附加/移除、query、system 更新与实体销毁；属性 Modifier 计算、减伤公式（100/(100+def×4)，最低 1）、暴击与伤害计算、攻击弧内外判定；玩家轻击/重击/翻滚招式表常量校验 |
| `tests/playerCombat.test.ts`（新增） | 7 | 初始状态与 `canAct`；轻击三段连招推进/体力扣除/冷却保护；连击 grace 超时后重置；重击阶段耗时与较大体力消耗；翻滚无敌帧、强制位移与体力不足拒绝；受击扣血/硬直/受击保护与死亡切换；`revive`/`refillHp` 复活与动作状态映射（attack/heavy/dodge/hurt/dead/idle） |
| **合计** | **41** | 较 Phase 02（20）增加 21 项 |

## 3. 真实浏览器端到端冒烟（无头 Edge，90 / 90）

脚本：`scripts/browser-smoke.mjs`
证据：`docs/evidence/phase03a-smoke.json`（逐项 checks、failures、keySnapshots、consoleErrors）、`docs/evidence/phase03a-*.png`
浏览器：Playwright Core 1.66.1 启动本机 Edge 159.0.4402.78，headless，1440×900，启动参数 `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist --enable-webgl --enable-unsafe-swiftshader`
渲染环境（快照实测）：ANGLE NVIDIA GeForce RTX 5060 Laptop GPU（D3D11），WebGL 2.0

### 3.1 Phase 02 回归（62 / 62 通过）

完整覆盖标签→序章 5 段→实机探索→WASD/疾行/体力/跳跃/鼠标视角→东林信标碰撞与激活→星门拒绝→镜池信标→高坡信标→星门完成/继续漫步→暂停/手动存档/声音开关→刷新继续旅程恢复→控制台健康。全部原有断言保持通过；因新环境光与 HUD 变化，`phase02-*.png` 已由本次构建重跑更新（视觉为 Phase 03-A 状态，流程回归结论不变）。

### 3.2 Phase 03-A 新增检查（28 / 28 通过）

| 类别 | 实测结论 |
| --- | --- |
| 架构与初始状态 | 快照 `version=phase03a-character-combat`；ECS 营地实体 3 个；玩家 HP=120/120；初始血条 HUD 可见 |
| F3 性能面板链路 | 按 F3 面板可见且含真实指标（draw calls/三角面/Heap/load 等）；GPU 显存显示 `n/a` 并有不可得注记；再按 F3 关闭 |
| 营地接近与警觉 | 传送到营地触发敌人警觉/aggro；敌人血条与名称/状态显示“苔铠游荡者 · 追击” |
| 真实近战命中玩家 | 敌人近战真实命中：玩家 HP 120→109，HUD 血条同步，受击数字/反馈出现（截图 `phase03a-enemy-strike.png`） |
| 重击 | 按 K 触发 `attackSpecId=heavy`、体力扣除；命中游荡者 48→18（重击伤害验证） |
| 翻滚 | 按 F 进入 `dodge`、`invulnerable=true`；体力 100→约 83；实际位移 >1 m |
| 轻击连杀 | 连续按 J 触发 `light-1/2/3`（comboIndex 0→1→2），真实击杀 48 HP 满血苔铠游荡者；出现伤害飘字 |
| 清场 | 击杀 marauder-1、marauder-2、sentinel-1（后者结合 QA 关门距离 + 真实 J 键攻击）；`campCleared=true`；`defeatedEnemyIds` 3 个；`enemiesDefeated=3` |
| 清场反馈与存档 | “营地已肃清”toast + 音效触发 + 自动存档；存档 `schemaVersion=2` |
| 玩家受伤与存档 | QA `damagePlayer(25)`：HP 120→95；保存后 refresh，标题摘要 hydrate 出“已击败 3 名敌人”；继续旅程恢复 HP=95/120、`defeatedEnemyIds` 3、`campCleared=true`、存活敌人 0 |
| 死亡与重生 | `damagePlayer(999)` → `dead` + toast；约 2.5 s 后重生回起点、HP=72、3 名敌人存活、`campCleared` 清除（截图 `phase03a-death.png`、`phase03a-respawn.png`） |
| 控制台健康 | `consoleErrors=[]`，无 pageerror |

补充：无头性能面板出现过 221–240 fps，这是本机无头/未锁帧的 rAF 轮询速率，**仅用于验证监控链路，不作为实机性能结论**（JSON 中 `performanceSampleNote` 已标注）。

### 3.3 截图证据清单（Phase 03-A，共 14 张）

| 文件 | 内容 |
| --- | --- |
| `phase03a-camp-alert.png` | 营地遭遇：符文石/破旗/篝火/木箱、苔铠游荡者与星辉哨兵、敌人条“苔铠游荡者 · 追击”、HP 条与战斗键提示 |
| `phase03a-combat-strike.png` | J 轻击命中瞬间：剑光与敌人受击 |
| `phase03a-heavy-attack.png` | K 重击起手：角色举剑、体力 76% |
| `phase03a-dodge.png` | F 翻滚中：角色蜷身翻滚、体力 82%、受击 -11 飘字 |
| `phase03a-enemy-strike.png` | 敌人近战命中玩家、HP 下降与受击反馈 |
| `phase03a-enemy-defeated.png` | 击败苔铠游荡者后的画面 |
| `phase03a-camp-cleared.png` | 三敌全灭：“营地已肃清”toast、伤害数字与击破反馈、右下存档时间 |
| `phase03a-restored-combat.png` | 刷新继续后恢复战斗 HP/营地肃清状态 |
| `phase03a-death.png` | 玩家致死倒地 / “星辉护佑”提示 |
| `phase03a-respawn.png` | 重生回星岚驿广场、HP 72 |
| `phase03a-perf-panel.png` | 无头冒烟中的 F3 性能面板（早期窄列版本；随后 CSS 已加宽，见 1080p 截图） |
| `phase03a-perf-1080p.png` | 有头 1920×1080 长跑后 F3 面板：单行清晰可读 |
| `phase03a-headed-explore.png` | 有头 1080p 探索阶段实机画面 |
| `phase03a-headed-combat.png` | 有头 1080p 战斗阶段实机画面 |

## 4. 有头真实渲染性能采样（`npm run perf`）

- 方式：Playwright Core 启动**可见** Edge 窗口（`headless: false`），viewport 1920×1080，deviceScaleFactor 1，窗口位于 (0,0)；GPU 参数 `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist --enable-webgl`，并禁用背景节流；单次运行约 50 s。
- 脚本：`scripts/perf-sample.mjs`；原始数据：`docs/evidence/phase03a-perf-headed.json`（含 phases、longRunTimeline、gpu、notes）。
- 采样方法：每阶段开始调用 `resetPerf(false)` 隔离统计；开头预热；结果取 `PerformanceMonitor` 汇总；`fps` 为该机 240 Hz 窗口下 rAF 驱动速率（脚本驱动输入，F3 未打开直到结束截屏）。
- GPU：`ANGLE (NVIDIA, NVIDIA GeForce RTX 5060 Laptop GPU (0x00002D19) Direct3D11 vs_5_0 ps_5_0, D3D11)`，WebGL 2.0。

### 4.1 首帧与能力

| 指标 | 实测值 | 说明 |
| --- | --- | --- |
| 场景加载 `sceneLoadMs` | 1825 ms | `boot()` 开始至首帧 `composer.render` 完成（冷启动本地 preview） |
| GPU 帧时间 | `null` | Edge 159 未暴露 `EXT_disjoint_timer_query_webgl2`（`gpuTimerSupported=false`），不估算 |
| GPU 显存 | `null` | WebGL 无可靠显存查询接口；`notes` 中明确标记 |
| JS Heap 上限 | 4192 MB | 浏览器 `performance.memory.jsHeapSizeLimit` |

### 4.2 分阶段结果

| 阶段（时长） | 采样帧/样本 | fps | 帧间隔 均值 / p95 | CPU JS 均值 / p95 | render 调用均值 | Draw calls | 三角面 | Points | Geometries | Textures | Heap 末值（MB） |
| --- | ---: | ---: | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| idleOverview（5 s，广场待机） | 1184 帧 | 238.2 | 4.23 / 4.3 ms | 1.44 / 1.7 ms | 1.27 ms | 584 | 414,594 | 260 | 396 | 24 | 26.78 |
| exploration（6 s，Shift+W 2.3 s → S 1.9 s） | 1404 帧 | 231.0 | 4.28 / 4.3 ms | 1.03 / 1.3 ms | 0.92 ms | 345 | 397,922 | 260 | 396 | 24 | 28.16 |
| combat（7 s，近身对 marauder-1，J/K/F 循环） | 1588 帧 | 221.3 | 5.04 / 4.3 ms | 1.32 / 1.6 ms | 1.16 ms | 412 | 402,194 | 260 | 397 | 25 | 25.61 |
| longRun（24 s，冲刺/攻击/翻滚混合） | 5761 帧（24 点时间线） | 240.0 | 4.17 / 4.3 ms | 1.21 / 1.5 ms | 1.05 ms | 365 | 399,766 | 260 | 397 | 25 | 17.32 |

- combat 阶段结束状态：存活敌人 0（marauder-1 被击败）、玩家 HP 111/120；`geometries` 397、`textures` 25（新增哨兵投射物/战斗相关对象）。
- 帧间隔 p95 恒为 4.3 ms（240 Hz 垂直同步节拍），远低于 60 FPS 预算 16.7 ms；CPU JS P95 1.3–1.7 ms，渲染调用均值 0.92–1.27 ms；Draw calls 345–584，三角面 39.8–41.5 万，处于当前预算内（目标 <1500 calls、<1.5M tris）。
- 注意：本机为 RTX 5060 + i9-13900HX 高性能独显环境，以上不能外推到低端核显；F3 面板关闭期间采样，面板本身对帧时间影响未单独量化。

### 4.3 长时运行内存（24 s，longRun）

| 指标 | 值（MB） |
| --- | ---: |
| 首个 ≥1 s 采样 | 25.61 |
| 末尾采样 | 23.85 |
| 最小值 | 16.91 |
| 最大值 | 28.69 |
| 净变化 | **−1.76 MB**（无单调增长信号） |

- 24 个 ≥1 s 采样；额外 2 s 时间线 11 点约在 17.6–28.3 MB 之间锯齿波动（GC 回收特征）。
- 局限：仅 24 s；60 s / 分钟级稳定性与真实人工自由游玩内存需 Phase 03-D 延长采样。已排除背景标签节流与 Windows 遮挡节流参数。

## 5. 首次失败、根因与修复记录

| 现象 | 根因 | 修复与复验 |
| --- | --- | --- |
| `typecheck` 不通过：`ui.ts` 新增必填字段未传入 | `app.ts` 尚未完成 Phase 03-A 集成 | 完成 store/战斗/敌人/UI/性能整合；41 单测 + 90 冒烟 + perf 通过 |
| 冒烟中按 K/J 偶发不触发攻击 | 前序测试残留 hurt/无敌/近战状态 | 新增 `prepareFreshFight`（resetEnemies + teleport + setPlayerHp）、`approachAliveEnemy`（不重置）与 50 ms 等待，确保从 idle 发起 |
| 重置敌人后行为时序漂移 | `enemySystem.resetAll()` 漏重置 attackCooldown/alertFired/hasFiredStrike 等 | 补齐全部 AI 计时字段重置并回归 90/90 |
| 哨兵近战后撤导致连招测试打空 | 哨兵 AI 在 <4.4 m 后撤 | 轻击击杀测试在哨兵 idle 且距离 >2.2 m 时 QA 传送至 1.5 m 后继续真实 J 攻击 |
| 真实敌人命中测试等待不足 | cooldown 重置 0.7–1.3 s + alert 0.42 s + windup 0.62 s | 等待由 1.6 s 调至 2.45 s，实测 120→109 |
| 性能面板文字在窄列换行 | `.perf-panel` 宽度与默认换行 | 宽度 308px + `white-space: pre`，有头 1080p 截图确认单行清晰 |
| 性能各阶段无法隔离统计 | 监控窗口跨阶段累计 | 新增 `resetSamples({keepHeap?})` 与 QA `resetPerf()`；每阶段重新采样 |
| 误将 `playerCombat.hitsLanded` getter 改为属性 | 编辑误覆盖 | 恢复 getter（`const` 以满足 prefer-const）；单测/冒烟通过 |
| 早期 `spec` 字段/路径误用 | 快照字段名 `state.defeatedEnemyIds`、`attackSpecId` 为 `light-1/2/3` | 冒烟脚本按真实快照结构修正后 90/90 |
| `app.ts` 缺少 `createInitialGameState` import 等 Lint 报错 | 新模块集成遗漏 | 补齐 import、清理未使用变量与 inline import type；lint 0 |

## 6. 未验证 / 不可夸大项

| 项目 | 状态 | 说明 |
| --- | --- | --- |
| GPU 帧时间 | 不可得（`null`） | 驱动未暴露 `EXT_disjoint_timer_query_webgl2`；未用估算替代 |
| GPU 显存 | 不可得（`null`） | WebGL 无可靠接口 |
| 低端硬件/核显 1080p 60 FPS | 未验证 | 仅 RTX 5060 Laptop 实测；需更多设备矩阵 |
| 60 s+ 长时内存与真实人工游玩性能 | 未验证 | 已做 24 s 有头采样（无单调增长）；03-D 延长 |
| 角色/敌人/植被是否达最终美术 | 否 | 程序化样板；敌人偏方块；GLB 管线未接真实资产（见 `docs/GRAPHICS_PIPELINE_RESEARCH.md`） |
| 手感/乐趣/难度平衡 | 待用户体验 | 自动化只证明规则与状态正确；数值为首版基线（见 GDD §7） |
| Firefox / Safari / 移动端 / 触控 | 未验证 | 本阶段只验证 Windows Edge 159 无头+有头 |
| 物品/背包/制作/采集（03-B）、NPC/任务/昼夜（03-C）、成长与最终优化（03-D） | 未实现 | 后续子阶段范围，不宣称完成 |
| GitHub Pages 在线部署 | 未配置 | 待用户确认是否提前（Phase 07 或 03 末） |

## 7. GitHub 与 Actions 核验

- 仓库：`ghjxyc/Project-Everworld`（Public，id `1516072932`）。
- 历史：Phase 02 收尾时 Actions `#1–#6` 均 completed successfully（`main` `b901e91`、`develop` `887a255`）。
- Phase 03-A：开发分支 `feature/phase03a-character-combat`（`6f27776` feat → `ccc692a` docs）已推送并设置 upstream；`--no-ff` 合并入 `develop` `4154048`、`main` `237b5a4` 并推送。Actions 页面实测：
  - **CI #7**（develop，`4154048`，run `52458074796`）：**Success**，总耗时 44 s（verify job 26 s）。
  - **CI #8**（main，`237b5a4`，run `52458099529`）：**Success**，总耗时 22 s（verify job 16 s）。
  - 远程分支追踪经 `git fetch origin` + `git branch -vv` + `git ls-remote --heads origin` 核验一致；远程 CI 只跑 lint/typecheck/test/build（无本机 Edge 的 smoke/perf 仍为本地门）。
- 敏感信息：提交前执行 `git diff --cached --check` 与密钥模式扫描（`sk-*`、`ghp_*`、`github_pat_*`、`AKIA*`、`PRIVATE KEY`），无匹配；未提交 `.env`、令牌、密码或本机凭证。