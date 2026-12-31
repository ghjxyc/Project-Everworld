# PHASE_16_COMBAT_PRESENTATION_PLAN — 战斗表现系统升级设计（C 档）

- 目标：以商业动作 RPG 的反馈层次为标准，给「命中 / 受击 / 格挡（拼刀硬直）/ 闪避 / 破防（Boss 二阶段失衡）/ 击杀」建立**可复用、可观测、受预算约束**的表现层；普通敌人、精英敌人、三域 Boss 拥有差异化死亡演出；全部能力接入现有三档画质，不改战斗数值与机制。
- 原则：纯函数规划（可单测）与有状态执行分离；所有执行对象预先分配、对象池复用；表现层只消费既有事件回调，**不反向写入战斗状态**。

## 1. 模块划分

| 文件 | 角色 | 关键内容 |
| --- | --- | --- |
| `src/game/combatPresentation.ts`（约 556 行，纯函数/常量） | 规划层 | `CombatRank`、`CombatFxTheme = 'moss'｜'mire'｜'frost'｜'star'` 与 `FX_PALETTES`；`AttackKind = 'light'｜'heavy'｜'dodgeCounter'`；`themeForEnemy / rankForEnemy`；`fxScaleForQuality`；`hitStopSeconds / hitImpactSpec`；`cameraKickSpec`；`deathFxSpec`（11 种 `DeathFxStyle`）；`bossDefeatCinematicSpec / stepBossCinematic / computeBossCinematicCamera`；`BOSS_VOICE_KINDS / BOSS_VOICE_LINES / BOSS_SPEAKER_NAMES / BOSS_HINT_DELAY_SECONDS` |
| `src/game/combatFx.ts`（约 544 行，Three.js） | 视觉执行层 | `createCombatFx(scene, options)`：`THREE.Points` 240 粒子池（预分配缓冲、逐粒速度/寿命/颜色/大小）、10 个扩散环（RingGeometry 池）、6 个斩击弧（Torus 片段池）、延迟队列（≤32）；API：`playHitImpact / playEnemyDeathFx / playBossPhasePulse / playDodgeFx / playPlayerHurtFx / update(dt) / reset / dispose / getDebugState`；`droppedFx / liveFx` 计数用于预算验证 |
| `src/game/cameraImpulse.ts`（约 119 行） | 镜头执行层 | `createCameraImpulse(maxSlots=6)`：`addImpulse / addKick(spec) / update(dt) / applyToCamera(camera, basePos) / applyBossCinematicPose / restoreCameraFov / reset`；6 个叠加冲量槽（位置/俯仰/滚转/FOV），指数衰减；过场推近机位（环绕半径 6.4→4.6、FOV 56→48） |
| `src/game/app.ts` | 接线 | `onAttackHit` → 命中 FX + Hit Stop + 镜头冲量 + 伤害数字增强 + 音效；`onDefeated` → 死亡 FX（按 rank/id）+ 击杀镜头 + 击杀音效 + 精英/Boss 额外表现；`onBossPhase` → `playBossPhasePulse` + 冲量 + 语音；`onDodge` → `playDodgeFx` + 轻冲量 + `playDodgeCounter`；`onHurt` → `playPlayerHurtFx` + `playPlayerHurt` + 冲量；`frame()` 中处理 `hitStopRemaining`（`simDt = dt * 0.12`）、`combatFx.update(dt)`、`cameraImpulse.update(dt)`、`updateBossCinematic()` |
| `src/game/audio.ts` | 音效 | 复用既有合成器；新增 `playHitHeavy / playDodgeCounter / playEliteDeath / playBossDeath / playVictorySting` |
| `src/game/ui.ts` + `index.html` + `src/style.css` | 字幕/过场 | `showSubtitle / hideSubtitle / setCinematicSkip` + `#subtitle-line`（说话人 + 文本）与 `#cinematic-skip`（「按 E / 空格 跳过演出」） |

## 2. 命中与攻击反馈（16-B.1）

### 2.1 攻击类型差异化（`AttackKind`）

| 攻击 | 基础粒子（high） | 扩散环 | 斩击弧 | Hit Stop（基准） | 镜头冲量 |
| --- | --- | --- | --- | --- | --- |
| 轻击 `light`（横斩/回锋/星坠） | 10（+crit 8，+killed 6） | 小环 | 细弧，scale 0.8–1.0 | 0.030 s | `hit-light`：后推 0.035、时长 0.14 s |
| 重击 `heavy`（断星重斩） | 18（+crit 8，+killed 6） | 大环 | 宽弧，scale 1.25 | 0.055 s | `hit-heavy`：后推 0.06、时长 0.2 s |
| 闪避反击 `dodgeCounter` | 18 | 大环 + 冷色 | 宽弧，scale 1.2 | 0.050 s | `hit-critical` 级别冲量 |

- Hit Stop 叠加：暴击 +0.012 s，击杀 +0.018 s；Boss 目标上限 0.07 s；全局上限 0.09 s；再乘 `hitStopScale`（low 0.5 / standard 0.85 / high 1）。实现只对 `stepPlaying` 的模拟步长乘 `0.12`，真实时间与 Boss 计时/世界时钟不受影响。
- 颜色：按敌人主题取 `FX_PALETTES`（moss 苔绿金 / mire 湿绿青 / frost 冰蓝白 / star 星紫金）；暴击改用更亮色 + 更高粒子速度；受击 `hitFlash` 保留。

### 2.2 镜头冲量表（`cameraKickSpec(event, quality)`，数值为 high；standard ×0.65；low 为 0 不施加）

| 事件 | 方向 | 幅度 | 时长 | 说明 |
| --- | --- | --- | --- | --- |
| `hit-light` | 后推 + 微俯 | 0.035 | 0.14 s | 仅命中瞬间，很轻 |
| `hit-heavy` | 后推 + 微俯 | 0.06 | 0.20 s | 重击落点 |
| `hit-critical` | 后推 + 滚转 | 0.05 | 0.16 s | 暴击/闪避反击 |
| `enemy-kill` | 后推 | 0.08 | 0.22 s | 普通敌人击杀 |
| `elite-kill` | 后推 + 升 FOV | 0.14 | 0.34 s | 精英击杀 |
| `boss-phase` | 后推 + 震动 | 0.16 | 0.4 s | Boss 转阶段失衡 |
| `boss-death` | 后拉 + FOV 扩张 | 0.30 | 0.60 s | 由过场机位接管前奏 |
| `player-hurt` | 侧向 + 滚转 | 0.10 | 0.25 s | 受击 |
| `dodge` | 侧倾 | 0.03 | 0.12 s | 闪避轻微惯性 |

约束：同时最多 6 槽叠加；`mode !== 'playing'`、暂停、过场、回标题时 `cameraImpulse.reset()`，不会残留；仅在 `playing && !bossCinematic` 时 `applyToCamera`。

## 3. 普通敌人死亡表现（16-B.2，按 `enemy.kind` 的 `DeathFxStyle`，high 档数值）

| `DeathFxStyle` | 敌人 | 表现 | 粒子 | 环 | 半径 |
| --- | --- | --- | --- | --- | --- |
| `dust-collapse` | 苔原巡行兽 `marauder` | 尘屑向下塌落 | 16 | 0 | 1.8 |
| `shard-shatter` | 霜垣哨兵 `sentinel` / `sentinel-captain` | 冰片向外迸裂 | 18 / 22 | 1 | 2.2 |
| `mist-wisps` | 雾沼游魂 `mire-marauder` | 雾丝向上飘散 | 22 | 0 | 2.4 |
| `leaf-dissolve` / `star-motes` | 类型保留（叶散 / 星屑） | 供未来敌人 kind 使用，本轮无敌人直接映射 | — | — | — |

- 普通死亡另有 `enemy-kill` 镜头冲量 + `playHit` 尾部；击杀音效/光效与死亡材质一致，不给所有敌人加夸张爆炸。
- 死亡后 `dead` 态不再执行 AI 与重复 FX：`playEnemyDeathFx` 只在 `onDefeated` 回调里调用一次；尸体 2.5 s 后移除，重生时状态全新。

## 4. 精英敌人死亡表现（16-B.3）

| `DeathFxStyle` | 敌人 | 表现（high） | 镜头 | 音效/语音 |
| --- | --- | --- | --- | --- |
| `elite-moss-bloom` | 苔原守望者 `elite-grove` | 32 粒苔绿金粒子 + 2 层扩散环（r=4.4）+ 地面辉光 | `elite-kill`（0.14/0.34 s）+ FOV 微升 | `playEliteDeath` + 既有精英击败横幅 + 奖励 toast |
| `elite-reed-burst` | 湿地铁卫 `elite-reed` | 30 粒青白粒子 + 2 环（r=4.0） | 同上 | 同上 |
| `elite-frost-shatter` | 霜原哨长 `elite-frost` | 34 粒冰蓝粒子 + 2 环（r=4.6）+ 碎片外抛 | 同上 | 同上 |

- 奖励在 `handleMainlineEnemyDefeated` 同步结算（早于 FX），奖励弹窗/toast 与击杀演出并行，不互相阻塞。

## 5. Boss 死亡演出（16-B.4）

### 5.1 专属死亡 FX（`DeathFxStyle`，high 档）

| Boss | `DeathFxStyle` | 粒子 | 环 | 半径 | 辉光 | 上升 | 屏闪 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 蚀潮沼主（`boss-mire`） | `boss-mire-tide` | 54 | 3 | 7.2 | 1.9 | 2.6 | high/standard 有，low 无 |
| 霜镜司辰（`boss-frost`） | `boss-frost-mirror` | 52 | 3 | 6.8 | 1.8 | 2.2 | 同上 |
| 守夜残影·无相（`boss-gate`） | `boss-gate-veil` | 58 | 3 | 7.6 | 2.0 | 3.1 | 同上 |

主题契合：沼主为潮汐巨环 + 上涌水汽；司辰为镜面碎环 + 冷光下落；无相为星幕垂落 + 金紫星屑。low 档每样 ×0.25 粒子、无环。

### 5.2 过场（`bossDefeatCinematicSpec`，时长 high 2.2 s / standard 1.6 s / low 0.9 s）

| Boss | kicker | title | subtitle | 主题 |
| --- | --- | --- | --- | --- |
| `boss-mire` | 讨伐成功 · 沉星渡 | 蚀潮沼主 · 潮退 | 潮门沉寂，落星台前的雾缓缓退开。 | mire |
| `boss-frost` | 讨伐成功 · 霜垣盐原 | 霜镜司辰 · 镜散 | 残像崩作流霜，旧观星台的星晷重新亮起。 | frost |
| `boss-gate` | 讨伐成功 · 星门 | 守夜残影 · 无相 · 礼成 | 旧规矩散作星屑。它守了百年的门，今夜终于为来者敞开。 | star |

- **流程**：`onDefeated(boss)` → `handleMainlineEnemyDefeated` 先完成奖励/任务/存档/横幅 → 触发 Boss 死亡 FX、`playBossDeath`、`playVictorySting`、`beginBossDefeatCinematic(id)`（字幕 + 过场横幅 + `#cinematic-skip` 提示）→ `stepPlaying` 中被跳过：玩家/敌人模拟冻结，`combatFx` 与过场机位照常按真实 dt 推进 → `elapsed >= duration` 或跳过请求 → `endBossDefeatCinematic()` 还原 FOV/机位，玩家立即恢复控制。
- **跳过**：`elapsed >= 0.12 s` 保护窗后，`E / 空格 / 鼠标左键（轻击）/ 重击 / 跳跃 / 暂停` 均触发跳过（由 `updateBossCinematic` 消费输入并返回 `'skip'`）；不消耗体力、不触发攻击。
- **不重播**：`bossCinematicPlayed` 记录本会话已播的 Boss，刷新/读档后不再播；`recorded.firstKill` 仅在首次击杀为 true。
- **不阻塞**：结算已先完成；过场无输入时也会在 ≤2.2 s 自动结束；`handlePlayerDeath / showEndingOverlay / returnToTitle / respawnAfterDeath` 强制 `endBossDefeatCinematic()`。
- 过场期间不改变 Boss HP/阶段/任务数据，不写入任何存档字段（`SAVE_VERSION` 维持 6）。

## 6. 画质档整合（`fxScaleForQuality`）

| 参数 | low | standard | high |
| --- | --- | --- | --- |
| `particleMultiplier` | 0.25 | 0.6 | 1.0 |
| `rings` | false | true | true |
| `slashes` | false | true | true |
| `cameraKickScale` | 0 | 0.65 | 1.0 |
| `hitStopScale` | 0.5 | 0.85 | 1.0 |
| `bossCinematicSeconds` | 0.9 | 1.6 | 2.2 |
| `maxLiveFx` | 10 | 20 | 32 |
| `maxBurst` | 12 | 28 | 58 |
| 屏闪 | 无 | 有（受控） | 有（受控） |

- 切画质：`applyQualityProfile()` → `setQualityProfile(name)` 在 `combatFx` 上更新档位并重置 QA 指标 `hitStopPeak/hitStopRemaining`，不重建场景。
- 低画质仍保留：命中粒子（少量）、受击/闪避反馈、死亡死亡 FX 的基础粒子、Hit Stop（0.5×）、Boss 过场横幅与字幕、全部语音；无扩散环/斩击弧/镜头冲量/屏闪。

## 7. 生命周期与防泄漏

- `combatFx` 在场景创建时**一次性**分配 240 粒子 + 10 环 + 6 弧几何/材质，运行期不新建 BufferGeometry/Texture；`update(dt)` 只写已分配数组；`reset()` 归零所有存活计时、待发队列与计数；`dispose()` 释放几何/材质并从场景移除（`pagehide`、重建世界时调用）。
- 战斗结束/切场景后 1.8 s 内 `liveFx === 0 && aliveParticles === 0 && aliveRings === 0 && aliveSlashes === 0`（由 `phase16-perf.mjs` 断言）。
- 防滥用：`burstsSpawned / ringsSpawned / slashesSpawned / deathFxSpawned / droppedFx` 全程可读；粒子数达 `maxLiveFx` / `maxBurst` 时丢弃新 FX 而非扩容。

## 8. 测试与验证设计

| 层 | 内容 |
| --- | --- |
| 单测（`tests/phase16.test.ts`） | `rankForEnemy / themeForEnemy` 全 kind 映射；`hitStopSeconds` 各攻击/暴击/击杀/Boss 上限/全局上限/品质缩放；`hitImpactSpec` 粒子随暴击/击杀/品质单调；`cameraKickSpec` 表与 low 归零；`deathFxSpec` 11 风格覆盖全部敌人 + 三 Boss 专属；`bossDefeatCinematicSpec` 文案与 `BOSS_VOICE_LINES` 同步；`stepBossCinematic` 保护窗、自动结束、跳过；`fxScaleForQuality` 档位约束 |
| e2e（`scripts/phase16-e2e.mjs` 4.1/4.2/4.4/4.5） | 高画质真实挥砍命中 → `bursts/slashes/rings/impulseFramesApplied > 0`、`hitStop <= 0.09`；普通敌人击杀 → `deathFx` 增长与类型；Boss（mire/gate）奖励先结算 + 死亡过场出现 + 自动结束/可移动 + E 跳过 + 刷新不重播；低画质命中 FX 粒子低于高画质、无环/弧、hitStop 更短 |
| 性能（`scripts/phase16-perf.mjs`） | 有头 Edge 1600×900：combatHigh / combatLow / bossCombat / bossCinematic 场景采样 FPS、FX 池上限（≤240）、战后池归零、geo/tex 增量预算、console 0 错（实测结果见 `PHASE_16_PERFORMANCE_REPORT.md`） |
| 回归（`scripts/phase16-history-regression.mjs`） | Phase06–16 共 17 套件（`PHASE_16_REGRESSION_REPORT.md`）；`phase13-full-run / phase13-special-e2e` 增加「Boss 击杀后等待过场结束（≤6 s）」的适配，不删断言 |
