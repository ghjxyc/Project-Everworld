# Phase 04-A 阶段报告 — 沉星渡湿地（v0.6.0 / 存档 v6）

- 报告日期：2026-12-29（Asia/Shanghai）
- 分支：`feature/phase04a-wetland`（基于 `develop`；大纲修订 `c799ae4` 已先合入 develop `4751768` / main `3b9b49f`）
- 版本：`package.json` 保持 `0.6.0`（大纲约定 Phase 04 全部完成后升 `0.7.0`）｜存档 `SAVE_VERSION = 6`｜快照版本 `phase04a-wetland`
- 阶段结论：**本地完整验证通过（VERIFIED 本地）；远程 CI 与 GitHub Pages 核验见 §8**

## 1. 范围与边界

**本阶段已实现（严格限定）**：沉星渡湿地地形、浅滩与水面、环境建筑、芦苇、古渡口、观测塔（落星台残塔）、第四座信标、3 个采集节点与沉星砂、扩展舆图、碰撞/统一水深/区域连通，以及必要的存档 v6 基础结构。

**本阶段明确未做（未提前开发）**：
- 04-B：湿地敌人变体（污泥/湿地游荡者、守塔哨兵队长）、确定性掉落、沉星砂强化 0–3、护符「渡灯坠」唯一制作/装备、熟练度里程碑与奖励。
- 04-C：NPC 分支对话与状态问候、2 条日常委托、5 处环境叙事 `E` 交互与 `lore:<id>` 经验。
- 湿地环境叙事物件（古渡口石碑、旧灯柱、搁浅沉船旁半截航簿、塔内铭牌与日志讲台）在 04-A 仅作为静态场景，不响应交互；存档 `wetland` 切片中 `loreRead/campCleared/captainDefeated/openedChests/dailyDrops` 仅为已清洗的基础占位，待 04-B/04-C 启用。

**用户确认的五项修订落地情况**：

| 修订 | 04-A 落地 |
| --- | --- |
| 1 旧存档兼容 | `parseSaveGame` v1–v5→v6 时原 `gateCompleted:true` 保留不降级（即使旧档只有部分旧信标也保留）；v6 当前档 `gateCompleted` 需三座星门信标全激活且原档 true；第四信标 `wetland` 不参与星门计数/完成。E2E 注入 v5 三信标完成档验证迁移后 `gateCompleted=true`、星门视觉完成、HUD「星门已苏醒」、第四信标未点亮；旧位置若在湿地保留。 |
| 2 熟练度成长 | 04-A **不改动** `proficiency.ts` 现有逐级加成；大纲 §4 已生成保留现有加成 + 新里程碑的完整 Lv1–Lv10 累计表并完成平衡检查；04-B 实现时以单测锁定。第四信标沿用既有 `beacon:<id>` +50 探索 XP（见 §3/§7）。 |
| 3 渡灯坠唯一性 | 属 04-B，04-A 未提前实现配方/物品；已在 `PHASE_04_OUTLINE.md` §2.4 与 `PHASE_04_REPORT.md` §3 固化规则。 |
| 4 水深判定 | `waterDepthAt` 为唯一水深来源：玩家涉水/减速/深水阻挡、地形甲板与结构偏移、联合边界投影、单测、舆图着色全部复用；阈值 `0.06 / 0.35 / 0.88` 与连续减速参考 0.95 集中配置；`deckHeightAt` 使甲板深度为 0。 |
| 5 文档同步 | `GAME_DESIGN_DOCUMENT.md` 头部版本适用说明与 §12 更新到 Phase 04-A（v0.6.0，存档 v6；04-B/C 未实施）；README、SAVE_SYSTEM、PERFORMANCE、CHANGELOG、TEST_REPORT、KNOWN_ISSUES、PROJECT_STATUS、TASK_BOARD、TECHNICAL_ARCHITECTURE、PROJECT_ROADMAP 同步。 |

## 2. 实现内容（按模块）

### 2.1 配置与关卡数据（`src/game/config.ts`）
- `WETLAND_BOUNDS`：x∈[-48,48]、z∈[64,120]；入口走廊 x∈[-13,13]、z∈[52,80]。
- `WETLAND_SPOTS`：entry(0,68)、pool(2,90)、ferry(-22,86)、ferryStele、ferryLamp、ferryLog、reeds(16,92)、camp(-10,102)、tower(34,108)、towerBeacon(28.5,108.5)、westPool(-38,98)。
- `WETLAND_DECKS`：古渡口栈桥 deckY 1.32；芦苇栈道 deckY 0.42。
- 6 条湿地 `PATHS`；`BEACONS` 新增第 4 座 `wetland`（落星台信标，颜色 0xa6efcf，交互半径 3.6，order 4）。
- 导出 `GATE_BEACON_IDS = ['grove','pool','ridge']`、`GATE_BEACON_COUNT = 3`、`isGateBeaconId()`。

### 2.2 地形、统一水深、联合边界与玩家（`src/game/terrain.ts`、`src/core/collision.ts`、`src/game/player.ts`）
- 湿地高度场：中心浅水潭、浅滩、7 个深水坑、POI/采集节点台地、入口走廊与旧区地形平滑衔接；导出 `wetlandMaskAt/wetlandHeightAt`。
- 统一水深：`walkableHeightAt` 合并地形/甲板/结构偏移，`waterDepthAt(x,z) = max(0, WATER_LEVEL - walkableHeightAt)`；`isDeepWater`、`waterSpeedMultiplier`、`WADE_START_DEPTH=0.06`、`SPRINT_MAX_DEPTH=0.35`、`MAX_WADE_DEPTH=0.88`、`WADE_SPEED_DEPTH_REF=0.95`、`WADE_SPEED_PENALTY=0.58`（连续减速）。
- `deckHeightAt` 增量合并两处湿地甲板；`structureOffsetAt` 入口石阶(0.12/0.06)与残塔地面(0.18)。
- 联合可行走区域：`isInPlayableRegion` / `clampToPlayableRegion`（旧圆 ∪ 走廊 ∪ 湿地矩形，含 1e-9 浮点容差）。
- `core/collision.ts` 新增 `resolveCircleMovementInBounds(x,z,dx,dz,radius,colliders,projectBounds)`，保留旧 `resolveCircleMovement`。
- `player.ts` 以 `clampToPlayableRegion` 作为 projector，接入统一 `waterDepthAt`：轻微涉水减速、>0.35 禁冲刺、>0.88 深水阻挡。

### 2.3 世界与水面（`src/game/world.ts`、`src/game/sky.ts`）
- 地形网格扩为 176×216（184×226 段），远山环南移留出湿地，不回归旧区。
- `sky.ts` 抽出水面片元 shader；新增独立湿地水面 `sunken-wetland-water`（共享时间/颜色/太阳方向 uniform，湿地边缘 alpha 渐隐）。

### 2.4 湿地建筑（`src/game/structures.ts`）
- 修复星门只取三座 gate beacon；新增 `createWetlandStructures(scene, colliders)` 统一挂 root 后一次 `bakeStaticGroup` 成 `wetland-structures` 9 个合并网格：
  - 入口：石阶、矮墙、半塌牌坊；
  - 古渡口：石铺、栈桥、断板、搁浅沉船、石碑、旧灯柱、半截航簿；
  - 芦苇荡栈道（与 `WETLAND_DECKS` 对齐）；
  - 沉星营地：棚屋、火塘、箱桶、晾架、残旗杆；
  - 落星台空心残塔：16 列石块留西门、可进入、塔内铭牌与日志讲台、外部落石；配套碰撞；
  - 西侧苇塘木桩标记。

### 2.5 植被（`src/game/nature.ts`）
- `wetland-reeds` 680 簇 InstancedMesh，合并几何约 44 三角形/簇（3 开口 4 边茎 + 2 开口穗 + 2 交叉平面叶）；`wetland-sedge` 3600 簇 InstancedMesh；保留原镜池芦苇与旧区植被结果。

### 2.6 采集节点与物品（`src/game/lifeData.ts`、`src/game/items.ts`）
- `herb-4` 芦苇星辉草（18,91，`starlight-grass`×1，16 s，半径 2.25）；
- `ore-3` 浅滩沉星砂（26,99，`sunken-sand`×1，24 s）；
- `ore-4` 西塘沉星砂（-38,98，`sunken-sand`×1，24 s）；
- 新物品 `sunken-sand`「沉星砂」（icon `ore`，堆叠 20，不可使用/装备/制作，`baseQuantity 1`）。未做强化配方或掉落。

### 2.7 舆图（`src/game/minimap.ts`）
- 世界中心 (0,26)、`MAP_RADIUS_WORLD=122`；导出纯函数 `isMinimapRevealed`、`classifyMinimapWater`、`sampleMinimapColor`。
- 水域着色复用 `waterDepthAt` 与 `MAX_WADE_DEPTH`（浅滩青蓝→深水暗蓝灰连续渐变；干地/甲板不染水色）；新增 ferry/tower/camp/entry 地标；绘制两处湿地甲板；N 指北保持，外圈新增目标方向小箭头；beacons 与 objective ping 保持。

### 2.8 星门语义拆分（`src/game/progression.ts`）
- `GATE_BEACONS` 仅三座；`getActivatedBeaconCount`/`areAllBeaconsActivated`/`getObjective`/`getNearestUnactivatedBeacon` 全部只用三座；`beacon:wetland` 可激活且不改变星门目标。HUD 进度仍 0/3→回到北侧星门→星门已苏醒。

### 2.9 存档 v6 与状态/编排（`src/game/save.ts`、`state.ts`、`app.ts`）
- `SAVE_VERSION=6`；`SaveWetland{visited,loreRead,campCleared,captainDefeated,openedChests,dailyDrops}`、`createInitialWetland`、`sanitizeWetland`（白名单 `WETLAND_LORE_IDS=[]`、`WETLAND_CHEST_IDS=['wetland-camp','captain-cache']`，daily 跨日重置）。
- `parseSaveGame` 接受 v1–v6；player 先夹取 x∈[-74,74]/z∈[-70,122] 再 `clampToPlayableRegion(x,z,PLAYER_RADIUS)`（旧档位于湿地的坐标保留并修正到合法点）。
- `gateCompleted`：v1–v5 原 true 保留不降级；v6 需三座星门信标全激活且原档 true；`wetland` 不参与。
- `state.ts` 接入 wetland 切片；`app.ts` 初始化/读档/持久化 wetland、主循环首次进入湿地边界写 `visited=true`、快照版本 `phase04a-wetland`、状态行与标题摘要改用 `getActivatedBeaconCount / GATE_BEACON_COUNT`、星门交互/目标/最近信标用 GATE 口径、第四信标独立 toast「落星台的信标重新亮起…」、debug snapshot 含 `state.wetland`。

## 3. 关键设计决策与取舍

1. **第四信标经验沿用既有事件**：激活 `beacon:wetland` 走通用 `beacon:<id>` +50 探索 XP，可触发探索熟练度升级（E2E 观测到 Lv.2）；04-A 未新增里程碑/成长奖励，符合阶段边界；是否在 04-B 保留/调整该事件见 `PHASE_04_REPORT.md` §3 与 KI-29，等待用户确认。
2. **芦苇几何为预算让步**：首轮有头采样 idle 938,598 三角形超出大纲上限 878,000；未降低验收上限，而是将芦苇合并几何优化至约 44 三角形/簇并把簇数定为 680，复测 870,598（余量约 7,402）。该余量已写入 04-B 风险。
3. **水深判定统一**：不只是玩家手感调整，而是让地形甲板、结构偏移、联合边界、单测与舆图着色共享 `waterDepthAt`，避免四套阈值漂移。
4. **旧档坐标兼容**：v5 档 `player` 坐标夹取范围扩到新区（含湿地），再投影回联合可行走区域，避免旧档玩家若位于扩展范围被拉回旧圆。
5. **版本保持 0.6.0**：按大纲约定 `0.7.0` 在 Phase 04 全部完成时升级；04-A 用快照版本 `phase04a-wetland` 与 schemaVersion 6 标识。
6. **环境叙事物件仅静态**：为保证 04-A 边界清晰，石碑/灯柱/航簿/塔内铭牌与讲台可被看见但不响应 `E`；交互与 `lore:<id>` 留 04-C。

## 4. 验收标准对照（大纲 §7 的 04-A 条目）

| 验收点 | 结果 | 证据 |
| --- | --- | --- |
| 湿地高度/入口缓坡连通/深水 `>0.88` 阻挡/旧区地形回归 | PASS | `tests/wetland.test.ts`；旧 `terrain` 等测试；E2E 真实 `W` 键与深水阻挡（z=75.52 被挡） |
| 统一水深（wading/speed/甲板深度 0/舆图阈值） | PASS | `tests/wetland.test.ts` 阈值顺序/连续减速/甲板深度/全网格舆图一致性；E2E 浅滩 speed=3.8、栈道 y=0.42 不涉水 |
| 碰撞联合区域（旧圆 ∪ 走廊 ∪ 湿地矩形、越界投影） | PASS | `tests/collision.test.ts` 自定义 projector + `tests/wetland.test.ts` 投影/连通 BFS |
| 第四信标与星门隔离语义 | PASS | `tests/progression.test.ts` 6 项；E2E 激活湿地信标后 HUD 仍 0/3、`gateCompleted=false`、星门视觉 0 |
| v5→v6 保留 `gateCompleted` 与三信标、v1–v4 迁移回归、v6 篡改清洗 | PASS | `tests/save.test.ts` 24 项；E2E 注入 v5 完成档迁移 + 篡改 v6 清洗 |
| 采集节点/沉星砂/舆图/结构偏移/静态合批不变量 | PASS | `tests/wetland.test.ts`、`tests/inventory.test.ts`；E2E 采集与刷新 |
| 真实浏览器 E2E 26 项 + 截图/JSON `phase04a-*` | PASS | `docs/evidence/phase04a-e2e.json`、13 张 `phase04a-e2e-*.png` |
| 历史回归 173/173、旧证据不覆盖 | PASS | `docs/evidence/phase04a-regression.json`、43 张 `phase04a-reg-*.png`；历史 `phase02/03a/03b/03c/03d/04-*` 未改 |
| 有头性能：湿地 Draw Calls ≤933、三角面 ≤878k、长跑 | PASS（结构指标）；Heap 观察 | `docs/evidence/phase04a-perf-after.json`：idle 833 calls / 870,598 tris、wetland 216 / 338,266、Heap +5.64 MB（KI-27）、GPU null |
| 文档同步 | PASS（本地） | 本报告及 README/GDD/SAVE_SYSTEM/PERFORMANCE/CHANGELOG/TEST_REPORT/KNOWN_ISSUES/PROJECT_STATUS/TASK_BOARD/TECHNICAL_ARCHITECTURE/PROJECT_ROADMAP/PHASE_04_REPORT |

## 5. 真实测试环境与数据

- 环境：Microsoft Windows 11 家庭版 中文版 10.0.26200；PowerShell 7.6.4；Node v22.23.2；npm 10.9.8；Microsoft Edge 159.0.4402.78；CPU 13th Gen Intel Core i9-13900HX；RAM 15.7 GB；GPU NVIDIA GeForce RTX 5060 Laptop GPU（ANGLE D3D11，另有 Intel UHD 与 Virtual Display Driver 适配器）；工作目录 `E:\开放世界`。
- 证据时间（UTC，来自 JSON）：E2E 12/29/2026 11:14:54；有头性能 11:17:14；全量回归 11:22:37（最终 `npm run ci` 见下）。
- 单元测试：**19 文件 / 205 项通过**（03-D 为 18 / 186；新增 `wetland.test.ts` 13、collision +1、progression +2、save +3，inventory 更新集合断言）。
- 静态检查/构建：`npm run lint` 0 错误 0 警告；`npm run typecheck` 0；`npm run build` 成功。产物：`three-vendor` 594.90 kB / gzip 144.84 kB（Node zlib）+ 应用 284.94 kB / gzip 98.08 kB + CSS 34.69 kB / gzip 8.31 kB；Vite 报告 gzip vendor 146.43 / app 98.94 / CSS 8.44（口径不同，不混用）。
- 无头 E2E（1600×900）：26/26，`consoleErrors=[]`；覆盖新开局/快照、真实 `W` 走入湿地入口、芦苇栈道干地、浅滩涉水减速、深水阻挡、第四信标独立激活、采集/存档/刷新、v5 完成旧档迁移、篡改 v6 清洗。
- 全量回归（1440×900）：173/173，`consoleErrors=[]`；唯一断言适配为资源节点 7→10。
- 有头性能（1920×1080、dpr 1、可见 Edge）：
  - `sceneLoadMs=2296.8`、`wallTimeToPlayingMs=5076`；
  - idleOverview：Draw Calls **833**（上限 933，03-D 811）、Triangles **870,598**（上限 878,000，03-D 763,728；首轮 938,598 经优化后回落）；可见拆解 `wetland-structures` 9 网格 4,240 tris、`wetland-reeds` 680、`wetland-sedge` 3600、`sunken-wetland-water` 2 tris；
  - wetlandTraversal（9 s）：fps 229.6、frameMsAvg 4.17、cpuFrameMsAvg 1.07、renderMsAvg 0.87、Draw Calls 216、Triangles 338,266；
  - 其余阶段 fps 221–240（240 Hz vsync 量化，不宣称提升）；
  - longRun 62 s：Heap 前半均值 26.82 MB → 后半 32.46 MB，差 **+5.64 MB**（范围 22.85–46.06 MB，多次锯齿回落，非单调增长；高于 03-D，列为 KI-27）；
  - `gpuFrameMs=null`（`gpuTimerSupported=false`）、`gpuMemoryMb=null`（WebGL 无可靠显存接口）；
  - `outlineBudgets.idleWithinBudget=true`、`wetlandWithinBudget=true`；`consoleErrors=[]`。
- **未能测量的指标**：GPU 帧时间/显存；低端 GPU/核显；Firefox/Safari/移动端；≥3 分钟内存泄漏曲线；首屏加载分段归因；真人完整试玩；04-B/04-C 内容（未实现）。均不估算、不编造。

## 6. Git 提交与代码审查

- 大纲先行提交：`feature/phase04-outline-revision` `c799ae4` → `develop` `4751768` → `main` `3b9b49f`（已完成）。
- 04-A feature 提交记录、diff 审查与密钥扫描结果：**见 §6.1（提交后回填实际 hash）**。
- 代码审查重点（实际检查项）：
  - `app.ts` wetland 初始化/读档/持久化/首次进入 `visited` 与快照；
  - `structures.ts` 星门 gateBeacons 只取三座、`createWetlandStructures` 合批后无每帧动态对象；
  - `minimap.ts` 纯函数封装与背景逐像素烘焙仅启动时一次；
  - `nature.ts` 芦苇合并几何约 44 tris/簇与 InstancedMesh 数量；
  - `save.ts` `gateCompleted` 版本兼容（v1–v5 不降级、v6 需三座星门全激活）、`sanitizeWetland` 与坐标投影；
  - 证据只增不改：历史 `phase03b/03c/03d/04-*` 与旧脚本无修改。
- 审查结论：**通过（无阻断问题）**；观测项：Heap +5.64 MB（KI-27）、第四信标沿用既有 `beacon:<id>` XP（KI-29）、启动时间/舆图烘焙开销（KI-30）已记录，不阻断本阶段。

### 6.1 提交前检查与提交清单

- `git diff --cached --check`：退出码 0（仅 CRLF→LF 提示，无空白错误）。
- 密钥模式扫描（`ghp_` / `github_pat_` / `sk-` / `AKIA` / `PRIVATE KEY`）：暂存区 106 个文件（非 PNG/JSON 全文扫描）**无匹配**；不含 `.env`、令牌或个人凭证。
- 提交：feature 分支 `caa06de75f2a8b9bb456ef7c5cc8c45183387077`（`feat(phase04a): add Sunken Wetland, unified wading, fourth beacon and save v6`，106 files）；合并 `develop` `14b35a4dc434c81deb4be76727849a6b7e358661`；合并 `main` `91f900a7d7794ce158229e07de23e427228226a5`。
- 收尾文档/线上探针记录另作纯文档提交（不修改已验证游戏代码/历史证据），其远程 CI 结果见 §8。

## 7. 已知限制与遗留问题

1. **KI-27**：62 s 长跑 Heap 前后半均值 +5.64 MB，虽锯齿无单调上升但高于 03-D；04-B 性能采样延长至 ≥180 s 复核。
2. **KI-28**：湿地环境叙事物件不响应 `E`；无敌人/掉落/宝箱开启/日常委托/对话分支——属阶段边界，留 04-B/04-C。
3. **KI-29**：第四信标沿用既有 `beacon:<id>` +50 探索 XP 并触发探索升级提示；需在 04-B 确认是否保留或调整事件表。
4. **KI-30**：`wallTimeToPlayingMs` 5076 ms（03-D 5213 ms 左右波动），舆图逐像素烘焙为主要新增启动开销但未做分段 A/B 归因。
5. **KI-31**：`smoke:phase03d`/`regression:phase03d`/`perf:phase03d` 保留为历史入口，断言旧快照/schema 5 不再作为门禁；当前门禁为 `smoke`/`regression`/`perf`。
6. **三角面余量**：idle 870,598 / 上限 878,000（余量约 7,402），04-B 新增敌人/素材需优先复用几何并纳入硬预算。
7. **未验证矩阵**：低端/核显、Firefox、Safari、移动端、真人试玩、≥3 分钟内存曲线均未验证（KI-05/KI-11）。

## 8. 远程 CI、合并与 GitHub Pages 核验

**状态：已完成并核验（2026-12-29，Asia/Shanghai）**。

- feature `feature/phase04a-wetland` 推送 SHA：`caa06de75f2a8b9bb456ef7c5cc8c45183387077`（`caa06de`），`git ls-remote` 一致。
- `feature/phase04a-wetland` → `develop` `--no-ff` 合并提交：`14b35a4dc434c81deb4be76727849a6b7e358661`（`14b35a4`），推送后 `ls-remote` 一致。
- Actions **CI #31**（run `52511433084`，push，develop `14b35a4`）：**completed / success**，54 s（verify job 8 steps success）。
- `develop` → `main` `--no-ff` 合并提交：`91f900a7d7794ce158229e07de23e427228226a5`（`91f900a`），推送后 `ls-remote` 一致。
- Actions **CI #32**（run `52511636765`，push，main `91f900a`）：**completed / success**，32 s。
- Actions **Deploy to GitHub Pages #4**（run `52511636812`，push，main `91f900a`）：**completed / success**，49 s。
- 线上 Pages 实测（`https://ghjxyc.github.io/Project-Everworld/`，无头 Edge 1440×900，`scripts/pages-phase04a-live-probe.mjs`，`startedAt=2026-12-29T11:35:56.814Z`）：
  - `httpStatus=200`，`title="Project Everworld · 星岚驿"`，`consoleErrors=[]`，`failedRequests=[]`；
  - 标题 → 点击开始 → `mode=playing`，`version=phase04a-wetland`，`schemaVersion=6`，玩家 (0,35)，`activatedBeacons=[]`，`wetland.visited=false`，HUD `#objective-title` =「唤醒星辉信标（0 / 3）」，画布 1440×900；
  - 9 项检查全部通过 `passed=true`；证据 `docs/evidence/phase04a-pages-live.json` + `phase04a-pages-live-title.png`、`phase04a-pages-live-playing.png`（新前缀，不覆盖旧 `phase04-pages-live-*`）。
- 敏感信息：提交内容不含 API Key/令牌/个人凭证；`.env` 未提交；REST/ git 操作经本地代理，不泄露 token。
- 备注：推送后收尾文档/线上探针（`scripts/pages-phase04a-live-probe.mjs`、`docs/evidence/phase04a-pages-live.*`）作为纯文档/探针提交合入 `main` 并快进同步 `develop`；该次提交不修改游戏代码与历史证据，其触发的最终 CI/Pages 结果在最终阶段回复中如实报告。

## 9. 结论与下一步

- Phase 04-A 本地全部验收项已真实执行并通过，阶段边界严格维持，未提前开发 04-B/04-C。
- 下一步：完成代码审查收尾、提交并合并推送 → 核验远程 CI 与 GitHub Pages 新构建（回填 §8）→ 向用户提交本报告与 `PHASE_04_REPORT.md` §3 的 04-B 具体实施方案/风险/建议，**等待用户确认后再进入 04-B**。