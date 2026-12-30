# Project Everworld — Phase 13 最终报告（v1.6.0）

- 阶段：Phase 13 — 核心玩法与完整剧情《长夜有灯》
- 版本：`1.6.0`（基线 v1.5.0 / commit `7aa90c0` / tag `v1.5.0`）
- 完成日期：2026-12-30（Asia/Shanghai）
- 仓库：<https://github.com/ghjxyc/Project-Everworld>
- 在线游玩：<https://ghjxyc.github.io/Project-Everworld/>
- 总体验证等级：A（审计/设计）+ B（单测/模拟）+ C（Edge 自动化与有头采样）+ E（线上探针）；**D（真人体验）未完成，KI-42 保持 `WAITING_FOR_USER_PLAYTEST`**。

## A. 版本与发布信息

| 项目 | 实际值 |
| --- | --- |
| 版本 | `1.6.0`（`package.json`、`index.html` 标题、构建产物一致） |
| 开发分支 | `feature/phase13-core-gameplay-story`，功能提交 `337805c`，已推送远端 |
| develop 合并 | `cdfc8aa` `merge(phase13): feature/phase13-core-gameplay-story into develop`（`--no-ff`） |
| main 合并 | `2f57982de540f359f98dd99abc599c33b059a4b5` `merge(phase13): develop into main for v1.6.0`（`--no-ff`） |
| Annotated Tag | `v1.6.0`，tag 对象 `5594252ccf80fa3dcd2c926e3dad1c8e51b66d7f`，指向 `2f57982de540f359f98dd99abc599c33b059a4b5`；未覆盖任何历史 Tag |
| develop CI | run `52729500441` — success |
| main CI | run `52729764249` — success（<https://github.com/ghjxyc/Project-Everworld/actions/runs/52729764249>） |
| Pages 部署 | `Deploy to GitHub Pages` run `52729764127` — success（<https://github.com/ghjxyc/Project-Everworld/actions/runs/52729764127>） |
| 线上探针 | `scripts/pages-phase13-live-probe.mjs https://ghjxyc.github.io/Project-Everworld/` **13/13 PASS**（`startedAt=2026-12-30T10:22:41Z`，`passed=true`、`failed=[]`、`httpStatus=200`、无 console/page/failed request） |
| 线上探针覆盖 | HTTP 200；titleMode；无错误；`restored.save.schemaVersion=6`；新档 `mainline` 默认空；真实点击“星岚的异象”进入 `main-05`；`elite-grove` 生成；刷新恢复主线；结局屏存在且标题“长夜有灯”；8 个原创 GLB 全部 HTTP 200；graybox 未发布（`curl` 经代理复核 `graybox.html=404`、首页 `200`；探针内 Node fetch 未走代理故记录 `grayboxStatus=0`，按“非可用 graybox 页面”判定） |
| 线上证据 | `docs/evidence/phase13-pages-live.json`、`phase13-pages-live-title.png`、`phase13-pages-live-mainline.png` |
| 本地最终 CI | `npm run ci` PASS：ESLint 0 error、`tsc --noEmit` 0 error、Vitest **38 文件 / 380 项**、Vite build v1.6.0；产物 main 531.88 kB（gzip 182.96）、three-vendor 632.93（156.63）、gltf-loader 44.90（13.16）、CSS 44.22（10.29） |
| 工作区 | 功能与发布提交时工作区干净；发布信息回填提交见 `git log --oneline -3`（本报告、README、ROADMAP、KNOWN_ISSUES 与线上探针证据） |

发布流程：`feature/phase13-core-gameplay-story` → 推送 → `--no-ff` 合并到 `develop` → 等 CI success → `--no-ff` 合并到 `main` → 等 CI 与 Deploy to GitHub Pages success → 线上探针 PASS → annotated tag `v1.6.0` 推送 → 回填文档与线上探针证据 → `develop` 同步。未强推、未覆盖历史分支或 Tag。

## B. 剧情交付

- **三幕主线《长夜有灯》**：第一幕 星岚驿——启程与异象；第二幕 沉星渡湿地——调查与代价；第三幕 霜垣盐原——真相与抉择；最终在星门完成“三域共守”正式结局。设计文档：`PHASE_13A_MAIN_STORY_DESIGN.md`（含完整梗概、三幕详表、连续性检查、结局设计与独立逻辑审查）。核心设定：星门是三域天候校准仪；旧守夜人缺席导致长夜异象；玩家恢复三域星络（驿火、湿地灯脉、霜垣镜台），在真相与抉择后以三域共燃完成黎明校准，而非由一人独自守夜。
- **主线任务数量：15**（`main-01..main-15`，线性前置、唯一 ID、单调前缀状态）：
  `main-01` 驿火重燃 → `main-02` 高地驱扰 → `main-03` 夜巡星岚（旧三委托自动映射）→ `main-04` 星岚的异象（岑岚对话）→ `main-05` 林径的异动（精英 `elite-grove`）→ `main-06` 渡口低语（进入湿地 + 读任意 1 条记录自动）→ `main-07` 芦影哨卫（精英 `elite-reed`）→ `main-08` 潮下之门（Boss `boss-mire`）→ `main-09` 回望与代价（云朔对话）→ `main-10` 盐原的镜（三镜解谜完成自动）→ `main-11` 听风残卫（精英 `elite-frost`）→ `main-12` 旧观星台的真相（Boss `boss-frost`）→ `main-13` 门前抉择（岑岚对话）→ `main-14` 守夜之试（最终 Boss `boss-gate`）→ `main-15` 长夜有灯（星门交互触发正式结局）。
- **正式结局**：完成 `main-14` 后在星门按 E 触发 `main-15`，一次性写入 `endingSeen=true`、`endingCount=1`、15/15 完成、清空 `activeTaskId`、结算最终奖励；展示 `ending-screen`：《长夜有灯》结局文本、岑岚/闻砚/云朔结局状态、通关统计、制作名单与“继续探索”按钮。结局后回到 `playing` 可继续探索三域；刷新后保留通关状态；重复星门不重播、不重复发奖。
- **NPC 人物弧线**：岑岚（旧委托 → 异象托付 → 门前抉择坦白旧制 → 结局“天亮了”与继续守望/工坊）；云朔（夜巡 → 第二幕承认南雾异常并交出北行旧路 → 结局北行路签系好）；闻砚（工坊/旧模保留，结局作为“灯芯与镜框”旧事见证人出现，结局后状态文本更新）。旧对话不删除，按主线阶段增量追加。
- **关键支线（2 条，可选、不阻断通关）**：
  1. 岑岚的旧灯芯：星辉草 ×2 → 基础恢复药剂 ×1 + 一次性生活熟练度事件，完成后对白更新、不可重复领奖。
  2. 云朔的北行路签：沉星砂 ×1 → 霜盐醒神饮 ×1 + 一次性探索熟练度事件，完成后对白更新、不可重复领奖。
- **结局后状态**：主要 NPC 对白切换为结局后版本（不再复读结局前主线请求）；星门提示“长夜有灯 · 可继续探索”；支线与旧委托/工坊/探索继续可用；存档持久保留通关标记。

## C. 战斗交付

### 三域精英（各 1 个，不只堆血量/伤害）

| ID | 名称 | 位置 | HP / 防 | 与普通敌人不同的行为 | 奖励（唯一装备） |
| --- | --- | --- | --- | --- | --- |
| `elite-grove` | 林径狩影 | 星岚东林 (22, 5) | 120 / 6 | 近战挥击 + 突进斩 `lunge`（前摇/预警/反击窗） | 林径风针 `grove-pin`（探索型护符） |
| `elite-reed` | 芦影哨卫 | 湿地芦苇栈道东 (34, 93) | 140 / 7 | 近战挥击 + 大范围横扫 `sweep` | 苇影织护 `mire-braid-charm`（生存型护符） |
| `elite-frost` | 听风残卫 | 霜垣听风脊 (16, -128) | 150 / 7 | 远程单发霜晶 + 三连扇形 `fan`，玩家贴近时后撤保持距离 | 听风残甲 `frost-ward-charm`（防御型护符） |

### 三域正式 Boss（各 1 个，两阶段真实行为变化）

| ID | 名称 | 位置 | HP / 防 | 一阶段 | 二阶段（真实行为变化，非换色/加伤） | 奖励（唯一装备） |
| --- | --- | --- | --- | --- | --- | --- |
| `boss-mire` | 蚀潮沼主 | 湿地塔前潮门 (18, 106) | 260 / 9 | 挥击、震地 `slam` | 50% 阈值：节奏加快，交替三连爪 `combo` 与更大范围蚀潮喷涌 `ring` | 潮纹短刃 `tide-cutlass`（攻击型单手武器） |
| `boss-frost` | 霜镜司辰 | 霜垣旧观星台 (-10, -164) | 300 / 10 | 单发霜晶 | 55% 阈值：三连扇形 `fan`；贴近时释放自身周围 `ring`；保持中距离 | 霜镜长剑 `froststeel-blade`（高攻长剑） |
| `boss-gate` | 守夜残影·无相 | 星门南侧 (0, -25) | 360 / 11 | 近战斩击、单发星弹 `bolt` | 50% 阈值：十字星爆 `cross`、约 4 m 星环 `ring`，节奏加快 | 破晓星坠 `dawnbreak-charm`（特殊效果型护符） |

- **公平性设计**：所有特殊攻击具备 `windup` 前摇、地面 `telegraph` 预警、可躲避的锁定/出手时机与 `recover` 反击窗口；伤害判定与预警/动画共用参数。玩家死亡/读档/复活时激活中的精英/Boss 满血与 AI 重置；击败后记录主线且不再生成、不重复结算唯一奖励；Boss 死亡后推进任务不卡死。
- **动态生成与性能约束**：仅在当前主线任务激活时由 `setMainlineSpawns` 生成；击败/超时/死亡后释放共享资源；主线敌人不挂 `PointLight`，避免重新引入 Phase 11 已修复的点光动态变化引起 shader 批量重编译问题；Boss 击败并离开霜垣后卸载。
- **战斗测试结果**：`phase13-full-run` 中 3 精英 + 3 Boss 全部由真实 `playerCombat.requestLight` 攻击击败，全部观测到 `windup`；3 Boss 均进入二阶段且观测到 ≥2 种预警 pattern（A/B 单测 + C 无头 Edge 自动化）。`phase13-special-e2e` 验证玩家在 Boss 战中死亡→星岚驿复活→Boss 满血重置且任务保持、击败后刷新不再生成、奖励唯一。`phase13-perf` 压力夹具中 6 个主线敌人同时存在 5/5 通过。
- **边界**：自动化战斗中 QA 回血仅用于防脚本停滞，不作为难度证明；真人 Boss 手感/难度未验证（KI-42）。

## D. 成长系统

- **等级**：沿用既有玩家等级与派生属性；主线/支线新增 13 个一次性熟练度事件（`mainline:act1-start`、`mainline:elite-grove`、`mainline:act2-start`、`mainline:elite-reed`、`mainline:boss-mire`、`mainline:act2-end`、`mainline:act3-start`、`mainline:elite-frost`、`mainline:boss-frost`、`mainline:act3-end`、`mainline:boss-gate`、`side:keeper-wick`、`side:ranger-tag`），只结算一次，成长与主线推进同步。
- **装备**：新增 6 件主线唯一装备（`unique=true`、`craftable=false`），覆盖探索（林径风针）、生存（苇影织护）、攻击（潮纹短刃）、防御（听风残甲）、高攻（霜镜长剑）、特殊效果（破晓星坠）；与既有可制作/强化装备形成“打造可强化、主线奖励定位鲜明且不可制作”的分工，未凑数量堆重复装备。
- **技能/消耗品**：保留战斗/探索/生活三轨熟练度与既有战斗技能；主线/支线奖励基础恢复药剂与霜盐醒神饮（分别恢复生命/体力醒神）；保留既有 3 瓶恢复药剂作为 Boss 战模拟上限，不使战斗失去意义。
- **数值调整**：`boss-frost` HP 250→300、防御 9→10；`boss-gate` HP 300→360、防御 10→11；`boss-mire` 260/9 保持；精英 120/6、140/7、150/7。强化 +1..+3 收益线性有界（武器 +3=攻击 +3；护符 +3=防御 +3 / 生命 +4 / 耐力 +6），总材料需求有界（星铁矿 6 / 沉星砂 6 / 灯油 1），不要求刷怪。
- **平衡测试**（`tests/phase13d.test.ts`，5 项通过；确定性零方差模拟，非真人实测）：假设三段轻击循环、无暴击、耐力恢复 12.5/s、每次连击额外 1.0 s 走位、最多 3 瓶基础恢复药剂；4 套典型 loadout（Act1 星辉短剑+基础护符 2/3/2；Act2 +1 星辉短剑 3/4/3；Act3 +1 潮纹短刃+听风残甲 5/5/4；Final +2 霜镜长剑+1 听风残甲 6/6/5）。验证：Boss 击杀时间合理且 `boss-mire < boss-frost < boss-gate` 递增、有效生命池递增；无药可承受 8+ 次命中、带药 12+ 次；强化收益有界且材料固定；6 件唯一装备定位差异且不可制作；支线奖励不破坏消耗品预算。

## E. 技术交付

- **新增核心模块**：`src/game/mainline.ts`（15 任务状态机、旧委托映射、`syncMainline`、`completeMainlineTalk`、`defeatMainlineEnemy`、`completeMainlineInteract`、`commitMainlineEnding`、奖励唯一结算、损坏档 `normalizeMainline`/`sanitizeMainline`、支线状态函数、`createMainlinePrefix` 仅 QA 夹具）。
- **新增测试/脚本**：`tests/phase13.test.ts`、`tests/phase13d.test.ts`；`scripts/phase13-common.mjs`、`scripts/phase13-full-run.mjs`、`scripts/phase13-special-e2e.mjs`、`scripts/phase13-perf.mjs`、`scripts/pages-phase13-live-probe.mjs`。
- **修改文件（相对 v1.5.0 共 49 文件，+16137/-121）**：核心为 `src/game/app.ts`（主线运行时、结局 overlay 顺序、星门 prompt、动态生成同步、QA 压力夹具、支线处理）、`src/game/enemySystem.ts`（6 个主线敌人定义/数值/两阶段 AI/预警/弹幕/动态生成与卸载）、`src/game/dialogues.ts`、`src/game/items.ts`、`src/game/proficiency.ts`、`src/game/save.ts`、`src/game/state.ts`、`src/game/ui.ts`、`src/game/overlay.ts`、`src/style.css`、`index.html`、`package.json`；文档与证据见 §A/B；报告 `PHASE_13_AUDIT.md`、`PHASE_13A_MAIN_STORY_DESIGN.md`、`PHASE_13A_REPORT.md`、`PHASE_13B_REPORT.md`、`PHASE_13C_REPORT.md`、`PHASE_13D_REPORT.md`、`PHASE_13E_REPORT.md`、`PHASE_13_FINAL_REPORT.md`、`PROJECT_PHASE15_ROADMAP.md`、`KNOWN_ISSUES.md`、`CHANGELOG.md`、`README.md`、`GAME_DESIGN_DOCUMENT.md` §26。
- **存档兼容**：保持 `SAVE_VERSION = 6` 未升版；`mainline` 为向后兼容增量可选切片（`started/activeTaskId/completed/claimedRewards/pendingRewards/defeatedElites/defeatedBosses/endingSeen/endingCount/sideKeeperStage/sideRangerStage`）。旧 v6 无 `mainline` 正常加载为空主线；损坏 `mainline` 被清洗（`completed` 仅接受单调前缀，`endingCount` 在未结局时归零，未知 ID 过滤，支线阶段 clamp，`endingSeen=true` 补齐完整主线）；任务中刷新恢复当前任务并满血重建敌人；结局标记刷新保留；重复奖励防护。证据：`tests/phase13.test.ts`、`phase13-special-e2e`、`phase13-full-run`、线上探针。
- **性能优化与证据**（`phase13-perf.json`，有头 1920×1080 Edge / RTX 5060 Laptop，非低端设备）：
  - baseline：FPS 174，平均帧 5.76 ms，p95 8.4 ms，Heap 39.69 MB，geo 358 / tex 70。
  - stressSix（QA 同时 3 Boss+3 精英）：FPS 157.8，平均 6.49 ms，p95 8.9 ms，geo 425 / tex 73，drawCalls 746 / tris 568,728，`remaining=6`。
  - combatFx：FPS 203.5，平均 4.88 ms，p95 8.4 ms，geo 427 / tex 73，`phase2Seen=true`。
  - afterUnload：geo 359 / tex 73，主线敌人剩余 0。
  - frostveilCold：FPS 164.1，p95 11.6 ms，geo 427 / tex 75，`frostveilActiveMs=29`、`frostveilReadyMs=853`（同会话、资源已在内存/磁盘缓存）。
  - backToXinglan：FPS 189.9，geo 364 / tex 75，`frostveilActive=false`、`mainline=[]`；Boss-frost 战斗 `ok=true`，观测 `basic/ring/fan`、二阶段、玩家 12.6 s 击败，最大阶段 2。
  - `gpuFrameMs=null`、`vramMb=null`（平台未提供 WebGL timer/显存，不伪造）；程序数未单独计数，保留观察。
- **已知问题（不关闭）**：KI-41 观察（战斗后纹理 +3 未逐张命名、几何峰值 +69 卸载后回落、未做 detached DOM/120s 长跑、不宣称零泄漏）；KI-42 `WAITING_FOR_USER_PLAYTEST`；KI-43 仍开放（仅本地 Windows + Edge，Chrome/Firefox/Safari/真实移动/真实低端 `NOT_TESTED`，触屏未实现）；KI-44 观察（Phase 13 未重建首屏基线，不宣称提速）；KI-46 观察（霜垣 ready 853 ms 同会话有头采样；主线敌人未挂 PointLight，未重新引入 shader 批量重编译问题）。

## F. 测试结果

| 检查 | 结果 | 等级 | 证据 |
| --- | --- | --- | --- |
| ESLint | 0 error | B | 本地 `npm run ci` |
| TypeScript `tsc --noEmit` | 0 error | B | 本地 `npm run ci` |
| Vitest | **38 文件 / 380 项通过**（含 `phase13.test.ts`、`phase13d.test.ts`） | B | 本地 `npm run ci` |
| Vite Build | 成功 v1.6.0；main 531.88 kB / gzip 182.96 | B | 本地 `npm run ci` |
| Phase 13 全流程通关 `phase13-full-run.mjs` | **61/61 PASS**：标题→正式开场→旧委托→主线 15 任务→3 精英+3 Boss 真实 `requestLight` 战斗→正式结局→继续探索→刷新恢复→结局后对话/重复星门/自由探索；不直接写主线状态（`debugPrepareMainline` 仅专项夹具，full-run 走真实流程） | C（无头 Edge） | `docs/evidence/phase13-full-run.json`、`phase13-ending.png` |
| Phase 13 失败/专项 `phase13-special-e2e.mjs` | **26/26 PASS**：旧 v6 无 mainline 档、损坏 mainline 修复、QA 准备后真实岑岚对话进入 `main-05`、重复对话不重发、任务中刷新恢复 `main-05`+满血 `elite-grove`、支线接取/无材料拒绝/采星辉草×2 与沉星砂×1/原子扣物/唯一奖励/完成对白/刷新持久化、区域往返保持 `main-10`、返回霜垣解 `mirror-1` 进入 `main-11`、`elite-reed` role elite/maxHp 140 真实攻击观测 windup、Boss 战中玩家死亡→星岚驿广场 (0,35) 复活→Boss 满血重置且任务保持 `main-08`、Boss 二阶段+多 pattern+奖励唯一+刷新不再生成、控制台零错误 | C（无头 Edge） | `docs/evidence/phase13-special-e2e.json` |
| Phase 13 性能 `phase13-perf.mjs` | **5/5 PASS**（baseline / stressSix / combatFx / afterUnload / frostveilCold→backToXinglan；资源、FPS、卸载、Boss 击败卸载、零错误） | C（有头 Edge，本机） | `docs/evidence/phase13-perf.json`、`phase13-perf-combat.png` |
| 历史回归 Phase 11 | 28/28 PASS | C | `docs/evidence/phase13-reg-phase11-e2e.json` |
| 历史回归 Phase 10 | 12/12 PASS | C | `docs/evidence/phase13-reg-phase10-e2e.json` |
| 历史整合测试 | 7/7 PASS | C | `docs/evidence/phase13-reg-integration.json` |
| 历史回归 Phase 09 | 30/30 PASS | C | `docs/evidence/phase13-reg-phase09-e2e.json` |
| 历史回归 Phase 08 | 16/16 PASS + fallback PASS | C | `docs/evidence/phase13-reg-phase08-e2e.json`、`phase13-reg-phase08c-fallback.json` |
| 历史回归 Phase 07-D | 9/9 PASS | C | `docs/evidence/phase13-reg-phase07d-e2e.json` |
| 历史回归 Phase 06 | 173/173 PASS | C | `docs/evidence/phase13-reg-phase06-regression.json` |
| Phase 12 首小时回归 | 18/18 PASS | C | `docs/evidence/phase13-reg-phase12-first-hour.json` |
| 存档兼容 | 旧 v6 无 mainline、损坏 mainline、任务中刷新、Boss 死亡重置、结局标记刷新、支线持久化均通过 | B/C | `tests/phase13.test.ts`、`phase13-special-e2e.json`、`phase13-full-run.json` |
| 线上探针 | 13/13 PASS（Pages 真实环境） | E | `docs/evidence/phase13-pages-live.json` 与 2 张截图 |
| 浏览器自动化 | 本地无头 Edge 运行全流程/专项/历史回归；有头 Edge 1920×1080 跑性能采样 | C（不冒充真人/真实设备） | 上述证据 |
| 基准构建对比 | v1.5.0 main 487.41 kB → v1.6.0 main 531.88 kB（+44.47 kB 原始 / +14.36 kB gzip），新增 15 任务状态机、6 敌人 AI、结局 UI 与支线 | A/B | 本地 CI 输出 |
| 历史测试调整 | 未删除任何失败测试；仅修复 Phase 13 专项脚本的观察距离/交互等待与 `phase13.test.ts` 损坏档断言（`completed` 全量 15 项、奖励/结局计数保持），历史回归脚本原样重跑 | A | `PHASE_13D_REPORT.md`、提交 `337805c` |

性能边界（如实记录）：GPU 帧时间与显存 `null`；FPS/帧时间为本机 RTX 5060 Laptop 有头采样，不代表低端硬件；`stressSix` 为 QA 压力夹具，正常主线同一时刻仅生成当前任务遭遇。

## G. 验收等级

| 等级 | 本阶段状态 | 说明 |
| --- | --- | --- |
| A：代码与文档审计 | ✅ 完成 | 仓库基线审计、13-A 设计独立审查、各子阶段报告、最终报告、ROADMAP/KNOWN_ISSUES/CHANGELOG/README/GDD 更新 |
| B：自动化测试 | ✅ 完成 | ESLint、tsc、Vitest 38 文件 380 项（含确定性成长模拟）、Vite build |
| C：浏览器自动化/设备测试 | ✅ 完成（仅无头/有头 Edge 桌面） | full-run 61/61、special 26/26、perf 5/5、8 项历史回归 + Phase 12 首小时 18/18；**无头/有头自动化不等同于真人体验**；无头不使用真实视觉与触屏；未验证 Chrome/Firefox/Safari/真实移动/真实低端 |
| D：真人实际体验 | ❌ 未完成 | 未发生真人从开场到正式结局的完整通关；未收集真人 Boss 难度/手感/剧情观感反馈；`KI-42` 保持 `WAITING_FOR_USER_PLAYTEST` |
| E：线上真实环境验证 | ✅ 完成 | GitHub Pages 部署成功，线上探针 13/13 PASS，8 GLB 全 200，graybox 404 |

**不得声称真人通关**；自动化全流程通过只证明脚本按真实游戏流程完成状态转换与战斗，不证明真人体验良好。

## H. Phase 15 剩余工作与 Phase 14 最佳计划

### 最大风险
1. **真人完整通关尚未发生（KI-42，最高风险）**：需用户本人完成 15–25 分钟试玩（`PHASE_11A_PLAYTEST_PLAN.md` / `PHASE_11A_FEEDBACK_TEMPLATE.md`）并在 Phase 15 前安排至少一次从开场到正式结局的真人完整通关；自动化不能替代。
2. **真人向的 Boss 难度/手感、主线节奏与结局演出观感**：当前仅有确定性模拟与无头/有头 Edge 自动化；需根据真人反馈调整前摇可读性、阶段转换提示、消耗品/强化节奏与目标指引。
3. **三域内容密度与主线时长（ROADMAP #6）**：15 任务主线已贯通，但区域沿途探索/见闻/日常衔接是否需要补强需真人时长反馈，不得无意义堆量。
4. **兼容与真实设备（KI-43）**：仅本机 Edge；Safari/真实移动/真实低端未测，触屏未实现（是否投入需用户决定，不阻断桌面主线）。
5. **性能观察项（KI-41/44/46）**：不阻断通关，但需在 Phase 14 重建首屏基线、复核纹理/几何残留与霜垣首入；GPU 帧时间/显存保持 `null`。

### Phase 14（建议 v1.7.0）完整建议与执行计划
目标：不扩图、不新增大型系统，聚焦“真人能顺畅从正式开场玩到正式结局”。建议阶段：
1. **14-A 真人反馈接入**：收集 KI-42 试玩记录与模板，按严重度登记并修复阻断/困惑/引导断点；优先主线目标指引、Boss 前摇/阶段提示、结局后继续探索清晰度。
2. **14-B 三域内容密度与节奏**：基于真人时长数据，仅在主线沿途补强必要探索点、见闻录/日常衔接与 NPC 对白（不堆数量、不改核心世界观、不新增第四地图）。
3. **14-C 战斗与成长调优**：根据真人反馈微调精英/Boss 前摇可读性、二阶段提示、消耗品/强化节奏；同步更新 `tests/phase13d.test.ts` 模拟与全流程回归。
4. **14-D 结局演出与世界状态打磨**：在不破坏自动化与性能约束的前提下，评估轻量结局画面/后日谈交互/NPC 结局后对白补强（保持 `ending-screen` 与继续探索稳定）。
5. **14-E 验证与基线重建**：重跑 Phase 13 full-run/special/perf 与全部历史回归；重建首屏规范基线（KI-44）与冷缓存/长跑观察（KI-41/46）；修复回归后按 feature → develop → main → CI/Pages/线上探针 → annotated tag `v1.7.0` 发布并回填文档。
6. **Phase 15（v1.8.0）收口**：安排并记录至少一次真人从开场到正式结局完整通关；15 项验收全部满足（ROADMAP §1）；全量回归、线上探针、annotated tag `v1.8.0` 与最终报告。

预计剩余开发量：Phase 14 约 1 个开发阶段（反馈驱动小步修复与必要内容补强，严格控范围）；Phase 15 为验收/修复/正式发布阶段。范围外事项（第四地图、联机、经济/账号/付费/社交、大型架构重写、移动触屏专项）未经用户明确批准不启动。
