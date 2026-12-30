# Project Everworld — Phase 10 最终报告
## 三域沉浸体验与世界生命感（Three Realms Immersion & World Liveliness）

- 目标版本：**v1.3.0**（前版 v1.2.0 / `3fd70fb` / tag `v1.2.0`）
- 完成日期：2026-12-30（Asia/Shanghai）
- 仓库：<https://github.com/ghjxyc/Project-Everworld> ｜ 线上：<https://ghjxyc.github.io/Project-Everworld/>
- 开发分支：`phase/10-a-validation`、`phase/10-b-polish`、`phase/10-c-liveliness`（已合并 `develop`）、`phase/10-d-release` → `develop` → `main`
- 证据等级声明：本报告所有结论明确标注来源。**无头/有头自动化与 AI 截图检查不等于真人试玩；Edge 159 + RTX 5060 Laptop 的结果不代表 Chrome/Firefox/Safari/移动端/真实低端设备；GPU 帧时间与显存为 `null`。**

## 1. 执行摘要与完成度

Phase 10 按 10-A → 10-B → 10-C → 10-D 顺序完成并发布 v1.3.0：建立三域体验路线与自动化走查、修复夜间休息交互竞争（KI-45）与手动存档 Toast 被挤压（10-D 新发现）、统一 Toast 调度、调优三域天气视觉、深化星岚 NPC 日常/湿地生态/霜垣风与盐尘、完成 318.52 s 资源长跑与 KI-41 归因、重建首屏基线与 15 阶段 1080p 性能，最终通过本地 CI、全量历史回归、GitHub Actions、Pages 与线上探针。存档保持 v6 未升版、未新增字段；未新增第四地图、未新增 GLB/贴图/音频资产、未开发经济/建造/联机。

| 交付标准项 | 状态 | 证据等级 / 说明 |
| --- | --- | --- |
| 三域项目状态重新审计 | ✅ 已完成 | 本地 git/代码/文档 + GitHub API CI 审计 |
| 三域体验路线建立 | ✅ 已完成 | `PHASE_10A_REPORT.md` §2、`scripts/experience-phase10a.mjs` |
| 自动化体验验证（能自动化的部分） | ✅ 已完成（10-A 18/19；KI-45 已修） | 有头 Edge 1600×900 自动走查；**非真人** |
| 真人体验清单交付 | ✅ 已交付 | `PHASE_10A_PLAYTEST_CHECKLIST.md`（15–25 分钟） |
| 真人完整体验（KI-42） | ❌ **未完成，保持开放** | 需项目所有者本人；见 `PHASE_10_PLAYTEST_STATUS.md` |
| 浏览器兼容性检查 | ⚠️ 部分完成 / 其余未验证 | 仅 Edge 159 + RTX 5060 Laptop 实测 + 静态扫描；KI-43 开放 |
| 湿地首次进入卡顿调查与处理 | ⚠️ 已调查，未定位根因 | 10-B 3 次 8.3/424.6/216.8 ms；预热无收益已回退；10-D 脚本 max 45.9 ms 未复现；KI-46 开放 |
| Toast 系统体验打磨 | ✅ 已完成并验证 | 无头 E2E 12/12、整合 7/7、手动存档抢占修复 |
| 三域天气与光照视觉打磨 | ⚠️ 数值/材质调整 + 自动化与 AI 目检完成；真人观感未验收 | 10-B 实机截图；KI-42 开放 |
| 交互锚点与区域引导优化 | ✅ 已完成（KI-45 修复；渡口/引导复核） | 无头 E2E + 10-B 截图；未把开放世界线性化 |
| 星岚 NPC 日常行为深化 | ✅ 已完成（自动验证） | 10-C 有头自动观察 10/10；真人观感待 KI-42 |
| 湿地生态活动深化 | ✅ 已完成（自动验证） | 芦苇风摆/夜间萤火/涟漪/音频偏置；low 分档 |
| 霜垣风与盐尘深化 | ✅ 已完成（自动验证） | 确定性风向/阵风、粒子分档、音频偏置 |
| 世界时间/天气/NPC/存档一致 | ✅ 已完成并验证 | 整合 7/7、E2E 12/12、30/30、Phase 06 173/173 |
| KI-41 充分调查并记录残余 | ✅ 已归因，剩余对象命名观察 | 318.52 s/112 检查点；场景静止差集 0；霜垣 scope 卸载 0；不宣称零泄漏 |
| KI-44 重新测量与安全优化 | ✅ 已重测；未改代码（保留原方案） | 最终构建 title 1749.9 / firstFrame 4246.2 ms；观察项 |
| 三域资源释放与长期运行测试 | ✅ 已完成 | 318.52 s/112 检查点、`passed=true` |
| high / standard / low 三档画质正常 | ✅ 已验证 | 10-D 性能 15 阶段 + 整合 7/7 状态一致 |
| 存档兼容性验证（v1–v6、幂等） | ✅ 已验证 | `tests/save.test.ts`、Phase 06 173/173、整合 7/7 |
| 全量本地测试 | ✅ 通过 | CI 0/0、Vitest 34/329、build、E2E 全部通过 |
| GitHub Actions / Pages / 线上探针 | ✅ 见 §5 | 发布后回填的实际记录 |
| 完整报告与文档提交 | ✅ 已完成 | 本报告及 6 份 10-D 交付物 + 10-A/B/C 报告 + 核心文档更新 |
| v1.3.0 正式发布 | ✅ 见 §5 | tag/commit/CI/Pages/探针回填 |
| Phase 11 推荐方案 | ✅ 见 §7 | 推荐 + 2 备选 + 理由 |

## 2. 开局审计（以实际仓库为准）

- 项目根 `E:\开放世界`，仓库 `ghjxyc/Project-Everworld`，线上 `https://ghjxyc.github.io/Project-Everworld/`。
- 审计时 `main` `3fd70fb`（v1.2.0 文档收尾）、`develop` 落后 2 个 docs 提交，已 fast-forward 对齐；`package.json` 1.2.0、`SAVE_VERSION=6`、8 个原创 GLB、三片区域、快照 `phase08-visual`。
- 历史 `v1.2.0` tag 指向 `feab6ec`；线上探针既有 20/20 证据保留在 `docs/evidence/phase09-pages-live.json`。
- 工作区开始干净；开发全程未强制覆盖 `main`、未删除历史、未改仓库可见性、未引入密钥/付费服务。
- 10-C 合并后发现远端 `develop@8fcfe36` CI lint 失败（3 个脚本），已修复（`b39a229`）并通过本地与远端 CI。

## 3. 各阶段结果

### 3.1 Phase 10-A：三域真人体验准备与兼容性验证（已完成，合并 develop `5dc9852`）

- 建立覆盖三域的完整体验路线脚本 `scripts/experience-phase10a.mjs`（有头 Edge 1600×900 high），**18/19**；唯一失败为真实体验问题 **KI-45**：第 1 日 01:08 星岚余烬休息点被夜间岑岚交互抢占，`restCount` 不增。
- 交付 24 张实机截图（`phase10a-*.png`）、`PHASE_10A_REPORT.md`、`PHASE_10A_PLAYTEST_CHECKLIST.md`、`PHASE_10A_SCREENSHOT_INDEX.md`、`PHASE_10A_COMPATIBILITY_REPORT.md`。
- 环境探测：仅 Edge 159 可用；Chrome/Firefox/Safari 未安装，无移动端/真实低端设备；WebGL2 ANGLE D3D11 可用，Pointer Lock/localStorage/IndexedDB/AudioContext 可用；GPU 指标 `null`。
- 明确边界：自动化走查不是真人试玩，KI-42/KI-43 保持开放。

### 3.2 Phase 10-B：三域沉浸体验打磨（已完成，合并 develop `8fcfe36`）

- **Toast 调度**（`ui.ts`）：可见上限 3、队列 12、1.6 s 同类去重、优先级 0–3、高优抢占最低优先级可见项、分级停留 2.3/3.2/3.9/4.7 s、区域切换与重置清理、recent 表上限 96；新增 `clearToasts()/getToastState()` 及调试接口。
- **KI-45 修复**：`findInteractionTarget()` 休息点距离权重 0.68、工作台 0.9；夜间休息点解析为 `rest` 并按 E 触发 `restCount` 0→1。
- **天气视觉**：`cold-wind` 雾 1.18→1.08、曝光 0.90、bloom 0.82；`salt-dust` 雾 1.42→1.24、曝光 0.87、bloom 0.74；下调晶盐/盐镜/观星镜/刻石高光；时段/确定性不变。
- **湿地首入卡顿（KI-46）**：3 次传送首次帧 8.3 / 424.6 / 216.8 ms（中位 216.8），慢帧 JS ≤20 ms，疑似 GPU/呈现侧；离屏预热试验无可靠收益且自身阻塞 0.8–1.9 s，已回退；未虚构修复。
- 交付 `PHASE_10B_REPORT.md`、`PHASE_10B_PERFORMANCE_COMPARISON.md`、`PHASE_10B_VISUAL_REVIEW.md`、截图与证据。

### 3.3 Phase 10-C：世界生命感深化（已完成，合并 develop `f9b9ec1`）

- **星岚 NPC**：工作/休息手势、接近 4.6 m 举手招呼 1.5 s（冷却 11 s、离开重置、可移动中）、静止时缓慢转向玩家、天气前倾 0.035 rad；星岚低频闲谈（首次约 34 s，之后约 78 s，4 条轮换，仅岑岚/闻砚相邻可听时普通 Toast）；`getLivelinessState()/getLivelinessDebug()`。
- **湿地生态**：芦苇顶点风摆（含 GLB 材质重挂、零新增 draw call）；单 Points 64 粒夜间萤火（Additive、无贴图）+ 4 个共享几何/材质涟漪；仅黄昏/夜间与玩家在湿地附近显示更新，离开零更新零显示；`high/standard/low` 64/42/29 萤火、4/3/2 涟漪；音频按湿地/夜间偏置。
- **霜垣风与盐尘**：确定性 `frostveilWindAt(time)` 风向摆动/阵风，盐尘/寒流按风向+x/z 漂移回绕；`setParticleScale()` 以 `setDrawRange` 降采样 150/90 → 98/59 → 68/41；风声底噪与听风脊距离偏置（0.4–1.0）。
- **一致性与资源**：复用统一 `worldTime`，无区域独立时钟；纯表现不写存档；未新增 GLB/贴图/音频；有头自动观察 10/10（`phase10c-liveliness.json` + 9 张 `phase10c-*.png`）；Vitest 34/329、无头 E2E 11/11（后扩为 12）。
- 交付 `PHASE_10C_REPORT.md`、`PHASE_10C_WORLD_LIVELINESS.md`、`PHASE_10C_ASSET_AND_PERFORMANCE.md`。

### 3.4 Phase 10-D：技术债治理、整合验收与发布（已完成）

- **KI-41（318.52 s / 112 检查点，无头 Edge 1280×720，`passed=true`）**：Heap 强制 GC 后 33.458→33.523 MB（+0.065）；Renderer g416/t72/p123→g432/t74/p127（+16 geo/+2 tex/+4 programs）约 30 s 到达平台期后 90 轮区域往返、17 轮战斗、UI/画质操作不再增长；场景索引静止差集 0，瞬态仅 1 个在飞敌方投射物（共享几何/贴图 + 新建并 dispose 的 SpriteMaterial）；霜垣 scope 固定 77 项，每轮卸载 `liveResources=0`，激活期 renderer 峰值 g485/t75 离开后回落；GLB 缓存 8 项/2,296,572 B/evict 0；事件监听器 71→71；DOM 总节点 839→975（懒创建 UI 稳定，非 detached）；无错误。KI-41 归因为一次性 GPU 预热，剩余 16 geo/2 tex 未逐一命名，保留对象命名观察，不宣称零泄漏。
- **KI-44**：最终构建 3 次冷启动中位 `titleShown 1749.9 ms / firstFrame 4246.2 ms`（第一组 1717.3/3992.2；Phase 09-B 1467.8/3379.7）；主包大小未变、renderer-init 未变慢，增量分散在 JS 创建阶段且有 session 抖动；未做代码级首屏优化（无可靠收益/可能损质量），保留 Phase 09 原方案，列为观察项。
- **手动存档 Toast 修复**：Phase 06 回归暴露 3 条 good Toast 占满时手动存档确认被排队约 4 s 不可见 → `toastPriority()` 对 `存档已写入|手动存档` 返回 3，可抢占；`phase10-e2e` 增至 12/12。
- **三域整合/存档**：`integration-phase10d.mjs` 7/7（连续切换、确定性天气、scope 卸载、Toast 清理、NPC 对话、三档玩法状态一致、v6 存/刷/继续、二次读档幂等、无错误）。
- **历史回归（最终构建）**：phase10 12/12、phase09 30/30（雾断言改同帧归一化倍率，覆盖保留且更严格）、phase08 16/16、GLB fallback 通过、phase07d 9/9、phase06 173/173（重生等待前加 2.3 s 避开长跑无头 rAF 轮询竞态，断言不变；63 个被重跑覆盖的历史证据已从 HEAD 还原）。
- **性能**：15 阶段 avg FPS ≥125、p95 全 <16.67 ms、p99 仅星岚 NPC 17.7 / 湿地首入 19.0 ms 略超、>16.67 ms 29/17,599 帧（0.16%）、无 >100 ms 帧、max 50.0 ms；峰值 706 calls / 723,018 tris / Heap 61.98 MB；新增 10-C 场景正常降载（湿地夜间 high 174.3 fps，low calls 669→579、tris 714,186→563,855）。详见 `PHASE_10_PERFORMANCE_REPORT.md`。
- 交付 `PHASE_10_D_REPORT.md`、`PHASE_10_PERFORMANCE_REPORT.md`、`PHASE_10_PLAYTEST_STATUS.md`、`PHASE_10_COMPATIBILITY_REPORT.md`、`PHASE_10_RELEASE_CHECKLIST.md`、本报告与 10-D 脚本/证据。

## 4. 已知风险、未完成与外部验收项

| 编号/项 | 状态 | 说明与下一步 |
| --- | --- | --- |
| KI-42 真人完整试玩 | **未完成（开放）** | 需项目所有者按 `PHASE_10A_PLAYTEST_CHECKLIST.md`（15–25 分钟）体验 v1.3.0 线上版并反馈镜头/手感/视觉/生命感/卡顿；自动化不能替代 |
| KI-43 浏览器/设备覆盖 | **未验证（开放）** | 仅 Windows + Edge 159 + RTX 5060 Laptop；Chrome/Firefox/Safari/移动端/真实低端核显未测；`low` 档不是低端硬件证明 |
| KI-46 湿地首入间歇停顿 | **开放（观察）** | 10-B 3 次中 2 次 216.8–424.6 ms 单帧，JS ≤20 ms；离屏预热无收益已回退；10-D 1080p 脚本 max 45.9 ms 未复现；需 GPU trace 与真人步行复核 |
| KI-41 剩余对象命名 | 已归因，观察 | 16 geo/2 tex 属一次性预热未逐一命名；不宣称零泄漏 |
| KI-44 首屏冷启动 | 观察 | 当前基线 title 1749.9 / firstFrame 4246.2 ms，较 Phase 09 慢且原因未完全隔离；未做牺牲质量/交互的优化 |
| GPU 帧时间/显存 | 不可得（`null`） | 浏览器无可靠接口；不估算 |
| low 档霜垣 calls 上升 | 设计结果 | 43→77 因 10-C 粒子 `setDrawRange` 替代整层隐藏；仍低于 high 128，tris/textures 降低 |
| 工具观察 | 已记录 | `resources-phase10d.mjs` DOM 字段为总节点数而非 detached；后续可改名并补 Heap Snapshot |

## 5. 发布记录（v1.3.0）

（以下为发布后回填的实际结果，与 `PHASE_10_RELEASE_CHECKLIST.md` 同步。）

- 在线游戏：<https://ghjxyc.github.io/Project-Everworld/>
- GitHub 仓库：<https://github.com/ghjxyc/Project-Everworld>
- v1.3.0 tag：**annotated tag `v1.3.0`**（tag 对象 `73f38c4`）→ **`517e4fa981bc0c0e620dfc0a0a9013adb0ac0e0a`**
- 最终发布 commit（`main`）：**`517e4fa`**（`merge: Phase 10 (v1.3.0) into main`；`phase/10-d-release` 功能提交 `de73c8d` + `b39a229` 等）
- 发布分支/合并：`phase/10-d-release`（`de73c8d`）→ `develop` **`f88e6ee`**（`--no-ff`）→ `main` **`517e4fa`**（`--no-ff`）；非强制推送，未删历史
- GitHub Actions CI：
  - `develop` push **run 52681032423** `CI`：**success**（2026-12-30 04:42:46Z → 04:43:45Z）
  - `main` push **run 52681072933** `CI`：**success**（2026-12-30 04:43:05Z → 04:43:50Z）
  - 注：`develop@8fcfe36`/`f9b9ec1` 的两次历史 failure 为 10-C 合并后的脚本 lint 问题，已由 `b39a229` 修复并在上述运行转绿。
- GitHub Pages 部署：**Deploy to GitHub Pages run 52681072896**（`main` `517e4fa`）：**success**（2026-12-30 04:43:05Z → 04:44:16Z）
- 线上探针（`node scripts/pages-phase10-live-probe.mjs`，无头 Edge 1440×900，URL `https://ghjxyc.github.io/Project-Everworld/`，startedAt `2026-12-30T04:44:56.485Z`）：**`passed=true`，23/23 检查全 true**，HTTP 200、无控制台/页面错误、无失败请求；标题 `phase08-visual`/schema v6、开局画质选择 3 项、Toast 调度、湿地夜间生态、霜垣风/盐尘在线状态、键盘移动、8 个 GLB 全 HTTP 200、霜垣 GLB 与 Phase 09 内容（双支线/三镜谜题/观星台领奖一次/配方列表与制作/存读恢复/霜垣 scope 卸载 `liveResources=0`）、graybox 未发布；证据 `docs/evidence/phase10-pages-live.json`、`phase10-pages-live.log`、4 张 `phase10-pages-live-{title,gate,salt-dust,observatory}.png`（未覆盖 Phase 09 线上证据）。
- 完整测试摘要：本地 CI（ESLint 0 / tsc 0 / Vitest 34 文件 329 项 / build）；phase10-e2e 12/12、integration 7/7、phase09 30/30、phase08 16/16、fallback 通过、phase07d 9/9、phase06 173/173；10-A 有头 18/19（KI-45 已修）、10-C 有头 10/10；资源长跑 318.52 s/112 检查点；冷启动 3 次中位 1749.9/4246.2 ms；性能 15 阶段。
- 未关闭问题清单：KI-42（真人）、KI-43（多浏览器/低端）、KI-46（湿地首入间歇停顿）；KI-41（对象命名观察）、KI-44（首屏观察）；GPU 指标 `null`。

## 6. 交付物索引

- 审计/10-A：`PHASE_10A_REPORT.md`、`PHASE_10A_PLAYTEST_CHECKLIST.md`、`PHASE_10A_SCREENSHOT_INDEX.md`、`PHASE_10A_COMPATIBILITY_REPORT.md`、`docs/evidence/phase10a-experience.json/.log`、`phase10a-*.png`（24 张）
- 10-B：`PHASE_10B_REPORT.md`、`PHASE_10B_PERFORMANCE_COMPARISON.md`、`PHASE_10B_VISUAL_REVIEW.md`、`docs/evidence/phase10b-*`
- 10-C：`PHASE_10C_REPORT.md`、`PHASE_10C_WORLD_LIVELINESS.md`、`PHASE_10C_ASSET_AND_PERFORMANCE.md`、`docs/evidence/phase10c-liveliness.json/.log`、`phase10c-*.png`（9 张）
- 10-D/最终：`PHASE_10_D_REPORT.md`、`PHASE_10_FINAL_REPORT.md`、`PHASE_10_PERFORMANCE_REPORT.md`、`PHASE_10_PLAYTEST_STATUS.md`、`PHASE_10_COMPATIBILITY_REPORT.md`、`PHASE_10_RELEASE_CHECKLIST.md`
- 证据：`docs/evidence/phase10d-resources.json/.log`、`phase10d-boot.json`、`phase10d-boot-run1.json`、`phase10d-integration.json/.log`、`phase10d-perf.json` + 16 张 `phase10d-perf-*.png`、`phase10d-reg-*.log`、`phase10-e2e.json`、`phase10-pages-live.json`（发布后）、`phase10-pages-live-*.png`
- 文档更新：`README.md`、`CHANGELOG.md`、`GAME_DESIGN_DOCUMENT.md`（§23）、`KNOWN_ISSUES.md`、`TEST_REPORT.md`、`docs/PERFORMANCE.md`（§0-H）、`public/assets/models/ASSET_SOURCES.md`、`ASSET_MANIFEST.md`、`TECHNICAL_ARCHITECTURE.md`（§14）
- 脚本：`scripts/phase10-e2e.mjs`、`experience-phase10a.mjs`、`perf-phase10b.mjs`、`visual-phase10.mjs`、`liveliness-phase10c.mjs`、`resources-phase10d.mjs`、`boot-phase10d.mjs`、`perf-phase10d.mjs`、`integration-phase10d.mjs`、`pages-phase10-live-probe.mjs`

## 7. Phase 11 推荐方案（待项目所有者确认）

### 7.1 推荐方案：Phase 11 — 体验校准、兼容性扩展与留存闭环（Experience Calibration, Compatibility & Retention）

- **目标版本**：v1.4.0（存档保持 v6；若新增持久化内容仅用增量字段，保留 v1–v6 迁移）
- **核心目标**：不扩地图、不加新系统大架构，把 v1.3.0 的三域从“自动化全绿”推进到“真人愿意停留、更多设备能稳定玩、每天有理由回来”的成品状态；集中关闭 KI-42/KI-43/KI-46 与首屏观察项，补上轻量引导与留存闭环。
- **推荐开发顺序与子阶段**：
  1. **11-A 真人试玩回收与体验校准**：基于 `PHASE_10A_PLAYTEST_CHECKLIST.md` 反馈逐项修复镜头/手感/交互提示/引导/视觉问题；更新真人验收记录；以真实反馈决定是否调整 NPC 招呼/闲谈频率、湿地萤火密度、cold-wind/salt-dust 参数；不改核心玩法与世界观。
  2. **11-B 跨浏览器与低端适配**：在条件允许时实机补测 Chrome/Firefox（及可获得的低端核显/移动端只读检查）；补 `prefers-reduced-motion`/画质自动建议（按实测帧时间推荐档位，不强制）；保持键鼠 PC 优先，不承诺移动端触控玩法；若仍无设备则如实保持 KI-43 开放并交付可复现测试脚本。
  3. **11-C 区域引导与留存闭环**（轻量、复用现有三域与系统）：星岚驿任务/札记入口更清晰（不线性化）；湿地/霜垣入口与关键地标的环境引导/地图标记补强；升级每日委托轮换与跨区域委托 1–2 条（复用现有委托/奖励幂等框架）；增加“旅者手记/见闻录”式轻量收集记录（已发现地标/环境叙事/生态观察，纯 UI/存档增量，不新增战斗系统）；NPC 问候/闲谈与天气/委托轻量联动，避免刷屏。
  4. **11-D 性能根因与发布**：用浏览器 GPU trace 或最小化渲染实验定位 KI-46 湿地首入 200–430 ms 停顿；对 KI-44 用同机连续 ≥5 次冷启动与构建对比隔离 Phase 10 增量；验证画质档与资源释放不回退；全量回归 + 性能 + 线上探针，发布 v1.4.0。
- **预期新增玩法/体验**：可理解的区域入口与任务指引、跨区域日常委托与见闻录收集、按设备推荐画质、更稳定的首入与跨浏览器表现；不新增地图/敌人种类/大型经济或联机。
- **技术风险**：中低——委托/见闻录触及存档需严格增量清洗与幂等；“自动画质推荐”可能误判，需可手动覆盖。
- **性能风险**：中低——新增 UI/委托不增加渲染负担；重点是 KI-46/KI-44 根因与资源释放回归。
- **存档风险**：低——仅 additive 字段（委托轮换/见闻录），v1–v6 迁移与损坏档回退全回归；主版本不升。
- **预计交付物**：Phase 11 审计报告、11-A~11-D 报告、真人体验回收记录/更新清单、跨浏览器矩阵与脚本、留存/引导设计文档、性能与资源对比、v1.4.0 发布记录与线上探针。
- **是否需要真人参与**：**需要**（11-A 必须由项目所有者完成清单体验并反馈；11-B 如可提供第二浏览器/低端设备将显著提升覆盖率）。
- **是否需要确认**：需要确认是否按本方案启动 Phase 11（方向与新增每日委托/见闻录范围）；确认后常规开发可继续自主执行。

### 7.2 备选方案 A：Phase 11 — 第四区域预研与垂直切片（“雾海/云上”新地图）

- **目标版本**：v1.4.0 或 v1.5.0。
- **优点**：内容新鲜感与传播点强，能显著扩展世界边界与探索时长；可复用 Phase 08/09 的流式区域、ResourceScope 与 GLB 管线。
- **缺点**：在 KI-42 真人体验未回收、KI-43 设备覆盖不足、KI-46 首入停顿根因未明的情况下先扩内容，会把性能与体验债带入更大场景；需要大量新地形/资产/任务/天气设计，违背“先让现有世界完整”的当前优先级；存档与平衡回归成本高。
- **适用条件**：真人试玩确认三域体验与性能满意、并明确希望优先扩世界时。

### 7.3 备选方案 B：Phase 11 — 战斗与成长 2.0（手感、敌人 AI 与构筑）

- **目标版本**：v1.4.0。
- **优点**：直接提升动作 RPG 核心循环与重复游玩动力；可围绕既有三域敌人变体/装备/熟练度深化，不扩地图。
- **缺点**：容易演变为底层战斗/数值重构，回归面覆盖全部 Phase 02–10 战斗与存档断言，风险高于引导/留存；与当前 KI-42/KI-43/KI-46 的成品化优先事项竞争资源；用户尚未反馈现有战斗手感不满。
- **适用条件**：真人试玩明确反馈战斗手感/成长曲线是主要短板时再启动。

### 7.4 结论：最推荐 7.1

**最推荐 Phase 11「体验校准、兼容性扩展与留存闭环」（v1.4.0）**。理由：Phase 10 已把可自动化的功能、资源与性能验证做到全绿，但当前最大的不确定性已从“代码有没有”转为“真人是否觉得好玩、其他设备是否稳、首次进入湿地是否卡、玩家为什么明天还回来”。先回收真人反馈、补跨浏览器/低端证据、治理 KI-46/KI-44，并用轻量引导与委托/见闻录闭环提升留存，风险最低、与现有三域架构最兼容、也最能巩固长期开发基础；第四区域与战斗 2.0 建议在 Phase 11 完成体验校准后作为 v1.5.0+ 方向再决策。