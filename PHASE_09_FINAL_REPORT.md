# Phase 09 Final Report — 三域体验验证与世界内容深化（v1.2.0）

- 日期：2026-12-30（Asia/Shanghai）
- 阶段：Phase 09 — Three Realms Experience Validation & World Content Expansion
- 发布版本：**v1.2.0**｜ 存档：`SAVE_VERSION = 6`（未升版）｜ 线上：<https://ghjxyc.github.io/Project-Everworld/>
- 仓库：<https://github.com/ghjxyc/Project-Everworld>

## 1. 一句话结论

v1.2.0 已完成并部署：三片区域（星岚驿、沉星渡湿地、霜垣盐原）完成本地自动体验/兼容验证与整合，霜垣盐原从“技术可玩”推进为含 2 条支线、三镜谜题、2 个霜盐晶配方和轻量风寒/盐尘事件的探索区域；本地 CI、专项 E2E、历史回归与有头性能门禁全部通过，GitHub Actions CI 与 Pages 部署成功，线上探针 **20/20** 通过。**真人完整步行体验（KI-42）与 Chrome/Firefox/Safari/移动端/真实低端设备（KI-43）受环境限制未完成，已如实记录，不视为通过。**

## 2. 完成了什么

| 子阶段 | 交付 | 关键证据 |
| --- | --- | --- |
| 审计 | v1.1.0 基线、三域现状、存档 v6、KI-41/KI-44、浏览器/真人体测能力、霜垣扩展点与风险 | `PHASE_09_AUDIT.md` |
| 09-A 体验与兼容 | 星岚→湿地→星岚→星岚北门→霜垣统一路线；有头 Edge 自动体验 6/6（WASD 移动、鼠标/pointerLock 转向、NPC 对话、三域+画质档截图）；无头 E2E 30/30 覆盖三域功能；AI 审阅截图发现并修复 3 个呈现问题（旧观星台被山体内壁遮挡空白、刻石锚点遮挡、湿地 HUD 区域名）；人工检查清单与未验证设备清单 | `PHASE_09_A_REPORT.md`、`phase09a-experience.json`、`phase09a-headed-*.png`、`phase09-e2e.json` |
| 09-B 归因治理 | KI-41：4 轮 182.83 s 无单调增长（Heap 20.672→19.390 MB、Detached 16 稳定、scope live=0），轮次差集对象归因为敌人在飞投射物共享几何 143v + 共享 128×128 发光贴图 + 每次新建且移除即 dispose 的 SpriteMaterial；GLB 缓存 6→8 项 / 2,296,572 B 有界保留；未能逐一命名的一次性 +14 geometry / +1 texture 台阶保留观察。KI-44：3 次冷启动中位 title 1467.8 / firstFrame 3379.7 ms（Phase 08 3186.4，+6.1%），增量在 title 前冷启动 renderer-init 402.7 ms（Phase 08 热会话 15.9 ms），首次渲染段 1951.3 ms 与 Phase 08 1974.6 ms 持平，JS 主包 +8.2 KB；未做牺牲画质/资源治理的降法，保留稳定基线 | `PHASE_09_B_REPORT.md`、`phase09b-resources.json/.log`、`phase09b-boot.json/.log` |
| 09-C 霜垣深化 | 支线 A「盐镜中的旧影」（4 步，`frost-salt×3 + healing-potion×1`）；支线 B「听风者的遗愿」（3 步，`lamp-oil×2 + frost-salt×2`）；三镜谜题（线索刻石→3 观星镜循环旋转/可无限重试→对齐`[北,东,北]`→领奖台 `frost-salt×2 + frost-salt-tonic×1`，不复改星晷唯一护符闭环）；2 个霜盐晶配方 `recipe-frost-salt-tonic`（frost-salt×1+starlight-grass×2→HP+14/体力+32）与 `recipe-frost-salt-charm`（frost-salt×2+star-ore×1+lamp-oil×1→防御+3/体力上限+12），工作台 UI、原子扣料、满包拒绝；确定性天气 `salt-dust`/`cold-wind`/`calm`（每 480 游戏分钟 `(day+slot)%4`，雾×1.42/×1.18，盐尘 150 粒/冰晶 90 粒+风声，不扣血、不持久化）；全部纯程序化构件与 Points 纳入 `ResourceScope`，无新增 GLB/第三方素材/地图扩建；`questObjects=38`、交互点 4→15 | `PHASE_09_C_REPORT.md`、`FROSTVEIL_QUESTS.md`、`FROSTVEIL_PUZZLE_DESIGN.md`、`FROSTVEIL_ENVIRONMENT_EVENTS.md`、`tests/phase09.test.ts`、`phase09-e2e.json` |
| 09-D 整合发布 | 三域视觉/地理/UI/交互/存档/资源生命周期一致性检查；存档 v6 additive 兼容（v1–v6 迁移、损坏切片、刷新恢复、跨区恢复、幂等）；12 阶段有头 1080p 性能；全量回归；文档更新；v1.2.0 发布与线上探针 | `PHASE_09_D_REPORT.md`、`phase09d-perf.json/.log`、`docs/evidence/phase09-pages-live.json` 及本报告 §4 |

## 3. 修改了哪些系统

- **代码**：`src/game/frostveilData.ts`（支线/谜题/配方状态机与原子奖励）、`src/game/frostveilWeather.ts`（新，确定性天气）、`src/game/frostveil.ts`（38 个交互对象、星图刻石/三镜/旧匣/风幡/崖口/石碑/领奖座、两套粒子、遮蔽排除半径）、`src/game/items.ts`（`frost-salt-tonic` / `frost-salt-charm` 与 2 配方）、`src/game/audio.ts`（`setWeatherAmbience`）、`src/game/app.ts`（交互分支、HUD 摘要与区域名、天气雾倍率统一、tonic 使用、调试与资源索引）、`src/game/world.ts`（山体 `northStretch 0.62→1.35` 让出旧观星台）。
- **测试/脚本**：`tests/phase09.test.ts` 新增、`tests/phase08.test.ts` / `tests/save.test.ts` 补充；新增 `scripts/browser-phase09-e2e.mjs`、`experience-phase09a.mjs`、`memory-phase09b.mjs`、`boot-phase09b.mjs`、`perf-phase09d.mjs`、`pages-phase09-live-probe.mjs`；更新 `browser-phase06-regression.mjs` 工作台配方数 7→9（Phase 09 合法新增 2 配方）。
- **版本**：`package.json`/`package-lock.json` → `1.2.0`；新增 6 个 npm 脚本；快照版本保持 `phase08-visual`。
- **游戏系统**：霜垣支线状态机、遗迹谜题、配方经济、确定性环境事件、HUD 区域/天气提示、资源作用域（新对象全部受管）；未改核心战斗、存档 schema、大地图边界、敌人/NPC 种类、联机/经济/建造。

## 4. 线上发布与验证记录

### 4.1 Git 工作流（如实记录）

- 基线：`main` @ `29be44e`（v1.1.0 文档提交）；先将 `develop` 快进到 `29be44e`（CI `52663547619` success）。
- **未按 09-A/B/C/D 拆独立分支或伪造独立提交**：09-A 的呈现修复（`app.ts`/`world.ts`/`frostveil.ts`）、09-C 内容实现（同批文件）、09-D 测试/脚本/文档在同一工作树交织完成，强行拆阶段会产生无法独立构建的伪提交。采用单一 `phase/09-integration` 分支（自 `main` 创建）与 2 个可独立构建的提交：
  1. `44f7c95` `feat(phase09): three-realm validation, Frostveil side content, weather and perf tooling`（src/tests/scripts/package）
  2. `cc2739b` `docs(phase09): audit, 09-A/B/C/D reports, Frostveil design docs and evidence`（全部报告、设计文档、证据与截图）
- PR #1 `phase/09-integration → develop`：PR CI `52663710133` **success**；合并提交 `feab6ec`（`Merge Phase 09: Three Realms Experience Validation & World Content Expansion (v1.2.0 candidate)`）。
- `develop` CI `52663947030` **success**；`main` 快进到 `feab6ec` 并推送（未强推，未删除历史分支/标签，保留 v1.0.0/v1.1.0）。
- `main` CI `52664007211` **success**；`Deploy to GitHub Pages` `52664007158` **success**。
- 标签 **`v1.2.0`** 注解标签指向 `feab6ec` 并已推送。
- 后续文档提交 `1472d3a`（本报告 + 线上探针证据 + 状态回填 + 探针 schema 断言修正）在 `main` 上单独记录，CI `52664774112` **success**、Deploy Pages `52664774121` **success**；不改写已发布 tag（tag `v1.2.0` 仍指向 `feab6ec` 发布提交）。

### 4.2 线上探针（部署后实测）

- 时间：2026-12-30T02:38:23Z（starts）｜ URL：<https://ghjxyc.github.io/Project-Everworld/> ｜ 模式：无头 Edge 1440×900 访问线上站点，证据 `docs/evidence/phase09-pages-live.json`、`phase09-pages-live.{title,gate,salt-dust,observatory}.png`、`phase09-pages-live.log`。
- 结果：**passed=true，20/20 checks 全过**，consoleErrors 0、pageErrors 0、failedRequests 0：
  - HTTP 200；标题可交互；预开局画质选择 3 项；灰盒 `graybox.html` 返回 404（未发布）。
  - 8 个 GLB 全部 HTTP 200（14 次 glb 请求，含刷新后重载），霜垣 GLB 来源为 `glb`（非 fallback），`saltSpires=72`、`windRocks=46`、`questObjects=38`。
  - 键盘可移动；天气确定性：day1 620 → `cold-wind`，day2 960 → `salt-dust` 且雾倍率更高。
  - 支线 A `saltArchiveStage=4`；支线 B `windVowStage=3`；三镜 `mirrorA=0, mirrorB=1, mirrorC=0, mirrorSolved=true, mirrorRewardClaimed=true`；星晷 `observatoryLit=true, rewardClaimed=true, stargazer-lens=1`。
  - 工作台 9 配方包含 `recipe-frost-salt-tonic` 与 `recipe-frost-salt-charm`；制作 1 次 tonic +1、frost-salt −1、starlight-grass −2。
  - `saveNow()` → 重新加载 → 继续：支线/谜题/星晷/lens 全部恢复；重载后存档 schema=6。
  - `teleportToFrostveil('gate-return')` 后 `liveResources=0`、根节点子对象 0。
  - 线上渲染：霜垣 111 calls / 228,914 tris / WebGL2（ANGLE RTX 5060 Laptop）。

### 4.3 本地最终测试（证据等级严格区分）

| 类别 | 结果 | 证据 |
| --- | --- | --- |
| 静态检查 | ESLint 0、tsc 0 | `npm run ci` |
| 单元测试 | Vitest **32 文件 / 323 项全过** | 本地输出；CI 复验 |
| 构建 | Vite build 成功，v1.2.0 | `npm run ci` |
| 无头功能 E2E（Phase09） | **30/30 PASS**，0 console/page error | `docs/evidence/phase09-e2e.json` |
| 有头自动体验（非真人） | **6/6 PASS** | `docs/evidence/phase09a-experience.json` |
| 历史回归 | Phase06 **173/173**；Phase07-D **9/9**；Phase08 **16/16**；GLB fallback passed | `phase09d-regression.log`、`phase07d-e2e.json`、`phase08-e2e.json`、`phase08c-fallback.json` |
| 有头自动性能（非真人、非低端） | 12 阶段全部通过 933 calls / 878,000 tris 预算；细节见 §4.4 | `phase09d-perf.json/.log` |
| KI-41 无头 4 轮 | 无单调增长；部分归因保留观察 | `phase09b-resources.json` |
| KI-44 有头 3 次冷启动 | 明确归因、保留观察 | `phase09b-boot.json` |
| GitHub Actions | PR/dev/main CI 与 Pages 全部 success（ID 见 §4.1） | GitHub REST 实测 |
| 线上探针 | **20/20 passed=true** | `phase09-pages-live.json` |
| 真人实际体验 | **未完成**（KI-42）；AI 截图审阅不替代 | `PHASE_09_A_REPORT.md` §6 人工检查清单 |
| 浏览器/设备兼容 | Edge 已验证；**Chrome、Firefox、Safari、移动端、真实低端设备未验证**（KI-43） | `PHASE_09_A_REPORT.md` §4–5 |

### 4.4 性能变化（自动采样摘要）

- 湿地探索（首次进入）：p50 8.3 / p95 12.6 / p99 16.7 / max 75.0 ms、>16.67 ms 13 帧、715 calls / 725,208 tris；预热后 p50 8.2 / p95 12.6 / p99 16.7 / max 20.9 ms、9 帧、660 calls / 713,090 tris（较 Phase 08 湿地战斗 594 calls / 704,686 tris 同量级；新增湿地首入 75 ms 单帧观察项）。
- 湿地战斗：p50 8.2 / p95 12.5 / p99 12.6 / max 425 ms、2 帧、579 calls / 704,626 tris。
- 霜垣盆地：high 237.3 fps / p50 4.2 / p95 4.4 / p99 5.7 / 0 帧超 16.67 / 128 calls / 231,776 tris；standard 233.8 / 4.2 / 6.5 / 8.2 / 1 / 94 / 220,979；low 238.9 / 4.2 / 4.3 / 6.0 / 0 / 43 / 152,334（软件档，非低端硬件）。
- 听风脊 cold-wind 235.8 / 4.2 / 4.3 / 5.7 / 1 / 103 / 231,492；盆地 salt-dust 234.2 / 4.2 / 4.6 / 8.3 / 0 / 155 / 240,256；calm 231.2 / 4.2 / 5.0 / 8.4 / 0 / 138 / 237,352；旧观星台 238.0 / 4.2 / 6.4 / 7.8 / 0 / 110 / 228,902；盐封旧匣 238.2 / 4.2 / 5.1 / 6.9 / 0 / 140 / 232,856；星岚 232.0 / 4.2 / 4.6 / 7.1 / 1 / 183 / 283,638。
- 画质切换 sync 3.5/3.2/7.0/3.1 ms、0 帧 >100 ms；区域加载霜垣首入 428.7 ms、重入 70.7/62.1 ms；GLB 缓存 8 项/2,296,572 B、hits 10/misses 8/evictions 0。
- 首屏：相对 Phase 08 firstFrame +193.3 ms（+6.1%），已归因为冷启动 renderer-init；首次渲染段持平；详见 `PHASE_09_B_REPORT.md`。GPU 帧时间/显存 `null`。

## 5. 真人体验反馈

- **没有真实真人反馈可用**；本阶段所有“观察”来自有头/无头自动截图与 AI 看图，属于自动审阅，不是人工验收。
- 自动审阅已解决：旧观星台山体遮挡（修复前后对照 `phase08c-frostveil-observatory.png` → `phase09a-headed-frostveil-observatory.png`）、刻石锚点遮挡（`phase09a-headed-frostveil-puzzle-clue.png`）、湿地 HUD 区域名（`phase09a-headed-wetland-explore.png`）。
- 保留待真人确认：相机避障是否自然、遮挡淡出是否突兀、盐晶是否过曝、盐镜反光是否过强、LOD 是否突然跳变、HUD 是否遮挡、新区域引导是否足够、cold-wind 局部偏亮/雾较浓、toast 叠放、渡口锚点贴近立柱、真实探索节奏。检查清单见 `PHASE_09_A_REPORT.md` §6。

## 6. 发现的问题与未完成事项

1. **KI-41 保留观察**：tick 189 起一次性 +14 geometry / +1 texture Renderer 台阶未逐一命名；已证明非场景新增、非 scope 泄漏、非黄昏驱动、跨轮无累积；不宣称彻底关闭。
2. **KI-44 保留观察**：首次渲染 ~1.95 s（shader 编译/GPU 上传）成本仍在；无低风险不牺牲画面的降法。
3. **KI-42 未关闭**：无真人完整步行穿越三域。
4. **KI-43 未关闭**：无 Chrome/Firefox/Safari/移动端/真实低端设备验证；Low 档是软件限制档。
5. **新观察项**：湿地首次进入 75 ms 单帧卡顿（预热后 max 20.9 ms）；星岚 1 帧 58.5 ms、听风脊 1 帧 45.8 ms；湿地高画质 660–715 calls / 71–73 万 tris 为三域最重。
6. 无阻断性缺陷，故按约定发布 v1.2.0；以上限制在 README/CHANGELOG/KNOWN_ISSUES/TEST_REPORT/PROJECT_STATUS/TASK_BOARD 中同步记录。

## 7. Phase 10 推荐路线（仅建议，待用户批准；未提前开发）

**建议主题：体验闭环与既有三域深化（v1.3.0），不扩建第四张地图，不新增敌人/NPC 种类。**

理由：三片区域已达到“可玩 + 内容密度提升”的早期开放世界形态，但真正影响玩家留存与可信度的是未关闭的体验验证缺口、湿地首入卡顿/高画质重负载、以及世界生命感。建议工作包：

- **P10-A 真人 + 多浏览器 + 真实低端验证（最高优先）**：按 `PHASE_09_A_REPORT.md` §6 清单完成三域步行试玩并逐项记录；安装/调用 Chrome 与 Firefox 跑同一 E2E + 截图；找一台真实低端设备/核显或中低端手机跑 Low/Standard，产出真实 FPS/p50/p95/p99/超 16.67 ms 与加载时间，替换目前的软件模拟结论；仍无设备则维持“未验证”，不编造。
- **P10-B 体验打磨**：修复湿地首入 75 ms 单帧（预热湿地关键 GLB/材质或首入分帧编译，保持资源释放与 fallback）；优化 toast 叠放；复核 cold-wind 亮度/雾与盐晶/盐镜过曝；增加区域引导（路标/任务追踪强化，不新增复杂地图 UI）；把 `phase08-visual` 快照版本解耦为独立测试常量，便于后续追踪。
- **P10-C 世界生命感（小步、有界）**：在现有三域与既有 NPC/敌人清单内增加环境生态与日常层次（如盐原野生动物痕迹/风蚀声景、湿地晨昏生态变化、星岚驿 NPC 作息与摊位的轻量扩展）；不新增种类以外的系统，不碰联机/复杂经济/建造；所有新增必须走 `ResourceScope`/缓存上限并纳入预算门禁。
- **P10-D 技术债推进**：为 KI-41 加渲染器侧上传追踪钩子，逐一命名剩余 +14 对象；KI-44 研究首屏 title 前可安全的微优化（例如渲染器初始化延迟分解、仅标题阶段阴影/Bloom 预热策略），以“不牺牲画面/资源/fallback”为前提，无收益则保持基线。
- **不推荐现在做**：第四区域/大幅扩建、大型战斗重构、NPC/敌人种类扩充、联机与复杂建造经济——这些均超出当前批准边界，且应在 KI-42/KI-43 关闭后再评估投入。

请用户批准 Phase 10 方向或调整优先级（特别是是否能提供真实低端设备/Chrome/Firefox 环境与真人试玩时间）；未获批准前不启动 Phase 10 开发。