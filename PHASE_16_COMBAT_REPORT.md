# PHASE_16_COMBAT_REPORT — 战斗表现系统实现报告（v1.9.0）

- 对应设计：`PHASE_16_COMBAT_PRESENTATION_PLAN.md`；审计：`PHASE_16_AUDIT.md`
- 实现范围：`src/game/combatPresentation.ts`（新增，约 556 行）、`src/game/combatFx.ts`（新增，约 544 行）、`src/game/cameraImpulse.ts`（新增，约 119 行）、`src/game/app.ts`（接线）、`src/game/audio.ts`（新增 5 个合成音效 + 总线音量）、`src/game/ui.ts` + `index.html` + `src/style.css`（字幕、过场跳过提示）。
- **未改动**：任何敌人 HP / 伤害 / 攻速 / 韧性 / Boss 阈值与阶段条件 / 任务结构 / 掉落 / 存档 schema（`SAVE_VERSION` 仍为 6）。

## 1. 玩家实际能感受到的变化

### 1.1 命中反馈（普通攻击与所有命中）
- 每次真实命中都会在命中点爆出**主题色粒子 + 扩散环 + 扇形斩击弧**（粒子数随攻击类型/暴击/击杀/画质变化），与受击音效同帧触发。
- **Hit Stop（顿帧）**：轻击约 30 ms、重击约 55 ms、闪避反击约 50 ms，暴击/击杀略增；仅冻结战斗模拟 0.12×，世界时钟、Boss 计时、冷却不减少，体感是「刀砍实了」而不是卡顿；全局上限 90 ms。
- **镜头冲量**：轻击轻推、重击后推、暴击带滚转、击杀后推 0.08 s、精英 0.14 s + FOV 微升、闪避轻微侧倾、玩家受击侧向滚转 0.10 s；全部在 0.12–0.6 s 内衰减完毕，不残留。
- **攻击类型差异化**：轻击/重击/闪避反击在粒子量、斩击弧宽度、环大小、顿帧时长、音效（新增 `playHitHeavy / playDodgeCounter`）与镜头强度上均有区别。
- 受击：玩家受伤新增方向性粒子和 `playPlayerHurt` + 镜头冲量；闪避新增 `playDodgeFx` 与原 `playDodge`；Boss 转阶段新增 `playBossPhasePulse` 环 + `boss-phase` 镜头冲量 + 转阶段语音/字幕。

### 1.2 普通敌人死亡表现（按类型区分）
| 敌人 | 死亡表现 | 镜头/音效 |
| --- | --- | --- |
| 苔原巡行兽 `marauder` | `dust-collapse`：尘屑向下塌落（16 粒，无环） | `enemy-kill` 轻推 + 击杀音效 |
| 霜垣哨兵 `sentinel` | `shard-shatter`：冰片向外迸裂（18 粒 + 1 环，r=2.2） | 同上 |
| 霜垣哨长 `sentinel-captain` | `shard-shatter` 加强版（22 粒 + 1 环） | 同上 |
| 雾沼游魂 `mire-marauder` | `mist-wisps`：雾丝上飘（22 粒，无环） | 同上 |

（`elite-grove / elite-reed / elite-frost` 的「精英」归类与既有 Phase 13 一致：`mire-marauder / sentinel-captain` 为精英档；三域主线精英为 elite 档。）

### 1.3 精英敌人死亡表现
| 精英 | 死亡表现（high） | 镜头/音效/奖励 |
| --- | --- | --- |
| 苔原守望者 `elite-grove` | `elite-moss-bloom`：32 粒苔绿金 + 2 层环（r=4.4）+ 地面辉光 | `elite-kill` 冲量 + FOV 微升；`playEliteDeath`；既有击败横幅 + 奖励 toast 同步出现 |
| 湿地铁卫 `elite-reed` | `elite-reed-burst`：30 粒青白 + 2 环（r=4.0） | 同上 |
| 霜原哨长 `elite-frost` | `elite-frost-shatter`：34 粒冰蓝 + 2 环（r=4.6） | 同上 |

### 1.4 三域 Boss 专属死亡演出（全部 3 个）

| Boss | 死亡 FX | 过场标题 | 过场字幕 | 时长（high/standard/low） |
| --- | --- | --- | --- | --- |
| 蚀潮沼主 `boss-mire` | `boss-mire-tide`：54 粒 + 3 环（r=7.2）+ 辉光 1.9 + 上涌 2.6 + 屏闪 | 讨伐成功 · 沉星渡 / **蚀潮沼主 · 潮退** | 潮门沉寂，落星台前的雾缓缓退开。 | 2.2 / 1.6 / 0.9 s |
| 霜镜司辰 `boss-frost` | `boss-frost-mirror`：52 粒 + 3 环（r=6.8）+ 辉光 1.8 + 上涌 2.2 | 讨伐成功 · 霜垣盐原 / **霜镜司辰 · 镜散** | 残像崩作流霜，旧观星台的星晷重新亮起。 | 同上 |
| 守夜残影·无相 `boss-gate` | `boss-gate-veil`：58 粒 + 3 环（r=7.6）+ 辉光 2.0 + 上涌 3.1 | 讨伐成功 · 星门 / **守夜残影 · 无相 · 礼成** | 旧规矩散作星屑。它守了百年的门，今夜终于为来者敞开。 | 同上 |

- 每个 Boss 死亡时：专属死亡 FX + `playBossDeath` + `playVictorySting` + `boss-death` 语音与字幕 + 专属过场机位（围绕 Boss 推近、FOV 56→48、环绕半径 6.4→4.6）+ 过场横幅 + `#cinematic-skip` 提示。
- **奖励先结算**：`onDefeated` 内先完成奖励/任务推进/存档/横幅，然后才进入过场；过场不阻塞结算（e2e 4.4 断言 `rewardsSettledBefore/Independent`、`main-15` 推进与 `claimedRewards`）。
- **自动结束 + 可跳过**：0.12 s 保护窗后 `E / 空格 / 左键 / 重击 / 跳跃 / 暂停` 均可跳过；无输入时 ≤2.2 s 自动结束；结束后玩家立即恢复移动与攻击（e2e 逐项断言）。
- **不重播**：`bossCinematicPlayed` 记录 + `recorded.firstKill`；刷新读档后 Boss 不复活、过场不重播（e2e 断言）。
- **不卡死**：玩家死亡、进入结局、回标题、重生都会强制结束过场并恢复相机 FOV/机位；过场中不修改任务/HP/存档数据。

### 1.5 画质档位
- **高**：完整粒子、扩散环、斩击弧、镜头冲量、屏闪、2.2 s Boss 过场。
- **中**：粒子 ×0.6、保留环/弧、镜头 ×0.65、顿帧 ×0.85、1.6 s 过场、屏闪保留。
- **低**：粒子 ×0.25、**无环无斩击无镜头冲量无屏闪**、顿帧 ×0.5、0.9 s 过场；仍保留核心命中粒子、受击/闪避基础反馈、死亡 FX 基础粒子、Boss 横幅与全部语音。
- 切换画质在暂停菜单即时生效（`setQualityProfile`），不重建场景、不重载资源。

## 2. 实现正确性要点

- **一次性触发**：全部击杀 FX/镜头/语音挂在既有的 `onDefeated` 回调（敌人 HP 首次 ≤0 时恰一次）；`dead` 态不再跑 AI、不再接受 `applyPlayerHit`。
- **顿帧不改变机制**：`hitStopRemaining` 只让 `stepPlaying` 的 `simDt = dt * 0.12`，递减按真实帧时间；`rawClockDt` 世界时钟照常；Boss 阈值、攻击 windup 计时按模拟时间等比例延迟总时长 = 顿帧长度（≤0.09 s），不改变任何判定窗口顺序。
- **输入安全**：过场只消费跳过键，不产生攻击/移动；`elapsed < 0.12 s` 时吞掉跳过请求避免误触。
- **对象池**：240 粒子、10 环、6 弧、延迟队列 ≤32；无每帧新建几何/材质/纹理；`dispose()` 在 `pagehide` 释放，`reset()` 在回标题/结局/重生时归零。
- **预算裁剪**：`droppedFx` 计数溢出的新 FX；`liveFx` 受 `maxLiveFx` 约束（高 32 / 中 20 / 低 10）。
- **过场结束后的干净复位（历史回归发现的真实缺陷，P1）**：首轮历史回归 `phase13-full-run` 在「击败蚀潮沼主后立即与云朔交谈」处失败（E 被 `busy` 拒绝）。逐层插桩定位后确认根因：① Boss 击杀过场冻结模拟 2.2 s 期间，击杀那一刀的**后摇**被原样冻结，过场结束后才继续消耗；② 玩家在 Boss 倒下瞬间继续连按/缓冲的下一刀（`playerCombat.pendingLight`）留在控制器内，过场结束第一帧立刻自动挥出（测试中由 `debugAttack` 触发，真人是连按攻击键）；③ 击杀瞬间的 hit-stop 余量在过场期间未递减，过场后还会拖慢模拟 ≤90 ms。三者叠加使 `playerCombat.phase` 在过场结束后约 0.4–1.0 s 内为 `attack`，交互规则判定 `busy`（`interactionRules`），玩家必须等这一刀挥完才能交谈/采集。修复：新增 `playerCombat.cancelAction()`（仅把 `attack/dodge/hurt` 复位为 `idle`，清空 `pending*/queued/攻击规格/击退/连段窗口`，不改 HP、不复活 `dead`），在 `beginBossDefeatCinematic` 与 `endBossDefeatCinematic` 各调用一次；过场开始/结束时清零 `hitStopRemaining`；过场时长改为读取 `fxScaleForQuality(qualityProfileName).bossCinematicSeconds`（高 2.2 / 中 1.6 / 低 0.9 s，此前 `beginBossDefeatCinematic` 硬编码 2.2，与画质档设计不一致）。新增 2 项单测（中途取消不补发迟到命中、不复活死者）；`phase13-full-run` 修复后 **61/61** 通过，`phase16-e2e` 复跑 32/32 通过。

## 3. 验证结果

| 验证 | 结果 |
| --- | --- |
| `tests/phase16.test.ts`（31 项） | 全过：rank/theme 全 kind 映射、hitStop 上限/缩放、hitImpact 单调性、cameraKick 表与 low 归零、deathFx 风格覆盖、Boss 过场文案与语音同步、`stepBossCinematic` 保护窗/自动结束/跳过、三档 `fxScaleForQuality` |
| `scripts/phase16-e2e.mjs`（32/32 PASS，`consoleErrors = []`，`humanPlaytest = false`） | 4.1 高画质真实攻击：`bursts/rings/slashes > 0`、`impulseFramesApplied > 0`、`hitStop <= 0.09`；4.5 低画质：无环无弧、粒子更少、顿帧更短；4.2 普通敌人击杀 `deathFxSpawned` 递增；4.4 `boss-mire` 与 `boss-gate`：奖励先结算、过场出现、2.2 s 内自动结束、立即恢复移动、专属过场各自触发、`E` 提前跳过且不触发其他覆盖层、刷新不重播不复活；全流程无 `window.confirm/alert/prompt` |
| `scripts/phase16-perf.mjs` | 见 `PHASE_16_PERFORMANCE_REPORT.md`（FX 池上限、战后池归零、帧率与资源增量预算） |
| 历史回归 17 套件 | 见 `PHASE_16_REGRESSION_REPORT.md`（`phase13-full-run / phase13-special-e2e` 仅增加「Boss 击杀后等待过场结束 ≤6 s」的等待，断言未删减） |

## 4. 已知限制（如实记录）

1. **自动化 ≠ 真人手感**：「打击感是否达到商业 ARPG 水准」属主观观感，自动化只证明 FX/镜头/顿帧/音效/语音**按设计发生且受预算约束**；仍需真人试玩确认（KI-42 延续）。
2. `leaf-dissolve / star-motes` 两种死亡风格为类型保留，当前没有敌人映射。
3. 精英/Boss 死亡台词为 Phase 16 新增的语音/字幕短句（`BOSS_VOICE_LINES`），不改既有主线文本与横幅；若用户希望换词，只需改该表 + `voice-script.json` 重生成。
4. 低画质下无镜头冲量与屏闪是设计取舍；Safari / 真实低端机性能 `NOT_TESTED`（KI-43）。
