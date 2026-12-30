# Phase 10-D 报告 — 技术债治理、整合验收与 v1.3.0 发布

- 日期：2026-12-30（Asia/Shanghai）
- 分支：`phase/10-d-release`（基于 `develop` `f9b9ec1`，即 10-C 合并提交）
- 版本：`1.2.0 → 1.3.0`（`package.json` / `package-lock.json`）；存档版本保持 `SAVE_VERSION = 6`，未新增存档字段
- 证据等级：本地代码/文档审计、本地构建、无头 Edge 自动 E2E、有头 Edge 1080p 自动性能采样、GitHub Actions、GitHub Pages 线上探针。**不含真人试玩**；有头自动化不等于真人体验。

## 1. 10-D 开始前审计与分支

- 10-C 合并后 `develop` 指向 `f9b9ec1`；审计发现此前 `develop@8fcfe36` 的 `CI` 在 lint 步骤失败（3 个脚本有 ESLint `no-undef`/重复声明/未使用变量错误），已在 `b39a229` 修复，本地 `npm run ci` 复核通过。
- 从 `f9b9ec1` 新建 `phase/10-d-release`，未改写历史、未强制覆盖 `main`。
- 存档：`src/game/save.ts` 仍为 `SAVE_VERSION = 6`；10-B/10-C/10-D 未新增持久化字段（Toast、天气视觉倍率、NPC 手势、萤火、涟漪、风向均为派生表现）。

## 2. KI-41 资源增长归因（10-D-1）

脚本：`scripts/resources-phase10d.mjs`（无头 Edge，1280×720，DPR 1，high，强制 GC，CDP `Memory.getDOMCounters`，场景 UUID/签名索引差集，`getSceneResourceReport()`）。
证据：`docs/evidence/phase10d-resources.json`、`docs/evidence/phase10d-resources.log`。
运行条件：请求 315 s，实际 **318.52 s**，**112 个检查点**；重复执行星岚→湿地→星岚（routeA）、星岚→霜垣→星岚（routeB）、星岚→湿地→霜垣→湿地→星岚（routeC），穿插战斗/投射物、UI 开关与画质切换；`passed=true`（条件：霜垣卸载后 `scope liveResources=0`、无 console/page error）。

| 指标 | 基线（t=1.19 s） | 结束（t=318.52 s） | 说明 |
| --- | --- | --- | --- |
| JS Heap（强制 GC 后） | 33.458 MB（runtime 18.856） | 33.523 MB（runtime 19.812） | 差 **+0.065 MB**；全程 32.5–35.3 MB 锯齿，无单调上升 |
| Renderer | g416 / t72 / p123 | g432 / t74 / p127 | **+16 geometries / +2 textures / +4 programs**，约 30 s 内到达平台期后 90 轮往返不再增加 |
| 场景索引（owner 计数） | g603 / m299 / t15 / objects 1060 | g604 / m301 / t16 / objects 1062 | 仅差值 1 个在飞敌方投射物（见下）；静止检查点 scene g603/t15，差集 0 |
| `frostveil-region` scope | live 0 | live 0 | 霜垣激活时固定 **77** 项（geometry 54 / material 19 / other 3 / texture 1）；每轮卸载后归 0；激活期 renderer 峰值 g485/t75/p133，离开后回落到 g432/t74 |
| GLB 缓存 | 8 项 / 2,296,572 B，hits 6 / misses 8 / prefetch 6 / evict 0 | 8 项 / 2,296,572 B，hits 86 / misses 8 / evict 0 | 上限 16 项 / 24 MiB，有界且逐出 0 |
| DOM counters（`nodes`） | 839 | 975（稳定）；瞬态最高 1005 | 首次打开 UI 面板时懒创建约 +136 节点后稳定；**不是 detached 节点数**（见 §2.2） |
| `jsEventListeners` | 71 | 71 | 全程恒定 |

### 2.1 归因结论

1. **Renderer 的 +16 geometries / +2 textures 不是每轮泄漏**：基线检查点在星岚驿标题后采样，场景内已有 603 个几何，但只上传了 416 个到 GPU；首次进入湿地与霜垣、首次渲染当地敌人/生态/晶盐/拱门后，其中 16 个几何与 2 张纹理完成一次性 GPU 上传，随后 renderer 计数在 90 轮区域往返、17 轮战斗/投射物与多次 UI 开关中保持 **432/74 平台期**。最后快照的场景索引差集为 0（静止检查点）或 1 个在飞敌方投射物（`SphereGeometry v143` owner `Mesh<enemies` + `128x128` `SpriteMaterial.map` + 每次发射新建并在命中/落地/超时 `dispose` 的 `SpriteMaterial`，即 Phase 09-B 已定位的共享投射物路径）。
2. **霜垣独占资源释放正确**：`ResourceScope` 77 项在每次离开霜垣后 `liveResources=0`，且渲染器计数回落，未见共享资源被误释放或因缓存淘汰导致的重复上传。
3. **剩余问题（如实记录）**：未逐一命名这 16 个几何与 2 张贴图的对象级签名（仅确认属于“首次可见才上传”的场景内已有资源）；GPU 帧时间/显存 `null`。因此 KI-41 不再作为“疑似泄漏”开放，但保留对象级命名观察，不宣称“零泄漏”。

### 2.2 DOM 口径更正

`resources-phase10d.mjs` 汇总里的 `detachedDomNodes` 字段直接取了 CDP `Memory.getDOMCounters().nodes`，该值是**页面 DOM 节点总数（含挂载与未挂载）**，不是 detached 节点数。本报告与 `KNOWN_ISSUES.md` 均按“total DOM nodes 839→975，首次打开 UI 后稳定，listeners 71 不变”表述；10-D 没有重做 CDP Heap Snapshot detached 统计，detached 结论沿用 Phase 09-B（16→16 稳定）并明确其测试条件不同。后续若需严格 detached 数据，应追加 Heap Snapshot 对比。

## 3. KI-44 首屏冷启动重测（10-D-2）

脚本：`scripts/boot-phase10d.mjs`（有头 Edge 1920×1080 DPR 1，每次新浏览器 profile，cacheState: cold，3 次取中位数；与 Phase 09-B 分段同名同口径）。
证据：`docs/evidence/phase10d-boot-run1.json`（第一组）、`docs/evidence/phase10d-boot.json`（最终构建第三组）、`docs/evidence/phase10d-boot.log`。

| 基线 | titleShown 中位 | firstFrame 中位 | renderer-init 中位 | world-create 中位 | 首次渲染段（title→first-frame） |
| --- | --- | --- | --- | --- | --- |
| Phase 09-B（3 次冷启动） | 1467.8 ms | 3379.7 ms | 402.7 ms | 420 ms | 1951.3 ms |
| 10-D 第一组（`phase10d-boot-run1.json`） | 1717.3 ms | 3992.2 ms | 297.3 ms | 687.6 ms | 2309.8 ms |
| 10-D 最终构建组（`phase10d-boot.json`） | **1749.9 ms** | **4246.2 ms** | 387.8 ms | 583.4 ms | 2378.4 ms |

- 最终构建 3 次冷启动原始：title 1632 / 1785 / 1866 ms，firstFrame 3790 / 4254 / 4246 ms；同机同脚本同分辨率，但相对 Phase 09-B 中位数分别高约 **+282 ms / +866 ms**。
- 分段观察：`renderer-init` 未变慢（387.8 ms vs 402.7 ms）；增量分散在 `world-create`（地形/植被等创建）、`environment-pmrem`、`enemies-create` 与首次渲染段，且不同 session 间有 100–250 ms 抖动。构建主包仍为 `main 447.31 kB / gzip 152.61 kB`、`three-vendor 632.92 kB / gzip 156.63 kB`、`gltf-loader 44.90 kB`、CSS 36.68 kB，与 v1.2.0 一致；不能把全部增量归因于 Phase 10 新代码，也不能宣称环境/系统负载无影响。
- **安全微优化决策**：按 10-D-2“如果优化收益不明显或会带来其他质量损失，应保留原方案”，本阶段**未改动首屏加载顺序或资源质量**。评估过但未采用：延迟创建湿地 64 粒萤火/4 个涟漪（体量很小，收益不可测）、延后地形/植被初始化（损害 title 前世界完整度与后续首帧）、离屏预热（10-B 已证实阻塞 0.8–1.9 s 且无收益并回退）。保留 Phase 09-B 的分段与懒加载方案，KI-44 继续作为观察项，记录当前冷启动基线为 title ≈ 1.75 s / firstFrame ≈ 4.25 s（本机 RTX 5060 Laptop 有头 Edge，不代表其他设备）。

## 4. 三域整合与存档兼容（10-D-3 / 10-D-4）

### 4.1 新专项检查

脚本 `scripts/integration-phase10d.mjs`（无头 Edge 1280×720，**7/7 通过**，`docs/evidence/phase10d-integration.json/.log`）：

1. 星岚→湿地→霜垣→星岚连续切换：区域、世界时钟（日/分钟）、霜垣激活状态一致，离开后 `scope liveResources=0`。
2. 确定性天气：第 1 日 10:00 `cold-wind`、第 3 日 10:00 `salt-dust`；退出霜垣后 scope=0。
3. 区域切换清理手动注入 Toast；随后与岑岚（keeper）交互仍解析为 `npc/keeper` 并按 E 打开 dialogue。首次运行时切换后出现合法的“成长·探索熟练度”新区域 Toast，检查条件随后改为“注入的‘普通测试’Toast 已清除、queued=0、visible≤1”，最终通过。
4. `high → low → standard → high`：湿地活跃芦苇数严格递减，progress / quests / worldTime.day 完全一致（画质仅影响表现）。
5. 存档往返：休息 + 采集 → `saveNow()` → reload → 继续，v6 存档恢复 restCount、totalGathered、背包总数、日/分钟与位置；再次 reload 不产生重复奖励/物品（幂等）。
6. 无 console/page error。

### 4.2 历史回归发现与处理（未静默删测试）

| 套件 | 结果 | 证据 |
| --- | --- | --- |
| `scripts/phase10-e2e.mjs`（无头，10-B/10-C + 新增手动存档抢占 1 项） | **12/12** | `phase10-e2e.json`、`phase10d-reg-phase10-e2e.log` |
| `scripts/browser-phase09-e2e.mjs` | **30/30**（修正 1 项时间混杂断言，见下） | `phase10d-reg-browser-phase09-e2e.log` |
| `scripts/browser-phase08-e2e.mjs` | **16/16** | `phase10d-reg-browser-phase08-e2e.log` |
| `scripts/browser-phase08c-fallback.mjs`（GLB 阻断 fallback） | **通过**（`passed=true`，无 pageErrors） | `phase10d-reg-browser-phase08c-fallback.log` |
| `scripts/browser-phase07d-e2e.mjs` | **9/9** | `phase10d-reg-browser-phase07d-e2e.log` |
| `scripts/browser-phase06-regression.mjs`（含 v1–v6 迁移、损坏存档） | **173/173**（修复 1 个真实 UI 问题 + 1 处等待竞态） | `phase10d-reg-browser-phase06-regression.log` |
| `scripts/integration-phase10d.mjs` | **7/7** | `phase10d-integration.json/.log` |
| `npx vitest run` | **34 文件 / 329 项** | `phase10d-ci-local.log` |

**真实问题（已修复，`src/game/ui.ts`）**：Phase 06 回归报 `manual save toast displayed` 失败。诊断发现手动存档 Toast（good，优先级 2）在 3 条成长/信标 good Toast 已占满可见槽位时只能排队，玩家点击“保存”后约 4 s 内看不到确认。修复：`toastPriority()` 对 `存档已写入|手动存档` 返回最高优先级 3（与 warn 同级，可抢占优先级 2 的可见 Toast）；自动存档仍保持低优先级 0。已加 `phase10-e2e` 专项断言（3 条 good 占满后“存档已写入”立即可见，优先级含 3）。

**历史断言修正 1（Phase 09 E2E 天气雾）**：原断言比较 `calm` 与 `salt-dust` 的绝对雾密度，但两者采样时刻不同（盐尘第 3 日 10:00 基础雾 0.0042、风歇第 3 日 16:40 基础雾 0.0058），Phase 10-B 将盐尘 `fogMultiplier` 从 1.42 降到 1.24 后该跨时刻比较必然失真。改为同帧归一化倍率：`quality.fogDensity / environment.fogDensity`，要求盐尘倍率 > 风歇倍率×1.15 且风歇倍率 ≤1.06（high `fogScale=1.05`）；实测盐尘 1.302（1.05×1.24）、风歇 1.050（1.05×1.00）。覆盖语义“盐尘比风歇雾更浓、风歇恢复基础雾”保留且更严格（消除时间混杂）。

**历史脚本修正 2（Phase 06 回归重生等待）**：在 `waitForFunction` 前增加 2.3 s 等待（>1.9 s 重生计时）；原 5 s rAF 轮询在长时无头运行中曾两次超时，随后快照排查显示页面已正常重生（`mode=playing, phase=idle, hp=72, z=35`），属于轮询/长跑竞态而非游戏逻辑回归；断言内容未变（仍要求 playing + idle + z>30）。另外未改任何历史证据文件：回归重跑覆盖的 63 个历史截图/JSON 已从 `HEAD` 还原，遵循“证据只增不改”，本次结果以 `phase10d-reg-*.log` 与报告记录。

### 4.3 存档兼容结论

- `SAVE_VERSION = 6` 未提升；10-B/10-C/10-D 未增加存档字段。
- v1–v6 迁移、损坏存档回退由 `tests/save.test.ts` 与 Phase 06 回归（173 项）覆盖并通过；10-D 新增“休息+采集→存→刷→继续→再刷”幂等实测通过。
- 所有奖励/任务幂等：Phase 09 支线/谜题/观星台 reward idempotent 断言在 30/30 中通过；10-D 二次读档背包与采集总数不翻倍。

## 5. 完整测试与性能

- 本地 CI：`npm run ci` → **ESLint 0 错误 0 警告、`tsc --noEmit` 0、Vitest 34/329 通过、Vite build 成功**（`docs/evidence/phase10d-ci-local.log`，gitignored 但本地存在）。
- 性能：`scripts/perf-phase10d.mjs` 最终构建有头 Edge 1920×1080 DPR 1，15 阶段完成、console/page error 0；详见 `PHASE_10_PERFORMANCE_REPORT.md` 与 `docs/evidence/phase10d-perf.json` + 16 张 `phase10d-perf-*.png`。
- 发布前最终构建的 `phase10d-ci-local.log` 在 UI 修复后重新跑过（见 §6 发布记录）。

## 6. 发布记录（v1.3.0）

> 发布已完成回填：发布功能提交 `de73c8d`（含 10-D 代码修复、脚本、证据与报告），`phase/10-d-release` → `develop` **`f88e6ee`** → `main` **`517e4fa`**，annotated tag **`v1.3.0`**（tag 对象 `73f38c4` → `517e4fa`）；实际 CI/Pages/探针结果见 `PHASE_10_RELEASE_CHECKLIST.md` 与 `docs/evidence/phase10-pages-live.json`（`passed=true` 23/23）。

- 版本号：`package.json` / `package-lock.json` `1.3.0`；新增/更新 npm scripts：`e2e:phase10`、`experience:phase10a`、`perf:phase10b`、`visual:phase10`、`liveliness:phase10c`、`resources:phase10d`、`boot:phase10d`、`perf:phase10`、`integration:phase10d`、`pages:probe:phase10`。
- 发布流程：`phase/10-d-release` → `develop` → `main` → tag `v1.3.0` → push → 等待 `CI` 与 `Deploy Pages` → 运行 `scripts/pages-phase10-live-probe.mjs` 线上探针。
- 回填：发布 commit、tag 指向、Actions 运行 ID/结论、Pages 部署、探针通过数见 `PHASE_10_RELEASE_CHECKLIST.md`。
- 实际结果：`develop` CI run `52681032423` success（04:42:46Z→04:43:45Z）；`main` CI run `52681072933` success（04:43:05Z→04:43:50Z）；Deploy Pages run `52681072896` success（04:43:05Z→04:44:16Z）；线上探针 `passed=true` **23/23**（startedAt 2026-12-30T04:44:56.485Z，HTTP 200，无控制台/页面错误/失败请求，8 GLB 全 200，证据 `docs/evidence/phase10-pages-live.json` + 4 张截图）。

## 7. 阶段状态汇总

| 项 | 状态 | 证据等级 |
| --- | --- | --- |
| KI-41 归因（318.52 s / 112 检查点，平台期与 scope=0） | 已完成；剩余对象级命名观察 | 无头自动 + 本地数据 |
| KI-44 冷启动基线与安全评估 | 已完成重测；未改代码（保留原方案） | 有头自动 3 次中位 |
| 三域整合/画质/天气/Toast/NPC 对话/存档幂等 | 已完成（7/7） | 无头自动 |
| 历史回归（10/09/08/fallback/07d/06） | 已完成（12/30/16/pass/9/173） | 无头自动 |
| 手动存档 Toast 抢占修复 | 已完成并测 | 无头自动 + 单测/回归 |
| 首屏优化收益 | 未实施（无可靠收益，保留 Phase 09 原方案） | 有头自动测量 |
| KI-42 真人试玩 | **未完成，保持开放** | 外部验收项 |
| KI-43 Chrome/Firefox/Safari/移动端/低端设备 | **未完成，保持开放** | 外部验收项 |
| Phase 10 正式发布 v1.3.0 | 见 §6 与发布清单 | GitHub Actions + Pages + 探针 |

## 8. 新发现/遗留问题

- 新发现并修复：手动存档确认 Toast 被 3 条 good Toast 挤压不可见（无新增 KI 编号，已修复并回归）。
- 新观察：`resources-phase10d.mjs` 汇总键名 `detachedDomNodes` 口径实为 DOM 总节点数，已在报告澄清；后续脚本可改名 `totalDomNodes` 并另做 Heap Snapshot detached 统计。
- KI-46 湿地首次进入 200–430 ms 间歇停顿仍开放（10-B 已回退无收益预热）；KI-42/KI-43 开放；KI-45 已修复；KI-41 降级为对象命名观察；KI-44 观察项基线已更新。