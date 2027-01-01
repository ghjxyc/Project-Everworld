# Project Everworld — v2.0.0 正式版上线报告

- 日期：2027-01-01（Asia/Shanghai）
- 类型：**正式版上线发布**（version `1.10.0 → 2.0.0`，tag `v2.0.0`）
- 相对 v1.10.0：**无玩法 / 剧情 / 数值 / 存档改动**（`SAVE_VERSION = 6` 不变）；改动集中在合规与许可文件、玩家向文档、反馈入口、发布页元信息、版本文案统一与测试/线上探针。
- 线上地址：<https://ghjxyc.github.io/Project-Everworld/> ｜ 仓库：<https://github.com/ghjxyc/Project-Everworld>

## 0. 一页结论

用户本人 2027-01-01 完成一次从标题页到正式结局《长夜有灯》的**真人完整通关**，反馈「我玩了一遍感觉已经很可以了」，未提出 A/B/C 类问题（`PHASE_14_FEEDBACK_LOG.md` PF14-001、`docs/evidence/v2.0-playtest-user.md`）。据此 **Phase 15 门禁 #14 满足，KI-42 / KI-54 关闭**；用户同时拍板上线三项决策（见 §1）。上线前差距清单（见 `Project-Everworld_正式上线差距清单.md`）中的 P0/P1 项已全部落地或在发布说明中明确为已知限制。

## 1. 上线决策（用户 2027-01-01 拍板）

| 决策点 | 结论 | 落地方式 |
| --- | --- | --- |
| 上线定位 | **以现有内容发正式版**（三区域 + 15 主线《长夜有灯》= 正式版 1.0 内容规模，不扩图） | 版本 `2.0.0`；`RELEASE_NOTES_v2.0.0.md`；`KNOWN_ISSUES.md` 记录内容上限；GDD/路线图注明 |
| 仓库与代码授权 | **代码 MIT、游戏内容保留所有权利** | `LICENSE`（MIT，明确不含内容）+ `CONTENT-LICENSE.md`（内容 © 2027 ghjxyc 保留）；`package.json` `"license": "MIT"` |
| 首发平台范围 | **先 PC 键鼠上线，移动端触屏后续更新** | `RELEASE_NOTES_v2.0.0.md` §2/§3/§5、README 玩家入口明示「仅 PC 键鼠、移动端未实现」；KI-43 保持开放并注明范围决策 |

## 2. 上线前差距清单完成情况

| 原清单项 | 状态 | 证据 / 位置 |
| --- | --- | --- |
| P0-1 真人完整通关（KI-42 / #14） | ✅ 完成 | 用户本人完整通关一次，反馈整体可以，无 A/B/C 类问题 → `PHASE_14_FEEDBACK_LOG.md` PF14-001、`docs/evidence/v2.0-playtest-user.md`；`KNOWN_ISSUES.md` KI-42 关闭；`PROJECT_PHASE15_ROADMAP.md` #14 → ✅ |
| P0-2 真人听感与手感复验（KI-54/55/56） | ✅ 完成（KI-56 仍观察） | KI-54 关闭（整体听感确认，不宣称逐条听校）；KI-55 转为已知产品特征并写入发布说明 §5；KI-56（Safari）仍并入 KI-43 观察 |
| P0-3 合规文件 | ✅ 完成 | `LICENSE`、`CONTENT-LICENSE.md`、`THIRD_PARTY_NOTICES.md`（Three.js MIT 全文 + Kokoro-82M / ACE-Step 1.5 来源与 AI 声明）、`PRIVACY.md`；`scripts/copy-release-docs.mjs` 在 `build` 后复制进 `dist/`；`scripts/pages-v200-live-probe.mjs` 校验线上可访问 |
| P0-4 上线定位与版本命名 | ✅ 完成 | 决策见 §1；版本 `2.0.0`；标题页页脚、结局字幕与制作名单改为正式版文案；`scripts/phase14-e2e.mjs` 断言同步 |
| P1-1 发布页 / 分享物料 | ✅ 完成 | `index.html` 补 `description` / `theme-color` / `author` / `og:*` / `twitter:*`；`public/og-cover.png`（987,193 B）；`RELEASE_NOTES_v2.0.0.md`（内容、操作、环境、已知限制、反馈、致谢） |
| P1-2 玩家反馈渠道 | ✅ 完成 | `.github/ISSUE_TEMPLATE/bug_report.yml` + `config.yml`；标题页页脚「问题反馈」链接 → GitHub Issues；`pages-v200` 探针校验链接与 footer 文案 |
| P1-3 存档风险提示 | ✅ 完成（提示级） | README、`RELEASE_NOTES_v2.0.0.md` §3、`PRIVACY.md` 均写明仅浏览器本地存储（IndexedDB `everworld-save` + localStorage 镜像 `everworld-save-slot-1`），清站点数据/换设备丢档；**存档导出/导入功能未做**（列为后续候选） |
| P1-4 开发期痕迹 | ✅ 完成 | 标题页页脚 `Phase 16 · …` → `v2.0.0 正式版 · 三幕主线《长夜有灯》`；结局屏 `v1.10.0 正式结局` → `v2.0.0 正式版结局` / `v2.0.0 正式版《长夜有灯》` |
| P1-5 最终版本全量验证 | ✅ 完成 | `npm run ci`（ESLint 0 / tsc 0 / Vitest 42 文件 446 项 / build）；专项 `phase14-e2e` 26/26、`phase16-e2e` 32/32、`music-e2e` 11/11；全量历史回归 17/17 套件（见下） |
| P1-6 稳定版浏览器与低端硬件冒烟 | ⚠️ 未完成（已记录） | 本版未测 Chrome / Firefox 稳定版、Safari 与真实低端硬件；已在 `RELEASE_NOTES_v2.0.0.md` §3/§5 与 `KNOWN_ISSUES.md` 如实写明（KI-43） |
| P2 项（移动端触屏、KI-52 语音缺口、配乐无缝、存档导出等） | 延后 | 按「先 PC 上线，移动端后续更新」决策列为后续候选；KI-52/55/53 等写入发布说明 §5 |

### 2.1 本地验证（2027-01-01，Windows 11 / PowerShell 7 / Node v22.23.2 / 无头 Edge）

- **`npm run ci`（exit 0）**：ESLint 0 error、`tsc --noEmit` 0 error、Vitest **42 文件 / 446 项全部通过**、Vite build 成功（`main-DgQjVL89.js` 586.33 kB / gzip 201.84；`three-vendor-Cl66O5D3.js` 632.93 kB / 156.63；`gltf-loader-DDq2jOy-.js` 44.90 kB / 13.16；`main-BzW-Rvtj.css` 58.10 kB / 13.17；`dist` 164 文件 / 17.26 MiB，含 `og-cover.png`、`LICENSE`、`CONTENT-LICENSE.md`、`THIRD_PARTY_NOTICES.md`、`PRIVACY.md`、`RELEASE_NOTES_v2.0.0.md`）；`copy-release-docs` 5 个文件全部复制。日志：`docs/evidence/v2.0-ci-local.log`（本地忽略文件，不入库）。
- **专项 E2E**（全部 exit 0）：`node scripts/phase14-e2e.mjs` **26/26**（含结局 `v2.0.0` 字幕/制作名单断言、结局后探索/刷新恢复）；`node scripts/phase16-e2e.mjs` **32/32**（含 640×400 / 800×500 标题页布局——新增页脚链接与文案未溢出、未遮挡、不重叠）；`node scripts/music-e2e.mjs` **11/11**。原始 JSON 由脚本写入 `docs/evidence/`（历史同名证据已还原，不改旧记录）。
- **全量历史回归**：`node scripts/v2.0-history-regression.mjs` → `docs/evidence/v2.0-history-regression.json`
    - **`17/17` 套件通过**（`docs/evidence/v2.0-history-regression.json`，`ranAt` 2027-01-01T10:53:21Z，套件合计 982 s / 约 16.4 分钟）：phase16-e2e 32/32、phase15-e2e 35/35、phase14-e2e 26/26、phase13-full-run 61/61、phase13-special-e2e 26/26、first-hour-audit-phase12 exit 0、browser-compat-phase12 exit 0、first-screen-phase12 exit 0、phase11-e2e exit 0、ki46-phase11d exit 0、phase10-e2e exit 0、browser-phase09-e2e exit 0、browser-phase08-e2e exit 0、browser-phase07a-e2e exit 0、browser-phase07b-e2e exit 0、browser-phase07d-e2e exit 0、browser-phase06-regression 173/173。
  - 说明：e2e 运行期间会重写 `docs/evidence/` 下 112 个历史证据文件，运行后已全部 `git checkout` 还原；本版新增证据使用 `v2.0-*` 独立命名，不覆盖旧记录。
- **未验证（如实记录）**：Chrome / Firefox 稳定版、Safari / iOS 实机、真实移动设备、真实低端硬件、触屏（未实现）；v2.0.0 未重建有头 FPS 基线（最近基线 v1.9.0）；`git push` 之后的 GitHub Actions / Pages / 线上探针见 §3。

## 3. 发布记录（发布后回填）

- **分支与提交**：`feature/v2.0.0-launch` @ `0bdaf47`（发布内容提交）→ `develop` 合并 `aa181c6` → `main` 合并 `25d6427`（annotated tag **`v2.0.0`** 指向 `25d6427`，已推送 origin）。
- **GitHub Actions（首轮）**：develop CI **53128708246** ✅ success（`aa181c6`）；main CI **53129453964** ✅ success、main Deploy to GitHub Pages **53129453966** ✅ success（`25d6427`）。
- **首次线上探针（`scripts/pages-v200-live-probe.mjs`）**：`passed=false`，失败 4 项——`releaseDocsServed`（`CONTENT-LICENSE.md` 中缺少探针断言的中文「保留所有权利」字样，文件本身 200/2,296 B）、`musicManifestSixTracks` / `musicMp3sOk` / `musicBudgetUnder32MB`（`audio/music/manifest.json` 经本机代理偶发返回 GitHub Pages 503 HTML；页面内标题曲/区域曲实际正常播放）。其余 17 项全部通过（含 `bundleHasV200`、`titleMetaAndFooter`、`voiceManifestKokoro131` 等）。
- **修复提交 `f52e5ff`**（`CONTENT-LICENSE.md` 版权行补充「保留所有权利（All rights reserved.）」；探针 `httpGet` 对 5xx 增加最多 3 次重试）：develop CI **53130917345** ✅ success、main CI **53130932708** ✅ success、main Deploy to GitHub Pages **53130932323** ✅ success。
- **修复后线上探针**：**`passed=true`，21/21 检查项全部通过**（`startedAt 2027-01-01T11:19:49Z`，目标 `https://ghjxyc.github.io/Project-Everworld/`）：HTTP 200、`graybox.html` 404 未发布、`bundleHasV200=true`、`titleMetaAndFooter=true`（meta description / og:image / 页脚 `v2.0.0 正式版 · 三幕主线《长夜有灯》`、无 `Phase 16`、问题反馈链接指向 GitHub Issues）、`releaseDocsServed=true`（`LICENSE` 1,658 B、`CONTENT-LICENSE.md` 2,296 B、`THIRD_PARTY_NOTICES.md` 4,900 B、`PRIVACY.md` 2,856 B、`RELEASE_NOTES_v2.0.0.md` 5,266 B、`og-cover.png` 987,193 B 全部 200 且内容匹配）、语音清单 131 条 `kokoro-82m-v1.1-zh` + 4 条抽样 MP3 200/ID3、配乐清单 6 首 `ace-step-1.5-turbo+ffmpeg` + 6 条 MP3 200/ID3/字节数与清单一致、标题曲 `playing`（level 1）、进入世界切 `xinglan`、岑岚对话语音播放且配乐压低、`X` 跳过不推进对白、关闭后配乐恢复、刷新后 `schema 6` + `xinglan` 恢复、`consoleErrors` / `pageErrors` / `failedRequests` 均为空。
- **线上证据**：`docs/evidence/v200-pages-live.json`、`docs/evidence/v200-pages-live-title.png`（1440×900 线上标题页截图，可见页脚 `v2.0.0 正式版 · 三幕主线《长夜有灯》　键鼠操作 · PC 浏览器 · 单人 · 问题反馈`）。
- **线上页面**：<https://ghjxyc.github.io/Project-Everworld/>（v2.0.0 正式版）；发布说明 <https://ghjxyc.github.io/Project-Everworld/RELEASE_NOTES_v2.0.0.md>；许可/第三方/隐私文档根路径同名 URL 可直接访问。
- **回滚点**：上一稳定 tag `v1.10.0`（main `9ee6ede` / 文档记录 `75ad37e`）；回滚只需将 main 还原到 `25d6427` 之前的 `75ad37e` 并重新部署（Pages 由 main push 自动触发）。
- **说明**：本次发布记录以 docs 提交合并 develop → main 收尾（沿用 v1.10.0 的做法：tag 指向发布合并提交，记录提交随后入库）；本轮合并触发的 CI / Deploy 与线上探针结果以交付消息为准。

## 4. 仍开放 / 观察项（不阻断正式版上线）

- **KI-43（开放）**：Safari / 真实移动 / 低端硬件 `NOT_TESTED`；移动端触屏未实现（按决策后续更新）。
- **KI-56（观察）**：Safari/iOS 自动播放被拦截后的 `blocked → retry()` 实机未测。
- **KI-52（开放）**：动态插值台词、多说话者台词、制作/交付/赠礼拼接对白、见闻录与结局旁白无语音（仅文字）。
- **KI-53（观察）**：`playerCombat.hitsLanded` 恒 0（仅 QA 指标，无调用方）。
- **KI-41 / 44 / 46 / 47 / 48 / 49（观察）**：资源非零残留（不宣称零泄漏）、首屏预热长帧（约 1 s P99）、湿地首入偶发慢帧、矮屏观感未真人目视、有头 FPS 基线停在 v1.9.0、历史回归脚本采样敏感。
- **存档导出/导入**：未实现；目前以文档提示替代（P1-3 提示级完成）。

## 5. 交付物清单

- 合规/许可：`LICENSE`、`CONTENT-LICENSE.md`、`THIRD_PARTY_NOTICES.md`、`PRIVACY.md`
- 玩家向：`RELEASE_NOTES_v2.0.0.md`、README 顶部玩家入口（立即游玩 / 操作 / 环境 / 存档 / 反馈 / 许可 / 隐私）
- 反馈：`.github/ISSUE_TEMPLATE/bug_report.yml`、`.github/ISSUE_TEMPLATE/config.yml`、标题页页脚「问题反馈」链接
- 发布页：`index.html`（meta / og / twitter / 页脚）、`public/og-cover.png`
- 构建与探针：`scripts/copy-release-docs.mjs`（并入 `npm run build`）、`scripts/pages-v200-live-probe.mjs`（`npm run pages:probe:v200`）、`scripts/v2.0-history-regression.mjs`
- 验收记录：`docs/evidence/v2.0-playtest-user.md`、`docs/evidence/v2.0-history-regression.json`、`docs/evidence/v2.0-pages-live.json` + 截图
- 文档同步：`CHANGELOG.md`（[2.0.0]）、`KNOWN_ISSUES.md`（v2.0.0 段，KI-42/54 关闭）、`PROJECT_PHASE15_ROADMAP.md`（#14 ✅、§2 无阻断项）、`PHASE_14_FEEDBACK_LOG.md`（PF14-001）、`PROJECT_STATUS.md`、`TEST_REPORT.md`、`GAME_DESIGN_DOCUMENT.md` 头部、`ASSET_MANIFEST.md` §5、`README.md`、`V2_0_0_RELEASE_REPORT.md`
