# PHASE_16_AUDIT — Phase 16-A 全项目审计与升级设计（基线 v1.8.0 / 分支 `feature/phase16-combat-voice`）

- 审计时间：2026-12-31（Asia/Shanghai）
- 基线：`v1.8.0`（`main 6679ee0`，`develop 726f497`，`SAVE_VERSION = 6`，8 个原创 GLB，三域地图，主线 15 任务，3 精英 + 3 两阶段 Boss）
- 目标版本：`v1.9.0`（Phase 16：战斗表现与角色声音沉浸升级，用户选定 **战斗 C 档 / 语音 B 档**）
- 审计方式：静态阅读 `src/game/*`、`src/core/*` 与 `index.html` / `src/style.css`；对照 `GAME_DESIGN_DOCUMENT.md`、`PHASE_13A_MAIN_STORY_DESIGN.md`、`PHASE_14_COMBAT_BALANCE.md`、`KNOWN_ISSUES.md`；不修改任何数值、剧情与存档结构。

## 1. 结论摘要

1. 现有战斗「逻辑层」完整（命中判定、连段、闪避、无敌帧、Boss 两阶段、奖励结算、死亡/重生），但「表现层」缺口集中在四处：**命中瞬间无视觉冲击（仅有 WebAudio 音效 + 飘字）**、**所有敌人死亡只有状态切换/消失，没有按类型区分的死亡演出**、**镜头对战斗事件零反馈**、**Boss 击败只有横幅，没有专属过场与胜利语音**。
2. 现有音频全部是 **WebAudio 实时合成音效/音乐**（零外部音频文件、零语音文件）；`AudioContext` 有首交互解锁与 `setEnabled` 总开关，但**没有分总线音量**、没有语音播放管理器、没有字幕层。
3. 现有剧情文本已完整：三位主要 NPC（岑岚 / 云朔 / 闻砚）+ 三域 Boss 都有成句对白；但全部为静态文字，**没有任何语音资产**。
4. 结论：Phase 16 可完全在现有架构内以「纯函数表现规划 + 对象池 FX + 单实例语音控制器 + 离线批量 TTS 静态资源」实现，**不需要改动主线状态机、敌人数值、存档 schema 与既有对话树语义**。
5. 环境能力：本机 Python 3.13 + `edge-tts`（Microsoft Edge 在线神经 TTS，免费、无 Key，经本地代理 `127.0.0.1:10808` 访问）可真实生成中文 MP3；音频为离线批量生成后入库的静态文件，**运行时零外部 TTS 依赖、零费用**。

## 2. 3.1 战斗系统审计

### 2.1 现状（已有功能）

| 模块 | 现状 | 备注 |
| --- | --- | --- |
| 玩家攻击（`src/game/playerCombat.ts`） | 轻击三段 `PLAYER_LIGHT_COMBO`（横斩/回锋/星坠，windup 0.10–0.20 s，range 2.75–3.05）、重击 `PLAYER_HEAVY_ATTACK`（断星重斩，windup 0.38 s，range 3.2）、闪避（0.42 s，0.04–0.30 s 无敌）、受击硬直（0.30 s）、闪避反击 `dodgeCounter` | 命中在 `attackElapsed >= windup` 时通过 `events.onAttackHit(spec)` 回报一次；`faceTarget()` 会软锁定 3.9 m 内最近敌人 |
| 命中判定（`src/game/enemySystem.ts#applyPlayerHit`） | `isInsideAttackArc`（距离 + 扇形，含目标半径）；轻击最多 2 目标、重击最多 3 目标；暴击/伤害走 `calculateDamage`；击退、硬直、`hitFlash` | 命中后回调 `onDefeated(snapshot)` 或 `onBossPhase(enemy)` |
| 敌人状态机（`enemySystem.ts`） | `idle / patrol / alert / chase / windup / recover / stagger / return / dead`；Boss 两阶段（50% / 55% / 50% 阈值，1.15 s stagger 窗口）；死亡后 `state='dead'`、`deadTimer`、`respawnTimer`、尸体/掉落处理；主线敌人 `deadTimer >= 2.5 s` 后 `removeMainlineEnemy` | 营地普通敌人按 `respawnSeconds` 重生；主线精英/Boss 不重生（存档 `defeatedBosses`） |
| 战斗反馈（`src/game/combatFeedback.ts`） | 6 场主线遭遇（elite-grove/elite-reed/elite-frost/boss-mire/boss-frost/boss-gate）三联横幅：intro / phase2 / defeat；`audio.playBossPhase()` | DOM 层横幅，无镜头、无粒子、无语音 |
| 飘字/伤害数字（`app.ts#showDamageAt / ui.spawnDamageText`） | 普通 / 暴击 `!` / 受击 / 闪避 / `击破` | 屏幕投影 DOM 文本 |
| 相机（`src/game/cameraController.ts`） | 第三人称越肩（distance 4.35、pitch 0.24 等），`snap()` / `setView()` / `update()` | 无冲量/震动/过场接口 |
| 死亡与结算（`app.ts#handleMainlineEnemyDefeated / handleEnemyDefeated`） | 击杀即结算：主线任务推进 `main-05/07/11/12/14 → 下一任务`、唯一装备/熟练度/奖励 `claimedRewards`、`pendingRewards` 清空、Boss 击败写入 `defeatedBosses`、首次击杀横幅 | 奖励在 `onDefeated` 同步提交，天然早于任何表现层 |
| 资源释放 | 主线敌人死亡 2.5 s 后从 `group` 移除并 `removeMainlineEnemy`；`resetAll` 支持 QA 重置 | 没有战斗表现层对象（新 FX 需自管生命周期） |

### 2.2 审计发现（本轮已处理 / 需规避的风险）

| 编号 | 发现 | 级别 | 处置 |
| --- | --- | --- | --- |
| P16-A01 | `onDefeated` 是「一次性结算」入口：状态变为 `dead` 时同步回调。若把死亡演出挂在 `update()` 的 `dead` 分支或按帧检测 `alive` 变化，会重复触发或被 `removeMainlineEnemy` 截断 | P1（设计风险） | 表现层只在 `onDefeated` 回调（恰一次）里触发一次 FX/镜头/语音；`bossCinematic` 用独立 `recorded.firstKill` + `bossCinematicPlayed` 计数，刷新读档不会重播 |
| P16-A02 | Boss 死亡演出若阻塞 `mode === 'playing'` 的主循环，会吞掉奖励/任务同步、导致玩家永久失去控制 | P0（设计风险） | 奖励/任务提交在 `handleMainlineEnemyDefeated` 内先完成；过场只包裹 `stepPlaying` 的玩家/敌人模拟段，时长 ≤ 2.2 s（高画质），无输入时自动结束；`E/空格/点击/轻击/重击/跳跃/暂停` 在 0.12 s 保护窗后均可跳过；`handlePlayerDeath` / `showEndingOverlay` / `returnToTitle` / `respawnAfterDeath` 均强制 `endBossDefeatCinematic()` |
| P16-A03 | 现有 `frame()` 直接把 `dt` 传给 `stepPlaying`；Hit Stop 若直接缩放全局 `dt` 会拖慢世界时钟/冷却/Boss 阈值，改变机制 | P1（设计风险） | Hit Stop 仅对 `stepPlaying(simDt)` 的模拟步长乘以系数（`simDt = dt * 0.12`），世界时钟继续用独立 `rawClockDt`（Phase 15 已分离），`hitStopRemaining` 用真实帧时间递减；上限 0.09 s（重击 0.055 s、闪避反击 0.05 s、轻击 0.03 s） |
| P16-A04 | 原 `playerCombat.ts` 中 `const hitsLanded = 0` 从未递增，`controller.hitsLanded` 恒为 0（仅内部 debug 字段，无任何调用方） | P3（潜在代码质量） | 本轮不改其语义（避免误导性改动）；记入 `KNOWN_ISSUES.md` KI-53 观察 |
| P16-A05 | `debugAttack` 只在 `mode==='playing' && overlays.size()===0` 时生效；QA 脚本若用 `setPlayerHp()` 每个采样周期回血会调用 `playerCombat.revive()` 打断当前挥砍（导致 e2e 首跑 0 命中） | P3（仅测试脚本） | 不是游戏逻辑 Bug；新 `scripts/phase16-e2e.mjs` / `phase16-perf.mjs` 改为 ≥650 ms 回血节拍（与 `phase13-common fightEnemy` 一致）并注释原因 |
| P16-A06 | `getCombatPresentationState().hitStopPeak` 是会话级历史最大值，按画质对比时会误判低画质「无 hit-stop」 | P3（仅 QA 指标） | QA 钩子 `setQualityProfile()` 重置 `hitStopPeak/hitStopRemaining`，仅影响调试读数 |
| P16-A07 | 敌人死亡后仍有 AI 分支执行的可能（`updateEnemy` 的 `dead` case） | — | 审计确认 `dead` 分支只推进 `deadTimer/respawnTimer` 与隐藏，不再追击/攻击；`applyPlayerHit` 过滤 `state === 'dead'`，不会鞭尸；`onDefeated` 只在 hp 首次 ≤0 时触发一次 |
| P16-A08 | 场景切换/回标题/刷新后残留 FX 或语音 | — | 新增 `combatFx.dispose()`（`pagehide`）、`resetCombatPresentation()`（回标题/结局）、`voice.stop()`（关闭对话/打开见闻录/暂停/回标题/结局/失焦/隐藏） |

### 2.3 需要新增 / 可复用 / 需要制作

- **需要新增（表现规划层，纯函数）**：`src/game/combatPresentation.ts`（调色板 `FX_PALETTES`、品质缩放 `fxScaleForQuality`、`hitImpactSpec`、`hitStopSeconds`、`cameraKickSpec`、`deathFxSpec` 11 种死亡风格、`bossDefeatCinematicSpec`、`stepBossCinematic`、`computeBossCinematicCamera`、`BOSS_VOICE_LINES`）。
- **需要新增（执行层）**：`src/game/combatFx.ts`（THREE.Points 粒子池 240、10 个扩散环、6 个斩击弧、延迟队列、按品质缩放/裁剪、`dispose()`）、`src/game/cameraImpulse.ts`（6 个叠加冲量槽、应用/还原 FOV、Boss 过场机位）。
- **可复用**：现有 `enemySystem` 的 `onDefeated/onBossPhase/onAlert` 回调、`playerCombat` 的 `onAttackHit/onDodge/onHurt/onDeath` 回调、`audio.ts` 的 WebAudio 音效与 `AudioContext` 解锁、`ui.ts` 的 toast/横幅/damage text、三档画质 `qualityProfileName`、`enemies` 主题（苔/湿地/霜/星）与既有敌人 `kind`。
- **需要制作（资产）**：`tools/voice/voice-script.json`（131 行）+ `tools/voice/build-voice.mjs`（批量生成/校验/写 manifest）+ `public/audio/voice/manifest.json` + 6 个 speaker 子目录 131 个 MP3（见 `PHASE_16_VOICE_ASSET_PLAN.md`）。

## 3. 3.2 音频系统审计

| 项目 | 现状（v1.8.0） | Phase 16 处理 |
| --- | --- | --- |
| 音效/音乐 | `src/game/audio.ts` 全部 WebAudio 实时合成：`playHit/playSwing/playDodge/playPlayerHurt/playBossPhase/playEndingDawn/playUiClick/playDenied…`，内部 `setEnabled` 总开关 | 保留原有全部音效；新增 `playHitHeavy / playDodgeCounter / playEliteDeath / playBossDeath / playVictorySting`（仍为合成，不引入外部 SFX 文件） |
| 总线音量 | 只有 `enabled` 开关；音乐/音效增益写死在合成节点参数 | 新增 `setBusVolume({master,music,sfx})` / `getBusVolume()`，`music` 总线控制 BGM 链、`sfx` 控制 SFX 链、`master` 控制总输出；**不改变任何合成配方** |
| AudioContext 生命周期 | 首次用户手势解锁（`ensureContext` / `resume`），页面失焦/静音处理既有 | 不改；语音使用独立 `HTMLAudioElement`，增益由 `volumeSettings.voice × master` 计算，**不受 WebAudio 是否解锁影响**；首次交互后提示音/语音正常播放 |
| 音频资源加载 | 无外部音频文件 | 语音 manifest 为 `public/audio/voice/manifest.json`（`baseUrl: './audio/voice/'`，`lines[key] = {file, speaker, kind, dur, bytes, sha256}`）；`VoiceManager` 在启动后非阻塞 `fetch` manifest，失败则所有台词安全退回纯文字 |
| 缓存/释放 | 单一 `AudioContext` | `VoiceManager` 只保留 **1 个** `Audio` 实例（单实例播放），切句即 `pause + 换 src`，不叠加；`stop()` 清 `src`/移除监听；`dispose()` 在 `pagehide` 调用 |
| 场景切换/暂停 | `setEnabled` 与 BGM 场景切换既有 | `closeDialogue / openLore / pauseGame / returnToTitle / showEndingOverlay / visibilitychange(hidden) / pagehide` 统一 `voice.stop()`；`resumeGame` 清空 hitStop/冲量；`returnToTitle` 额外 `ui.hideSubtitle(); resetCombatPresentation()` |
| 资源体积 | 0 | 131 条 MP3 合计 **4,936,608 B（约 4.71 MiB）**，总时长 822.8 s，平均 37.7 kB/条；每条约 20–60 kB，单条加载 < 0.1 s（本地） |

## 4. 3.3 剧情与角色审计（语音资产清单来源）

- 读取：`GAME_DESIGN_DOCUMENT.md` §21–§28、`PHASE_13A_MAIN_STORY_DESIGN.md`（三幕主线 15 任务）、`src/game/dialogues.ts`（三位 NPC 基础树 + 主线/支线/结局阶段对白 + 日常/赠礼动态对白）、`mainline.ts`（主线阶段文本）、`app.ts` 的环境闲聊 `AMBIENT_CHAT_LINES`。
- **不改写任何剧情文本**：语音脚本只**逐字摘录**现有台词；Boss 语音台词为 Phase 16 新增的「只用于语音+字幕」的 5 句角色化短句（不出现在主线任务文本中，不改既有横幅与结局文本；纯函数表 `BOSS_VOICE_LINES` 与 `voice-script.json` 互相同步并由单测锁死）。

### 4.1 角色与声音身份（6 个 speaker / 6 个独立音色）

| speaker | 角色 | 设定档（`voice-script.json#voices`） | 行数 | 覆盖内容 |
| --- | --- | --- | --- | --- |
| `keeper` | 岑岚 · 星岚守望者 | `zh-CN-XiaoxiaoNeural`，rate −6%，pitch −3Hz（沉稳温和女声） | 55 | 主线 12 + 主线提示 20 + 支线 12 + 问候 15 + 结束语 3 + 基础对话树（新增 50 条中的 20 条）+ 环境 4 |
| `artisan` | 闻砚 · 星岚匠人 | `zh-CN-YunxiNeural`，rate −4%，pitch −2Hz（年轻沉稳男声） | 28 | 基础对话树/制作教学/旧灯芯支线（新增 18 条 + 既有 10 条） |
| `ranger` | 云朔 · 巡林人 | `zh-CN-YunjianNeural`，rate −2%，pitch −4Hz（爽朗风尘男声） | 33 | 夜巡支线/北行路签/主线提示/问候（新增 12 条 + 既有 21 条） |
| `boss-mire` | 蚀潮沼主 | `zh-CN-YunyangNeural`，rate −14%，pitch −12Hz（低沉厚重男声） | 5 | 登场/开战/二阶段/攻击提示/死亡 |
| `boss-frost` | 霜镜司辰 | `zh-CN-XiaoyiNeural`，rate −8%，pitch −6Hz（清冷空灵女声） | 5 | 登场/开战/二阶段/攻击提示/死亡 |
| `boss-gate` | 守夜残影·无相 | `zh-CN-YunxiaNeural`，rate −16%，pitch −10Hz（幽远空无少年声） | 5 | 登场/开战/二阶段/攻击提示/死亡 |

按 `kind` 分布：`mainline 12`、`mainline-hint 20`、`ending 3`、`side 12`、`greeting 15`、`ambient 4`、`dialogue 50`、`boss-intro/battle/phase2/hint/death 各 3`。

### 4.2 运行时绑定规则（不破坏既有对话系统）

- `voiceKey(speaker, text) = speaker + '-' + fnv1a32(speaker + ':' + normalizeVoiceText(text)).hex8`（对 UTF-16 码元逐位 FNV-1a 32 位；`normalizeVoiceText` 去首尾空白、压缩连续空白）。运行时对当前对白文本**即时算 key**查 manifest，缺失即 `state='missing'` 并显示「纯文字 · 暂无语音」，对话照常推进；因此**修改任何台词文本只会失配该条语音，不会卡任务**。
- 对话界面只在 `overlays.top().kind === 'dialogue'` 且 `npcId ∈ {keeper, artisan, ranger}` 时调用 `voice.playForText(npcId, text)`；打开/推进/选择/关闭对话时先 `voice.stop()` 再按新行播放（单实例，不会叠加）。
- 已知未覆盖（如实记录，不冒充全覆盖）：`decorateWithPhase04C` 的 5 条多说话者动态台词（同一文本可能挂在任意 NPC 上，无法用 `npcId` 单值绑定）；含 `${}` 插值的动态文案（动态计数/位置/赠礼当日限额等）；制作/交付/赠礼等运行时拼接对白；`openLore()` 见闻录与结局文本（非说话角色对白）。

## 5. 性能预算（Phase 16 目标）

| 项 | 预算 | 实现约定 |
| --- | --- | --- |
| 粒子池 | 240 粒子上限（`THREE.Points` 单个几何） | `combatFx.ts` 预分配 240 顶点缓冲，永不每帧新建对象；溢出丢最旧（`droppedFx` 仅统计溢出到新 FX 对象，池满改走对象复用） |
| 扩散环 / 斩击弧 | 10 环 / 6 弧（`Mesh` 复用） | 固定大小池，`liveFx` 上限：high 32 / standard 20 / low 10 |
| 单次命中粒子 | high 10–36 / standard 6–22 / low 1–12 | `fxScaleForQuality`：low `particleMultiplier 0.25`、无环无斩击、镜头冲量 0、hitStop ×0.5、Boss 过场 0.9 s |
| 延迟队列 | ≤ 32 条，丢弃同时存活 FX 上限内的溢出 | `pending` 在 `CombatFxDebugState` 可观测；战斗结束 1.8 s 内池必须回到 0 |
| Hit Stop | ≤ 90 ms（最高），仅缩放玩家/敌人模拟步长 0.12× | 不改世界时钟、不改 Boss 阈值、不改冷却 |
| 相机冲量 | 最多 6 个并发槽、指数衰减 ≤ 0.6 s | 仅在 `playing && !bossCinematic` 时生效，非 playing / 暂停 / 恢复时 `reset()` |
| 语音 | 单实例 `HTMLAudioElement`，不预加载全部 131 条、不阻塞任何加载 | 仅按需拉取单条 MP3（平均 37.7 kB），manifest 约 30 kB；缺失/失败/静音均不抛异常、不推进对话 |
| 性能回归 | 与 v1.7.0 基线同机同场景对比不出现 >20% 的帧率损失 | 由 `scripts/phase16-perf.mjs` 实测（见 `PHASE_16_PERFORMANCE_REPORT.md`） |

## 6. 声音制作可行性与合规

- **工具**：`edge-tts`（MIT 开源客户端调用 Microsoft Edge 在线“朗读”神经语音服务，免费、无需 API Key）；本机经 `python -m venv` 安装，`build-voice.mjs` 通过 `EDGE_TTS_BIN` + `VOICE_PROXY` 调用，逐条生成 MP3（24 kHz 48 kbps 单声道）、校验文件大小/ID3 头/时长，再写 `manifest.json` 与 `tools/voice/voice-build-report.json`。
- **合法性**：生成的音频是静态文件随仓库分发；**游戏运行时零外部 TTS 请求、零费用**。需向用户披露：`edge-tts` 走的是微软消费级朗读服务的非正式接口、**没有商用 SLA 或明确的再分发授权**；本项目当前为个人/参评/免费发布（GitHub Pages 公开仓库），若未来商用或需要明确再分发授权，应整体替换为自有录音或持牌 TTS 重渲染（管线 `voice-script.json → build-voice.mjs` 可一键重生成，key 由文本哈希决定，替换素材不需要改代码）。该风险记入 `KNOWN_ISSUES.md`（KI-51）。
- **可行性验证顺序**：先做 3 个主要角色样本（`docs/evidence/phase16-voice-samples/{keeper,artisan,ranger}-sample.mp3`）→ 按 `scan` 扫描 `dialogues.ts` 静态单句并核对采样/断句 → 批量生成 131 条 → 单测/浏览器验证。若环境无 `edge-tts` 或网络失败，架构、清单、脚本与降级逻辑仍可独立交付，并由 `build-voice` 报告列出 `failures`（本轮 0 失败）。

## 7. 既有功能 / 新增功能 / 复用 / 需制作 对照

| 类别 | 内容 |
| --- | --- |
| 已有功能（不改） | 主线 15 任务、3 精英 + 3 Boss 机制与数值、三域地图与解谜、存档 v6、既有合成音效/音乐、对话树文本、结局《长夜有灯》全文、三档画质定义 |
| 需要新增（代码） | `combatPresentation.ts`、`combatFx.ts`、`cameraImpulse.ts`、`voice.ts`；`audio.ts` 总线+5 个新音效；`ui.ts` 头像/语音状态/跳过按钮/字幕/过场跳过/4 音量滑杆；`index.html` + `style.css`（Phase 16 区块与紧凑暂停布局）；`app.ts` 接线（约 20 处回调/生命周期点） |
| 可复用资源 | 既有 `AudioContext` 与合成器、既有 `qualityProfileName` 三档、既有敌人 `kind`/`role`/`theme`、既有对话面板 DOM 与覆盖层栈、既有 `localStorage` 存档读写工具（音量故意独立 key） |
| 需要制作（资产/脚本/文档） | `tools/voice/voice-script.json`、`tools/voice/build-voice.mjs`、`public/audio/voice/manifest.json` + 131 MP3、`tests/phase16.test.ts`、`scripts/phase16-e2e.mjs`、`scripts/phase16-history-regression.mjs`、`scripts/phase16-perf.mjs`、`scripts/pages-phase16-live-probe.mjs`、8 份 `PHASE_16_*.md` + 7 份既有文档更新 |

## 8. 审计遗留风险（本阶段不处理，登记为观察）

1. `edge-tts` 授权/SLA（KI-51，见 §6）。
2. 动态插值台词与 `decorateWithPhase04C` 多说话者台词无语音（KI-52，按 B 档「普通 NPC 文字为主」边界接受；若要补需改为动态文本预渲染或逐条定制）。
3. `playerCombat.hitsLanded` 恒为 0（KI-53，无调用方）。
4. 真正的主观「打击感」是否达到商业 ARPG 手感属真人观感，自动化只能证明 FX/镜头/hit-stop/语音确实发生且受预算约束（KI-42）。
5. Safari / 真实低端设备下的 `HTMLAudioElement` 自动播放策略、MP3 解码与 `THREE.Points` 性能 `NOT_TESTED`（KI-43 延续）。
