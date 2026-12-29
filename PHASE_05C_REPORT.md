# Phase 05-C 阶段报告 — 视觉整合与体验收尾（v0.8.0）

- 日期：2026-12-29（Asia/Shanghai）
- 分支：`phase/05-c-integration`（基于 `phase/05-b-visual` `338579b`）
- 版本：`0.8.0` ｜ 存档：`SAVE_VERSION = 6`（未改） ｜ 快照：`phase05-visual`
- 结论：**05-A 与 05-B 成果已统一整合并通过本地验收**：真实 GLB 角色/芦苇/石灯进入星岚驿与沉星渡湿地；程序化回退与手动切换可用；有头 1920×1080 性能门禁通过（933 calls / 878,000 tris 内）；存档 v6 与 v1–v6 迁移/损坏回退通过；历史功能回归 173/173、05-A 44/44、05-B 31/31、单测 264/264 全绿；无阻断问题。发布（05-D）见 `PHASE_05_FINAL_REPORT.md`。

---

## 1. 整合检查清单

| 检查项 | 结果 | 口径 / 证据 |
| --- | --- | --- |
| 新角色资产与角色系统整合 | 旅者 GLB 挂在 `character.group`，保留 `lanternGroup` PointLight；Idle/Walk/Run/Jump/Attack1–3/Heavy/Dodge/Hurt/Dead/Gather/Craft/Rest 由原有状态/动作驱动，玩家物理/战斗时序/属性/控制未改 | 代码检查 + 浏览器实测（`phase05b-e2e.json` 31/31） |
| 新环境资产与区域整合 | `wetland-reeds` 680 实例使用芦苇 GLB 几何（保留实例矩阵与阴影滞回）；石灯 5 实例 3 InstancedMesh 布置于渡口栈桥两端 2、芦苇栈道两端 2、残塔前地面 1；星岚驿/湿地布局与既有交互未改 | 代码检查 + 浏览器实测 + 截图复核 |
| 新旧资产风格一致性 | 旅者保留斗笠/围巾/披风/剑/提灯暖色剪影；湿地芦苇为橄榄/枯黄穗叶、石灯青灰石材 + 暖白灯芯，与湿地青灰雾气/水面协调；对比截图确认外部皮肤与程序化角色同向同比例 | 截图人工查看（`phase05b-compare-external*.png`、`phase05b-wetland-*.png`） |
| 光照 / 阴影 / 雾 / 氛围 | 白天、黄昏（19:00/19:10）验收截图；角色/石灯投射阴影、芦苇阴影在近景（<26 m）开启并随距离滞回；未改天空/雾/后处理参数 | 浏览器实测 + 截图复核 |
| LOD 与新资产兼容 | 敌人/NPC 滞回显隐与阴影分级照常；GLB 芦苇沿用 `nature.ts` 阴影滞回；石灯为独立 InstancedMesh（不参与敌人/NPC LOD）；`getLodStates()` 返回 `reedSource=glb / reedTrianglesPerClump=98` | 自动化测试 + 浏览器实测 |
| 资产加载失败回退 | 独立浏览器上下文拦截 `**/*.glb`（abort）：角色回退程序化（`status=fallback/mode=procedural`）；环境保持程序化芦苇 + 5 个 fallback 石灯；游戏仍可移动/攻击；仅 3 条预期资源加载失败日志，无 pageerror | 浏览器实测（`phase05b-e2e.json` fallback 4 项） |
| 存档与游戏逻辑 | `SAVE_VERSION=6` 未变，未新增字段、未改 sanitize/migrate；全量回归验证 v1–v6 旧档迁移、损坏存档安全拒绝/新开局、刷新恢复、自动/手动存档 | 回归 `phase05-regression.json` 173/173 + Vitest |
| 新资产导致首屏加载/CPU/GPU 开销 | 首帧后异步加载 3 个 GLB（`loadMs` 543.9/537.4 ms 有头）；`sceneLoadMs=2626.2 ms`、`wallTimeToPlayingMs=3871 ms`（04-C 2366.8/3192，单次 +259/+679 ms，主因首帧渲染准备，未归因于 GLB）；GPU 帧时间/显存 `null`（不可得） | 有头 `phase05-perf-after.json` + `bootProfile` |
| 新旧资源重复加载 | GLB 每个资源只加载一次并复用；芦苇 1 份几何/材质 × 680 实例；石灯 3 份材质共享；`setCharacterAssetMode('procedural'|'auto')` 往返不重新请求 GLB（`assetState loaded` 保持） | 代码检查 + 浏览器实测 |
| 闪烁 / 穿模 | 敌人/NPC 改为滞回 + 0.82↔1 缩放过渡；角色 GLB 朝向 180° 修正后无反向/穿地；E2E 实跑中移动、攻击、翻滚、死亡、复活正常；未见明显闪烁或穿模（未做长时间真人主观确认） | 浏览器实测 + 截图 |
| 视觉升级卡顿 | 有头性能 11 阶段 `passed=true`；frameMsAvg idle 4.18、湿地 4.17、湿地战斗 4.99、长跑 4.25 ms；Draw Calls 较 04-C 下降；Triangle 在预算内（湿地战斗余量 24,304） | 有头 `phase05-perf-after.json` |

---

## 2. 正式性能对比（有头 Edge 1920×1080，DPR 1，RTX 5060 Laptop）

- 证据：`docs/evidence/phase05-perf-after.json`、11 张 `phase05-perf-after-*.png`，环境 `Windows 11 / Edge 159.0.4402.78 / ANGLE D3D11 / 1920×1080 / dpr 1 / headless=false`，`startedAt 15:23:46Z → timestamp 15:28:17Z`；`consoleErrors=[]`。
- 门禁：`passed=true`、`budgetPassed=true`（idle / wetlandTraversal / wetlandCombat 均 ≤933 calls 且 ≤878,000 tris）。

| 阶段 | FPS | frameMsAvg / P95 | CPU avg | render avg | Draw Calls | Triangles | 阶段末 Heap |
| --- | ---: | --- | ---: | ---: | ---: | ---: | ---: |
| idleOverview | 217.0 | 4.18 / 4.3 | 2.62 | 2.33 | **742** | **649,516** | 28.03 MB |
| exploration | 234.2 | 4.18 / 4.3 | 2.17 | 1.78 | 337 | 366,768 | 36.18 MB |
| wetlandTraversal | 149.3* | 4.17 / 4.3 | 1.51 | 1.15 | **205** | **387,192** | 38.24 MB |
| combat | 172.4 | 6.74 / 4.3 | 4.09 | 3.74 | 241 | 353,470 | 35.80 MB |
| wetlandCombat | 185.6 | 4.99 / 8.3 | 3.07 | 2.70 | **629** | **853,696** | 43.97 MB |
| workbenchEnhance | 200.6 | 4.75 / 4.3 | 2.62 | 2.30 | 666 | 644,364 | 33.43 MB |
| lifeSimulation | 219.9 | 4.17 / 4.3 | 1.96 | 1.66 | 396 | 365,988 | 40.42 MB |
| dayNightCycle | 231.0 | 4.73 / 4.3 | 1.77 | 1.49 | 369 | 371,488 | 46.61 MB |
| npcDialogue | 230.6 | 4.17 / 4.3 | 1.62 | 1.25 | 166 | 343,116 | 48.99 MB |
| lorePanel | 214.8 | 4.22 / 4.3 | 2.68 | 2.32 | 539 | 845,270 | 45.53 MB |
| longRun（185 s） | 225.5 | 4.25 / 4.3 | 2.99 | 2.64 | 673 | 858,730 | 45.86 MB |

\* `wetlandTraversal` reported fps 149.3 与 `frameMsAvg=4.17 ms / p95=4.3 ms` 不一致（240 Hz 量化与 rAF 采样窗口，见 KI-25 与 JSON `fpsConsistency`）；不将 fps 波动解读为确定性变化。

**与 04-C 基线对比**

| 指标 | 04-C | 05 | 变化 | 上限 | 结论 |
| --- | ---: | ---: | --- | ---: | --- |
| 默认视角 Draw Calls / Triangles | 836 / 673,486 | 742 / 649,516 | −94（−11.2%） / −23,970（−3.6%） | 933 / 878,000 | 通过（余量 191 / 228,484） |
| 湿地遍历 Draw Calls / Triangles | 282 / 299,134 | 205 / 387,192 | −77（−27.3%） / +88,058（+29.4%） | 933 / 878,000 | 通过 |
| 湿地战斗 Draw Calls / Triangles | 776 / 737,892 | 629 / 853,696 | −147（−18.9%） / +115,804（+15.7%） | 933 / 878,000 | 通过（余量 304 / **24,304**） |
| 长跑 Draw Calls / Triangles | 799 / 741,934 | 673 / 858,730 | −126 / +116,796 | 933 / 878,000 | 通过（余量 260 / **19,270**） |
| `sceneLoadMs` / `wallTimeToPlayingMs` | 2366.8 / 3192 ms | 2626.2 / 3871 ms | +259.4 / +679 ms（单次） | — | 记录；首帧渲染准备为主（见 §3） |
| 185 s Heap 初始→结束 / 前后半差 | 35.10→36.02 / +0.57 MB | 36.05→36.82 / +0.67 MB | +0.77 MB / +0.10 MB | — | 不宣称无泄漏 |
| GPU 帧时间 / 显存 | null / null | null / null | — | — | 不可得（KI-11） |

**性能变化解释与优化**：Draw Calls 下降来自 05-A LOD 滞回/阴影分级（敌人/NPC 更早隐藏、远端阴影关闭）；Triangles 上升来自 GLB 芦苇（每簇 44→98 tris，680 实例可见 29,920→66,640；近景 <26 m 阴影 pass 66,640 tris）、石灯 2,280 与旅者 2,960。未通过删内容或降低视觉换数字；湿地战斗三角面余量收窄到 2.8%，已登记 KI-36，后续新增资产优先优化芦苇阴影/远景密度，不在本阶段仓促砍视觉。构建产物：`gltf-loader` 独立懒加载（44.90 kB / gz 13.03 Node zlib，Vite gz 13.16），首屏必需 JS +56.25 kB / gz +16.87 kB（较 04-C）。

---

## 3. 首屏、资产加载与运行开销

- `bootProfile`（有头）：`titleShownMs=1285.3`、`firstFrameMs=2807.7`、`uiInitMs=0.6`、`rendererInitMs=316.4`、`worldCreateMs=375.1`、`environmentMs=203.8`、`systemsInitMs=183.4`、`saveLoadMs=25.2`、首帧渲染准备 `1522.4 ms`（占标题→首帧绝大部分，着色器/EffectComposer 首次编译 + 舆图烘焙）。
- GLB 加载在首帧后 `setTimeout(...,0)` 触发：有头 `assetState` 角色 `loadMs=543.9`、环境 `loadMs=537.4`（本地 preview，3 个 GLB 各 HTTP 200）；headless E2E 约 256.7–309 ms。不阻塞标题/首次可操作。
- 内存：见 `PHASE_05A_REPORT.md` A4（300 s + 2 次 Heap Snapshot，平台期 + detached delta 0）与 `docs/PERFORMANCE.md` §0（185 s 有头长跑）。
- GPU 帧时间/显存不可得（`gpuFrameTimerSupported=false`、`gpuFrameMs=null`、`gpuMemoryMb=null`），未估算；CPU avg 各阶段 1.51–4.09 ms。

---

## 4. 存档兼容性专项

- `SAVE_VERSION = 6`、`createSaveGame` 写出 v6、`parseSaveGame` 接受 v1–v6；Phase 05 未修改 `save.ts` / `state.ts` / sanitize 函数（代码检查：`git diff b0285a7..HEAD -- src/game/save.ts src/game/state.ts` 为空）。
- 自动化单测：`tests/save.test.ts` 覆盖 v1–v6 迁移、非法字段清洗、损坏拒绝、v6 新字段默认；`npm run test` 23 文件 264 项通过。
- 浏览器回归（`phase05-regression.json` 173/173，`consoleErrors=[]`）：v1/v2/v3/v4/v5 旧档注入迁移到 v6、`beacon` 完成不降级、损坏存档安全拒绝并干净新开局、刷新恢复、自动存档与手动存档时间戳更新、旧档背包/装备/生活/湿地进度保留。
- 结论：视觉资产升级未触碰存档 schema；旧档、新档、损坏档路径全部实测通过。

---

## 5. 已知问题与限制（Phase 05-C 视角）

1. 湿地战斗/长跑三角面预算余量收窄（24,304 / 19,270，KI-36）：通过但后续新增资产前需优化。
2. 敌人/NPC/建筑仍为程序化样板，仅旅者 + 湿地芦苇 + 石灯为 GLB（KI-06）；旅者动画为程序化关键帧（KI-37）。
3. 首屏主耗时仍为首帧渲染准备 ~1.5 s（KI-30）；本次未做延后烘焙/着色器预热。
4. 内存长跑单次采样，不宣称零泄漏（KI-27）；GPU 指标不可得（KI-11）；单硬件（KI-05）。
5. 石灯核心近景高光偏亮（KI-37）；敌人/NPC LOD 缩放观感与整体手感仍待真人长时间试玩确认。
6. 人工截图复核已覆盖星岚驿白天/黄昏、湿地白天/黄昏、战斗、采集、死亡、新旧对比与 fallback；未做真人完整通关试玩。

---

## 6. 交接 05-D

- 更新文档/版本（已完成草稿于本分支）、提交并推送 `phase/05-c-integration`，CI 通过后合并 `develop` → `main`，检查 GitHub Actions 与 Pages 部署，运行 `pages-phase05-live-probe.mjs` 验证线上 v0.8.0 代码、3 个 GLB 加载与核心试玩流程，并写 `PHASE_05_FINAL_REPORT.md`。