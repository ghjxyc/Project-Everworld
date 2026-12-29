# Project Status

- 更新时间：2026-12-29 13:55（Asia/Shanghai）
- 当前阶段：**Phase 03-A — 角色、动画与战斗基础**
- 阶段状态：**VERIFIED（本地完整验证 + 已合并推送 + 远程 Actions #7/#8 成功）**
- 当前版本：`0.3.0`
- 可玩状态：**是**。`npm run dev` / `npm run preview` 可在浏览器游玩星岚驿探索闭环、第三人称战斗与敌人营地遭遇。

## Phase 03-A 已完成并验证

| 项目 | 状态 | 证据 |
| --- | --- | --- |
| 统一游戏状态 store 与 GameState | `VERIFIED` | `src/core/store.ts`、`src/game/state.ts`；`app.ts` 写入统一经 store 提交；单测覆盖 |
| 轻量 ECS 实体/组件/系统 | `VERIFIED` | `src/core/ecs.ts`；`enemySystem.ts` 中 3 个敌人实体与投射物由 ECS 驱动（快照 `ecsEntities: 3` + 投射物） |
| 属性与战斗计算纯逻辑 | `VERIFIED` | `src/core/combat.ts`；`tests/core.test.ts` 属性修正/减伤/暴击/弧判定/招式表 |
| 玩家战斗（轻击三连、重击、翻滚、软锁定、受击、死亡/复活） | `VERIFIED` | `playerCombat.ts`、`character.ts`、`player.ts`、`input.ts`；`tests/playerCombat.test.ts` 7 项；浏览器键盘 J/K/F 实测 |
| 敌人营地（2 苔铠游荡者 + 1 星辉哨兵、AI、投射物、清场） | `VERIFIED` | `enemySystem.ts`；浏览器实测警觉/追击/近战伤害/连招与重击伤害/清场状态 `campCleared=true` |
| 战斗 UI/反馈/音效 | `VERIFIED` | 血条、敌人血条与状态、伤害数字（普通/暴击/受击/闪避/击破）、F3 性能面板、8 组新增 Web Audio 战斗音效；截图 `phase03a-*.png` |
| 存档 v2 + v1→v2 迁移 | `VERIFIED` | `src/game/save.ts`、`tests/save.test.ts` 6 项；浏览器实测刷新后恢复 HP 95/120、3 名击败敌人、campCleared |
| PMREM 暮色环境光 | `VERIFIED` | `src/game/environment.ts` 接入 `world.scene.environment`；无头/有头截图与 0 控制台错误 |
| 高品质资产管线架构 | `IMPLEMENTED`（未接真实 GLB） | `src/game/assetPipeline.ts`（GLTFLoader/DRACOLoader + AnimationMixer 适配器）、`docs/GRAPHICS_PIPELINE_RESEARCH.md` |
| 性能监控（真实采样） | `VERIFIED` | `src/core/perf.ts`；`npm run perf` 有头 Edge 1920×1080 采样 `docs/evidence/phase03a-perf-headed.json` |
| 单元测试 | `VERIFIED` | 7 个文件、41 个测试通过（Vitest 5.1.2） |
| 静态检查 / 类型 / 构建 | `VERIFIED` | ESLint 0 错误；`tsc --noEmit` 0；Vite 构建通过（JS 730.91 kB / gzip 195.44 kB） |
| 真实浏览器端到端冒烟 | `VERIFIED` | `scripts/browser-smoke.mjs`；无头 Edge 1440×900，**90/90** 通过（Phase 02 回归 62 + Phase 03-A 28），控制台错误 0；`docs/evidence/phase03a-smoke.json` |
| 远程 CI / 分支合并 | `VERIFIED` | feature `ccc692a` 已推送；`develop` `4154048`（CI #7 success，44 s）、`main` `237b5a4`（CI #8 success，22 s）；远程分支追踪已核验 |

## 关键实测数据

### 无头 Edge 1440×900（功能冒烟，不作实机性能结论）

- 渲染环境：ANGLE NVIDIA RTX 5060 Laptop GPU（D3D11），WebGL 2.0。
- 首帧：596 draw calls、418,460 三角面、136 碰撞体（含营地石碑/旗杆/篝火/木箱 9 个新碰撞体）。
- 冒烟新增实测：营地 3 敌 `ecsEntities=3`；营地警觉/追击与敌人 HUD 条；真实近战命中玩家 120→109 且 HUD 同步；重击 `heavy` 命中使游荡者 48→18；翻滚无敌帧 `invulnerable=true`、体力 100→82.9、位移 1.28 m；J 连段 `[0,1,2]` 击杀 48 HP 游荡者；击败 3 敌 `campCleared=true`、toast“营地已肃清”、自动存档；QA 伤害 120→95，刷新继续后 HP=95、3 名敌人保持死亡、`campCleared=true`；致死 999 → 倒地 → 2.5 s 后回广场 72 HP、3 敌重置、flag 复位。
- 无头面板读数（仅链路验证）：231–240 fps（Edge 无头未锁垂直同步，**不得当作实机性能**）。

### 有头 Edge 159、1920×1080、dpr 1（`npm run perf`，Playwright 驱动真实可见窗口）

| 阶段（5–24 s 窗口） | 帧率 | 帧间隔均值 / p95 | CPU 帧内 JS 均值 / p95 | render 调用均值 | Draw calls | 三角面 | JS Heap 末值 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 待机概览 | 238.2 | 4.23 / 4.30 ms | 1.44 / 1.70 ms | 1.27 ms | 584 | 414,594 | 26.78 MB |
| 疾行探索 | 231.0 | 4.28 / 4.30 ms | 1.03 / 1.30 ms | 0.92 ms | 345 | 397,922 | 28.16 MB |
| 营地战斗 | 221.3 | 5.04 / 4.30 ms | 1.32 / 1.60 ms | 1.16 ms | 412 | 402,194 | 25.61 MB |
| 长时混合（24 s，5761 样本） | 240.0 | 4.17 / 4.30 ms | 1.21 / 1.50 ms | 1.05 ms | 365 | 399,766 | 17.32 MB |

- 场景加载（boot 开始至首帧渲染完成）：1825 ms（冷启动，本地 preview）。
- 长时 JS Heap：24 个 ≥1 s 采样，首 25.61 → 末 23.85 MB，净变化 **−1.76 MB**，区间 16.91–28.69 MB（GC 锯齿，无单调增长信号）；额外 2 s 时间线 11 点见 JSON。
- GPU 帧时间：`null`（Edge 159/RTX 5060 驱动未暴露 `EXT_disjoint_timer_query_webgl2`，未估算）。
- GPU 显存：`null`（WebGL 无可靠查询接口，明确标记不可得，不以估算代替）。
- 结论：在当前开发机 1080p 有头窗口下，帧间隔 p95 4.3 ms 远低于 16.7 ms（60 FPS 预算），CPU/渲染调用均约 1–1.5 ms；但这是 Playwright 脚本驱动、GPU 帧时间不可得的采样，不等于最终复杂场景或人工自由游玩结论。

## GitHub 状态

- 账户：`ghjxyc`；仓库：`ghjxyc/Project-Everworld`（Public，repo id `1516072932`）
- 分支基线：`main` `b901e91`、`develop` `887a255`（Phase 02 已合并推送，Actions #1–#6 success）
- Phase 03-A 提交（2026-12-29）：
  - `6f27776` `feat: implement Phase 03-A character, animation and combat foundation`（25 files, +5613/−282）
  - `ccc692a` `docs: record Phase 03-A design rules, architecture and test evidence`（42 files, +4973/−638）
- 合并与远程（均 `--no-ff`，保留 feature 历史）：
  - `feature/phase03a-character-combat` → `origin/feature/phase03a-character-combat` `ccc692a`（upstream 已设置）
  - `develop` `4154048` `merge: Phase 03-A character, animation and combat foundation into develop` → `origin/develop`（upstream 已设置）；GitHub Actions **CI #7**（run `52458074796`）**Success**，44 s
  - `main` `237b5a4` `merge: Phase 03-A character, animation and combat foundation into main` → `origin/main`（upstream 已设置）；GitHub Actions **CI #8**（run `52458099529`）**Success**，22 s
- 远程追踪：`git fetch origin` 后 `git branch -vv` 与 `git ls-remote --heads origin` 一致（`main 237b5a4`、`develop 4154048`、feature `ccc692a`）
- 敏感信息：新增代码/脚本/文档未包含 API Key、密码、令牌或个人凭证（提交前密钥模式扫描仅命中文档中描述扫描规则的字面文本，非凭证）

## 已锁定的项目约束

- 五项正式设计：E/E/B/A/D（全面融合开场、全面融合核心、完整区域首发、键鼠优先 PC 浏览器、全面高品质）。
- Phase 03 用户长期规范：03-A/B/C/D 子阶段拆分；统一状态/ECS/属性战斗/物品/任务/时间/版本存档；程序化→高品质资产过渡；持续真实性能监控（无头不冒充实机）；长期自主开发流程。
- 不提前扩图；不为赶进度牺牲画面品质和基础架构；计划中的能力不得写成已完成。

## Phase 03-A 期间发现并修复的问题

1. `app.ts` 未接入新系统导致 `ui.ts` 新必填字段类型不通过 → 完成 store/战斗/敌人/性能/新 UI 全量整合后 `typecheck`/`lint` 通过。
2. `enemySystem.resetAll()` 未重置 `attackCooldown / alertFired / hasFiredStrike / waitTimer` 等 AI 计时 → 补齐重置，保证重生/QA 重置后敌人行为确定。
3. 战斗中敌人警觉 + 蓄力时序：无头脚本按固定 1.6 s 等待可能仍处于 windup → 改为按状态实测等待并确认真实近战命中与 HP HUD 同步。
4. 性能面板窄宽度下换行 → 调整 `.perf-panel` 宽度 308px 与 `white-space: pre`，1080p 截图清晰可读。
5. 性能窗口滚动采样无法隔离各阶段 → `PerformanceMonitor.resetSamples()` + QA `resetPerf()`，使有头采样按阶段独立统计。

## 下一步（Phase 03-B）

按用户已确认的拆分进入 **Phase 03-B — 背包、采集、制作与生活模拟**：在星岚驿范围内建立物品定义/背包/装备、星辉草/矿石/木材节点与重生、工作台配方链（药剂/灯油/护符）、休息与生活节奏，存档升至 v3 并提供 v2→v3 迁移；复用统一 store/ECS/属性战斗架构，新增单元测试与真实浏览器覆盖，完成后更新文档、提交推送并汇报。详细规划见 `PROJECT_ROADMAP.md`、`TASK_BOARD.md`。