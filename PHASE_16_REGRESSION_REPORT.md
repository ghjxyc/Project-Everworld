# PHASE_16_REGRESSION_REPORT — Phase 16 战斗表现与角色声音沉浸升级（v1.9.0）回归报告

- 日期：2026-12-31（Asia/Shanghai）
- 基线：v1.8.0（develop `726f497`）；开发分支：`feature/phase16-combat-voice`
- 证据来源：本地真实执行（Windows 11 / PowerShell 7.6.4；本地 Vitest；无头 Edge 自动化 E2E；`vite preview --port 4173` 服务 **dist 构建产物**；历史回归 17 套件）+ GitHub Actions / Pages 线上探针（发布后回填，见 `PHASE_16_FINAL_REPORT.md` §A）。
- **边界声明：以下全部为自动化测试与自动化浏览器检查，不是真人试玩。** 真人手感、真实听感、Safari/移动端/低端设备均未验证（KI-42 / KI-43 / KI-51 / KI-52 / KI-54）。

---

## 1. 基础检查（最终代码 v1.9.0）

| 项 | 结果 |
| --- | --- |
| ESLint（`eslint .`） | 0 error / 0 warning（修正 `scripts/pages-phase16-live-probe.mjs`、`scripts/phase16-perf.mjs` 的 `/* global */` 注释后，消除 4 个 `no-redeclare`/`no-unused-vars`） |
| TypeScript（`tsc --noEmit`） | 0 error |
| Vitest（`npx vitest run`） | **41 文件 / 434 项全部通过**（5.75 s；新增 `tests/phase16.test.ts` **31 项**：战斗表现/特效池/镜头冲量 29 项 + KI-50 修复后新增「Boss 击杀过场取消玩家动作」2 项；v1.8.0 的 40 文件 403 项保持） |
| Vite build（`npm run build`） | 成功（仅 chunk 体积告警）：`main-I8o5aWGl.js` 566.77 kB（gzip 194.35）、`three-vendor-Cl66O5D3.js` 618.10 kB（gzip 151.83）、`main-CKax1HrJ.css` 56.59 kB（gzip 12.73）、`gltf-loader-DDq2jOy-.js` 43.85 kB（gzip 12.75）；`dist` 13.51 MB（含 `audio/voice` 131 个 MP3，4.71 MiB 未压缩） |

---

## 2. Phase 16 专项回归

### 2.1 `node scripts/phase16-e2e.mjs` → **32/32 PASS**，consoleErrors=0（93.9 s，`docs/evidence/phase16-e2e.json`，`humanPlaytest:false`）

| 组 | 覆盖项 | 结果 |
| --- | --- | --- |
| 分辨率/音量面板 | 640×400 标题页底部文字不与画质卡重叠；暂停 + 音量面板在 640×400 / 800×500 / 1024×768 / 1280×720 / 1920×1080 无重叠、可点击；标题页 800×500 同样校验 | 7/7 PASS |
| 语音系统（B 档） | manifest 131 行非阻塞加载；语音 DOM（头像/状态/跳过/字幕/4 滑杆）就位且静息时跳过与字幕隐藏；四轨音量写独立 localStorage key；刷新后音量设置持久化（不动 `SAVE_VERSION` 6 槽位）；与岑岚对话真实触发播放（`playing` 或优雅 `blocked/error`）；跳过按钮仅在播放时出现；X（跳过）只停当前语音不推进台词；快速连按 E 不叠加语音（单一 active key、历史上限）；关闭对话停止语音并隐藏跳过；主音量 0 → voice `muted` 且文字对话仍可读；恢复主音量后各 bus 增益保持 | 14/14 PASS |
| 战斗表现（C 档） | 高画质命中生成 burst + ring + slash 且池有界；高画质命中触发镜头冲量帧与 <90 ms hit-stop；低画质保留核心 burst 但去掉 ring/slash、镜头 kick 为 0、hit-stop 短于高画质 | 3/3 PASS |
| Boss 死亡演出 | boss-mire 警戒触发 intro 语音 cue + 字幕；真实攻击击败 boss-mire，奖励先于/独立于演出结算；击败启动专属演出 + 死亡字幕 + 死亡语音；演出 ≤2.2 s 自动结束并归还控制；演出后立刻可移动；boss-gate 被击败后主线推进 main-15 且奖励入账；boss-gate 启动自己的演出（计数 +1）；E 可提前跳过演出且不误触其他覆盖层；击败后刷新不重播演出、Boss 不复活，结局任务与音量保留 | 9/9 PASS |
| 普通敌人死亡 | 普通敌人死亡生成死亡特效（`deathFxSpawned` 递增） | 1/1 PASS |
| 原生弹窗 | Phase 16 流程未使用任何原生 dialog（`window.confirm/alert/prompt` 计数 0） | 1/1 PASS |

截图证据（自动化）：`docs/evidence/phase16-e2e-{pause-volume,dialogue-voice,hit-fx,boss-intro-subtitle,boss-cinematic}.png`、`phase16-pause-{640x400,800x500,1024x768,1280x720,1920x1080}.png`、`phase16-title-{640x400,800x500}.png`。

### 2.2 `node scripts/phase16-perf.mjs` → **10/10 checks PASS**（有头 Edge 1600×900，RTX 5060 Laptop，`docs/evidence/phase16-perf.json`，`humanPlaytest:false`）

详表与数值解读见 `PHASE_16_PERFORMANCE_REPORT.md`；本报告只登记结论：特效池/语音预算/命中顿帧上限在预算内（`droppedFxTotal=0`、`maxLiveFx=5`、`maxAliveParticles=64`、`hitStopPeak≤0.03`）；战后 `aliveParticles/aliveRings/aliveSlashes/pending/liveFx` 全部回零；语音文件预算 131 个 / 4,936,608 B / 822.8 s；`vramMb` 与 `gpuFrameMs` 采集为 `null`（不可得，未伪造）。

---

## 3. 全量历史回归（最终一次运行，**17/17 套件通过**）

- 命令：`node scripts/phase16-history-regression.mjs`
- 时间：2026-12-31 09:25:28 – 09:40:43（Asia/Shanghai），套件耗时合计 **915.2 s（约 15.3 分钟）**
- 记录：`docs/evidence/phase16-history-regression.json`（`ranAt=2026-12-31T01:40:43.354Z`，每个套件 `{name, script, exitCode, durationSec, tail, fails}`）；日志 `%TEMP%\ew_phase16_history_final.log` 末行 `DONE 17/17 suites passed`
- 顺序执行，每个套件独占 4173 端口，用后即释放。

| # | 套件 | 耗时 | 结果 |
| --- | --- | ---: | --- |
| 1 | `scripts/phase16-e2e.mjs`（Phase 16 专项） | 93.9 s | ✅ 32/32 passed, consoleErrors=0 |
| 2 | `scripts/phase15-e2e.mjs`（Phase 15 专项） | 53.3 s | ✅ 35/35 passed, consoleErrors=0 |
| 3 | `scripts/phase14-e2e.mjs`（Phase 14 专项，版本字面量适配见 §3.2） | 46.8 s | ✅ 26/26 checks passed |
| 4 | `scripts/phase13-full-run.mjs`（开场→结局全流程；含 KI-50 修复验证） | 115.4 s | ✅ 61/61 passed |
| 5 | `scripts/phase13-special-e2e.mjs`（迁移/支线/精英/Boss/死亡/刷新） | 112.5 s | ✅ 26/26 passed |
| 6 | `scripts/first-hour-audit-phase12.mjs`（首小时流程） | 27.0 s | ✅ exit 0（无 page/console error） |
| 7 | `scripts/browser-compat-phase12.mjs`（兼容性） | 24.3 s | ✅ exit 0（无 console/page/failed request；IndexedDB schema v6 写入与刷新恢复通过） |
| 8 | `scripts/first-screen-phase12.mjs`（3 次冷启动） | 47.6 s | ✅ exit 0（errors=0；本次 `titleInteractive=2035.6 ms`、`firstRender=4445.7 ms`、prewarm 3049.2 ms、`glbAt=9616.5 ms`） |
| 9 | `scripts/phase11-e2e.mjs` | 36.4 s | ✅ exit 0（无 page/console error） |
| 10 | `scripts/ki46-phase11d.mjs` | 51.6 s | ✅ exit 0（3 次采样，见 §3.1 注） |
| 11 | `scripts/phase10-e2e.mjs` | 29.7 s | ✅ exit 0 |
| 12 | `scripts/browser-phase09-e2e.mjs` | 41.5 s | ✅ exit 0（离开霜垣释放 Phase 09 资源 `liveResources=0`、重进资源数一致） |
| 13 | `scripts/browser-phase08-e2e.mjs` | 25.8 s | ✅ exit 0 |
| 14 | `scripts/browser-phase07a-e2e.mjs` | 25.5 s | ✅ exit 0（`total 21, failed []`；其 fallback 场景自身产生 2 条 `ERR_FAILED` console 记录，属该脚本预期输入） |
| 15 | `scripts/browser-phase07b-e2e.mjs` | 19.7 s | ✅ exit 0（passedCount 14/14） |
| 16 | `scripts/browser-phase07d-e2e.mjs` | 16.5 s | ✅ exit 0 |
| 17 | `scripts/browser-phase06-regression.mjs`（Phase 03/06 回归） | 147.7 s | ✅ SMOKE PASSED — 173/173 checks passed |

### 3.1 迭代过程中出现的失败与处理（如实记录）

1. **首轮历史回归 16/17：`phase13-full-run` 30/31 失败**。失败点：击败 `boss-mire`、主线推进 `main-09` 后立即 `openNpcDialogue('ranger', /回望与代价/)`，`waitForFunction(ui.dialogueOpen===true)` 4 s 超时（`scripts/phase13-common.mjs` `openNpcDialogue`）。临时插桩（已全部移除，`git diff scripts/phase13-common.mjs` 为空）显示：E 按下瞬间 `interaction={kind:'npc',id:'ranger',allowed:true}` 但 `playerCombat.phase='attack'`、`allowed:false, reason:'busy'`；时间线为 `beginCine → cancelAction(before attack) → 82 ms 后 requestLight（测试 fightEnemy 循环缓冲的下一刀 pendingLight）→ 过场 2.2 s 结束 → 首帧 startAttack → 约 400 ms 后 E 被 interactionRules 判 busy`。
   - **根因**：Boss 击杀过场冻结模拟期间，击杀刀的后摇被冻结、玩家连按/缓冲的下一刀 `pendingLight` 保留到过场后第一帧自动挥出、`hitStopRemaining` 未在过场期间消费，导致过场结束后 0.4–1.0 s 内 E 交互被拒（对真人同样成立：Boss 击杀后立刻想按 E 与 NPC 对话会被吞一次）。
   - **修复（KI-50，P1）**：`src/game/playerCombat.ts` 新增 `cancelAction()`（`dead` 早退；否则回到 `idle`、清空攻击规格/连段缓冲/`queued`/`pendingLight/Heavy/Dodge`/击退残留，连段计数归零）；`src/game/app.ts` `beginBossDefeatCinematic` 与 `endBossDefeatCinematic` 均调用 `playerCombat.cancelAction(); hitStopRemaining = 0;`（后者在 `input.setEnabled(true); input.clearTransient();` 之前）；过场时长改为按画质 `fxScaleForQuality(qualityProfileName).bossCinematicSeconds`（高 2.2 / 中 1.6 / 低 0.9 s，替换硬编码 2.2）；`tests/phase16.test.ts` 新增 2 项单测（取消后不补发迟到命中、不改 HP、连段归零；不复活 dead 玩家）。
   - **验证**：修复后单独重跑 `phase13-full-run` → **61/61 PASS**；最终全量回归再次 61/61 PASS。记录写入 `KNOWN_ISSUES.md` KI-50 与 `PHASE_16_COMBAT_REPORT.md`。
2. **`ki46-phase11d` 的采样波动（exit 0）**：本次输出 `run 1: first max=150.1ms >50=1 >100=1 longtasks=0 | run 2: first max=18.9ms … | run 3: first max=29.4ms …`。套件自身判据通过（exit 0），但第 1 次冷启动首入出现 1 次 150 ms 长帧，与 v1.8.0 报告记载的「3 次 ≤ 20.8 ms」不同，属于冷启首次着色器/资源编译的已知波动范围（LongTask 仍为 0）。未放宽脚本判据；作为观察记录保留，并提示 `first-screen-phase12` 的 `glbAt=9616.5 ms`、`titleInteractive=2035.6 ms` 亦高于 v1.8.0 记载的 1.58–1.90 s——属自动化无头/有头环境冷启波动，是否为回归需在有头真实环境由 `phase16-perf` 的 `timing`（`titleReadyMs 3406 / firstEnterMs 2259`）与后续真人体验进一步判断。
3. **历史证据文件被覆写**：历史脚本运行时会把旧 `docs/evidence/phase06–15` 跟踪文件覆写为新截图/JSON（已跟踪文件显示 `M`）。提交前统一 `git checkout -- docs/evidence` 还原旧证据，仅保留本轮新增的未跟踪 `phase16-*`；不让历史证据的噪声进入本次提交。

### 3.2 历史测试适配说明（未删除任何历史测试，共 3 个脚本 11 行改动）

| 脚本 | 改动 | 原因 |
| --- | --- | --- |
| `scripts/phase13-full-run.mjs` | `fightEnemy` 在 `id.startsWith('boss-')` 击杀后等待 `getCombatPresentationState?.().bossCinematic === null`（`timeout 6000`，`.catch(() => {})` 吞超时） | Phase 16-B 起 Boss 击败会播放 ≤2.2 s 的演出，演出期间的 E 被用于“跳过演出”而非触发下一段交互；等待演出结束再继续，保持原断言不变 |
| `scripts/phase13-special-e2e.mjs` | boss-gate 推进 `main-09` 后同样等待 `bossCinematic === null`（≤6 s，catch 吞超时） | 同上 |
| `scripts/phase14-e2e.mjs` | 结局副标题/制作名单版本字面量 `v1.8.0 → v1.9.0` | 与 `app.ts` 结局版本串升级同步；覆盖内容与断言结构不变 |

- `scripts/phase13-common.mjs` **无任何改动**（诊断插桩已完全移除并验证）。
- `scripts/pages-phase15-live-probe.mjs` 保持 v1.8.0 断言未改（历史探针）。
- 新增 `scripts/phase16-history-regression.mjs`（17 套件清单）、`scripts/pages-phase16-live-probe.mjs`（v1.9.0 线上探针）。
- 未删除、未跳过、未放宽任何历史断言；KI-49（`phase13-full-run` 精英前摇采样敏感）本轮 61/61 未触发，维持原记录。

---

## 4. 自动化浏览器检查汇总（无头 Edge，`vite preview` 服务 dist）

| 场景 | 覆盖来源 | 结果 |
| --- | --- | --- |
| 标题页 / 游戏进入 / 对话 / 暂停 / 采集 / HUD / 多分辨率 / 存档恢复 / 重开确认 / 页面刷新 | `phase15-e2e` 35 项 | PASS |
| 对话语音、跳过语音、音量设置持久化、命中特效、Boss 死亡演出、刷新不重播 | `phase16-e2e` 32 项 | PASS |
| 结局（真实打到正式结局、结局后自由探索/刷新/重复触门/奖励不重复） | `phase13-full-run` 61 项、`phase14-e2e` 26 项 | PASS |
| 有头性能与特效生命周期（1600×900 有头 Edge） | `phase16-perf` 10 项 | PASS |
| 线上部署版（v1.9.0 GitHub Pages，`967b6a5` 部署） | `scripts/pages-phase16-live-probe.mjs` | **19/19 全 true，`passed: true`**（`startedAt 2026-12-31T02:19:29.414Z`；证据 `docs/evidence/phase16-pages-live.json` + 4 张 `phase16-pages-live-*.png`）；详见 `PHASE_16_FINAL_REPORT.md` §A |

**与真人的区别**：全部由脚本驱动（键盘/鼠标事件注入、无头或有头自动化 Edge），不包含真人手感、真实听感、真人误操作路径与真实设备差异。自动化通过 ≠ 真人确认满意。

---

## 5. 未覆盖 / 未验证（边界）

- 真人复验战斗手感与语音听感、真人完整通关（KI-42 `WAITING_FOR_USER_PLAYTEST`）。
- 语音文件无人工听校（KI-54）；`edge-tts` 商用/再分发授权边界未由用户确认（KI-51）；语音覆盖缺口（KI-52：动态插值台词、多说话者 Phase04C 台词、制作/交付/赠礼拼接对白、见闻录/结局旁白无语音）。
- `hitsLanded` 指标恒为 0（KI-53，已注明为 QA 指标缺陷、不影响玩法）。
- Safari / iOS 自动播放 `blocked` 行为、真实移动设备、低端硬件、触屏（KI-43）。
- 120 s 以上长跑与 detached DOM 专项未重跑；`vramMb`/`gpuFrameMs` 不可得。
