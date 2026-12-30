# Project Everworld — Phase 12 启动审计（v1.5.0 开发基线）

- 审计时间：2026-12-30（Asia/Shanghai）
- 审计对象：GitHub 仓库 `https://github.com/ghjxyc/Project-Everworld`、本地 `E:\开放世界`
- 阶段目标：Phase 12 — 首小时体验定型、兼容性补测与体验优化（v1.5.0）
- 最高优先级：Phase 15 必须实现从开场到结局、可由真人完整通关的完整可玩版本；所有设计围绕 Phase 15 倒推。

## 1. 仓库与发布基线

| 项目 | 审计结果 |
| --- | --- |
| 当前正式版本 | v1.4.0（Phase 11） |
| `main` / `origin/main` | `205bb26c05c4e608e46e23795b271d8effbcfec9`（Phase 11 发布后文档与线上证据回填提交） |
| `develop` / `origin/develop` | `205bb26`（与 main 同步） |
| `v1.4.0` Tag | annotated tag 对象 `4b8f502fa278de77bab711e3fb9f85f4a3e775d2` → 功能发布提交 `7c506f4` |
| v1.4.0 发布 CI / Pages | CI `52701462855` success、Deploy Pages `52701462860` success；回填后 CI `52701893015` success、Pages `52701893104` success；develop 最终 CI `52702162733` success |
| 工作区 | 干净，无未提交改动 |
| 开发分支 | 从 `develop@205bb26` 新建 `feature/phase12-first-hour-experience` |
| 技术栈 | TypeScript、Vite 8、Three.js r188、WebGL2、Vitest 5、Playwright-core、GitHub Actions、GitHub Pages |
| 存档 | `SAVE_VERSION = 6`；快照 `version` 固定 `phase08-visual`（历史回归耦合，不改） |
| 资产 | 8 个原创 GLB；无贴图/音频外部资源 |
| 既有测试 | Phase 11 结束：35 测试文件 / 357 项；Phase 12 新增 `tests/phase12.test.ts` 后为 36 文件 / 366 项 |

## 2. 文档与 KI 审计

- 已读取 `GAME_DESIGN_DOCUMENT.md`（§24 Phase 11）、`PHASE_11D_FINAL_REPORT.md`、`PHASE_11_KI_STATUS.md`、`PHASE_11A_PLAYTEST_PLAN.md`、`PHASE_11A_FEEDBACK_TEMPLATE.md`、`PHASE_11B_*`、`PHASE_11C_*`、`CHANGELOG.md`、`README.md`、`KNOWN_ISSUES.md`、`TEST_REPORT.md`、`PROJECT_STATUS.md`、`TASK_BOARD.md`。
- Phase 11 试玩方案（15–25 分钟三域路线）和反馈模板（30 秒简版 + 完整版）仍然有效，本阶段直接复用，不重复制作。
- KI 承接状态：
  - **KI-41**：资源残余观察；300 s 长跑首两轮平台期、霜垣 scope 卸载 0，残余对象未逐一命名。
  - **KI-42**：真人试玩 `WAITING_FOR_USER_PLAYTEST`（只能用户本人；用户本轮未提供试玩反馈/截图）。
  - **KI-43**：Phase 11 仅 Windows Edge 自动化 PASS；Chrome/Firefox/Safari/移动端/真实低端设备 `NOT_TESTED`，触屏 `NOT_VERIFIED`。
  - **KI-44**：首屏 titleReady 1428 ms / firstFrame 3382.6 ms，与 Phase 10 脚本口径不同，尚未统一。
  - **KI-45**：已关闭。
  - **KI-46**：湿地首入卡顿根因已修（敌方灯 LOD 变化触发 shader 重编译 + 标题空闲预热），残余冷缓存单帧 137.3 ms 观察。

## 3. 现有实现盘点（12-C 侦察）

- 主线委托 `src/game/quests.ts`：三件主委托链 `ember → highland → night`；`getQuestTracker` 提供标题/步骤/状态/进度，但 HUD 不含世界目标位置、距离或下一步提示。
- HUD `src/game/ui.ts` + `index.html`：`#quest-tracker` 仅有标题、步骤、状态、进度；小地图目标 `resolveMinimapObjective` 只优先湿地日常，否则回退信标/星门，主委托无目标标记。
- 序章 `ui.ts`：`INTRO_LINES` 5 句自动推进（约 22.8 s），底部提示写“点击或按 Space 继续”，但 `app.ts` 的 `keydown` 在 `mode !== 'playing'` 时直接返回 —— **Space/Enter 实际无效，属于虚假提示**（12-C 修复）。
- 委托交互 `app.ts`：接取 Toast 仅“已接取…按 L 翻札记”，交付 Toast 仅奖励，没有“当前目标/下一步”闭环。
- 教程 `tutorial.ts`：9 条行为提示、Enter/X 收起、暂停总开关，Phase 11 已验收。
- 存档 v6：`journal` / `crossRegion` / `tutorial` 增量字段；本阶段计划不升 schema。
- 三区域：星岚驿、沉星渡湿地、霜垣盐原；本阶段不新增第四地图。

## 4. 环境与工具

- Windows 11、PowerShell 7.6.4、Node 22.23.2；GPU RTX 5060 Laptop 8GB / i9-13900HX / 16GB RAM（单台本机，不代表低端）。
- 初始仅安装 Edge 159.0.4402.78；12-B 期间通过 `playwright-core install firefox chromium` 下载了 Playwright Firefox 162.0.1 与 Chrome for Testing 161.0.8219.4 用于无头兼容补测（非真实低端/移动设备）。
- GPU 帧时间 / 显存 API 不可得，所有报告保持 `null`。

## 5. Phase 12 执行路线

1. **12-A**：复用 Phase 11 试玩方案；自动化首小时审查（真实浏览器）登记问题；KI-42 保持等待用户。
2. **12-B**：Edge / Chrome for Testing / Playwright Firefox 无头兼容补测；移动视口模拟（非真机）；审视画质档与手动偏好保护。
3. **12-C**：首小时流程梳理 + 实际修复：序章键盘推进、HUD 主委托最近目标距离与小地图目标、接取/交付闭环 Toast；不新增地图/经济/联机，不改存档 schema。
4. **12-D**：统一 KI-44 测量规范并重建基线；KI-46 残余复测；KI-41 长跑治理；全量回归；CI → develop → main → Pages → 线上探针 → `v1.5.0` Tag；更新 `PROJECT_PHASE15_ROADMAP.md` 与全部报告。
