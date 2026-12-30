# Phase 11 启动审计与实施计划（v1.4.0）

- 审计时间：2026-12-30（Asia/Shanghai）
- 审计等级：**B 代码/仓库/文档审计确认**（GitHub API、本地 git、文档与源码核对）；不含 D/E 级运行时结论
- 目标版本：v1.4.0 ｜ 阶段：Phase 11 — 体验校准、兼容性扩展与留存闭环
- 分支：`feature/phase11-experience-and-retention`（从 `develop` 创建，未在 `main` 上开发）

## 1. 仓库与发布状态审计（启动时）

| 项 | 审计结果 |
| --- | --- |
| `main` | `f766a04`（Phase 10 文档回填提交；功能发布提交 `517e4fa`） |
| `develop` | `1b4589f`（Phase 10 最终文档/证据同步） |
| 正式 Tag | `v1.3.0` annotated，tag 对象 `73f38c48bc6e2d6e3ef6d21b9887f30df6fbc4e8` → commit `517e4fa981bc0c0e620dfc0a0a9013adb0ac0e0a`，指向正确 |
| 分支策略 | 从 `develop@1b4589f` 新建 `feature/phase11-experience-and-retention`；`main` 不做直接大规模开发 |
| GitHub Actions / Pages | 以 `gh api` 实际查询为准；Phase 10 发布记录为 CI success + Deploy Pages success，线上 `https://ghjxyc.github.io/Project-Everworld/` HTTP 200 |
| 基线文档 | `GAME_DESIGN_DOCUMENT.md` §1–§23（最高设计依据）、`CHANGELOG.md` `[1.3.0]`、`README.md`、`PHASE_10_FINAL_REPORT.md`、`PHASE_10_D_REPORT.md`、`PHASE_10_PERFORMANCE_REPORT.md`、`PHASE_10A_PLAYTEST_CHECKLIST.md`、`KNOWN_ISSUES.md`（KI-41/42/43/44/45/46）均在库 |
| 代码/测试基线 | TypeScript + Vite + Three.js r188 + WebGL2；`tests/` 34 文件 / 329 项（Phase 10 基线）；`SAVE_VERSION = 6`；8 个原创 GLB；快照版本 `phase08-visual`（历史回归耦合，保持不变） |
| 实际环境 | Windows 11 / PowerShell 7.6.4 / Node 22.23.2；唯一浏览器为 Microsoft Edge（`C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`）；Chrome/Firefox/Safari/移动端/真实低端设备不存在；硬件 i9-13900HX + RTX 5060 Laptop 8GB + 16GB RAM；GPU 帧时间/显存 API 不可得（保持 `null`） |

**与提示词描述的一致性**：仓库实际提交、Tag、文档、测试数量、存档版本与提示词基本一致；差异仅在测试数量（Phase 10 终值为 34 文件/329 项，而非提示词未给出的数字）与线上 CI 运行编号需以发布时 API 查询为准。

## 2. Phase 11 实施计划（11-A → 11-B → 11-C → 11-D）

| 子阶段 | 任务 | 依赖 | 主要风险 | 测试/验收 |
| --- | --- | --- | --- | --- |
| 11-A | 复核 `PHASE_10A_PLAYTEST_CHECKLIST.md` 并重建为 15–25 分钟三域试玩方案、反馈模板、三域自动化体验审查、问题登记（P0–P3、KI-42 `WAITING_FOR_USER_PLAYTEST`） | 基线文档 | 不可把自动化/截图冒充真人；不得代填主观反馈 | `PHASE_11A_PLAYTEST_PLAN.md`、`_FEEDBACK_TEMPLATE.md`、`_AUTOMATED_AUDIT.md`、`_ISSUE_REGISTER.md` |
| 11-B | 设备画像（WebGL2/GPU renderer/DPR/内存/视口/粗指针/减少动效）、High/Standard/Low 推荐且不覆盖手动偏好、跨浏览器真实测试或如实标记 `NOT_TESTED`、触屏 `NOT_VERIFIED`、提供可复现脚本 | 11-A | 本机只有 Edge；低画质≠低端硬件；不可编造 Firefox/Safari 结果 | 设备画像真实采样证据、`phase11-e2e.mjs` 设备/推荐检查、11-B 四份报告 |
| 11-C | 轻量新手引导（行为触发、可跳过/关闭、老档不重播、Enter/X 收起）、3 条跨区域委托（原子/幂等/防重复奖励）、24 条 6 类旅者见闻录（真实事件触发/锁定不剧透/唯一 ID）、存档 v6 增量兼容 | 11-A/B，保持 GDD 世界观 | 存档兼容、重复领奖、提示打扰、世界观越界 | `tests/phase11.test.ts`、`scripts/phase11-e2e.mjs`、`PHASE_11C_*` 五份文档 |
| 11-D | KI-46 根因取证/修复或如实保留；KI-44 首屏统一口径；KI-41 300 s 长跑观察；16 场景性能采样；全量回归；存档兼容；文档/版本/README/CHANGELOG/GDD 更新；CI→develop→main→Pages→线上探针→`v1.4.0` Tag；Phase 12 建议 | 11-A/B/C | 性能回归、CI 失败、跨环境不可验证项、禁止伪造结果 | `PHASE_11D_*` 四份报告、`PHASE_11_KI_STATUS.md`、`phase11-pages-live.json` |

## 3. 工作追踪（随进度更新）

- 11-A：已完成（文档 + 3 个缺陷修复 11A-01/02/03，KI-42 保持 `WAITING_FOR_USER_PLAYTEST`）。
- 11-B：已完成（Edge PASS（自动化）；Chrome/Firefox/Safari/移动端/真实低端设备 `NOT_TESTED`；触屏 `NOT_VERIFIED`）。
- 11-C：已完成（24 见闻录 / 3 委托 / 9 提示；SAVE_VERSION 保持 6；单测 28 条、E2E 28 项）。
- 11-D：KI-46 根因已定位并修复（敌方 LOD 隐藏点光导致活动 PointLight 数量变化触发 Three.js 全材质 shader 重编译；灯解耦为常驻零强度 + 标题空闲离屏预热）；已完成性能、长跑、全量回归、KI-44/41 复核与报告；已发布 v1.4.0（develop `3803ee5` / main `7c506f4` / tag `v1.4.0`，CI + Pages success，线上探针 18/18）。
- 风险登记：KI-42（用户本人）、KI-43（缺多浏览器/设备）、KI-46 残余首帧 137.3 ms 单帧（冷缓存，无 LongTask）、KI-41 残余 +58 geo/+2 tex/+4 programs 平台期、KI-44 首屏 titleReady 1428 ms / firstFrame 3382.6 ms（口径变化见 11D 报告）、GPU 指标恒为 `null`。
- 变更记录：以 `git log feature/phase11-experience-and-retention` 与 `CHANGELOG.md [1.4.0]` 为准。