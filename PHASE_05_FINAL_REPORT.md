# Phase 05 最终报告 — 世界品质与视觉进化（v0.8.0）

- 日期：2026-12-29（Asia/Shanghai）
- 项目：Project Everworld（`E:\开放世界`，GitHub `ghjxyc/Project-Everworld`，GitHub Pages <https://ghjxyc.github.io/Project-Everworld/>）
- 发布版本：**v0.8.0** ｜ 存档：**`SAVE_VERSION = 6`（未改 schema）** ｜ 快照版本：**`phase05-visual`**
- 分支：`phase/05-a-quality` → `phase/05-b-visual` → `phase/05-c-integration` → `develop` → `main`
- 发布提交：**`c6e6945`**（`main` / `develop` / `origin/phase/05-c-integration`，树与 `df60dda` 仅差 `.github/workflows/pages.yml` 注释）；远程 CI **#47 success**、Deploy Pages **#11 success**；线上探针 **`passed=true`（14/14）**
- 依据：`PHASE_05_AUDIT_REPORT.md`、`PHASE_05A_REPORT.md`、`PHASE_05B_REPORT.md`、`PHASE_05C_REPORT.md`、`ART_PIPELINE.md`，以及 `docs/evidence/phase05-*` 实测证据。

---

## 1. 完成内容（已完成的事实）

### 05-0 项目审计

- 输出 `PHASE_05_AUDIT_REPORT.md`（提交 `5639c53`）：检查真实仓库/分支/CI/Pages、文档、package scripts、测试、存档 v6、程序化资产分布，复核 KI-27/KI-30/KI-32/KI-33/KI-05/KI-06/KI-11/KI-15 真实代码状态。
- 审计结论：v0.7.0 骨架可用、全程序化美术、KI-33/32 真实存在、KI-15 管线未接线、无真实 GLB；审计后直接进入 05-A，未等待普通技术确认。

### 05-A 系统质量与体验打磨

1. **KI-33 战斗交互门控（关闭）**：新增 `interactionRules.ts`，按 `instant`（信标/星门）、`read`（lore）、`service`（NPC/工坊/休憩/采集/宝箱/渡口灯柱）分类；8.5 m 内敌对威胁阻断 `service`，`instant`/`read` 在非倒地/非动作中允许；HUD 提示后缀（`（战斗中不可用）`/`（动作中）`/`（倒地无法行动）`）与 `E` 执行共用同一判定；交互优先级/距离/id 稳定排序未改；toast 解释拒绝原因。
2. **KI-32 LOD 硬切换（关闭，仍待真人主观确认）**：新增 `lod.ts`（show/hide 滞回、三级 LOD、0.82↔1 缩放过渡）与 `lodScene.ts`；敌人 show 48 / hide 58 m、阴影 full ≤36 / reduced ≤44 m；NPC show 50 / hide 60 m、阴影 full ≤32 / reduced ≤46 m；湿地芦苇阴影 <26 m 开 / >34 m 关；逻辑/AI/碰撞/交互范围不变，不增加透明排序/模型数。
3. **KI-30 首屏分段（已归因，保留观察）**：新增 `bootProfile.ts`；实测（有头）title 1285.3 ms、firstFrame 2807.7 ms、UI 0.6、renderer-init 316.4、world-create 375.1、environment 203.8、systems-init 183.4、save-load 25.2、标题→首帧渲染准备 1522.4 ms；主瓶颈是 EffectComposer/着色器首次编译 + 320×320 舆图烘焙，JS 加载/存档占比小。
4. **KI-27 内存归因（保留观察，不宣称零泄漏）**：新增 `browser-memory-phase05.mjs`，300 s / 150 循环 + 2 次 CDP Heap Snapshot；Heap 23.17→25.82 MB（+2.65 MB），范围 23.17–50.37 MB；geo 356→497 / tex 29→31 / programs 61→107，约 210 s 后平台期；DOM 284→892；两次快照总大小 25,818,107→30,124,392 B（+4.31 MB），detached 节点 10→10、大小 delta 0；增长主要 `array (object elements)`、`InstructionStream`、`Object`、VAO、UniformLocation、Array（一次性渲染缓存/场景变体）。
5. **05-A E2E 44/44 + 全量回归 173/173**，新增 `tests/phase05a.test.ts` 14 项。

### 05-B 原创 3D 美术资产与视觉升级

1. **正式美术规范**：`ART_PIPELINE.md`（GLB 2.0 格式、目录命名、材质/顶点色/发光规范、骨骼动画状态机、LOD/碰撞、加载缓存释放、性能预算、版权授权、验收入库清单、Phase 06 扩展建议）；`public/assets/models/ASSET_SOURCES.md`（原创 author-owned 授权记录）。
2. **零依赖资产生成器**：`tools/assetgen/{glb,geometry,build-traveler,build-assets}.mjs`（`npm run assets:build`）；修复 GLB writer `COLOR_0` VEC3 写入声明为 VEC4 accessor 的 bug（`_addColorAccessor` 扩 RGBA，修复芦苇黑紫/石灯发白失真）。
3. **真实 GLB 资产进入游戏（3 个）**：
   - `traveler-rigged.glb`：627,500 B / 2,960 tris / 11 primitives / 23 骨骼 / 14 clip；旅者骨骼蒙皮皮肤经 `CharacterSkin` + `travelerAsset.ts` 挂入 `character.group`（+Z→-Z 180° 朝向修正、按速度调循环 timeScale、单次动作手动 progress 同步与回跳重播、缺失 clip 记录），保留灯笼 PointLight 与原有物理/战斗/控制/装备；程序化旅者保留为 fallback，`setCharacterAssetMode('auto'|'procedural')` 可双向切换。
   - `wetland-reed-cluster.glb`：12,972 B / 98 tris / vertexColors；`nature.applyReedAsset` 替换 `wetland-reeds` 680 实例 InstancedMesh 几何/材质，保留实例矩阵与阴影滞回，dispose 旧资源；失败保持程序化芦苇。
   - `wetland-stone-lantern.glb`：48,360 B / 456 tris / 3 材质 / 高 1.78 m；`environmentAssets.ts` 按 primitive 建 3 个 InstancedMesh × 5 实例（渡口栈桥两端 2、芦苇栈道两端 2、残塔前地面 1，塔前碰撞半径 0.28）；失败回退 5 个程序化石灯；核心 `emissiveStrength` 调至 0.85 暖白。
4. **管线与分包**：`assetPipeline.loadRiggedGltf` 改 fetch（15 s 超时/HTTP 错误抛出）+ `GLTFLoader.parseAsync`，`dispose` 去重；修复 KI-15（同名 once 动作 progress 回退重播、补 gather/craft/rest）；`vite.config.ts` 拆出懒加载 `gltf-loader` chunk（44.90 kB / gzip 13.16）；`ASSET_MANIFEST` 3 条 gltf 条目。
5. **视觉 E2E 31/31**（真实按键动作、远近景、黄昏、战斗、新旧对比、fallback、3 GLB HTTP 200），16 张截图人工复核；`tests/phase05b.test.ts` 6 项。

### 05-C 视觉整合与体验收尾

- 整合验收：新旧资产风格/光照/阴影/雾/LOD/回退/切换/存档/首屏/重复加载/碰撞检查（详见 `PHASE_05C_REPORT.md` §1）。
- 正式有头 1920×1080 性能：`passed=true` / `budgetPassed=true`（详见 §4）。
- 存档兼容：`SAVE_VERSION=6`、`save.ts`/`state.ts` 未改；v1–v6 迁移/损坏拒绝/刷新恢复/自动与手动存档全部回归通过（无专门新增迁移逻辑）。

### 05-D 发布与文档

- 版本 `0.8.0`、快照 `phase05-visual`、`package.json` scripts 切到 Phase 05 门禁并保留历史入口；README/CHANGELOG/GDD §15/PERFORMANCE §0/KNOWN_ISSUES/TEST_REPORT/PROJECT_STATUS/TASK_BOARD 更新。
- 远程：阶段分支推送，`develop` 合并推送（CI #45/#46 success），`main` 合并推送（CI #47 success，Deploy Pages #11 success）；线上探针 `pages-phase05-live-probe.mjs` **14/14 通过**（`docs/evidence/phase05-pages-live.json`，3 张线上截图）。
- 线上验证详情：`httpStatus=200`，`version=phase05-visual`、`schemaVersion=6`、`mode=playing`、键盘 W 实际移动 >0.5 m、目标 HUD 正确；3 个 GLB 均 HTTP 200（`model/gltf-binary`）；`traveler-rigged.glb` `status=loaded / mode=external / clips 14 / missing [] / triangles 2960 / loadMs 769`；环境 `status=glb / reedSource=glb / reed 98 tris / lanternStatus=glb / 5 实例 / 3 InstancedMesh / loadMs 698.7`；`consoleErrors=[]`、`failedRequests=[]`；线上湿地栈道截图确认芦苇/石灯/旅者正常显示。

---

## 2. 未完成内容 / 本阶段未做（如实说明）

- **非本阶段目标而未做**：第三片大型地图、大规模天气/季节、大型动态世界事件、大规模新增敌人、新大型战斗系统、联机、复杂经济/商业化、云存档。
- **资产层面未完成**：敌人（marauder/sentinel）、3 位 NPC、建筑/信标/采集点/生活站点的 GLB 皮肤仍为程序化几何（KI-06）；旅者动画为程序化关键帧而非手 K/动捕（KI-37）；未引入纹理贴图/KTX2/图集；石灯近景发光核心仍偏亮（KI-37）；未做 DCC/Blender 工作流（本阶段以零依赖生成器为基线）。
- **验证限制**：仅 Windows 11 + Edge 159 + RTX 5060 Laptop 单硬件（KI-05）；GPU 帧时间与显存 `null`（KI-11，本机不暴露扩展）；内存仅单次 300 s + 单次 185 s 采样，不宣称零泄漏（KI-27）；无真人完整通关试玩；线上探针覆盖标题→开始→键盘移动→湿地传送截图，不等同完整通关试玩。
- **首屏优化未完成**：主耗时首帧渲染准备 ~1.5 s 未进一步削减（KI-30 保留）。

---

## 3. 关键代码改动与新增资产

### 3.1 关键代码文件

| 类型 | 文件 |
| --- | --- |
| 新增 | `src/game/interactionRules.ts`、`lod.ts`、`lodScene.ts`、`bootProfile.ts`、`travelerAsset.ts`、`environmentAssets.ts` |
| 修改 | `src/game/app.ts`（HUD/执行同源、boot 打点、资产异步加载/回退/QA、快照版本）、`character.ts`（`CharacterSkin`/`attachSkin`/`getSkinMode`）、`assetPipeline.ts`（loadRiggedGltf/manifest/dispose/KI-15）、`nature.ts`（`applyReedAsset`、芦苇阴影滞回）、`enemySystem.ts`/`npcSystem.ts`/`world.ts`（LOD 滞回/阴影分级/状态）、`vite.config.ts`（gltf-loader 分包）、`eslint.config.js`（tools globals） |
| 工具/脚本 | `tools/assetgen/{glb,geometry,build-traveler,build-assets}.mjs`；`scripts/browser-phase05a-e2e.mjs`、`browser-phase05b-visual-e2e.mjs`、`browser-memory-phase05.mjs`、`browser-phase05-regression.mjs`、`perf-phase05.mjs`、`pages-phase05-live-probe.mjs` |
| 测试 | `tests/phase05a.test.ts`（14）、`tests/phase05b.test.ts`（6） |
| 规范/报告 | `ART_PIPELINE.md`、`PHASE_05_AUDIT_REPORT.md`、`PHASE_05A_REPORT.md`、`PHASE_05B_REPORT.md`、`PHASE_05C_REPORT.md`、本文；更新 `README.md`、`CHANGELOG.md`、`GAME_DESIGN_DOCUMENT.md`、`docs/PERFORMANCE.md`、`KNOWN_ISSUES.md`、`TEST_REPORT.md`、`PROJECT_STATUS.md`、`TASK_BOARD.md`、`.github/workflows/pages.yml` 注释 |

### 3.2 新增真实 3D 资产与授权

| 资产 | 字节 / tris / 结构 | 来源与授权 | 使用位置 |
| --- | --- | --- | --- |
| `public/assets/models/traveler-rigged.glb` | 627,500 B / 2,960 / 11 primitives / 23 bones / 14 clips；sha256 `0ad0cb29…` | 仓库内原创（`tools/assetgen/build-assets.mjs`），author-owned，允许修改与随项目发布 | 玩家旅者外部皮肤（可回退程序化） |
| `public/assets/models/wetland-reed-cluster.glb` | 12,972 B / 98 / 1 材质 vertexColors；sha256 `91040660…` | 同上 | 湿地 `wetland-reeds` 680 实例几何 |
| `public/assets/models/wetland-stone-lantern.glb` | 48,360 B / 456 / 3 材质；sha256 `1faf395f…` | 同上 | 湿地 5 个位置（3 InstancedMesh） |

完整统计/校验：`public/assets/models/asset-manifest.generated.json`；授权声明：`public/assets/models/ASSET_SOURCES.md`。

---

## 4. 测试结果与性能对比

### 4.1 测试（本机实测，2026-12-29）

| 项目 | 结果 | 证据 |
| --- | --- | --- |
| `npm run ci` | ESLint 0 错 0 警；tsc 0；Vitest **23 文件 / 264 项通过**；Vite build 成功 | `docs/evidence/phase05-ci.log` |
| Phase 05-A E2E | **44 / 44**，consoleErrors 0 | `docs/evidence/phase05a-e2e.json` |
| Phase 05-B 视觉 E2E | **31 / 31**，主流程 0 console error / 0 pageerror；GLB abort fallback 通过 | `docs/evidence/phase05b-e2e.json`、16 张截图 |
| Phase 05 全量回归 | **173 / 173**（failures 0、consoleErrors 0，43 张 `phase05-reg-*.png`） | `docs/evidence/phase05-regression.json` |
| 300 s 内存长跑 | 完成（Heap +2.65 MB、资源平台期、detached delta 0） | `docs/evidence/phase05-memory.json` |
| 有头性能（正式） | `passed=true` / `budgetPassed=true` | `docs/evidence/phase05-perf-after.json` + 11 张截图 |
| 线上探针 | **14 / 14**（`passed=true`） | `docs/evidence/phase05-pages-live.json` + 3 张线上截图 |
| 存档兼容 | v1–v6 迁移、损坏拒绝/新开局、刷新恢复、自动/手动存档全通过；`SAVE_VERSION=6` 未改 | 回归 + `tests/save.test.ts` |

### 4.2 性能对比（有头 Edge 1920×1080，DPR 1，RTX 5060 Laptop，60 FPS 目标预算）

- 环境/构建：Windows 11 / Edge 159.0.4402.78（ANGLE D3D11）/ 1920×1080 / dpr 1 / 有头；`startedAt 15:23:46Z → timestamp 15:28:17Z`；`consoleErrors=[]`；`passed=true`、`budgetPassed=true`（预算 933 calls / 878,000 tris）。
- 关键阶段：idle 217 fps、4.18 ms、**742 calls / 649,516 tris**；湿地遍历 4.17 ms、**205 / 387,192**；湿地战斗 4.99 ms、**629 / 853,696**；185 s 长跑 4.25 ms、**673 / 858,730**；全 11 阶段 max calls 742 / max tris 858,730（均 ≤ 上限）。

| 指标 | 04-C（v0.7.0） | 05（v0.8.0） | 变化 | 上限 | 结论 |
| --- | ---: | ---: | --- | ---: | --- |
| 默认视角 Draw Calls / Tris | 836 / 673,486 | **742 / 649,516** | −94（−11.2%） / −23,970（−3.6%） | 933 / 878,000 | 通过 |
| 湿地遍历 Calls / Tris | 282 / 299,134 | **205 / 387,192** | −77 / +88,058 | 933 / 878,000 | 通过 |
| 湿地战斗 Calls / Tris | 776 / 737,892 | **629 / 853,696** | −147（−18.9%） / +115,804（+15.7%） | 933 / 878,000 | 通过（tris 余量 24,304 / 2.8%） |
| 长跑 Calls / Tris | 799 / 741,934 | **673 / 858,730** | −126 / +116,796 | 933 / 878,000 | 通过（tris 余量 19,270） |
| `sceneLoadMs` / `wallTimeToPlaying` | 2366.8 / 3192 ms | 2626.2 / 3871 ms | +259.4 / +679 ms（单次） | — | 记录（首帧准备主导） |
| 185 s Heap 初始→结束（前后半差） | 35.10→36.02（+0.57）MB | 36.05→36.82（+0.67）MB | +0.77 / +0.10 MB | — | 不宣称零泄漏 |
| GPU 帧时间 / 显存 | null / null | null / null | — | — | 不可得 |

**解释**：Draw Calls 下降来自 LOD 滞回/阴影分级；Triangles 上升来自芦苇 GLB（每簇 44→98，680 实例可见 29,920→66,640；近景阴影 pass 66,640）、石灯 2,280、旅者 2,960。本次未通过删内容/降低视觉换数字；预算余量收窄已登记 KI-36，作为 Phase 06 扩展资产前的优先优化项。fps 口径受 240 Hz 量化影响（KI-25，`wetlandTraversal` reported fps 149.3 但 frameMsAvg 4.17 与 04-C 一致），不将 fps 波动解读为确定涨跌。构建：`three-vendor` 632.92 kB / gz 154.84、app 352.43 / gz 119.45、`gltf-loader` 44.90 / gz 13.03（懒加载）、CSS 35.82 / gz 8.55（Node zlib；Vite gzip 156.63/120.58/13.16/8.69）；首屏必需 JS +56.25 kB / gz +16.87 kB vs 04-C。

---

## 5. 存档兼容性

- `SAVE_VERSION = 6`、`version: 6`、`migrateSave` v1→v6 链、`sanitize`、`daily`/`npcChoices`/`wetland.loreRead` 全部保持原样；`save.ts`/`state.ts` 在 Phase 05 无变更（代码检查）。
- 旧档读取、损坏存档安全拒绝与新开局、刷新恢复、自动/手动存档、v1–v6 迁移、闸门完成不降级：单测 + 浏览器回归 173/173 全绿。
- 未为了方便开发重置或迁移用户存档。

---

## 6. GitHub 分支、Commit、CI 与 Pages

### 6.1 分支与提交（真实 SHA）

| 提交 | 分支 / 合并 | 说明 |
| --- | --- | --- |
| `5639c53` | `phase/05-a-quality`（基于 `38f5a8e`） | `docs(phase05): add baseline audit report for v0.7.0` |
| `b0285a7` | `phase/05-a-quality` → 已推送 | `feat(phase05a): combat interaction rules, LOD hysteresis, boot profiling and memory audit` |
| `338579b` | `phase/05-b-visual`（基于 `b0285a7`） → 已推送 | `feat(phase05b): original GLB traveler and wetland assets with visual e2e` |
| `df60dda` | `phase/05-c-integration`（基于 `338579b`） | `docs(phase05c): v0.8.0 integration report, performance evidence, regression gates and docs` |
| `c6e6945` | `phase/05-c-integration` / `develop` / `main`（已推送） | `ci(pages): update workflow comment for Phase 05 v0.8.0`（Phase 05 发布提交；树含全部 v0.8.0 代码/资产/文档/证据） |

- 真实分支状态：`origin/main = origin/develop = origin/phase/05-c-integration = c6e6945`；`origin/phase/05-a-quality = b0285a7`；`origin/phase/05-b-visual = 338579b`；未删除任何既有分支，未强制推送（历史快进合并）。首次推送 `phase/05-c-integration` 时客户端报连接中断但服务器已创建 `df60dda`；本地曾为绕过大包推送拆分提交，确认远程树与本地完全一致后本地对齐远程 `df60dda`，未使用 `--force`。
- 本最终报告及 `PROJECT_STATUS/TASK_BOARD` 完成状态作为后续 docs 提交追加到 `main`/`develop`（不改 `src/` 与 `dist` 产物），其 SHA 见 `git log -1`（报告正文无法预知自身提交哈希，不虚构）。

### 6.2 远程 CI / Pages（通过 GitHub Actions 页面 embedded JSON 与徽章核实）

| 工作流 | Run | 分支 / 提交 | 结果 |
| --- | --- | --- | --- |
| CI | #45 / id `52557651055` | develop / `df60dda` | `WORKFLOW_RUN_CONCLUSION_SUCCESS` |
| CI | #46 / id `52557782607` | develop / `c6e6945` | `WORKFLOW_RUN_CONCLUSION_SUCCESS` |
| CI | #47 / id `52558039345` | main / `c6e6945` | `WORKFLOW_RUN_CONCLUSION_SUCCESS` |
| Deploy to GitHub Pages | #11 / id `52558039404` | main / `c6e6945` | `WORKFLOW_RUN_CONCLUSION_SUCCESS` |

- CI 徽章（develop）实测 SVG 文本 `CI - passing`；GitHub REST API 匿名访问因共享出口 IP rate limit 被拒（403），故以 Actions 页面 embedded JSON、徽章与 Pages 部署/线上探针结果为证据；未绕过任何检查合并（develop CI 先通过，再合并 main）。
- Pages 线上地址：<https://ghjxyc.github.io/Project-Everworld/>，探针时间 2026-12-29 15:58:56Z，`passed=true`，全部 14 项检查通过（含 3 个 GLB 200、角色 `loaded/external`、环境 `glb`、键盘移动、console/page errors 为空）；证据 `docs/evidence/phase05-pages-live.json`、截图 `phase05-pages-live-title.png`、`phase05-pages-live-playing.png`、`phase05-pages-live-wetland.png`。

---

## 7. 已知问题（未关闭 / 保留观察）

- **KI-36**：湿地战斗/长跑三角面预算余量收窄（24,304 / 19,270）；新增环境/角色 GLB 前需优化芦苇阴影策略或远景密度。
- **KI-06**：仅旅者、湿地芦苇、石灯为真实 GLB；敌人/NPC/建筑/信标/生活站点仍程序化样板。
- **KI-37**：旅者动画为程序化关键帧；石灯核心近景高光偏亮（已由 1.55 降到 0.85）；另线上/验收截图中残塔顶上方深色横梁观感略生硬（既有几何，非 Phase 05 引入，未改）。
- **KI-30**：首屏主耗时仍在标题后首帧渲染准备 ~1.5 s（舆图烘焙/着色器首次编译）；本次仅归因 + GLTFLoader 懒加载分包。
- **KI-27**：长跑锯齿 + 观测平台期，单次运行，不能宣称零泄漏。
- **KI-05 / KI-11**：单硬件（Edge/RTX 5060 Laptop）；GPU 帧时间与显存 `null`；未测核显/低端/移动端/Firefox/Safari。
- **KI-25/KI-31**：fps 口径 240 Hz 量化导致部分 reported fps 与帧间隔不一致；历史脚本（04-C 及更早）保留作历史证据、断言旧快照版本，当前门禁已切 Phase 05；回归跑覆盖的 `phase04c-reg-*` 已恢复原状，未改历史脚本。
- 真人长时间试玩（LOD 缩放主观观感、动作手感、整体节奏）仍待用户/真人确认。
- 证据口径：所有“已通过”均来自本次实际命令/浏览器输出；无头 E2E 仅证明功能链路；性能只代表上述单机有头环境；线上探针不替代完整人工通关。

---

## 8. 自主决策记录（按用户授权，普通技术/美术执行未逐项请示）

1. 战斗威胁半径取 **8.5 m**，且 `service` 阻断、`instant/read` 放行（避免借交互绕过战斗，同时允许战斗中阅读叙事/激活信标）。
2. LOD 阈值：敌人 48/58、NPC 50/60、芦苇阴影 26/34，采用滞回 + 缩放过渡而非透明淡出（避免透明排序与 Draw Calls 增长）。
3. 资产格式选**未压缩 GLB**，移除 DRACO 分支，改 fetch+parseAsync + 15 s 超时（减少首个资产的解码器/网络复杂度）；GLTFLoader 拆独立懒加载 chunk。
4. GLB 生成器放在仓库内零依赖 Node 实现，3 个资产为原创 author-owned；未引入 Blender 或外部模型/贴图。
5. 石灯位置与碰撞：渡口栈桥两端 2、芦苇栈道两端 2（甲板边缘外挂、无碰撞）、残塔前地面 1（半径 0.28），GLB 失败回退 5 个程序化石灯。
6. 旅者 GLB 原作者 +Z 正面，适配层 `rotation.y = Math.PI` 修正；保留原程序化旅者作为 fallback 及灯笼 PointLight 来源，不删除旧代码。
7. 石灯 `emissiveStrength` 由 1.55 降到 0.85、暖色 `#f2a44e`；芦苇颜色经 `_addColorAccessor` 修正。
8. 版本/快照：`0.8.0`、`phase05-visual`；历史脚本保持不删不改，新增 `phase05-regression.mjs` 仅替换版本断言与证据前缀，业务断言与 04-C 一致。
9. 分支策略按用户建议建立 `phase/05-a-quality` / `phase/05-b-visual` / `phase/05-c-integration`；遇代理推送中断后先确认远程真实状态与树一致性，再按快进合并，不使用强制推送。

---

## 9. 项目当前成熟度评估

- **可玩性**：星岚驿 + 沉星渡湿地完整垂直切片可在线游玩；交互、战斗、生活、NPC、日常、存档、移动端外的 PC 浏览器体验稳定；v0.8.0 线上探针与全量回归通过。
- **视觉/资产**：首次具备可复现的原创 GLB 资产工作流与 3 个真实资产，观感（旅者剪影、芦苇丛、石灯暖光）明显脱离纯程序化；但敌人/NPC/建筑仍是程序化，离“全面高品质 3A”仍有较大距离，属于**垂直切片进入内容扩展期**的成熟度。
- **工程/质量**：类型/Lint/单测 264/E2E 44+31/回归 173/性能门禁/存档迁移/CI/Pages/线上探针齐全；已知边界（单硬件、GPU 指标不可得、无真人试玩、预算余量）明确记录。
- **技术债**：从 04-C 的“交互门控/LOD 硬切/管线未接线”转为“资产覆盖、首帧准备、缓存上限、三角面预算余量”四项可控债务。

---

## 10. 下一阶段建议（Phase 06 提案，优先级与理由）

> 本阶段没有擅自启动 Phase 06，也未扩大本阶段范围；以下为建议，等你确认后再开新阶段。

1. **P0 — 资产覆盖扩展（1 NPC + 1 敌人 GLB 试点）**：复用 `CharacterSkin`/`assetPipeline`/`ART_PIPELINE.md`，优先把 1 位 NPC（岑岚或闻砚）与 1 类敌人（marauder）换成原创骨骼蒙皮 GLB，保留程序化 fallback；理由：当前仅旅者脱离程序化，场景中 NPC/敌人近景仍易暴露样板感，试点可验证管线可复制性。
2. **P0 — 首屏与渲染成本治理（KI-30 / KI-27 / KI-36）**：延后/缓存舆图逐像素烘焙、着色器预热或加载进度；为芦苇阴影/远景密度提供低模方案与缓存上限、做 2–3 轮强制 GC 对比；理由：首屏首帧准备 ~1.5 s 和三角面预算余量 2.8% 是下一步加资产前最可能触顶的两处。
3. **P1 — 纹理/材质与动画质量（KI-37）**：为旅者/NPC 增加轻量纹理图集或更细的手 K 关键帧动作，调整石灯 Bloom/发光；理由：投放/截图观感提升的边际收益高于继续堆模型面数。
4. **P1 — 内容厚度（按原路线图）**：在资产预算稳定后推进第三片区域/更多生活委托或天气/季节雏形；理由：性能与资产工作流已验证后再扩内容，避免上线即卡顿。
5. **P2 — 跨硬件与真人试玩**：补一次核显/低端 GPU 或 Firefox 的启动/性能抽查与真人通关试玩，记录到 `KNOWN_ISSUES.md`；理由：当前所有性能结论只适用于单台 RTX 5060 Laptop + Edge。

**需要你决定的事项（可选，不阻塞 v0.8.0）**：
- 是否批准 Phase 06 先做“NPC/敌人 GLB 试点 + 首屏/预算优化”，而不是先扩地图内容；
- 是否需要采购/引入外部 DCC 或付费高质量资产（目前仍 0 外部资源、0 付费成本）；
- 是否安排一轮真人试玩以决定是否调整 LOD 距离阈值/石灯亮度等观感参数。

---

## 11. 交付物清单核对

- [x] `PHASE_05_AUDIT_REPORT.md`
- [x] `PHASE_05A_REPORT.md`
- [x] `PHASE_05B_REPORT.md`
- [x] `PHASE_05C_REPORT.md`
- [x] `PHASE_05_FINAL_REPORT.md`（本文）
- [x] `ART_PIPELINE.md`
- [x] 更新后的 `GAME_DESIGN_DOCUMENT.md`、`README.md`、`CHANGELOG.md`、`KNOWN_ISSUES.md`、`docs/PERFORMANCE.md`、`TEST_REPORT.md`
- [x] 3 个实际 GLB 资产 + `asset-manifest.generated.json` + `ASSET_SOURCES.md` 来源/授权记录
- [x] v0.8.0 提交（`c6e6945`；最终 docs 提交随后追加）与 GitHub 分支/CI/Pages 结果（CI #47、Deploy Pages #11、线上探针 14/14）