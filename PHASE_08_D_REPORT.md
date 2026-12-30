# Phase 08-D 报告：真人体验、回归、性能与发布验收

- 目标版本：v1.1.0
- 报告日期：2026-12-30
- 证据来源区分：**本地实际执行**（Node 22.23.2 / Edge Chromium 内核，Windows 11）；GitHub Actions / GitHub Pages 为线上结果（见 §6 与 `PHASE_08_FINAL_REPORT.md`）；**真人视觉试玩未完成**，见 §5。

## 1. 完整体验流程：已执行到哪一步

| 步骤 | 自动化状态 | 证据/说明 |
| --- | --- | --- |
| 启动游戏 → 标题界面 | 已完成（本地 + 线上探针） | Phase 08 E2E；标题页显示 3 档画质 |
| 选择画质 | 已完成 | 点击 standard 写入独立键并在刷新后恢复，不创建进度 |
| 开始游戏 | 已完成 | `#btn-start` → `#btn-intro-skip` → playing |
| 加载原有存档 | 已完成（单元 + 回归 + E2E） | Phase 06 回归 173/173 含 v1–v6 迁移/损坏存档/刷新恢复；Phase 08 E2E 保存→刷新→继续恢复霜垣状态 |
| 在星岚驿活动 | 自动化部分完成（键盘移动/旧回归） | 真人移动观感未完成 |
| 进入沉星渡湿地、战斗、返回星岚驿 | 自动化完成（旧回归 + 有头性能战斗） | 有头 1080p 湿地战斗 high 594 calls / 704,686 tris、p95 12.5 ms、p99 20.7 ms |
| 前往星岚北门 | 自动接口传送完成；**未真人步行** | `teleportToFrostveil('gate')` + `KeyE` 完成线索；未从星岚步行到北门验收 |
| 盐镜盆地探索 | 自动接口传送 + `KeyE` 线索 + 采集完成 | E2E 11、Phase 08 E2E；自动截图 1 张已人工看旧版 |
| 前往听风脊 | 自动接口传送 + 线索完成；**未真人步行/未人眼确认路线** | E2E；地形单测覆盖高度连续性/可行走 |
| 抵达旧观星台、完成目标、获奖励 | 自动接口传送 + 交互完成 | E2E：星环点亮、`stargazer-lens` 唯一、重复交互幂等 |
| 保存游戏、刷新/重新进入、验证恢复 | 已完成（E2E + 单元） | 线索、位置、星环、镜片全部恢复 |
| 返回旧区域、验证资源释放 | 已完成（E2E + 300 s 长跑） | `liveResources=0`、再次进入资源计数一致 |
| 真人键盘鼠标全流程 | **未完成** | 见 §5 人工检查清单 |

> 说明：自动化流程使用 `teleportToFrostveil` 调试接口定位到各地点，验证了系统链路与交互/存档/资源释放，**不等同于真人从星岚步行穿越新区域的体验验收**。`browser-phase08-e2e.mjs` 与 `perf-phase08d.mjs` 均在本地真实 Chromium 引擎运行，但属于自动脚本。

## 2. 自动化测试汇总（本地实际执行）

| 检查 | 结果 | 证据 |
| --- | --- | --- |
| ESLint | 通过（0 error） | `npm run ci` |
| TypeScript `tsc --noEmit` | 通过 | `npm run ci` |
| Vitest | **31 文件 / 307 项全部通过** | `npm test` |
| Vite build | 成功（v1.1.0；main 414.07 kB / gz 140.78，three-vendor 632.92 / 156.63，gltf-loader 44.90 / 13.16，CSS 36.68 / 8.87） | `npm run build` |
| Phase 08 E2E | **16/16 PASS**，console/page errors 0 | `docs/evidence/phase08-e2e.json` |
| Phase 08 GLB fallback E2E | 通过（2 GLB 阻断，procedural 源） | `docs/evidence/phase08c-fallback.json` |
| Phase 07-D E2E（回归） | **9/9 PASS** | `docs/evidence/phase08d-legacy-phase07d-e2e.json` |
| Phase 06 基线回归（v1–v6/旧玩法） | **173/173 PASS** | `docs/evidence/phase08d-legacy-phase06-regression.json` |
| 300 s 资源长跑 | 完成（301.99 s，三轮） | `docs/evidence/phase08a-longrun.json` |

- 说明：`tests/phase05b.test.ts` 的 manifest 文件清单断言随正式新增的 2 个 GLB 更新为 8 项（测试数仍 307，该测试此前在 manifest 合并后暴露并已修复）；Phase 06 回归脚本仅更新 `version` 与资源节点计数（10→12）两个合法期望，其余断言未放宽。

## 3. 有头 1080p 自动性能验收

证据 `docs/evidence/phase08d-perf.json`；Edge 有头 1920×1080 DPR1，`--use-angle=d3d11`，自动脚本 6–7 s/阶段。

| 指标 | high | standard | low（软件限制档） |
| --- | --- | --- | --- |
| 霜垣盆地 Draw Calls / 三角面 | 87 / 230,094 | 87 / 221,949 | 44 / 153,456 |
| 霜垣盆地 FPS / p50 / p95 / p99 (ms) | 237.2 / 4.2 / 6.2 / 7.1 | 239.2 / 4.2 / 4.3 / 4.8 | 239.3 / 4.2 / 4.3 / 4.7 |
| 霜垣盆地 >16.67 ms 帧数 | 0 | 0 | 0 |
| 旧观星台 high | 68 calls / 226,450 tris；p50 4.2 / p95 4.3 / p99 4.9；1 帧 >16.67 ms | — | — |
| 听风脊 high | 76 calls / 228,842 tris；p50 4.2 / p95 4.3 / p99 5.4；0 帧 >16.67 ms | — | — |
| 原湿地战斗 high | 594 calls / 704,686 tris；FPS 75.4；p50 4.2 / p95 12.5 / p99 20.7；8 帧 >16.67 ms | — | — |
| 实测植被实例（芦苇/莎草/草地） | 680 / 3600 / 14500 | 578 / 3060 / 12325 | 442 / 2340 / 9425 |
| 阴影 pass 生效 | true | true | false |

- 预算：Draw Calls ≤ 933、三角面 ≤ 878,000（10% 余量目标 ≤790,200）；全部场景通过。新区域未使原湿地战斗超出预算（较 Phase 07 689,602 增加约 2.2%，主要来自地形网格 176×356 m / 180×256 段）。
- 首屏：`apiReady 1252 ms`、`titleReady 1263 ms`、`firstFrame 3186.4 ms`（Phase 07 2867.7 ms，慢约 10.5%，观察项 KI-44）；`wallTimeToPlaying 6809 ms` 含测试脚本等待。
- 画质运行时切换（low/high/standard/high）：sync 5.7 / 4.0 / 6.9 / 3.9 ms；1.1 s 内 rAF 最大帧间隔 16.7 / 16.8 / 12.4 / 16.7 ms；>100 ms 帧 0（Phase 07 low 档曾出现 2 帧约 1000 ms 停顿）。
- **GPU 帧时间/显存不可得，报告中为 `null`**。当前测试机为开发 PC（高刷新率），FPS 数值不代表普通/低端设备；low 为软件限制模拟档，**不是真实低端硬件验证**。

## 4. 多浏览器与存档兼容

- **Microsoft Edge**：可用，全部自动化测试与有头性能采样使用 Edge（Playwright `chromium` + Edge 可执行文件）。
- **Google Chrome**：本机未安装（标准安装路径、App Paths、Playwright 缓存均未找到），**未测试**。
- **Firefox**：本机未安装（标准路径/App Paths 未找到），Playwright 缓存仅有 Chromium，**未测试**。
- Safari、移动端：未测试，列入 Phase 09 兼容性计划。
- 存档兼容：`SAVE_VERSION = 6` 未升版；`SaveFrostveil` additive（旧 v6 缺省自动补默认，`rewardClaimed` 隐含 `observatoryLit`）；v1–v6 迁移链保留并由 173 项 Phase 06 回归验证（含旧档、损坏存档、刷新恢复）；Phase 08 单元测试覆盖线索/奖励幂等/背包满重试/位置夹取；E2E 覆盖保存→刷新→继续恢复霜垣线索+位置+星环+镜片；设置数据独立于存档（`everworld.settings.quality.v1`）。

## 5. 真人视觉验收：已完成 / 未完成 / 人工检查清单

### 已完成
- 无头 Edge 功能 E2E（16/16）、fallback E2E、Phase 07-D E2E（9/9）、Phase 06 回归（173/173）。
- 有头 1080p 自动性能采样（7 张自动截图 + `phase08d-perf.json`）。
- 人工 `Read` 查看了 1 张自动截图旧版 `docs/evidence/phase08c-frostveil-basin.png`：盐壳/盐镜/冰蓝盐晶/风蚀岩/玩家/HUD 可见；当时 HUD 标题仍为星岚驿（之后已改动态标题并重跑 E2E，新截图未人工看）。
- 未进行任何真人键盘/鼠标试玩；不能把无头 E2E 或自动截图说成真人试玩。

### 未完成（KI-42）
- 真人键盘移动、鼠标转向、相机观察、地图切换、角色观察、战斗、交互与新区域全程步行。
- 相机是否穿墙/遮挡玩家、遮挡物淡出观感、战斗中目标可见性、NPC 聚集场景相机遮挡（仅状态/接口自动验证）。
- 盐晶材质是否过曝、盐镜反光是否影响观察、LOD 是否明显跳变、低画质画面观感、新旧区域衔接是否自然。
- 修改后的 4 张 `phase08c-frostveil-*.png` 与 7 张 `phase08d-perf-*.png` 尚未逐张人工审查。

### 建议人工检查步骤
1. 打开在线版本（或 `npm run build && npm run preview` → http://127.0.0.1:4173/），记录标题页三档画质按钮并分别以 High / Standard / Low 开局。
2. 星岚驿内用 WASD + 鼠标绕行，观察第三人称镜头贴近建筑/NPC/树木时是否穿墙、玩家是否平滑淡出、是否闪烁。
3. 从星岚驿北侧步行穿过星岚北门（x≈0, z 约 -56 向北），观察地形过渡、北门盐碑、HUD 区域标题是否切换为「霜垣盐原」。
4. 沿盐镜盆地主路径向北，观察盐镜反光与盐晶是否过曝、风蚀岩/盐晶 LOD 是否跳变；在刻痕石环按 E 辨认，在 (14,-100) 附近采集霜盐晶。
5. 向东北登听风脊，检查坡度/碰撞/是否卡住；在听风石按 E 辨认；观察远景与相机遮挡。
6. 前往旧观星台（-10,-174），在拱门南侧按 E 完成校准，确认星环点亮、获得观星残镜、重复交互不再发奖、背包满时提示且腾空后可重领。
7. 保存后刷新并继续，确认位置、线索、星环、镜片恢复；离开盐原返回星岚，确认旧区域正常、无明显持续掉帧。
8. 在暂停菜单依次切换高/标准/低，观察是否卡顿、阴影/植被/远景/分辨率差异是否明显；并测试旧存档继续。

## 6. 最终发布与线上验证（已确认）

| 项目 | 结果 |
| --- | --- |
| 功能分支 | `phase/08-a-resource-lifecycle` @ 提交 `3eebbc6`（已推送；未强推，未删历史分支） |
| 合并到 develop | merge commit `14bfa2c`（`Merge Phase 08: Frostveil Saltlands vertical slice and experience stabilization`） |
| develop CI | **CI #61 success**（run 52646929756） |
| main | fast-forward 到 `14bfa2c`（`main` 从 `9074c8d` → `14bfa2c`） |
| tag | `v1.1.0`（annotated，已推送） |
| main CI | **CI #62 success**（run 52647241808） |
| GitHub Pages | **Deploy to GitHub Pages #17 success**（run 52647241865） |
| 线上探针 | `node scripts/pages-phase08-live-probe.mjs`（https://ghjxyc.github.io/Project-Everworld/）：**15/15 checks passed**，`consoleErrors=[]`、`failedRequests=[]`；证据 `docs/evidence/phase08-pages-live.json` 与 4 张 `phase08-pages-live-*.png` |

线上探针逐项（全部 true）：`httpOk`、`noConsoleErrors`、`noFailedRequests`、`titleMode`、`deployedVersion`（`phase08-visual`）、`deployedSchema`（v6）、`pregameQualityPicker`（标题页 3 档；点击 standard 写入独立设置且不创建进度）、`playing`、`movedWithKeyboard`、`glbHttp200AllEight`（8 个 GLB 全部 HTTP 200）、`frostveilLoadedFromGlb`（GLB 源，72 盐晶/46 风蚀岩）、`cluesComplete`、`observatoryComplete`（奖励已领且镜片数量 1、重复交互幂等）、`qualityLowApplied`（low 阴影 pass 关闭）、`grayboxNotPublished`（`graybox.html` HTTP 404）。

> 说明：首次带 `HTTPS_PROXY` 环境变量运行 Node `fetch` 探测 `graybox.html` 时因 Node fetch 不走代理得到连接失败（status 0），不是线上 200；去掉代理环境变量直连重跑得到真实 404，探针通过。线上探针为无头 Edge 1440×900 自动测试，不是真人试玩。

### 文档提交
- 发布代码提交为 `14bfa2c`；D/FINAL 报告与线上探针证据随后作为文档提交 `99ee913` 推送到 main（只改文档/证据，不改运行时代码），其触发的 **CI #63 success**（run 52647912040）与 **Deploy Pages #18 success**（run 52647911927）均已确认。

**08-D 结论**：本地功能、回归、存档、性能预算与资源治理验收通过，v1.1.0 已发布至 GitHub Pages 且线上探针 15/15 通过；Chrome/Firefox 未安装未测试，真人视觉验收未完成（KI-42），残余资源增长未完全归因（KI-41）。