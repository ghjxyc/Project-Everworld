# Known Issues

- 更新时间：2027-01-02（Asia/Shanghai）
- 适用版本：**v2.0.0 正式版**（2027-01-01 正式上线；2027-01-02 维护更新修复问题清单 EW-01～EW-09；存档 v6 保持；8 个原创 GLB；131 条 Kokoro 语音 MP3 + 6 首循环配乐 MP3；相对 v1.10.0 无玩法/剧情/数值改动）
- 说明：以下最新一段为当前真实状态；v2.0.0 首发与更早条目保留为历史记录（其中的「触屏未实现 / 无导出导入」等描述只代表当时状态）。

## v2.0.0 维护更新复核（2027-01-02，问题清单 EW-01～EW-09）

原始清单：`ISSUE_LIST_v2.0.0_2027-01-02.md`（基线 `fd68f45`）；修复报告：`V2_0_0_ISSUE_FIX_REPORT.md`；自动化验收：`node scripts/v200-issue-fixes-verify.mjs` **51/51 PASS**、consoleErrors=0（无头 Edge，production preview，证据 `docs/evidence/v200-issue-fixes-verify.json` + `docs/evidence/v200fix-*.png` 7 张）。

- **EW-01（P1，已关闭）：相机树冠遮挡**。`camera.ts` 新增仅相机使用的 `CanopyObstacle` 与 `canopyRadiusAt / hitsCanopy`，`sampleBoomOcclusion()` 在既有地形/碰撞体探测之外逐采样点检测树冠（包裹镜头枢轴的树冠跳过）；`nature.ts` 从几何顶点量取树冠轮廓（`measureCanopyProfile`）并为 76 棵树注册障碍（`baseY` 取自地形高度）；`app.ts` 把 `world.cameraObstacles` 交给相机。`tests/camera-canopy.test.ts` 5 项；浏览器实测期望镜头位深入树冠 0.57–0.94 m 时 `occluded=true, occlusionRatio≈0.808`，臂长 4.35→3.56 m，镜头落在树冠外。**残余**：只做「收短镜头臂」，未做清单方案 B 的树冠透明淡化（InstancedMesh 未单独淡化）。
- **EW-02（P2，已关闭——范围：触屏最小集）**：`touchControls.ts` + `input.ts` 虚拟输入层：左下虚拟摇杆、右下 6 键（轻击/重击/翻滚/跳跃/互动/暂停，暂停键占 3×2 网格左上）、拖动屏幕转视角（触屏不走 pointer lock）、双击摇杆 320 ms 疾行、触屏设备默认「低」画质；`body.touch-ui` 下 `touch-action: none`、`overscroll-behavior: none`，窄屏（≤560px 高）教程卡改泊中上不再压住按钮簇。`tests/touch-controls.test.ts` 7 项；Chromium 移动视口模拟 844×390 / 640×360 自动化实测（摇杆推动移动、双击疾行、松手清零、拖屏转视角、轻击计数 +1、互动键唤醒苔金林信标、暂停键开合面板、640×360 下摇杆/6 键/状态卡/教学卡全部在视口内且两两不重叠）。**KI-43 仍开放**：真实 Android Chrome / iOS Safari、真实手机性能、双指缩放均未在真机验证；`touch-action` 只保证触屏层与画布不触发手势，不代表真机整页行为已测。
- **EW-03（P2，已关闭）**：`save.ts` 新增 `EWSAVE1:` 文本码 `encodeSaveCode / decodeSaveCode / saveCodeErrorMessage`（区分 空 / 格式错 / 损坏 / 不支持的版本 / 内容非法），解码后走既有 `migrateSaveGame → parseSaveGame`；暂停面板「导出存档码 / 导入存档码」+ 状态行；`app.ts` 导出→复制、导入→重盖 `savedAt`→`applySaveToGame`→写回存储→toast。`tests/save-transfer.test.ts` 6 项；浏览器实测导出码 3,256 字符、导入后位置/时间/熟练度/朝向恢复、非法码提示且不覆盖存档、localStorage 键仍在。
- **EW-04（P2，开放——延后）**：`src/game/app.ts` 仍约 8,500 行（基线 8,382，本轮 EW 修复 +118 行），未拆分。清单本身注明「与功能迭代并行推进，不单独排期」；建议按 `worldAssembly.ts` / `uiBindings.ts` / `inputBindings.ts` 分批搬移，每批只搬不改行为，靠 463 项单测 + `phase13-full-run` 兜底。
- **EW-05（P3，已关闭）**：`ui.ts` 以 `updateEnemyBar` 可见性驱动 `#hud[data-combat]`；战斗中 toast 上限 2，优先级 < 2 的（见闻录、拾取、自动存档等）延后到脱战后放出，脱战恢复上限 3；`#proficiency-hud` 默认折叠为「探索 · 战斗 · 生活」三个等级，`#quest-tracker` 可折叠；战斗中隐藏 `.objective-detail` 与底部 `.controls-hint`。**同 11A-01 约束**：探索中浏览器指针锁定使鼠标点击落在画布上，HUD 折叠按钮真实鼠标不可点，因此新增键盘热键 `C`（熟练度详情）/ `T`（折叠札记），按钮上也标出角标；`debugToast` 新增仅调试用的 `hold` 参数（跳过自动消失计时，供慢速软件截图取证，正常流程不受影响）。实测 1920×1080 与 1280×720 战斗态：左侧常驻 3 块、toast 2 张且 DOM 同步、中心窗口无 HUD 侵占；截图 `v200fix-ew05-hud-combat-1080p.png` / `-720p.png` 可见两张高优先级提示。**追加修复（用户反馈 2027-01-02）**：按 `E` 交互后顶部提示条与目标指南针（如「星辉信标 · 约 139 m」）文字重叠——`.toast-layer` 原 `top: 22px`、`.objective-compass` 原 `top: 34px`；现将指南针上移至 `top: 10px`、提示层下移至 `top: 48px`（矮屏 36px），提示条固定显示在罗盘下方；验收新增 1080p / 720p 两项「提示条顶边 ≥ 罗盘底边且不相交」检查，合计 **51/51 PASS**。
- **EW-06（P3，已关闭——范围：高画质前后量化）**：`terrain.ts` 下调盐壳/盐壳暗部/盐镜/岩/路配色基色；`app.ts` 霜垣区域叠加 `FROSTVEIL_REGION_EXPOSURE_TRIM=0.9`、`FROSTVEIL_REGION_BLOOM_TRIM=0.6`。同机位（`setWorldTime(1,630)` + `teleportToFrostveil('basin')`，high）中央窗口亮度统计：修复前（`phase10d-perf-frostveil-basin-high.png`）meanLuma 199.1 / 高亮(≥200) 60.57% / 暗部 0.94%；修复后（`v200fix-ew06-frostveil-basin-high.png`）meanLuma 159.5 / 高亮 0.43% / 暗部 5.53%，未压死（max 252.1、min 9.5）。**残余**：清单验收写的「三档画质各一张对比图」只完成了高画质，中/低画质未做前后对照，也未在真人观感上复评。
- **EW-07（P3，已关闭）**：`vite.config.ts` `sourcemap: process.env.EVERWORLD_SOURCEMAP === '1'`；最终 `dist` 161 个文件 / 12,538,460 B / **0 个 `.map`**。
- **EW-08（P4，已关闭）**：`GAME_OVERVIEW.md` 口径改为 84 文件 45,428 行（约 4.5 万行）、Vitest 45 文件 463 项、`dist` 161 文件 / 11.95 MiB、脚本 93 个；`GAME_OVERVIEW.md` 已入库并列入 `README.md` 文档索引。
- **EW-09（P4，风险提示——已登记，待用户定夺）**：公开检索可见海外同名条目——Steam 游戏 `EverWorld`（Light Up Game Studios，2022）与 K.A. Applegate 的小说系列 `Everworld`；中文名「星岚驿」检索未见同名游戏。**未做**中国商标网官方检索，**未改名**；若正式推广，建议以中文名为主名或另拟英文副标题。
- **验证**：`npm run lint` 0、`npm run typecheck` 0、`npm run test` **45 文件 / 463 项**全过、`npm run build` 成功、`node scripts/v200-issue-fixes-verify.mjs` **51/51**。本轮未重跑 17 套历史回归、未重采样有头 FPS。

## v2.0.0 正式版复核（2027-01-01）

- **上线决策（用户 2027-01-01）**：以现有三区域 + 15 主线内容作为**正式版**（1.0 内容规模，不扩图）；**代码 MIT + 游戏内容保留所有权利**；**先 PC 键鼠上线，移动端触屏后续更新**。
- **KI-42（真人试玩，已关闭）**：2027-01-01 用户本人完成一次从标题页到正式结局《长夜有灯》的真人完整通关，反馈「我玩了一遍感觉已经很可以了」，未报告 A/B/C 类问题（未提供逐项评分与截图）。记录见 `PHASE_14_FEEDBACK_LOG.md` PF14-001 与 `docs/evidence/v2.0-playtest-user.md`。**Phase 15 门禁 #14 满足**；这是该项目首次真人完整通关。
- **KI-54（语音与配乐人工听感，关闭）**：用户在完整通关过程中实际收听了 Kokoro 语音与 ACE-Step 配乐并给出整体「已经很可以了」的评价；**不宣称逐句/逐曲听校**，仅表示未发现影响体验的听感问题。
- **KI-55（配乐形态，关闭为已知产品特征）**：配乐仍为 54–64 s 整曲淡出淡入循环（非音乐级无缝）、单候选生成，已在 `RELEASE_NOTES_v2.0.0.md` §5 向玩家写明；不再作为上线阻断项。
- **KI-56（配乐自动播放 blocked→retry，仍观察）**：Safari/iOS 实机仍未测（并入 KI-43）；桌面 Edge 线上自动化实测 `playing`。
- **KI-43（跨浏览器/设备，开放，范围已决策）**：按用户决策**先 PC 键鼠上线**，移动端触屏（虚拟摇杆等）作为后续更新；Safari / 真实移动 / 低端硬件仍 `NOT_TESTED`，已在 `RELEASE_NOTES_v2.0.0.md` §3/§5 与 README 中明示。
- **合规待办关闭**：`ASSET_MANIFEST.md` §5 所列发布前待办已完成——`LICENSE`（代码 MIT）、`CONTENT-LICENSE.md`（内容保留）、`THIRD_PARTY_NOTICES.md`（Three.js MIT 全文 + Kokoro-82M / ACE-Step 1.5 来源与 AI 声明）、`PRIVACY.md` 均已落在仓库根目录并由构建复制进 `dist/` 随 Pages 发布；Issue 模板与标题页反馈入口已上线。
- **KI-52 / KI-53 / KI-41 / KI-44 / KI-46 / KI-47 / KI-48 / KI-49（观察/低优先级）**：沿用 v1.9.0/v1.10.0 口径，未在本版修复；其中 KI-52（部分对白无语音）、KI-55（非无缝循环）、KI-43（仅 PC 键鼠）已写入玩家可见的 `RELEASE_NOTES_v2.0.0.md` §5 已知限制。v2.0.0 为文案/合规/发布改动，未改渲染管线与关卡逻辑，**不宣称新 FPS 基线**。
- **验证**：见 `V2_0_0_RELEASE_REPORT.md` §2（CI、专项 E2E、全量回归与线上探针）。
- **发布验证（v2.0.0）**：见 `V2_0_0_RELEASE_REPORT.md` §3。

## v1.10.0 复核（2027-01-01）

- **KI-51（`edge-tts` 授权边界，已解决并关闭）**：131 条语音已全部由 **Kokoro-82M-v1.1-zh**（Apache-2.0，本地离线 ONNX，`kokoro-onnx 0.7.0` + `misaki-fork[zh] 0.9.6`）重渲染替换，仓库内不再包含 `edge-tts` 生成的 MP3；旧素材仅存于仓库外备份 `%LOCALAPPDATA%\.everworld-tools\backup\voice-edge-tts-v1.9.0\`，不随仓库/GitHub Pages 分发。结果为 131/131、4,946,214 B / 813.6 s（原 4,936,608 B / 822.8 s），`tests/phase16.test.ts` 31/31。旧生成器 `tools/voice/build-voice.mjs` 保留为 `npm run voice:build:legacy` 仅供追溯。详见 `PHASE_16_VOICE_REPORT.md` §8。
- **KI-54（更新，P3）：语音与配乐均无人工听校/复听**。Kokoro 语音只经文件头/大小/时长/电平自动校验与 `voice_probe.py` 候选筛选（时长 + 自相关 F0），未逐句听校多音字、断句、情绪与 6 个音色的辨识度；配乐只经 ffprobe 时长、两遍 R128 loudnorm、volumedetect 非静音、ID3 头与浏览器真实播放校验，未人工复听风格贴合度与旋律质量。听感需真人复听。
- **KI-55（新登记，P3，观察）：配乐形态与生成边界**。6 首 BGM 为 ACE-Step 1.5 `acestep-v15-turbo`（MIT，DiT-only 8 步、固定 seed）生成的 54–64 s 器乐，预生成时长本身较短，按整曲 `afade` 淡入淡出后 `<audio loop>` 循环，**不是音乐级无缝循环**（循环接缝处有淡出/淡入）；每首为一次性生成（未做多候选试听挑选），风格贴合度与是否出现生成器常见的旋律重复/音色漂移未经人审。切换配乐为交叉淡出/淡入（1.1 s / 1.8 s），不叠播。
- **KI-56（新登记，P3，观察）：配乐自动播放策略**。与语音同源：浏览器在无用户手势时可能拦截标题曲 `play()`，此时 `state=blocked`、记 `blocked` 计数，在「开始新的旅程 / 继续 / 声音开关」的手势内 `retry()`；桌面 Edge 自动化实测 `playing`，Safari/iOS 实机 `NOT_TESTED`（并入 KI-43 口径）。
- **KI-42（真人试玩，仍开放）**：`WAITING_FOR_USER_PLAYTEST` 不变；本轮新增语音与配乐仍只有自动化验证（`music-e2e` 11/11、`phase16-e2e` 32/32、`phase14-e2e` 26/26、线上探针），不等于真人听感或完整通关体验。
- **KI-43（浏览器/设备覆盖，仍开放）**：本地 Windows + Edge 无头验证；Safari / 真实移动设备 / 低端硬件 / 触屏 `NOT_TESTED` 不变。新增配乐使首页音频资产由 4.71 MiB 增至约 7.55 MiB（`dist` 约 16.3 MiB）。
- **KI-41 / KI-44 / KI-46 / KI-47 / KI-48 / KI-49 / KI-52 / KI-53**：v1.9.0 口径继续有效（本次未改渲染几何/贴图/点光/主线逻辑；未重建有头 FPS 基线，v1.10.0 不宣称新 FPS 数值；KI-48 的 v1.9.0 基线仍为最近一次有头采样）。新增 `MusicDirector` 运行时的资源边界：单 `<audio>` 实例，切歌时对旧元素 `pause()`+去 `src`+`load()`；DOM 中不插入节点，未单独测 detached 媒体元素。
- **验证**：CI（ESLint 0 / tsc 0 / Vitest 42 文件 446 项 / Vite build）；`music-e2e` 11/11；`phase16-e2e` 32/32；`phase14-e2e` 26/26；线上探针见 `V1_10_0_AUDIO_UPGRADE_REPORT.md` §A。**不写“全部通过”式笼统结论**：KI-42/KI-43 开放，KI-54/KI-55/KI-56 为观察项；仅 `phase16-e2e`/`phase14-e2e`/`music-e2e` 三套浏览器脚本在本版重跑，全量 17 套历史回归未在本版全量重跑。
- **发布验证（v1.10.0）**：已发布并核对——develop CI `53096687852` success、main CI `53096788335` success、Deploy Pages `53096788337` success、线上探针 `passed=true` 19/19（`docs/evidence/v110-pages-live.json`）、annotated tag `v1.10.0`；详见 `V1_10_0_AUDIO_UPGRADE_REPORT.md` §A。

## Phase 16 复核（v1.9.0，2026-12-31）

- **KI-50（新登记，P1，已修复并回归确认）：Boss 击杀过场结束后的输入缓冲 / 挥砍后摇 / hit-stop 余量**。首轮历史回归 `phase13-full-run` 在「击败蚀潮沼主后立即与云朔交谈」处失败（E 被 `interactionRules` 判 `busy`）。逐层插桩确认为三个叠加原因：过场冻结模拟 2.2 s 期间击杀那一刀的后摇被原样冻结；玩家在 Boss 倒下瞬间连按/缓冲的下一刀（`playerCombat.pendingLight`）留在控制器内，过场结束第一帧自动挥出；击杀时的 hit-stop 余量未在过场期间消费，过场后继续拖慢模拟 ≤90 ms。修复：`playerCombat.cancelAction()`（仅 `attack/dodge/hurt → idle`，清 `pending*/queued/attackSpec/击退/连段窗口`，不改 HP、不复活死者），在 `beginBossDefeatCinematic` 与 `endBossDefeatCinematic` 各调用一次；过场开始/结束清零 `hitStopRemaining`；过场时长改为按画质档 `fxScaleForQuality(...).bossCinematicSeconds`（高 2.2 / 中 1.6 / 低 0.9 s，原硬编码 2.2）。新增 2 项单测；`phase13-full-run` 修复后 **61/61**。
- **KI-42（真人试玩，仍开放）**：**`WAITING_FOR_USER_PLAYTEST`**。本轮完全由用户真人体验反馈驱动（敌人击杀反馈平淡、全程无角色语音），但升级后的**主观战斗手感（顿帧时长、镜头冲量强度、精英/Boss 演出观赏性）与语音听感（音色辨识度、语速、断句、情绪）未经真人复验**；自动化（`phase16-e2e` 32/32、`phase16-perf` 10/10）与历史回归只证明功能按设计发生且受限预算，不等同于真人体验。
- **KI-41（资源生命周期，实测有界，不宣称零泄漏）**：`phase16-perf.json`（有头 Edge 1600×900 / RTX 5060 Laptop）：基线与探索 geo 599 / tex 75–76 → 战斗 geo 600 / tex 77 → Boss 战与过场 geo 620 / tex 77 → 战后保持 620 / 77（Boss 场景实体与 FX 池驻留，属预期，不随战斗次数增长）；战斗粒子池峰值 64（上限 240）、`droppedFx 0`、战后 `aliveParticles/aliveRings/aliveSlashes/pending/liveFx` 全 0；JS 堆峰值 57.7 MB、战后 42.7 MB（无单向增长）。GPU 帧时间/显存 `null`（平台未暴露，不估算）。未做 detached DOM 专项与 120 s+ 长跑。
- **KI-43（浏览器/设备覆盖，仍开放）**：本轮仍仅本地 Windows + Edge（无头 E2E + 线上探针无头）与有头 Edge 性能。131 条 MP3 与 4 条音量滑杆仅在桌面 Edge/Chromium 实测；Safari / iOS 的 `HTMLAudioElement` 自动播放策略可能让首句进入 `blocked`（需再做一次手势才出声），`NOT_TESTED`；Chrome/Firefox 稳定版、真实移动设备、低端设备 `NOT_TESTED`；触屏未实现。
- **KI-44（首屏/预热，观察）**：`phase16-perf.json` 有头 `titleReadyMs 3406`、`firstEnterMs 2259`；标题页采样 P95 5.5 ms 但 P99 966.7 ms / 最大 1000 ms 为一次性的首屏预热长帧（与 Phase 14/15 同性质）；未做分包/懒加载，不宣称提速。`first-screen-phase12` 回归通过（结果见 `PHASE_16_REGRESSION_REPORT.md`）。
- **KI-46（区域首次进入/点光约束，观察）**：`ki46-phase11d` 回归通过；Phase 16 未新增动态 PointLight，未改地形/区域加载。
- **KI-47（矮屏观感，仍观察，P3）**：Phase 16 重写暂停菜单/音量面板 Phase 16 区块并新增 `@media (max-height:560px)` 极简档；640×400 / 800×500 / 1024×768 / 1280×720 / 1920×1080 的标题页、暂停+音量面板布局（无重叠、可点击、滑杆可达）由 `phase16-e2e` 自动化验证并截图（`docs/evidence/phase16-*.png`），未经真人目视确认观感。
- **KI-48（性能基线，已更新）**：v1.9.0 已用 `scripts/phase16-perf.mjs` 重建有头基线（1600×900，7 场景，10/10 checks PASS；xinglan 209.8 / combatHigh 194.2 / combatLow 165.1 / dialogueVoice 205.2 / bossCombat 141.4 / bossCinematic 183.6 FPS）；`combatLow` 单次采样 FPS 略低于高画质不作快慢结论；低端硬件与跨机表现未测。详见 `docs/PERFORMANCE.md §0-K` 与 `PHASE_16_PERFORMANCE_REPORT.md`。
- **KI-49（历史回归脚本采样敏感，仍登记，P3，仅测试脚本）**：`phase13-full-run` 的精英「telegraphed a windup」采样敏感性质未改（未放宽断言）；最终全量历史回归结果见 `PHASE_16_REGRESSION_REPORT.md` 与 `docs/evidence/phase16-history-regression.json`。
- **KI-51（新登记，P2，授权边界，需用户决策）：`edge-tts` 生成语音的商用/再分发授权**。131 条语音由开源 `edge-tts` 客户端调用 Microsoft Edge 在线神经语音离线生成（免费、无 Key），入库为静态 MP3；游戏运行时零外部 TTS 依赖、零费用。但 `edge-tts` 非微软正式商用接口，**无商用 SLA、无明确再分发授权**；当前按个人/免费公开仓库（GitHub Pages）使用。若项目商用或需要明确授权：应以自有录音或持牌 TTS 按 `tools/voice/voice-script.json` 重渲染替换（key 由文本哈希决定，替换素材无需改代码）。
- **KI-52（新登记，P3）：语音覆盖边界**。静态单句台词 100% 覆盖（主要 NPC 116 条 + Boss 15 条 = 131）；以下**无语音**，按 B 档「普通 NPC 以文字为主/动态文本文字呈现」边界接受：`decorateWithPhase04C` 的 5 条多说话者动态台词；含 `${}` 插值的运行时文案（计数、地点、目标数、赠礼限额等）；制作/交付/赠礼/委托进度等拼接对白；见闻录与结局旁白。
- **KI-53（新登记，P3）：`playerCombat.hitsLanded` 恒为 0**。`src/game/playerCombat.ts` 中 `const hitsLanded = 0` 从未递增，getter 永远返回 0；无任何调用方（仅内部 debug 字段）。本轮审计发现但未改其语义（避免误导性改动），登记观察。
- **KI-54（新登记，P3）：语音无人工听校**。构建脚本只校验文件头（ID3/`0xFF`）、大小、时长；未做逐句多音字/断句人工听校；6 个声音为通用神经音色 + 语速/音高调整，不是角色定制声线（B 档边界）。
- **Phase 16 变更摘要**：战斗 C 档（`combatPresentation.ts` / `combatFx.ts`（240 粒子池+10 环+6 弧）/`cameraImpulse.ts`；轻/重/闪避反击差异；Hit Stop ≤90 ms；11 种 `DeathFxStyle`；3 Boss 专属死亡 FX + 过场 + 死亡语音/字幕；三档画质裁剪；`audio.ts` 5 个新合成音效 + `master/music/sfx` 总线）；语音 B 档（`voice.ts` 单实例 `VoiceManager` + manifest 131 条 + `volume` 独立 localStorage 四轨音量 + 对话头像/语音状态/跳过/字幕 + Boss 5 类语音 + 降级为文字）；UI（5 分辨率标题/暂停布局、紧凑暂停块、音量面板）；`SAVE_VERSION` 保持 6、旧存档兼容、未改主线/数值/地图/结局文本。
- **验证**：CI（ESLint 0 / tsc 0 / Vitest **41 文件 434 项** / Vite build）；`phase16-e2e` **32/32**、`phase16-perf` **10/10**；历史回归 17 套件（Phase 06–16，明细见 `PHASE_16_REGRESSION_REPORT.md` 与 `docs/evidence/phase16-history-regression.json`）；**不写"全部通过"式笼统结论**：KI-42/KI-43/KI-51 开放，KI-47/KI-52/KI-53/KI-54 为观察项。
- **发布验证（v1.9.0）**：feature/phase16-combat-voice（`61f4ff0`→`1c86758`→`d3526ae`→`09afb7d`→`eb6de52`）→ develop 合并 `f015ebd`（CI `52880978885` success）→ main 合并 `531bc8b`（CI `52881225512` success、Deploy `52881225451` success）→ 探针迭代后修复提交 `eb6de52` → develop `ce7a1d5`（CI `52883839616` success）→ main `967b6a5`（CI `52885079009` success、Deploy `52885078961` success）→ 线上探针 **19/19** `passed=true`（`startedAt 2026-12-31T02:19:29.414Z`；HTTP 200、`v1.9.0 正式结局` bundle、manifest 131 行、4 声线 MP3 200 + `audio/mp3` + 字节等于 manifest + ID3、岑岚对话 `playing`/头像「岑」/跳过可见、`X` 跳过不推进、关闭停音、音量 0.55 持久且 schema 6、真实命中 FX + `hitStopPeak 0.03`、8 GLB 全 200、`graybox.html` 404（curl 复核）、console/page/failed 请求均 0）；annotated tag `v1.9.0`（对象 `bc38269d…` → `390b2c7`）未覆盖历史 Tag（`v1.8.0` 仍 `dba64d5` → `76baeae`），发布后 CI/Deploy（`390b2c7`、`24fbcea`、develop `6b4bc88`）均 success；证据 `docs/evidence/phase16-pages-live.json` 与 4 张截图。详见 `PHASE_16_FINAL_REPORT.md` §A。**KI-42 仍为 `WAITING_FOR_USER_PLAYTEST`，不因发布关闭；KI-51 `edge-tts` 授权边界待用户决策。**

## Phase 15 复核（v1.8.0，2026-12-30）

- **KI-41（观察，仍不宣称零泄漏）**：本轮未新增 WebGL 几何/贴图（新增为 DOM/CSS：罗盘、NPC 名牌、确认框、紧凑媒体查询、对话框徽章），未重新采样渲染器资源计数；仍引用 Phase 14-D 基线（`phase14-perf.json`：baseline geo 596/tex 76 → 峰值 666/79 → ending 597/78，无无界增长证据）。GPU 帧时间/显存 `null` 边界不变。
- **KI-42（真人试玩，仍开放）**：**`WAITING_FOR_USER_PLAYTEST`**。v1.7.0 真人反馈的 A–G 七类问题已修复并经自动化验证（`phase15-e2e` 35/35、`tests/phase15.test.ts` 14 项、历史回归 15/15），但**修复后的体感未经真人复验**，从开场到正式结局的真人完整通关仍未发生；`PHASE_14_PLAYTEST_GUIDE.md` 与 `PHASE_14_FEEDBACK_LOG.md` 继续有效。自动化浏览器测试不等同于真人体验。
- **KI-43（浏览器/设备覆盖，仍开放）**：本轮仍仅本地 Windows + Edge（无头 E2E + 线上探针无头）。Safari、Chrome/Firefox（本轮未重跑兼容脚本）、真实移动设备、低端设备 `NOT_TESTED`；触屏未实现。`phase15-e2e` 的 5 分辨率布局校验是桌面视口模拟，不等于真机。
- **KI-44（首屏/预热，观察）**：本轮 `first-screen-phase12` 重跑通过（冷启 errors=0，titleInteractive ~1.5 s，prewarm ~2.9 s）；未做分包/懒加载，不宣称提速。
- **KI-46（区域首次进入/点光约束，观察）**：`ki46-phase11d` 重跑通过（3 次首入 max ≤ ~21 ms、>50 ms 0 次、LongTask 0）；未新增动态点光。
- **KI-47（矮屏观感，新登记，P3）**：640×400 / 800×500 仅由自动化布局检查（重叠检测 + `elementFromPoint` 可点击性）与截图留证（`docs/evidence/phase15-{title,hud}-*.png`），未经真人目视确认观感。
- **KI-48（性能基线未重建，新登记，P3）**：v1.8.0 未重跑有头性能采样（`phase14-perf`/`phase15-perf` 均未在 v1.8.0 上执行）；由于未改渲染逻辑/资源数量，FPS 数据沿用 v1.7.0 基线，不宣称 v1.8.0 的 FPS 数值。
- **KI-49（历史回归脚本采样敏感，新登记，P3，仅测试脚本）**：`scripts/phase13-full-run.mjs` 的两项精英“telegraphed a windup”检查依赖 `phase13-common.mjs fightEnemy()` 对精英的 500 ms 预观察 + 约 100 ms 采样去捕捉被 `debugAttack` 打断的短暂 `windup` 状态，存在时序波动：本轮 4 次运行中 2 次 61/61、2 次 60/61（分别缺 `elite-reed`、`elite-grove` 的前摇采样，战斗 2.0–2.3 s 结束、无 console/page error）；同类精英前摇在 `phase13-special-e2e`（2000 ms 预观察）26/26 通过。不是游戏逻辑回归，未修改该历史脚本；如实记录，不掩盖。
- **Phase 15 修复摘要**：21 项缺陷全部修复（见 `PHASE_15_BUG_TRACKER.md`）——输入恢复统一/pauseQueued 残留/对话数字键/双击误选；savedAt ISO 比较/同步镜像与外部写入保护/异常姿态净化/自动存档 dt；采集 arming/教学提示优先级/残留与连弹/耗尽反馈；开局单一目标/罗盘/小地图/名牌；矮屏布局；游戏内重开确认；低 FPS 时钟；新游戏 saveAnchor 重置。
- **验证**：CI（ESLint 0 / tsc 0 / Vitest 40 文件 403 项 / build）；`phase15-e2e` 35/35；历史回归 15/15（明细见 `PHASE_15_REGRESSION_REPORT.md`）；线上探针见 `PHASE_15_FINAL_REPORT.md` §A。**不写“全部通过”式笼统结论**：KI-42/43 仍开放，KI-47/48 为新增观察项。
- **发布验证（v1.8.0）**：见 `PHASE_15_FINAL_REPORT.md` §A（CI / Deploy Pages / 线上探针 / annotated tag `v1.8.0`，未覆盖历史 Tag）。

## Phase 14 复核（v1.7.0，2026-12-30）

- **KI-41（观察，仍不宣称零泄漏）**：`phase14-perf.json`（有头 1920×1080 Edge / RTX 5060 Laptop）记录：baseline geo 596 / tex 76 → 7 场景（含 `boss-mire`、`boss-frost` 二阶段战斗与结局）后最高 geo 666 / tex 79 → `ending` 结束时 geo 597 / tex 78；资源差分仍在 Phase 13 同量级小幅残留（`baseGeo=596→597`、`baseTex=76→78`），**无无界增长证据**；本轮新增 Boss banner 为 DOM/CSS、结局动效为 CSS、`playBossPhase`/`playEndingDawn` 为 WebAudio 合成，不新增 WebGL 几何/贴图；未做 detached DOM 专项与 120s 长跑；GPU 帧时间/显存 `null`。
- **KI-42（真人试玩，仍开放）**：**`WAITING_FOR_USER_PLAYTEST`**。已交付 `PHASE_14_PLAYTEST_GUIDE.md`（17 步）与 `PHASE_14_FEEDBACK_LOG.md`（A/B/C/D/E 分类，D 类待补）；截至本版本**未收到任何真人试玩记录/截图，真实反馈 0 条**。自动化和性能脚本（含 `boss-gate` 真实闪避/攻击到二阶段/击杀/致死重生）只是脚本驱动证据，不是真人通关；Phase 15 第一门禁仍为真人完整通关。
- **KI-43（浏览器/设备覆盖，仍开放）**：本轮验证仅在本地 Windows + Edge（无头 E2E、有头性能）；Phase 12 的 Chrome for Testing / Playwright Firefox 无头 / 移动视口模拟结果不代表 Safari、真实移动设备、真实低端设备；触屏仍未实现；`NOT_TESTED` 状态未变。
- **KI-44（首屏/预热，观察）**：`phase14-perf.json` 记录 `titleReadyMs=1650`、`firstEnterMs=1899`（有头开发机）；`firstScreen:phase12` 3 次冷启 errors=0、titleInteractive ~1.50–1.53s、prewarm done ~2.7–3.0s。未做分包/懒加载，不宣称提速。
- **KI-46（区域首次进入/点光约束，观察）**：`phase14-perf.json` 记录 `frostveilActiveMs=52`、`frostveilReadyMs=392`（同会话、资源已在缓存条件）；`wetlandEnterMs=926`。主线精英/Boss 仍未新增动态 PointLight；本轮未重新引入 shader 批量重编译问题（programs 未单独计数，保留观察）。
- **Phase 14 修复/改进**：主线中后期 HUD 无最近目标与距离、小地图未跟随主线 → `getMainlineGuidance` + HUD/小地图接入 + `main-06`/`main-10` 两段式；幕切换 toast 被压后 → 优先级 3；Boss 二阶段反馈弱 → intro/phase2/defeat 横幅与机制关键词 + 阶段音效；结局硬编码旧版本/无章节/无入场/结局后世界不变 → 章节、v1.7.0、分段动画、晨曦、黎明音效、结局后持久化清晨与 HUD“天明 · 长夜有灯”、通关保存提示。
- **验证**：本地 CI（ESLint 0 / tsc 0 / Vitest **39 文件 389 项** / Vite build v1.7.0）；`phase14-e2e` **26/26**；`phase14-perf` **10/10**；Phase 13 全流程 61/61、special 26/26；Phase 12 首小时 18/18、兼容 20/20、首屏 3 次 errors=0；Phase 11 28/28、Phase 10 12/12、整合 7/7、Phase 09 30/30、Phase 08 16/16、fallback PASS、Phase 07-A 21/21、07-B 14/14、07-D 9/9、Phase 06 173/173。
- **已知限制**：真人完整通关与主观 Boss 难度/手感/结局演出感受未验证；无触屏；无第四地图/联机/经济/账号/付费/社交扩展；数值未改（本轮仅强化反馈与真实流程验证）；结局后原始存档 `worldTime` 不改写（由 `endingSeen` 驱动晨曦显示，属有意设计）。
- **发布验证（v1.7.0）**：feature `af66aa9` → develop 合并 `7f95e33`（CI `52742440897` success）→ main 合并 `397bc19`（CI `52742756559` success、Deploy Pages `52742756579` success）→ 线上探针 **15/15** `passed=true`（HTTP 200、schema v6、新档空主线、`main-06` guidance/小地图/HUD 距离、真实点击岑岚“星岚的异象”进入 `main-05`、`elite-grove` 生成、刷新恢复、boss banner 与结局 v1.7.0 标记存在、8 GLB 全 200、`graybox.html` 404、无错误）；annotated tag `v1.7.0` 未覆盖历史 Tag；证据 `docs/evidence/phase14-pages-live.json` 与 2 张截图。详见 `PHASE_14_FINAL_REPORT.md` §A。**KI-42 仍为 `WAITING_FOR_USER_PLAYTEST`，不因发布关闭。**

## Phase 13 复核（v1.6.0，2026-12-30）

- **KI-41（观察，仍不宣称零泄漏）**：`phase13-perf.json`（有头 1920×1080 Edge/RTX 5060 Laptop，headless=false）记录：baseline geo 358/tex 70 → 同时生成 3 Boss+3 精英（QA 压力夹具）geo 425/tex 73 → 战斗特效 geo 427/tex 73 → 状态切回无主线敌人 geo 359/tex 73；Boss-frost 击败并离开霜垣后 geo 364/tex 75、mainline 敌人 0。**观察项**：战斗后纹理 +3 未逐张命名，Boss 战斗期间几何体峰值 +69 在卸载后回落；未做 detached DOM 专项与 120s 长跑；GPU 帧时间/显存 `null`（平台未提供）。（本次有头采样 FPS：baseline 174 / 6 敌人压力 157.8 / 战斗 203.5 / 霜垣 164.1；仅本机参考，不宣称低端表现。）
- **KI-42（真人试玩，仍开放）**：`WAITING_FOR_USER_PLAYTEST`。Phase 13 完成自动化全流程通关（无头 Edge，61/61）与有头性能采样，但**没有真人从开场到正式结局的完整通关**；`PHASE_11A_PLAYTEST_PLAN.md` / `PHASE_11A_FEEDBACK_TEMPLATE.md` 继续有效，Phase 15 前必须安排真人完整通关。
- **KI-43（浏览器/设备覆盖，仍开放）**：Phase 13 仅在本地 Windows + Edge 无头（自动化 E2E）与 Edge 有头（性能）验证；Chrome/Firefox/Safari、真实移动设备、真实低端设备 `NOT_TESTED`；触屏未实现；移动视口/低画质档不等于真机。
- **KI-44（首屏/预热，观察）**：Phase 13 未重建无头首屏规范基线；新增主线代码与结局覆盖层已随构建打包，发布前构建成功（体积见最终报告）；未做分包/懒加载，不宣称提速。
- **KI-46（湿地/霜垣首次进入，观察）**：`phase13-perf.json` 记录 `frostveilActiveMs=29`、`frostveilReadyMs=853`（同会话首次进入霜垣，有头、资源已在内存/磁盘缓存条件）；`combatFx` p95 8.4 ms、霜垣场景 p95 11.6 ms；Phase 12 冷缓存残余单帧 58.3 ms 观察仍保留。主线敌人未新增动态 PointLight，未重新引入 Phase 11 的 shader 批量重编译问题（`programs` 未单独计数，保留观察）。
- **Phase 13 修复**：结局“继续探索”按钮无效（overlay 栈）；星门提示文案与主线状态不一致；损坏 `mainline` 乱序/结局计数；`main-10` 跳过盐碑卡关；远程精英观察站位脚本问题。
- **验证**：本地 CI（ESLint 0 / tsc 0 / Vitest 38 文件 380 项 / Vite build v1.6.0）；`phase13-full-run` 61/61；`phase13-special-e2e` 26/26；`phase13-perf` 5/5；历史回归 Phase 11 28/28、Phase 10 12/12、整合 7/7、Phase 09 30/30、Phase 08 16/16、fallback PASS、Phase 07-D 9/9、Phase 06 173/173、Phase 12 首小时 18/18（证据 `docs/evidence/phase13-reg-*.json`）。
- **已知限制**：真人完整通关与主观 Boss 难度/手感未验证；主线同时 3 Boss 为 QA 压力夹具（正常状态机同时仅一场遭遇）；无触屏；无第四地图/联机/经济/账号/付费/社交扩展。
- **发布验证（v1.6.0）**：main 合并 `2f57982` 的 main CI `52729764249` 与 Deploy Pages `52729764127` 均 success；线上探针 13/13 PASS（2026-12-30T10:22:41Z，Pages URL、schema v6、新档空主线、真实点击岑岚“星岚的异象”进入 `main-05`、`elite-grove` 生成、刷新恢复、结局屏《长夜有灯》、8 GLB 全 200；curl 复核 `graybox.html` 404）；annotated tag `v1.6.0` 未覆盖历史 Tag。详见 `PHASE_13_FINAL_REPORT.md` §A。KI-42 仍为 `WAITING_FOR_USER_PLAYTEST`，不因发布关闭。

## Phase 12-D 复核（v1.5.0，2026-12-30）

- **KI-41（观察，不宣称零泄漏）**：120 s 长跑（`phase12d-soak.json`）82 轮 / 19,353 帧 / avg 160.3 FPS / max 529.1 ms；Heap 29.86→31.52 MB（range 30.27–32.49，无单调增长）；Renderer geo 383→432（首次湿地后平台期）tex 70→72 programs 46→48；scene live 前后差集 0；Frostveil scope 每轮卸载 live=0；**detached DOM 未直接测量**；3 帧 >100 ms 未归因。
- **KI-42（真人试玩，仍开放）**：`WAITING_FOR_USER_PLAYTEST`。用户尚未提供试玩反馈/截图；12-A 只做自动化审查（18/18）与文档；复用 `PHASE_11A_PLAYTEST_PLAN.md` / `PHASE_11A_FEEDBACK_TEMPLATE.md`。自动化不等同真人。
- **KI-43（浏览器/设备覆盖，仍开放）**：Edge 159 / Chrome for Testing 161 / Playwright Firefox 162 无头自动化各 20/20 PASS（不是用户日常安装稳定版 Chrome/Firefox，且 Firefox 无头 fps 8.8 仅软件渲染参考）；移动视口 390×844 模拟 20/20（键鼠驱动，推荐 `low`）；**`input.ts` 无触屏控制，真实手机不可正常游玩**；Safari、真实移动设备、真实低端设备 `NOT_TESTED`；GPU 帧时间/显存 `null`。见 `PHASE_12B_BROWSER_TEST_REPORT.md`。
- **KI-44（口径已统一并建基线，观察）**：`scripts/first-screen-phase12.mjs` 规范 v1，无头 Edge 1280×720 本地 preview 3 次冷启动中位概算：HTML 11.8 / JS load 109.1 / uiInit 1.0 / Three 836.4 / scene 1164.6 / firstRender 4896.9 / titleInteractive 2092.2 / prewarm 4431.6 / GLB settled 11178.9 / playingFirstRaf 12134.2 ms；**与 Phase 11 脚本口径不同不可直接比较**；保留标题空闲预热，未做分包/懒加载，不宣称提速。见 `PHASE_12D_PERFORMANCE_REPORT.md` §1。
- **KI-46（趋势改善，保持观察）**：冷缓存 3 次首入 max **58.3 / 21.1 / 20.9 ms**（>50 ms 帧 1/0/0、>100 ms 0/0/0、LongTask 0/0/0；预热后 53.9/18.6/16.3 ms）；较 Phase 11 的 137.3 ms 下降，但冷缓存单帧 >50 ms 仍可复现，未彻底关闭。见 `phase12d-ki46.json`。
- **本阶段修复**：12-A-01 序章 Space/Enter 键盘推进；12-A-02 主线追踪目标（世界目标解析 + HUD 距离行 + 小地图 `main-quest`，不覆盖湿地每日）；12-A-03 接取/交付 Toast 当前目标/下一步。
- **未归因异常**：`archiveCaseHigh` 单帧 175 ms（其余 p95 7.4 ms）；soak 3 帧 >100 ms（max 529.1 ms）。
- **验证**：本地 CI（ESLint 0 / tsc 0 / Vitest 36 文件 366 项 / build v1.5.0）；首小时 18/18；兼容 20/20×4；全量回归 Phase 11 28/28、Phase 10 12/12、整合 7/7、Phase 09 30/30、Phase 08 16/16、fallback PASS、Phase 07-D 9/9、Phase 06 173/173；发布记录见 `PHASE_12D_FINAL_REPORT.md` §6。
- **已知限制**：触屏/移动端可玩未实现；Safari/真实低端未验证；真人试玩与完整通关未发生；Phase 15 主线/结局/Boss/成长平衡仍缺（见 `PROJECT_PHASE15_ROADMAP.md`）。

## Phase 11-D 复核（v1.4.0，2026-12-30）

- **KI-46（已定位根因并修复，D 级自动化确认；残余单帧观察）**：根因是敌方 LOD 隐藏其根节点下 `PointLight`，活动点光数 15↔16 变化触发 Three.js 材质 shader 缓存键变化，重编译 25–27 个已渲染材质程序。修复：`enemySystem.ts` 把哨兵/首领点光解耦到常驻 `enemy-lights` 组并在隐藏/死亡/重生时强度置 0（灯保持 active，活动灯数恒定）；`app.ts` 标题页空闲离屏预热。修复前 3 次 fresh context 首入 max 3641.5/158.3/166.6 ms、LongTask 2/1/1、programs +25~30；修复后 137.3/20.8/16.8 ms、LongTask 0/0/0、programs 53→53。残余冷缓存 run1 单帧 137.3 ms（+1 geo/+1 tex 首次上传、无 LongTask）；未经真人步行复核（KI-42）。证据 `PHASE_11D_PERFORMANCE_REPORT.md` §1、`phase11d-ki46-before.json`、`phase11d-ki46.json`。
- **KI-41（观察项，一次性预热平台期，未声称零泄漏）**：300 s / 190 轮长跑 Heap 30.37→31.99 MB（+1.62 MB，无单调增长）、Renderer geo 358→416 / tex 70→72 / programs 44→48（前两轮后平台期，range geo 414–416、tex 72）、场景 live 差集 0、霜垣 scope 每轮卸载 0；残余 58 geo/2 tex/4 programs 未逐一命名；313.8 s 中 2 帧 >100 ms（最大 404.2 ms）未归因。证据 `phase11d-soak.json`。
- **KI-44（观察项，口径已统一，未宣称提速）**：`perf-phase11d` 有头 1080p 本地 preview：titleReady 1428 ms、firstFrame 3382.6 ms（首次 shader 编译 1991.7 ms）、wallToPlaying 7375 ms；与 Phase 10 `boot-phase10d` 中位 1749.9/4246.2 ms 脚本口径不同不可直接比较；未做代码级首屏拆分。
- **KI-42（真人试玩，仍开放）**：`WAITING_FOR_USER_PLAYTEST`。已交付 `PHASE_11A_PLAYTEST_PLAN.md`（15–25 分钟）、`PHASE_11A_FEEDBACK_TEMPLATE.md`；自动化 E2E/性能/有头走查均不等于真人体验，未代填主观评价。
- **KI-43（浏览器/设备覆盖，仍开放）**：Edge PASS（仅自动化、仅本机）；Chrome/Firefox/Safari/移动端/真实低端设备 `NOT_TESTED`；触屏 `NOT_VERIFIED`；`low` 档为软件画质档非低端硬件实测；GPU 帧时间/显存 `null`。见 `PHASE_11B_BROWSER_COMPATIBILITY.md`。
- **11-A 新发现**：11A-01（指针锁定下提示卡按钮不可点，已修：Enter/X/暂停开关）、11A-02（霜原到达判定，已修：`frostveilArrived`）、11A-03（state 克隆漏 wetland 事件字段，已修）；11A-04～08 观察项见 `PHASE_11A_ISSUE_REGISTER.md`。
- **验证**：本地 CI（ESLint 0/tsc 0/Vitest 35 文件 357 项/build）、`phase11-e2e` 28/28、`phase10-e2e` 12/12、整合 7/7（Toast 上限断言适配为新系统合法 Toast，见 `PHASE_11D_REGRESSION_REPORT.md` §4）、Phase 09 30/30、Phase 08 16/16、fallback、Phase 07-D 9/9、Phase 06 173/173；线上探针见 `PHASE_11D_FINAL_REPORT.md` §6。
- **已知限制**：`north-road-ledger` 成功交付仅由单测覆盖（浏览器 E2E 覆盖接取与未达条件拒绝）；老存档未触发过的 `landmark:*` 不会凭空补录见闻录；离线/低端预热策略未单独验证。

## Phase 10-D 复核（v1.3.0，2026-12-30）

- **KI-41（已归因，降级为对象级命名观察，不再作为泄漏风险开放）**：`scripts/resources-phase10d.mjs` 无头 Edge 1280×720 318.52 s / 112 检查点（90 轮区域往返、17 轮战斗投射物、UI 开关、画质切换）：强制 GC 后 Heap 33.458→33.523 MB（+0.065 MB，全程 32.5–35.3 MB 无单调增长）、JS 事件监听器 71→71；Renderer g416/t72/p123→g432/t74/p127（+16 geometries / +2 textures / +4 programs）约 30 s 到达平台期后不再增长；场景索引静止差集 0，瞬态仅 1 个在飞敌方投射物（共享 `SphereGeometry` + 128×128 SpriteMaterial.map + 每次新建并 dispose 的 SpriteMaterial）；霜垣 `ResourceScope` 固定 77 项、每轮卸载 `liveResources=0`、renderer 峰值 g485/t75 离开后回落 g432/t74；GLB 缓存 8 项/2,296,572 B/evictions 0。**剩余**：未逐一命名这 16 个几何与 2 张贴图（归因为首次进入湿地/霜垣才上传的场景内已有资源），GPU 帧时间/显存 `null`；不宣称零泄漏。DOM `nodes` 839→975 为首次打开 UI 懒创建后的总节点数稳定值（非 detached 指标；detached 沿用 Phase 09-B 16→16，测试条件不同）。证据 `PHASE_10_D_REPORT.md` §2、`docs/evidence/phase10d-resources.json`。
- **KI-44（首屏冷启动，观察项，基线已重建）**：最终构建 3 次独立冷启动中位 titleShown **1749.9 ms** / firstFrame **4246.2 ms**（同口径 Phase 09-B 1467.8 / 3379.7 ms；10-D 第一组 1717.3 / 3992.2 ms）；主包大小未变（447.31 kB / gzip 152.61），renderer-init 未变慢，增量分散在 JS 创建阶段并有 session 抖动，原因未完全隔离。按 10-D-2 评估后未做代码级首屏优化（候选收益不可测或阻塞 0.8–1.9 s/损质量），保留原方案。见 `PHASE_10_PERFORMANCE_REPORT.md` §1。
- **KI-42（真人试玩，仍开放）**：有头自动走查/生命感观察/性能/截图均不能替代真人；10-D 未发生真人完整体验。低负担清单 `PHASE_10A_PLAYTEST_CHECKLIST.md`（15–25 分钟），状态与反馈方式见 `PHASE_10_PLAYTEST_STATUS.md`。
- **KI-43（浏览器/设备覆盖，仍开放）**：仍仅 Windows + Edge 159 + RTX 5060 Laptop 实测；Chrome/Firefox/Safari/移动端/真实低端设备未验证，`low` 档不是低端硬件验证。见 `PHASE_10_COMPATIBILITY_REPORT.md`。
- **KI-45（已修复并回归）**：手动存档确认 Toast 在 3 条 good Toast 已占满时被挤压排队不可见 → `ui.ts` 对 `存档已写入|手动存档` 提高至优先级 3 可抢占；`phase10-e2e` 新增断言（12/12），Phase 06 回归 173/173。夜间余烬休息点竞争修复保持通过（10-B 权重方案）。
- **KI-46（仍开放，观察项）**：湿地首次进入间歇停顿（10-B 3 次传送：8.3/424.6/216.8 ms，慢帧 JS ≤20 ms，疑似 GPU/呈现侧；离屏预热无收益已回退）；10-D 1080p 脚本湿地首次进入 max 45.9 ms / p99 19.0 ms 未复现 200–430 ms 级停顿。需 GPU trace 与真人步行复核。
- **10-D 验证**：本地 CI（ESLint 0/tsc 0/Vitest 34 文件 329 项/build）、phase10-e2e 12/12、phase09 30/30、phase08 16/16、fallback 通过、phase07d 9/9、phase06 173/173、整合 7/7、性能 15 阶段、资源长跑 318.52 s。
- **历史断言调整（未静默删除）**：Phase 09 E2E 的 calm-vs-salt-dust 绝对雾密度比较因采样时刻不同且 10-B 重调雾倍率而改为同帧归一化倍率比较（覆盖保留且更严格）；Phase 06 回归重生等待前加 2.3 s 以避开长跑无头 rAF 轮询竞态（断言不变）。详见 `PHASE_10_D_REPORT.md` §4.2。

## Phase 10-C 复核（v1.3.0 开发中，2026-12-30）

- **已完成并验证**：星岚 NPC 环境手势/接近招呼/低频闲谈；湿地芦苇风摆、夜间萤火（单 Points 64 粒）、4 涟漪（共享几何/材质）；霜垣确定性风向/阵风与粒子画质降采样（high 150/90、standard≈98/59、low≈68/41）；生境/天气音频偏置；世界时钟一致性。无头 E2E 11/11、有头自动观察 10/10、Vitest 34 文件/329 项。证据 `PHASE_10C_REPORT.md`、`docs/evidence/phase10c-liveliness.json` 与 9 张 `phase10c-*.png`。
- **未新增外部资产**：无新 GLB/贴图/音频文件；萤火/涟漪为程序化常驻几何，芦苇风摆仅着色器；详见 `PHASE_10C_ASSET_AND_PERFORMANCE.md`。
- **保持开放**：KI-42 真人试玩（有头自动≠真人）；KI-43 浏览器/设备覆盖（仍仅 Edge + RTX 5060 Laptop，无低端设备实测）；KI-46 湿地首入间歇停顿根因未定位；KI-41 残余资源增长对象级归因转入 10-D；KI-44 冷启动基线待 10-D 重建。
## Phase 10-B 复核（v1.3.0 开发中，2026-12-30）

- **KI-45（已修复）**：`findInteractionTarget()` 对休息点候选距离加 0.68 权重、工作台 0.9；无头 E2E 在第 1 日 01:08 得到 `interaction.kind='rest'`，按 E 后 `restCount` 0→1，无残留 overlay。见 `PHASE_10_B_REPORT.md`、`docs/evidence/phase10-e2e.json`。
- **KI-46（新增，观察项，未关闭）**：湿地首次进入间歇性停顿。有头 Edge 1920×1080 high 3 次脚本传送：2/3 次首帧 216.8–424.6ms（中位最大帧 216.8ms），1/3 次无停顿；慢帧中 JS 逻辑 ≤20ms，停顿在 rAF 之外（GPU/呈现侧疑似）。离屏预热试验无可靠收益且自身阻塞 0.8–1.9s，已回退。历史 75ms 未稳定复现；需 GPU trace/真人步行复核。证据 `docs/evidence/phase10b-wetland-entry-before2.json`、`after4.json`。
- **Toast / 天气**：调度器上限 3 可见/12 队列、去重与关键抢占经 `phase10-e2e` 验证；cold-wind 曝光 .90/雾 1.08、salt-dust 曝光 .87/雾 1.24，材质高光下调，AI 目检仅确认无明显泛白，真人观感仍开放（KI-42）。
- **KI-42/KI-43/KI-44**：保持开放/观察。
## Phase 10-A 复核（v1.3.0 开发中，2026-12-30）

- **KI-42（真人体验，仍开放）**：10-A 已建立并自动执行三域脚本走查（有头 Edge，18/19，唯一失败见 KI-45），交付 `PHASE_10A_PLAYTEST_CHECKLIST.md`（约 15–25 分钟）。真人完整体验仍未发生，保留开放。
- **KI-43（浏览器/设备覆盖，仍开放）**：本机仅安装 Edge；Chrome/Firefox/Safari 未安装、无移动端/真实低端设备。10-A 仅完成 Edge 实测 + 静态 API 扫描（`PHASE_10A_COMPATIBILITY_REPORT.md`），不宣称全平台兼容。
- **KI-44（首屏冷启动，保持观察）**：Phase 10 尚未重建冷启动基线；计划在 10-D 同条件重测后决定是否安全微优化。
- **KI-45（新增，交互竞争，10-B 修复）**：第 1 日 01:08 在星岚余烬休息点，夜间岑岚站位与休息点交互半径重叠，交互提示为 `npc/keeper`，按 E 打开对话而非休息，`restCount` 不增长；10-A 自动走查 4 次重试均复现，导致休息断言失败。10-B 修复并复测。
- **10-A 自动走查证据**：`docs/evidence/phase10a-experience.json`、24 张 `phase10a-*.png`。rAF 快照（非正式性能报告）：星岚 185.88 FPS / p95 8.4ms；湿地 134.96 / 12.5ms；霜垣 210.08 / 8.4ms。
## Phase 09 复核（v1.2.0 候选，2026-12-30）

- **KI-41（残余资源增长，部分归因 / 观察项，未关闭）**：`scripts/memory-phase09b.mjs` 无头 4 轮 182.83 s + CDP 强制 GC：Heap 20.672→19.390 MB（无增长）、Detached DOM 16→16、霜垣 `liveResources=0`；相对 baseline 场景差集仅为敌人在飞投射物：共享 `SphereGeometry(0.14,12,10)` v143（uuid `ae444d13…`）+ 共享 128×128 发光贴图（`49be6d03…`）+ 每次发射新建、命中/落地/超时即 `dispose()` 的 `SpriteMaterial`（`enemySystem.ts:841-856/1360-1420`），cycle-1/3 出现、cycle-2/4 归零，不是霜垣泄漏。GLB 缓存 6→8 项 / 2,296,572 B（上限 16 项 / 24 MiB，有界保留）。未能复现 Phase 08 的特定 +8 geometry/+1 texture 集合；Renderer 在 tick 189 出现一次 +14 geometry / +1 texture 台阶后持平（场景计数不变，仍为 655/16；未逐一命名这 14 个对象，不认定为“正常”，保留观察）。证据：`docs/evidence/phase09b-resources.json`、`PHASE_09_B_REPORT.md`。
- **KI-44（首屏时间回退，已归因 / 观察项）**：3 次独立冷启动中位 titleShown 1467.8 ms、firstFrame 3379.7 ms（Phase 08 3186.4 ms，+193.3 ms / +6.1%）。分段定位：增量在 title 之前，冷启动 `renderer-init` 402.7 ms（Phase 08 热会话 15.9 ms）；title→first-frame 首次渲染段 1951.3 ms 与 Phase 08 1974.6 ms 基本持平；JS 主包 +8.2 KB（下载 37.4 ms）。未做牺牲画面/资源治理的降法；保留基线观察。证据：`docs/evidence/phase09b-boot.json`、`PHASE_09_B_REPORT.md`。
- **KI-42（真人体验未完成，仍开放）**：09-A 有头 Edge 自动体验 6/6 + AI 看图仅覆盖移动/鼠标/对话/截图/画质档；**无真人完整步行穿越三域**，相机避障/遮挡淡出/盐晶过曝/盐镜反光/LOD 跳变/新 HUD/真实探索体验仍需人工。截图审阅发现并已修复：旧观星台被山体内壁遮挡空白（`world.ts` `northStretch 0.62→1.35`）、刻石锚点遮挡（移至 `(-15.4,-172.4)`）、湿地 HUD 区域名错误。保留观察项：cold-wind 局部偏亮/雾较浓、toast 叠放、渡口锚点贴近立柱。人工检查清单见 `PHASE_09_A_REPORT.md` §6。
- **KI-43（浏览器/设备覆盖不足，仍开放）**：仅本机 Edge（以及有头 Edge）验证；本机 Chrome/Firefox 未安装、Safari/移动端不支持、无真实低端设备；Low 档是 RTX 5060 Laptop 软件限制档，不是低端硬件测试。证据：`PHASE_09_A_REPORT.md` §4–5。
- **新增体验观察（低优先级）**：湿地首次进入 `wetlandExploreHigh` 出现一次 75 ms 单帧（首次上传/编译；预热后 max 20.9 ms、p50 8.2 / p95 12.6 / p99 16.7 ms）；湿地高画质 660–715 calls / 71–73 万 tris 为三域最重；星岚驿 1 帧 58.5 ms、听风脊 1 帧 45.8 ms（自动采样单帧抖动）。不构成当前阻断。
- **边界/限制**：快照版本保持 `phase08-visual`（历史回归脚本耦合，不视为缺陷）；`scripts/browser-phase06-regression.mjs` 工作台配方数 7→9 已按 Phase 09 合法内容更新；GPU 帧时间/显存 `null`。

## 历史：Phase 08 复核（v1.1.0，2026-12-30）

- 已关闭/已处理：KI-27（区域资源生命周期治理）、KI-40（相机 swept-sphere 避障与遮挡淡出，自动化通过、真人观感待补）、KI-38 低档切换停顿（Phase 08 自动采样 0 帧 >100 ms）。

## 已关闭

### ~~KI-45 — 夜间余烬休息点被岑岚 NPC 交互抢占（已于 Phase 10-B 修复，Phase 10-D 回归）~~（已关闭 2026-12-30）

- 现象：第 1 日 01:08 在星岚余烬休息点，`findInteractionTarget()` 解析为 `npc/keeper`，按 E 打开对话而非休息，`restCount` 不增；10-A 自动走查复现 4 次。
- 处理：10-B `findInteractionTarget()` 对休息点候选距离施加 0.68 权重（工作台 0.9），`phase10-e2e` 验证夜间解析为 rest 且 `restCount` 0→1；10-D `phase10-e2e` 12/12、整合 7/7 继续通过。
- 关联修复（10-D）：手动存档确认 Toast 在 3 条 good Toast 占满时不可见 → `ui.ts` 提高 `存档已写入|手动存档` 至优先级 3 可抢占，`phase10-e2e` 新增断言、Phase 06 回归 173/173。

### ~~KI-24 — 派生体力上限未进入玩家控制器（已于 Phase 03-D 关闭）~~（已关闭 2026-12-29）

- 现象：D1/D2 提升 `maxStamina` 后面板显示 108/114，但 `player.ts` 固定 `STAMINA_MAX = 100` 且 `app.ts` 5 处 `player.stamina = 100`，休憩/重生/读档后体力被夹回 100，与派生属性不一致。
- 处理：`PlayerController.maxStamina` + `setMaxStamina(value, grantDelta)`；`syncEquipmentStats()` 同步上限；休憩/重生/读档回满改用 `player.maxStamina`；`tests/player.test.ts` 4 项 + E2E 实测 `player.stamina === 102`（探索 Lv.2 后）；提交 `f819517`。

### ~~KI-17 — 默认视角 Draw Calls 升高~~（已于 Phase 03-D 大幅缓解）

- 03-C 基线：默认视角 Draw Calls 1166（03-B 探针口径 1180）、阴影投射体 339、网格 551、几何体 543。
- 03-D：新增通用静态刚体合批 `renderBatch.ts` 并接入 structures / npcSystem / enemySystem / character（动态、透明、带子节点对象通过 `userData.noBake` 或规则排除），默认视角 Draw Calls **1166 → 811（−30.4%）**、阴影投射体 339 → 204（−39.8%）、网格 551 → 387、几何体 543 → 379、可见三角面保持 339,506 不变。证据：`docs/evidence/phase03d-perf-*.json`、`docs/PERFORMANCE.md`。
- 剩余：NPC 约 71 个网格、主角约 58 个网格因材质/阴影标志不同无法继续同桶合并；NPC 剩余 Draw Calls 未再压降（诚实记为部分关闭，后续若引入更少材质变体可再评估）。

### ~~KI-01 — 五个设计字母缺少原始释义~~（已关闭 2026-12-29）

- 用户确认：E/E/B/A/D；已写入 `GAME_DESIGN_DOCUMENT.md` 第 2 节并作为长期约束。

### ~~KI-02 — GitHub 远程仓库未创建~~（已关闭 2026-12-29）

- 已创建公开仓库 `ghjxyc/Project-Everworld`（id `1516072932`），配置 `main`/`develop` upstream；Actions 运行见 `TEST_REPORT.md` §7。

### ~~Phase 02 KI-05 子项“无帧时间 P95/内存曲线”~~（已于 Phase 03-A 关闭）

- 已实现 `PerformanceMonitor` 与有头 `npm run perf`：帧间隔/CPU/render 均值与 P95、draw calls、三角面、JS Heap 趋势与长时采样；结果见 `TEST_REPORT.md` §4。

### ~~KI-16 — 历史证据文件被新构建重跑更新~~（03-B 起关闭，证据只增不改）

- Phase 03-B/03-C 均保持旧证据未改动；03-C 回归脚本中误指向 `phase03b-*.png` 的 20 张截图已改为 `phase03c-reg-legacy-*.png` 并重跑验证，`git status` 对 `phase03b-*` 零修改。

### ~~KI-18 — 玩家攻击命中仍使用基础属性而非派生属性~~（已于 Phase 03-C 关闭）

- `app.ts` 的 `handlePlayerAttackHit` 已改用 `getDerivedAttributes()`；护符及未来攻击型装备/增益会真实参与 `enemySystem.applyPlayerHit` 命中公式。

### ~~KI-19 — 背包/工作台面板状态仍为并列布尔，尚无统一 overlay 栈~~（已于 Phase 03-C 关闭）

- 新增 `src/game/overlay.ts` 统一互斥栈（inventory/station/dialogue/questLog），`app.ts` 通过单一 `overlays` 实例处理 open/push/close/top/size 与顶层 Esc；`tests/overlay.test.ts` 5 项与 E2E 互斥验证通过。

### ~~KI-20 — 休息尚未推进世界时间~~（已于 Phase 03-C 关闭）

- 驿火休憩完成提交点已调用 `advanceWorldTimeByGameMinutes(state, 120)` 并刷新环境/NPC/任务；E2E 实测 17:30 休息后到 `第 1 日 19:42 夜晚` 并自动存 v4。

## 当前已知问题与限制

### KI-27 — 资源与内存增长（Phase 08-A 大幅收敛；残余 KI-41 未关闭）

- 严重度：低（已确认来源已修复；不宣称零泄漏）
- Phase 07：300.99 s 长跑 Heap +1.427 MB、节点 +17,542、Renderer geometries 435→539（+104）、textures 73→194（+121）、Detached 16→16、监听 69→69。
- Phase 08（`docs/evidence/phase08a-longrun.json`，301.99 s，3 个区域往返周期）：Heap 32.524→35.068 MB（三轮 +2.544 MB；第 2 轮 +0.227、第 3 轮 −0.116）；Renderer geometries 429→446（+17：+9/+0/+8）、textures 72→74（+2：+1/0/+1）、programs 98→128（+30 首次 shader 上载后 127→128）；Detached 16 稳定、监听 71 稳定；霜垣区域作用域每轮卸载后 `liveResources=0`；`consoleErrors/pageErrors=[]`。
- 已确认并修复：区域独占资源无所有权/无释放入口、异步加载竞态、GLB LRU 无 pin 保护。仍存在第 3 轮 +8 geometries/+1 texture 未完全对象级归因（见 KI-41）。

### KI-41 — 300 s 长跑末轮残余 Renderer 资源（Phase 10-D 已归因为一次性预热台阶，降级为对象级命名观察）

- 严重度：低（观察项；**不宣称零泄漏**）
- 现象：`phase08a-longrun.json` 第 3 轮卸载态 +8 geometries/+1 texture（未定位对象）；Phase 09-B 无头 182.83 s 差集仅投射物、Renderer 一次 +14 geometry/+1 texture 台阶（场景计数不变）。
- Phase 10-D：`docs/evidence/phase10d-resources.json`（318.52 s / 112 检查点）确认 Renderer 由基线 g416/t72 升至 g432/t74 后 90 轮区域往返不再增长，场景索引静止差集 0、瞬态仅 1 个在飞敌方投射物；霜垣 77 项 scope 每轮卸载归 0；Heap 强制 GC 后 +0.065 MB。归因为湿地在内场景资源“首次可见才上传 GPU”的一次性预热，而非逐轮泄漏。剩余：16 个几何/2 张贴图未逐一命名；`resources-phase10d.mjs` 的 DOM 字段为总节点数而非 detached。后续若要彻底关闭，可对场景对象逐个打 owner 名并补 CDP Heap Snapshot。证据：`PHASE_10_D_REPORT.md` §2。

### KI-42 — 真人视觉/操作验收未完成（Phase 08-D 新增，Phase 10 仍未关闭）

- 严重度：中（自动化证据充分，但观感/可操作性仍需真人确认）
- 10-D 状态：**仍未完成**；三域自动走查（10-A 18/19，KI-45 已修）、生命感有头自动观察（10-C 10/10）、1080p 性能与 318.52 s 资源长跑均已执行，但无真人完整步行/战斗/任务体验。清单 `PHASE_10A_PLAYTEST_CHECKLIST.md`（15–25 分钟），状态与反馈方式见 `PHASE_10_PLAYTEST_STATUS.md`。
- 10-A 发现并修复：KI-45（夜间余烬休息点被岑岚交互抢占）已在 10-B 修复并在 10-D 回归；其余体验观察（cold-wind 泛白/雾浓已调曝光 0.90/雾 1.08；salt-dust 曝光 0.87/雾 1.24）仅 AI 目检，真人观感仍开放。

### KI-43 — 多浏览器/真实低端硬件未验证（Phase 08-D 新增，Phase 10 仍未关闭）

- 严重度：低–中
- 本机未安装 Chrome（标准路径/App Paths/Playwright 缓存均未找到）与 Firefox，仅 Edge（Chromium 内核，159+）完成自动化验证；Safari、移动端未测。
- low 档为软件限制模拟档（pixelRatio 0.7、far 320、无阴影 pass、无 Bloom、植被 0.65，10-C 增加霜垣/湿地粒子降采样），有头 1080p 自动采样不代表真实低端硬件；GPU 帧时间/显存 `null`。
- 10-D 状态：仅新增 Edge 实测场景（10-C 生命感、10-D 性能/长跑/整合），矩阵未扩大；详见 `PHASE_10_COMPATIBILITY_REPORT.md`。

### KI-44 — 首屏冷启动观察项（Phase 10-D 已重建基线）

- 严重度：低
- 历史：Phase 08-D `firstFrame 3186.4 ms / titleReady 1263 ms`（Phase 07 2867.7 / 1220.7）；Phase 09-B 冷启动中位 `titleShown 1467.8 ms / firstFrame 3379.7 ms`（renderer-init 402.7 ms、首次渲染段 1951.3 ms）。
- Phase 10-D：最终构建 3 次冷启动中位 **titleShown 1749.9 ms / firstFrame 4246.2 ms**（第一组 1717.3 / 3992.2；renderer-init 387.8 ms、world-create 583.4 ms、首次渲染段 2378.4 ms）；主包大小未变，增量分散在 JS 创建阶段并伴随 session 抖动，原因未完全隔离。评估后未做代码级首屏优化（无可靠收益/可能损质量），保留 Phase 09 原方案。详见 `PHASE_10_PERFORMANCE_REPORT.md` §1。

### KI-27-old — Heap 长跑锯齿与对象级归因（05-A/05-C 已补 300 s + Heap Snapshot；仍不宣称零泄漏）

- 严重度：低（观察项，非已确认泄漏；**不宣称无内存泄漏**）
- 04-C 记录：185 s 前后半均值 +0.57 MB，范围 26.74–53.04 MB，末 36.02 MB。
- 05-A 300 s 长跑（`docs/evidence/phase05-memory.json`，150 循环，`--expose-gc`，含移动/战斗/采集/背包/跨区/UI 与 CDP Heap Snapshot）：Heap 稳态 23.17 → 25.82 MB（+2.65 MB），范围 23.17–50.37 MB；渲染器几何体 356→497、纹理 29→31、程序 61→107；DOM 284→892；时间线显示约 210 s 后几何/程序/DOM 进入平台期（一次性进入战斗/营地/残塔等新变体懒创建）。两次堆快照总大小 25,818,107 → 30,124,392 B（+4,306,285 B），detached 节点 10→10、大小 668,568→668,568 B（delta 0）；增长主要 `array:(object elements)` +1042.4 KiB、`InstructionStream` +475.6 KiB、`Object` +447.4 KiB、`WebGLVertexArrayObject` +176.1 KiB、`WebGLUniformLocation` +165.6 KiB、`Array` +154 KiB。
- 05-C 185 s 有头长跑（`phase05-perf-after.json`）：90 样本；初始 36.05 → 结束 36.82 MB；范围 28.12–56.57 MB；前半 40.48 → 后半 41.15（+0.67 MB）；0–30 s 40.85、30–90 s 40.05、90–150 s 38.95、最后 30 s 45.38 MB；40 次 ≥0.25 MB 回落（累计 390.35 MB，最大 24.99 MB）；末值接近初始、无持续单调抬升，但最后 30 s 均值高于初始，不能排除缓慢累积。
- 处理：保留 `browser-memory-phase05.mjs` 与 `perf-phase05.mjs` 采样；已确认增长主要为渲染缓存与一次性场景变体，未发现 detached DOM 或每循环重复创建路径。限制：均单次运行，未做多轮强制 GC 后对象级对比；后续可在 Phase 06 加缓存上限/多轮对比。

### KI-28 — ~~沉星渡湿地环境叙事与日常委托尚未接线~~（已于 Phase 04-C 关闭）

- 严重度：—（已关闭）
- 04-C 已实现 5 处环境叙事物件 `E` 阅读（`lore:<id>` +15 探索 XP、`loreRead`）、3 处湿地地标发现（+25 探索 XP）、岑岚/闻砚/云朔状态问候与分支话题 + Lv.7 各一次性 +20 对应熟练度、2 条日常委托与跨日重置、`daily`/`npcChoices` 存档清洗；主线任务流程/状态机不变，分支只影响问候语与对话文本，不锁定任务/奖励/装备/探索区域。E2E 64/64 与 `tests/phase04c.test.ts` 20 项覆盖。

### ~~KI-29 — 第四信标沿用既有 `beacon:<id>` 经验事件~~（已关闭 2026-12-29）

- 04-B 用户正式决定：`beacon:wetland` 保留现有一次性 +50 探索 XP，不并入新的熟练度里程碑事件表，不改变既有信标奖励规则；已写入 `PHASE_04B_PLAN.md` §2，单测 `keeps beacon:wetland as a one-time +50 exploration reward outside the new milestone event table` 与 E2E 覆盖锁定。

### ~~KI-30 — 首屏加载与舆图逐像素烘焙开销~~（Phase 05-A 已分段归因，保留首帧瓶颈观察 2026-12-29）

- 严重度：低（已定位，未做进一步优化）
- 现象：04-A/04-B/04-C `sceneLoadMs` 2296.8 / 2445.8 / 2366.8 ms；Phase 05 有头 `sceneLoadMs=2626.2 ms`、`wallTimeToPlayingMs=3871 ms`（单次，波动大）。
- 05-A 分段归因（headless 1600×900，`phase05a-e2e.json`；有头 `phase05-perf-after.json` 的 `bootProfile` 一致）：title 1200.3 ms / 1285.3 ms；firstFrame 2684.9 / 2807.7 ms；UI 0.4/0.6 ms；renderer-init 434.2/316.4 ms；world-create 303.1/375.1 ms；environment PMREM 158.2/203.8 ms；systems-init 161.5/183.4 ms；save-load 20.6/25.2 ms；**title→first-frame 首帧渲染准备 1484.6 / 1522.4 ms**。主瓶颈是 EffectComposer/着色器首次编译 + 320×320 舆图烘焙；JS 加载与存档读取占比小。
- 已做：`bootProfile.ts` 分段计时 + QA `getBootProfile()`；GLTFLoader 拆为懒加载 `gltf-loader` chunk（44.90 kB / gz 13.16）；3 个 GLB 首帧后异步加载（loadMs 543.9/537.4 ms），不阻塞标题/首次可操作。
- 未做（Phase 06 候选）：延后/缓存舆图烘焙、着色器预热或加载进度条、首屏分包；不削弱现有功能。

### KI-31 — 历史阶段自动化脚本与当前快照/schema 不匹配

- 严重度：低（仅历史入口）
- 现象：`smoke:phase03d` / `regression:phase03d` / `perf:phase03d` 仍保留供追溯（旧快照/schema v5）；`smoke:phase04a` / `perf:phase04a` 为 04-A 历史证据脚本；`smoke:phase04b` / `perf:phase04b` 为 04-B 历史脚本；`regression:phase04a` 含旧假设 `enemies.length===3`、`camp.every(!alive)` 与 6 张配方卡，不再通过；`smoke:phase04c` / `regression:phase04c` / `perf:phase04c` / `pages:probe:phase04c` 断言旧快照 `phase04c-wetland`，保留为历史证据脚本不删不改。
- 处理：当前门禁切换为 Phase 05：`smoke`=`browser-phase05a-e2e.mjs`（44 项）+ `visual:phase05b`=`browser-phase05b-visual-e2e.mjs`（31 项）、`regression`=`browser-phase05-regression.mjs`（173 项，基于 04-C 仅改证据前缀 `phase05-reg-*` 与版本断言 `phase05-visual`，业务断言不变）、`perf`=`perf-phase05.mjs after`、`pages:probe`=`pages-phase05-live-probe.mjs`；`package.json` 保留 04-C 及更早历史入口并在此说明其状态。

### ~~KI-33 — 实时战斗中 `E` 交互被战斗状态门控~~（已于 Phase 05-A 关闭 2026-12-29）

- 严重度：—（已关闭）
- 处理：新增 `src/game/interactionRules.ts` 战斗交互策略：`instant`（beacon/gate）与 `read`（lore）在非 dead/busy 时即使 8.5 m 内有敌对威胁也允许；`service`（npc/workbench/rest/resource/chest/ferry-lamp）在威胁内被拒绝，防止战斗中开箱/采集/制作/休憩回血/菜单/换灯；HUD 提示后缀（`（战斗中不可用）` 等）与 `E` 执行共用同一判定；交互优先级/距离/id 排序未改。`tests/phase05a.test.ts` 8 项 + `browser-phase05a-e2e.mjs` 实测（mire-1 威胁下 service 阻断、HUD 一致、E 不采集、lore 可读、威胁解除后恢复）。

### KI-34 — 新开局出生点自动触发广场地标（04-C 幂等账本口径）

- 严重度：低（既有行为，非 04-C 回归）
- 现象：`START_POSITION (0,35)` 位于既有 `landmark:square (0,30,r10)` 半径内，新开局首次 `syncLandmarks` 即写入 `landmark:square` 并给 +25 探索 XP。E2E 的地标增量断言按“首次进入湿地前已持有 `landmark:square`”计算；跨日唯一计数含 square + 3 个 04-C 湿地地标 + 5 lore = 9。
- 处理：保留既有行为不改；测试按增量口径断言，避免误判为重复奖励。

### KI-35 — 04-C 叙事面板 DOM 结构与交互校准（测试/维护观察）

- 严重度：低
- 现象：lore 面板复用 `#dialogue-screen`，通过 `dataset.panelKind='lore'` / `dataset.loreId` 区分；标题位于 `#dialogue-speaker-name`、分类位于 `#dialogue-speaker-role`（`分类 · 沉星渡湿地`）、正文 `#dialogue-text`、提示 `#dialogue-hint-text`（`E / 空格 / 点击 合上`）、`#dialogue-choices.hidden`、卡片 `.is-lore`。残塔铭牌/日志页原场景坐标位于塔基碰撞体内不可达，实施时已校准到 `(34.25,104.25)` / `(34.5,112)`（半径 1.42 不变），QA 锚点与 `PHASE_04C_PLAN.md` 第五节已同步。
- 处理：UI 复用既有 overlay/对话样式，未新增独立面板 DOM；后续若重构对话 UI 需保留上述语义选择器以兼容 E2E。

### ~~KI-32 — 距离剔除/LOD 边界未做真人观感评估~~（Phase 05-A 改为滞回与阴影分级，2026-12-29）

- 严重度：低（自动化验证通过，仍待真人长时间主观确认）
- 现象（04-B）：敌人 >55 m、NPC >58 m 硬隐藏；芦苇无阴影。
- 处理（05-A）：`src/game/lod.ts` + `lodScene.ts` 提供 `show/hide` 双阈值滞回、三级 LOD/阴影档位与缩放过渡包络（`createLodEnvelope` 0.82↔1）；接入 `enemySystem.ts`（show 48 / hide 58 m；阴影 full ≤36 / reduced ≤44 m）、`npcSystem.ts`（show 50 / hide 60 m；阴影 full ≤32 / reduced ≤46 m）、`nature.ts`（芦苇阴影 <26 m 开 / >34 m 关）。逻辑/AI/碰撞/交互范围不变；未增加透明淡出或额外模型。`tests/phase05a.test.ts` 6 项 + `browser-phase05a-e2e.mjs` 覆盖往返滞回与阴影档位；E2E 截图未见闪烁。
- 仍待：真人长时间试玩主观观感评估。

### KI-03 — 无法验证底层模型路由（环境限制，长期）

- 严重度：低
- 现象：运行时不可见模型选择器/路由日志；不能验证底层模型名称或切换。
- 处理：结论只基于可观测证据；如需固定模型在平台侧配置。

### KI-04 — GitHub Actions 结果读取依赖网页/API，无 MCP 查询工具（工具限制）

- 严重度：低
- 现象：GitHub MCP 无 Actions 查询工具；阶段收尾用 `api.github.com/repos/ghjxyc/Project-Everworld/actions/runs` 或 Actions 页面 HTML 核验。
- 处理：核验并记录运行编号与结论；推送偶发网络超时重试。

### KI-05 — 浏览器/硬件验证矩阵仍有限

- 严重度：中（Phase 04 / Phase 06 处理）
- 现象：仅验证 Windows Edge 159（无头 1600×900 / 1440×900 + 有头 1920×1080）与 ANGLE D3D11 / RTX 5060 Laptop；Firefox、Safari、移动端、低端核显与真实人工自由游玩未测。
- 处理：已真实执行有头性能（03-D/04-A 62 s、04-B/04-C 185 s 长跑 + 10/11 阶段、05 185 s 长跑 + 11 阶段）与 05-A 300 s 内存长跑；跨浏览器/设备矩阵与真人试玩仍待后续阶段；Phase 05 新增 GLB 加载/内存归因验证仅 Windows Edge 159。

### KI-11 — GPU 帧时间与 GPU 显存无法通过浏览器可靠获取

- 严重度：低（已如实标记，不影响当前判断）
- 现象：本机 Edge 159 未暴露 `EXT_disjoint_timer_query_webgl2`，`gpuFrameMs=null`、`gpuTimerSupported=false`；WebGL 无可靠显存接口，`gpuMemoryMb` 恒为 `null`，在面板显示 `n/a` 并在 JSON `notes` 说明。
- 处理：保持 `null` 不估算；如需真 GPU 计时/显存，后续研究 RenderDoc/GPUView/PresentMon 等离线工具或在支持扩展的环境复测。

### KI-06 — 程序化美术仍属样板，未达最终“全面高品质”（D；Phase 05-B 已部分缓解）

- 严重度：中（已部分缓解，仍符合阶段定位）
- 现象：旅者已替换为原创骨骼蒙皮 GLB（`traveler-rigged.glb`，2,960 tris / 14 clip），湿地芦苇与石灯已使用原创 GLB（`wetland-reed-cluster.glb` / `wetland-stone-lantern.glb`），并保留程序化回退；但敌人（marauder/sentinel）、3 位 NPC、建筑/信标/资源节点/生活站点仍为程序化几何 + 共享 PBR 材质；角色动画为程序化关键帧，非手 K 动捕；无扫描材质/贴花/毛发布料模拟。
- 处理：`ART_PIPELINE.md` 固化资产格式/材质/骨骼动画/LOD/预算/授权规范，`ASSET_SOURCES.md` 记录原创授权；`assetPipeline.ts` 与 `CharacterSkin` 接口支持继续逐个替换。后续按 `ART_PIPELINE.md` §9 优先做 NPC/敌人 GLB 试点并保留 fallback；在此之前其余对象仍称“程序化样板”。

### KI-07 — 可交互内容与世界模拟范围仍受控（03-D 已补成长与装备获取制作）

- 严重度：低（按计划由 Phase 04 扩展）
- 现象：当前世界已包含 3 信标、星门、营地战斗、7 资源节点、2 生活站点、3 位日程 NPC、3 条委托链、基础昼夜与夜间灯火、3 条熟练度成长线（Lv.1–10）与双槽装备（6 件装备 / 6 配方）；仍无天气/季节、关系/声望、经济/商店、任务失败分支、随机事件、第二区域与更多敌人。
- 备注：HUD 主指引仍为三信标/星门流程，HUD 另有世界时钟、任务追踪、三条熟练度条；Toast 连续触发时最多同时显示 3 条，快速操作会短暂叠放；无功能影响。
- 处理：Phase 04 候选方案（内容纵深 / 在线可分发 / 沙盒深化）见 `PHASE_04_PLAN.md`。

### KI-12 — 战斗与成长/装备数值为基线版本，平衡与手感未经真实体验校准

- 严重度：中（预期内，等待用户实机反馈）
- 现象：04-B 现为 4 种敌人 / 9 个实例（旧营地 3 + 湿地游荡者 4 + 湿地哨兵 1 + 哨兵队长 1）与 2 个营地组；轻/重击冷却、体力消耗、软锁定、±8% 伤害浮动、14% 暴击为设计基线；成长每级加成 + 04-B 九条里程碑（Lv1–Lv10 累计表单测锁定，并有满级属性红线平衡测试）与装备强化 0–3、唯一护符渡灯坠；仍未经多轮真人试玩校准，无格挡/弹反/技能树。
- 处理：数值全部集中在配置表（`proficiency.ts`、`items.ts`、`enemySystem.ts`），`tests/phase04b.test.ts` 已锁定 Lv1–Lv10 累计表、敌方数值/布点/重生、强化消耗与满级平衡红线；后续按试玩反馈调参。

### KI-13 — 自动存档/读档边界行为

- 严重度：低（设计选择）
- 现象：倒地瞬间保存会以 1 HP 写入；重生调用 `enemySystem.resetAll()` 会复活营地敌人并清除 `campCleared`（“死亡=清场进度重置”），但已完成的高地任务/奖励不会因此丢失。
- 处理：已写入设计/测试；若后续改为营地部分保存需单独评审。

### KI-14 — 端到端测试部分依赖 QA 辅助，非纯人工操作路径

- 严重度：低（测试方法说明）
- 现象：Phase 03-A 的 `teleportToCamp/teleportNearEnemy/damagePlayer/setPlayerHp/resetEnemies`；03-B 的 `teleportToNode/teleportToStation/resetResources/grantItem`；03-C 的 `teleport/teleportToNpc/grantItem/resetEnemies/setPlayerHp/saveNow`；03-D 的 `teleport/teleportToNpc/teleportToNode/grantItem/resetEnemies/setPlayerHp/saveNow/awardProficiency`，以及 perf 的 `setWorldTime/setTimeScale/teleportNearEnemy/teleportToNode` 用于布景/缩短赶路；核心动作（对话推进/选项点击、接取/交付、采集/制作/双击防护、装备/卸下/丢弃、真实 J 轻击伤害采样、战斗、休息、任务札记、刷新恢复、注入旧版/篡改存档后刷新迁移）均走真实键鼠/DOM。
- 处理：已在 `TEST_REPORT.md` 披露；03-D/04-A/04-B 继续保持“布置/加速用 QA、核心动作真实输入”。04-B 新增 QA 辅助：`teleportToChest`（传送到箱前用于真实 E 开箱）、`setProficiencyLevel`（设定熟练度等级以测试 Lv.9 锁定/Lv.10 解锁重制）、`setCaptainRespawnRemaining`（仅用于 E2E 加速 120 s 重生倒计时；真实配置由单测锁定 120 s）。

### ~~KI-15 — GLB 资产管线未接线；同名 `once` 动作不重播~~（已于 Phase 05-B 关闭 2026-12-29）

- 严重度：—（已关闭）
- 处理：`assetPipeline.ts` 的 `loadRiggedGltf` 改为 `fetch`（15 s 超时/HTTP 错误显式抛出）+ `GLTFLoader.parseAsync`，`dispose()` 去重；`createRiggedCharacterSystem` 与 `travelerAsset.ts` 对同名 `once` 动作 progress 回退执行 `reset().play()` 重播并补 `gather/craft/rest`；已接入 3 个原创 GLB（旅者 14 clip、芦苇、石灯），`tests/phase05b.test.ts` 6 项与 `browser-phase05b-visual-e2e.mjs` 31 项验证。`ART_PIPELINE.md` / `public/assets/models/ASSET_SOURCES.md` 记录规范与授权。

### KI-09 — 单包体积与首屏加载（Phase 03-D 部分缓解）

- 严重度：低（当前本地可用）
- 现象：04-B 产物 `three-vendor` 594.90 kB / gzip 144.84 kB、应用 309.41 kB / gzip 105.14 kB、CSS 35.45 kB / gzip 8.46 kB（JS 合计 904.32 kB / gzip 249.98 kB）；`sceneLoadMs` 有头实测 04-A 2296.8 ms → 04-B 2445.8 ms，`wallTimeToPlayingMs` 04-A 5076 ms → 04-B 6403 ms（单次采样、未做 A/B 归因）；主因仍是着色器编译、EffectComposer 首帧与 320×320 舆图烘焙；未做加载分段与延后初始化。
- 处理：Phase 04 候选做首屏分段计时与进度条、延后非首帧可见系统初始化、画质档位；改动会涉及标题画面呈现，需先评估回归范围。

### KI-21 — 背包图标内联 SVG 渐变 ID 固定

- 严重度：低（当前未发现视觉问题）
- 现象：`ui.ts` 的物品/对话/任务图标使用固定渐变 `id`；同名共存时依赖浏览器同名解析，未观察到渲染错误；若未来动态增量挂载不同片段可能冲突。
- 处理：后续 UI 重构为每个实例生成唯一 ID 或改 CSS/共享 symbol sprite。

### KI-22 — 对话打开期间状态变化不实时刷新当前对话树

- 严重度：低（当前流程无影响）
- 现象：`app.ts` 的 `refreshOpenDialogueAfterStateChange` 当前为空占位；打开对话时世界时间被冻结、战斗/背包不可操作，因此正常单人流程中对话树不会在打开期间需要刷新；03-D 未扩展对话中事件，状态未变。
- 处理：Phase 04-C 若加入条件选项/对话中事件，先实现该刷新函数并补 UI 测试。

### KI-08 — 相机在狭窄空间/星门前可能过近或穿入强光（仍在）

- 严重度：低
- 现象：星门近景时相机距玩家约 4.35 m，强光下 Bloom 覆盖上半屏；相机步进避障只对半径 ≥0.58 的圆形碰撞体与 AABB 生效；营地战斗未针对多敌包围做拉远/锁定转向。
- 处理：Phase 03-D/Phase 05 改进战斗镜头与大型建筑遮挡策略。

### KI-10 — 移动端/触控/手柄未适配

- 严重度：低（符合操作方式 A：键鼠优先）
- 现象：输入仅键盘/鼠标；小屏幕 HUD（含新增时钟/任务追踪/札记）未做响应式验证；无手柄映射。
- 处理：桌面核心稳定后单独立项。

### KI-25 — 同构建运行的 fps / CPU 帧时间波动大，帧时间改善无可信结论

- 严重度：中（测量方法与环境限制）
- 现象：本机 240 Hz 面板把 rAF 帧间隔量化为 4.17 / 4.3 / 4.5 / 5.x / 6.x / 8.3 ms 离散档（`fpsConsistency.ratio` 0.805–1.127）；同一优化后构建两次有头运行 `after` 与 `after-run2`：idle fps 149.4 vs 184.6、longRun fps 212.5 vs 179.4、idle CPU JS 5.73 vs 4.74 ms，差异大于优化前后差异；且 after 轮多数阶段 CPU JS 时间高于 baseline。
- 处理：仅把确定性结构指标（Draw Calls / 网格 / 阴影投射体 / 几何体 / 可见三角面不变 / 分包）作为优化成效证据，**不宣称帧率或 CPU 性能提升**；后续需在固定高性能电源、关闭后台负载条件下连续 ≥3 轮取中位数，或使用浏览器 Tracing/GPU 计数器采样（Phase 04 性能闸门）。

### KI-26 — 装备缺少掉落/强化获取循环，成长后期与内容体量不足

- 严重度：中（设计范围，Phase 04 候选）
- 现象：全部 6 件装备均来自工坊配方（3 旧 + 3 新），无敌人掉落、宝箱、区域奖励或强化升级；敌人仅 2 类 3 个实例、1 个营地；3 条一次性委托完成后除采集/制作外无持续目标；熟练度 Lv.10 需 1170 XP 而当前内容约可得 800+ XP，满级后成长无后续；仅星岚驿单区域。
- 处理：`PHASE_04_PLAN.md` 方案 A 针对此缺口（第二小区域、确定性掉落、工坊强化、熟练度里程碑、日常委托与叙事分支）；本轮未擅自增加随机词缀/货币经济。

### KI-27 — 无真人完整试玩记录，成长/装备数值曲线待人工确认

- 严重度：中（验证范围限制）
- 现象：D1–D5 全部结论来自 186 项单测、88 项无头 E2E、173 项历史回归与有头性能脚本；没有真人从新开局到三任务完成、满级、装备毕业的完整体验记录。自动测试只证明规则、状态、数值公式与界面更新正确，不证明「手感好」「难度曲线合适」。
- 处理：拟在 Phase 04-D 输出人工试玩清单交用户执行并记录；在用户确认前不写「人工试玩通过」。

## 尚未实现（非缺陷，但不可误报）

- 天气/季节变化、关系/声望/经济/商店、任务失败与随机事件、第三片大型地图、装备掉落/强化扩展（Phase 07 候选）。
- （Phase 05 已完成：旅者 GLB 皮肤、湿地芦苇 GLB 实例/阴影滞回、湿地石灯 GLB 实例、KI-33 战斗交互规则、KI-32 LOD 滞回/阴影分级、KI-30 首屏分段、KI-27 300 s 长跑 + Heap Snapshot、KI-15 管线接线——不再列为未实现。Phase 06 已完成：岑岚 NPC 真实 GLB + 5 clip + 回退、湿地游荡者敌人真实 GLB + 8 clip + 战斗同步 + 回退、性能余量与加载优化、v0.9.0 发布——不再列为未实现。）
- 其余 NPC（除岑岚外）、敌人队长、建筑/生活站点的真实 GLB 高品质资产（当前 5 个原创 GLB：旅者、湿地芦苇、湿地石灯、岑岚、湿地游荡者；其余仍为程序化样板）。
- 种植/烹饪等更深入生活系统（未排期，避免提前堆叠无用功能）。
- 大型城市、多生态区域、地下城、完整主线/支线任务线。
- 联机与账号、云存档、反作弊（远期）。
- 外部模型/贴图/音频/字体仍为 0；当前 5 个 GLB 为仓库内原创（零依赖 `tools/assetgen/` 生成），无第三方署名或付费资源。

### ~~KI-36 — 湿地芦苇 GLB 三角面与阴影使三角面预算余量收窄~~（已于 Phase 06-A 关闭，2026-12-30）

- 严重度：低（当前仍通过预算门禁）
- 现象：有头 1080p `wetlandCombat` 三角面 853,696 / 878,000（余量 24,304，2.8%）；185 s 长跑 858,730（余量 19,270，2.2%）。来源：芦苇 GLB 98 tris/clump（680 实例可见 66,640，约 +36,720）+ 近景阴影 pass 66,640 + 石灯 2,280 + 旅者 2,960。Draw Calls 因 LOD 滞回下降（629/673，余量充足）。
- 处理：Phase 06-A 为芦苇近景阴影增加 6 tris/clump 交叉卡片代理 `wetland-reeds-shadow`（本体保持 98 tris/clump GLB 不投影），乔木/花树/松/野花减面。实测 `wetlandCombat` 853,696 → 680,848（余量 197,152 / 22.5%）、`longRun` 858,730 → 688,924（余量 189,076 / 21.5%），预算数字未改。**06-D 全资产终测**（加入岑岚 2,788 tris + 4×游荡者 2,320 tris）：`wetlandCombat` **654 calls / 699,028 tris**（余量 178,972 / 20.4%；10% 目标 ≤790,200 富余 91,172）、`longRun` 662 / 700,768、`idleOverview` 735 / 542,764、`npcGathering` 364 / 295,304，`consoleErrors=[]`。证据 `docs/evidence/phase06-perf-after.json`、`PHASE_06_FINAL_REPORT.md` §4。

### KI-38 — 皮肤模式切换 QA 钩子存在一次约 0.94 s 卡顿（Phase 06-A 新增）

- 严重度：低（仅 QA/debug 切换使用，正常游玩不触发）
- 现象：`assetSwitch` 阶段调用 `setCharacterAssetMode('procedural')` 再切回 `auto` 时，`frameMsMax = 937.7 ms`（2/282 帧 >33.33 ms）；`consoleErrors=[]`，角色/环境渲染与动画状态正确。
- 处理：保留为已知观察项；该路径用于回归测试资产回退，不影响实际游玩。后续可在重挂皮肤时延迟一帧或复用已编译管线降低卡顿。

### KI-37 — 旅者 GLB 动画为程序化关键帧、石灯核心高光仍偏亮（Phase 05-B 观察）

- 严重度：低（观感微调项）
- 现象：14 段动画由资产生成器程序化关键帧生成，非手 K/动捕；石灯发光核心 `emissiveStrength` 已由 1.55 降到 0.85，但在高曝光/近景截图中仍呈暖白偏亮。
- 处理：保留观感验收截图；后续可结合 Bloom 阈值或材质进一步压低核心亮度，并为旅者补手 K 动画（需 DCC/外部动画资产时按 `ART_PIPELINE.md` §7 登记授权）。

### KI-39 — 岑岚与湿地游荡者动画为程序化关键帧、精细度有限（Phase 06-B/C 新增）

- 严重度：低（观感/质量上限）
- 现象：岑岚 5 clip、湿地游荡者 8 clip 均由零依赖生成器按关键帧生成，覆盖必需动作且状态路由/战斗同步已实测，但动作自然度不及手工 K 帧/动捕；游荡者 Attack 与伤害判定共用 `windup+recover` 进度，只做到时序一致，未逐帧对齐命中点；岑岚夜间持灯手部与身体同骨链，极端转身时提灯轨迹略硬。
- 处理：保留为后续美术打磨项（Phase 07 可补动作细化或重定向含授权的手 K 动作，按 `ART_PIPELINE.md` 记录来源）。

### KI-40 — 第三人称越肩视角遮挡目标、长跑内存后段均值略高于前段（Phase 06-D 观察）

- 严重度：低（验证/观感说明）
- 现象：默认越肩视角下前方同类被玩家角色遮挡，常规性能截图 `wetland-combat` 易被营地棚架挡住；06-D 已用 `browser-phase06d-visual.mjs` 侧移+拖拽补拍清晰同框截图（`phase06-visual-keeper.png`、`phase06-visual-mire.png`）。185 s 长跑 Heap 初值 51.90 → 末值 39.98 MB，上半均值 44.92 → 下半均值 49.21 MB（+4.30 MB），存在周期性 GC 回落（41 次，最大 −21.49 MB）；本次未重跑 300 s CDP Heap Snapshot。
- 处理：如实记录，不宣称零泄漏、不宣称全机位截图覆盖；后续可选在相机碰撞/肩位偏移上做可读性优化，并将 300 s 内存快照纳入定期门禁。

---

## Phase 07-D 复核（v1.0.0，2026-12-30）

- **KI-40（镜头遮挡部分，部分处理）**：已实现前方 12 m 敌人 / 9 m NPC 走廊检测与越肩肩位 0.56→0.90 m 阻尼扩宽，`DebugSnapshot.cameraOcclusion` 可观测；本地无头 E2E 验证聚焦/回落。**未完成**：遮挡物淡化/局部透明化、SphereCast 选目标、真实建筑转角与全部机位的真人视觉验收；不能视为彻底关闭。
- **KI-40（长跑内存部分，仍开放，不宣称零泄漏）**：300.99 s 无头 Edge 1280×720 + CDP Heap Snapshot：强制 GC 后 snapshot self size 31.964→33.391 MB（+1.427 MB），Heap 前后半均值 24.253→33.820 MB（+9.567 MB），Renderer geometries 435→539、textures 73→194、programs 89→92；Detached 16→16（启动即存在的 128×128 canvas）、JS 事件监听 69→69、GLB 缓存 6 项 / 2,146,092 B 稳定。判断：GC 周期波动存在，同时有**可疑资源保留/增长**，对象级 retaining tree 归因未验证。
- **KI-27 编号说明**：本仓库 KNOWN_ISSUES 同时以 KI-27 记录「Heap 长跑锯齿（历史）」与「无真人完整试玩记录」；用户 07-D 指令所写「KI-27 内存」对应前者/已并入 KI-40 的内存观察。编号重叠是历史遗留，本阶段未改历史编号。
- **KI-38（QA 切换皮肤，低优先级保留）**：`phase07d-e2e` 中 QA 句柄 detach/attach 同步耗时 ≤0.2 ms（无 GLB 重解析）；`phase07d-perf` 的 character 程序化↔GLB `assetSwitch` 阶段仍有 1 帧 933.3 ms（p50 4.2 / p95 4.3 / p99 4.3 ms）。仅 QA 路径触发，未再强改。
- **新增：low 画质档运行中切换卡顿（软件模拟档）**：切换到 low 后触发 shader/render-target 重编译停顿；settle 2.8 s 后仍有 2 帧 1000 ms（189 帧窗口），FPS 27，p50 4.2 / p95 4.3 ms；low 下湿地战斗 545 calls / 635,049 tris。尚不具备开局前设置持久化；`vegetationScale/lodBias` 未接入植被/LOD 实际降级。
- **仍开放**：无真人完整通关；Firefox/Safari/移动端未覆盖；真实低端 GPU/核显未覆盖（low 档仅为软件模拟）；GPU 帧时间/显存 `null`；缓存淘汰路径仅单测，300 s 长跑未触发 evictions；第三片区域正式世界观/主题/地图待用户批准，灰盒不进入默认生产构建（线上探针要求 `graybox.html` 404）。
