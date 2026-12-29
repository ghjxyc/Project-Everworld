# Project Status

- 更新时间：2026-12-29（Asia/Shanghai）
- 当前阶段：**Phase 04-A — 沉星渡湿地（Phase 04 第 1 子阶段）**
- 阶段状态：**VERIFIED（本地完整验证 + 已推送 GitHub、合并 develop/main，远程 CI #31/#32 与 Deploy Pages #4 成功，GitHub Pages 新构建线上探针通过；详见 `PHASE_04A_REPORT.md` §8）**
- 当前版本：`0.6.0` ｜ 存档：`SAVE_VERSION = 6` ｜ 快照版本：`phase04a-wetland`
- 可玩状态：**是**。`npm run dev` / `npm run preview` / GitHub Pages 可游玩星岚驿完整垂直切片 + 沉星渡湿地：旧区探索/信标/星门、战斗/营地、采集/背包/制作/使用/休息、时钟/昼夜/3 NPC/3 委托、3 条熟练度成长线、双槽装备与确定性词缀，以及湿地地形/浅滩/水面/环境建筑/芦苇/古渡口/残塔/第四信标/3 采集节点/扩展舆图/统一水深与碰撞/存档 v6（兼容 v1–v5 迁移）；04-B/04-C 未实施。

## Phase 04-A 已完成并验证（本地）

| 项目 | 状态 | 证据 |
| --- | --- | --- |
| 大纲与版本同步：`PHASE_04_OUTLINE.md` v0.7.0-r1（含五项修订与 §4 Lv1–Lv10 累计表）、`GAME_DESIGN_DOCUMENT.md` 版本适用说明；先行提交 `c799ae4` → develop `4751768` → main `3b9b49f` | `VERIFIED` | 见 `PHASE_04_OUTLINE.md`、`PHASE_04_REPORT.md` §1–2 |
| 配置与关卡数据：`WETLAND_BOUNDS` / `WETLAND_SPOTS` / `WETLAND_DECKS`、6 条湿地路径、第 4 座信标 `wetland`（独立于星门）、`GATE_BEACON_IDS` / `GATE_BEACON_COUNT=3` | `VERIFIED` | `src/game/config.ts`；`tests/wetland.test.ts` 13 项中的信标隔离/POI/路径断言 |
| 地形/统一水深/联合边界：湿地高度场（中心浅潭、浅滩、7 深水坑、POI 台地）、`wetlandMaskAt/wetlandHeightAt`、`waterDepthAt`、`waterSpeedMultiplier`、`isDeepWater`、`deckHeightAt`、`structureOffsetAt`、`isInPlayableRegion/clampToPlayableRegion`；`canMoveTo` 联合边界；`player.ts` 连续减速/禁冲刺/深水 0.88 m 阻挡 | `VERIFIED` | `src/game/terrain.ts`、`src/game/player.ts`、`src/core/collision.ts`；湿地单测与 E2E 真实 `W` 键/栈道/浅滩/深水阻挡 |
| 世界与水面：地形扩为 176×216（184×226 段）并南移远山；湿地水面 `sunken-wetland-water` 独立网格共享波光/颜色/太阳 uniform | `VERIFIED` | `src/game/world.ts`、`src/game/sky.ts`；`phase04a-e2e-wetland-entry.png` 等 |
| 湿地建筑：`createWetlandStructures` 一次 `bakeStaticGroup` 合批为 `wetland-structures` 9 个合并网格（入口石阶/矮墙/半塌牌坊、古渡口石铺/栈桥/断板/搁浅沉船/石碑/旧灯柱/半截航簿、芦苇荡栈道、沉星营地棚屋/火塘/箱桶/晾架/残旗杆、落星台空心残塔/塔内铭牌与讲台/落石、西侧苇塘木桩与碰撞） | `VERIFIED`（本地） | `tests/wetland.test.ts`（偏移/合批）、`structureOffsetAt` 单测、E2E 截图与性能拆解 |
| 植被：`wetland-reeds` 680 簇 InstancedMesh（合并几何约 44 三角形/簇）+ `wetland-sedge` 3600 簇；旧植被不变 | `VERIFIED`（本地，视觉待人工体验） | `src/game/nature.ts`；`phase04a-perf-after.json` 可见拆解 |
| 采集与素材：`herb-4` 芦苇星辉草（18,91，星辉草×1，16 s）、`ore-3` 浅滩沉星砂（26,99）、`ore-4` 西塘沉星砂（-38,98，沉星砂×1，24 s）；物品 `sunken-sand` 沉星砂（堆叠 20） | `VERIFIED` | `tests/wetland.test.ts`、`tests/inventory.test.ts`；E2E 采集与刷新恢复 |
| 舆图：中心 (0,26)、半径 122、`isMinimapRevealed/classifyMinimapWater/sampleMinimapColor`、水深着色复用 `waterDepthAt/MAX_WADE_DEPTH`、两处甲板、4 个新地标、目标方向外圈小箭头、N 指北 | `VERIFIED` | `src/game/minimap.ts`；`tests/wetland.test.ts` 阈值一致性；E2E 截图 |
| 星门语义拆分：`beacon:wetland` 独立激活与 toast，不改变星门 0/3 目标/最近信标/星门完成；三座星门保持 `grove/pool/ridge` | `VERIFIED` | `src/game/progression.ts`；`tests/progression.test.ts` 6 项；E2E 激活湿地信标后 HUD 仍「唤醒星辉信标（0 / 3）」 |
| 存档 v6：`SAVE_VERSION=6`、`wetland` 基础切片与清洗（`visited/loreRead/campCleared/captainDefeated/openedChests/dailyDrops`）、v1–v6 迁移、`gateCompleted` 旧档不降级（v1–v5 原 true 保留；v6 当前档要求三座星门全激活）、旧档坐标若位于湿地保留、联合区域夹取 | `VERIFIED` | `src/game/save.ts`；`tests/save.test.ts` 24 项；E2E v5 完成星门旧档迁移/刷新/篡改清洗 |
| 单元测试 | `VERIFIED` | **19 文件 / 205 项**通过（03-D 18 / 186） |
| 静态检查 / 类型 / 构建 | `VERIFIED` | ESLint 0 错误 0 警告；`tsc --noEmit` 0；Vite Build 成功 |
| Phase 04-A E2E（无头 Edge 1600×900） | `VERIFIED` | `scripts/browser-phase04a-e2e.mjs` **26/26** 通过，`consoleErrors=[]`；`docs/evidence/phase04a-e2e.json` + 13 张 `phase04a-e2e-*.png` |
| 全量回归（无头 Edge 1440×900） | `VERIFIED` | `scripts/browser-phase04a-regression.mjs` **173/173** 通过，`consoleErrors=[]`；`docs/evidence/phase04a-regression.json` + 43 张 `phase04a-reg-*.png`；旧 `phase03b/03c/03d-*` 脚本与证据未修改 |
| 有头 1080p 性能采样 | `VERIFIED`（结构指标） | `scripts/perf-phase04a.mjs` 8 阶段（含湿地 9 s、长跑 62 s）；idle Draw Calls **833**（上限 933）、Triangles **870,598**（上限 878,000；首轮 938,598 经芦苇优化回落）；wetlandTraversal 216 calls / 338,266 tris；Heap 前后半均值 +5.64 MB（锯齿，列为观察项 KI-27）；`gpuFrameMs/gpuMemoryMb=null`；`phase04a-perf-after.json` + 9 张截图 |
| 文档 | `VERIFIED`（本地） | `PHASE_04A_REPORT.md`、`PHASE_04_REPORT.md`、GDD §12、README、CHANGELOG、`docs/SAVE_SYSTEM.md`、`docs/PERFORMANCE.md`、TEST_REPORT、KNOWN_ISSUES、PROJECT_STATUS、TASK_BOARD、TECHNICAL_ARCHITECTURE、PROJECT_ROADMAP |
| 远程 CI / GitHub Pages | `VERIFIED` | feature `caa06de`；develop 合并 `14b35a4`（CI #31 run `52511433084` success 54 s）；main 合并 `91f900a`（CI #32 run `52511636765` success 32 s；Deploy Pages #4 run `52511636812` success 49 s）；线上探针 `docs/evidence/phase04a-pages-live.json` + 2 张截图 `passed=true`（`phase04a-wetland` / schema 6 / HUD 0/3 / 控制台 0 错） |

## 关键实测数据（Phase 04-A）

### 无头 Edge（功能/回归，不作实机性能结论）

- E2E 26/26：新开局快照 `phase04a-wetland`、三信标 0/3；真实 `W` 从旧区 `(0,54)` 走入湿地 `(0,69.22)` 并写 `visited`；芦苇荡栈道 `(12.2,91)→(17.88,94.07)` 全程 `y=0.42` 不涉水；浅滩 `wading=true`、速度 3.8 m/s；深水坑前 `(10,75.52,y=-1.03)` 速度 0 被挡；落星台信标激活后 `activatedBeacons=['wetland']`、`gateCompleted=false`、HUD 仍 0/3、星门视觉 0；`herb-4`→星辉草×1、`ore-3`→沉星砂×1；保存 `schemaVersion=6` 刷新恢复；注入 v5 三信标 `gateCompleted:true` 旧档迁移为 v6、星门完成/三信标视觉/装备/熟练度/旧位置保留、第四信标 0、HUD「星门已苏醒」、岑岚可对话；再点亮第四信标不改变 `gateCompleted`；篡改 v6 清洗符合预期。
- 全量回归 173/173：保留 Phase 02/03-A/B/C/D 全部主线，唯一断言适配为资源节点 7→10。

### 有头 Edge 159.0.4402.78、1920×1080、dpr 1、RTX 5060 Laptop（ANGLE D3D11）

| 指标 | 03-D after（对照） | 04-A after | 大纲上限 | 说明 |
| --- | ---: | ---: | ---: | --- |
| `sceneLoadMs` / `wallTimeToPlayingMs` | 3912 / 5213 | 2296.8 / 5076 | — | 加载耗时有波动，未做严格 A/B 归因（KI-30） |
| 默认视角 Draw Calls | 811 | **833** | ≤933 | +22，结构合批生效 |
| 默认视角 Triangles | 763,728 | **870,598** | ≤878,000 | 首轮 938,598 超限后优化芦苇几何/数量回落，余量约 7,402 |
| 湿地遍历阶段（9 s） | — | fps 229.6、frameMsAvg 4.17、CPU 1.07、render 0.87、Draw Calls 216、Triangles 338,266 | — | 真实键鼠穿行栈道/古渡口/浅滩/营地/残塔 |
| 长跑 62 s Heap 前后半均值差 | +0.23~+1.46 MB | **+5.64 MB**（22.85–46.06 MB 锯齿） | — | 高于 03-D，如实列为 KI-27 待更长复核 |
| `gpuFrameMs` / `gpuMemoryMb` | `null` | `null` | — | 接口不可得，不估算 |
| JS 产物 | vendor 594.90 / gz 144.84 + app 263.25 / gz 90.51 | vendor 594.90 / 144.84 + app 284.94 / gz 98.08 + CSS 34.69 / 8.31（Node zlib） | — | Vite 报告 gzip app 98.94 / CSS 8.44 / vendor 146.43 |

## GitHub 状态

- 账户：`ghjxyc`；仓库：`ghjxyc/Project-Everworld`（Public）；Pages：`https://ghjxyc.github.io/Project-Everworld/`
- 大纲修订基线：`feature/phase04-outline-revision` `c799ae4` → `develop` `4751768` → `main` `3b9b49f`
- Phase 04-A 分支：`feature/phase04a-wetland`（基于 `develop`）
- 远程核验记录（2026-12-29，Asia/Shanghai，详见 `PHASE_04A_REPORT.md` §8）：
  - feature 推送 `caa06de`（`caa06de75f2a8b9bb456ef7c5cc8c45183387077`），`ls-remote` 一致。
  - 合并 `feature/phase04a-wetland` → `develop`：`--no-ff` 合并提交 `14b35a4`（`14b35a4dc434c81deb4be76727849a6b7e358661`）；Actions **CI #31**（run `52511433084`，push）**success** 54 s。
  - 合并 `develop` → `main`：`--no-ff` 合并提交 `91f900a`（`91f900a7d7794ce158229e07de23e427228226a5`）；Actions **CI #32**（run `52511636765`）**success** 32 s；**Deploy to GitHub Pages #4**（run `52511636812`）**success** 49 s。
  - GitHub Pages 线上探针（无头 Edge 1440×900，`scripts/pages-phase04a-live-probe.mjs`，`startedAt=11:35:56Z`）：http 200、`phase04a-wetland`、schema 6、进入 playing、HUD「唤醒星辉信标（0 / 3）」、`consoleErrors=[]`、`failedRequests=[]`、`passed=true`；证据 `phase04a-pages-live.json` + 2 张截图（旧 `phase04-pages-live-*` 未覆盖）。
  - 本机直连 github.com:443 超时，git push/ls-remote 与 REST API 经本地代理 `http://127.0.0.1:10808`；不使用强制推送。
- 敏感信息：新增代码/脚本/证据/文档不含 API Key、密码、令牌或个人凭证；提交前执行 `git diff --cached --check`（退出 0）与密钥模式扫描（无匹配）；`.env` 未提交。

## Phase 03-D 历史摘要（v0.6.0，已归档）

- 三线熟练度 Lv.1–10（`proficiency.ts`）、双槽装备与确定性词缀（6 装备 + 6 配方）、存档 v5、静态刚体合批（Draw Calls 1166→811）、`three-vendor` 分包、62 s 长跑；18 文件 186 单测、E2E 88/88、回归 173/173、三份有头性能证据；develop `6118a63`（CI #19 success）、main `2850eb1`（CI #20 success）。详见 `PHASE_03D_REPORT.md`。

## 已锁定的项目约束

- 五项正式设计：E/E/B/A/D（全面融合开场、全面融合核心、完整区域首发、键鼠优先 PC 浏览器、全面高品质）。
- Phase 04 大纲 v0.7.0-r1 确认的五项修订：旧档 `gateCompleted` 不降级；保留既有熟练度逐级加成并叠加 04-B 里程碑（Lv1–Lv10 累计表为基线）；渡灯坠全局唯一且丢失后可经生活 Lv10 配方 `recipe-ferry-charm` 重制（04-B 实现）；统一水深计算/碰撞/涉水速度/舆图；GDD 版本说明同步。
- 阶段边界：04-A 只做湿地地形/水面/建筑/芦苇/古渡口/残塔/第四信标/采集节点/舆图/碰撞/连通/必要存档基础；不做 04-B 敌人掉落、装备强化、成长奖励，不做 04-C NPC 分支、日常委托、环境叙事交互。
- 证据只增不改：历史 `phase02/03a/03b/03c/03d/04-*` 证据不覆盖；04-A 新证据前缀 `phase04a-*`。
- 真实记录测试环境/数据/未测指标/遗留问题；不编造结果，不降低验收标准，不改既定设计方向。

## 技术债务（当前真实状态）

- **长跑 Heap**：04-A 62 s 前后半均值 +5.64 MB，时间线锯齿回落，无持续单调增长，但高于 03-D；04-B 需延长至 ≥3 分钟并复核（KI-27）。
- **三角面余量小**：idle 870,598 / 上限 878,000（余量 7,402）；04-B 敌人/素材必须严控顶点数、实例与合批。
- **GPU 帧时间/显存不可得**、**仅 Edge + RTX 5060 Laptop 单硬件**、<strong>无人工完整试玩</strong>（KI-05/KI-11）。
- **首屏加载与舆图烘焙开销**：`wallTimeToPlayingMs` 约 5.1 s，未做分段计时/缓存优化（KI-30）。
- **内容边界**：湿地无敌人/掉落/宝箱开启/环境叙事交互/日常委托（KI-28）；第四信标沿用既有 `beacon:<id>` +50 XP 事件需在 04-B 明确（KI-29）。
- **程序化美术 / 无音频资产**：继续程序化几何与 WebAudio 合成（KI-06）；`assetPipeline.ts` 仍为预备架构。

## 下一步

- Phase 04-A 已合并并部署到 GitHub Pages（v0.6.0 / Phase 04-A 构建，存档 v6）；线上探针通过。
- 向用户提交 Phase 04-A 完整阶段报告与 Phase 04-B 具体实施方案（湿地游荡者/守塔哨兵队长、确定性掉落、沉星砂强化 0–3、渡灯坠唯一制作/装备、熟练度里程碑与奖励、存档 v6 增量/兼容、性能与验证计划、风险与建议），**等待用户确认后再进入 04-B**。