# Phase 14 Code & Experience Audit (v1.7.0)

> 审计时间：2026-12-30。审计对象：`E:\开放世界` 当前 `main` 基线 `7e28f6f`（v1.6.0 发布回填提交）+ Phase 14 实现前源码。
> 审计方式：直接阅读 `src/game/*.ts`、`index.html`、`src/style.css`、`tests/*.test.ts` 与可运行脚本，不依赖历史报告结论。
> 性质说明：本审计与后续所有自动化验证均为 **自动化审计 / 浏览器自动化测试**，不是真人试玩；KI-42 继续保持 `WAITING_FOR_USER_PLAYTEST`。

## 1. v1.6.0 实际实现盘点

| 领域 | 实际实现 |
| --- | --- |
| 主线状态机 | `src/game/mainline.ts`：15 个线性任务 `main-01..main-15`，`SaveMainline` 增量切片随存档 v6 持久化；单调前缀归一化，损坏读档自动修复；`completed/claimedRewards/pendingRewards/defeatedElites/defeatedBosses/endingSeen/endingCount/sideKeeperStage/sideRangerStage`。 |
| 主线任务类型 | `legacy`（main-01..03 映射旧三委托）、`talk`（04/09/13，NPC 对话完成）、`combat`（05/07/08/11/12/14，击败对应精英/Boss）、`auto`（06 进湿地+读旧记录；10 完成三镜谜题）、`interact`（15 星门按 E 触发正式结局）。 |
| 三域敌人 | `src/game/enemySystem.ts`：3 精英（elite-grove 120/6、elite-reed 140/7、elite-frost 150/7）+ 3 两阶段 Boss（boss-mire 260/9、boss-frost 300/10、boss-gate 360/11）；`MAINLINE_ENEMY_PLAN` 按当前任务动态生成，击败后不重生；有地面预警圈、前摇/收招、二阶段独立招式与 1.15s 失衡。 |
| 装备与成长 | `items.ts` 6 件唯一主线装备（`grove-pin`、`mire-braid-charm`、`tide-cutlass`、`frost-ward-charm`、`froststeel-blade`、`dawnbreak-charm`），不可制作、单件、可强化至 +3；熟练度 3 轨（探索/战斗/生活）由主线里程碑、精英/Boss、支线给一次性经验；`proficiency.ts` 有等级阈值与属性加成。 |
| 支线 | `dialogues.ts` + `mainline.ts`：岑岚「旧灯芯」（星辉草×2 → 恢复药剂×1）、云朔「北行路签」（沉星砂×1 → 霜盐醒神饮×1），接取/交付均需玩家选择；与主线互不阻塞，重复交付被状态机拒绝。 |
| 正式结局 | `app.ts` `triggerMainlineEnding()` → `completeMainlineEnding()`（要求 active=main-15，只触发一次）→ `world.structures.setGateCompleted(true)` → `commitMainlineProposal` → `audio.playGateComplete()` → `showEndingOverlay()` → 存档；`endingSeen=true`、`endingCount=1`、15/15、`activeTaskId=null`，结局后继续探索，星门不再重复触发/发奖。 |
| 结局演出 | `buildEndingView()` 生成标题/3 段正文/3 条 NPC 去向/5 条统计/4 行 credits；`ui.showEnding()` 填充 `#ending-screen`；`style.css` 径向暖光 + 卡片。**审计前问题**：副标题与 credits 硬编码 `Phase 13` / `v1.6.0`；无章节标题、无入场动效层次、无通关保存提示；结局后世界天空/时钟表现未变化。 |
| HUD / 引导 | `getHudData()` 在 `mainline.started` 后覆盖 objective 为幕名+任务名+目标+详情；但 **审计前** 无“最近目标/距离”，主线开始后小地图仍走旧 `getFirstHourGuidance` 或基础目标；NPC 对话只有接取/交付/结局后台词，没有当前任务进度提示；幕切换没有转场提示。 |
| 存档 | `SAVE_VERSION=6`；`save.ts` 对 `mainline` 增量切片做 `sanitizeMainline`；旧 v1–v6 存档无 `mainline` 自动补初始值。 |

## 2. 15 个主线任务衔接

```
main-01 驿火重燃（旧委托 ember）
  └─ main-02 高地驱扰（旧委托 highland）
       └─ main-03 夜巡星岚（旧委托 night）
            └─ main-04 星岚的异象 [岑岚对话，正式开场]
                 └─ main-05 林径的异动 [精英 elite-grove @ (22,5)]
                      └─ main-06 渡口低语 [auto：进湿地 + 读 ≥1 旧记录]
                           └─ main-07 芦影哨卫 [精英 elite-reed @ (34,93)]
                                └─ main-08 潮下之门 [Boss boss-mire @ (18,106)]
                                     └─ main-09 回望与代价 [云朔对话]
                                          └─ main-10 盐原的镜 [auto：三镜谜题]
                                               └─ main-11 听风残卫 [精英 elite-frost @ (16,-128)]
                                                    └─ main-12 旧观星台的真相 [Boss boss-frost @ (-10,-164)]
                                                         └─ main-13 门前抉择 [岑岚对话]
                                                              └─ main-14 守夜之试 [Boss boss-gate @ (0,-25)]
                                                                   └─ main-15 长夜有灯 [星门 @ (0,-34) 按 E → 结局]
```

衔接结论：状态机单调、每个任务都有唯一后继；`syncMainline` 每次同步最多循环 20 次防止异常；旧三委托完成即可在岑岚处接 `main-04`。风险点是 `main-06` 的“读旧记录”与 `main-15` 的星门交互必须玩家主动操作，自动化只验证了交互路径，真人是否被环境吸引仍需 KI-42 试玩确认。

## 3. 三域主线节奏

- **星岚驿（act1）**：main-01..05。旧三委托是教学/生活循环（采集熬油、清营地、夜巡），随后岑岚开场、东林精英。节奏偏“先生活后战斗”；对老存档玩家做旧委托可能感到重复，但迁移自 v1.6.0，Phase 14 不改旧流程。
- **沉星渡湿地（act2）**：main-06..09。到达→读记录→精英→Boss→回星岚问云朔。探索量较集中，Boss 前没有额外强制采集，引导是关键。
- **霜垣盐原（act3）**：main-10..14。三镜谜题→精英→Boss→回星岚→最终 Boss。区域大、移动时间长；`main-10` 需要盐碑/观星台指向，否则易在盐原迷路。
- **终章（main-15）**：星门按 E，结局后自由探索。

## 4. 三个 Boss 机制审计（v1.6.0 实际数值）

| Boss | 血量/防御 | 伤害/速度/阈值 | 一阶段 | 二阶段 | 预警与空间 | 审计结论 |
| --- | --- | --- | --- | --- | --- | --- |
| 蚀潮沼主 `boss-mire` | 260 / 9 | 攻击 15 · 伤害 18 / 2.45 / 50% | 近战（2.4）普攻 + slam 1.2s 半径 3.4（橙圈） | 移速×1.18；slam 1.35s 半径 4.4 或 combo 0.62s 三连击（followUps=2） | aggro 11 / leash 28；近战半径 2.4；预警圈橙 | 有清晰阶段转换与范围升级；二阶段连击节奏需要玩家保留体力。 |
| 霜镜司辰 `boss-frost` | 300 / 10 | 攻击 15 · 伤害 16 / 2.0 / 55% | 远程点射 `basic`（range 11.3，1.05s 前摇） | 近身<5.4 触发 ring 1.25s 半径 3.8（蓝圈），否则 fan 1.0s 三发扇形弹 | 保持距离 + 扇形侧移；aggro 12 / leash 30；预警圈蓝 | 两阶段差异明显；扇形/环需要玩家读起手。 |
| 守夜残影·无相 `boss-gate` | 360 / 11 | 攻击 16 · 伤害 19 / 2.5 / 50% | `bolt` 1.0s 雷矢（90% 伤害）/ 普攻（约 0.96s） | 近身<4.6 触发 ring 1.25s 半径 4.2（金圈）、cross 1.05s 四向弹（followUps 无；specialCooldown 2.3）、bolt 0.86s、普攻 0.82s | 环 + 十字弹组合，空隙可穿；aggro 11.5 / leash 28；预警圈金 | 最终试炼密度最高；二阶段提示含糊是主要可读性风险（Phase 14 重点补强）。 |

通用机制：Boss 血量 ≤ `phase2Threshold` 时进入 `phase=2`，`specialCooldown=0`，附带 1.15s `stagger`；`onBossPhase` 触发阶段反馈；Boss 不挂 PointLight（KI-46 资源约束）；精英与 Boss 均有前摇 `windup` 与 `recover`，可被观察与闪避。

## 5. 成长曲线与装备影响

- 基础属性来自 `PLAYER_BASE_ATTRIBUTES` + 装备/强化 + 熟练度；`tests/phase13d.test.ts` 的确定性零方差模型使用 4 套区域 Loadout（Act1 基础护手+星辉短剑 2/3/2、Act2 星辉短剑+1 3/4/3、Act3 潮纹短刃+1+听风残甲 5/5/4、Final 霜镜长剑+2+听风残甲+1 6/6/5）。
- 模型约束：理想木桩 TTK 4.5–40s；bossFrost > bossMire，bossGate > bossFrost；无伤害墙；特攻命中不秒杀（≥8 次，带 3 瓶药 ≥12 且 ≤40）；强化三级总成本星铁×6、沉星砂×6、灯油×1，属性增益有界（全 +3 攻击增幅 <35%）。
- 装备组合：武器三档攻击上升 + `froststeel-blade` 附移速；护符按探索/防御/均衡区分（`grove-pin` 移速却无防御；`mire-braid-charm` 防御+HP；`frost-ward-charm` 防御+体力；`dawnbreak-charm` 全项小加成）。无唯一最优解，但 `frost-ward-charm` 在两处被模型默认选用，真人是否有换装动机需试玩观察。
- 消耗品：基础恢复药剂 45 HP / 堆叠 5；霜盐醒神饮 14 HP + 32 体力；灯油是 90s 提灯增益而非战斗药。药剂不足以替代闪避（模型限制）。

## 6. 可能卡关点

1. **main-04 前置旧三委托**：新玩家可能不知道要回岑岚；HUD 已有“回星岚驿找岑岚”，风险低。
2. **main-06 读旧记录**：玩家到达湿地但没读渡口/塔边记录会停留；旧 HUD 无距离指向。→ Phase 14-B 增加分步最近目标与 HUD 文案。
3. **main-10 三镜谜题**：盐原大、线索分散；旧 HUD 无主线引导。→ Phase 14-B 增加北门盐碑→旧观星台分步引导，并保留区域旧 objective 线索提示（HUD 主线覆盖后由 detail 写明三镜目标）。
4. **main-14 最终 Boss 二阶段**：环 + 十字弹叠加，旧阶段反馈只有通用 toast；→ Phase 14-C 增加 Boss 进场/二阶段/击败横幅、专属招式提示与阶段音效。
5. **星门交互**：main-14 未击败时按 E 已有“星门尚未回应”防跳关；main-15 才可触发结局，风险低。
6. **边角**：满包时主线奖励进入 pendingRewards，腾位后自动补发；已被 E2E 验证。

## 7. 结局触发与演出（审计前）

- 触发：`main-15` active + 星门按 E → `triggerMainlineEnding()`；`endingSeen` 后再次交互只提示，不重复弹窗、不重复发奖。
- 演出：`#ending-screen` 覆盖层（标题/正文/命运/统计/制作名单/继续探索）。没有阶段动效、无章节标识、无保存提示、结局后场景仍按原 `worldTime` 渲染。
- Phase 14-D 改进：章节标识、v1.7.0 标识、分段入场动画、晨曦渐变、结局后永久黎明采样（`ENDING_DAWN_MINUTE=05:40`，`environment.phase='dawn'`）、HUD 时钟“天明 · 长夜有灯”、双段结局音效（`playGateComplete` + `playEndingDawn`）。不改核心故事文本。

## 8. 已知问题（审计时）

- **KI-42 真人完整通关验收未完成**：至今所有通关证据均来自自动化/无头或移动视口，不是真人试玩；保持 `WAITING_FOR_USER_PLAYTEST`。
- **KI-41 残留资源**：长期资源差分观察项，Phase 13 性能证据仍有小幅 geo/tex 残留，未发现无界增长。
- **KI-46**：Frostveil 冷加载与主线敌人不挂 PointLight 约束保持。
- **性能证据边界**：GPU 帧时间（`EXT_disjoint_timer_query_webgl2` 不可得）与显存均为 `null`，不外推到低端/移动 GPU。
- **结局后时间语义**：`worldTime` 保存值不强制改写为黎明（保留原时钟与存档兼容），通过 `endingSeen` 覆盖天空/氛围/HUD 显示；raw `worldTime.phase` 仍为原时段，这是有意设计，已在报告注明。

## 9. Phase 14 最优先问题与对应动作

| 优先级 | 问题 | Phase 14 动作 |
| --- | --- | --- |
| P0 | 真人体验未知、无试玩闭环 | 14-A 产出 `PHASE_14_PLAYTEST_GUIDE.md` + `PHASE_14_FEEDBACK_LOG.md`，状态 `WAITING_FOR_USER_PLAYTEST`；不伪造真人反馈 |
| P1 | 主线中后期缺最近目标/距离，小地图未跟随主线 | 14-B `getMainlineGuidance` + HUD/minimap 接入 + 分步目标 |
| P1 | 幕切换、NPC 进度提示不足 | 14-B `getActTransitionCopy`（优先级 toast）+ `getMainlineProgressHint` 注入对话 |
| P1 | Boss 阶段/击杀反馈弱，二阶段机制不可读 | 14-C `combatFeedback.ts` + Boss 横幅 + 阶段专属提示 + `playBossPhase` 音效 |
| P1 | 结局演出硬编码旧版本、无章节/动效/结局后世界变化 | 14-D 结局章节/动效/提示/晨曦/音效 + 持久化黎明 |
| P1 | 需要重建 v1.7.0 性能基线与全量回归 | 14-D `phase14-perf.mjs` + 全量回归 + 线上探针 |
| P2 | 露头旧文案与报告版本回填 | 14-D 文档更新 + v1.7.0 发布 |
