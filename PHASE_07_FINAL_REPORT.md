# PHASE 07 FINAL REPORT — 星岚生活圈扩展与第三片探索区预研（v1.0.0）

- 项目：Project Everworld
- 阶段：Phase 07（07-A / 07-B / 07-C / 07-D）
- 版本：`1.0.0`（`package.json` / `package-lock.json`）｜ 快照 `phase07-visual` ｜ `SAVE_VERSION = 6`（未升版）
- 日期：2026-12-30（Asia/Shanghai）
- 仓库：<https://github.com/ghjxyc/Project-Everworld> ｜ 线上：<https://ghjxyc.github.io/Project-Everworld/>
- 证据口径：下文逐项标注 **本地实测 / 静态检查 / 历史阶段证据 / 未验证**；GitHub Actions 与线上探针结果见 §6 发布记录（仅在实际确认后填写）。

---

## 1. 阶段总览

Phase 07 没有扩大正式地图面积或敌人种类，核心是把星岚驿做成有日常与关系的聚落，让沉星渡湿地有可重复探索的变化，并为第三片区域建立可靠预研基础，同时完成技术债与 v1.0.0 验收。

| 子阶段 | 交付 | 状态 | 证据 |
| --- | --- | --- | --- |
| 审计 | 仓库/系统/NPC/性能/存档/技术债基线审计 | 完成 | `PHASE_07_AUDIT.md`；提交 `c4dac4a` 分支链起点 |
| 07-A 星岚生活圈 | 闻砚原创 GLB + 四时段日程 + 支线「旧模的余温」+ 6 类赠礼 + 3 日委托轮换 + v6 additive 存档 | 完成（本地 21/21 E2E） | `PHASE_07_A_REPORT.md`、`docs/evidence/phase07a-e2e.json` 等；提交 `c4dac4a` → develop `d78ba58` |
| 07-B 湿地生态 | mire elite/alpha 视觉变体 + 队长轮廓 + 按日湿地事件轮换（still-mist / lantern-tide / reed-bloom）+ v6 additive 存档 | 完成（本地 14/14 E2E） | `PHASE_07_B_REPORT.md`、`docs/evidence/phase07b-e2e.json`；提交 `5cc1ff6` → develop `4014140` |
| 07-C 第三片区域 | 三候选概念对比（推荐 A 霜垣盐原，**候选未批准**）+ 隔离灰盒预研（不进入默认生产构建） | 完成（仅设计/预研；10/10 灰盒） | `PHASE_07_C_REGION_CONCEPT.md`、`PHASE_07_C_GRAYBOX_REPORT.md`、`docs/evidence/phase07c-graybox.{json,png}`；提交 `5850126` → develop `79dfffa` |
| 07-D 技术债与验收 | KI-40 肩位自适应、KI-38 复核、300.99 s 长跑 + CDP 快照、high/standard/low 软件画质档、发布卫生、完整回归、文档 | 完成（含明确已知限制） | `PHASE_07_D_REPORT.md`、`docs/evidence/phase07d-*` |
| 发布 | v1.0.0、tag、develop→main、CI、Deploy Pages、线上探针 | VERIFIED（CI #58/#59 success、Deploy Pages #15 success、线上探针 20/20） | `docs/evidence/phase07-pages-live.json` + 5 张截图；§6 |

---

## 2. v1.0.0 内容准确边界（发布说明口径）

### 2.1 已正式进入游戏的正式内容
- **正式可玩区域仍为两片**：星岚驿 Xinglan Crossing、沉星渡湿地 Sunken Star Crossing Wetland。地图结构与既有探索路线未改。
- **07-A**：第二位原创 GLB 常驻 NPC **闻砚**（`npc-artisan.glb`，3,044 tris / 10 材质 / 23 骨骼 / 6 clip：Idle,Walk,Talk,Turn,Rest,Work；529,204 B）；四时段独立日程（清晨西井台巡逻 → 白天工坊炉前 Work → 黄昏东廊收工具 → 夜晚东廊工坊间休息）；支线「旧模的余温」；轻量赠礼（6 种日常物品，每日 1 次、累计 6 点、原子扣物/拒绝）；闻砚每日委托 3 日轮换；`SaveGame.artisan` v6 additive；加载失败/缺 clip 回退程序化闻砚。
- **07-B**：mire-2/3 `elite`（1.14×、板岩蓝甲、紫 emissive、紫刃、3 紫晶棘冠）、mire-4 `alpha`（1.24×、锈红甲、橙 emissive、锈红刃、3 大棘冠）复用 `mire-marauder.glb`（2,320 tris / 23 骨骼 / 8 clip）与原 AI/判定/碰撞/奖励；mire-1 default；队长程序化视觉追加 3 晶冠 + 双肩甲；按 `(day-1)%3` 轮换的湿地事件 still-mist / lantern-tide / reed-bloom，每日一次原子领取，`SaveWetland.eventDay/eventClaims` additive，1 Sprite + 1 Octahedron 事件标记（无新增实时点光源）。
- **07-D（正式接入的运行时能力）**：KI-40 越肩肩位自适应 0.56–0.90 m（前方走廊目标触发，平滑阻尼，无目标回落）；运行时画质档接口 `setQualityProfile('high'|'standard'|'low')` 与 `DebugSnapshot.quality`（high 默认；分辨率比例/far/阴影/bloom/雾密度实际生效）；`DebugSnapshot.cameraOcclusion`；默认生产构建不包含 `graybox.html`。
- **既有 Phase 02–06 全部保留**：第三人称移动/相机/战斗/翻滚/体力/敌人 AI/受击/死亡复活、背包/采集/制作/装备/强化/熟练度/经验、NPC 日程/对话/任务、昼夜/信标/星门/环境叙事/日常委托/宝箱、双地图、GLB 管线/预取缓存/回退、v1–v6 存档迁移与损坏回退。

### 2.2 仅完成设计/候选概念的内容（未批准，未建正式内容）
- **第三片区域三候选**：A 霜垣盐原 Frostwall Salt Flats（推荐）、B 栖星梯田 Starfall Terraces、C 暮炉熔谷 Duskforge Caldera。均记录于 `PHASE_07_C_REGION_CONCEPT.md`，**不视为最终世界观批准**。

### 2.3 仅完成灰盒验证的内容（不随默认生产包发布）
- 07-C 隔离灰盒 `graybox.html` + `src/graybox/{terrain,main}.ts`：180×150 m / 90×75 段 / 13,500 tris / 4 区（风门 (0,66)、盐镜盆地 (-8,0)、风蚀脊 (38,-34)、东侧台地 (55,22)）/ 坡度与边界碰撞 / 第三人称占位相机 / 260 盐苇 + 120 岩石 + 27 拱构件的 InstancedMesh 占位；无存档读写（`localStorage=0/sessionStorage=0`）；仅在 `npm run dev` 的 `/graybox.html` 或显式 `EVERWORLD_BUILD_GRAYBOX=1` 时构建，**默认 `dist/graybox.html` 不存在**，线上探针要求返回 404。灰盒实测不代表正式地图性能承诺。

### 2.4 尚未正式开发的内容
- 第三片区域正式地形/美术资产/任务链/敌人生态/剧情/星门连接；`vegetationScale` / `lodBias` 尚未接入植被实例与 LOD 实际降级；low 档开局前设置 UI 与持久化；遮挡物透明化/SphereCast 选目标；真人通关与多浏览器/移动端/真实低端 GPU 验证。

---

## 3. 原创资产清单（正式 6 GLB；全部 author-owned，零第三方模型/贴图）

| 资产 | 文件路径 | 生成方式 / 工具 | 原创 | 面数 | 骨骼 | 动画 clip | 文件大小 | fallback |
| --- | --- | --- | --- | ---: | ---: | --- | ---: | --- |
| 玩家旅者 | `public/assets/models/traveler-rigged.glb` | `tools/assetgen/build-traveler.mjs` / 零依赖 Node 生成器 | 是 | 2,960 | 23 | 14：Idle,Walk,Run,Jump,Dodge,Attack1–3,Heavy,Hurt,Dead,Gather,Craft,Rest | 627,500 B | 程序化旅者 |
| 湿地芦苇 | `public/assets/models/wetland-reed-cluster.glb` | `tools/assetgen/build-assets.mjs` | 是 | 98 | 0 | —（顶点色） | 12,972 B | 程序化芦苇 |
| 湿地石灯 | `public/assets/models/wetland-stone-lantern.glb` | `tools/assetgen/build-assets.mjs` | 是 | 456 | 0 | —（3 材质） | 48,360 B | 程序化石灯 ×5 |
| NPC 岑岚 | `public/assets/models/npc-keeper.glb` | `tools/assetgen/build-keeper.mjs` | 是 | 2,788 | 23 | 5：Idle,Walk,Talk,Turn,Rest | 479,976 B | 程序化岑岚 |
| NPC 闻砚 | `public/assets/models/npc-artisan.glb` | `tools/assetgen/build-artisan.mjs` | 是 | 3,044 | 23 | 6：Idle,Walk,Talk,Turn,Rest,Work | 529,204 B | 程序化闻砚 |
| 湿地游荡者 | `public/assets/models/mire-marauder.glb` | `tools/assetgen/build-mire-marauder.mjs` | 是 | 2,320 | 23 | 8：Idle,Walk,Chase,Alert,Attack,Hit,Stagger,Death | 448,080 B | 程序化游荡者（elite/alpha 变体材质回退默认） |

- 许可：全部为项目原创（author-owned），由仓库内程序化生成器产出，无外部购买/下载模型与贴图；sha256、manifest 见 `public/assets/models/ASSET_SOURCES.md` 与 `asset-manifest.generated.json`。
- 预取缓存：单飞预取 6 项，2,146,092 B；容量 16 项 / 24 MiB；本地有头与长跑命中 6/6、evictions 0。淘汰只在单测覆盖（容量未触顶）。

---

## 4. 验收矩阵与证据（本地实际执行）

| 验收项 | 结果 | 证据 / 口径 |
| --- | --- | --- |
| ESLint | PASS 0 错误 0 警告 | 本地 `npm run lint`（最终代码含新增 07-D 与脚本修复） |
| TypeScript | PASS 0 错误 | 本地 `npx tsc --noEmit` / `npm run ci` |
| Vitest | **30 文件 / 296 项 PASS** | 本地；含 `phase07a` 8、`phase07b` 5、`phase07c` 4、`phase07d` 3 与历史 276 |
| Vite build | PASS（v1.0.0） | 本地；three-vendor 632.92 kB、主入口 389.80 kB（gz 132.47）、gltf-loader 44.90 kB（gz 13.16）、CSS 35.82 kB（gz 8.69）；`dist/graybox.html` 不存在 |
| 07-A E2E | **21/21 PASS** | 本地无头 Edge 1280×720 功能链路，`phase07a-e2e.json`（2 条主动 abort GLB 的预期 console error，无 pageErrors）；含 3 张截图 `phase07a-artisan-{work,talk,fallback}.png` |
| 07-B E2E | **14/14 PASS** | 本地无头，`phase07b-e2e.json`，consoleErrors 0 |
| 07-D E2E | **9/9 PASS** | 本地无头，`phase07d-e2e.json`，consoleErrors 0；KI-40 聚焦/回落、三档属性、QA 切换计时 |
| 灰盒脚本 | **10/10 PASS** | 本地有头 Edge 1920×1080 dev server，`phase07c-graybox.json`，6 calls / 20,508 tris / p50 4.2 / p95 4.3 / p99 4.4 ms / 0 帧 >16.67ms / 加载 674.1 ms / Heap 6.73 MB（07-C 首测，2026-12-30）；重跑后仍 10/10、无存档写入 |
| 基线全量回归 | **173/173 PASS** | 本地无头 `browser-phase06-regression.mjs`，版本断言适配 `phase07-visual`；跑后已还原历史 `phase06-reg-*` 证据 |
| 有头 1080p 性能 | `passed=true` | `phase07d-perf.json`；wetlandCombatHigh **616 / 689,602**（预算 933 / 878,000；10% 目标 ≤790,200 通过）；standard 652 / 696,692；low 545 / 635,049（含 2 帧 1000 ms 停顿，见 §5）；idleHigh 708 / 548,356；npcGatheringHigh 375 / 300,860；assetSwitch max 933.3 ms |
| 首屏 | 有头 1080p 实测 | apiReady 1267 ms、titleReady 1273 ms、bootProfile.titleShownMs 1220.7、firstFrameMs 2867.7、sceneLoadMs 2704.3、wallTimeToPlayingMs 5942；6 GLB 首帧后预取约 20–24 ms |
| 300 s 内存长跑 | 完成 300.99 s（不宣称零泄漏） | 无头 1280×720 + CDP，`phase07d-longrun.json`：GC 后 Snapshot self size 31.964→33.391 MB（+1.427）、节点 +17,542；Heap 前后半均值 24.253→33.820（+9.567）；Detached 16→16；listeners 69→69；Renderer geometries 435→539 / textures 73→194 / programs 89→92；GLB 缓存 6/6 不变；对象级归因**未验证** |
| GLB 加载 / fallback | 通过 | 07-A E2E（加载/缺 clip/abort 回退）、07-B E2E（mire 变体 clip 活跃）、单测；6 GLB 状态 loaded/glb |
| 存档兼容 | 通过 | `SAVE_VERSION=6`；`artisan` 与 `wetland.eventDay/eventClaims` additive；v1–v6 迁移、旧档缺字段默认、损坏存档回退、刷新恢复、重复赠礼/重复领奖防刷：单测 + 07-A/B E2E + 173 项基线 |
| 灰盒隔离 | 通过 | 默认构建无 `graybox.html`；`index.html` 不链接；灰盒 localStorage/sessionStorage 0；线上探针在部署后要求 404 |
| 人工视觉检查 | **未完成** | 截图已存（`phase07a-artisan-{work,talk,fallback}.png`、`phase07d-quality-{high,low}.png`、`phase07d-perf-*.png`、`phase07-pages-live-*.png` 部署后），未做正式逐项人工视觉签字 |
| 真人通关 | **未完成** | 无头/有头自动化均不等于真人试玩（KI-27） |
| GPU 帧时间 / 显存 | `null` | 本机未暴露 `EXT_disjoint_timer_query_webgl2` / 无可靠显存查询，不估算 |

---

## 5. 已知问题、技术债务与未验证项

1. **低档（软件模拟）运行中切换卡顿**：切换会触发 shader/render-target 重编译；settle 2.8 s 后 7 s 窗口内仍有 2 帧 1000 ms（189 帧，FPS 27，p50 4.2 / p95 4.3 ms）。low 仅软件限制档位，非真实低端硬件；推荐后续把画质选择放到开局前并持久化，同时真正接入 `vegetationScale/lodBias`。不宣称低档已验证稳定。
2. **KI-40 镜头仅部分解决**：完成肩位平滑扩宽与 E2E 可观测，但未做遮挡物淡化/局部透明、SphereCast 选目标、全部建筑机位与真人视觉验收。
3. **内存/渲染资源增长**：300.99 s 多区域漫游后强制 GC 仍有 Snapshot +1.427 MB 与 Renderer geometries +104 / textures +121；可能是跨区域一次性懒创建或场景切换未释放，**对象级归因未验证**，不宣称零泄漏；建议 Phase 08 多轮 300 s + 快照 diff/支配树。
4. **KI-38**：QA 角色皮肤程序化↔GLB 切换仍有 1 帧 ~933 ms（仅 QA 路径；正常玩家流程不触发）；句柄切换同步耗时 ≤0.2 ms。
5. **KI-27 编号重叠**：仓库历史同时用 KI-27 指「Heap 长跑锯齿」与「无真人完整试玩记录」；用户指令的「KI-27 内存」对应前者并已并入 KI-40 表述，本阶段未改历史编号。
6. **无真人通关、Firefox/Safari、移动端、真实低端 GPU/核显、多分辨率** 未验证；性能只代表本机有头 RTX 5060 Laptop / Edge 1080p，无头长跑不代表有头性能。
7. **第三片区域** 仍为候选概念 + 灰盒；正式世界观/主题/可玩地图建设等待用户批准。

---

## 6. 发布记录（v1.0.0）

- 发布前本地验证：本报告 §4 全部通过（2026-12-30）。
- 07-D 功能分支提交：`15acf00`（`phase/07-d-quality-release`，已推送 origin）。
- 合并 develop：`891c99b`（`Merge Phase 07-D: tech debt cleanup, regression and v1.0.0 candidate`），已推送 origin/develop。
- 合并 main：`90cc374`（`Release v1.0.0: Phase 07 Starfall settlement expansion & third region pre-production`），已推送 origin/main。
- GitHub Actions（2026-12-30 本地实际查询 GitHub API，Asia/Shanghai 夜间）：
  - CI #58（develop `891c99b`，run `52587015218`）：**success**（本地 18:34:31 → 18:35:25 UTC 记录）。
  - CI #59（main `90cc374`，run `52587263071`）：**success**。
  - Deploy to GitHub Pages #15（main `90cc374`，run `52587263180`）：**success**（2026-12-30 02:37:29 Asia/Shanghai 完成）。
  - 历史说明：CI #56（`4014140`，07-B 合并）与 CI #57（`79dfffa`，07-C 合并）曾为 `failure`，原因是当时 07-A/B/C 脚本与 graybox 的 ESLint 未清（本地 07-D 已修复 15 处并重跑 lint 0 错误）；修复后 CI #58/#59 均通过。
- 线上探针 `scripts/pages-phase07-live-probe.mjs`（`npm run pages:probe`，Deploy Pages #15 成功后执行，本地实际访问 `https://ghjxyc.github.io/Project-Everworld/`）：**20/20 PASS**，`passed=true`、`consoleErrors=[]`、`failedRequests=[]`、`grayboxStatus=404`；线上版本 `phase07-visual`、schema 6、6 GLB 全 HTTP 200、旅者 external 2,960/14 clip、环境 glb、岑岚 glb 2,788/5 clip（missing []）、闻砚 glb 3,044/6 clip（missing []）、mire glb 2,320/8 clip + 3 variants（default/elite/alpha 映射 mire-1..4）、键盘移动有效、目标 HUD、low 档 shadows=false/cameraFar=320、cameraOcclusion 暴露、无资产错误、湿地已访问。证据：`docs/evidence/phase07-pages-live.json`、`docs/evidence/phase07-pages-live-run.log`、5 张截图 `phase07-pages-live-{title,playing,artisan,wetland,mire-elite}.png`（无头 Edge 1440×900 功能探针，非人工视觉验收）。
- tag：`v1.0.0` 打在发布收尾提交（含发布记录与探针断言修正；应用构建产物与 `90cc374` 相同）。

---

## 7. 下一步建议：Phase 08（仅为建议，未获批准，不擅自开工）

1. **第三片区域正式预立项（需用户拍板）**：从 A 霜垣盐原 / B 栖星梯田 / C 暮炉熔谷中确定正式主题与范围；若选 A，建议先做「星岚北门 → 盐镜盆地 → 听风脊 → 旧观星台」一条可往返的垂直切片（新 GLB ≤3 个、区域流式加载/卸载、独立存档字段 additive 到 v6 或提供 v7 迁移），并先做一次带真实资产的性能预测。
2. **内存与渲染资源治理**：多轮 300 s 快照 diff/支配树，查明 geometries/textures 增长来源；为按区域/按事件创建的几何与纹理补 dispose 与缓存上限，长跑验收以对象级证据为准。
3. **画质档完善**：把 `vegetationScale` / `lodBias` 真正接入植被实例与 LOD，增加标题页/设置页画质选择并持久化（开局前生效），用真正低端硬件或明确标注的软件模拟复测；修复低档切换重编译停顿（异步预编译/暖机）。
4. **KI-40 镜头体验**：在现有肩位基础上补 SphereCast/遮挡物淡化与真人视觉验收，确保不破坏越肩风格与锁定。
5. **内容密度与互动深化**：闻砚/岑岚关系反馈扩展到更多对话与世界状态（不引入复杂恋爱/社会模拟）；湿地事件与委托奖励增加少量唯一性叙事反馈；补一次真人通关与 Firefox/Safari/移动端冒烟。
6. **KI-38 / 文档编号清理**：统一 KI-27/KI-40 编号，评估角色材质预热的收益；保留 QA-only 切换的已知限制说明。