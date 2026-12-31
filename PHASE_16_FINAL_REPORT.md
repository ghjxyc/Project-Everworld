# Phase 16 最终报告 — 战斗表现与角色声音沉浸升级（v1.9.0）

> 日期：2026-12-31（Asia/Shanghai）　基线：**v1.8.0**　目标/发布：**v1.9.0**　存档：`SAVE_VERSION = 6`（未升版，旧档兼容）　原创 GLB：仍 8 个　地图/主线/Boss：未改
>
> **边界声明**：本报告中的全部测试、截图、性能采样与线上探针均来自**自动化脚本**（Vitest 单测 + 无头 Edge 浏览器脚本 + 有头 Edge 性能采样 + GitHub Actions/Pages + 线上探针），**不是真人试玩**。战斗升级后的手感是否“有满足感且不过度晃屏”、合成/神经语音听感是否自然，均**未经真人复验与人工听校**；`KI-42` 保持 **`WAITING_FOR_USER_PLAYTEST`**。
>
> 本报告是 Phase 16 的总入口。分报告：`PHASE_16_AUDIT.md`（审计与预算）、`PHASE_16_VOICE_ASSET_PLAN.md`（语音资产清单）、`PHASE_16_COMBAT_PRESENTATION_PLAN.md`（战斗表现设计）、`PHASE_16_COMBAT_REPORT.md`（战斗实现）、`PHASE_16_VOICE_REPORT.md`（语音实现）、`PHASE_16_PERFORMANCE_REPORT.md`（性能）、`PHASE_16_REGRESSION_REPORT.md`（测试与回归）。

## A. 发布记录（Git / CI / Pages / 线上探针 / Tag）

> 待发布完成后回填（提交链、CI run、Deploy Pages run、线上探针结果、annotated tag 对象 id、main→develop 同步）。

- 分支工作流：自本地 `develop`（`726f497`）新建 `feature/phase16-combat-voice` → push → 合并 develop → 合并 main；未强制推送、未覆盖历史 tag、未改动已有提交。
- 版本：`package.json` `1.9.0`；新增 scripts `voice:build`、`e2e:phase16`、`regression:phase16:history`、`pages:probe:phase16`、`perf:phase16`；结局版本副标题与制作名单版本 `v1.8.0 → v1.9.0`；`SAVE_VERSION` 保持 `6`。
- 线上探针：`node scripts/pages-phase16-live-probe.mjs`（结果待回填）。
- Tag：annotated tag `v1.9.0`（待创建）。

## B. 指令执行对照

| 任务书要求 | 实际完成 | 证据 |
| --- | --- | --- |
| 16-A 全项目审计（战斗 / 音频 / 剧情角色） | 审计战斗系统、音频系统、对话与剧情文本，输出 3 份文档（`PHASE_16_AUDIT.md` 含 P16-A01..A08 发现表、性能预算、合规；`PHASE_16_VOICE_ASSET_PLAN.md` 131 条清单；`PHASE_16_COMBAT_PRESENTATION_PLAN.md`） | 3 份 `PHASE_16_*` 文档 |
| 16-B 战斗表现升级（C 档） | 统一战斗表现系统：`combatPresentation.ts`（纯逻辑/状态机，约 556 行）+ `combatFx.ts`（对象池 240 粒子/10 环/6 弧/延迟队列，约 544 行）+ `cameraImpulse.ts`（6 槽冲量，约 119 行）；命中/受击/闪避/格挡/破防/击杀反馈、顿帧 ≤90 ms、9 类镜头冲量、5 个新合成音效、普通敌人 4 种死亡表现、3 精英专属、3 Boss 专属死亡演出、三档画质整合 | `PHASE_16_COMBAT_REPORT.md`、`tests/phase16.test.ts` 31 项、`phase16-e2e`、`phase16-perf` |
| 16-C 统一中文语音系统（B 档） | `VoiceManager` 单实例（`src/game/voice.ts`）+ `public/audio/voice/manifest.json` + `VoiceSettings`（独立 localStorage `everworld.settings.volume.v1`）+ `audio.ts` 总线音量（master/music/sfx/voice）；播放/停止/跳过/快速连按不叠音/对话切换停音/关闭停音/资源释放/失败降级 `blocked/error/missing/muted`；6 个角色声音设定档；131 条静态普通话 MP3；离线生成管线 `tools/voice/build-voice.mjs` + `voice-script.json` | `PHASE_16_VOICE_REPORT.md`、`tests/phase16.test.ts`、`phase16-e2e` C1–C7 / 6.1a–d |
| 16-D 对话与音频整合 | 对话面板新增说话者头像、语音状态、跳过按钮（仅播放时显示）、Boss 字幕行、过场跳过提示；四轨音量滑杆在暂停菜单；首次交互解锁 `AudioContext` 沿用既有机制；语音未加载/缺失/被拦截不阻塞文字对话 | `index.html`、`src/style.css`、`src/game/ui.ts`、`phase16-e2e` |
| 16-E 整合与性能 | 有头 Edge 7 场景采样、FX 池上限、战后池归零、语音文件预算、画质档生效、切场景释放；`PHASE_16_PERFORMANCE_REPORT.md` | `docs/evidence/phase16-perf.json` |
| 16-F 测试/回归/发布 | ESLint 0、tsc 0、Vitest 41 文件 434 项、build 成功；`phase16-e2e` 32/32；`phase16-perf` 10/10；历史回归 17/17（Phase 06–16）；线上探针见 §A | `PHASE_16_REGRESSION_REPORT.md`、§A |
| 文档（九） | 新建 8 份 `PHASE_16_*.md`（AUDIT、VOICE_ASSET_PLAN、COMBAT_PRESENTATION_PLAN、COMBAT_REPORT、VOICE_REPORT、PERFORMANCE_REPORT、REGRESSION_REPORT、FINAL_REPORT）；更新 README、CHANGELOG、GAME_DESIGN_DOCUMENT（§29）、docs/PERFORMANCE（§0-K）、KNOWN_ISSUES（Phase 16 段 KI-50..54）、TEST_REPORT（Phase 16 段）、PROJECT_PHASE15_ROADMAP（§6–§9） | 仓库文档、§A 提交链 |
| 十一 长期自主开发机制 | 给出 Phase 17 候选建议（见 §F），未擅自启动 | 本报告 §F、`PROJECT_PHASE15_ROADMAP.md` §9 |

## C. 玩家实际能感受到的战斗变化（已实现）

**命中 / 受击 / 闪避 / 格挡 / 破防 / 击杀反馈**

- **每次真实命中**：命中点爆出主题色粒子 + 扩散环 + 扇形斩击弧（与受击音效同帧触发）；轻击/重击/闪避反击在粒子量、斩击弧宽度、环大小、顿帧时长、音效（新增 `playHitHeavy` 重击、`playDodgeCounter` 闪避反击）与镜头强度上均不同。
- **Hit Stop**：轻击约 30 ms / 闪避反击约 50 ms / 重击约 55 ms，暴击 +12 ms、击杀 +18 ms，Boss 上限 70 ms、全局上限 90 ms；只把战斗模拟步长缩到 0.12×，世界时钟、Boss 阈值、冷却不减少，不改变任何判定顺序。
- **镜头冲量**：轻击轻推、重击后推、暴击滚转、击杀后推 0.08 s、精英击杀 0.14 s + FOV 微升、闪避侧倾、玩家受击侧向滚转 0.10 s、Boss 转阶段脉冲；全部 0.12–0.6 s 内衰减完毕。
- **受击**：玩家受伤新增方向性粒子 + `playPlayerHurt` + 镜头冲量；闪避新增 `playDodgeFx`；Boss 转阶段新增 `playBossPhasePulse` 环 + 镜头冲量 + 转阶段语音/字幕。
- **音效**：新增 5 个实时合成音效（`playHitHeavy / playDodgeCounter / playEliteDeath / playBossDeath / playVictorySting`），全部 WebAudio 实时合成，无新增音频文件。

**已拥有专属死亡表现的普通敌人（4 种，按类型区分）**

| 敌人 | 死亡表现 |
| --- | --- |
| 苔原巡行兽 `marauder` | `dust-collapse` 尘屑向下塌落（16 粒，无环） |
| 霜垣哨兵 `sentinel` | `shard-shatter` 冰片向外迸裂（18 粒 + 1 环） |
| 霜垣哨长 `sentinel-captain` | `shard-shatter` 加强（22 粒 + 1 环） |
| 雾沼游魂 `mire-marauder` | `mist-wisps` 雾丝上飘（22 粒，无环） |

**已拥有专属死亡演出的精英（3 个，全部）**

- 苔原守望者 `elite-grove`：`elite-moss-bloom` 32 粒苔绿金 + 2 层环（r=4.4）+ 地面辉光；
- 湿地铁卫 `elite-reed`：`elite-reed-burst` 30 粒青白 + 2 环（r=4.0）；
- 霜原哨长 `elite-frost`：`elite-frost-shatter` 34 粒冰蓝 + 2 环（r=4.6）；
- 三者共同：`elite-kill` 镜头冲量 + FOV 微升 + `playEliteDeath` + 既有击败横幅与奖励 toast 同步出现。

**已拥有完整专属死亡演出的 Boss（3 个，全部：专属 FX + 过场机位 + 过场横幅/字幕 + 死亡语音 + 胜利音效）**

| Boss | 死亡 FX | 过场标题 / 字幕 | 时长 高/中/低 |
| --- | --- | --- | --- |
| 蚀潮沼主 `boss-mire` | `boss-mire-tide` 54 粒 + 3 环（r=7.2）+ 辉光 + 上涌 + 屏闪 | 「讨伐成功 · 沉星渡 / 蚀潮沼主 · 潮退」；「潮门沉寂，落星台前的雾缓缓退开。」 | 2.2 / 1.6 / 0.9 s |
| 霜镜司辰 `boss-frost` | `boss-frost-mirror` 52 粒 + 3 环（r=6.8）+ 辉光 + 上涌 | 「讨伐成功 · 霜垣盐原 / 霜镜司辰 · 镜散」；「残像崩作流霜，旧观星台的星晷重新亮起。」 | 同上 |
| 守夜残影·无相 `boss-gate` | `boss-gate-veil` 58 粒 + 3 环（r=7.6）+ 辉光 + 上涌 | 「讨伐成功 · 星门 / 守夜残影 · 无相 · 礼成」；「旧规矩散作星屑。它守了百年的门，今夜终于为来者敞开。」 | 同上 |

- 过场机位：围绕 Boss 推近、FOV 56→48、环绕半径 6.4→4.6；`#cinematic-skip` 提示可见；0.12 s 保护窗后 `E / 空格 / 左键 / 重击 / 跳跃 / 暂停` 均可跳过；无输入 ≤2.2 s 自动结束。
- **奖励/任务/存档先于过场结算**；刷新后 Boss 不复活、过场不重播；玩家死亡、进入结局、回标题、重生均强制结束过场并恢复相机。
- 修复历史回归中发现的真实缺陷 **KI-50（P1）**：过场冻结期间击杀刀后摇与缓冲的下一刀（`pendingLight`）被保留到过场后首帧自动挥出、`hitStopRemaining` 未消费 → 过场结束后 0.4–1.0 s 内 E 交互被 `interactionRules` 判 busy（真人连按攻击键时同样发生）。修复：`playerCombat.cancelAction()` 在过场始末调用、清零 hitStop、过场时长按画质档。

**画质档整合**：高（全量粒子/环/弧/镜头/屏闪/2.2 s 过场）→ 中（粒子 ×0.6、镜头 ×0.65、顿帧 ×0.85、1.6 s）→ 低（粒子 ×0.25、无环无弧无镜头无屏闪、顿帧 ×0.5、0.9 s，保留核心命中粒子/基础受击闪避/死亡基础粒子/Boss 横幅与全部语音）。切换画质即时生效，不重建场景。`liveFx` 上限 高 32 / 中 20 / 低 10。

**如实未做/限制**：`leaf-dissolve / star-motes` 两种死亡风格仅类型保留、当前无敌人映射；低画质无镜头冲量与屏闪是设计取舍；手感是否达到商业 ARPG 水准未经真人确认（KI-42）。

## D. 语音覆盖率（B 档，实测与 `public/audio/voice/manifest.json` 一致）

| 项目 | 数值 |
| --- | --- |
| 清单行数 / 缺失 | **131** 条，`coverageComplete: true`，`missing: []` |
| 文件 | `public/audio/voice/manifest.json` + 6 个子目录（keeper 55 / artisan 28 / ranger 33 / boss-mire 5 / boss-frost 5 / boss-gate 5） |
| 声音设定 | keeper 岑岚 `zh-CN-XiaoxiaoNeural` −6%/−3 Hz；artisan 闻砚 `zh-CN-YunxiNeural` −4%/−2 Hz；ranger 云朔 `zh-CN-YunjianNeural` −2%/−4 Hz；boss-mire `zh-CN-YunyangNeural` −14%/−12 Hz；boss-frost `zh-CN-XiaoyiNeural` −8%/−6 Hz；boss-gate `zh-CN-YunxiaNeural` −16%/−10 Hz（6 个不同音色，无重复） |
| 分类 | 主线节点对白 12 / 主线提示 20 / 结局 3 / 支线 12 / 问候 15 / 环境 4 / 基础对话树 50 / Boss 5 类各 3（登场、开战、二阶段、攻击提示、死亡） |

| 范围 | 覆盖 |
| --- | --- |
| **三域 Boss**（蚀潮沼主 / 霜镜司辰 / 守夜残影·无相）× 5 类语音 | **15/15 = 100%**（登场、开战、二阶段转换、关键提示、死亡），带字幕 |
| **主要角色** 岑岚 / 闻砚 / 云朔 | 55 / 28 / 33 = **116 条**；`dialogues.ts` 全部静态单句台词入清单 |
| **主线关键对白** | 主线节点 12 + 主线提示 20 + 结局 3 = **35 条全部有语音**（按静态单句口径 100%） |
| **普通 NPC** | 本作正式 NPC 仅岑岚/闻砚/云朔 3 位（均主要角色）；问候 15 + 环境 4 + 基础对话树 50 = 69 条短语音；其余动态长文本仍为文字（B 档边界） |
| **仍缺语音（如实披露，KI-52）** | ① `decorateWithPhase04C` 的 5 条多说话者动态台词；② 含 `${}` 插值的运行时文案（计数、地点、目标数、赠礼限额等）；③ 制作/交付/赠礼/委托进度等拼接对白；④ 见闻录与结局旁白。**动态拼接句覆盖率 0%**；不阻塞任何任务或对话（文字始终保留） |

**音频格式与资源体积**：MP3（24 kHz、48 kbps、单声道、ID3v2）；**131 条 / 4,936,608 B（约 4.71 MiB）/ 822.8 s（约 13.7 分钟）**，平均 37.7 kB、6.3 s/条；`dist` 13.51 MB。

**外部服务与费用**：**离线生成用了外部服务**——Microsoft Edge 在线神经语音（通过开源 `edge-tts` 客户端经本机代理），仅用于离线批量生成静态 MP3；**游戏运行时零外部 TTS 请求、断网可玩、不绑任何付费 API；费用 0 元，无需 API Key**。**授权边界（KI-51，需用户决策）**：`edge-tts` 不是微软正式商用接口，无商用 SLA 或明确再分发授权；当前个人/免费发布场景下使用，若商用或需明确授权，可按 `tools/voice/voice-script.json` 用自有录音或持牌 TTS 重渲染替换（文件名由文本哈希决定，替换素材无需改代码）。

**对话与音频体验**：`VoiceManager` 状态 `idle | playing | missing | muted | error | blocked`；对话切换、跳过（`X`）、关闭对话、快速连按 `E` 均正确停/切不叠音；主音量 0 → `muted` 文字仍可读；四轨音量（master 0.8 / music 0.65 / sfx 0.85 / voice 0.95 默认值）写独立 localStorage 并跨刷新持久化，**不改 `SAVE_VERSION = 6` 存档格式**；语音加载失败/缺失/被浏览器拦截自动退回文字，不阻塞游戏。

## E. 测试、性能与部署结果摘要

| 项 | 结果 |
| --- | --- |
| ESLint / `tsc --noEmit` | 0 error / 0 error |
| Vitest | **41 文件 / 434 项全部通过**（新增 `tests/phase16.test.ts` 31 项） |
| Vite build | 成功；`main-I8o5aWGl.js` 566.77 kB（gzip 194.35）、`three-vendor-Cl66O5D3.js` 618.10（151.83）、`main-CKax1HrJ.css` 56.59（12.73）、`gltf-loader-DDq2jOy-.js` 43.85（12.75）；`dist` 13.51 MB |
| `phase16-e2e.mjs`（无头 Edge，自动化） | **32/32 PASS**，consoleErrors=0 |
| `phase16-perf.mjs`（有头 Edge 1600×900，RTX 5060 Laptop，自动化） | **10/10 PASS**：xinglan 209.8 / combatHigh 194.2 / combatLow 165.1 / dialogueVoice 205.2 / bossCombat 141.4 / bossCinematic 183.6 / title 74.3 FPS；粒子峰值 64/240、`droppedFxTotal 0`、`maxLiveFx 5`、`maxHitStop 0.03/0.015`；战后 `aliveParticles/aliveRings/aliveSlashes/pending/liveFx` 全 0；`geo 599→620`、`tex 75→77`、`jsHeap 42.73 MB`；`vramMb`/`gpuFrameMs` 为 `null`（不可得，未伪造）；`timing`：titleReadyMs 3406 / firstEnterMs 2259。详见 `PHASE_16_PERFORMANCE_REPORT.md` |
| 全量历史回归（17 套件，Phase 06–16） | **17/17 通过**（约 15.3 分钟）：phase16-e2e 32/32、phase15-e2e 35/35、phase14-e2e 26/26、phase13-full-run 61/61、phase13-special-e2e 26/26、first-hour-audit-phase12 / browser-compat-phase12 / first-screen-phase12 / phase11-e2e / ki46-phase11d / phase10-e2e / browser-phase09-e2e / browser-phase08-e2e / browser-phase07a / browser-phase07b（14/14）/ browser-phase07d 均 exit 0、browser-phase06-regression 173/173。详见 `PHASE_16_REGRESSION_REPORT.md` |
| 迭代修复 | 首轮 16/17 → 定位并修复 KI-50 → 最终 17/17；历史脚本仅 3 处 11 行适配（2 个脚本击杀 Boss 后等待演出结束、1 个脚本版本字面量），无测试删除/放宽；`phase13-common.mjs` 未改 |
| 线上部署 | 见 §A |

**自动化与真人的区分**：以上全部是自动化验证。浏览器脚本以程序方式注入键鼠事件、以视口模拟分辨率，不覆盖真人手感、真实听感、真人误操作路径与真实设备差异。

## F. Phase 17 候选建议（仅建议，待用户确认，不擅自开工）

**整体评估**：v1.9.0 后游戏在功能完整性（开场→三域→三 Boss→正式结局→结局后探索）、稳定性（Phase 15 审计 21 项修复 + Phase 16 历史回归 17/17）、表现层（战斗反馈 + 语音）三层均已达到“可完整游玩的单人网页 3D 开放世界 ARPG”；但 Phase 15 设定的硬门禁——**真人完整通关**——仍未完成。因此最影响玩家体验的问题不再是“缺什么系统”，而是“真人上手时的观感与卡点是否可接受”，尤其是本阶段新加的战斗手感与语音。

| 候选 | 内容 | 谁来做 | 理由与优先级 |
| --- | --- | --- | --- |
| **17-A 真人通关验收 + 反馈闭环** | 用户按 `PHASE_14_A_PLAYTEST_GUIDE.md` 与 Phase 16 新增关注点（命中顿帧/镜头冲量是否舒适、精英与 Boss 死亡演出是否拖节奏、语音辨识度/语速/音量、字幕遮挡）完成至少一次从开场到结局（建议 1 次全新档 + 1 次旧 v6 档），逐条回传 | **必须用户参与** | P0。这是 Phase 15 硬目标的唯一未满足项，也是判断战斗/语音是否“到位”的唯一途径；自动化无法替代 |
| **17-B 全程体验低摩擦打磨** | 基于真人反馈与自动化全流程，清理剩余摩擦：首屏预热长帧（title P99 966.7 ms / max 1000 ms）定位与优化、自动存档/过场/覆盖层/焦点边界回归、语音被拦截时的一次性提示、低端画质自动推荐；**不新增地图/任务/Boss/系统** | 可自主执行 | P1。风险低、直接提升完成率；但不应该在真人反馈前盲目改手感参数 |
| **17-C 语音与字幕深化** | 补齐动态对白语音（若做，需动态文本预渲染或逐条定制）、少量情绪变体、字幕字号/背景可访问性选项、人工听校多音字 | 需用户先定授权与范围 | P2。取决于 KI-51 授权边界（商用/再分发）与用户对动态台词配音的意愿；超出 B 档边界 |
| **17-D 跨设备可玩性** | Safari/iOS 自动播放与音频解码验证、触屏控制、低端设备性能档位核实 | 需用户决策投入 | P3。投入大、收益取决于用户是否要把游戏推向移动端；当前 KI-43 一直 `NOT_TESTED` |

**不建议**：在 17-A 完成前开启新地图、新主线、新 Boss、联机、经济或付费系统。

## G. 尚未解决的问题 / 风险

| 编号 | 级别 | 说明 | 状态 |
| --- | --- | --- | --- |
| KI-42 | 门禁 | 真人复验战斗手感与语音听感、真人完整通关 | `WAITING_FOR_USER_PLAYTEST` |
| KI-50 | P1 | Boss 击杀过场后 0.4–1.0 s 内 E 交互被 busy 拒绝（首轮历史回归发现） | **已修复**（`cancelAction` + 清 hitStop + 画质化过场时长 + 2 单测；`phase13-full-run` 61/61） |
| KI-51 | 授权 | `edge-tts` 商用/再分发授权边界 | 待用户决策；零费用、运行时不依赖外部 TTS |
| KI-52 | 边界 | 动态插值/多说话者/拼接对白/旁白无语音 | 按 B 档边界接受；若补需用户定范围 |
| KI-53 | P3 | `playerCombat.hitsLanded` 恒 0（仅内部 debug 字段、无调用方） | 未改语义，已登记 |
| KI-54 | 边界 | 语音无人工听校（多音字/断句） | 待真人试听 |
| KI-43 | 边界 | Safari/iOS、真实移动设备、低端硬件、触屏 `NOT_TESTED` | 未变 |
| KI-49 | 观察 | `phase13-full-run` 精英前摇采样敏感 | 本轮 61/61 未触发；脚本未改 |
| 观察 | — | `ki46-phase11d` 第 1 次冷启首入 150 ms 长帧（exit 0）；`first-screen-phase12` titleInteractive 2.04 s（v1.8.0 记载 1.58–1.90 s） | 自动化环境冷启波动，已如实记录；待有头/真人对首屏手感判断 |
| 既有 | — | KI-41/44/46/47/48 等 v1.8.0 既有观察项 | 复核见 `KNOWN_ISSUES.md` Phase 16 段 |

## H. 红线与边界检查

- 未改主线剧情文本、角色关系、三域地图、Boss 名称/设定/机制/阈值、任务结构、掉落数值、敌人 HP/伤害/攻速/韧性；未删除任何 NPC/Boss/功能。
- `SAVE_VERSION` 保持 6，旧档兼容（历史回归 `browser-phase06-regression` 173/173、`browser-compat-phase12` v6 写入/刷新恢复通过）；四轨音量只进独立 localStorage。
- 未提交 API Key/代理/临时文件；`tools/voice` 仅 3 个文件；`public/audio/voice` 131 个 MP3，无静音占位、无未授权真人克隆。
- 未把静音或空文件冒充配音；未把“接口接通”说成“配音完成”——131 条为真实生成的 MP3（ID3 头、字节数与时长经单测、e2e、探针校验），缺口已列在 §D。
- 未覆盖历史 tag、未 force push、未重写历史；历史测试未删除、未放宽（3 处 11 行适配已说明）。
- 自动化测试未被表述为真人体验。

## I. 关键自主决策复盘

1. **语音生成方式**：选择 `edge-tts` 离线生成静态 MP3（0 元、无需 API Key、可批量替换），而非在运行时接外部 TTS——满足“运行时不绑外部 TTS”硬要求，同时把授权边界如实登记 KI-51 交由用户决策。
2. **语音清单以文本哈希为 key**（如 `keeper-5275d1b4`）：替换某句文本或更换声线后自动失配并可重渲染，旧文件可清理；替换为自有录音只需覆盖同名文件。
3. **Boss 死亡演出设为 ≤2.2 s、0.12 s 保护窗、多键可跳过、奖励先结算**：在“有演出”与“不阻塞结算/不夺控制/不影响下一场战斗”之间取平衡；时长随画质档缩短（中 1.6 / 低 0.9 s）。
4. **顿帧只缩战斗模拟步长**：不碰世界时钟与 Boss 计时，避免影响昼夜与机制；全局上限 90 ms 防“卡顿感”。
5. **KI-50 修复选择在过场始末取消玩家动作并清 hitStop**，而不是让交互规则在过场后豁免 busy——后者会引入“战斗中可随时对话”的新漏洞。
6. **KI-53 不改 `hitsLanded` 语义**：该字段无任何调用方，改动只会制造虚假的“已修”信号；登记为 QA 指标缺陷。
7. **历史脚本适配最小化**：只加“击杀 Boss 后等待演出结束”的等待与版本字面量更新，不删除、不放宽任何断言，`phase13-common.mjs` 零改动。
