# Project Status

- 更新时间：2027-01-01（Asia/Shanghai）
- 当前阶段：**音频升级 — Kokoro 语音替换 + ACE-Step 循环配乐（v1.10.0）**
- 阶段状态：**已发布并验证（v1.10.0）** — develop `80008c6`（CI `53096687852` success）、main `9ee6ede`（CI `53096788335` success、Deploy Pages `53096788337` success）、线上探针 `passed=true` 19/19（2027-01-01T06:02:16Z，`docs/evidence/v110-pages-live.json`）、tag `v1.10.0`；详见 `V1_10_0_AUDIO_UPGRADE_REPORT.md` §A。
- 当前版本：`1.10.0` ｜ 存档：`SAVE_VERSION = 6`（未升版）｜ 快照版本：`phase08-visual` ｜ 原创 GLB 仍 8 个 ｜ 地图仍三片 ｜ 音频：131 条 Kokoro-82M-v1.1-zh 语音 MP3（4,946,214 B / 813.6 s，Apache-2.0，KI-51 关闭）+ 6 首 ACE-Step 1.5 循环配乐 MP3（2,884,381 B / 360.0 s，MIT）
- 可玩状态：**是**（自动化验证）。新增 `MusicDirector`（标题/区域/主线 Boss/结局选曲、交叉淡切、语音压低、失败静默降级）；语音引擎由 `edge-tts` 换为本地离线 Kokoro，运行时代码/清单 key 不变。
- 本地验证：ESLint 0 / tsc 0 / Vitest **42 文件 446 项** / Vite build v1.10.0（`dist` 16.3 MiB）；`music-e2e` **11/11**；`phase16-e2e` **32/32**；`phase14-e2e` **26/26**；`phase16.test.ts` 31/31；线上探针 `scripts/pages-v110-live-probe.mjs` 结果见报告 §A。
- 开放问题：KI-42 真人试玩 `WAITING_FOR_USER_PLAYTEST`；KI-43 Safari/真实移动/低端/触屏 `NOT_TESTED`；KI-54 语音与配乐无人工听校/复听；KI-55 配乐整曲淡出淡入循环非无缝、风格贴合未人审；KI-56 autoplay blocked→retry 未在 Safari 实机测；KI-41/44/46/47/48/49/52/53 沿用 v1.9.0 口径（本版未重建有头 FPS 基线）。
- 关键证据与报告：`V1_10_0_AUDIO_UPGRADE_REPORT.md`、`PHASE_16_VOICE_REPORT.md` §8、`tools/voice/README.md`、`tools/music/README.md`、`tools/music/music-build-report.json`、`tools/voice/voice-build-report.json`、`docs/evidence/v1.10-music-e2e.json`、`docs/evidence/v1.10-*.png`、`docs/evidence/v110-pages-live.json`。
- Phase 15 硬目标：见 `PROJECT_PHASE15_ROADMAP.md`（真人完整通关仍是最大缺口；v1.10.0 不改变主线内容）。

## 历史阶段（v1.9.0 / Phase 16 及更早）

- 说明：下方为历史状态记录。v1.9.0（Phase 16 — 战斗表现与角色声音沉浸升级，2026-12-31，已发布）详见 `PHASE_16_FINAL_REPORT.md`；更早阶段见 `PHASE_15_FINAL_REPORT.md`、`PHASE_14_FINAL_REPORT.md` 等。

## Phase 11（v1.4.0，已归档）

<!-- phase11 details kept below in history -->

## Phase 10（v1.3.0，已归档）

- 更新时间：2026-12-30（Asia/Shanghai）
- 当前阶段：**Phase 09 — 三域体验验证与世界内容深化（v1.2.0 已发布）**
- 阶段状态：**完成并发布**。发布链路：`main` `29be44e` → 分支 `phase/09-integration`（`44f7c95` 代码 + `cc2739b` 文档证据；提交方式如实记录于 `PHASE_09_FINAL_REPORT.md` §4.1，未伪造阶段独立提交）→ PR #1 CI success → `feab6ec` → `develop` CI `52663947030` success → `main` CI `52664007211` success → Deploy Pages `52664007158` success → tag `v1.2.0` → 线上探针 **20/20** `passed=true`（`docs/evidence/phase09-pages-live.json`）→ 最终文档/探针证据提交。
- 当前版本：`1.2.0` ｜ 存档：`SAVE_VERSION = 6`（未升版，`SaveFrostveil` additive）｜ 快照版本：`phase08-visual`（历史回归耦合保持）
- 可玩状态：**是**。正式可玩区域 **三片**：星岚驿、沉星渡湿地、霜垣盐原（星岚北门→盐镜盆地→听风脊→旧观星台）；霜垣新增支线 A/B、三镜谜题、2 个霜盐晶配方、风寒/盐尘/风歇事件；`questObjects=38`、交互点 15。
- 本地验证：ESLint 0 / tsc 0 / Vitest **32 文件 323 项** / Vite build v1.2.0；Phase 09 E2E **30/30**、09-A 有头体验 **6/6**、Phase 06 回归 **173/173**（配方数 7→9）、Phase 07-D E2E **9/9**、Phase 08 E2E **16/16**、GLB fallback 通过；有头 1080p 12 阶段：湿地探索首次 129.7 fps / p50 8.3 / p95 12.6 / p99 16.7 / max 75.0 ms / 715 calls / 725,208 tris，预热后 142.3 fps / max 20.9 ms / 660 calls / 713,090 tris；霜垣各视角 231–238 fps、0–1 帧超 16.67 ms、43–155 calls、15.2–24.0 万 tris；画质切换 sync 3.1–7.0 ms、0 帧 >100 ms；首屏 3 次冷启动中位 title 1467.8 ms / firstFrame 3379.7 ms；KI-41 四轮无单调增长、残余一次性台阶未逐一命名；KI-44 归因为冷启动 renderer-init；GPU 帧时间/显存 `null`；真人体验（KI-42）、Chrome/Firefox/Safari/移动端/真实低端设备（KI-43）未完成。
- 关键证据与报告：`PHASE_09_AUDIT.md`、`PHASE_09_A_REPORT.md`、`PHASE_09_B_REPORT.md`、`PHASE_09_C_REPORT.md`、`PHASE_09_D_REPORT.md`、`PHASE_09_FINAL_REPORT.md`、`FROSTVEIL_QUESTS.md`、`FROSTVEIL_PUZZLE_DESIGN.md`、`FROSTVEIL_ENVIRONMENT_EVENTS.md`；`docs/evidence/phase09-*`、`phase09a-*`、`phase09b-*`、`phase09c-*`、`phase09d-*`。

## Phase 08（v1.1.0，已归档）

## Phase 07（v1.0.0，已归档）
- 当前阶段：**Phase 07 — 星岚生活圈扩展与第三片探索区预研（v1.0.0）**
- 阶段状态：**VERIFIED / RELEASED（v1.0.0）**。07-A 闻砚 GLB/日程/支线/赠礼/委托轮换、07-B mire elite/alpha + 队长轮廓 + 按日湿地事件、07-C 三候选概念 + 隔离灰盒（默认生产构建排除）、07-D KI-40 肩位、质量档、300 s 内存长跑、完整回归与文档同步均已完成；发布：`15acf00` → develop `891c99b` → main `90cc374` + tag `v1.0.0`；CI #58/#59 success、Deploy Pages #15 success、线上探针 **20/20** `passed=true`、graybox 404（`docs/evidence/phase07-pages-live.json`，详见 `PHASE_07_FINAL_REPORT.md` §6）。
- 当前版本：`1.0.0` ｜ 存档：`SAVE_VERSION = 6`（**未升版**，artisan / wetland.eventDay/eventClaims 为 additive）｜ 快照版本：`phase07-visual`
- 可玩状态：**是**。正式可玩区域仍为星岚驿 + 沉星渡湿地（两片）；第三片「霜垣盐原」仅为候选概念 + 隔离灰盒，未获批准、不进入正式发布包。
- 本地验证：ESLint 0 / tsc 0 / Vitest **30 文件 296 项** / Vite build v1.0.0；07-A E2E 21/21、07-B 14/14、07-D 9/9、灰盒 10/10、基线回归 173/173；有头 1080p 湿地战斗 high **616 calls / 689,602 tris**（预算内、10% 余量通过）；300.99 s 长跑 CDP 强制 GC 后 Heap Snapshot +1.427 MB、Renderer geo +104 / tex +121（可疑资源保留、对象级归因未验证、不宣称零泄漏）；GPU 帧时间/显存 `null`。
- 关键证据：`PHASE_07_AUDIT.md`、`PHASE_07_A_REPORT.md`、`PHASE_07_B_REPORT.md`、`PHASE_07_C_REGION_CONCEPT.md`、`PHASE_07_C_GRAYBOX_REPORT.md`、`PHASE_07_D_REPORT.md`、`PHASE_07_FINAL_REPORT.md`；`docs/evidence/phase07a-*`、`phase07b-*`、`phase07c-*`、`phase07d-*`、`phase07-pages-live.*`。

## Phase 06 已完成并验证（本地）

- 审计：`PHASE_06_AUDIT.md`
- 06-A：`PHASE_06_A_REPORT.md`（提交 `cd9bcd1`，合入 develop `0bc2498`）
- 06-B：`PHASE_06_B_REPORT.md`（提交 `9be0389`，合入 develop `ff881b8`）
- 06-C：`PHASE_06_C_REPORT.md`（提交 `18819a2`，合入 develop `9faeea3`）
- 06-D：`PHASE_06_FINAL_REPORT.md`（回归 `phase06-regression.json`、有头性能 `phase06-perf-after.json`、视觉 `phase06-visual.json`、线上探针 `phase06-pages-live.json` 与发布记录见 §9）

## Phase 05 历史记录（v0.8.0，已发布）

| 项目 | 状态 | 证据 |
| --- | --- | --- |
| 实施方案与五项补充约束先行提交 | `VERIFIED` | `PHASE_04C_PLAN.md`；feature/phase04c-wetland-stories `8844f3c`（基于 develop/main `ddd830d`）；实施校准记录见计划第五节 |
| 模块 1 统一最近目标 E 交互：`interactables.ts`（半径→最近→0.05 m 并列桶 priority→id 码点），优先级 信标/星门 10、NPC/工坊/休憩 20、叙事/旧灯柱 30、箱 40、采集 50；HUD 与 E 执行同一解析 | `VERIFIED` | `src/game/interactables.ts`、`app.ts`；`tests/phase04c.test.ts`；E2E 相邻对象不误交互/HUD 一致 |
| 模块 2 五处环境叙事：`lore-ferry-stone` / `lore-ferry-log` / `lore-tower-plate` / `lore-tower-page` / `lore-reed-post`；首次 `lore:<id>` +15 探索 XP 与 `loreRead` 幂等；暖纸色 `.is-lore` 面板；文本不揭示星门/镜界/终极真相 | `VERIFIED` | `wetlandStory.ts`、`proficiency.ts`、`ui.ts`、`overlay.ts`、`style.css`；单测 + E2E 5 处首次/重读 |
| 模块 3 三处湿地地标：`landmark:wetland` / `landmark:ancient-ferry` / `landmark:lost-tower`，首次各 +25 探索 XP，与既有地标共用幂等账本 | `VERIFIED` | `src/game/landmarks`（config/state/app 同步）；单测 + E2E 重访不重复 |
| 模块 4 NPC 状态问候与分支话题：岑岚 `keeper:ferry`（guard/visit）、闻砚 `artisan:material`（steady/enhance）、云朔 `ranger:lamp`（day/night）；`npcChoices` 持久化；问候前置但保留所有玩法选项；Lv.7 话题各一次性 +20 对应熟练度（`npc:keeper:ferry-lore` / `npc:artisan:sand-lore` / `npc:ranger:captain-lore`） | `VERIFIED` | `dialogues.ts`、`proficiency.ts`、`app.ts`；单测 + E2E（注入 Lv.7 与完成主线后验证分支/ack/问候/奖励/隐藏/刷新）；主线任务状态机未改 |
| 模块 5 两条日常委托：岑岚「渡口换灯」（需在灯柱真实消耗灯油×1 点亮→回交得药剂×1 + 生活 +25）、闻砚「浅滩取样」（真实消耗沉星砂×1+星辉草×3→灯油×1 + 生活 +25）；`DAILY_XP_REWARD=25` 直发不占每日桶；缺料/部分料整笔失败；原子完成；按 `worldTime.day` 重置并熄灯；`wetlandLamp.ts` CanvasTexture+Sprite 光点不新增实时点光源 | `VERIFIED` | `wetlandStory.ts`、`wetlandLamp.ts`、`app.ts`；单测 20 项 + E2E 接取/拒绝/扣料/交付/重复/跨日 |
| 模块 6 舆图目标箭头：`resolveMinimapObjective` 优先当前追踪日常目标，无日常回退最近未激活星门信标，皆无 `none` | `VERIFIED` | `wetlandStory.ts`、`minimap.ts`、`app.ts`；单测 + E2E 接取/双日常完成/跨日回退 |
| 模块 7 存档 v6 增量（不升 v7）：`daily`（`day/accepted/lit/completed`）、`npcChoices`、`wetland.loreRead` 白名单清洗；04-A/04-B v6 缺字段读默认；v1–v5 迁移链与星门完成不降级 | `VERIFIED` | `save.ts`、`state.ts`；单测 + E2E 04-B v6 与 v5 完成星门旧档迁移、篡改清洗、刷新跨日 |
| 单元测试 | `VERIFIED` | **21 文件 / 244 项**通过（新增 `tests/phase04c.test.ts` 20 项） |
| 静态检查 / 类型 / 构建 | `VERIFIED` | ESLint 0 错误 0 警告；`tsc --noEmit` 0；Vite 构建成功 v0.7.0（vendor 594.90 kB/gz 144.84 + app 334.13/gz 112.58 + CSS 35.82/gz 8.55，Node zlib） |
| Phase 04-C E2E（无头 Edge 1600×900） | `VERIFIED` | `scripts/browser-phase04c-e2e.mjs` **64/64**，`consoleErrors=[]`；`docs/evidence/phase04c-e2e.json` + 8 张 `phase04c-e2e-*.png`（14:09:28Z→14:10:45Z） |
| 全量回归（无头 Edge 1440×900） | `VERIFIED` | `scripts/browser-phase04c-regression.mjs` **173/173**，`consoleErrors=[]`；`docs/evidence/phase04c-regression.json` + 43 张 `phase04c-reg-*.png`；旧 04-B/04-A 脚本与历史证据未改 |
| 有头 1080p 性能采样（11 阶段 + 185 s 长跑） | `VERIFIED`（单硬件） | `scripts/perf-phase04c.mjs`；`passed=true`/`budgetPassed=true`；idle **836 / 673,486**、wetlandCombat **776 / 737,892**、wetlandTraversal **282 / 299,134**（上限 933 / 878,000）；`lorePanel` 637 / 726,028；185 s Heap 90 样本初始 35.10→结束 36.02 MB、范围 26.74–53.04、前半 40.17→后半 40.74（+0.57）、49 次回落（最大 18.40）；`gpuFrameMs/gpuMemoryMb=null`；`phase04c-perf-after.json` + 11 张截图（14:03:36Z→14:08:06Z） |
| 代码审查 / 自审 | `VERIFIED` | 自审 diff（未改 04-B 数值/渡灯坠唯一与强化/主线状态机；未新增实时点光源）；`git diff --cached --check` 退出 0（修正回归脚本 EOF 空行）；密钥扫描无命中；修 E2E 脚本 8 处 lint 后复跑 CI/E2E |
| 文档 | `VERIFIED` | `PHASE_04C_PLAN.md`、`PHASE_04C_REPORT.md`、`PHASE_04_REPORT.md`、GDD §14/版本说明、`docs/SAVE_SYSTEM.md`、`docs/PERFORMANCE.md` §0、README、CHANGELOG、TEST_REPORT、KNOWN_ISSUES、PROJECT_STATUS、TASK_BOARD；`.github/workflows/pages.yml` 注释 244 单测 |
| 远程 CI / GitHub Pages | `VERIFIED` | feature `031f7d2`；develop 合并 `4972bcd`（CI #39 run `52538511734` success 14:12:21Z→14:13:22Z）；main 合并 `5a1aa1d`（CI #40 run `52538532918` success 14:12:28Z→14:13:31Z；Deploy Pages #8 run `52538533006` success 14:12:28Z→14:14:24Z）；线上探针 `phase04c-pages-live.json` + 2 张截图 `passed=true`（`phase04c-wetland` / schema 6 / 5 lore / `daily` 默认 / `npcChoices={}` / `loreRead=[]` / 灯柱未亮 / 目标 `gate-beacon:ridge` / 控制台 0 错） |

## 关键实测数据（Phase 04-C）

### 功能/回归（无头 Edge，仅验证功能链路，不作性能结论）

- E2E 64/64：5 处 lore 首次 +15 探索与重读幂等；3 湿地地标首次 +25 且重访不重复；渡口换灯缺油拒绝→真实扣 1 油点亮→重复 E 不扣→交付药剂×1+生活 +25→同日无可重复、灯柱不再命中；浅滩取样缺料/部分料拒绝不扣→备齐扣 1 砂 3 草→灯油×1+生活 +25；双日常完成回退旧信标与完成问候；存档 raw `version:6` 写入 `daily`/`npcChoices`/`loreRead` 刷新恢复；跨日清空+熄灯+新日可再接取并真实添灯；3 NPC 分支/ack/问候/Lv.7 +20/隐藏/刷新；04-B v6 缺字段迁移与 v5 完成星门迁移；控制台 0 错。
- 回归 173/173：Phase 02/03-A/B/C/D/04-A/04-B 业务断言不变；仅证据前缀/版本断言适配 04-C。
- 单元 244/244：新增 20 项覆盖交互解析、lore 幂等与清洗、地标、NPC 分支/问候/Lv.7、两条日常事务/跨日/原子性、舆图目标、存档增量。

### 有头 Edge 159.0.4402.78、1920×1080、dpr 1、RTX 5060 Laptop（ANGLE D3D11）

| 指标 | 04-A（对照） | 04-B（对照） | 04-C 最终 | 上限 | 说明 |
| --- | ---: | ---: | ---: | ---: | --- |
| 默认视角 Draw Calls | 833 | 836 | **836** | ≤933 | 余量 97；与 04-B 持平 |
| 默认视角 Triangles | 870,598 | 673,486 | **673,486** | ≤878,000 | 余量 204,514；与 04-B 持平 |
| 湿地遍历 Draw Calls / Triangles | 216 / 338,266 | 282 / 299,134 | **282 / 299,134** | ≤933 / ≤878,000 | 与 04-B 持平 |
| 湿地战斗 Draw Calls / Triangles | — | 754 / 736,288 | **776 / 737,892** | ≤933 / ≤878,000 | 较 04-B +22 / +1,604；余量 157 / 140,108 |
| lore 面板 Draw Calls / Triangles | — | — | 637 / 726,028 | — | 新增 5 s 阶段，fps 221.4 |
| 185 s 长跑 Draw Calls / Triangles | 62 s: 399 / 489,328 | 794 / 741,404 | **799 / 741,934** | — | fps 237.6，43,953 帧样本 |
| 185 s Heap 前后半均值 | 62 s: +5.64 MB | −1.10 MB | **+0.57 MB**（40.17→40.74） | — | 初始 35.10→结束 36.02 MB，范围 26.74–53.04，最后 30 s 41.21，49 次回落（最大 18.40）；不宣称无泄漏（KI-27） |
| `sceneLoadMs` / `wallTimeToPlayingMs` | 2296.8 / 5076 | 2445.8 / 6403 | **2366.8 / 3192** | — | 单次测量，未 A/B 归因（KI-30） |
| `gpuFrameMs` / `gpuMemoryMb` | `null` | `null` | `null` | — | 接口不可得，不估算 |

## GitHub 状态

- 账户：`ghjxyc`；仓库：`ghjxyc/Project-Everworld`（Public）；Pages：`https://ghjxyc.github.io/Project-Everworld/`
- Phase 04-B 归档：feature `454fb45` → develop `a8858b8`（CI #35 success）→ main `a896f53`（CI #36 success；Deploy Pages #6 success）→ 收尾 `ddd830d`；线上探针 `phase04b-pages-live.json` `passed=true`。
- Phase 04-C：feature `031f7d2`；develop 合并 `4972bcd`（CI #39 run `52538511734` success）；main 合并 `5a1aa1d`（CI #40 run `52538532918` success；Deploy Pages #8 run `52538533006` success）。
- GitHub Pages 线上探针（无头 Edge 1440×900，`scripts/pages-phase04c-live-probe.mjs`，startedAt 14:15:04Z）：`passed=true`；18 项全 true（http 200、无控制台错误、无失败请求、title/进入 playing 均 `phase04c-wetland` / schema 6、3 信标 HUD、湿地切片、9 敌 5 组、`equipmentUpgrades={}`、`dailyDrops` 默认、`daily` 默认、`npcChoices={}`、5 lore 条目、`loreRead=[]`、灯柱未亮、`minimapObjective.source='gate-beacon'` 且目标 `ridge`）；证据 `phase04c-pages-live.json` + 2 张截图 `phase04c-pages-live-{title,playing}.png`。
- 本机直连 github.com:443 超时，git push/ls-remote 与 REST API 经本地代理 `http://127.0.0.1:10808`；不使用强制推送。
- 敏感信息：新增代码/脚本/证据/文档不含 API Key、密码、令牌或个人凭证；`.env` 未提交。

## Phase 04 全面验收摘要（详见 `PHASE_04_REPORT.md`）

- 功能衔接：04-A（湿地区域/地形/统一水深/第四信标/采集/舆图/存档 v6 基础）→ 04-B（湿地敌人/掉落/两箱/强化/渡灯坠/里程碑/每日战斗 XP）→ 04-C（统一 E 交互/环境叙事/地标/NPC 分支/Lv.7 话题/两条日常/舆图联动）；湿地入口→浅滩/栈道→营地→残塔→旧灯柱形成可探索闭环；旧区主线流程与状态机不变。
- 存档兼容：v1–v5 单一迁移链连续补齐至 v6；04-A/04-B v6 缺字段读取默认；旧档 `gateCompleted` 不降级；第四信标独立；`daily`/`npcChoices`/`loreRead` 清洗防篡改/原型键；原始存档 `version:6`。
- 奖励幂等：`beacon:wetland` 保留一次性 +50 不入新表；9 条 04-B 里程碑 + 5 `lore:*`（+15 探索）+ 3 `landmark:*`（+25 探索）+ 3 `npc:*`（+20 对应熟练度）；每日战斗 XP 首杀一次性不计 48、重复共用 48 按日重置；日常生活 +25 直发不占桶；首次/重复/刷新/读档/跨日均有单测或 E2E 覆盖。
- 性能：idle 与 04-B 持平（836 / 673,486），湿地战斗 776 / 737,892（低于 933 / 878,000），lorePanel 637 / 726,028；185 s Heap 后半较前半 +0.57 MB、49 次回落、无持续单调抬升但不宣称无泄漏。
- 遗留：KI-27 对象级 Heap 归因未做；KI-32 LOD 硬切换未真人观感确认；KI-33 战斗中 E 门控；KI-34 出生点自动触发广场地标（既有）；KI-35 lore 面板复用对话 DOM；KI-05/KI-11 仅 Edge + RTX 5060 单硬件、GPU 指标 null、无真人完整试玩；KI-30 首屏加载未分段归因；KI-31 历史脚本不再作门禁；KI-06 程序化美术/无外部资产。

## 已锁定的项目约束

- 五项正式设计：E/E/B/A/D（全面融合开场、全面融合核心、完整区域首发、键鼠优先 PC 浏览器、全面高品质）。
- Phase 04 大纲 v0.7.0-r1 五项修订：旧档 `gateCompleted` 不降级；保留既有熟练度逐级加成并叠加 04-B 9 条里程碑；渡灯坠全局唯一、丢失可经生活 Lv10 配方重制并继承强化；统一水深计算/碰撞/涉水速度/舆图；GDD 版本说明同步。
- Phase 04-B 两项正式决定 + 四项补充约束：不扩大范围不提前 04-C；`beacon:wetland` 保留一次性 +50 不入新事件表；每日战斗 XP 首次一次性不计 48、重复共用 48、按 `worldTime.day` 重置并防重；渡灯坠稳定类型键 `type:<itemId>` 继承强化、五路径唯一；新敌复用资源、不突破 878,000 tris、idle 与湿地战斗 Draw Calls/Triangles 验收；Heap 长跑 ≥180 s 如实记录回落/异常、不宣称无泄漏。
- Phase 04-C 五项补充约束：统一最近目标 E 交互（唯一目标、稳定 priority→id、HUD 与实际一致、相邻不误交互）；日常事务安全（触发/完成/消耗/交付/领奖明确、真实扣料、缺料拒绝、原子奖励、跨日/刷新/读档防重）；一次性奖励幂等（5 lore +15 探索、3 地标 +25 探索、NPC Lv.7 +20 对应熟练度，稳定事件 ID，重读/重复对话/刷新/读档/跨日均不重发）；叙事质量（地方志/航行日志/观测记录/民间刻字、不直揭真相、NPC 分支只影响问候与对话不锁内容、主线状态机不变）；性能与测试（控制 Draw Calls/Triangles/实时光源、复用资源、延续 ≥180 s Heap、单测/E2E/历史回归/存档兼容/浏览器实测/Pages 线上探针）。
- 阶段边界：Phase 04-C 为 Phase 04 最后功能阶段；不提前 Phase 05；不改 04-B 数值、渡灯坠唯一与强化继承、主线流程/状态机；不降低验收标准、不改设计方向。
- 证据只增不改：`phase02/03a/03b/03c/03d/04a/04b-*` 未覆盖；04-C 新证据前缀 `phase04c-*`；不编造结果。

## 技术债务（当前真实状态）

- **Heap 对象级归因**：04-C 185 s 后半较前半 +0.57 MB、最后 30 s 均值高于初始 +6.22 MB，49 次回落；页面无直接 GC 事件，未做 DevTools Heap Snapshot（KI-27）。
- **LOD 观感**：敌人 >55 m / NPC >58 m 视觉硬剔除、芦苇不投影，未真人评估弹出/阴影差异（KI-32）。
- **战斗 E 门控**：`playerCombat.phase === 'idle'` 时才响应 E；未在战斗中放开叙事/开箱（KI-33）。
- **GPU 帧时间/显存不可得**、**仅 Edge + RTX 5060 Laptop 单硬件**、**无人工完整试玩**（KI-05/KI-11）。
- **首屏加载**：`sceneLoadMs 2366.8 ms` / `wallTimeToPlayingMs 3192 ms` 单次，未分段/缓存（KI-30）。
- **历史旧脚本**：`regression:phase04a` 因 3 敌/6 配方旧假设不再作为门禁（KI-31）；当前门禁为 04-C 脚本。
- **程序化美术 / 无音频资产**：继续程序化几何与 WebAudio 合成（KI-06）；`assetPipeline.ts` 仍为预备架构。

## 下一步

- Phase 04 与 v0.7.0 发布报告已提交，**等待用户审核并确认 Phase 05 方向/范围**后再启动；不提前开发。下一阶段建议见 `PHASE_04_REPORT.md` 第八节。
