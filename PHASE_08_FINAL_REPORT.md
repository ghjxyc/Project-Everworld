# Phase 08 最终报告：霜垣盐原垂直切片与体验稳定化（v1.1.0）

- 发布时间：2026-12-30（Asia/Shanghai）
- 发布仓库：<https://github.com/ghjxyc/Project-Everworld>
- 在线游玩：<https://ghjxyc.github.io/Project-Everworld/>
- 最终版本：`1.1.0` ｜ 快照版本：`phase08-visual` ｜ 存档：`SAVE_VERSION = 6`（v6 内 additive `frostveil`，保留 v1–v6 迁移）
- 发布提交：`phase/08-a-resource-lifecycle` `3eebbc6` → develop `14bfa2c` → main `14bfa2c` → tag `v1.1.0`

## 1. 三个实质变化

### 第一：稳定性提升
- 新增 `ResourceScope`（独占资源、父子级联、共享租约引用计数、幂等释放）与 `PinnedLruCache`（pin 保护 + LRU 淘汰）；霜垣盐原按需流式加载，退出即释放独占资源，异步加载用 `loadToken` 防止晚到资源挂回已卸载区域。
- 300.99 s、3 个区域往返周期长跑（`docs/evidence/phase08a-longrun.json`）：Heap 32.524→35.068 MB（三轮 +2.544 MB；第 2/3 轮 +0.227 / −0.116）；Renderer geometries 429→446（+17：+9 / +0 / +8；Phase 07 为 +104）、textures 72→74（+2：+1 / 0 / +1；Phase 07 为 +121）、programs 98→128（首次 shader 变体上载后平台）；Detached 16→16、监听 71→71；霜垣作用域每轮 `liveResources=0`；`consoleErrors/pageErrors=[]`。
- 不宣称零泄漏：第 3 轮残余 +8 geometries / +1 texture 未完全对象级归因，保留为 **KI-41**。

### 第二：体验提升
- 画质三档（high / standard / low）真正影响渲染成本：pixelRatio 1 / 0.85 / 0.7、far 460 / 400 / 320、阴影 pass high/standard 开、low 关（`shadowMap.enabled` 保持 true，low 用 `autoUpdate=false` + `sun.shadow.intensity=0` 避免 shader 重编译）、shadowExtent 44 / 38 / 30、Bloom 开/开/关、雾 0.0058 / 0.00609 / 0.006496、`vegetationScale` 1 / 0.85 / 0.65 实际缩减湿地芦苇 680 / 578 / 442、莎草 3600 / 3060 / 2340、草地 14500 / 12325 / 9425 实例，`lodBias` 1 / 1.15 / 1.35 缩放芦苇阴影 LOD 显示距离 26 / 22.61 / 19.26 m。
- 开局前标题页画质选择 + 暂停菜单修改；偏好存于独立键 `everworld.settings.quality.v1`，不写入/破坏存档，刷新恢复。
- 运行时切换（有头 1080p 自动，4 次 low/high/standard/high）：同步耗时 5.7 / 4.0 / 6.9 / 3.9 ms；切换后 1.1 s 内 rAF 最大帧间隔 16.7 / 16.8 / 12.4 / 16.7 ms；>100 ms 帧 0（Phase 07 low 档曾出现 2 帧约 1000 ms 停顿）。
- 第三人称相机：26 步 swept-sphere 探测（半径 0.28 m、0.2 m 边距）、遮挡时快速收缩 24/s、恢复 4.5/s、玩家材质初始化透明并在遮挡时平滑淡出（opacity 0.62→最低 0.38），不改软锁定/E 交互。自动接口与状态验证通过；真人观感验收未完成（KI-42）。

### 第三：世界扩展
- 第三片正式可玩区域 **霜垣盐原 Frostveil Saltlands** 进入游戏，与星岚驿同一连续世界：星岚北门 (0,-60) → 盐镜盆地 (0,-108，刻痕石环 11,-112 / 霜盐晶 14,-100) → 听风脊 (26,-144，听风石 / 霜盐晶 32,-137) → 旧观星台 (-10,-174，星晷交互 -10,-168.6)。
- 闭环：辨认北门/盐镜刻痕/听风石三处线索 → 旧观星台校准 → 星环点亮 → 获得唯一护符 `stargazer-lens`（防御 +3、体力上限 +14）；重复交互幂等，背包满时提示且腾空后可重领。
- 新物品：`frost-salt`（霜垣盐晶，材料，堆叠 20，新 `crystal` 图标）；两处采集点沿用现有采集/背包/存档系统。
- 原创资产：`frostveil-salt-spire.glb`（128 tris / 16,576 B，72 实例）与 `frostveil-observatory-arch.glb`（1,148 tris / 133,904 B，2 材质，单实例），均由 `tools/assetgen/build-frostveil.mjs` 程序化生成、author-owned；失败自动切换程序化 fallback；登记 `ASSET_SOURCES.md` 与 `asset-manifest.generated.json`（共 8 个 GLB）。
- HUD 区域标题动态切换「霜垣盐原 / FROSTVEIL SALTLANDS」并按线索进度显示下一步指引；小地图扩展至半径 226、中心 z=-28 并绘制新路径/地标。
- 未超范围：未做完整大型盐原地图、未新增敌人/NPC 种类、未做复杂天气/经济/联机/建造、未重构世界地图架构。

## 2. 本地验证汇总（真实执行）

| 检查 | 结果 | 证据 |
| --- | --- | --- |
| ESLint / tsc | 通过 | `npm run ci` |
| Vitest | **31 文件 / 307 项通过** | `npm test` |
| Vite build | 成功（v1.1.0；main 414.07 kB / gz 140.78，three-vendor 632.92 / 156.63，gltf-loader 44.90 / 13.16，CSS 36.68 / 8.87） | `npm run build` |
| Phase 08 E2E | **16/16**，console/page 0 | `docs/evidence/phase08-e2e.json` |
| GLB fallback E2E | 通过（2 GLB 阻断后 procedural） | `docs/evidence/phase08c-fallback.json` |
| Phase 07-D E2E | **9/9** | `docs/evidence/phase08d-legacy-phase07d-e2e.json` |
| Phase 06 基线回归 | **173/173** | `docs/evidence/phase08d-legacy-phase06-regression.json` |
| 300 s 长跑 | 301.99 s，三轮完成 | `docs/evidence/phase08a-longrun.json` |
| 有头 1080p 性能 | 全部场景预算内（见 §3） | `docs/evidence/phase08d-perf.json` |

## 3. 性能数据（有头 Edge 1920×1080 DPR1，自动采样，6–7 s/阶段）

预算：Draw Calls ≤ 933、三角面 ≤ 878,000（10% 余量目标 ≤790,200）。

| 场景 | FPS | p50 | p95 | p99 | >16.67 ms | Draw Calls | 三角面 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 霜垣盆地 high | 237.2 | 4.2 | 6.2 | 7.1 | 0 | 87 | 230,094 |
| 霜垣盆地 standard | 239.2 | 4.2 | 4.3 | 4.8 | 0 | 87 | 221,949 |
| 霜垣盆地 low（软件限制档） | 239.3 | 4.2 | 4.3 | 4.7 | 0 | 44 | 153,456 |
| 旧观星台 high | 237.2 | 4.2 | 4.3 | 4.9 | 1 | 68 | 226,450 |
| 听风脊 high | 239.5 | 4.2 | 4.3 | 5.4 | 0 | 76 | 228,842 |
| 原湿地战斗 high（回归） | 75.4 | 4.2 | 12.5 | 20.7 | 8 | 594 | 704,686 |

- 首屏：`apiReady 1252 ms`、`titleReady 1263 ms`、`firstFrame 3186.4 ms`（Phase 07 2867.7 ms，慢约 10.5%，观察项 KI-44）；`wallTimeToPlaying 6809 ms` 含脚本等待。
- 新区域各视角远低于预算；原湿地战斗三角面较 Phase 07 的 689,602 增加约 2.2%，仍在预算内。
- **GPU 帧时间/显存 `null`**（不可得）；测试机为开发 PC 高刷新率环境，FPS 不代表普通/低端设备；low 档为软件限制模拟，**不是真实低端硬件验证**。

## 4. 发布与线上验证（已确认）

| 项目 | 结果 |
| --- | --- |
| 功能分支推送 | `phase/08-a-resource-lifecycle` @ `3eebbc6`（未强推、未删历史分支） |
| develop 合并 | `14bfa2c` |
| develop CI | **CI #61 success**（run 52646929756） |
| main | `9074c8d` → `14bfa2c`（fast-forward） |
| tag | `v1.1.0` |
| main CI | **CI #62 success**（run 52647241808） |
| Deploy to GitHub Pages | **#17 success**（run 52647241865） |
| 线上探针 | **15/15 checks passed**，`consoleErrors=[]`、`failedRequests=[]`（`docs/evidence/phase08-pages-live.json`，4 张 `phase08-pages-live-*.png`） |
| 文档/证据提交 | `99ee913`（仅文档与线上证据）；**CI #63 success**（run 52647912040）、**Deploy Pages #18 success**（run 52647911927）；部署代码仍为 `14bfa2c` |

线上探针确认：部署版本 `phase08-visual`、存档 schema v6、标题页 3 档画质且选择独立持久化/不创建进度、键盘移动有效、8 个 GLB 全部 HTTP 200、霜垣由 GLB 加载（72 盐晶 / 46 风蚀岩）、三线索完成、观星台奖励领取且镜片唯一、low 档阴影 pass 关闭、`graybox.html` HTTP 404、无 console/页面错误/失败请求。

> 探针为无头 Edge 1440×900 自动测试，不是真人试玩。首次带 `HTTPS_PROXY` 运行时 Node `fetch` 未走代理导致 graybox 检查得到 status 0（连接失败）；去掉代理环境变量直连重跑得到真实 404 并全部通过。

## 5. 文档交付

- 新增：`PHASE_08_AUDIT.md`、`PHASE_08_A_REPORT.md`、`PHASE_08_B_REPORT.md`、`PHASE_08_C_REPORT.md`、`PHASE_08_D_REPORT.md`、`PHASE_08_FINAL_REPORT.md`、`FROSTVEIL_REGION_DESIGN.md`、`FROSTVEIL_ASSET_REPORT.md`、`scripts/pages-phase08-live-probe.mjs`。
- 更新：`README.md`、`CHANGELOG.md`、`GAME_DESIGN_DOCUMENT.md`（§21）、`ART_PIPELINE.md`（§15）、`docs/PERFORMANCE.md`（Phase 08 节）、`docs/SAVE_SYSTEM.md`（Phase 08 增量）、`KNOWN_ISSUES.md`（KI-27 更新、KI-41~44 新增）、`TEST_REPORT.md`（Phase 08 节）、`PROJECT_STATUS.md`、`TASK_BOARD.md`、`package.json`（`1.1.0` + 新脚本）、`package-lock.json`。

## 6. 未完成 / 未验证（不隐瞒）

1. **KI-41**：300 s 长跑第 3 轮残余 Renderer +8 geometries / +1 texture 未完全对象级归因；不宣称零泄漏。
2. **KI-42**：真人视觉/操作验收未完成——未真人步行北门→盆地→听风脊→观星台，未人眼检查相机穿墙/遮挡淡出、盐晶过曝、盐镜反光、LOD 跳变、新旧区域衔接、低画质观感；仅人工查看了 1 张旧版自动截图；人工检查清单见 `PHASE_08_D_REPORT.md` §5。
3. **KI-43**：Chrome/Firefox 本机未安装，未测试；Safari/移动端未测；真实低端硬件未验证。
4. **KI-44**：firstFrame 3186.4 ms 较 Phase 07 2867.7 ms 慢约 10.5%，未做分段归因。
5. Git 工作流说明：08-A/08-B/08-C 代码改动了同一批核心文件（`app.ts`、`terrain.ts`、`camera.ts`、`qualityProfiles.ts` 等），实际在 `phase/08-a-resource-lifecycle` 同一工作树完成后以单个代码提交 `3eebbc6` 落地，未伪造三个可独立编译的阶段提交/分支；各子阶段以独立报告与独立证据文件记录。未强推、未删除历史分支/标签，`main` 仅 fast-forward。

## 7. Phase 09 推荐路线（待用户批准，不擅自启动）

**建议主线：先把 v1.1.0 的“可验证性缺口”补齐，再扩建霜垣盐原内容密度。**

1. **P0 — 真人体验与兼容性补验（低成本、最高信息量）**：按 `PHASE_08_D_REPORT.md` §5 清单做一轮真人步行试玩（桌面 Edge + 条件允许的 Chrome/Firefox/一台真实低端设备），重点看相机遮挡淡出、盐晶/盐镜过曝、听风脊坡度手感与 LOD 跳变；用真实试玩结果决定 08-B/08-C 调参，而不是继续盲加内容。
2. **P0 — 资源残余归因（KI-41）**：场景遍历 UUID 差集 + `dispose` 埋点，定位第 3 轮 +8 geometry / +1 texture；同时给 `firstFrame`（KI-44）做分段对比（地形网格增量 vs 新资产）。
3. **P1 — 霜垣盐原“内容密度”第二轮（推荐扩建，但控制在垂直切片 1.5× 内）**：在现有四地点间增加 2–3 个短支线/环境叙事点与 1 个小型遗迹谜题（复用现有 E 交互与 `ResourceSlice`），增加 1–2 种风寒/盐尘环境事件（仅视觉/采集增益，不做复杂天气系统）；评估是否引入 1 种盐原专属敌人（复用现有 AI 框架）与 1 位驻留观星台的常驻 NPC（若增加，需先确认世界观设定）。
4. **P1 — 三区连通与探索体验**：在星岚北门增加可见路标/脚印引导与首次进入的小段环境叙事；评估把霜盐晶接入 1–2 个现有制作配方，形成“采集→制作→装备”的闭环；完善小地图标记与探索度统计。
5. **P2 — 资产与表现**：观星台内部可进入的残室/星图地砖、盐晶受光层次优化（避免过曝同时增强辨识度）、盐镜反射从透明薄面升级为受控局部反射（严格先测 draw call/overdraw 预算）；其余 NPC（云朔）GLB 化可作为独立小阶段。
6. **P2 — 系统长期项（仅评估，不在近期实施）**：NPC 生活模拟深化、生态事件轮换扩展、战斗系统扩展、联机/经济/建造等仍按既有锁定边界推迟；若要做完整大型盐原地图，需单独立项并重新评估世界地图架构与性能预算。

**不推荐的近期方向**：直接扩建完整大型盐原、增加大量敌人/NPC、开发复杂天气/经济/联机/建造系统——这些既超出本阶段批准范围，也会在没有真人反馈和残余归因之前放大性能与维护风险。