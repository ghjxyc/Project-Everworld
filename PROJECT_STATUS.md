# Project Status

- 更新时间：2026-12-29（Asia/Shanghai）
- 当前阶段：**Phase 03-D — 成长系统、装备扩展、存档整合与性能优化**
- 阶段状态：**VERIFIED（本地完整验证 + 已推送 GitHub、合并 develop/main，远程 CI 成功；D5 收尾为纯文档记录提交并复核最终 CI，见下方「GitHub 状态」）**
- 当前版本：`0.6.0` ｜ 存档：`SAVE_VERSION = 5` ｜ 快照版本：`phase03d-growth-equipment`
- 可玩状态：**是**。`npm run dev` / `npm run preview` 可在浏览器游玩星岚驿完整垂直切片：探索/信标/星门、第三人称战斗与营地、采集/背包/制作/使用/休息生活循环、世界时钟与昼夜环境、三位日程 NPC 与对话、三条委托链与任务札记、三条熟练度成长线、双槽装备与确定性词缀、v5 存档（兼容 v1/v2/v3/v4 迁移）。

## Phase 03-D 已完成并验证（本地）

| 项目 | 状态 | 证据 |
| --- | --- | --- |
| D1 成长系统：`src/game/proficiency.ts` 三线熟练度（探索/战斗/生活，Lv.1–10、阈值 `[0,50,120,210,320,450,600,770,960,1170]`、一次性事件表 + 前缀事件 + 每日重复上限 30/48/60、`awardProficiency` 纯函数幂等、`sanitizeProficiency` 清洗） | `VERIFIED` | `tests/proficiency.test.ts` 15 项；`app.ts` `getDerivedAttributes()` 合并装备 + 熟练度；E2E 三路线 / HUD / 升级 toast / 幂等 / 每日上限 / 存档恢复 |
| D1 体力上限链路修复：`PlayerController.maxStamina` + `setMaxStamina(value, grantDelta)`，`syncEquipmentStats()` 同步，休憩/重生/读档回满到派生上限 | `VERIFIED` | `tests/player.test.ts` 4 项；E2E 探索 Lv.2 后 `player.stamina === 102`，173 项回归休息断言按 `attributes.maxStamina` 通过（提交 `f819517`） |
| D2 装备扩展：`equipment = { weapon, charm }`；5 种确定性词缀（锋锐/生息/守御/沉稳/轻灵）；新增逐风长剑（攻 +7 锋锐轻灵）/ 星辉短剑（攻 +5）/ 霜纹护符（防 +3 生命 +14 体力 +6）与 3 配方；基础护符保持防 +3 生命 +10；`describeEquipmentComparison` 对比文本；`sanitizeInventory` 槽位匹配清洗 | `VERIFIED` | `tests/equipment.test.ts` 16 项；E2E 真实键鼠装备/卸下/换装/满包边界/战斗伤害采样（徒手 6 次 vs 逐风长剑 6 次）/护符叠加/刷新恢复 |
| D3 存档 v5：`SAVE_VERSION = 5`，新增 `proficiency` 切片；v1–v5 同一 `parseCommon + sanitize*` 管线连续补齐；非法熟练度/超界等级/未知装备/非法词缀/重复事件/越界 daily/损坏任务清洗；结构损坏与非对象载荷拒绝并回到新开局 | `VERIFIED` | `tests/save.test.ts` 21 项；E2E v1/v3/v4 注入迁移、v5 正常加载、篡改 v5 清洗、两种损坏存档拒绝；`docs/SAVE_SYSTEM.md` |
| D3 跨系统钩子：信标 / 星门 / 地标发现（5 Hz `syncLandmarks`）/ 任务交付 / 营地肃清 / 敌人首杀与重复击杀 / 采集 / 制作 全部绑定真实事件；采集时长乘生活等级倍率 | `VERIFIED` | E2E 全链路；`app.ts` |
| D4 性能工具：`scripts/perf-phase03d.mjs`（有头 1080p 7 阶段 + 62 s 长跑）、`scripts/probe-phase03d.mjs`；基线/优化后/复跑三份证据 | `VERIFIED` | `docs/evidence/phase03d-perf-baseline/after/after-run2.json` + 各 7 张截图 |
| D4 优化 ①：静态刚体合批 `src/game/renderBatch.ts`，接入 structures / npcSystem / enemySystem / character | `VERIFIED` | 默认视角 Draw Calls **1166 → 811（−30.4%）**、阴影投射体 339→204、网格 551→387、几何体 543→379、可见三角面 339,506 不变；`tests/renderBatch.test.ts` 4 项；提交 `1d33101` |
| D4 优化 ②：`three-vendor` 与应用代码分块 | `VERIFIED` | 单 chunk 855.36 kB/gz 233.78 → vendor 594.90 kB/144.84 + app 263.25 kB/90.51；提交 `2252cd7` |
| D4 未优化项 | 如实记录 | GPU 帧时间/显存 `null`；fps/CPU 帧时间同构建两轮波动 15–30%，不宣称提升；首屏 3.7–4.1 s 未做分段优化；NPC 剩余网格材质各异未再合并 |
| 单元测试 | `VERIFIED` | **18 文件 / 186 项**通过（03-C 为 14 / 142；新增 proficiency 15、equipment 16、renderBatch 4、player 4；save 16→21） |
| 静态检查 / 类型 / 构建 | `VERIFIED` | ESLint 0 错误；`tsc --noEmit` 0；Vite Build 成功（2 JS chunk + CSS） |
| Phase 03-D E2E（无头 Edge） | `VERIFIED` | `scripts/browser-phase03d-e2e.mjs` **88/88** 通过，控制台错误 0；`docs/evidence/phase03d-e2e.json` + 12 张 `phase03d-e2e-*.png` |
| 历史回归（无头 Edge） | `VERIFIED` | `scripts/browser-phase03d-regression.mjs` **173/173** 通过；`docs/evidence/phase03d-regression.json` + `phase03d-reg-*.png`；旧 `phase03b-*` / `phase03c-*` 证据未修改 |
| 有头性能采样 | `VERIFIED` | baseline / after / after-run2 三份 JSON 均 `passed=true`、`consoleErrors=[]`；GPU timer/显存 `null` |
| 文档 | `VERIFIED`（本地） | `PHASE_03D_REPORT.md`、`PHASE_04_PLAN.md`、`docs/SAVE_SYSTEM.md`、`docs/PERFORMANCE.md`、README、CHANGELOG、GDD §10、TECHNICAL_ARCHITECTURE §9、KNOWN_ISSUES、TEST_REPORT、PROJECT_ROADMAP、TASK_BOARD |
| 远程 CI / 分支合并 | `VERIFIED` | `develop` 合并 `6118a63` → CI #19（run `52495320139`）success 42 s；`main` 合并 `2850eb1` → CI #20（run `52497031172`）success 45 s；feature 远端 `86a25ef`；详见下方 |

## 关键实测数据（Phase 03-D）

### 有头 Edge 159.0.4402.78、1920×1080、dpr 1、RTX 5060 Laptop（ANGLE D3D11）

| 指标 | 优化前 baseline | 优化后 after | 复跑 after-run2 | 说明 |
|---|---:|---:|---:|---|
| JS 产物 | 单 chunk 855.36 kB / gz 233.78 | vendor 594.90 / 144.84 + app 263.25 / 90.51 | app 262.93 / 90.42 | 2 chunk，可缓存引擎 |
| `sceneLoadMs` | 4106 ms | 3912 ms | 3658 ms | 小幅下降，噪声内 |
| `wallTimeToPlayingMs` | 5626 ms | 5213 ms | 4892 ms | 同上 |
| 默认视角 Draw Calls | 1166 | **811** | 811 | −30.4% |
| 默认视角阴影投射体 / 网格 / 几何体 | 339 / 551 / 543 | 204 / 387 / 379 | 同 | −39.8% / −29.8% / −30.2% |
| 默认视角可见三角面 | 339,506 | 339,506 | 339,506 | 不变（未删物体） |
| idleOverview fps | 213.9 | 149.4 | 184.6 | 同构建两轮差 35 fps，环境波动 |
| exploration / combat / life / dayNight / npc fps（after / run2） | 232.8 / 218.7 / 217.0 / 229.8 / 232.0 | 221.2 / 181.3 / 177.6 / 204.5 / 217.5 | 233.2 / 191.5 / 186.7 / 219.7 / 226.4 | 无可信提升结论 |
| 长跑 62 s Heap 前后半均值差 | +1.46 MB | +0.67 MB | +0.23 MB | 锯齿轮回，无持续增长 |
| GPU 帧时间 / 显存 | `null` | `null` | `null` | 接口不可得，不估算 |

- `fps = frameCount / elapsedSeconds`（elapsed 为 rAF 间隔累加）；`frameMsAvg = mean(min(raw, 1000))`；`frameMsP95` 为 `ceil(0.95n)` 分位；每阶段 `fpsConsistency` 记录 `1000/frameMsAvg` 供核对（240 Hz vsync 量化导致 ratio 0.81–1.13）。详见 `docs/PERFORMANCE.md`。

### 无头 Edge 1600×900（功能验证，不作实机性能结论）

- Phase 03-D E2E 88/88：初始 HUD 三行 Lv.1 → 广场地标 +25 → 三信标 → 星门 `gate:completed` +100 → 探索 375 XP Lv.5（体力上限 108 / 移速 4.38 / `player.stamina` 实到 102）；重复信标/地标幂等；驿火重燃真实采集/制作/交付 → 生活 70 Lv.2（生命上限 122）；高地真实清营地 + 交付 → 战斗 215 Lv.4（攻击 28 / 生命 142）；重复 `quest:ember` / `camp:cleared` / `enemy:marauder-1` 无收益；重复击杀受 48/日、采集受 60/日上限截断；徒手 vs 逐风长剑真实伤害采样；武器/护符换装与满包卸下拒绝 / 满包换护符成功；刷新后 v5 全量恢复；v1/v3/v4 注入迁移；篡改 v5 清洗；结构损坏与非对象载荷被拒绝并可新开局。
- 历史回归 173/173：Phase 02 主线、03-A 战斗、03-B 生活循环、03-C 世界时钟/昼夜/NPC/对话/任务链全部保持；仅更新快照版本、`schemaVersion 5` 与随 D1/D2 派生上限变化的 7 处期望。

## GitHub 状态

- 账户：`ghjxyc`；仓库：`ghjxyc/Project-Everworld`（Public）
- Phase 03-D 基线：`develop db3c4f9`（Phase 03-C 远程核验收尾提交，合并前 CI success）
- Phase 03-D 分支：`feature/phase03d-growth-performance`
- 提交（`git log --oneline develop..HEAD` 为准确清单）：
  - `38afc84` feat(phase03d-D1): proficiency growth data slice, config tables, idempotent awards and sanitizer
  - `dec917a` feat(phase03d-D2): weapon slot, deterministic affixes, new craftable weapons/charms and comparison helper
  - `56f23c8` feat(phase03d-D3): save v5 migration chain, proficiency HUD, equipment UI and cross-system hooks
  - `66ffee9` perf(phase03d-D4): unified headed-browser benchmark tooling and pre-optimization baseline
  - `1d33101` perf(phase03d-D4): static rigid-group batching for structures, NPCs, enemies and traveler (calls 1166 -> 811)
  - `2252cd7` perf(phase03d-D4): split three-vendor chunk from application bundle
  - `f819517` fix(phase03d-D1): apply derived maxStamina to player controller
  - 其余 D4 证据 / D5 脚本与文档提交见 `git log` 与 `PHASE_03D_REPORT.md` §5
- 远程核验记录（2026-12-29，Asia/Shanghai）：
  - `feature/phase03d-growth-performance` 推送 `origin`，远端 SHA `86a25ef`。
  - 合并 `feature/phase03d-growth-performance` → `develop`：`--no-ff` 合并提交 **`6118a63`**，推送后 `git ls-remote origin develop` 一致；Actions **CI #19**（run `52495320139`，push，sha `6118a63`）**completed / success**，42 s（verify job 36 s）。
  - 合并 `develop` → `main`：`--no-ff` 合并提交 **`2850eb1`**，推送后 `git ls-remote origin main` 一致；Actions **CI #20**（run `52497031172`，push，sha `2850eb1`）**completed / success**，45 s。推送时本机直连 github.com:443 超时，经系统代理重试成功；未使用强制推送。
  - PR：本次未创建远程 PR（GitHub 表单需人工提交，沿用 Phase 03-C 的本地 `--no-ff` 合并 + 推送流程）；分支流与 CI 结果仍完整可核验。
  - 收尾：本文件、`PHASE_03D_REPORT.md` §8、`TEST_REPORT.md` §7、`CHANGELOG.md` 的远程记录更新为纯文档提交，随后推送 `main`（触发最终 CI）并将 `develop` 快进同步至 `main`；该次纯文档 CI 结果见最终阶段回复（不修改代码/证据/脚本）。
- 敏感信息：新增代码/脚本/文档未包含 API Key、密码、令牌或个人凭证；未提交 `.env` 或本机凭证。

## 已锁定的项目约束

- 五项正式设计：E/E/B/A/D（全面融合开场、全面融合核心、完整区域首发、键鼠优先 PC 浏览器、全面高品质）。
- Phase 03 长期规范：03-A/B/C/D 子阶段拆分，每子阶段独立可运行可验证；统一状态/ECS/属性派生/装备/成长/任务/时间/版本存档；程序化→高品质资产过渡；持续真实性能监控（无头不冒充实机）；长期自主开发。
- Phase 03-D 新增规则：熟练度与装备加成只能进入 `deriveAttributes()/getDerivedAttributes()` 单一派生链路；成长奖励以稳定事件 ID 幂等，重复事件受每日上限约束；装备属性确定性（无随机词缀）；存档 v5 使用单一 `parseCommon + sanitize*` 迁移管线；静态刚体默认经 `bakeStaticGroup` 合批、动态件 `userData.noBake`；历史证据只增不改；性能结论必须保留优化前后真实 JSON 与同口径说明。

## Phase 03-D 期间发现并修复的问题

1. **派生体力上限未进入玩家控制器**（回归发现）：升级/装备提升 `maxStamina` 后面板显示 108 但休憩后体力仍 100 → `PlayerController.maxStamina` / `setMaxStamina`，`syncEquipmentStats()` 同步，所有回满改用派生上限，读档顺序调整为先同步再回满（`f819517`）。
2. **`bakeStaticGroup` 单测断言修正**：合并顺序与几何体数量断言修正 2 次后通过（4 项）。
3. **回归脚本期望随行为演进**：营地 toast 需扫描所有 `.toast.good`（熟练度升级 toast 在其后）；continue/respawn/药剂回血改为按派生 `maxHp` 计算；工坊配方数 3→6；休息体力等于 `attributes.maxStamina`；护符段以成长后的基础值记录增量。
4. **`DebugSnapshot.equipment` 类型**由单护符改为 `{ weapon, charm }`。
5. **Vite 8（Rolldown）分包**：旧 `manualChunks` 不适用，改用 `build.rolldownOptions.output.codeSplitting.groups`。

## 技术债务（当前真实状态）

- **性能结论的稳定性**：本机 240 Hz vsync 量化 + 外负载导致同构建 fps 波动 15–30%；需要固定电源/少负载下连续 ≥3 轮取中位数，才能对帧时间变化下结论。
- **GPU 帧时间 / 显存不可得**（KI-11 延续）；仅 Edge + RTX 5060 Laptop 单硬件（KI-05 延续）；无头 E2E 部分边界用 QA helper（KI-14 延续）。
- **首屏加载 3.7–4.1 s**：着色器编译与 EffectComposer 首帧为主因，未做加载分段/进度条与延后初始化。
- **内容量**：星岚驿单区域、1 个营地 3 个敌人、3 条一次性委托、6 张配方、6 件装备；通关后除采集/制作外缺少持续目标；满级约需 1170 XP，当前内容约可得 800+ XP，曲线未经真人多轮验证。
- **无人工完整试玩记录**：全部结论来自自动化与有头采样脚本。
- **程序化美术 / 无音频资产**：继续使用程序化建模与 WebAudio 合成（KI-06 延续）；`assetPipeline.ts` 仍为预备架构（KI-15）。
- **UI 图标 SVG 固定渐变 ID**（KI-21）；**移动端/触控/手柄未适配**（KI-10）；**GitHub Pages 未部署**。

## 下一步（Phase 04 建议，已写入 `PHASE_04_PLAN.md`）

推荐 **方案 A：内容纵深**（04-0 GitHub Pages 在线试玩入口（需用户确认开启 Pages）→ 04-A 第二区域「沉星渡湿地」扩展与舆图/罗盘扩展 → 04-B 敌人层级、确定性掉落与工坊强化、熟练度里程碑解锁 → 04-C 叙事分支/环境叙事、2 条日常委托与存档 v6 → 04-D 全量验收与发布），备选方案 B（在线可分发与触控适配）与方案 C（沙盒深化：制作链/营地建设/天气季节/以物易物）；三方案收益/风险/工作量/依赖、AI 自主 vs 需用户确认事项与可直接交给下一轮 AI 的完整指令见 `PHASE_04_PLAN.md`。