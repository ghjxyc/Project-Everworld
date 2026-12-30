# Phase 11 最终报告（v1.4.0 — 体验校准、兼容性扩展与留存闭环）

- 完成日期：2026-12-30（Asia/Shanghai）
- 发布分支：`feature/phase11-experience-and-retention` → `develop` → `main`
- 目标与结果：**v1.4.0 已发布**（发布/线上证据见 §6，文档回填后以最终提交为准）
- 最高设计依据：`GAME_DESIGN_DOCUMENT.md`（§23 为 Phase 10 基线；§24 为本阶段增补）
- 一句话概括：在保持三片现有区域、世界观、存档 v6 与核心玩法不变的前提下，完成体验反馈机制、设备画像与画质推荐、轻量新手引导、跨区域委托、旅者见闻录；并**定位并修复 KI-46 湿地首入停顿根因**（敌方 LOD 点光导致 Three.js 全材质 shader 重编译）。

## 1. 阶段完成情况

### 已完成
- **11-A**：`PHASE_11A_PLAYTEST_PLAN.md`（15–25 分钟三域路线）、`PHASE_11A_FEEDBACK_TEMPLATE.md`（30 秒简版 + 完整版）、`PHASE_11A_AUTOMATED_AUDIT.md`、`PHASE_11A_ISSUE_REGISTER.md`；修复 11A-01/02/03；KI-42 明确 `WAITING_FOR_USER_PLAYTEST`。
- **11-B**：`deviceProfile.ts` 设备画像（WebGL2/GPU renderer/DPR/内存/视口/粗指针/减少动效；GPU 型号与显存不可得时标 `unavailable`）、标题/暂停画质建议行（不覆盖手动偏好，安全默认 high）、`PHASE_11B_BROWSER_COMPATIBILITY.md` / `_DEVICE_PROFILE.md` / `_QUALITY_RECOMMENDATION.md` / `_PERFORMANCE_REPORT.md`；Edge PASS（自动化），Chrome/Firefox/Safari/移动端/真实低端设备 `NOT_TESTED`，触屏 `NOT_VERIFIED`。
- **11-C**：`tutorial.ts`（9 条行为驱动提示，可跳过/关闭、老档不重播、Enter/X 收起、暂停菜单开关）、`crossRegion.ts`（3 条跨区域委托 `twin-winds` / `ferry-salt` / `north-road-ledger`，原子扣料发奖、幂等、满包拒绝）、`journal.ts`（24 条 / 6 类见闻录，唯一 ID、真实事件触发幂等、未解锁不剧透）、存档 v6 additive（`journal`/`crossRegion`/`tutorial`，`SAVE_VERSION` 保持 6）、`PHASE_11C_*` 五份文档；单测 28 项、Edge E2E 28 项。
- **11-D**：
  - KI-46 根因定位并修复（`enemySystem.ts` 常驻 `enemy-lights` 零强度灯 + `app.ts` 标题空闲离屏预热），修复前 158–3641.5 ms / LongTask / programs +25~30 → 修复后 137.3 / 20.8 / 16.8 ms、LongTask 0/0/0、programs 53→53；
  - 16 场景 1080p 性能采样、4 次画质切换、2 轮区域往返、300 s / 190 轮长跑、KI-44 同口径首屏、KI-41 复核；
  - 全量回归：CI（lint/tsc/Vitest 35 文件 357 项/build）、Phase 11 28/28、Phase 10 12/12、整合 7/7、Phase 09 30/30、Phase 08 16/16、fallback、Phase 07-D 9/9、Phase 06 173/173；
  - 报告：`PHASE_11D_PERFORMANCE_REPORT.md`、`PHASE_11D_REGRESSION_REPORT.md`、`PHASE_11D_SAVE_COMPATIBILITY_REPORT.md`、`PHASE_11D_FINAL_REPORT.md`、`PHASE_11_KI_STATUS.md`、`PHASE_11_AUDIT.md`；
  - 版本 `1.3.0 → 1.4.0`，`package.json` 新增 phase11 脚本别名，README/CHANGELOG/GDD/KNOWN_ISSUES/TEST_REPORT/PROJECT_STATUS/TASK_BOARD 更新；GitHub 合并、CI、Pages、线上探针与 `v1.4.0` Tag（§6）。

### 未完成 / 延期 / 不能完成
- **KI-42 真人完整试玩（`WAITING_FOR_USER_PLAYTEST`）**：只能由用户本人完成；助手不冒充、不代填主观体验。试玩入口见 §8。
- **KI-43 Chrome/Firefox/Safari/移动端/真实低端设备**：当前执行环境无这些浏览器与设备，状态 `NOT_TESTED`；已提供可复现脚本与手动冒烟清单。触屏控制 `NOT_VERIFIED`（未草率加入不可用虚拟摇杆）。
- **north-road-ledger 成功交付浏览器 E2E**：E2E 覆盖接取与条件不足拒绝交付；成功交付由单元测试覆盖（三条件分别通过/奖励/幂等），未在浏览器实解三镜谜题后点交付。
- **首屏代码级拆分**：评估后未做（收益不可测/可能把卡顿推到进入游戏后），保留 KI-44 观察。
- **KI-46 残余**：冷缓存首入单帧 137.3 ms（无 LongTask），未做真人步行复核。

## 2. 代码变更

### 新增（Phase 11 累计）
- `src/game/journal.ts`、`crossRegion.ts`、`tutorial.ts`、`deviceProfile.ts`。
- `tests/phase11.test.ts`（28 项）。
- `scripts/phase11-e2e.mjs`、`scripts/ki46-phase11d.mjs`、`scripts/perf-phase11d.mjs`、`scripts/soak-phase11d.mjs`、`scripts/pages-phase11-live-probe.mjs`。
- 文档 11-A/11-B/11-C 各报告、`PHASE_11_AUDIT.md`、`PHASE_11D_*`、`PHASE_11_KI_STATUS.md`；证据 `docs/evidence/phase11*`。

### 修改
- 11-C：`save.ts`、`state.ts`、`proficiency.ts`、`overlay.ts`、`ui.ts`、`app.ts`、`index.html`、`src/style.css`。
- 11-D：`src/game/enemySystem.ts`（哨兵/首领点光解耦至常驻 `enemy-lights`，`syncEnemyLight` 在 LOD 隐藏/死亡/重生时置强度 0，活动灯数恒定）、`src/game/app.ts`（标题页空闲离屏预热 `scheduleScenePrewarm`、`getScenePrewarmState`，移除调试临时 API）、`scripts/integration-phase10d.mjs`（Toast 上限断言 1→3，保留旧 Toast 清空断言）、`scripts/phase11-e2e.mjs`（移除未使用变量）、`scripts/ki46-phase11d.mjs`、`scripts/soak-phase11d.mjs`（ESLint 全局声明）、`package.json`（1.4.0 + 5 个 phase11 脚本别名）。

### 删除
- 临时调查脚本 `scripts/tmp-program-diff.mjs`、`tmp-assets.mjs`、`tmp-find.mjs`、`tmp-lights.mjs`（未提交、已删除）；无正式代码/资产/历史证据删除。

### 重要实现
- 见闻录记录由真实事件/既有事件账本推导，唯一 id 与幂等，不泄露未解锁文本；跨区委托不重复跑图（`twin-winds` 首次到访两域即可交付、`ferry-salt` 就近材料、`north-road-ledger` 可用观星台/三镜/旧匣任一完成方式），奖励克制（XP once 20 + 常规材料/药剂 + 见闻录羁绊记录）。
- 存档 `SAVE_VERSION=6` 不变，新增三 slice 有默认/清洗/旧档兼容；老档不重播教程。
- 设备推荐只给建议并保留手动画质偏好（`localStorage` 独立）；low 档影响植被/阴影/视距/Bloom/粒子，并非仅降分辨率。

## 3. 测试结果

| 项 | 结果 | 等级 |
| --- | --- | --- |
| ESLint / `tsc --noEmit` / `npm run build` | PASS（0 错误；89 modules；主包 483.73 kB / gzip 167.40 kB） | C |
| Vitest | **35 文件 / 357 项 PASS** | C |
| `phase11-e2e.mjs`（无头 Edge 1280×720） | **28/28 PASS**，无 console/page error | C/D |
| `phase10-e2e.mjs` | **12/12 PASS** | C/D |
| `integration-phase10d.mjs` | **7/7 PASS** | C/D |
| `browser-phase09-e2e.mjs` | **30/30 PASS** | C/D |
| `browser-phase08-e2e.mjs` / fallback / `browser-phase07d-e2e.mjs` | **16/16 / PASS / 9/9** | C/D |
| `browser-phase06-regression.mjs` | **173/173 PASS** | C/D |
| GitHub Actions CI（feature/develop/main） | develop `52701228367` success；main `52701462855` success | CI |
| GitHub Pages 部署 | Deploy Pages `52701462860` success（main `7c506f4`） | CI/线上 |
| 线上探针 `pages-phase11-live-probe.mjs` | **18/18 PASS**（`passed=true`，2026-12-30T07:17:14Z，生产 Pages） | D/线上 |
| 浏览器实测范围 | 仅 Edge；其他 `NOT_TESTED` | D |
| 真人试玩 | 未发生（`WAITING_FOR_USER_PLAYTEST`） | E（缺） |

## 4. 性能数据

- 设备：i9-13900HX + RTX 5060 Laptop 8GB + 16GB RAM；Edge 有头 1920×1080 DPR 1；本地 preview 生产构建；有头自动化（非真人/非低端）。
- 16 场景：平均 FPS 179–239，p95 ≤12.5 ms，p99 ≤16.6 ms（唯一 17.2 ms 为星岚 NPC 活跃），>50 ms 帧 0，最大单帧 25.1 ms；峰值 706 draw calls / 723,018 tris，峰值 Heap 约 62.65 MB（采样瞬时值）。
- 详见 `PHASE_11D_PERFORMANCE_REPORT.md`。
- 300 s 长跑：313.8 s / 190 轮 / 60,181 帧 / 191.8 FPS / p50 4.2 / p95 9.8 / p99 15.9 / max 404.2 ms / >16.67 472 帧 / >50 43 / >100 2；Heap 30.37→31.99 MB；Renderer geo 358→416 / tex 70→72 / programs 44→48（首两轮后平台期）；霜垣 scope 每轮卸载 0；无错误。
- 首屏：titleReady 1428 ms、firstFrame 3382.6 ms（首次 shader 编译 1991.7 ms）、wallToPlaying 7375 ms；区域冷加载 583.5 → 95.5 → 67.8 ms；画质切换同步 2.6–5.8 ms、切换后最大帧 7.5–9.4 ms、0 帧 >100 ms。
- KI-46：修复前首入 max 3641.5 / 158.3 / 166.6 ms，LongTask 2/1/1，programs +25~30；修复后 137.3 / 20.8 / 16.8 ms，LongTask 0/0/0，programs 53→53。
- GPU 帧时间/显存：**`null`（不可得）**。

## 5. 存档与兼容性
- 当前存档版本：**v6（不变）**；新增字段 `journal` / `crossRegion` / `tutorial`，全部有默认值/白名单清洗/旧档兼容。
- 旧存档：缺键可读、老档教程不重播、进度不丢、不清空不重置；v1–v5 迁移链保留。
- 损坏存档/字段：清洗后可用；单测 + 回归通过。
- 浏览器刷新恢复：Edge 自动化验证见闻录/委托/教程/画质恢复，两次刷新幂等。
- 详见 `PHASE_11D_SAVE_COMPATIBILITY_REPORT.md`、`PHASE_11C_SAVE_MIGRATION.md`。

## 6. GitHub 状态（发布记录）

### 6.1 开发分支与提交
- 开发分支：`feature/phase11-experience-and-retention`（从 `develop@1b4589f` 创建并推送）。
- 阶段提交：
  - `e1a3a59` docs(phase11-a): add playtest plan, feedback template, automated audit and issue register
  - `599678d` docs(phase11-b): add browser compatibility, device profile, quality recommendation and performance baseline
  - `01a74b1` feat(phase11-c): add lightweight tutorial, cross-region commissions, traveller journal and device quality recommendation
  - `56c0d70` feat(phase11-d): fix KI-46 wetland shader recompile, add perf/soak reports and prepare v1.4.0
- 功能分支 CI：`develop` 合并提交 `3803ee5` → CI run **52701228367 success**；`main` 合并提交 `7c506f4` → CI run **52701462855 success**，Deploy Pages run **52701462860 success**。

### 6.2 发布与 Tag
- `develop`：`3803ee5f5d26b0b4f1329e65bdf00c2bacb1702f`（merge: Phase 11 (v1.4.0) into develop）。
- `main`：`7c506f4800ddeb0331d300906be1d813ebba0c09`（merge: Phase 11 (v1.4.0) into main）。
- Tag：`v1.4.0`（annotated，tag 对象 `4b8f502fa278de77bab711e3fb9f85f4a3e775d2` → `7c506f4`）；已推送远端；未删除/改写任何已有 Tag。
- 文档回填提交：本报告更新与 `docs/evidence/phase11-pages-live.*` 随后提交到 `main`（纯文档/证据，不改代码），并将 `develop` 同步到 `main`。

### 6.3 线上验证（D 级自动化，2026-12-30T07:17:14.921Z）
- 目标：`https://ghjxyc.github.io/Project-Everworld/`；HTTP **200**；页面标题正常；`graybox.html` **404**（灰盒未发布）；8 个 GLB 请求全部 **200**；无 console/page error、无失败请求；无头 Edge 1440×900。
- 线上探针 `scripts/pages-phase11-live-probe.mjs`：**`passed=true` 18/18**；证据 `docs/evidence/phase11-pages-live.json` + 3 张 `phase11-pages-live-title.png` / `-journal.png` / `-commissions.png`。
- 线上验证内容：标题页画质三选项 + 推荐行可见（设备建议高画质，设备画像 `recommended=high`、webgl2=true、vram unavailable）；标题页场景预热 `state=done`（冷缓存 2741.7 ms）；开始游戏后教程 `move` 提示出现、Enter 收起；V 打开见闻录 24 张卡/6 分类/已解锁 1 条/锁定无剧透；传送到湿地后 `region-wetland` 解锁、驿使委托 3 张卡（1 张锁定）、接取 `twin-winds`；保存→刷新→继续后 `schemaVersion=6`、见闻录 `region-xinglan/region-wetland/landmark-ferry`、委托 `accepted=[twin-winds]`、教程 `seen=[move,interact]` 全部恢复；霜垣加载后 8 GLB 均 200。
- 线上环境为自动化浏览器验证，非真人试玩；KI-42/KI-43 状态不变。

## 7. 问题与风险
- 已解决：KI-46 根因修复、11A-01/02/03、11D-01；KI-45 保持关闭。
- 观察：KI-41（一次性预热台阶 +58 geo/+2 tex/+4 programs，未命名）、KI-44（首屏未优化）、11A-04/05/06/07/08、11D-02（长跑 2 帧 >100 ms）。
- 未解决/开放：KI-42（真人体验）、KI-43（多浏览器/低端/移动端/触屏）。
- 后续风险：新系统（见闻录/委托/教程）的“是否易懂、是否有趣、是否值得做”未获真人验证；离屏预热在冷启动标题页占用约 2.77 s 后台渲染，若未来低端设备主线程紧张可能需要按设备档关闭或延后；标题页/暂停页/见闻录未做多分辨率视觉回归。

## 8. 验证等级
- **A AI 报告声称**：本报告所有“已完成”均可追溯到下方等级证据。
- **B 代码与文档审计确认**：仓库/GDD/存档/实现审计、`PHASE_11_AUDIT.md`、代码审计。
- **C 自动化测试确认**：ESLint/tsc/build、Vitest 35/357、单测覆盖见闻录/委托/教程/设备/存档。
- **D 浏览器运行确认（Edge 自动化）**：`phase11-e2e` 28/28、`phase10-e2e` 12/12、整合 7/7、Phase 09 30/30、08 16/16、fallback、07-D 9/9、06 173/173、有头 1080p 性能 16 场景/长跑/KI-46 3 次 fresh context、线上探针（发布后回填）。
- **E 用户真人体验确认**：**无（KI-42 `WAITING_FOR_USER_PLAYTEST`）**。
- 明确未声称：Chrome/Firefox/Safari/移动端/真实低端设备通过；GPU 性能优秀；无泄漏；真人试玩通过；首屏已提速。

## 9. 下一阶段建议（Phase 12，需用户批准后另起大阶段）

### 推荐：Phase 12 — 首小时留存验证与体验定型（v1.5.0）
- **主要目标**：让当前“三域 + 引导/见闻录/委托”真正被真人玩懂、玩完首小时并留下明确反馈，再把资源投向被验证的短板；不扩新地图。
- **推荐理由**：Phase 11 已经补齐了“可解释、可联系、可记录”的系统骨架，但 KI-42 真人体验仍缺失、KI-43 多浏览器/低端仍未测试；在未被真人验证前继续加内容或加地图，容易把系统做成“有但没有意义”的清单。同时首屏/预热残余与 2 帧偶发长帧需在真实使用中观察。
- **建议拆分**：
  - **12-A 真人试玩闭环**：用户本人按 15–25 分钟路线游玩并反馈（30 秒简版即可）；助手据此修复 P0/P1/P2，整理 `PHASE_12A_FEEDBACK_REPORT.md`；若仍无真人反馈，保持开放不伪造。
  - **12-B 多浏览器与真实低端验证**：在可安装 Chrome/Firefox 的机器或真机上运行兼容/性能脚本，补全 `NOT_TESTED`；评估触屏基础适配是否达到 `PARTIAL_SUPPORT`。
  - **12-C 首小时内容打磨**：只针对真人反馈与已有系统做 2–4 项有分量的深化（如见闻录线索间接指引、委托后续反馈、区域间 NPC 互动/环境事件连续记忆），不堆数量、不新增第四地图。
  - **12-D 首屏与预热策略定型**：建立多设备口径一致的冷启动基线；评估标题空闲预热带开关/延后/设备分档，必要时做不牺牲首帧内容的代码级分包或 shader 延迟编译；再发布 v1.5.0。
- **主要风险**：12-A 依赖用户本人投入 15–25 分钟；12-B 依赖有对应浏览器/真机；若强行在低端设备自动预热可能增加负荷，需要按设备档评估。
- **需要用户决定**：① 是否本人完成一次试玩并反馈（KI-42）；② 是否可提供/允许安装 Chrome 或 Firefox、或提供真实低端/移动设备用于 12-B；③ 是否同意继续“暂不新增地图”，把 Phase 12 集中在验证与首小时打磨。
- **为什么不优先其他方向**：不优先第四地图（现有三域密度/留存尚未经真人验证，扩建会带来新的 GLB/性能/兼容成本并稀释内容）；不优先联机/复杂经济（单人优先，且引入账号/服务端与持续费用，超出当前边界）；不优先大规模重写（成熟系统稳定，Phase 11 刚完成增量集成，应先验证再迭代）。

### 给用户的一句话（可直接转交其他 AI 审查）
Project Everworld v1.4.0 在保持三域、存档 v6 与核心玩法不变的前提下完成了 11-A→11-D：新增设备画像/画质推荐、9 条行为教程、3 条跨区委托、24 条见闻录，修复 KI-46 湿地首入停顿（根因：敌方 LOD 点光导致 Three.js 全材质 shader 重编译，灯解耦 + 标题空闲预热后首入 max 137.3/20.8/16.8 ms、LongTask 0、programs 53→53），本地 CI/357 单测/各阶段 E2E 与线上探针见 §6；仍开放 KI-42 真人试玩（WAITING_FOR_USER_PLAYTEST）与 KI-43 Chrome/Firefox/Safari/移动端/真实低端（NOT_TESTED）。