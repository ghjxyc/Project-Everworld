# Phase 15 回归测试报告（v1.8.0）

- 日期：2026-12-30（Asia/Shanghai，跨至 2026-12-31 凌晨）
- 环境：Windows 11 / PowerShell 7；Node（本机）；无头 Microsoft Edge（Playwright-core）；`vite preview` 127.0.0.1:4173；GitHub Actions / Pages 线上探针见 `PHASE_15_FINAL_REPORT.md` §A。
- 证据：`docs/evidence/phase15-e2e.json`（35 项）、`docs/evidence/phase15-history-regression.json`（15 套件）、`docs/evidence/phase15-history-regression.log`、`tests/phase15.test.ts`。
- **声明：以下全部为自动化测试（Vitest 单测 + 无头 Edge 脚本），不是真人试玩；不能替代 KI-42 真人完整通关与体感验收。**

---

## 1. 基础检查（`npm run ci`，最终代码 v1.8.0）

| 项 | 结果 |
| --- | --- |
| ESLint（`eslint .`） | 0 error / 0 warning |
| TypeScript（`tsc --noEmit`） | 0 error |
| Vitest | **40 文件 / 403 项全部通过**（含新增 `tests/phase15.test.ts` 14 项；原 389 项不变） |
| Vite build | 成功（仅 chunk 体积告警）：main 550.45 kB（gzip 190.14）、three-vendor 632.93 kB（gzip 156.63）、gltf-loader 44.90 kB（gzip 13.16）、CSS 52.57 kB（gzip 12.08） |

`tests/phase15.test.ts` 14 项：
- 对话数字键映射（Digit1–9/Numpad/越界/非数字）2 项 + 选项武装延迟 1 项；
- 采集移动武装 `updateGatherArming/shouldCancelGatherForMove` 3 项；
- 存档镜像 `saveStamp/pickNewerSave`（含 ISO 字符串、非法值、并列/缺副本）4 项；
- 教学提示优先级 2 项；
- 昼夜时钟 10–144 FPS 一致性 1 项 + 旧 0.05 s 钳制在 10 FPS 减半的文档化测试 1 项。

---

## 2. Phase 15 专项回归（`node scripts/phase15-e2e.mjs` → 35/35 PASS，consoleErrors=0）

对应真人反馈 A–G 的专项回归（无头 Edge，`docs/evidence/phase15-e2e.json`；截图 `docs/evidence/phase15-{title,hud}-{640x400,800x500,1024x768,1280x720,1920x1080}.png`）：

| 组 | 覆盖项 | 结果 |
| --- | --- | --- |
| 分辨率布局（E） | 640×400 / 800×500 / 1024×768 / 1280×720 / 1920×1080 的标题页与 HUD 各 1 项（无重叠、关键按钮 `elementFromPoint` 可点） | 10/10 PASS |
| 开局提示与导航（D） | D1 开局目标卡与任务追踪条一致（无旧 pips）；D2 出生点罗盘可见并带方向文字；D3 靠近岑岚 NPC 名牌可见 | 3/3 PASS |
| 采集交互（C） | C1 沉霜木提示为采集专项教学；C2 按住 W 按 E 进入采集通道；C3 单次 E 采集成功；C4 采摘后教学提示清除；C5 已采尽置灰再生提示替代旧 E 提示；C6 背包计数即时更新 | 6/6 PASS |
| 输入焦点与状态（A） | A1 对话选项序号徽章 1..n；A2 选项刚渲染时**真实鼠标**点击（`page.mouse.click`）被武装延迟忽略；A3 Digit1 选中并推进；A4 对话 Esc 关闭；A5 对话后 Esc 可暂停；A6 暂停→继续保持 playing（不被残留 `pauseQueued` 再次暂停）；A7 继续后焦点离开隐藏的暂停按钮；A8 继续后 WASD 立即可用；A9 继续后世界时钟推进 | 9/9 PASS |
| 存档与恢复（B） | B1 走动 1.2 s 后立即刷新→继续，行程不回退；B2 世界时钟不回退；B3 恢复后 `SAVE_VERSION` 仍为 6 | 3/3 PASS |
| 重开确认框（F） | F1 使用游戏内 `#confirm-dialog` 且原生 dialog 计数 0；F2 说明后果、默认聚焦 `btn-confirm-cancel`；F3 Esc 取消并保留存档（`#btn-continue` 可见、mode 仍 title）；F4 点确认进入序章并关闭面板 | 4/4 PASS |

---

## 3. 全量历史回归（`node scripts/phase15-history-regression.mjs`，最终一次运行 15/15 通过）

顺序执行 15 个既有历史脚本（脚本未删除、未放宽断言；`docs/evidence/phase15-history-regression.json` 记录每个套件的 exitCode、耗时与输出尾部）：

| # | 套件 | 耗时 | 结果 |
| --- | --- | ---: | --- |
| 1 | `scripts/phase14-e2e.mjs`（Phase 14 专项） | 43.3 s | ✅ 26/26 checks passed |
| 2 | `scripts/phase13-full-run.mjs`（Phase 13 开场→结局全流程） | 100.5 s | ✅ 61/61 passed |
| 3 | `scripts/phase13-special-e2e.mjs`（迁移/支线/精英/Boss/死亡/刷新） | 102.1 s | ✅ 26/26 passed |
| 4 | `scripts/first-hour-audit-phase12.mjs`（首小时流程 18 项） | 27.0 s | ✅ 通过（无 page/console error） |
| 5 | `scripts/browser-compat-phase12.mjs`（兼容性 20 项） | 24.9 s | ✅ 通过（无 console/page/failed request） |
| 6 | `scripts/first-screen-phase12.mjs`（3 次冷启动） | 44.5 s | ✅ 通过（titleInteractive 1.58–1.90 s，errors=0） |
| 7 | `scripts/phase11-e2e.mjs` | 35.6 s | ✅ 通过（无 page/console error） |
| 8 | `scripts/ki46-phase11d.mjs` | 50.9 s | ✅ 通过（3 次首入 max ≤ 20.8 ms，>50 ms 0 次，LongTask 0） |
| 9 | `scripts/phase10-e2e.mjs` | 29.3 s | ✅ 通过 |
| 10 | `scripts/browser-phase09-e2e.mjs` | 39.3 s | ✅ 通过 |
| 11 | `scripts/browser-phase08-e2e.mjs` | 25.5 s | ✅ exit 0 |
| 12 | `scripts/browser-phase07a-e2e.mjs` | 25.2 s | ✅ exit 0 |
| 13 | `scripts/browser-phase07b-e2e.mjs` | 19.0 s | ✅ exit 0（passedCount 14） |
| 14 | `scripts/browser-phase07d-e2e.mjs` | 15.8 s | ✅ exit 0 |
| 15 | `scripts/browser-phase06-regression.mjs`（Phase 03/06 回归） | 145.1 s | ✅ SMOKE PASSED — 173/173 checks passed |

合计耗时约 11 分钟；日志末行 `DONE 15/15 suites passed`。

### 3.1 迭代过程中出现过、已修复/已澄清的回归

如实记录（体现回归的真实作用，而非只贴最终通过）：

1. **`phase13-special` / `first-hour` / `phase13-full-run`（迭代早期）**：选项 260 ms 武装延迟最初对编程式 `.click()` 也生效，导致历史脚本在选项刚渲染时点击被吞（`phase13-full-run` 卡在 main-04 keeper 对话、`phase13-special` 3/4、`first-hour` 失败）。**处理**：武装延迟只拦截 `event.isTrusted === true` 的真实鼠标事件（编程式点击豁免），保留真人防误选能力；`phase15-e2e` A2 改为真实 `page.mouse.click` 验证；重跑后三个套件全部通过。
2. **`browser-phase06-regression` 150/159（迭代中期）**：初版“开局目标统一”覆盖范围过宽，使得旧信标流程的 HUD 目标（1/3、回星门、星门已苏醒、3/3 + 4 pips、暂停面板目标）全部被 tracker 文案替代；同时 `pagehide` 同步镜像落盘在“页面仍存活时外部注入原始旧档/损坏档”的场景会覆盖注入数据，使 v2 迁移/损坏档恢复 4 项失败并引发后续超时。**处理**：① 仅当“尚无信标进度（未点亮任何信标且未完成星门）”时才用 tracker 作为唯一开局目标，开始信标路线后恢复旧信标目标与 pips；② `saveSync` 增加外部写入保护（镜像内容非本会话上次写入/加载时放弃覆盖）。重跑 **173/173 PASSED**。
3. **`phase13-full-run` 的 “elite telegraphed a windup” 采样时序（4 次运行 2 次通过、2 次各差 1 项）**：失败分别出现在不同精英（一次 `elite-reed`、一次 `elite-grove`），`observed` 显示战斗在 2.0–2.3 s 内结束、样本 19–21 个、`sawWindup=false`。该检查依赖历史脚本 `phase13-common.mjs fightEnemy()` 对精英的 500 ms 预观察 + 约每 100 ms 一次的采样，去捕捉被玩家攻击（`debugAttack`）打断的短暂 `windup` 状态，属于采样窗口与时序敏感的固有波动（`phase13-special-e2e` 用 2000 ms 预观察验证同类精英 `elite-reed` 前摇为 26/26 通过）。本轮**未修改该历史脚本**；最终一次完整回归为 61/61 通过。残留说明写入 `KNOWN_ISSUES.md` 与本报告，不掩盖波动。

### 3.2 历史测试适配说明（未删除任何历史测试）

- `scripts/phase14-e2e.mjs` 第 173 行：结局版本字面量断言 `v1.7.0 → v1.8.0`（与 `app.ts` 结局副标题/制作名单升级同步），断言内容与覆盖不变。
- `scripts/phase14-perf.mjs`：v1.7.0 性能基线脚本，本轮未重跑、未修改（`docs/evidence/phase14-perf.json` 仍为 v1.7.0）。
- 新增 `scripts/pages-phase15-live-probe.mjs`（v1.8.0 线上探针）。`pages-phase14-live-probe.mjs` 保留为历史脚本。
- 其余 15 个历史回归脚本（含 `phase13-common.mjs`、`browser-phase06-regression.mjs`）未改动。

---

## 4. 真实浏览器检查（自动化，无头 Edge）

- 标题页 → 进入 → 对话 → 暂停 → 采集 → HUD → 多分辨率 → 存档恢复 → 重开确认 → 页面刷新：由 `phase15-e2e`（35 项）覆盖；结局：由 `phase13-full-run`（真实打到正式结局、结局后继续探索/刷新恢复/重复触门）与 `phase14-e2e`（结局演出/Continue/刷新）覆盖；线上部署版由 `pages-phase15-live-probe.mjs` 覆盖（见最终报告 §A）。
- 截图证据（自动化）：`docs/evidence/phase15-title-*.png`、`phase15-hud-*.png`（5 分辨率），以及历史回归脚本覆盖过的 `phase14-e2e-*` 等（历史证据文件已还原，不被本轮覆盖）。
- **与真人的区别**：上述均为无头浏览器脚本驱动（键盘/鼠标事件为自动化注入，布局为视口模拟），不包含真人手感、真实观感和真实设备差异。

---

## 5. 未覆盖 / 未验证（边界）

- 真人复验与真人完整通关（KI-42 `WAITING_FOR_USER_PLAYTEST`）。
- Safari、真实移动设备、真实低端设备、触屏（KI-43）。
- v1.8.0 有头性能采样（未重跑；沿用 v1.7.0 基线，KI-48）；120 s 长跑与 detached DOM 专项（未重跑）。
- 640×400 / 800×500 仅自动化布局校验与截图，未真人目视（KI-47）。
