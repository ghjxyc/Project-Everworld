# Project Everworld — Phase 07-A 执行前审计（Starfall Settlement Expansion & Third Region Pre-production）

- 审计日期：2026-12-30（Asia/Shanghai）
- 基线版本：`v0.9.0`（Phase 06 最终交付）｜存档 `SAVE_VERSION = 6`｜快照 `phase06-visual`
- 仓库：<https://github.com/ghjxyc/Project-Everworld> ｜ develop 基线：`a097f35` ｜ 线上：<https://ghjxyc.github.io/Project-Everworld/>
- 工作分支：`phase/07-a-life-circle`（基于 `origin/develop`）

> 说明：本审计在 Phase 06 正式交付之后、Phase 07 实现之前/期间完成，结论均来自当前仓库实际文件（`GAME_DESIGN_DOCUMENT.md`、`ART_PIPELINE.md`、`docs/PERFORMANCE.md`、`KNOWN_ISSUES.md`、`CHANGELOG.md`、`README.md`、`TEST_REPORT.md`、`PHASE_06_FINAL_REPORT.md`、`src/game/*`、`tests/*`、`scripts/*`），不依赖对旧版本的猜测。

## 1. 当前真实项目状态

- **版本/发布**：`package.json` 为 `0.9.0`；Git 标签 `v0.9.0`；main 合并 Phase 06 最终文档 `d5a3f5c`（develop `a097f35`）。GitHub Actions 最近 CI #50–#55 均为 success，Deploy Pages #13–#15 success；Phase 06 线上探针 16/16。
- **技术栈**：TypeScript + Vite + Three.js / WebGL2；原创 GLB 由零依赖 `tools/assetgen/` 生成（`npm run assets:build`），GitHub Actions 构建并部署 GitHub Pages。
- **已发布内容**：两片区域（星岚驿 Xinglan Crossing、沉星渡湿地 Sunken Star Crossing Wetland）；第三人称移动/相机、连段战斗/翻滚/体力、敌人 AI（游荡者/星辉哨兵/湿地游荡者/哨兵队长）、背包/采集/制作/装备/成长/熟练度、NPC 四时段日程/对话/分支/任务、昼夜、信标/星门、环境叙事、日常委托、宝箱、存档 v6 与 v1–v6 迁移、GLB 资产管线与程序化 fallback、性能采样、自动化测试与 Pages 部署。
- **原创 GLB（Phase 06 基线 5 个）**：`traveler-rigged.glb`（2,960 tris / 14 clip）、`wetland-reed-cluster.glb`（98 tris）、`wetland-stone-lantern.glb`（456 tris）、`npc-keeper.glb`（2,788 tris / 23 骨骼 / 5 clip：Idle,Walk,Talk,Turn,Rest）、`mire-marauder.glb`（2,320 tris / 23 骨骼 / 8 clip：Idle,Walk,Chase,Alert,Attack,Hit,Stagger,Death）。全部 author-owned 原创。
- **Phase 06 性能基线（本机有头 Edge 1920×1080，RTX 5060 Laptop，历史参考，需 Phase 07 重测）**：`wetlandCombat` 654 Draw Calls / 699,028 tris；预算 933 calls / 878,000 tris（10% 余量目标 ≤790,200）；p50 4.2 ms / p95 8.4 ms / p99 12.5 ms；185 s 长跑 42,767 帧、超 16.67 ms 帧数 0；长跑 Heap 51.90→39.98 MB、后半均值比前半高 4.30 MB（未宣称零泄漏）；GPU 帧时间/显存不可得（`null`）；首屏 `titleShownMs 1367.4 / firstFrameMs 2925.9`，5 GLB 预取命中 5/5。
- **测试基线**：Vitest 26 文件 / 276 项（Phase 06 结束）；`browser-phase06-regression.mjs` 173/173；各阶段浏览器 E2E 通过；无头 E2E 不等于真人试玩，尚未有真人完整通关记录。

## 2. 当前已有系统（Phase 07 依赖面）

| 系统 | 位置 | 关键事实 |
| --- | --- | --- |
| 存档 | `src/game/save.ts` | `SAVE_VERSION = 6`；`parseSaveGame` 接受 v1–v6，`parseCommon` 统一 sanitize；v6 内已有 `wetland`、`daily`、`npcChoices`、`equipmentUpgrades` 等增量字段；缺字段填默认值。 |
| 游戏状态 | `src/game/state.ts` | `GameState` 聚合 `life/progress/stats/settings/combat/world/wetland/daily/artisan` 等；`createGameStateStore`、`saveFromState` 与 app 的 `applySaveToGame/resetForNewGame` 需保持同步。 |
| NPC 数据 | `src/game/npcData.ts` | 三名 NPC：岑岚（keeper，星岚守望者）、闻砚（artisan，星岚工坊匠人）、云朔（角色定位与对话见 GDD §9.2/§15）；四时段 dawn/day/dusk/night 对应 activity、锚点/巡逻路径。 |
| NPC 行为 | `src/game/npcSystem.ts` | 锚点/巡逻移动、与玩家/其他 NPC 碰撞避让、`attachSkin/detachSkin/getSkinStates`；皮肤只替换外观，不替代日程/AI。 |
| NPC 资产 | `src/game/npcAsset.ts` | `KEEPER_ASSET_URL` / `loadKeeperAsset` / `createKeeperAssetSkin`；`npcSystem` 状态路由 Talk/Walk/Rest/Turn(synced)/Idle，缺 clip 回退，GLB 失败由 app 自动 fallback。 |
| 对话 | `src/game/dialogues.ts` | `buildDialogueTree(npcId, ctx)`；`DialogueContext` 携带任务/物品/每日/NPC 选择等；`DialogueAction` 闭集 + `DialogueNode` 条件/动作；Phase 07-A 新增 artisan 节点与动作。 |
| 交互 | `src/game/interactables.ts` / `interactionRules.ts` | 统一候选解析：beacon/gate/npc/workbench/rest/lore/ferry-lamp/chest/resource；优先级 + 战斗门控；Phase 07-A/B 新增 `tide`。 |
| 敌人 | `src/game/enemySystem.ts` / `enemyAsset.ts` | `EnemyKind = marauder | sentinel | mire-marauder | sentinel-captain`；`ENEMY_SPAWN_PLAN` 固定 9 点位；`createMireMarauderSkin`（Phase 07-B 增 `default/elite/alpha` 视觉变体，共用 SkeletonUtils 克隆、独立 mixer/材质、同一状态 clip 路由）；`ATTACH` 后仅隐藏程序化子节点，AI/碰撞/属性/掉落不变。 |
| 生产/背包 | `inventory.ts`、`crafting`、`life` | `addItem` 失败返回原 inventory（原子）；`removeItem` 缺料返回原对象；常见物品：`starlight-grass/frostwood/star-ore/sunken-sand/lamp-oil/healing-potion`；唯一物品 `ferry-charm`。 |
| 湿地 | `src/game/wetland*.ts`、`config.ts` | `WETLAND_SPOTS`（entry 0,68；pool 2,90；ferry -22,86；reeds 16,92；camp -10,102；tower 34,108；towerBeacon 28.5,108.5；westPool -38,98）；`SaveWetland` 存 visited/loreRead/campCleared/captainDefeated/openedChests/dailyDrops；日常委托 ferry-lamp/shallow-sample。 |
| 性能/测试 | `scripts/perf-phase06.mjs`、`browser-phase06-regression.mjs`、CI | 预算常量 933 calls / 878,000 tris；173 项回归脚本；无头 Edge 1280×720 E2E 模板 `browser-phase07a-e2e.mjs`。 |

## 3. 已有 NPC 的功能与设定（来自 GDD / npcData）

- **岑岚（keeper）**：星岚守望者/驿站守望人，四时段日程（清晨、白天、黄昏、夜晚各锚点/巡逻），已有原创 `npc-keeper.glb`，对话与既有分支/任务（GDD §9.2、§15）。性格克制、照看星岚驿日常；夜间在驿站东侧休息。
- **闻砚（artisan）**：星岚工坊匠人，负责工坊制作/强化相关的玩家服务与对话，Phase 06 前仍只有程序化模型；在 GDD 中定位为“手上总带着炉灰与铜屑”的工匠，与岑岚的守望者身份形成“生活/劳作”互补。既有对话树按制作/强化分支提供说明，适合承载工坊支线、赠礼与每日委托。
- **云朔（third NPC）**：现有对话/身份见 GDD/`dialogues.ts`；Phase 07-A 不改变其设定、关系与职责，仍保持程序化外观与原有交互，避免在同一阶段同时改写两名既有角色。
- **角色选择结论（07-A）**：选择 **闻砚** 作为第二位真实 GLB 常驻 NPC。理由：① 已有制作/强化服务与独立对话树，无需新造角色或改写关系；② 与岑岚“守望/提灯”轮廓形成“工匠/工具/炉火”差异，聚落生活感互补；③ 日程锚点、支线、赠礼、委托都能自然落在工坊/井台/东廊现有空间；④ 不触碰云朔及主线任务链。
- **既有关系约束**：岑岚—闻砚仅为同驿站共事的熟人/邻里，不新增恋爱、竞争或世界观级关系；所有新增文本限于日常互助与工坊旧模具记忆。

## 4. 适合新增资产的候选

| 候选 | 现有模型 | 适合度 | 结论 |
| --- | --- | --- | --- |
| 闻砚（artisan） | 程序化 | 高：工坊服务+独立对话，差异明确，工作量可控 | **07-A 实施：`npc-artisan.glb`** |
| 云朔 | 程序化 | 中：身份/功能偏对话与指引，日程可扩展但缺少自然生产活动 | 留待后续阶段，不在本阶段改设定 |
| 湿地哨兵队长 | 程序化（已有 captain 专属几何） | 高：已在湿地战斗核心位置 | 07-B 仅增强程序化轮廓（冠饰/肩甲/晶体），不另造 GLB 分叉；GLB 化留待后续 |
| 岑岚/游荡者 | 已有 GLB | — | 不重做，保持原件哈希不变 |

## 5. 现有湿地敌人系统（07-B 依赖面）

- **点位**（`ENEMY_SPAWN_PLAN`）：`marauder-1/2`、`sentinel-1`（old-camp）；`mire-1` wetland-wild (17,90)；`mire-2` (-12.5,100.8)、`mire-3` (-8.2,104.6) wetland-camp；`sentinel-2` (-6,101.2)；`captain-1` sentinel-captain (34,106) group captain（`CAPTAIN_RESPAWN_SECONDS = 120`）；`mire-4` tower-front (30,104)。
- **数值（不得在 07-B 擅改）**：`DEFINITIONS` 中 mire-marauder 生命 54/攻击等、哨兵队长 150 HP；仇恨/警戒/攻击冷却/掉落/经验/清场/每日上限逻辑均在 `enemySystem.ts` + `wetlandStory`，与外观解耦。
- **皮肤系统**：`applyMireSkins(enabled)` 遍历 kind === 'mire-marauder'，`createMireMarauderSkin(mireSource)` 克隆 4 实例；`EnemyEntity.skin` 驱动动画，`respawnEnemy` 重置 `root.scale = baseScale`。07-B 增加 variant 仅影响皮肤根缩放/材质颜色/头部棘冠，不改任何实体属性或碰撞半径。
- **视觉现状**：mire 4 实例外观相同；captain 已有铜/暗金属/橙晶、肩灯、冠刺、橙 glow；07-B 目标：mire-2/3 精英、mire-4 塔前守卫 alpha 可一眼区分；captain 增加三晶冠与双肩甲轮廓。**不新增敌人种类。**

## 6. 第三片区域（07-C）技术约束

- 现有世界两片区域通过地形高度场 `terrainHeightAt` + `walkableHeightAt`、碰撞体 `world.colliders`、资源节点/宝箱/NPC 锚点/传送点配置驱动；没有通用地图加载器或分区流式系统。第三片正式地图需要新的地形/边界/碰撞/传送/内容配置，不能直接复用湿地坐标。
- 玩家/敌人寻路为直接移动+碰撞推挤（无 NavMesh）；NPC 靠锚点路径；大规模第三区需评估路径可靠性与碰撞密度。
- 预算红线：**933 draw calls / 878,000 tris**（10% 目标 ≤790,200）；现有湿地战斗 654/699,028；新增地图必须独立采样，且灰盒不得进入正式存档/发布可玩路径。
- 07-C 只允许**候选方案对比 + 隔离灰盒 + 性能评估**；不得创建正式第三区可玩内容、任务链、敌人生态，不得修改正式存档结构；灰盒必须通过开发开关/独立测试场景隔离；最终区域世界观/主题等待用户批准。

## 7. 当前性能预算与风险

- 湿地战斗仍余 279 calls / 178,972 tris；但 07-A 新增闻砚 GLB（3,044 tris、约 10 primitives/材质）与 07-B 少量棘冠/队长几何增加少量 draw calls，需重测。
- **KI-40 相关**：第三人称越肩镜头在近距离目标/狭窄处可能与玩家/前方目标重叠；长跑后半段 Heap 均值略高于前半段，需要 ≥300 s 长跑 + CDP Heap Snapshot 区分 GC 波动/缓存/泄漏。
- **KI-38**：QA `setNpcAssetMode` 切换皮肤曾出现约 0.9 s 瞬态长帧（正常流程不触发）。
- **KI-39**：原 GLB 动画为程序化关键帧，精细度有限（本阶段不重做已有资产）。
- GPU 帧时间/显存不可得，需标 `null`；仅本机单设备、无头 E2E 无法替代真人试玩。
- 尚未覆盖低端 GPU/核显/Firefox/Safari/移动端。

## 8. 技术债务（需在 07-D 处理/记录）

1. **KI-40 镜头遮挡**：玩家与前方目标/NPC/环境遮挡，需结合现有相机架构做碰撞/侧移/遮挡淡化，不能简单拉远/破坏越肩/锁定。
2. **KI-40 长跑内存**：185 s 只有总量结论，需 300 s + CDP 对象级证据，区分 GC 回收与保留泄漏。
3. **KI-38 切换卡顿**：仅在 QA 主动切换模式触发；可预加载/缓存复用/异步切换安全缓解。
4. **低端性能档**：尚无高/标准/低档；低档只能以真实硬件或明确标注的软件限制模拟，不得伪称真实低端设备。
5. **Draw Calls/首屏/跳过已有资源**：5→6 个 GLB 后预取容量 16 项/24 MiB、首屏与分批加载需复核；避免盲目降质。
6. **云朔/湿地队长仍非 GLB**；建筑、生活站点为程序化；动画精细度有限（KI-39）。
7. **无头 E2E 与单设备**：不等于真人通关、多浏览器/移动端验证缺失。
8. **07-A/B 新逻辑需要文档与回归覆盖**（本报告直接列出并已在后续执行）。

## 9. 存档兼容风险

- 保持 `SAVE_VERSION = 6`。07-A 在 v6 内新增 additive 字段 `artisan: SaveArtisan`（sideStage/giftPoints/giftDay/giftCount/giftLastItem/commissionDay/commissionAccepted/commissionCompleted）；07-B 在 v6 `wetland` 内新增 additive `eventDay/eventClaims`（interface 设为可选以兼容旧测试/旧对象；sanitize 缺省 0）。
- 旧 v6 存档缺字段时 `sanitizeArtisan/sanitizeWetland` 填默认值；v1–v6 迁移链不改动；不删除玩家数据/不重置任务/不重复发放奖励。
- 风险点：`GameState` 必须同步带 `artisan`；手工构造 `SaveWetland` 的旧测试/代码须容忍新字段（已通过把字段设为可选并补 sanitize 默认解决）；旧 v6 存档中若存在被篡改的 `artisan`/wetland 事件字段需按白名单/上限清洗。
- **灰盒预研不得写入正式存档**（07-C 必须用独立场景/开关，不进入 `SaveGame`）。

## 10. 本阶段实施顺序与验收标准

1. **07-A 星岚生活圈扩展**：`PHASE_07_A_REPORT.md`；验收：闻砚 `npc-artisan.glb` 6 clip（Idle/Walk/Talk/Turn/Rest/Work）真实加载与切换；四时段独立日程；支线「旧模的余温」（接取→工坊制作→进入湿地→交付一次性奖励）；赠礼（6 种日常物品，每日 1 次、满 6 点、原子拒绝）；每日委托 3 日轮换 + 原子交付；存档/读档/旧档兼容；GLB 失败 fallback；与岑岚/云朔共存；性能回归。
2. **07-B 湿地生态丰富化**：`PHASE_07_B_REPORT.md`；验收：mire-1 default / mire-2,3 elite / mire-4 alpha 视觉变体共享骨骼动画 AI；captain 轮廓增强；战斗属性/掉落/奖励限制未改；湿地事件按 `(day-1)%3` 轮换（still-mist/lantern-tide/reed-bloom），每日一次原子领取、跨日刷新、存档恢复、不阻断任务、不增明显性能负担；程序化 fallback 正常。
3. **07-C 第三片区域预研**：`PHASE_07_C_REGION_CONCEPT.md`（≥3 候选对比 + 推荐，明确未批准）、`PHASE_07_C_GRAYBOX_REPORT.md`（隔离灰盒加载/地形/碰撞/移动/相机/性能采样/资源数量/加载时间/预算对比）；不得把灰盒并入正式地图或存档；等待用户批准后另立项。
4. **07-D 技术债清理与最终验收**：`PHASE_07_D_REPORT.md`、`PHASE_07_FINAL_REPORT.md`；KI-40 镜头遮挡/长跑内存（300 s + CDP）、KI-38、低端档（标注模拟 vs 真实）、Draw Calls/首屏、完整回归（含 07-A/B、存档、资产 fallback、灰盒隔离）；文档同步；质量达标后发布 v1.0.0 并做 Pages 线上探针；不达标则明确不发布。