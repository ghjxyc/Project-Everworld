# Phase 14-C 报告：Boss 战斗与成长 / 装备调优

> 日期：2026-12-30　版本目标：v1.7.0　性质：自动化验证 + 数值/代码审计；不含真人体验结论（KI-42 `WAITING_FOR_USER_PLAYTEST`）。

## 1. 结论先行

- 本轮**没有**改动三名 Boss、三名精英、装备、熟练度或奖励的任何数值：Phase 13-D 的确定性平衡模型（`tests/phase13d.test.ts`）与既有阈值测试（Boss 260/300/360、阈值 0.5/0.55/0.5）已达标，贸然改数值会破坏“TTK 4.5–40s、无伤害墙、特攻不秒杀、强化收益有界”的可复现证据。
- 本轮调优集中在**战斗可读性与反馈**：六场主线遭遇新增进场/二阶段/击败横幅，二阶段提示写出该 Boss 的真实机制（震地、霜环、三连击、十字星爆等），Boss 转阶段新增专属音效，并新增真实浏览器输入验证（F 闪避、真实攻击打到二阶段、击杀、死亡重生）。

## 2. 落地改动

| 文件 | 改动 |
| --- | --- |
| `src/game/combatFeedback.ts`（新建） | `getMainlineEncounterBanner(enemyId, phase)`，覆盖 `elite-grove`/`elite-reed`/`elite-frost`/`boss-mire`/`boss-frost`/`boss-gate` 的 intro / phase2 / defeat 三态；intro/defeat 使用对应名称；phase2 标题分别为“蚀潮沼主·潮怒”“霜镜司辰·镜裂”“守夜残影·无相·无相”，提示含真实二阶段机制关键词。 |
| `src/game/app.ts` | `announcedMainlineEncounters` Set：`onAlert` 对 mainline 精英/Boss 首次警觉弹 intro banner；`onBossPhase` 播 `audio.playBossPhase()` 并弹 phase2 banner（无文案时 fallback toast）；`handleMainlineEnemyDefeated` 首次击杀弹 defeat banner 并清 Set；`debugPrepareMainline`/`debugMainlineStressSpawn` 清空 Set 并隐藏 banner；`getSnapshot()` 增加 `bossBanner` 诊断字段。Boss 数值/阈值/模型**未改动**。 |
| `src/game/ui.ts` | `UISystem` 新增 `showBossBanner(view)`、`hideBossBanner()`、`getBossBannerState()`；`BossBannerView{kicker,title,hint,tone:'elite'|'boss'|'phase'}`；`showEnding()` 自动隐藏 banner；elite 4.6s / boss 与 phase 3.8s 自动消失（定时器控制）。 |
| `index.html`、`src/style.css` | 新增 `#boss-banner`（kicker/title/hint）与 `.boss-banner` 样式：elite/boss/phase 三套色调、入场动画。 |
| `src/game/audio.ts` | 接口与实现新增 `playBossPhase()`（低频冲击 + 上升三音，WebAudio 实时合成，无外部音频资产）。 |
| `scripts/phase14-e2e.mjs` | 真按键 `F` 闪避验证 `dodgeCount` 增加；真实 `J/K` 攻击 `boss-gate` 至二阶段并采集 phase banner（标题“无相”、提示含“十字”）；击杀采集 defeat banner 并进入 `main-15`；真实致死进入 `dead` 并在 1.9s 后重生且保留 main-15；全程无 console/page error。 |
| `tests/phase14.test.ts` | 断言六遭遇三事件 banner 均有文案；Boss 机制提示关键词正确；Boss 定义 260/300/360 与阈值 0.5/0.55/0.5 不变。 |

## 3. 为什么不是“只改数值不测战斗”

- 数值层：由 `tests/phase13d.test.ts` 的确定性零方差模型覆盖（不同区域 Loadout 下理想木桩 TTK、Boss 间比较、无伤害墙、特攻命中次数、药剂上限、强化成本与增益上限）。本轮回归仍全过。
- 流程层：`phase14-e2e.mjs` 以真实浏览器输入完成击杀 `elite-grove`、真实闪避、把 `boss-gate` 打到 50% 以下触发二阶段、击杀并触发 `main-15`，同时验证死亡重生与结局链。它不是数值模拟，而是端到端真实流程验证（仍为脚本驱动，非真人）。
- 体验层：阶段转换的标题、机制提示、音效与横幅，直接回应 14-A 审计中的“最终 Boss 二阶段机制不可读”问题；是否因此让真人更懂机制，仍待 KI-42 试玩。

## 4. 验证结果

| 验证 | 结果 |
| --- | --- |
| `npm run ci` | ESLint 0 错误；tsc 0 错误；Vitest **39 文件 389 项全过**；Vite build 成功（chunk 体积告警仅提示） |
| `tests/phase13d.test.ts` | 通过（数值模型/装备/强化阈值未变） |
| `tests/phase14.test.ts` | 9/9 通过 |
| `node scripts/phase14-e2e.mjs` | 26/26 PASS（含闪避、Boss 二阶段、击败、死亡重生） |
| `npm run e2e:phase13` | 61/61 PASS |
| `npm run e2e:phase13:special` | 26/26 PASS（含三 Boss 二阶段、存档兼容、支线、死亡重生） |

证据：`docs/evidence/phase14-e2e.json`、`phase14-e2e-boss-intro.png`、`phase14-e2e-boss-phase2.png`、`phase14-e2e-ending.png`。

## 5. 未改项与边界

- 未改：敌人血量/攻击/防御/速度/阈值/招式时间轴/伤害倍率/预警半径；装备与熟练度数值；奖励列表；旧敌人行为；Boss 无 PointLight 约束（KI-46）。
- 未做真人难度评分：三 Boss 难度是否“好玩/公平”只有真人能回答；当前保持 `WAITING_FOR_USER_PLAYTEST`。
- 新增 banner 是 DOM/CSS 层，不增加 WebGL 三角面或材质；性能基线见 `PHASE_14_D_REPORT.md`。
